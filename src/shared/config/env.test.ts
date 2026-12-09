import { describe, expect, it } from 'vitest';
import { analizarEntorno } from '@shared/config/env';

describe('analizarEntorno', () => {
  it('aplica valores por defecto seguros para operacion offline local', () => {
    const resultado = analizarEntorno({});

    expect(resultado.nombreAplicacion).toBe('PuntoVentas POS');
    expect(resultado.entorno).toBe('development');
    expect(resultado.urlBaseApi).toBe('');
    expect(resultado.sincronizacionHabilitada).toBe(false);
  });

  it('interpreta correctamente variables definidas', () => {
    const resultado = analizarEntorno({
      VITE_APP_NAME: 'Caja Central',
      VITE_APP_ENV: 'production',
      VITE_API_BASE_URL: 'https://api.ejemplo.com',
      VITE_SYNC_ENABLED: 'true',
    });

    expect(resultado).toEqual({
      nombreAplicacion: 'Caja Central',
      entorno: 'production',
      urlBaseApi: 'https://api.ejemplo.com',
      sincronizacionHabilitada: true,
    });
  });

  it('rechaza valores de entorno invalidos mediante Zod', () => {
    expect(() =>
      analizarEntorno({
        VITE_APP_ENV: 'invalido',
      }),
    ).toThrow();
  });
});
