export type EstadoPersistenciaLocal = 'no_inicializada' | 'lista' | 'error';

/**
 * Punto de extension para el motor de persistencia local (IndexedDB + Dexie.js).
 */
export interface AdaptadorPersistenciaLocal {
  readonly nombreBaseDatos: string;
  readonly versionEsquema: number;
  obtenerEstado(): EstadoPersistenciaLocal;
  inicializar(): Promise<void>;
  cerrar(): Promise<void>;
}
