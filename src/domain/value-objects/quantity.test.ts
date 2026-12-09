import { describe, expect, it } from 'vitest';
import {
  ErrorDominio,
  cantidadDesdeTexto,
  centavosDesdeTexto,
  crearCantidadEntera,
  formatearCantidad,
  multiplicarCentavosPorCantidad,
  sumarCantidades,
} from '@domain/index';

describe('value-objects/quantity', () => {
  it('soporta cantidades enteras y decimales controladas por peso/volumen', () => {
    const q1 = cantidadDesdeTexto('0.250');
    const q2 = cantidadDesdeTexto('0.750');
    const suma = sumarCantidades(q1, q2);

    expect(suma).toBe(crearCantidadEntera(1));
    expect(formatearCantidad(q1)).toBe('0.250');
    expect(formatearCantidad(suma)).toBe('1');
  });

  it('rechaza decimales cuando el producto no los permite', () => {
    expect(() => cantidadDesdeTexto('1.5', false)).toThrow(ErrorDominio);
    expect(cantidadDesdeTexto('3', false)).toBe(crearCantidadEntera(3));
  });

  it('multiplica precio en centavos por cantidad decimal con redondeo exacto', () => {
    // 1.350 kg a $89.90/kg = $121.365 -> $121.37 (12137 centavos)
    const precio = centavosDesdeTexto('89.90');
    const cantidad = cantidadDesdeTexto('1.350');

    expect(multiplicarCentavosPorCantidad(precio, cantidad)).toBe(12137);
  });
});
