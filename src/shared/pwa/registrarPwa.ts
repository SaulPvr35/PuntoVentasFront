import { registerSW } from 'virtual:pwa-register';

export interface OpcionesRegistroPwa {
  alEstarListoOffline?: () => void;
  alRequerirActualizacion?: () => void;
  alFallarRegistro?: (error: unknown) => void;
}

export function registrarPwa(opciones: OpcionesRegistroPwa = {}): () => void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return () => {};
  }

  const actualizarServiceWorker = registerSW({
    immediate: true,
    onOfflineReady() {
      opciones.alEstarListoOffline?.();
    },
    onNeedRefresh() {
      opciones.alRequerirActualizacion?.();
    },
    onRegisterError(error) {
      opciones.alFallarRegistro?.(error);
    },
  });

  return () => {
    void actualizarServiceWorker(true);
  };
}
