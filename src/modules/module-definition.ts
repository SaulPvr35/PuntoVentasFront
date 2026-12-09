export type IdentificadorModulo =
  'pos' | 'catalog' | 'inventory' | 'cash' | 'reports' | 'audit' | 'settings';

export type EstadoModulo = 'pendiente' | 'activo';

export interface DefinicionModulo {
  readonly id: IdentificadorModulo;
  readonly nombre: string;
  readonly rutaBase: string;
  readonly descripcion: string;
  readonly estado: EstadoModulo;
}
