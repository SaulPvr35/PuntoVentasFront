import { describe, expect, it, vi } from 'vitest';
import {
  type Caja,
  ErrorDominio,
  type MovimientoInventario,
  type Pago,
  type SaldoInventario,
  type Venta,
  centavosDesdeTexto,
  crearCantidadEntera,
  crearUuid,
} from '@domain/index';
import type {
  OperacionSincronizacion,
  RepositorioCaja,
  UnidadTrabajoLocal,
} from '@application/ports/repositories';
import { crearCasoUsoRegistrarVenta } from '@application/use-cases/register-sale';

function crearGeneradorUuidSecuencial() {
  let contador = 1;
  return {
    generar() {
      const sufijo = String(contador++).padStart(12, '0');
      return crearUuid(`00000000-0000-4000-8000-${sufijo}`);
    },
  };
}

describe('crearCasoUsoRegistrarVenta', () => {
  const cajaId = crearUuid('11111111-1111-4111-8111-111111111111');
  const dispositivoId = crearUuid('22222222-2222-4222-8222-222222222222');
  const usuarioId = crearUuid('33333333-3333-4333-8333-333333333333');
  const productoId = crearUuid('44444444-4444-4444-8444-444444444444');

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

  it('persiste venta, pagos, movimiento de inventario y cola de sync en una transaccion atomica', async () => {
    const ventasGuardadas: Array<{ venta: Venta; pagos: readonly Pago[] }> = [];
    const movimientosGuardados: MovimientoInventario[] = [];
    const operacionesSync: OperacionSincronizacion[] = [];

    const repositorioCaja: RepositorioCaja = {
      obtenerCajaAbierta: vi.fn(),
      obtenerPorId: vi.fn().mockResolvedValue(cajaAbierta),
      guardarCaja: vi.fn(),
      registrarMovimientoCaja: vi.fn(),
    };

    const unidadTrabajo: UnidadTrabajoLocal = {
      async ejecutarEnTransaccion(trabajo) {
        return trabajo({
          ventas: {
            obtenerPorId: vi.fn(),
            listarPorCaja: vi.fn(),
            guardarConPagos: async (venta, pagos) => {
              ventasGuardadas.push({ venta, pagos });
            },
          },
          inventario: {
            obtenerSaldo: vi.fn(),
            listarMovimientosPorProducto: vi.fn(),
            registrarMovimiento: async (movimiento): Promise<SaldoInventario> => {
              movimientosGuardados.push(movimiento);
              return {
                productoId: movimiento.productoId,
                cantidadDisponible: movimiento.deltaCantidad,
                ultimoMovimientoId: movimiento.id,
                actualizadoEnIso: movimiento.registradoEnIso,
              };
            },
          },
          colaSincronizacion: {
            encolar: async (op) => {
              operacionesSync.push(op);
            },
            listarPendientes: vi.fn(),
            actualizarEstado: vi.fn(),
            registrarConflicto: vi.fn(),
          },
        });
      },
    };

    const casoUso = crearCasoUsoRegistrarVenta({
      repositorioCaja,
      unidadTrabajo,
      generadorUuid: crearGeneradorUuidSecuencial(),
      reloj: { ahoraIso: () => '2026-12-08T10:30:00.000Z' },
    });

    const resultado = await casoUso.ejecutar({
      folioLocal: 'V-0001',
      cajaId,
      dispositivoId,
      usuarioId,
      lineas: [
        {
          productoId,
          skuSnapshot: 'SKU-01',
          nombreSnapshot: 'Cafe Molido 500g',
          cantidad: crearCantidadEntera(2),
          precioUnitarioCentavos: centavosDesdeTexto('120.00'),
          tasaImpuestoPuntosBase: 1600,
          controlaInventario: true,
        },
      ],
      pagos: [
        {
          metodo: 'efectivo',
          montoCentavos: centavosDesdeTexto('300.00'),
        },
      ],
    });

    // 2 * 120.00 = 240.00 + 16% (38.40) = 278.40; pago 300.00 -> cambio 21.60
    expect(resultado.venta.totalCentavos).toBe(27840);
    expect(resultado.venta.cambioCentavos).toBe(2160);
    expect(ventasGuardadas).toHaveLength(1);
    expect(movimientosGuardados).toHaveLength(1);
    expect(movimientosGuardados[0]?.deltaCantidad).toBe(-2000);
    expect(operacionesSync).toHaveLength(1);
    expect(operacionesSync[0]?.claveIdempotencia).toBe(resultado.venta.id);
  });

  it('impide registrar venta si la caja esta cerrada o el pago es insuficiente', async () => {
    const repositorioCajaCerrada: RepositorioCaja = {
      obtenerCajaAbierta: vi.fn(),
      obtenerPorId: vi.fn().mockResolvedValue({ ...cajaAbierta, estado: 'cerrada' }),
      guardarCaja: vi.fn(),
      registrarMovimientoCaja: vi.fn(),
    };

    const unidadTrabajo: UnidadTrabajoLocal = {
      ejecutarEnTransaccion: vi.fn(),
    };

    const casoUso = crearCasoUsoRegistrarVenta({
      repositorioCaja: repositorioCajaCerrada,
      unidadTrabajo,
      generadorUuid: crearGeneradorUuidSecuencial(),
      reloj: { ahoraIso: () => '2026-12-08T10:30:00.000Z' },
    });

    await expect(
      casoUso.ejecutar({
        folioLocal: 'V-0002',
        cajaId,
        dispositivoId,
        usuarioId,
        lineas: [
          {
            productoId,
            skuSnapshot: 'SKU-01',
            nombreSnapshot: 'Cafe Molido 500g',
            cantidad: crearCantidadEntera(1),
            precioUnitarioCentavos: centavosDesdeTexto('100.00'),
            tasaImpuestoPuntosBase: 0,
            controlaInventario: true,
          },
        ],
        pagos: [{ metodo: 'efectivo', montoCentavos: centavosDesdeTexto('100.00') }],
      }),
    ).rejects.toThrow(ErrorDominio);
  });
});
