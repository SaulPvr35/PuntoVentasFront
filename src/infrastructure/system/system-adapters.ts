import { crearUuid } from '@domain/value-objects/uuid';
import type { GeneradorUuid, RelojSistema } from '@application/ports/services';

export const generadorUuidNativo: GeneradorUuid = {
  generar() {
    if (typeof crypto === 'undefined' || typeof crypto.randomUUID !== 'function') {
      throw new Error('crypto.randomUUID no esta disponible en este entorno.');
    }
    return crearUuid(crypto.randomUUID());
  },
};

export const relojSistemaNativo: RelojSistema = {
  ahoraIso() {
    return new Date().toISOString();
  },
};
