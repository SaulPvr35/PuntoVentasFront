import type { Centavos } from '@domain/value-objects/money';
import type { CantidadDecimal } from '@domain/value-objects/quantity';
import type { Uuid } from '@domain/value-objects/uuid';

export type EstadoTicketSuspendido = 'activo' | 'recuperado' | 'descartado';

export interface LineaTicketSuspendido {
  readonly productoId: Uuid;
  readonly skuSnapshot: string;
  readonly nombreSnapshot: string;
  readonly cantidad: CantidadDecimal;
  readonly precioUnitarioCentavos: Centavos;
  readonly descuentoCentavos: Centavos;
  readonly tasaImpuestoPuntosBase: number;
}

export interface TicketSuspendido {
  readonly id: Uuid;
  readonly etiqueta: string;
  readonly cajaId: Uuid;
  readonly dispositivoId: Uuid;
  readonly usuarioId: Uuid;
  readonly estado: EstadoTicketSuspendido;
  readonly lineas: readonly LineaTicketSuspendido[];
  readonly totalEstimadoCentavos: Centavos;
  readonly nota: string | null;
  readonly creadoEnIso: string;
  readonly actualizadoEnIso: string;
}
