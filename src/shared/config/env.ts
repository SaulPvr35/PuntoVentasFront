import { z } from 'zod';

const esquemaEntorno = z.object({
  VITE_APP_NAME: z.string().min(1).default('PuntoVentas POS'),
  VITE_APP_ENV: z
    .enum(['development', 'staging', 'production', 'test'])
    .default('development'),
  VITE_API_BASE_URL: z.string().default(''),
  VITE_SYNC_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((valor) => valor === 'true'),
});

export interface ConfiguracionEntorno {
  nombreAplicacion: string;
  entorno: 'development' | 'staging' | 'production' | 'test';
  urlBaseApi: string;
  sincronizacionHabilitada: boolean;
}

export function analizarEntorno(
  origen: Record<string, string | undefined>,
): ConfiguracionEntorno {
  const resultado = esquemaEntorno.parse({
    VITE_APP_NAME: origen.VITE_APP_NAME || undefined,
    VITE_APP_ENV: origen.VITE_APP_ENV || undefined,
    VITE_API_BASE_URL: origen.VITE_API_BASE_URL ?? '',
    VITE_SYNC_ENABLED: origen.VITE_SYNC_ENABLED || undefined,
  });

  return {
    nombreAplicacion: resultado.VITE_APP_NAME,
    entorno: resultado.VITE_APP_ENV,
    urlBaseApi: resultado.VITE_API_BASE_URL,
    sincronizacionHabilitada: resultado.VITE_SYNC_ENABLED,
  };
}

export const configuracionEntorno: ConfiguracionEntorno = analizarEntorno({
  VITE_APP_NAME: import.meta.env.VITE_APP_NAME,
  VITE_APP_ENV: import.meta.env.VITE_APP_ENV,
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
  VITE_SYNC_ENABLED: import.meta.env.VITE_SYNC_ENABLED,
});
