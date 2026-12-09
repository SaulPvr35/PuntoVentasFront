import type { ClienteHttp } from '@application/ports/services';
import type {
  AdaptadorApiSincronizacion,
  RespuestaPullSync,
  RespuestaPushSync,
  SolicitudPullSync,
  SolicitudPushSync,
} from '@application/ports/sync-contracts';

export const RUTA_SYNC_PUSH = '/api/v1/sync/push';
export const RUTA_SYNC_PULL = '/api/v1/sync/pull';

/**
 * Adaptador HTTP desacoplado para la futura API Laravel (/api/v1/sync/push y /api/v1/sync/pull).
 * Valida que las respuestas contengan confirmacion estructural antes de aceptarlas.
 */
export class AdaptadorApiLaravelHttp implements AdaptadorApiSincronizacion {
  private readonly clienteHttp: ClienteHttp;
  private readonly habilitado: boolean;

  constructor(clienteHttp: ClienteHttp, habilitado = true) {
    this.clienteHttp = clienteHttp;
    this.habilitado = habilitado;
  }

  estaConfigurado(): boolean {
    return this.habilitado;
  }

  async push(solicitud: SolicitudPushSync): Promise<RespuestaPushSync> {
    if (!this.habilitado) {
      throw new Error('Adaptador de sincronizacion Laravel deshabilitado.');
    }

    const respuesta = await this.clienteHttp.solicitar<
      RespuestaPushSync,
      SolicitudPushSync
    >({
      ruta: RUTA_SYNC_PUSH,
      metodo: 'POST',
      encabezados: {
        'X-Device-Id': solicitud.dispositivo_id,
      },
      cuerpo: solicitud,
    });

    if (!respuesta.ok || !respuesta.dato || !Array.isArray(respuesta.dato.resultados)) {
      throw new Error(
        `Confirmacion invalida del servidor en ${RUTA_SYNC_PUSH} (HTTP ${String(respuesta.codigoEstado)}).`,
      );
    }

    return respuesta.dato;
  }

  async pull(solicitud: SolicitudPullSync): Promise<RespuestaPullSync> {
    if (!this.habilitado) {
      throw new Error('Adaptador de sincronizacion Laravel deshabilitado.');
    }

    const parametros = new URLSearchParams();
    parametros.set('negocio_id', solicitud.negocio_id);
    parametros.set('sucursal_id', solicitud.sucursal_id);
    parametros.set('dispositivo_id', solicitud.dispositivo_id);
    if (solicitud.limite !== undefined) {
      parametros.set('limite', String(solicitud.limite));
    }
    for (const [entidad, cursor] of Object.entries(solicitud.cursores)) {
      if (cursor) {
        parametros.set(`cursor_${entidad}`, cursor);
      }
    }

    const respuesta = await this.clienteHttp.solicitar<RespuestaPullSync>({
      ruta: `${RUTA_SYNC_PULL}?${parametros.toString()}`,
      metodo: 'GET',
      encabezados: {
        'X-Device-Id': solicitud.dispositivo_id,
      },
    });

    if (
      !respuesta.ok ||
      !respuesta.dato ||
      typeof respuesta.dato.deltas !== 'object' ||
      typeof respuesta.dato.nuevos_cursores !== 'object'
    ) {
      throw new Error(
        `Respuesta invalida del servidor en ${RUTA_SYNC_PULL} (HTTP ${String(respuesta.codigoEstado)}).`,
      );
    }

    return respuesta.dato;
  }
}

/**
 * Adaptador explicito cuando el backend Laravel aun no esta configurado o conectado.
 * Nunca simula confirmaciones de sincronizacion inexistentes.
 */
export class AdaptadorApiSinBackend implements AdaptadorApiSincronizacion {
  estaConfigurado(): boolean {
    return false;
  }

  async push(): Promise<RespuestaPushSync> {
    throw new Error('No existe backend configurado para ejecutar sync/push.');
  }

  async pull(): Promise<RespuestaPullSync> {
    throw new Error('No existe backend configurado para ejecutar sync/pull.');
  }
}
