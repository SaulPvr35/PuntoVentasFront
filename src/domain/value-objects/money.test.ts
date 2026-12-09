import { describe, expect, it } from 'vitest';
import {
  ErrorDominio,
  calcularPorcentajeCentavos,
  centavosDesdeTexto,
  crearCentavos,
  formatearCentavos,
  restarCentavos,
  sumarCentavos,
} from '@domain/index';

describe('value-objects/money', () => {
  it('opera en enteros exactos sin errores de punto flotante', () => {
    const a = centavosDesdeTexto('0.10');
    const b = centavosDesdeTexto('0.20');
    const suma = sumarCentavos(a, b);

    expect(suma).toBe(30);
    expect(formatearCentavos(suma)).toBe('$0.30');
    expect(
      restarCentavos(centavosDesdeTexto('100.00'), centavosDesdeTexto('37.55')),
    ).toBe(6245);
  });

  it('rechaza numeros de punto flotante en crearCentavos', () => {
    expect(() => crearCentavos(12.5)).toThrow(ErrorDominio);
    expect(() => centavosDesdeTexto('12.345')).toThrow(ErrorDominio);
  });

  it('calcula impuestos por puntos base con redondeo half-up exacto', () => {
    const base = centavosDesdeTexto('100.00');
    expect(calcularPorcentajeCentavos(base, 1600)).toBe(1600);

    // 1.03 * 16% = 0.1648 -> 16 centavos; 1.04 * 16% = 0.1664 -> 17 centavos
    expect(calcularPorcentajeCentavos(crearCentavos(103), 1600)).toBe(16);
    expect(calcularPorcentajeCentavos(crearCentavos(104), 1600)).toBe(17);
  });
});
