export type FechaIso = string;

export interface PaginacionSolicitud {
  readonly pagina: number;
  readonly tamanoPagina: number;
}

export interface PaginacionResultado<T> {
  readonly elementos: readonly T[];
  readonly total: number;
  readonly pagina: number;
  readonly tamanoPagina: number;
}

export type ResultadoOperacion<TDato, TError = string> =
  | { readonly ok: true; readonly dato: TDato }
  | { readonly ok: false; readonly error: TError };
