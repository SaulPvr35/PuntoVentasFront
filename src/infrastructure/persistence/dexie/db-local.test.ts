import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import {
  type Caja,
  type Categoria,
  type Producto,
  centavosDesdeTexto,
  crearCantidadEntera,
  crearUuid,
} from '@domain/index';
import { crearCasoUsoRegistrarVenta } from '@application/use-cases/register-sale';
import {
  type BaseDatosPosLocal,
  crearDbLocal,
} from '@infrastructure/persistence/dexie/db-local';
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

describe('dbLocal y repositorios Dexie (Etapa 4)', () => {
  it('crea, consulta por indices, simula recarga y recupera datos intactos', async () => {
    const nombreBd = crearNombreBdUnico('pos_recarga');
    const db1: BaseDatosPosLocal = crearDbLocal(nombreBd);
    const contenedor1 = crearContenedorRepositoriosDexie(db1);
    await contenedor1.persistencia.inicializar();

    const sucursalId = crearUuid('55555555-5555-4555-8555-555555555551');
    const categoriaId = crearUuid('55555555-5555-4555-8555-555555555552');
    const productoId = crearUuid('55555555-5555-4555-8555-555555555553');

    const categoria: Categoria = {
      id: categoriaId,
      sucursalId,
      nombre: 'Lacteos',
      descripcion: 'Productos refrigerados',
      activa: true,
      creadaEnIso: '2026-12-08T09:00:00.000Z',
      actualizadaEnIso: '2026-12-08T09:00:00.000Z',
    };

    const producto: Producto = {
      id: productoId,
      sucursalId,
      sku: 'LAC-001',
      codigoBarras: '7509999000011',
      nombre: 'Leche Entera 1L',
      descripcion: null,
      categoriaId,
      unidadMedida: 'pieza',
      permiteDecimales: false,
      precioVentaCentavos: centavosDesdeTexto('28.50'),
      costoReferenciaCentavos: centavosDesdeTexto('20.00'),
      tasaImpuestoPuntosBase: 0,
      controlaInventario: true,
      estado: 'activo',
      creadoEnIso: '2026-12-08T09:05:00.000Z',
      actualizadoEnIso: '2026-12-08T09:05:00.000Z',
    };

    await contenedor1.categorias.guardar(categoria);
    await contenedor1.productos.guardar(producto);
    await contenedor1.cursoresSync.guardar({
      entidad: 'producto',
      ultimoToken: 'cursor-001',
      actualizadoEnIso: '2026-12-08T09:10:00.000Z',
    });

    // Simular recarga de la aplicacion cerrando y reabriendo IndexedDB
    await contenedor1.persistencia.cerrar();

    const db2 = crearDbLocal(nombreBd);
    const contenedor2 = crearContenedorRepositoriosDexie(db2);
    await contenedor2.persistencia.inicializar();

    const porCodigo = await contenedor2.productos.obtenerPorCodigoBarras('7509999000011');
    const porCategoria = await contenedor2.productos.listarPorCategoria(categoriaId);
    const porTexto = await contenedor2.productos.buscarPorTexto('leche');
    const cursorRecuperado = await contenedor2.cursoresSync.obtener('producto');

    expect(porCodigo?.id).toBe(productoId);
    expect(porCodigo?.precioVentaCentavos).toBe(2850);
    expect(porCategoria).toHaveLength(1);
    expect(porTexto).toHaveLength(1);
    expect(cursorRecuperado?.ultimoToken).toBe('cursor-001');

    await contenedor2.persistencia.cerrar();
  });

  it('ejecuta migracion v1 -> v2 sin destruir datos existentes', async () => {
    const nombreBd = crearNombreBdUnico('pos_migracion');

    // 1. Crear BD en version 1 con registro previo sin nombreNormalizado ni esDatoPrueba
    const dbV1 = new Dexie(nombreBd);
    dbV1.version(1).stores({
      productos: 'id, codigoBarras, nombre, categoriaId, sucursalId, estado',
      categorias: 'id, nombre, sucursalId',
      ventas: 'id, creadaEnIso, estadoSincronizacion, cajaId, sucursalId',
      detalles_venta: 'id, ventaId, productoId',
      pagos: 'id, ventaId, registradoEnIso',
      movimientos_inventario:
        'id, productoId, referenciaOperacionId, registradoEnIso, sucursalId',
      saldos_inventario: 'productoId, sucursalId, actualizadoEnIso',
      tickets_suspendidos: 'id, cajaId, estado, creadoEnIso',
      cola_sincronizacion: 'id, &claveIdempotencia, estado, entidadId, creadaEnIso',
      cursores_sync: 'entidad, actualizadoEnIso',
      configuracion_local: 'clave',
      cajas: 'id, dispositivoId, estado, abiertaEnIso',
      movimientos_caja: 'id, cajaId, registradoEnIso',
      conflictos_sync: 'id, operacionId, entidadId, resuelto, detectadoEnIso',
    });

    await dbV1.open();
    const productoId = crearUuid('66666666-6666-4666-8666-666666666661');
    await dbV1.table('productos').put({
      id: productoId,
      sku: 'CAF-01',
      codigoBarras: '7501111222233',
      nombre: 'Café Tostado',
      descripcion: null,
      categoriaId: null,
      unidadMedida: 'pieza',
      permiteDecimales: false,
      precioVentaCentavos: 9500,
      costoReferenciaCentavos: 6000,
      tasaImpuestoPuntosBase: 1600,
      controlaInventario: true,
      estado: 'activo',
      creadoEnIso: '2026-12-08T08:00:00.000Z',
      actualizadoEnIso: '2026-12-08T08:00:00.000Z',
    });
    dbV1.close();

    // 2. Abrir con BaseDatosPosLocal (version 2) y verificar migracion no destructiva
    const dbV2 = crearDbLocal(nombreBd);
    await dbV2.open();

    const registroMigrado = await dbV2.productos.get(productoId);
    expect(registroMigrado).toBeDefined();
    expect(registroMigrado?.nombre).toBe('Café Tostado');
    expect(registroMigrado?.nombreNormalizado).toBe('cafe tostado');
    expect(registroMigrado?.esDatoPrueba).toBe(false);

    dbV2.close();
  });

  it('ejecuta transacciones atomicas (commit y rollback) integradas con registrarVenta', async () => {
    const nombreBd = crearNombreBdUnico('pos_tx');
    const db = crearDbLocal(nombreBd);
    const contenedor = crearContenedorRepositoriosDexie(db);
    await contenedor.persistencia.inicializar();

    const cajaId = crearUuid('77777777-7777-4777-8777-777777777771');
    const dispositivoId = crearUuid('77777777-7777-4777-8777-777777777772');
    const usuarioId = crearUuid('77777777-7777-4777-8777-777777777773');
    const productoId = crearUuid('77777777-7777-4777-8777-777777777774');

    const caja: Caja = {
      id: cajaId,
      dispositivoId,
      usuarioAperturaId: usuarioId,
      usuarioCierreId: null,
      estado: 'abierta',
      fondoInicialCentavos: centavosDesdeTexto('1000.00'),
      montoCierreDeclaradoCentavos: null,
      abiertaEnIso: '2026-12-08T08:00:00.000Z',
      cerradaEnIso: null,
    };

    await contenedor.caja.guardarCaja(caja);
    await contenedor.inventario.registrarMovimiento({
      id: generadorUuidNativo.generar(),
      productoId,
      dispositivoId,
      usuarioId,
      tipo: 'compra',
      deltaCantidad: crearCantidadEntera(10),
      referenciaOperacionId: null,
      motivo: 'Stock inicial',
      registradoEnIso: '2026-12-08T08:10:00.000Z',
    });

    const casoUsoVenta = crearCasoUsoRegistrarVenta({
      repositorioCaja: contenedor.caja,
      unidadTrabajo: contenedor.unidadTrabajo,
      generadorUuid: generadorUuidNativo,
      reloj: { ahoraIso: () => '2026-12-08T11:00:00.000Z' },
    });

    const resultado = await casoUsoVenta.ejecutar({
      folioLocal: 'F-0001',
      cajaId,
      dispositivoId,
      usuarioId,
      lineas: [
        {
          productoId,
          skuSnapshot: 'PROD-1',
          nombreSnapshot: 'Galletas Integrales',
          cantidad: crearCantidadEntera(3),
          precioUnitarioCentavos: centavosDesdeTexto('25.00'),
          tasaImpuestoPuntosBase: 0,
          controlaInventario: true,
        },
      ],
      pagos: [
        {
          metodo: 'efectivo',
          montoCentavos: centavosDesdeTexto('100.00'),
        },
      ],
    });

    const ventaGuardada = await contenedor.ventas.obtenerPorId(resultado.venta.id);
    const saldoFinal = await contenedor.inventario.obtenerSaldo(productoId);
    const pendientes = await contenedor.colaSincronizacion.listarPendientes();

    expect(ventaGuardada?.detalles).toHaveLength(1);
    expect(ventaGuardada?.totalCentavos).toBe(7500);
    expect(saldoFinal?.cantidadDisponible).toBe(crearCantidadEntera(7));
    expect(pendientes).toHaveLength(1);
    expect(pendientes[0]?.claveIdempotencia).toBe(resultado.venta.id);

    // Verificar rollback real ante error dentro de la transaccion
    await expect(
      contenedor.unidadTrabajo.ejecutarEnTransaccion(async (tx) => {
        await tx.inventario.registrarMovimiento({
          id: generadorUuidNativo.generar(),
          productoId,
          dispositivoId,
          usuarioId,
          tipo: 'ajuste_salida',
          deltaCantidad: crearCantidadEntera(-5),
          referenciaOperacionId: null,
          motivo: 'Movimiento que debe revertirse',
          registradoEnIso: '2026-12-08T11:05:00.000Z',
        });
        throw new Error('Fallo simulado para comprobar rollback');
      }),
    ).rejects.toThrow();

    const saldoTrasRollback = await contenedor.inventario.obtenerSaldo(productoId);
    expect(saldoTrasRollback?.cantidadDisponible).toBe(crearCantidadEntera(7));

    await contenedor.persistencia.cerrar();
  });
});
