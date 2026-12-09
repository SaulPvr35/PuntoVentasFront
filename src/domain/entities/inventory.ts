import type { CantidadDecimal } from '@domain/value-objects/quantity';
import type { Uuid } from '@domain/value-objects/uuid';

export type TipoMovimientoInventario =
  | 'venta'
  | 'entrada'
  | 'merma'
  | 'ajuste'
  | 'devolucion'
  | 'anulacion_venta'
  | 'compra'
  | 'ajuste_entrada'
  | 'ajuste_salida';

export interface MovimientoInventario {
  readonly id: Uuid;
  readonly sucursalId?: Uuid | null;
  readonly productoId: Uuid;
  readonly dispositivoId: Uuid;
  readonly usuarioId: Uuid;
  readonly tipo: TipoMovimientoInventario;
  /** Delta con signo: negativo para salidas, positivo para entradas. */
  readonly deltaCantidad: CantidadDecimal;
  readonly referenciaOperacionId: Uuid | null;
  readonly motivo: string | null;
  readonly registradoEnIso: string;
}

/**
 * Proyeccion materializada del saldo actual de un producto para consultas rapidas.
 * La fuente historica de verdad siempre son los MovimientoInventario.
 */
export interface SaldoInventario {
  readonly productoId: Uuid;
  readonly sucursalId?: Uuid | null;
  readonly cantidadDisponible: CantidadDecimal;
  readonly ultimoMovimientoId: Uuid | null;
  readonly actualizadoEnIso: string;
}
