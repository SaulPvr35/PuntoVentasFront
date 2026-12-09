import {
  type DescuentoAplicable,
  type EntradaCalculoLinea,
  type EntradaPagoCalculo,
  type ResultadoCalculoTotalesVenta,
  calcularTotalesVenta,
} from '@domain/index';

export interface EntradaCalcularTotalVenta {
  readonly lineas: readonly EntradaCalculoLinea[];
  readonly descuentoGlobal?: DescuentoAplicable | null;
  readonly pagos?: readonly EntradaPagoCalculo[];
}

export function calcularTotalVenta(
  entrada: EntradaCalcularTotalVenta,
): ResultadoCalculoTotalesVenta {
  return calcularTotalesVenta(entrada.lineas, {
    descuentoGlobal: entrada.descuentoGlobal,
    pagos: entrada.pagos,
  });
}
