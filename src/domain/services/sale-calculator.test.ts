import { describe, expect, it } from 'vitest';
import {
  ErrorDominio,
  calcularTotalesVenta,
  cantidadDesdeTexto,
  centavosDesdeTexto,
  crearCantidadEntera,
} from '@domain/index';

describe('calcularTotalesVenta', () => {
  it('calcula subtotal, descuentos, impuestos y total para piezas y peso', () => {
    const resultado = calcularTotalesVenta([
      {
        cantidad: crearCantidadEntera(2),
        precioUnitarioCentavos: centavosDesdeTexto('50.00'),
        descuentoCentavos: centavosDesdeTexto('10.00'),
        tasaImpuestoPuntosBase: 1600,
      },
      {
        cantidad: cantidadDesdeTexto('0.500'),
        precioUnitarioCentavos: centavosDesdeTexto('80.00'),
        tasaImpuestoPuntosBase: 0,
      },
    ]);

    // Linea 1: 100.00 - 10.00 = 90.00 + 14.40 IVA = 104.40
    // Linea 2: 40.00 + 0 IVA = 40.00
    expect(resultado.subtotalCentavos).toBe(14000);
    expect(resultado.descuentoTotalCentavos).toBe(1000);
    expect(resultado.impuestoTotalCentavos).toBe(1440);
    expect(resultado.totalCentavos).toBe(14440);
  });

  it('lanza error de dominio si no hay lineas o el descuento excede el subtotal', () => {
    expect(() => calcularTotalesVenta([])).toThrow(ErrorDominio);
    expect(() =>
      calcularTotalesVenta([
        {
          cantidad: crearCantidadEntera(1),
          precioUnitarioCentavos: centavosDesdeTexto('20.00'),
          descuentoCentavos: centavosDesdeTexto('25.00'),
          tasaImpuestoPuntosBase: 0,
        },
      ]),
    ).toThrow(ErrorDominio);
  });
});
