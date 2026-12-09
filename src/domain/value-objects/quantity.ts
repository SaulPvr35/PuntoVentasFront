import { ErrorDominio } from '@domain/errors/domain-error';
import { type Centavos, crearCentavos } from '@domain/value-objects/money';

declare const marcaCantidadDecimal: unique symbol;

/**
 * Escala fija de 3 decimales (milesimas): 1.000 unidad = 1000 milesimas.
 * Permite cantidades enteras y fraccionadas (kg, g, L, m) sin errores de punto flotante.
 */
export const ESCALA_CANTIDAD = 1000;

export type CantidadDecimal = number & {
  readonly [marcaCantidadDecimal]: 'CantidadDecimal';
};

export const CANTIDAD_CERO = 0 as CantidadDecimal;

export function crearCantidadDesdeMilesimas(milesimas: number): CantidadDecimal {
  if (!Number.isSafeInteger(milesimas)) {
    throw new ErrorDominio(
      'CANTIDAD_INVALIDA',
      `La cantidad en milesimas debe ser un entero seguro. Recibido: ${String(milesimas)}`,
    );
  }
  return milesimas as CantidadDecimal;
}

export function crearCantidadEntera(unidades: number): CantidadDecimal {
  if (!Number.isSafeInteger(unidades)) {
    throw new ErrorDominio(
      'CANTIDAD_INVALIDA',
      `La cantidad entera debe ser un numero entero seguro. Recibido: ${String(unidades)}`,
    );
  }
  return crearCantidadDesdeMilesimas(unidades * ESCALA_CANTIDAD);
}

/**
 * Convierte una cadena numerica (hasta 3 decimales, ej. "1.250", "2", "-0.5") a CantidadDecimal.
 */
export function cantidadDesdeTexto(
  textoCantidad: string,
  permiteDecimales = true,
): CantidadDecimal {
  const limpio = textoCantidad.trim();
  const coincidencia = /^(-)?(\d+)(?:\.(\d{1,3}))?$/.exec(limpio);

  if (!coincidencia) {
    throw new ErrorDominio(
      'CANTIDAD_INVALIDA',
      `Formato de cantidad invalido (maximo 3 decimales): "${textoCantidad}"`,
    );
  }

  const esNegativo = Boolean(coincidencia[1]);
  const parteEntera = Number(coincidencia[2]);
  const fraccionCruda = coincidencia[3] ?? '';

  if (!permiteDecimales && fraccionCruda.length > 0 && Number(fraccionCruda) !== 0) {
    throw new ErrorDominio(
      'CANTIDAD_NO_ENTEROS_PERMITIDOS',
      `El producto solo admite cantidades enteras. Recibido: "${textoCantidad}"`,
    );
  }

  const parteDecimal = fraccionCruda.padEnd(3, '0');
  const milesimas = parteEntera * ESCALA_CANTIDAD + Number(parteDecimal);

  return crearCantidadDesdeMilesimas(esNegativo ? -milesimas : milesimas);
}

export function sumarCantidades(...cantidades: CantidadDecimal[]): CantidadDecimal {
  let acumulado = 0;
  for (const cantidad of cantidades) {
    acumulado += cantidad;
  }
  return crearCantidadDesdeMilesimas(acumulado);
}

export function negarCantidad(cantidad: CantidadDecimal): CantidadDecimal {
  return crearCantidadDesdeMilesimas(-cantidad);
}

/**
 * Multiplica precio unitario (Centavos) por CantidadDecimal (milesimas) con redondeo half-up exacto.
 */
export function multiplicarCentavosPorCantidad(
  precioUnitario: Centavos,
  cantidad: CantidadDecimal,
): Centavos {
  const producto = BigInt(precioUnitario) * BigInt(cantidad);
  const signo = producto < 0n ? -1n : 1n;
  const absoluto = producto < 0n ? -producto : producto;
  const redondeado = (absoluto + 500n) / 1000n;

  return crearCentavos(Number(signo * redondeado));
}

export function formatearCantidad(cantidad: CantidadDecimal, decimales?: number): string {
  const esNegativo = cantidad < 0;
  const absoluto = Math.abs(cantidad);
  const enteros = Math.floor(absoluto / ESCALA_CANTIDAD);
  const resto = absoluto % ESCALA_CANTIDAD;

  if (decimales === 0 || (decimales === undefined && resto === 0)) {
    return `${esNegativo ? '-' : ''}${String(enteros)}`;
  }

  const digitos = decimales ?? 3;
  const fraccion = String(resto).padStart(3, '0').slice(0, digitos);
  return `${esNegativo ? '-' : ''}${String(enteros)}.${fraccion}`;
}
