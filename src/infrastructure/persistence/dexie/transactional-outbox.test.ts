import Dexie from 'dexie';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type Caja,
  ErrorDominio,
  centavosDesdeTexto,
  crearCantidadEntera,
  crearUuid,
} from '@domain/index';
import type { ServicioSincronizacion } from '@application/ports/services';
import { crearCasoUsoRegistrarMovimientoInventario } from '@application/use-cases/register-inventory-movement';
import { crearCasoUsoRegistrarVenta } from '@application/use-cases/register-sale';
import {
  crearCasoUsoRecuperarTicket,
  crearCasoUsoSuspenderTicket,
} from '@application/use-cases/suspended-tickets';
import { crearCasoUsoSincronizarPendientes } from '@application/use-cases/sync-pending';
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

describe('Etapa 6 — Registro transaccional, Transactional Outbox, Inventario y Tickets', () => {
  const cajaId = crearUuid('c1000000-0000-4000-8000-000000000001');
  const dispositivoId = crearUuid('c1000000-0000-4000-8000-000000000002');
  const usuarioId = crearUuid('c1000000-0000-4000-8000-000000000003');
  const productoId = crearUuid('c1000000-0000-4000-8000-000000000004');

  const cajaAbierta: Caja = {
    id: cajaId,
    dispositivoId,
    usuarioAperturaId: usuarioId,
    usuarioCierreId: null,
    estado: 'abierta',
    fondoInicialCentavos: centavosDesdeTexto('500.00'),
    montoCierreDeclaradoCentavos: null,
    abiertaEnIso: '2026-12-08T08:00:00.000Z',
    cerradaEnIso: null,
  };

  it('persiste venta completa con detalles, pagos, inventario y outbox en una transaccion', async () => {
    const db = crearDbLocal(crearNombreBdUnico('etapa6_venta_completa'));
    const contenedor = crearContenedorRepositoriosDexie(db);
    await contenedor.persistencia.inicializar();
    await contenedor.caja.guardarCaja(cajaAbierta);

    const casoUsoInv = crearCasoUsoRegistrarMovimientoInventario({
      unidadTrabajo: contenedor.unidadTrabajo,
      generadorUuid: generadorUuidNativo,
      reloj: { ahoraIso: () => '2026-12-08T08:05:00.000Z' },
    });
    await casoUsoInv.ejecutar({
      productoId,
      dispositivoId,
      usuarioId,
      tipo: 'entrada',
      deltaCantidad: crearCantidadEntera(20),
      motivo: 'Compra inicial',
    });

    const casoUsoVenta = crearCasoUsoRegistrarVenta({
      repositorioCaja: contenedor.caja,
      unidadTrabajo: contenedor.unidadTrabajo,
      generadorUuid: generadorUuidNativo,
      reloj: { ahoraIso: () => '2026-12-08T09:00:00.000Z' },
    });

    const resultado = await casoUsoVenta.ejecutar({
      folioLocal: 'V-1001',
      cajaId,
      dispositivoId,
      usuarioId,
      lineas: [
        {
          productoId,
          skuSnapshot: 'SKU-100',
          nombreSnapshot: 'Jabon Liquido 1L',
          cantidad: crearCantidadEntera(4),
          precioUnitarioCentavos: centavosDesdeTexto('45.00'),
          tasaImpuestoPuntosBase: 1600,
          controlaInventario: true,
        },
      ],
      pagos: [{ metodo: 'efectivo', montoCentavos: centavosDesdeTexto('210.00') }],
    });

    expect(resultado.duplicadaOmitida).toBe(false);
    expect(await db.ventas.count()).toBe(1);
    expect(await db.detalles_venta.count()).toBe(1);
    expect(await db.pagos.count()).toBe(1);
    expect(await db.movimientos_inventario.count()).toBe(2);

    const saldo = await contenedor.inventario.obtenerSaldo(productoId);
    expect(saldo?.cantidadDisponible).toBe(crearCantidadEntera(16));

    const eventoOutbox = await contenedor.colaSincronizacion.obtenerPorId?.(
      resultado.operacionOutboxId,
    );
    expect(eventoOutbox?.estado).toBe('pending');
    expect(eventoOutbox?.tipo).toBe('venta_registrada');
    expect(eventoOutbox?.intentos).toBe(0);
    expect(eventoOutbox?.proximoIntentoIso).toBeNull();

    const carga = JSON.parse(eventoOutbox?.cargaJson ?? '{}') as {
      id_operacion?: string;
    };
    expect(carga.id_operacion).toBe(resultado.operacionOutboxId);

    await contenedor.persistencia.cerrar();
  });

  it('revierte toda la transaccion si ocurre un fallo a mitad del registro de venta', async () => {
    const db = crearDbLocal(crearNombreBdUnico('etapa6_rollback'));
    const contenedor = crearContenedorRepositoriosDexie(db);
    await contenedor.persistencia.inicializar();
    await contenedor.caja.guardarCaja(cajaAbierta);

    await contenedor.inventario.registrarMovimiento({
      id: generadorUuidNativo.generar(),
      productoId,
      dispositivoId,
      usuarioId,
      tipo: 'entrada',
      deltaCantidad: crearCantidadEntera(10),
      referenciaOperacionId: null,
      motivo: 'Stock inicial',
      registradoEnIso: '2026-12-08T08:00:00.000Z',
    });

    // Forzar fallo al encolar el outbox dentro de la transaccion de venta
    const spyPut = vi
      .spyOn(db.cola_sincronizacion, 'put')
      .mockRejectedValueOnce(new Error('Fallo simulado en cola_sincronizacion'));

    const casoUsoVenta = crearCasoUsoRegistrarVenta({
      repositorioCaja: contenedor.caja,
      unidadTrabajo: contenedor.unidadTrabajo,
      generadorUuid: generadorUuidNativo,
      reloj: { ahoraIso: () => '2026-12-08T09:15:00.000Z' },
    });

    await expect(
      casoUsoVenta.ejecutar({
        folioLocal: 'V-FAIL',
        cajaId,
        dispositivoId,
        usuarioId,
        lineas: [
          {
            productoId,
            skuSnapshot: 'SKU-100',
            nombreSnapshot: 'Jabon Liquido 1L',
            cantidad: crearCantidadEntera(3),
            precioUnitarioCentavos: centavosDesdeTexto('45.00'),
            tasaImpuestoPuntosBase: 0,
            controlaInventario: true,
          },
        ],
        pagos: [{ metodo: 'efectivo', montoCentavos: centavosDesdeTexto('135.00') }],
      }),
    ).rejects.toThrow();

    spyPut.mockRestore();

    // Ninguna tabla debio quedar parcialmente modificada
    expect(await db.ventas.count()).toBe(0);
    expect(await db.detalles_venta.count()).toBe(0);
    expect(await db.pagos.count()).toBe(0);
    expect(await db.cola_sincronizacion.count()).toBe(0);
    expect(await db.movimientos_inventario.count()).toBe(1);
    const saldo = await contenedor.inventario.obtenerSaldo(productoId);
    expect(saldo?.cantidadDisponible).toBe(crearCantidadEntera(10));

    await contenedor.persistencia.cerrar();
  });

  it('mantiene el mismo UUID en reintentos del outbox con backoff hasta sincronizar', async () => {
    const db = crearDbLocal(crearNombreBdUnico('etapa6_reintentos'));
    const contenedor = crearContenedorRepositoriosDexie(db);
    await contenedor.persistencia.inicializar();
    await contenedor.caja.guardarCaja(cajaAbierta);

    let horaActual = '2026-12-08T10:00:00.000Z';
    const reloj = { ahoraIso: () => horaActual };

    const casoUsoVenta = crearCasoUsoRegistrarVenta({
      repositorioCaja: contenedor.caja,
      unidadTrabajo: contenedor.unidadTrabajo,
      generadorUuid: generadorUuidNativo,
      reloj,
    });

    const ventaCreada = await casoUsoVenta.ejecutar({
      folioLocal: 'V-RETRY',
      cajaId,
      dispositivoId,
      usuarioId,
      lineas: [
        {
          productoId,
          skuSnapshot: 'SKU-200',
          nombreSnapshot: 'Arroz 1kg',
          cantidad: crearCantidadEntera(1),
          precioUnitarioCentavos: centavosDesdeTexto('30.00'),
          tasaImpuestoPuntosBase: 0,
          controlaInventario: false,
        },
      ],
      pagos: [{ metodo: 'efectivo', montoCentavos: centavosDesdeTexto('30.00') }],
    });

    const idsEnviados: string[] = [];
    let fallar = true;
    const servicioSimulado: ServicioSincronizacion = {
      estaDisponible: () => true,
      async enviarOperacion(operacion) {
        idsEnviados.push(operacion.id);
        if (fallar) {
          return { estado: 'error_temporal', detalle: 'Timeout de red' };
        }
        return { estado: 'aceptada', detalle: null };
      },
    };

    const sincronizador = crearCasoUsoSincronizarPendientes({
      colaSincronizacion: contenedor.colaSincronizacion,
      servicioSincronizacion: servicioSimulado,
      generadorUuid: generadorUuidNativo,
      reloj,
      retrasoBaseSegundos: 30,
    });

    // Intento 1: falla temporal -> estado 'failed', intentos = 1, proximoIntentoIso = +30s
    const intento1 = await sincronizador.ejecutar();
    expect(intento1.fallidas).toBe(1);

    const trasFallo = await contenedor.colaSincronizacion.obtenerPorId?.(
      ventaCreada.operacionOutboxId,
    );
    expect(trasFallo?.estado).toBe('failed');
    expect(trasFallo?.intentos).toBe(1);
    expect(trasFallo?.ultimoError).toBe('Timeout de red');
    expect(trasFallo?.proximoIntentoIso).toBe('2026-12-08T10:00:30.000Z');

    // Antes de vencer el backoff (10:00:10) no debe reprocesar
    horaActual = '2026-12-08T10:00:10.000Z';
    const antesDeTiempo = await sincronizador.ejecutar();
    expect(antesDeTiempo.procesadas).toBe(0);

    // Al vencer el backoff (10:00:35) reintenta con EXACTAMENTE el mismo UUID y queda 'synced'
    fallar = false;
    horaActual = '2026-12-08T10:00:35.000Z';
    const intento2 = await sincronizador.ejecutar();
    expect(intento2.sincronizadas).toBe(1);

    const trasExito = await contenedor.colaSincronizacion.obtenerPorId?.(
      ventaCreada.operacionOutboxId,
    );
    expect(trasExito?.estado).toBe('synced');
    expect(trasExito?.intentos).toBe(2);
    expect(trasExito?.ultimoError).toBeNull();
    expect(idsEnviados).toEqual([
      ventaCreada.operacionOutboxId,
      ventaCreada.operacionOutboxId,
    ]);

    await contenedor.persistencia.cerrar();
  });

  it('garantiza idempotencia y ausencia de duplicados al reenviar la misma venta', async () => {
    const db = crearDbLocal(crearNombreBdUnico('etapa6_idempotencia'));
    const contenedor = crearContenedorRepositoriosDexie(db);
    await contenedor.persistencia.inicializar();
    await contenedor.caja.guardarCaja(cajaAbierta);

    const ventaIdFijo = crearUuid('c2000000-0000-4000-8000-000000000010');
    const operacionIdFija = crearUuid('c2000000-0000-4000-8000-000000000011');

    const casoUsoVenta = crearCasoUsoRegistrarVenta({
      repositorioCaja: contenedor.caja,
      unidadTrabajo: contenedor.unidadTrabajo,
      generadorUuid: generadorUuidNativo,
      reloj: { ahoraIso: () => '2026-12-08T10:30:00.000Z' },
    });

    const entrada = {
      ventaId: ventaIdFijo,
      operacionId: operacionIdFija,
      folioLocal: 'V-IDEM-1',
      cajaId,
      dispositivoId,
      usuarioId,
      lineas: [
        {
          productoId,
          skuSnapshot: 'SKU-300',
          nombreSnapshot: 'Aceite 1L',
          cantidad: crearCantidadEntera(2),
          precioUnitarioCentavos: centavosDesdeTexto('50.00'),
          tasaImpuestoPuntosBase: 0,
          controlaInventario: true,
        },
      ],
      pagos: [
        { metodo: 'efectivo' as const, montoCentavos: centavosDesdeTexto('100.00') },
      ],
    };

    const primera = await casoUsoVenta.ejecutar(entrada);
    const segunda = await casoUsoVenta.ejecutar(entrada);

    expect(primera.duplicadaOmitida).toBe(false);
    expect(segunda.duplicadaOmitida).toBe(true);
    expect(segunda.venta.id).toBe(ventaIdFijo);
    expect(segunda.operacionOutboxId).toBe(operacionIdFija);

    expect(await db.ventas.count()).toBe(1);
    expect(await db.movimientos_inventario.count()).toBe(1);
    expect(await db.cola_sincronizacion.count()).toBe(1);

    await contenedor.persistencia.cerrar();
  });

  it('soporta los 5 tipos de movimiento de inventario preservando el historial inmutable', async () => {
    const db = crearDbLocal(crearNombreBdUnico('etapa6_inventario'));
    const contenedor = crearContenedorRepositoriosDexie(db);
    await contenedor.persistencia.inicializar();

    const casoUsoInv = crearCasoUsoRegistrarMovimientoInventario({
      unidadTrabajo: contenedor.unidadTrabajo,
      generadorUuid: generadorUuidNativo,
      reloj: { ahoraIso: () => '2026-12-08T11:00:00.000Z' },
    });

    // 1. Entrada (+20)
    await casoUsoInv.ejecutar({
      productoId,
      dispositivoId,
      usuarioId,
      tipo: 'entrada',
      deltaCantidad: crearCantidadEntera(20),
    });
    // 2. Venta (-5)
    await casoUsoInv.ejecutar({
      productoId,
      dispositivoId,
      usuarioId,
      tipo: 'venta',
      deltaCantidad: crearCantidadEntera(-5),
    });
    // 3. Merma (-2)
    await casoUsoInv.ejecutar({
      productoId,
      dispositivoId,
      usuarioId,
      tipo: 'merma',
      deltaCantidad: crearCantidadEntera(-2),
      motivo: 'Empaque danado',
    });
    // 4. Ajuste (-1)
    await casoUsoInv.ejecutar({
      productoId,
      dispositivoId,
      usuarioId,
      tipo: 'ajuste',
      deltaCantidad: crearCantidadEntera(-1),
      motivo: 'Conteo fisico',
    });
    // 5. Devolucion (+3)
    const ultimo = await casoUsoInv.ejecutar({
      productoId,
      dispositivoId,
      usuarioId,
      tipo: 'devolucion',
      deltaCantidad: crearCantidadEntera(3),
    });

    // 20 - 5 - 2 - 1 + 3 = 15 unidades exactas
    expect(ultimo.saldoActualizado.cantidadDisponible).toBe(crearCantidadEntera(15));

    const historial =
      await contenedor.inventario.listarMovimientosPorProducto(productoId);
    expect(historial).toHaveLength(5);
    expect(await db.cola_sincronizacion.count()).toBe(5);

    // Validar signo invalido (merma positiva rechazada)
    await expect(
      casoUsoInv.ejecutar({
        productoId,
        dispositivoId,
        usuarioId,
        tipo: 'merma',
        deltaCantidad: crearCantidadEntera(2),
      }),
    ).rejects.toThrow(ErrorDominio);

    await contenedor.persistencia.cerrar();
  });

  it('persiste tickets suspendidos y los recupera tras recarga y cierre de navegador offline', async () => {
    const nombreBd = crearNombreBdUnico('etapa6_tickets');
    const db1 = crearDbLocal(nombreBd);
    const contenedor1 = crearContenedorRepositoriosDexie(db1);
    await contenedor1.persistencia.inicializar();

    const suspender = crearCasoUsoSuspenderTicket({
      repositorioTickets: contenedor1.ticketsSuspendidos,
      generadorUuid: generadorUuidNativo,
      reloj: { ahoraIso: () => '2026-12-08T12:00:00.000Z' },
    });

    const ticketGuardado = await suspender.ejecutar({
      etiqueta: 'Cliente mostrador 2',
      cajaId,
      dispositivoId,
      usuarioId,
      lineas: [
        {
          productoId,
          skuSnapshot: 'SKU-500',
          nombreSnapshot: 'Pan Integral',
          cantidad: crearCantidadEntera(2),
          precioUnitarioCentavos: centavosDesdeTexto('42.50'),
          descuentoCentavos: centavosDesdeTexto('0.00'),
          tasaImpuestoPuntosBase: 0,
        },
      ],
      nota: 'Fue por efectivo al auto',
    });

    // Simular cierre de navegador / recarga cerrando completamente IndexedDB
    await contenedor1.persistencia.cerrar();

    const db2 = crearDbLocal(nombreBd);
    const contenedor2 = crearContenedorRepositoriosDexie(db2);
    await contenedor2.persistencia.inicializar();

    const activos = await contenedor2.ticketsSuspendidos.listarActivosPorCaja(cajaId);
    expect(activos).toHaveLength(1);
    expect(activos[0]?.id).toBe(ticketGuardado.id);
    expect(activos[0]?.totalEstimadoCentavos).toBe(8500);

    const recuperar = crearCasoUsoRecuperarTicket({
      repositorioTickets: contenedor2.ticketsSuspendidos,
      reloj: { ahoraIso: () => '2026-12-08T12:05:00.000Z' },
    });

    const recuperado = await recuperar.ejecutar(ticketGuardado.id);
    expect(recuperado.estado).toBe('recuperado');
    expect(recuperado.lineas).toHaveLength(1);

    // Ya no aparece en activos y un segundo intento de recuperacion lanza error
    expect(
      await contenedor2.ticketsSuspendidos.listarActivosPorCaja(cajaId),
    ).toHaveLength(0);
    await expect(recuperar.ejecutar(ticketGuardado.id)).rejects.toThrow(ErrorDominio);

    await contenedor2.persistencia.cerrar();
  });
});
