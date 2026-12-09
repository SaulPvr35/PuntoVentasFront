import {
  type CantidadDecimal,
  type Centavos,
  type DescuentoAplicable,
  type DetalleVenta,
  type EntradaPagoCalculo,
  ErrorDominio,
  type MovimientoInventario,
  type Pago,
  type Uuid,
  type Venta,
  crearCentavosNoNegativos,
  negarCantidad,
  resolverEstadoAutorizacionPago,
} from '@domain/index';
import type {
  OperacionSincronizacion,
  RepositorioCaja,
  UnidadTrabajoLocal,
} from '@application/ports/repositories';
import type { GeneradorUuid, RelojSistema } from '@application/ports/services';
import { validarVenta } from '@application/use-cases/validate-sale';

export interface LineaEntradaVenta {
  readonly productoId: Uuid;
  readonly varianteId?: Uuid | null;
  readonly skuSnapshot: string;
  readonly nombreSnapshot: string;
  readonly cantidad: CantidadDecimal;
  readonly permiteDecimales?: boolean;
  readonly precioUnitarioCentavos: Centavos;
  readonly descuentoCentavos?: Centavos;
  readonly descuento?: DescuentoAplicable | null;
  readonly tasaImpuestoPuntosBase: number;
  readonly controlaInventario: boolean;
}

export type PagoEntradaVenta = EntradaPagoCalculo;

export interface EntradaRegistrarVenta {
  /** Permite reintentar la misma operacion de venta de forma idempotente sin nuevo UUID. */
  readonly ventaId?: Uuid;
  readonly operacionId?: Uuid;
  readonly folioLocal: string;
  readonly cajaId: Uuid;
  readonly dispositivoId: Uuid;
  readonly usuarioId: Uuid;
  readonly sucursalId?: Uuid | null;
  readonly lineas: readonly LineaEntradaVenta[];
  readonly descuentoGlobal?: DescuentoAplicable | null;
  readonly pagos: readonly PagoEntradaVenta[];
  readonly nota?: string | null;
}

export interface ResultadoRegistrarVenta {
  readonly venta: Venta;
  readonly pagos: readonly Pago[];
  readonly movimientosInventario: readonly MovimientoInventario[];
  readonly operacionOutboxId: Uuid;
  readonly duplicadaOmitida: boolean;
}

export interface CasoUsoRegistrarVenta {
  ejecutar(entrada: EntradaRegistrarVenta): Promise<ResultadoRegistrarVenta>;
}

export interface DependenciasRegistrarVenta {
  readonly repositorioCaja: RepositorioCaja;
  readonly unidadTrabajo: UnidadTrabajoLocal;
  readonly generadorUuid: GeneradorUuid;
  readonly reloj: RelojSistema;
}

