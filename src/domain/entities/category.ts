import type { Uuid } from '@domain/value-objects/uuid';

export interface Categoria {
  readonly id: Uuid;
  readonly sucursalId?: Uuid | null;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly activa: boolean;
  readonly esDatoPrueba?: boolean;
  readonly creadaEnIso: string;
  readonly actualizadaEnIso: string;
}
