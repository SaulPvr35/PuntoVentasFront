import { ErrorDominio } from '@domain/errors/domain-error';

declare const marcaCentavos: unique symbol;

/**
 * Representa un importe monetario exacto en centavos (entero seguro).
 * Prohibido usar numeros de punto flotante para calculos monetarios.
 */
export type Centavos = number & { readonly [marcaCentavos]: 'Centavos' };

export const CENTAVOS_CERO = 0 as Centavos;

export function crearCentavos(valorEntero: number): Centavos {
  if (!Number.isSafeInteger(valorEntero)) {
    throw new ErrorDominio(
      'IMPORTE_INVALIDO',
      `El importe en centavos debe ser un entero seguro. Recibido: ${String(valorEntero)}`,
    );
  }
  return valorEntero as Centavos;
}

export function crearCentavosNoNegativos(valorEntero: number): Centavos {
  const centavos = crearCentavos(valorEntero);
  if (centavos < 0) {
    throw new ErrorDominio(
      'IMPORTE_NEGATIVO_NO_PERMITIDO',
      `El importe no puede ser negativo. Recibido: ${String(valorEntero)}`,
    );
  }
  return centavos;
}

/**
 * Convierte una cadena decimal controlada (ej. "12.50" o "100") a Centavos sin usar float.
 */
export function centavosDesdeTexto(textoImporte: string): Centavos {
  const limpio = textoImporte.trim();
  const coincidencia = /^(-)?(\d+)(?:\.(\d{1,2}))?$/.exec(limpio);

  if (!coincidencia) {
    throw new ErrorDominio(
      'IMPORTE_INVALIDO',
      `Formato de importe invalido (maximo 2 decimales): "${textoImporte}"`,
    );
  }

  const esNegativo = Boolean(coincidencia[1]);
  const parteEntera = Number(coincidencia[2]);
  const parteDecimal = (coincidencia[3] ?? '').padEnd(2, '0');
  const total = parteEntera * 100 + Number(parteDecimal);

  return crearCentavos(esNegativo ? -total : total);
}

export function sumarCentavos(...importes: Centavos[]): Centavos {
  let acumulado = 0;
  for (const importe of importes) {
    acumulado += importe;
  }
  return crearCentavos(acumulado);
}

export function restarCentavos(minuendo: Centavos, sustraendo: Centavos): Centavos {
  return crearCentavos(minuendo - sustraendo);
}

/**
 * Aplica una tasa expresada en puntos base (ej. 1600 = 16.00%) con redondeo half-up exacto.
 */
export function calcularPorcentajeCentavos(base: Centavos, puntosBase: number): Centavos {
  if (!Number.isSafeInteger(puntosBase) || puntosBase < 0 || puntosBase > 100_000) {
    throw new ErrorDominio(
      'TASA_IMPUESTO_INVALIDA',
      `Los puntos base deben ser un entero entre 0 y 100000. Recibido: ${String(puntosBase)}`,
    );
  }

  const producto = BigInt(base) * BigInt(puntosBase);
  const signo = producto < 0n ? -1n : 1n;
  const absoluto = producto < 0n ? -producto : producto;
  const redondeado = (absoluto + 5_000n) / 10_000n;

  return crearCentavos(Number(signo * redondeado));
}

export function formatearCentavos(importe: Centavos, simboloMoneda = '$'): string {
  const esNegativo = importe < 0;
  const absoluto = Math.abs(importe);
  const unidades = Math.floor(absoluto / 100);
  const fraccion = String(absoluto % 100).padStart(2, '0');
  const unidadesFormateadas = unidades.toLocaleString('en-US');

  return `${esNegativo ? '-' : ''}${simboloMoneda}${unidadesFormateadas}.${fraccion}`;
}
