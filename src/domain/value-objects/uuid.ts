import { ErrorDominio } from '@domain/errors/domain-error';

declare const marcaUuid: unique symbol;

export type Uuid = string & { readonly [marcaUuid]: 'Uuid' };

const PATRON_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function esUuidValido(valor: string): boolean {
  return PATRON_UUID.test(valor);
}

export function crearUuid(valor: string): Uuid {
  const normalizado = valor.trim().toLowerCase();
  if (!esUuidValido(normalizado)) {
    throw new ErrorDominio(
      'UUID_INVALIDO',
      `El identificador "${valor}" no es un UUID valido.`,
    );
  }
  return normalizado as Uuid;
}
