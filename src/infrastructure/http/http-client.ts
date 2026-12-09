import type {
  ClienteHttp,
  RespuestaHttp,
  SolicitudHttp,
} from '@application/ports/services';

export interface OpcionesClienteHttpFetch {
  readonly urlBase: string;
  readonly encabezadosBase?: Readonly<Record<string, string>>;
  readonly tiempoEsperaPorDefectoMs?: number;
}

export class ClienteHttpFetch implements ClienteHttp {
  private readonly urlBase: string;
  private readonly encabezadosBase: Readonly<Record<string, string>>;
  private readonly tiempoEsperaPorDefectoMs: number;

  constructor(opciones: OpcionesClienteHttpFetch) {
    this.urlBase = opciones.urlBase.replace(/\/+$/, '');
    this.encabezadosBase = opciones.encabezadosBase ?? {};
    this.tiempoEsperaPorDefectoMs = opciones.tiempoEsperaPorDefectoMs ?? 15_000;
  }

  async solicitar<TDato = unknown, TCuerpo = unknown>(
    solicitud: SolicitudHttp<TCuerpo>,
  ): Promise<RespuestaHttp<TDato>> {
    if (!this.urlBase) {
      throw new Error('No hay una URL base configurada para el cliente HTTP.');
    }

    const controlador = new AbortController();
    const tiempoEspera = solicitud.tiempoEsperaMs ?? this.tiempoEsperaPorDefectoMs;
    const temporizador = setTimeout(() => controlador.abort(), tiempoEspera);

    try {
      const rutaNormalizada = solicitud.ruta.startsWith('/')
        ? solicitud.ruta
        : `/${solicitud.ruta}`;
      const respuesta = await fetch(`${this.urlBase}${rutaNormalizada}`, {
        method: solicitud.metodo,
        headers: {
          Accept: 'application/json',
          ...(solicitud.cuerpo !== undefined
            ? { 'Content-Type': 'application/json' }
            : {}),
          ...this.encabezadosBase,
          ...solicitud.encabezados,
        },
        body:
          solicitud.cuerpo !== undefined ? JSON.stringify(solicitud.cuerpo) : undefined,
        signal: controlador.signal,
      });

      const tipoContenido = respuesta.headers.get('content-type') ?? '';
      const dato = tipoContenido.includes('application/json')
        ? ((await respuesta.json()) as TDato)
        : ((await respuesta.text()) as unknown as TDato);

      return {
        codigoEstado: respuesta.status,
        ok: respuesta.ok,
        dato,
      };
    } finally {
      clearTimeout(temporizador);
    }
  }
}
