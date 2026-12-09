import type { RepositorioColaSincronizacion } from '@application/ports/repositories';
import type { GeneradorUuid, RelojSistema } from '@application/ports/services';
import type {
  AdaptadorApiSincronizacion,
  ContextoMultiempresa,
  OperacionPushLaravel,
} from '@application/ports/sync-contracts';
import { calcularProximoIntentoIso } from '@application/use-cases/sync-pending';

export interface ResultadoPushSincronizacion {
  readonly omitidoPorSinBackend: boolean;
  readonly enviadas: number;
  readonly sincronizadas: number;
  readonly conflictos: number;
  readonly fallidas: number;
}

export interface CasoUsoPushSincronizacion {
  ejecutar(limiteLote?: number): Promise<ResultadoPushSincronizacion>;
}

export interface DependenciasPushSincronizacion {
  readonly contexto: ContextoMultiempresa;
  readonly colaSincronizacion: RepositorioColaSincronizacion;
  readonly adaptadorApi: AdaptadorApiSincronizacion;
  readonly generadorUuid: GeneradorUuid;
  readonly reloj: RelojSistema;
  readonly retrasoBaseSegundos?: number;
}

export function crearCasoUsoPushSincronizacion(
  dependencias: DependenciasPushSincronizacion,
): CasoUsoPushSincronizacion {
  const retrasoBase = dependencias.retrasoBaseSegundos ?? 30;

  return {
    async ejecutar(limiteLote = 50): Promise<ResultadoPushSincronizacion> {
      if (!dependencias.adaptadorApi.estaConfigurado()) {
        return {
          omitidoPorSinBackend: true,
          enviadas: 0,
          sincronizadas: 0,
          conflictos: 0,
          fallidas: 0,
        };
      }

      const ahoraIso = dependencias.reloj.ahoraIso();
      const pendientes = await dependencias.colaSincronizacion.listarPendientes(
        limiteLote,
        ahoraIso,
      );

      if (pendientes.length === 0) {
        return {
          omitidoPorSinBackend: false,
          enviadas: 0,
          sincronizadas: 0,
          conflictos: 0,
          fallidas: 0,
        };
      }

      // Marcar como processing incrementando intentos sin cambiar UUID
      for (const op of pendientes) {
        await dependencias.colaSincronizacion.actualizarEstado(
          op.id,
          'processing',
          ahoraIso,
          op.ultimoError,
          null,
        );
      }

      const operacionesPush: OperacionPushLaravel[] = pendientes.map((op) => {
        let datos: unknown;
        try {
          const sobre = JSON.parse(op.cargaJson) as { datos?: unknown };
          datos = sobre.datos ?? sobre;
        } catch {
          datos = op.cargaJson;
        }

        return {
          id_operacion: op.id,
          clave_idempotencia: op.claveIdempotencia,
          tipo: op.tipo,
          entidad: op.entidad,
          entidad_id: op.entidadId,
          negocio_id: op.negocioId ?? dependencias.contexto.negocioId,
          sucursal_id: op.sucursalId ?? dependencias.contexto.sucursalId,
          dispositivo_id: op.dispositivoId,
          ocurrida_en_iso: op.creadaEnIso,
          datos,
        };
      });

      try {
        const respuesta = await dependencias.adaptadorApi.push({
          negocio_id: dependencias.contexto.negocioId,
          sucursal_id: dependencias.contexto.sucursalId,
          dispositivo_id: dependencias.contexto.dispositivoId,
          operaciones: operacionesPush,
        });

        const mapaResultados = new Map(
          respuesta.resultados.map((res) => [res.id_operacion, res]),
        );

        let sincronizadas = 0;
        let conflictos = 0;
        let fallidas = 0;
        const finIso = dependencias.reloj.ahoraIso();

        // Procesar resultados individualmente: nunca marcar synced sin confirmacion explicita
        for (const op of pendientes) {
          const resultado = mapaResultados.get(op.id);
          const intentosActuales = op.intentos + 1;

          if (
            resultado &&
            (resultado.estado === 'aceptada' || resultado.estado === 'duplicada_aceptada')
          ) {
            await dependencias.colaSincronizacion.actualizarEstado(
              op.id,
              'synced',
              finIso,
              null,
              null,
            );
            sincronizadas += 1;
          } else if (resultado && resultado.estado === 'conflicto') {
            const detalleStock =
              typeof resultado.saldo_consolidado_milesimas === 'number' &&
              resultado.saldo_consolidado_milesimas < 0
                ? ` [Stock negativo consolidado: ${String(resultado.saldo_consolidado_milesimas / 1000)}]`
                : '';
            const motivo = `${resultado.detalle ?? 'Conflicto de sincronizacion detectado por el servidor.'}${detalleStock}`;

            await dependencias.colaSincronizacion.actualizarEstado(
              op.id,
              'failed',
              finIso,
              motivo,
              null,
            );
            await dependencias.colaSincronizacion.registrarConflicto({
              id: dependencias.generadorUuid.generar(),
              operacionId: op.id,
              entidad: op.entidad,
              entidadId: op.entidadId,
              motivo,
              resuelto: false,
              detectadoEnIso: finIso,
            });
            conflictos += 1;
          } else {
            const detalle =
              resultado?.detalle ??
              'El servidor no confirmo la operacion; se programo reintento.';
            const proximoIntento = calcularProximoIntentoIso(
              finIso,
              intentosActuales,
              retrasoBase,
            );
            await dependencias.colaSincronizacion.actualizarEstado(
              op.id,
              'failed',
              finIso,
              detalle,
              proximoIntento,
            );
            fallidas += 1;
          }
        }

        return {
          omitidoPorSinBackend: false,
          enviadas: pendientes.length,
          sincronizadas,
          conflictos,
          fallidas,
        };
      } catch (error) {
        const finIso = dependencias.reloj.ahoraIso();
        const mensaje =
          error instanceof Error ? error.message : 'Error de red en sync/push.';

        for (const op of pendientes) {
          const proximoIntento = calcularProximoIntentoIso(
            finIso,
            op.intentos + 1,
            retrasoBase,
          );
          await dependencias.colaSincronizacion.actualizarEstado(
            op.id,
            'failed',
            finIso,
            mensaje,
            proximoIntento,
          );
        }

        return {
          omitidoPorSinBackend: false,
          enviadas: pendientes.length,
          sincronizadas: 0,
          conflictos: 0,
          fallidas: pendientes.length,
        };
      }
    },
  };
}
