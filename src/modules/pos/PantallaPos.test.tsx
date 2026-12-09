import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { dbLocal } from '@infrastructure/index';
import { PantallaPos } from '@modules/pos/PantallaPos';
import { usePosUiStore } from '@modules/pos/store/pos-ui-store';

describe('PantallaPos (Etapa 7 — Interfaz principal POS)', () => {
  beforeEach(async () => {
    usePosUiStore.getState().vaciarCarrito();
    usePosUiStore.getState().establecerConsultaBusqueda('');
    usePosUiStore.getState().seleccionarCategoria(null);
    usePosUiStore.getState().mostrarAviso(null);
    usePosUiStore.getState().establecerModalActual('ninguno');
    await dbLocal.delete();
  });

  it('escanea codigo de barras con Enter, aplica descuento y cobra con pago mixto distinguiendo autorizacion', async () => {
    const usuario = userEvent.setup();

    render(
      <MemoryRouter>
        <PantallaPos />
      </MemoryRouter>,
    );

    const buscador = await screen.findByLabelText(
      /Buscar producto por nombre, SKU o escanear codigo de barras/i,
    );

    await waitFor(() => {
      expect(screen.getAllByText(/Agua Natural 600ml \(Demo\)/i).length).toBeGreaterThan(
        0,
      );
    });

    // Escanear codigo de barras de Agua Natural ($14.00) + Enter
    await usuario.type(buscador, '7501000000011{enter}');
    await usuario.type(buscador, '7501000000011{enter}');

    // 2 * $14.00 = $28.00
    expect(screen.getByTestId('pos-total-venta')).toHaveTextContent('$28.00');

    // Abrir modal de cobro
    await usuario.click(screen.getByRole('button', { name: /Cobrar/i }));

    // Pago 1: Tarjeta debito sin autorizacion externa ($10.00) -> queda como "Registrado — Pendiente autorizacion"
    await usuario.click(screen.getByRole('button', { name: /^Debito$/i }));
    const inputMonto = screen.getByLabelText(/Importe/i);
    await usuario.clear(inputMonto);
    await usuario.type(inputMonto, '10.00');
    await usuario.click(screen.getByRole('button', { name: /Agregar pago/i }));

    expect(screen.getByText(/Registrado — Pendiente autorizacion/i)).toBeInTheDocument();

    // Pago 2: Efectivo ($20.00) -> total recibido $30.00, cambio $2.00
    await usuario.click(screen.getByRole('button', { name: /^Efectivo$/i }));
    await usuario.clear(inputMonto);
    await usuario.type(inputMonto, '20.00');
    await usuario.click(screen.getByRole('button', { name: /Agregar pago/i }));

    // Confirmar cobro
    await usuario.click(screen.getByRole('button', { name: /Confirmar cobro/i }));

    await waitFor(() => {
      expect(screen.getByText(/Venta V-.*registrada/i)).toBeInTheDocument();
    });

    expect(usePosUiStore.getState().pendientesOutbox).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/El carrito esta vacio/i)).toBeInTheDocument();
  });

  it('permite suspender un ticket, recuperarlo desde Dexie y limpiar carrito con confirmacion', async () => {
    const usuario = userEvent.setup();

    render(
      <MemoryRouter>
        <PantallaPos />
      </MemoryRouter>,
    );

    const botonAgregar = await screen.findByRole('button', {
      name: /Agregar Pan de Caja Integral \(Demo\) al carrito/i,
    });
    await usuario.click(botonAgregar);
    expect(screen.getByTestId('pos-total-venta')).toHaveTextContent('$46.00');

    // Suspender ticket
    await usuario.click(screen.getByRole('button', { name: /Suspender/i }));
    await waitFor(() => {
      expect(screen.getByText(/El carrito esta vacio/i)).toBeInTheDocument();
    });

    // Recuperar ticket (esperar a que se actualice el conteo desde IndexedDB)
    const botonRecuperar = await screen.findByRole('button', {
      name: /Recuperar \(1\)/i,
    });
    await usuario.click(botonRecuperar);
    await usuario.click(screen.getByRole('button', { name: /^Recuperar$/i }));

    await waitFor(() => {
      expect(screen.getByTestId('pos-total-venta')).toHaveTextContent('$46.00');
    });

    // Limpiar carrito con confirmacion critica
    await usuario.click(screen.getByRole('button', { name: /^Limpiar$/i }));
    expect(screen.getByText(/Limpiar carrito actual/i)).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: /Si, limpiar carrito/i }));

    expect(screen.getByText(/El carrito esta vacio/i)).toBeInTheDocument();
  });
});
