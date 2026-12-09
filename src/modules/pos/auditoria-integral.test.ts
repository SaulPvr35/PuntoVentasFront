import Dexie from 'dexie';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type Caja,
  centavosDesdeTexto,
  crearCantidadEntera,
  crearUuid,
} from '@domain/index';
import type {
  AdaptadorApiSincronizacion,
  ContextoMultiempresa,
  RespuestaPushSync,
} from '@application/ports/sync-contracts';
import { crearCasoUsoRegistrarMovimientoInventario } from '@application/use-cases/register-inventory-movement';
import { crearCasoUsoRegistrarVenta } from '@application/use-cases/register-sale';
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

describe('Etapa 10 — Auditoria integral de persistencia, offline e integridad', () => {
  const contexto: ContextoMultiempresa = {
    negocioId: crearUuid('f1000000-0000-4000-8000-000000000001'),
    sucursalId: crearUuid('f1000000-0000-4000-8000-000000000002'),
    dispositivoId: crearUuid('f1000000-0000-4000-8000-000000000003'),
  };
  const cajaId = crearUuid('f1000000-0000-4000-8000-000000000004');
  const usuarioId = crearUuid('f1000000-0000-4000-8000-000000000005');
  const productoId = crearUuid('f1000000-0000-4000-8000-000000000006');

  const cajaAbierta: Caja = {
    id: cajaId,
    dispositivoId: contexto.dispositivoId,
    usuarioAperturaId: usuarioId,
    usuarioCierreId: null,
    estado: 'abierta',
    fondoInicialCentavos: centavosDesdeTexto('1000.00'),
    montoCierreDeclaradoCentavos: null,
    abiertaEnIso: '2026-12-08T08:00:00.000Z',
    cerradaEnIso: null,
  };

  it('mantiene integridad total tras 3 ventas consecutivas offline, reinicio de BD y reintentos de sync', async () => {
    const nombreBd = crearNombreBdUnico('etapa10_auditoria');
    const db1 = crearDbLocal(nombreBd);
    const contenedor1 = crearContenedorRepositoriosDexie(db1);
    await contenedor1.persistencia.inicializar();
    await contenedor1.caja.guardarCaja(cajaAbierta);

    let horaActual = '2026-12-08T09:00:00.000Z';
    const reloj = { ahoraIso: () => horaActual };

    // Stock inicial de 30 unidades
    const registrarMov = crearCasoUsoRegistrarMovimientoInventario({
      unidadTrabajo: contenedor1.unidadTrabajo,
      generadorUuid: generadorUuidNativo,
      reloj,
    });
    await registrarMov.ejecutar({
      productoId,
      dispositivoId: contexto.dispositivoId,
      usuarioId,
      tipo: 'entrada',
      deltaCantidad: crearCantidadEntera(30),
      motivo: 'Stock inicial auditoria',
    });

    // Ejecutar 3 ventas consecutivas completamente offline
    const registrarVenta = crearCasoUsoRegistrarVenta({
      repositorioCaja: contenedor1.caja,
      unidadTrabajo: contenedor1.unidadTrabajo,
      generadorUuid: generadorUuidNativo,
      reloj,
    });

    horaActual = '2026-12-08T09:10:00.000Z';
    const venta1 = await registrarVenta.ejecutar({
      folioLocal: 'AUD-01',
      cajaId,
      dispositivoId: contexto.dispositivoId,
      usuarioId,
      sucursalId: contexto.sucursalId,
      lineas: [
        {
          productoId,
          skuSnapshot: 'AUD-SKU',
          nombreSnapshot: 'Producto Auditoria',
          cantidad: crearCantidadEntera(2),
          precioUnitarioCentavos: centavosDesdeTexto('50.00'),
          tasaImpuestoPuntosBase: 1600,
          controlaInventario: true,
        },
      ],
      pagos: [{ metodo: 'efectivo', montoCentavos: centavosDesdeTexto('120.00') }],
    });

    horaActual = '2026-12-08T09:20:00.000Z';
    const venta2 = await registrarVenta.ejecutar({
      folioLocal: 'AUD-02',
      cajaId,
      dispositivoId: contexto.dispositivoId,
      usuarioId,
      sucursalId: contexto.sucursalId,
      lineas: [
        {
          productoId,
          skuSnapshot: 'AUD-SKU',
          nombreSnapshot: 'Producto Auditoria',
          cantidad: crearCantidadEntera(3),
          precioUnitarioCentavos: centavosDesdeTexto('50.00'),
          tasaImpuestoPuntosBase: 1600,
          controlaInventario: true,
        },
      ],
      descuentoGlobal: { tipo: 'porcentaje', puntosBase: 1000 },
      pagos: [
        {
          metodo: 'tarjeta_debito',
          montoCentavos: centavosDesdeTexto('100.00'),
          proveedorPago: 'TerminalExterna',
          codigoAutorizacion: 'AUTH-101',
        },
        { metodo: 'efectivo', montoCentavos: centavosDesdeTexto('100.00') },
      ],
    });

    horaActual = '2026-12-08T09:30:00.000Z';
    const venta3 = await registrarVenta.ejecutar({
      folioLocal: 'AUD-03',
      cajaId,
      dispositivoId: contexto.dispositivoId,
      usuarioId,
      sucursalId: contexto.sucursalId,
      lineas: [
        {
          productoId,
          skuSnapshot: 'AUD-SKU',
          nombreSnapshot: 'Producto Auditoria',
          cantidad: crearCantidadEntera(5),
          precioUnitarioCentavos: centavosDesdeTexto('50.00'),
          tasaImpuestoPuntosBase: 0,
          controlaInventario: true,
        },
      ],
      pagos: [{ metodo: 'tarjeta_credito', montoCentavos: centavosDesdeTexto('250.00') }],
    });

    // Intento duplicado de venta1 con mismo UUID: no debe duplicar ni redescontar
    const venta1Duplicada = await registrarVenta.ejecutar({
      ventaId: venta1.venta.id,
      operacionId: venta1.operacionOutboxId,
      folioLocal: 'AUD-01',
      cajaId,
      dispositivoId: contexto.dispositivoId,
      usuarioId,
      sucursalId: contexto.sucursalId,
      lineas: [
        {
          productoId,
          skuSnapshot: 'AUD-SKU',
          nombreSnapshot: 'Producto Auditoria',
          cantidad: crearCantidadEntera(2),
          precioUnitarioCentavos: centavosDesdeTexto('50.00'),
          tasaImpuestoPuntosBase: 1600,
          controlaInventario: true,
        },
      ],
      pagos: [{ metodo: 'efectivo', montoCentavos: centavosDesdeTexto('120.00') }],
    });
    expect(venta1Duplicada.duplicadaOmitida).toBe(true);

    // Simular cierre y reapertura de la aplicacion / IndexedDB
    await contenedor1.persistencia.cerrar();

    const db2 = crearDbLocal(nombreBd);
    const contenedor2 = crearContenedorRepositoriosDexie(db2);
    await contenedor2.persistencia.inicializar();

    // Auditoria de integridad matematica sobre BD reabierta
    const ventasPersistidas = await contenedor2.ventas.listarPorCaja(cajaId);
    expect(ventasPersistidas).toHaveLength(3);

    for (const venta of ventasPersistidas) {
      const sumaDetalles = venta.detalles.reduce(
        (acc, det) => acc + det.totalLineaCentavos,
        0,
      );
      expect(sumaDetalles).toBe(venta.totalCentavos);

      const pagosVenta = await db2.pagos.where('ventaId').equals(venta.id).toArray();
      const sumaPagos = pagosVenta.reduce((acc, p) => acc + p.montoCentavos, 0);
      expect(sumaPagos - venta.cambioCentavos).toBe(venta.totalCentavos);
    }

    // Integridad de inventario: saldo materializado === suma de movimientos historicos (30 - 2 - 3 - 5 = 20)
    const movimientos =
      await contenedor2.inventario.listarMovimientosPorProducto(productoId);
    expect(movimientos).toHaveLength(4);
    const sumaDeltas = movimientos.reduce((acc, m) => acc + m.deltaCantidad, 0);
    const saldo = await contenedor2.inventario.obtenerSaldo(productoId);
    expect(saldo?.cantidadDisponible).toBe(crearCantidadEntera(20));
    expect(saldo?.cantidadDisponible).toBe(sumaDeltas);

    // Recuperacion de conexion + reintento con fallo temporal y posterior confirmacion preservando UUIDs
    const idsPorIntento: string[][] = [];
    let fallarRed = true;
    const adaptadorSync: AdaptadorApiSincronizacion = {
      estaConfigurado: () => true,
      async push(solicitud): Promise<RespuestaPushSync> {
        idsPorIntento.push(solicitud.operaciones.map((o) => o.id_operacion));
        if (fallarRed) {
          throw new Error('503 Service Unavailable');
        }
        return {
          servidor_tiempo_iso: horaActual,
          resultados: solicitud.operaciones.map((o) => ({
            id_operacion: o.id_operacion,
            estado: 'aceptada',
          })),
        };
      },
      pull: vi.fn(),
    };

    const pushCasoUso = crearCasoUsoPushSincronizacion({
      contexto,
      colaSincronizacion: contenedor2.colaSincronizacion,
      adaptadorApi: adaptadorSync,
      generadorUuid: generadorUuidNativo,
      reloj,
      retrasoBaseSegundos: 30,
    });

    horaActual = '2026-12-08T10:00:00.000Z';
    const primerIntento = await pushCasoUso.ejecutar();
    expect(primerIntento.fallidas).toBe(4); // 1 entrada inventario + 3 ventas

    // Avanzar reloj mas alla del backoff y confirmar exito
    fallarRed = false;
    horaActual = '2026-12-08T10:01:00.000Z';
    const segundoIntento = await pushCasoUso.ejecutar();
    expect(segundoIntento.sincronizadas).toBe(4);
    expect(await contenedor2.colaSincronizacion.listarPendientes()).toHaveLength(0);

    // Verificar UUID persistente identico en ambos intentos
    expect(idsPorIntento).toHaveLength(2);
    expect(idsPorIntento[1]).toEqual(idsPorIntento[0]);
    expect(idsPorIntento[0]).toContain(venta1.operacionOutboxId);
    expect(idsPorIntento[0]).toContain(venta2.operacionOutboxId);
    expect(idsPorIntento[0]).toContain(venta3.operacionOutboxId);

    await contenedor2.persistencia.cerrar();
  });
});
