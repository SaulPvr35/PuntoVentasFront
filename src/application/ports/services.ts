import type { Uuid } from '@domain/index';
import type { OperacionSincronizacion } from '@application/ports/repositories';

export interface GeneradorUuid {
  generar(): Uuid;
}

export interface RelojSistema {
  ahoraIso(): string;
}

export type MetodoHttp = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface SolicitudHttp<TCuerpo = unknown> {
  readonly ruta: string;
  readonly metodo: MetodoHttp;
  readonly encabezados?: Readonly<Record<string, string>>;
  readonly cuerpo?: TCuerpo;
  readonly tiempoEsperaMs?: number;
}

export interface RespuestaHttp<TDato = unknown> {
  readonly codigoEstado: number;
  readonly ok: boolean;
  readonly dato: TDato;
}

export interface ClienteHttp {
  solicitar<TDato = unknown, TCuerpo = unknown>(
    solicitud: SolicitudHttp<TCuerpo>,
  ): Promise<RespuestaHttp<TDato>>;
}

export interface ResultadoEnvioOperacion {
  readonly estado: 'aceptada' | 'conflicto' | 'error_temporal';
  readonly detalle: string | null;
}

export interface ServicioSincronizacion {
  estaDisponible(): boolean;
  enviarOperacion(operacion: OperacionSincronizacion): Promise<ResultadoEnvioOperacion>;
}
