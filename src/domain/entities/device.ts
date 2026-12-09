import type { Uuid } from '@domain/value-objects/uuid';

export type ModalidadOperacion =
  'local_autonomo' | 'cloud_sincronizado' | 'lan_multicaja';

export interface Dispositivo {
  readonly id: Uuid;
  readonly negocioId?: Uuid | null;
  readonly sucursalId?: Uuid | null;
  readonly nombreCaja: string;
  readonly codigoTerminal: string;
  readonly modalidad: ModalidadOperacion;
  readonly activo: boolean;
  readonly registradoEnIso: string;
  readonly ultimaSincronizacionIso: string | null;
}
