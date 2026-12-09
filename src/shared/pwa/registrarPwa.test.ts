import { afterEach, describe, expect, it, vi } from 'vitest';

const mockRegisterSW = vi.fn();

vi.mock('virtual:pwa-register', () => ({
  registerSW: (...args: unknown[]) => mockRegisterSW(...args),
}));

import { registrarPwa } from '@shared/pwa/registrarPwa';

describe('registrarPwa', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('registra el Service Worker cuando navigator.serviceWorker esta disponible', () => {
    const actualizarMock = vi.fn().mockResolvedValue(undefined);
    mockRegisterSW.mockReturnValue(actualizarMock);

    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {},
    });

    const alEstarListoOffline = vi.fn();
    const forzarActualizacion = registrarPwa({ alEstarListoOffline });

    expect(mockRegisterSW).toHaveBeenCalledTimes(1);
    const opcionesEnviadas = mockRegisterSW.mock.calls[0]?.[0] as {
      immediate: boolean;
      onOfflineReady: () => void;
    };
    expect(opcionesEnviadas.immediate).toBe(true);

    opcionesEnviadas.onOfflineReady();
    expect(alEstarListoOffline).toHaveBeenCalledTimes(1);

    forzarActualizacion();
    expect(actualizarMock).toHaveBeenCalledWith(true);
  });
});
