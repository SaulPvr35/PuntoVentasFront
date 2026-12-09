import type { RepositorioColaSincronizacion } from '@application/ports/repositories';
import type {
  GeneradorUuid,
  RelojSistema,
  ServicioSincronizacion,
} from '@application/ports/services';

export interface ResultadoSincronizacion {
  readonly procesadas: number;
  readonly sincronizadas: number;
  readonly conflictos: number;
  readonly fallidas: number;
  readonly omitidoPorOffline: boolean;
}

export interface CasoUsoSincronizarPendientes {
  ejecutar(limiteLote?: number): Promise<ResultadoSincronizacion>;
}

export interface DependenciasSincronizarPendientes {
  readonly colaSincronizacion: RepositorioColaSincronizacion;
  readonly servicioSincronizacion: ServicioSincronizacion;
  readonly generadorUuid: GeneradorUuid;
  readonly reloj: RelojSistema;
  /** Retraso base en segundos para backoff exponencial (por defecto 30s). */
  readonly retrasoBaseSegundos?: number;
}

const RETRASO_MAXIMO_SEGUNDOS = 1800; // 30 minutos

export function calcularProximoIntentoIso(
  ahoraIso: string,
  numeroIntentos: number,
  retrasoBaseSegundos = 30,
): string {
  const exponente = Math.max(0, numeroIntentos - 1);
  const segundos = Math.min(
    retrasoBaseSegundos * Math.pow(2, exponente),
    RETRASO_MAXIMO_SEGUNDOS,
  );
  const fechaBase = new Date(ahoraIso);
  return new Date(fechaBase.getTime() + segundos * 1000).toISOString();
}

export function crearCasoUsoSincronizarPendientes(
  dependencias: DependenciasSincronizarPendientes,
): CasoUsoSincronizarPendientes {
  const retrasoBase = dependencias.retrasoBaseSegundos ?? 30;

  return {
    async ejecutar(limiteLote = 50): Promise<ResultadoSincronizacion> {
      if (!dependencias.servicioSincronizacion.estaDisponible()) {
        return {
          procesadas: 0,
          sincronizadas: 0,
          conflictos: 0,
          fallidas: 0,
          omitidoPorOffline: true,
        };
      }

      const ahoraConsultaIso = dependencias.reloj.ahoraIso();
      const pendientes = await dependencias.colaSincronizacion.listarPendientes(
        limiteLote,
        ahoraConsultaIso,
      );
      let sincronizadas = 0;
      let conflictos = 0;
      let fallidas = 0;

      for (const operacion of pendientes) {
        // Nunca se genera un nuevo UUID al reintentar: se reutiliza siempre operacion.id
        const inicioIso = dependencias.reloj.ahoraIso();
        await dependencias.colaSincronizacion.actualizarEstado(
          operacion.id,
          'processing',
          inicioIso,
          operacion.ultimoError,
          null,
        );

        const respuesta =
          await dependencias.servicioSincronizacion.enviarOperacion(operacion);
        const finIso = dependencias.reloj.ahoraIso();

        if (respuesta.estado === 'aceptada') {
          await dependencias.colaSincronizacion.actualizarEstado(
            operacion.id,
            'synced',
            finIso,
            null,
            null,
          );
          sincronizadas += 1;
        } else if (respuesta.estado === 'conflicto') {
          // Los conflictos se registran en conflictos_sync y marcan el outbox como failed
          await dependencias.colaSincronizacion.actualizarEstado(
            operacion.id,
            'failed',
            finIso,
            respuesta.detalle,
            null,
          );
          await dependencias.colaSincronizacion.registrarConflicto({
            id: dependencias.generadorUuid.generar(),
            operacionId: operacion.id,
            entidad: operacion.entidad,
            entidadId: operacion.entidadId,
            motivo: respuesta.detalle ?? 'Conflicto detectado durante la sincronizacion.',
            resuelto: false,
            detectadoEnIso: finIso,
          });
          conflictos += 1;
        } else {
          const intentosActuales = operacion.intentos + 1;
          const proximoIntento = calcularProximoIntentoIso(
            finIso,
            intentosActuales,
            retrasoBase,
          );
          await dependencias.colaSincronizacion.actualizarEstado(
            operacion.id,
            'failed',
            finIso,
            respuesta.detalle ?? 'Error temporal al sincronizar.',
            proximoIntento,
          );
          fallidas += 1;
        }
      }

      return {
        procesadas: pendientes.length,
        sincronizadas,
        conflictos,
        fallidas,
        omitidoPorOffline: false,
      };
    },
  };
}