export function crearCasoUsoRegistrarVenta(
  dependencias: DependenciasRegistrarVenta,
): CasoUsoRegistrarVenta {
  return {
    async ejecutar(entrada: EntradaRegistrarVenta): Promise<ResultadoRegistrarVenta> {
      const caja = await dependencias.repositorioCaja.obtenerPorId(entrada.cajaId);
      if (!caja || caja.estado !== 'abierta') {
        throw new ErrorDominio(
          'CAJA_CERRADA',
          'No se puede registrar una venta sin una caja abierta.',
        );
      }

      const ventaId = entrada.ventaId ?? dependencias.generadorUuid.generar();
      const operacionOutboxId =
        entrada.operacionId ?? dependencias.generadorUuid.generar();

      const { totales, resumenPagos } = validarVenta({
        ventaId,
        lineas: entrada.lineas.map((linea) => ({
          cantidad: linea.cantidad,
          permiteDecimales: linea.permiteDecimales,
          precioUnitarioCentavos: linea.precioUnitarioCentavos,
          descuentoCentavos: linea.descuentoCentavos,
          descuento: linea.descuento,
          tasaImpuestoPuntosBase: linea.tasaImpuestoPuntosBase,
        })),
        descuentoGlobal: entrada.descuentoGlobal,
        pagos: entrada.pagos,
      });

      const ahoraIso = dependencias.reloj.ahoraIso();

      const detalles: DetalleVenta[] = entrada.lineas.map((linea, indice) => {
        const calculo = totales.lineas[indice]!;
        return {
          id: dependencias.generadorUuid.generar(),
          ventaId,
          productoId: linea.productoId,
          varianteId: linea.varianteId ?? null,
          skuSnapshot: linea.skuSnapshot,
          nombreSnapshot: linea.nombreSnapshot,
          cantidad: linea.cantidad,
          precioUnitarioCentavos: linea.precioUnitarioCentavos,
          descuentoCentavos: calculo.descuentoCentavos,
          tasaImpuestoPuntosBase: linea.tasaImpuestoPuntosBase,
          impuestoCentavos: calculo.impuestoCentavos,
          subtotalCentavos: calculo.subtotalBrutoCentavos,
          totalLineaCentavos: calculo.totalLineaCentavos,
        };
      });

      const pagos: Pago[] = entrada.pagos.map((pago) => {
        const autorizacion = resolverEstadoAutorizacionPago(pago);
        return {
          id: dependencias.generadorUuid.generar(),
          ventaId,
          metodo: pago.metodo,
          montoCentavos: crearCentavosNoNegativos(pago.montoCentavos),
          referenciaExterna: pago.referenciaExterna ?? null,
          estado: autorizacion.estadoPago,
          estadoAutorizacion: autorizacion.estadoAutorizacion,
          proveedorPago: pago.proveedorPago ?? null,
          codigoAutorizacion: pago.codigoAutorizacion ?? null,
          registradoEnIso: ahoraIso,
        };
      });

      const venta: Venta = {
        id: ventaId,
        sucursalId: entrada.sucursalId ?? null,
        folioLocal: entrada.folioLocal,
        cajaId: entrada.cajaId,
        dispositivoId: entrada.dispositivoId,
        usuarioId: entrada.usuarioId,
        estado: 'completada',
        estadoSincronizacion: 'pendiente',
        detalles,
        subtotalCentavos: totales.subtotalCentavos,
        descuentoTotalCentavos: totales.descuentoTotalCentavos,
        impuestoTotalCentavos: totales.impuestoTotalCentavos,
        totalCentavos: totales.totalCentavos,
        totalPagadoCentavos: resumenPagos.importeRecibidoCentavos,
        cambioCentavos: resumenPagos.cambioCentavos,
        saldoPendienteCentavos: resumenPagos.saldoPendienteCentavos,
        nota: entrada.nota ?? null,
        creadaEnIso: ahoraIso,
      };

      const movimientosInventario: MovimientoInventario[] = entrada.lineas
        .filter((linea) => linea.controlaInventario)
        .map((linea) => ({
          id: dependencias.generadorUuid.generar(),
          sucursalId: entrada.sucursalId ?? null,
          productoId: linea.productoId,
          dispositivoId: entrada.dispositivoId,
          usuarioId: entrada.usuarioId,
          tipo: 'venta',
          deltaCantidad: negarCantidad(linea.cantidad),
          referenciaOperacionId: ventaId,
          motivo: `Venta ${entrada.folioLocal}`,
          registradoEnIso: ahoraIso,
        }));

      const operacionSync: OperacionSincronizacion = {
        id: operacionOutboxId,
        claveIdempotencia: ventaId,
        tipo: 'venta_registrada',
        entidad: 'venta',
        entidadId: ventaId,
        dispositivoId: entrada.dispositivoId,
        cargaJson: JSON.stringify({
          id_operacion: operacionOutboxId,
          clave_idempotencia: ventaId,
          tipo: 'venta_registrada',
          entidad: 'venta',
          entidad_id: ventaId,
          datos: { venta, pagos, movimientosInventario },
        }),
        estado: 'pending',
        intentos: 0,
        ultimoError: null,
        proximoIntentoIso: null,
        creadaEnIso: ahoraIso,
        actualizadaEnIso: ahoraIso,
      };

      return await dependencias.unidadTrabajo.ejecutarEnTransaccion(async (tx) => {
        // Idempotencia: si la venta con este UUID ya fue persistida, no duplicar ni redescontar
        const ventaExistente = await tx.ventas.obtenerPorId(ventaId);
        if (ventaExistente) {
          const outboxExistente =
            (await tx.colaSincronizacion.obtenerPorClaveIdempotencia?.(ventaId)) ?? null;
          return {
            venta: ventaExistente,
            pagos: [],
            movimientosInventario: [],
            operacionOutboxId: outboxExistente?.id ?? operacionOutboxId,
            duplicadaOmitida: true,
          };
        }

        await tx.ventas.guardarConPagos(venta, pagos);
        for (const movimiento of movimientosInventario) {
          await tx.inventario.registrarMovimiento(movimiento);
        }
        await tx.colaSincronizacion.encolar(operacionSync);

        return {
          venta,
          pagos,
          movimientosInventario,
          operacionOutboxId,
          duplicadaOmitida: false,
        };
      });
    },
  };
}
