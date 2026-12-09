import Dexie from 'dexie';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type Caja,
  type Producto,
  centavosDesdeTexto,
  crearCantidadEntera,
  crearUuid,
} from '@domain/index';
import type {
  AdaptadorApiSincronizacion,
  ContextoMultiempresa,
  RespuestaPullSync,
  RespuestaPushSync,
  SolicitudPullSync,
  SolicitudPushSync,
} from '@application/ports/sync-contracts';
import { crearCasoUsoRegistrarMovimientoInventario } from '@application/use-cases/register-inventory-movement';
import { crearCasoUsoRegistrarVenta } from '@application/use-cases/register-sale';
import { crearCoordinadorSincronizacion } from '@application/use-cases/sync-orchestrator';
import { crearCasoUsoPullSincronizacion } from '@application/use-cases/sync-pull';
import { crearCasoUsoPushSincronizacion } from '@application/use-cases/sync-push';
import { crearDbLocal } from '@infrastructure/persistence/dexie/db-local';
import { crearContenedorRepositoriosDexie } from '@infrastructure/repositories/dexie/create-dexie-container';
import { generadorUuidNativo } from '@infrastructure/system/system-adapters';

const basesCreadas: string[] = [];

function crearNombreBdUnico(prefijo: string): string {
  const nombre = `${prefijo}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  basesCreadas.push(nombre);
  return nombre;
}

afterEach(async () => {
  while (basesCreadas.length > 0) {
    const nombre = basesCreadas.pop();
    if (nombre) {
      await Dexie.delete(nombre);
    }
  }
});

describe('Etapa 9 — Sincronizacion Push, Pull incremental, conflictos multi-caja y orquestador', () => {
  const contexto: ContextoMultiempresa = {
    negocioId: crearUuid('e1000000-0000-4000-8000-000000000001'),
    sucursalId: crearUuid('e1000000-0000-4000-8000-000000000002'),
    dispositivoId: crearUuid('e1000000-0000-4000-8000-000000000003'),
  };
  const cajaId = crearUuid('e1000000-0000-4000-8000-000000000004');
  const usuarioId = crearUuid('e1000000-0000-4000-8000-000000000005');
  const productoId = crearUuid('e1000000-0000-4000-8000-000000000006');

  const cajaAbierta: Caja = {
    id: cajaId,
    dispositivoId: contexto.dispositivoId,
    usuarioAperturaId: usuarioId,
    usuarioCierreId: null,
    estado: 'abierta',
    fondoInicialCentavos: centavosDesdeTexto('500.00'),
    montoCierreDeclaradoCentavos: null,
    abiertaEnIso: '2026-12-08T08:00:00.000Z',
    cerradaEnIso: null,
  };

  it('ejecuta Push procesando resultados individualmente y nunca marca synced sin confirmacion valida', async () => {
    const db = crearDbLocal(crearNombreBdUnico('etapa9_push'));
    const contenedor = crearContenedorRepositoriosDexie(db);
    await contenedor.persistencia.inicializar();
    await contenedor.caja.guardarCaja(cajaAbierta);

    const registrarVenta = crearCasoUsoRegistrarVenta({
      repositorioCaja: contenedor.caja,
      unidadTrabajo: contenedor.unidadTrabajo,
      generadorUuid: generadorUuidNativo,
      reloj: { ahoraIso: () => '2026-12-08T10:00:00.000Z' },
    });

    const v1 = await registrarVenta.ejecutar({
      folioLocal: 'V-P1',
      cajaId,
      dispositivoId: contexto.dispositivoId,
      usuarioId,
      sucursalId: contexto.sucursalId,
      lineas: [
        {
          productoId,
          skuSnapshot: 'SKU-1',
          nombreSnapshot: 'Producto 1',
          cantidad: crearCantidadEntera(1),
          precioUnitarioCentavos: centavosDesdeTexto('20.00'),
          tasaImpuestoPuntosBase: 0,
          controlaInventario: false,
        },
      ],
      pagos: [{ metodo: 'efectivo', montoCentavos: centavosDesdeTexto('20.00') }],
    });

    const v2 = await registrarVenta.ejecutar({
      folioLocal: 'V-P2',
      cajaId,
      dispositivoId: contexto.dispositivoId,
      usuarioId,
      sucursalId: contexto.sucursalId,
      lineas: [
        {
          productoId,
          skuSnapshot: 'SKU-1',
          nombreSnapshot: 'Producto 1',
          cantidad: crearCantidadEntera(2),
          precioUnitarioCentavos: centavosDesdeTexto('20.00'),
          tasaImpuestoPuntosBase: 0,
          controlaInventario: false,
        },
      ],
      pagos: [{ metodo: 'efectivo', montoCentavos: centavosDesdeTexto('40.00') }],
    });

    const solicitudesPush: SolicitudPushSync[] = [];
    const adaptadorMock: AdaptadorApiSincronizacion = {
      estaConfigurado: () => true,
      async push(solicitud): Promise<RespuestaPushSync> {
        solicitudesPush.push(solicitud);
        return {
          servidor_tiempo_iso: '2026-12-08T10:01:00.000Z',
          resultados: [
            { id_operacion: v1.operacionOutboxId, estado: 'aceptada' },
            // v2 intencionalmente sin confirmacion (rechazada_temporal)
            {
              id_operacion: v2.operacionOutboxId,
              estado: 'rechazada_temporal',
              detalle: 'Bloqueo transitorio en PostgreSQL',
            },
          ],
        };
      },
      pull: vi.fn(),
    };

    const pushUseCase = crearCasoUsoPushSincronizacion({
      contexto,
      colaSincronizacion: contenedor.colaSincronizacion,
      adaptadorApi: adaptadorMock,
      generadorUuid: generadorUuidNativo,
      reloj: { ahoraIso: () => '2026-12-08T10:01:00.000Z' },
    });

    const res = await pushUseCase.ejecutar();
    expect(res.enviadas).toBe(2);
    expect(res.sincronizadas).toBe(1);
    expect(res.fallidas).toBe(1);

    // Verifica metadatos multiempresa en la solicitud
    expect(solicitudesPush).toHaveLength(1);
    expect(solicitudesPush[0]?.negocio_id).toBe(contexto.negocioId);
    expect(solicitudesPush[0]?.sucursal_id).toBe(contexto.sucursalId);
    expect(solicitudesPush[0]?.dispositivo_id).toBe(contexto.dispositivoId);

    const op1 = await contenedor.colaSincronizacion.obtenerPorId?.(v1.operacionOutboxId);
    const op2 = await contenedor.colaSincronizacion.obtenerPorId?.(v2.operacionOutboxId);
    expect(op1?.estado).toBe('synced');
    expect(op2?.estado).toBe('failed');
    expect(op2?.proximoIntentoIso).not.toBeNull();

    await contenedor.persistencia.cerrar();
  });

  it('ejecuta Pull incremental con cursores y detecta conflicto de stock negativo consolidado entre dos cajas offline', async () => {
    const db = crearDbLocal(crearNombreBdUnico('etapa9_pull_conflicto'));
    const contenedor = crearContenedorRepositoriosDexie(db);
    await contenedor.persistencia.inicializar();

    const productoInicial: Producto = {
      id: productoId,
      sucursalId: contexto.sucursalId,
      sku: 'SKU-ULTIMAS',
      codigoBarras: '7505555000011',
      nombre: 'Producto Ultimas Unidades',
      descripcion: null,
      categoriaId: null,
      unidadMedida: 'pieza',
      permiteDecimales: false,
      precioVentaCentavos: centavosDesdeTexto('50.00'),
      costoReferenciaCentavos: centavosDesdeTexto('30.00'),
      tasaImpuestoPuntosBase: 0,
      controlaInventario: true,
      estado: 'activo',
      creadoEnIso: '2026-12-08T08:00:00.000Z',
      actualizadoEnIso: '2026-12-08T08:00:00.000Z',
    };
    await contenedor.productos.guardar(productoInicial);

    // Stock inicial de 4 unidades; Caja 1 vende 3 unidades offline -> saldo local = 1
    const registrarMov = crearCasoUsoRegistrarMovimientoInventario({
      unidadTrabajo: contenedor.unidadTrabajo,
      generadorUuid: generadorUuidNativo,
      reloj: { ahoraIso: () => '2026-12-08T08:05:00.000Z' },
    });
    await registrarMov.ejecutar({
      productoId,
      dispositivoId: contexto.dispositivoId,
      usuarioId,
      tipo: 'entrada',
      deltaCantidad: crearCantidadEntera(4),
    });
    await registrarMov.ejecutar({
      productoId,
      dispositivoId: contexto.dispositivoId,
      usuarioId,
      tipo: 'venta',
      deltaCantidad: crearCantidadEntera(-3),
      motivo: 'Venta offline Caja 1',
    });

    // Pull trae: actualizacion de precio + movimiento de venta offline de Caja 2 (-3 unidades)
    const movCaja2Id = crearUuid('e2000000-0000-4000-8000-000000000099');
    const otraCajaDispositivoId = crearUuid('e2000000-0000-4000-8000-000000000088');
    const solicitudesPull: SolicitudPullSync[] = [];

    const adaptadorPullMock: AdaptadorApiSincronizacion = {
      estaConfigurado: () => true,
      push: vi.fn(),
      async pull(solicitud): Promise<RespuestaPullSync> {
        solicitudesPull.push(solicitud);
        return {
          servidor_tiempo_iso: '2026-12-08T11:00:00.000Z',
          deltas: {
            precios: [
              {
                productoId,
                precioVentaCentavos: centavosDesdeTexto('55.00'),
                actualizadoEnIso: '2026-12-08T10:55:00.000Z',
              },
            ],
            movimientosInventario: [
              {
                id: movCaja2Id,
                sucursalId: contexto.sucursalId,
                productoId,
                dispositivoId: otraCajaDispositivoId,
                usuarioId,
                tipo: 'venta',
                deltaCantidad: crearCantidadEntera(-3),
                referenciaOperacionId: null,
                motivo: 'Venta offline Caja 2',
                registradoEnIso: '2026-12-08T10:50:00.000Z',
              },
            ],
            configuracion: [
              {
                clave: 'moneda_simbolo',
                valorJson: '"$"',
                actualizadaEnIso: '2026-12-08T10:59:00.000Z',
              },
            ],
          },
          nuevos_cursores: {
            precios: 'cur-precios-02',
            inventario: 'cur-inv-02',
            configuracion: 'cur-cfg-02',
          },
          hay_mas: false,
        };
      },
    };

    const pullUseCase = crearCasoUsoPullSincronizacion({
      contexto,
      adaptadorApi: adaptadorPullMock,
      categorias: contenedor.categorias,
      productos: contenedor.productos,
      inventario: contenedor.inventario,
      configuracionLocal: contenedor.configuracionLocal,
      cursoresSync: contenedor.cursoresSync,
      colaSincronizacion: contenedor.colaSincronizacion,
      generadorUuid: generadorUuidNativo,
      reloj: { ahoraIso: () => '2026-12-08T11:00:00.000Z' },
    });

    const resultado = await pullUseCase.ejecutar();
    expect(solicitudesPull[0]?.negocio_id).toBe(contexto.negocioId);
    expect(resultado.preciosActualizados).toBe(1);
    expect(resultado.movimientosAplicados).toBe(1);
    expect(resultado.configuracionesActualizadas).toBe(1);
    expect(resultado.conflictosStockNegativo).toBe(1);

    // Precio actualizado
    const prodActualizado = await contenedor.productos.obtenerPorId(productoId);
    expect(prodActualizado?.precioVentaCentavos).toBe(5500);

    // Ambas ventas/movimientos se conservan (3 movimientos totales: +4, -3, -3 = -2)
    const historial =
      await contenedor.inventario.listarMovimientosPorProducto(productoId);
    expect(historial).toHaveLength(3);

    const saldoConsolidado = await contenedor.inventario.obtenerSaldo(productoId);
    expect(saldoConsolidado?.cantidadDisponible).toBe(crearCantidadEntera(-2));

    // Alerta administrativa registrada en conflictos_sync sin ocultar historial
    const conflictos = await contenedor.colaSincronizacion.listarConflictosPendientes?.();
    expect(conflictos).toHaveLength(1);
    expect(conflictos?.[0]?.motivo).toMatch(/Stock negativo consolidado \(-2\)/i);

    // Cursores guardados para evitar re-descargar todo el catalogo
    const cursorInv = await contenedor.cursoresSync.obtener('movimiento_inventario');
    expect(cursorInv?.ultimoToken).toBe('cur-inv-02');

    await contenedor.persistencia.cerrar();
  });

  it('coordina sincronizacion al iniciar, al recuperar conexion y al encolar nuevas operaciones sin bloquear', async () => {
    const db = crearDbLocal(crearNombreBdUnico('etapa9_coordinador'));
    const contenedor = crearContenedorRepositoriosDexie(db);
    await contenedor.persistencia.inicializar();

    const pushMock = vi.fn().mockResolvedValue({
      omitidoPorSinBackend: false,
      enviadas: 0,
      sincronizadas: 0,
      conflictos: 0,
      fallidas: 0,
    });
    const pullMock = vi.fn().mockResolvedValue({
      omitidoPorSinBackend: false,
      categoriasActualizadas: 0,
      productosActualizados: 0,
      preciosActualizados: 0,
      movimientosAplicados: 0,
      configuracionesActualizadas: 0,
      conflictosStockNegativo: 0,
      hayMasPaginas: false,
    });

    const estadosReportados: string[] = [];
    const coordinador = crearCoordinadorSincronizacion({
      casoUsoPush: { ejecutar: pushMock },
      casoUsoPull: { ejecutar: pullMock },
      colaSincronizacion: contenedor.colaSincronizacion,
      intervaloMs: 0,
      estaEnLinea: () => true,
      alCambiarEstado: (snap) => estadosReportados.push(snap.estado),
    });

    coordinador.iniciar();
    await new Promise((r) => setTimeout(r, 20));
    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(pullMock).toHaveBeenCalledTimes(1);

    // Disparo al recuperar conexion (evento online)
    window.dispatchEvent(new Event('online'));
    await new Promise((r) => setTimeout(r, 20));
    expect(pushMock).toHaveBeenCalledTimes(2);

    // Disparo al registrar nueva operacion pendiente
    coordinador.notificarNuevaOperacionPendiente();
    await new Promise((r) => setTimeout(r, 20));
    expect(pushMock).toHaveBeenCalledTimes(3);
    expect(estadosReportados).toContain('sincronizando');
    expect(estadosReportados).toContain('al_dia');

    coordinador.detener();
    await contenedor.persistencia.cerrar();
  });
});
