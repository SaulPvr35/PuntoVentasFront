import type { Centavos } from '@domain/value-objects/money';
import type { Uuid } from '@domain/value-objects/uuid';

export type MetodoPago =
  'efectivo' | 'tarjeta_debito' | 'tarjeta_credito' | 'transferencia';

export type EstadoPago = 'aplicado' | 'pendiente_verificacion' | 'revertido';

/**
 * Regla de negocio: nunca afirmar que una tarjeta fue aprobada sin autorizacion real
 * del proveedor de pagos (codigoAutorizacion + proveedorPago).
 */
export type EstadoAutorizacionPago =
  'no_requerida' | 'pendiente_autorizacion' | 'autorizado_externo' | 'rechazado';

export interface Pago {
  readonly id: Uuid;
  readonly ventaId: Uuid;
  readonly metodo: MetodoPago;
  readonly montoCentavos: Centavos;
  readonly referenciaExterna: string | null;
  readonly estado: EstadoPago;
  readonly estadoAutorizacion?: EstadoAutorizacionPago;
  readonly proveedorPago?: string | null;
  readonly codigoAutorizacion?: string | null;
  readonly registradoEnIso: string;
}
