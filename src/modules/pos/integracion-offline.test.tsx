import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '@/App';
import { dbLocal } from '@infrastructure/index';
import { usePosUiStore } from '@modules/pos/store/pos-ui-store';

function reiniciarEstadoUi() {
  const store = usePosUiStore.getState();
  store.vaciarCarrito();
  store.establecerConsultaBusqueda('');
  store.seleccionarCategoria(null);
  store.seleccionarProducto(null);
  store.seleccionarTicket(null);
  store.mostrarAviso(null);
  store.establecerModalActual('ninguno');
  store.establecerProgresoSync('al_dia', 0, null);
}

describe('Etapa 8 — Integracion funcional offline, recuperacion de carrito y recarga', () => {
  beforeEach(async () => {
    reiniciarEstadoUi();
    await dbLocal.delete();
  });

  it('opera offline, recupera el carrito tras cierre inesperado, registra venta y persiste tras recarga', async () => {
    // 1. Simular desconexion de internet
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: false,
    });

    const usuario = userEvent.setup();
    const primeraRenderizacion = render(<App />);

    expect(screen.getByText(/^Offline$/i)).toBeInTheDocument();

    // Esperar carga de catalogo desde Dexie
    const botonAgregarPan = await screen.findByRole('button', {
      name: /Agregar Pan de Caja Integral \(Demo\) al carrito/i,
    });

    // Filtrar por nombre mediante repositorio Dexie
    const buscador = screen.getByLabelText(
      /Buscar producto por nombre, SKU o escanear codigo de barras/i,
    );
    await usuario.type(buscador, 'Pan');
    await waitFor(() => {
      expect(screen.getByText(/Resultados \(1\)/i)).toBeInTheDocument();
    });

    await usuario.click(botonAgregarPan);
    expect(screen.getByTestId('pos-total-venta')).toHaveTextContent('$46.00');

    // Esperar a que el borrador del carrito quede guardado en Dexie
    await waitFor(async () => {
      const borrador = await dbLocal.configuracion_local.get('borrador_carrito_activo');
      expect(borrador).toBeDefined();
    });

    // 2. Simular cierre inesperado del navegador: desmontar app, vaciar Zustand y cerrar IndexedDB
    primeraRenderizacion.unmount();
    reiniciarEstadoUi();
    dbLocal.close();

    // 3. Reabrir aplicacion offline -> el carrito debe recuperarse desde Dexie automaticamente
    const segundaRenderizacion = render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('pos-total-venta')).toHaveTextContent('$46.00');
    });
    expect(
      screen.getByText(/Se recupero el carrito en curso desde almacenamiento local/i),
    ).toBeInTheDocument();

    // 4. Cobrar la venta offline en efectivo ($50.00 -> cambio $4.00)
    await usuario.click(screen.getByRole('button', { name: /Cobrar/i }));
    const inputMonto = screen.getByLabelText(/Importe/i);
    await usuario.type(inputMonto, '50.00');
    await usuario.click(screen.getByRole('button', { name: /Confirmar cobro/i }));

    await waitFor(() => {
      expect(screen.getByText(/Venta V-.*registrada/i)).toBeInTheDocument();
    });

    // Verificar en la barra superior el estado de pendientes de sincronizacion
    expect(screen.getByText(/Pendientes de sincronizacion: 1/i)).toBeInTheDocument();

    // 5. Simular recarga de pagina tras la venta y verificar datos reales en Dexie + Operaciones recientes
    segundaRenderizacion.unmount();
    reiniciarEstadoUi();
    dbLocal.close();

    render(<App />);

    const botonRecientes = await screen.findByRole('button', {
      name: /Recientes \(1\)/i,
    });
    expect(await dbLocal.ventas.count()).toBe(1);
    expect(await dbLocal.pagos.count()).toBe(1);
    expect(await dbLocal.cola_sincronizacion.count()).toBe(1);

    await usuario.click(botonRecientes);
    const dialogo = screen.getByRole('dialog');
    expect(
      within(dialogo).getByText(/Operaciones recientes \(Local IndexedDB\)/i),
    ).toBeInTheDocument();
    expect(within(dialogo).getByText('$46.00')).toBeInTheDocument();

    // Restaurar navigator.onLine
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: true,
    });
  });

  it('muestra claramente los estados visuales de interfaz: Online, Offline, Pendientes, Sincronizando y Error', async () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: true,
    });

    render(<App />);
    expect(screen.getByText(/^Online$/i)).toBeInTheDocument();

    // Estado Sincronizando
    usePosUiStore.getState().establecerProgresoSync('sincronizando', 2);
    await waitFor(() => {
      expect(screen.getByText(/Sincronizando\.\.\./i)).toBeInTheDocument();
    });

    // Estado Error
    usePosUiStore
      .getState()
      .establecerProgresoSync('error', 2, 'Sin respuesta del servidor');
    await waitFor(() => {
      expect(
        screen.getByText(/Error sync: Sin respuesta del servidor/i),
      ).toBeInTheDocument();
    });
  });
});
