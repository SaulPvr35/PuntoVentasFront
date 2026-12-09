import { ErrorDominio } from '@domain/errors/domain-error';
import type { DescuentoAplicable } from '@domain/entities/cart';
import {
  calcularMontoDescuento,
  prorratearDescuentoGlobal,
} from '@domain/services/discount-rules';
import {
  type EntradaPagoCalculo,
  calcularResumenPagos,
} from '@domain/services/payment-rules';
import {
  CENTAVOS_CERO,
  type Centavos,
  calcularPorcentajeCentavos,
  crearCentavosNoNegativos,
  restarCentavos,
  sumarCentavos,
} from '@domain/value-objects/money';
import {
  type CantidadDecimal,
  multiplicarCentavosPorCantidad,
} from '@domain/value-objects/quantity';

export interface EntradaCalculoLinea {
  readonly cantidad: CantidadDecimal;
  readonly precioUnitarioCentavos: Centavos;
  readonly descuentoCentavos?: Centavos;
  readonly descuento?: DescuentoAplicable | null;
  readonly tasaImpuestoPuntosBase: number;
}

export interface ResultadoCalculoLinea {
  readonly subtotalBrutoCentavos: Centavos;
  readonly descuentoCentavos: Centavos;
  readonly descuentoGlobalProrrateadoCentavos: Centavos;
  readonly baseImponibleCentavos: Centavos;
  readonly impuestoCentavos: Centavos;
  readonly totalLineaCentavos: Centavos;
}

export interface ResultadoCalculoTotalesVenta {
  readonly lineas: readonly ResultadoCalculoLinea[];
  readonly subtotalCentavos: Centavos;
  readonly descuentoLineasCentavos: Centavos;
  readonly descuentoGlobalCentavos: Centavos;
  readonly descuentoTotalCentavos: Centavos;
  readonly baseImponibleCentavos: Centavos;
  readonly impuestoTotalCentavos: Centavos;
  readonly totalCentavos: Centavos;
  readonly importeRecibidoCentavos: Centavos;
  readonly cambioCentavos: Centavos;
  readonly saldoPendienteCentavos: Centavos;
}

/**
 * Calcula una linea individual usando aritmetica entera exacta con redondeo half-up.
 */
export function calcularLineaVenta(
  entrada: EntradaCalculoLinea,
  descuentoGlobalProrrateado: Centavos = CENTAVOS_CERO,
): ResultadoCalculoLinea {
  if (entrada.cantidad <= 0) {
    throw new ErrorDominio(
      'CANTIDAD_INVALIDA',
      'La cantidad de una linea de venta debe ser mayor que cero.',
    );
  }

  const precioUnitario = crearCentavosNoNegativos(entrada.precioUnitarioCentavos);
  const subtotalBruto = multiplicarCentavosPorCantidad(precioUnitario, entrada.cantidad);

  const descuentoLinea = entrada.descuento
    ? calcularMontoDescuento(subtotalBruto, entrada.descuento)
    : crearCentavosNoNegativos(entrada.descuentoCentavos ?? CENTAVOS_CERO);

  if (descuentoLinea > subtotalBruto) {
    throw new ErrorDominio(
      'DESCUENTO_EXCEDE_SUBTOTAL',
      'El descuento de la linea no puede superar su subtotal bruto.',
    );
  }

  const netoTrasLinea = restarCentavos(subtotalBruto, descuentoLinea);
  const prorrateado = crearCentavosNoNegativos(descuentoGlobalProrrateado);

  if (prorrateado > netoTrasLinea) {
    throw new ErrorDominio(
      'DESCUENTO_EXCEDE_SUBTOTAL',
      'El descuento total asignado a la linea supera su subtotal.',
    );
  }

  const baseImponible = restarCentavos(netoTrasLinea, prorrateado);
  const impuesto = calcularPorcentajeCentavos(
    baseImponible,
    entrada.tasaImpuestoPuntosBase,
  );
  const totalLinea = sumarCentavos(baseImponible, impuesto);

  return {
    subtotalBrutoCentavos: subtotalBruto,
    descuentoCentavos: sumarCentavos(descuentoLinea, prorrateado),
    descuentoGlobalProrrateadoCentavos: prorrateado,
    baseImponibleCentavos: baseImponible,
    impuestoCentavos: impuesto,
    totalLineaCentavos: totalLinea,
  };
}

export interface OpcionesCalculoTotalesVenta {
  readonly descuentoGlobal?: DescuentoAplicable | null;
  readonly pagos?: readonly EntradaPagoCalculo[];
}

export function calcularTotalesVenta(
  lineasEntrada: readonly EntradaCalculoLinea[],
  opciones: OpcionesCalculoTotalesVenta = {},
): ResultadoCalculoTotalesVenta {
  if (lineasEntrada.length === 0) {
    throw new ErrorDominio(
      'VENTA_SIN_DETALLES',
      'No es posible calcular totales de una venta sin lineas.',
    );
  }

  // Paso 1: calcular subtotales netos por linea antes del descuento global
  const preliminares = lineasEntrada.map((linea) => calcularLineaVenta(linea));
  const basesTrasDescuentoLinea = preliminares.map((item) => item.baseImponibleCentavos);
  const descuentoLineasCentavos = sumarCentavos(
    ...preliminares.map((item) => item.descuentoCentavos),
  );
  const subtotalTrasLineas = sumarCentavos(...basesTrasDescuentoLinea);

  // Paso 2: calcular y prorratear descuento global de manera exacta
  const descuentoGlobalCentavos = calcularMontoDescuento(
    subtotalTrasLineas,
    opciones.descuentoGlobal,
  );
  const prorrateos = prorratearDescuentoGlobal(
    basesTrasDescuentoLinea,
    descuentoGlobalCentavos,
  );

  // Paso 3: recalcular cada linea con su prorrateo para garantizar consistencia linea-total
  const lineas = lineasEntrada.map((linea, indice) =>
    calcularLineaVenta(linea, prorrateos[indice]!),
  );

  const subtotalCentavos = sumarCentavos(
    ...lineas.map((linea) => linea.subtotalBrutoCentavos),
  );
  const descuentoTotalCentavos = sumarCentavos(
    descuentoLineasCentavos,
    descuentoGlobalCentavos,
  );
  const baseImponibleCentavos = sumarCentavos(
    ...lineas.map((linea) => linea.baseImponibleCentavos),
  );
  const impuestoTotalCentavos = sumarCentavos(
    ...lineas.map((linea) => linea.impuestoCentavos),
  );
  const totalCentavos = sumarCentavos(...lineas.map((linea) => linea.totalLineaCentavos));

  const resumenPagos = opciones.pagos
    ? calcularResumenPagos(totalCentavos, opciones.pagos)
    : {
        importeRecibidoCentavos: CENTAVOS_CERO,
        cambioCentavos: CENTAVOS_CERO,
        saldoPendienteCentavos: totalCentavos,
      };

  return {
    lineas,
    subtotalCentavos,
    descuentoLineasCentavos,
    descuentoGlobalCentavos,
    descuentoTotalCentavos,
    baseImponibleCentavos,
    impuestoTotalCentavos,
    totalCentavos,
    importeRecibidoCentavos: resumenPagos.importeRecibidoCentavos,
    cambioCentavos: resumenPagos.cambioCentavos,
    saldoPendienteCentavos: resumenPagos.saldoPendienteCentavos,
  };
}
