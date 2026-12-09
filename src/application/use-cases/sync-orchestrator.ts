import type { RepositorioColaSincronizacion } from '@application/ports/repositories';
import type { CasoUsoPullSincronizacion } from '@application/use-cases/sync-pull';
import type { CasoUsoPushSincronizacion } from '@application/use-cases/sync-push';

export type EstadoCoordinadorSync = 'al_dia' | 'pendiente' | 'sincronizando' | 'error';

export interface SnapshotEstadoSync {
  readonly estado: EstadoCoordinadorSync;
  readonly pendientes: number;
  readonly error: string | null;
}

export interface DependenciasCoordinadorSync {
  readonly casoUsoPush: CasoUsoPushSincronizacion;
  readonly casoUsoPull: CasoUsoPullSincronizacion;
  readonly colaSincronizacion: RepositorioColaSincronizacion;
  readonly intervaloMs?: number;
  readonly estaEnLinea?: () => boolean;
  readonly alCambiarEstado?: (snapshot: SnapshotEstadoSync) => void;
}

export interface CoordinadorSincronizacion {
  iniciar(): void;
  detener(): void;
  notificarNuevaOperacionPendiente(): void;
  ejecutarCicloAhora(): Promise<void>;
}

/**
 * Orquestador no bloqueante de sincronizacion (Push + Pull).
 * Disparadores: al iniciar, al recuperar conexion (online), periodico y al encolar nuevas operaciones.
 * Nunca bloquea la ejecucion de ventas locales.
 */
export function crearCoordinadorSincronizacion(
  dependencias: DependenciasCoordinadorSync,
): CoordinadorSincronizacion {
  const intervaloMs = dependencias.intervaloMs ?? 60_000;
  const verificarEnLinea =
    dependencias.estaEnLinea ??
    (() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  let enEjecucion = false;
  let detenido = false;
  let temporizador: ReturnType<typeof setInterval> | null = null;
  let manejadorOnline: (() => void) | null = null;

  async function reportarEstadoActual(
    errorExplicito: string | null = null,
  ): Promise<void> {
    if (detenido) {
      return;
    }
    try {
      const pendientes = await dependencias.colaSincronizacion.listarPendientes(200);
      if (detenido) {
        return;
      }
      const hayFallidas = pendientes.some((op) => op.estado === 'failed');

      if (errorExplicito) {
        dependencias.alCambiarEstado?.({
          estado: 'error',
          pendientes: pendientes.length,
          error: errorExplicito,
        });
        return;
      }

      dependencias.alCambiarEstado?.({
        estado: hayFallidas ? 'error' : pendientes.length > 0 ? 'pendiente' : 'al_dia',
        pendientes: pendientes.length,
        error: hayFallidas ? 'Operaciones pendientes con reintento programado' : null,
      });
    } catch {
      // Si la BD se cerro al desmontar o cerrar pestana, ignorar silenciosamente
    }
  }

  async function ejecutarCicloAhora(): Promise<void> {
    if (enEjecucion || detenido) {
      return;
    }
    if (!verificarEnLinea()) {
      await reportarEstadoActual();
      return;
    }

    enEjecucion = true;
    try {
      const conteoPrevio = (await dependencias.colaSincronizacion.listarPendientes(200))
        .length;
      if (detenido) {
        return;
      }

      dependencias.alCambiarEstado?.({
        estado: 'sincronizando',
        pendientes: conteoPrevio,
        error: null,
      });

      const resPush = await dependencias.casoUsoPush.ejecutar();
      const resPull = await dependencias.casoUsoPull.ejecutar();

      if (resPush.omitidoPorSinBackend && resPull.omitidoPorSinBackend) {
        await reportarEstadoActual();
        return;
      }

      if (resPush.conflictos > 0 || resPull.conflictosStockNegativo > 0) {
        await reportarEstadoActual(
          'Se detectaron conflictos de sincronizacion para revision administrativa',
        );
        return;
      }

      await reportarEstadoActual();
    } catch (error) {
      if (detenido) {
        return;
      }
      const mensaje =
        error instanceof Error ? error.message : 'Fallo durante la sincronizacion.';
      await reportarEstadoActual(mensaje);
    } finally {
      enEjecucion = false;
    }
  }

  function iniciar(): void {
    detenido = false;
    // 1. Sincronizacion al iniciar (no bloqueante)
    void ejecutarCicloAhora();

    // 2. Sincronizacion al recuperar conexion
    if (typeof window !== 'undefined' && !manejadorOnline) {
      manejadorOnline = () => {
        void ejecutarCicloAhora();
      };
      window.addEventListener('online', manejadorOnline);
    }

    // 3. Sincronizacion periodica mientras la aplicacion esta activa
    if (!temporizador && intervaloMs > 0) {
      temporizador = setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) {
          return;
        }
        void ejecutarCicloAhora();
      }, intervaloMs);
    }
  }

  function detener(): void {
    detenido = true;
    if (temporizador) {
      clearInterval(temporizador);
      temporizador = null;
    }
    if (typeof window !== 'undefined' && manejadorOnline) {
      window.removeEventListener('online', manejadorOnline);
      manejadorOnline = null;
    }
  }

  function notificarNuevaOperacionPendiente(): void {
    // 4. Sincronizacion al registrar nuevas operaciones pendientes (no bloqueante)
    void ejecutarCicloAhora();
  }

  return {
    iniciar,
    detener,
    notificarNuevaOperacionPendiente,
    ejecutarCicloAhora,
  };
}
