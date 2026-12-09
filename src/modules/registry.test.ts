import { describe, expect, it } from 'vitest';
import { REGISTRO_MODULOS, obtenerModuloPorId } from '@modules/registry';

describe('REGISTRO_MODULOS', () => {
  it('contempla los 7 modulos funcionales con identificadores y rutas unicas', () => {
    const idsEsperados = [
      'pos',
      'catalog',
      'inventory',
      'cash',
      'reports',
      'audit',
      'settings',
    ] as const;

    expect(REGISTRO_MODULOS).toHaveLength(7);

    const ids = REGISTRO_MODULOS.map((modulo) => modulo.id);
    const rutas = REGISTRO_MODULOS.map((modulo) => modulo.rutaBase);

    expect(new Set(ids).size).toBe(7);
    expect(new Set(rutas).size).toBe(7);

    for (const id of idsEsperados) {
      expect(obtenerModuloPorId(id)).toBeDefined();
    }
  });
});
