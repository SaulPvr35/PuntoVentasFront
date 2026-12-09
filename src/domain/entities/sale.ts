import type { Centavos } from '@domain/value-objects/money';
import type { CantidadDecimal } from '@domain/value-objects/quantity';
import type { Uuid } from '@domain/value-objects/uuid';

export type EstadoVenta = 'completada' | 'anulada';

export type EstadoSincronizacion = 'pendiente' | 'sincronizada' | 'conflicto';

export interface DetalleVenta {
  readonly id: Uuid;
  readonly ventaId: Uuid;
  readonly productoId: Uuid;
  readonly varianteId?: Uuid | null;
  readonly skuSnapshot: string;
  readonly nombreSnapshot: string;
  readonly cantidad: CantidadDecimal;
  readonly precioUnitarioCentavos: Centavos;
  readonly descuentoCentavos: Centavos;
  readonly tasaImpuestoPuntosBase: number;
  readonly impuestoCentavos: Centavos;
  readonly subtotalCentavos: Centavos;
  readonly totalLineaCentavos: Centavos;
}

export interface Venta {
  readonly id: Uuid;
  readonly sucursalId?: Uuid | null;
  readonly folioLocal: string;
  readonly cajaId: Uuid;
  readonly dispositivoId: Uuid;
  readonly usuarioId: Uuid;
  readonly estado: EstadoVenta;
  readonly estadoSincronizacion: EstadoSincronizacion;
  readonly detalles: readonly DetalleVenta[];
  readonly subtotalCentavos: Centavos;
  readonly descuentoTotalCentavos: Centavos;
  readonly impuestoTotalCentavos: Centavos;
  readonly totalCentavos: Centavos;
  readonly totalPagadoCentavos: Centavos;
  readonly cambioCentavos: Centavos;
  readonly saldoPendienteCentavos?: Centavos;
  readonly nota: string | null;
  readonly creadaEnIso: string;
}
