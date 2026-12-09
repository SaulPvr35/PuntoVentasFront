import { ErrorDominio } from '@domain/errors/domain-error';
import type { DescuentoAplicable } from '@domain/entities/cart';
import {
  CENTAVOS_CERO,
  type Centavos,
  calcularPorcentajeCentavos,
  crearCentavos,
  crearCentavosNoNegativos,
  restarCentavos,
  sumarCentavos,
} from '@domain/value-objects/money';

export function validarDescuentoAplicable(descuento: DescuentoAplicable): void {
  if (descuento.tipo === 'monto_fijo') {
    crearCentavosNoNegativos(descuento.montoCentavos);
    return;
  }

  if (
    !Number.isSafeInteger(descuento.puntosBase) ||
    descuento.puntosBase < 0 ||
    descuento.puntosBase > 10_000
  ) {
    throw new ErrorDominio(
      'DESCUENTO_INVALIDO',
      `El descuento porcentual debe estar entre 0 y 10000 puntos base (0% a 100%). Recibido: ${String(descuento.puntosBase)}`,
    );
  }
}

export function calcularMontoDescuento(
  baseCentavos: Centavos,
  descuento: DescuentoAplicable | null | undefined,
): Centavos {
  if (!descuento) {
    return CENTAVOS_CERO;
  }

  validarDescuentoAplicable(descuento);
  const baseValida = crearCentavosNoNegativos(baseCentavos);

  const monto =
    descuento.tipo === 'monto_fijo'
      ? crearCentavosNoNegativos(descuento.montoCentavos)
      : calcularPorcentajeCentavos(baseValida, descuento.puntosBase);

  if (monto > baseValida) {
    throw new ErrorDominio(
      'DESCUENTO_EXCEDE_SUBTOTAL',
      'El descuento aplicado no puede superar el subtotal correspondiente.',
    );
  }

  return monto;
}

/**
 * Prorratea un descuento global en centavos proporcionalmente sobre las bases de cada linea.
 * Garantiza que la suma de los prorrateos sea exactamente igual al descuento global
 * asignando cualquier residuo de redondeo (1 centavo) a la ultima linea con base > 0.
 */
export function prorratearDescuentoGlobal(
  basesPorLinea: readonly Centavos[],
  descuentoGlobalCentavos: Centavos,
): readonly Centavos[] {
  if (descuentoGlobalCentavos === CENTAVOS_CERO || basesPorLinea.length === 0) {
    return basesPorLinea.map(() => CENTAVOS_CERO);
  }

  const totalBases = sumarCentavos(...basesPorLinea);
  if (descuentoGlobalCentavos > totalBases) {
    throw new ErrorDominio(
      'DESCUENTO_EXCEDE_SUBTOTAL',
      'El descuento global no puede superar el subtotal neto de las lineas.',
    );
  }

  if (totalBases === CENTAVOS_CERO) {
    return basesPorLinea.map(() => CENTAVOS_CERO);
  }

  const asignaciones: Centavos[] = [];
  let acumulado = CENTAVOS_CERO;
  let ultimoIndiceConBase = -1;

  for (let i = 0; i < basesPorLinea.length; i += 1) {
    const base = basesPorLinea[i]!;
    if (base > 0) {
      ultimoIndiceConBase = i;
    }
    const proporcional = Number(
      (BigInt(descuentoGlobalCentavos) * BigInt(base)) / BigInt(totalBases),
    );
    const centavos = crearCentavos(proporcional);
    asignaciones.push(centavos);
    acumulado = sumarCentavos(acumulado, centavos);
  }

  const residuo = restarCentavos(descuentoGlobalCentavos, acumulado);
  if (residuo !== CENTAVOS_CERO && ultimoIndiceConBase >= 0) {
    asignaciones[ultimoIndiceConBase] = sumarCentavos(
      asignaciones[ultimoIndiceConBase]!,
      residuo,
    );
  }

  return asignaciones;
}
