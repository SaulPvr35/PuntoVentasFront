import type { Centavos } from '@domain/value-objects/money';
import type { Uuid } from '@domain/value-objects/uuid';

export type EstadoCaja = 'abierta' | 'cerrada';

export type TipoMovimientoCaja = 'apertura' | 'ingreso' | 'retiro' | 'cierre';

export interface MovimientoCaja {
  readonly id: Uuid;
  readonly cajaId: Uuid;
  readonly usuarioId: Uuid;
  readonly tipo: TipoMovimientoCaja;
  readonly montoCentavos: Centavos;
  readonly motivo: string | null;
  readonly registradoEnIso: string;
}

export interface Caja {
  readonly id: Uuid;
  readonly dispositivoId: Uuid;
  readonly usuarioAperturaId: Uuid;
  readonly usuarioCierreId: Uuid | null;
  readonly estado: EstadoCaja;
  readonly fondoInicialCentavos: Centavos;
  readonly montoCierreDeclaradoCentavos: Centavos | null;
  readonly abiertaEnIso: string;
  readonly cerradaEnIso: string | null;
}
