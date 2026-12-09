import type { CarritoVenta } from '@domain/index';
import type { RepositorioConfiguracionLocal } from '@application/ports/repositories';

const CLAVE_BORRADOR_CARRITO = 'borrador_carrito_activo';

/**
 * Persiste y recupera el borrador del carrito activo en IndexedDB (configuracion_local)
 * para sobrevivir a recargas o cierres inesperados del navegador.
 */
export async function guardarBorradorCarritoLocal(
  repoConfig: RepositorioConfiguracionLocal,
  carrito: CarritoVenta,
  ahoraIso: string,
): Promise<void> {
  if (carrito.lineas.length === 0) {
    await repoConfig.eliminar(CLAVE_BORRADOR_CARRITO);
    return;
  }

  await repoConfig.guardar({
    clave: CLAVE_BORRADOR_CARRITO,
    valorJson: JSON.stringify(carrito),
    actualizadaEnIso: ahoraIso,
  });
}

export async function recuperarBorradorCarritoLocal(
  repoConfig: RepositorioConfiguracionLocal,
): Promise<CarritoVenta | null> {
  const entrada = await repoConfig.obtener(CLAVE_BORRADOR_CARRITO);
  if (!entrada) {
    return null;
  }

  try {
    const analizado = JSON.parse(entrada.valorJson) as CarritoVenta;
    if (!analizado || !Array.isArray(analizado.lineas) || analizado.lineas.length === 0) {
      return null;
    }
    return analizado;
  } catch {
    return null;
  }
}

export async function limpiarBorradorCarritoLocal(
  repoConfig: RepositorioConfiguracionLocal,
): Promise<void> {
  await repoConfig.eliminar(CLAVE_BORRADOR_CARRITO);
}
