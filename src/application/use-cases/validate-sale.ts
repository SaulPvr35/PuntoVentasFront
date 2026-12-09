import {
  type DescuentoAplicable,
  type EntradaCalculoLinea,
  type EntradaPagoCalculo,
  ErrorDominio,
  type ResultadoCalculoTotalesVenta,
  type ResumenPagosVenta,
  calcularResumenPagos,
  calcularTotalesVenta,
  esUuidValido,
  sumarCentavos,
  validarCantidadParaProducto,
} from '@domain/index';

export interface LineaValidacionVenta extends EntradaCalculoLinea {
  readonly permiteDecimales?: boolean;
}

export interface EntradaValidarVenta {
  readonly ventaId?: string;
  readonly lineas: readonly LineaValidacionVenta[];
  readonly descuentoGlobal?: DescuentoAplicable | null;
  readonly pagos: readonly EntradaPagoCalculo[];
  readonly permitirSaldoPendiente?: boolean;
}

export interface ResultadoValidacionVenta {
  readonly valida: true;
  readonly totales: ResultadoCalculoTotalesVenta;
  readonly resumenPagos: ResumenPagosVenta;
}

/**
 * Valida reglas estructurales, aritmeticas y de pago de una venta antes de registrarla.
 * Independiente de React y de persistencia.
 */
export function validarVenta(entrada: EntradaValidarVenta): ResultadoValidacionVenta {
  if (entrada.ventaId !== undefined && !esUuidValido(entrada.ventaId)) {
    throw new ErrorDominio(
      'UUID_INVALIDO',
      `El identificador de venta "${entrada.ventaId}" no es un UUID valido.`,
    );
  }

  if (entrada.lineas.length === 0) {
    throw new ErrorDominio(
      'VENTA_SIN_DETALLES',
      'Una venta debe contener al menos una linea de detalle.',
    );
  }

  for (const linea of entrada.lineas) {
    validarCantidadParaProducto(linea.cantidad, linea.permiteDecimales ?? true);
  }

  const totales = calcularTotalesVenta(entrada.lineas, {
    descuentoGlobal: entrada.descuentoGlobal,
    pagos: entrada.pagos,
  });

  // Verificacion defensiva de consistencia exacta entre suma de lineas y total
  const sumaLineas = sumarCentavos(
    ...totales.lineas.map((linea) => linea.totalLineaCentavos),
  );
  if (sumaLineas !== totales.totalCentavos) {
    throw new ErrorDominio(
      'INCONSISTENCIA_TOTALES_VENTA',
      'La suma de los detalles no coincide exactamente con el total de la venta.',
    );
  }

  if (entrada.pagos.length === 0 && !entrada.permitirSaldoPendiente) {
    throw new ErrorDominio(
      'PAGO_INSUFICIENTE',
      'Debe registrar al menos un pago para completar la venta.',
    );
  }

  const resumenPagos = calcularResumenPagos(totales.totalCentavos, entrada.pagos);

  if (!resumenPagos.estaCubierta && !entrada.permitirSaldoPendiente) {
    throw new ErrorDominio(
      'PAGO_INSUFICIENTE',
      'El monto pagado es menor al total de la venta.',
    );
  }

  return {
    valida: true,
    totales,
    resumenPagos,
  };
}
