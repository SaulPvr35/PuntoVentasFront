import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '@/App';

describe('App (Interfaz principal POS — Etapa 7)', () => {
  it('renderiza el layout principal del POS con barra superior, sidebar y catalogo local', async () => {
    render(<App />);

    expect(screen.getByText(/PuntoVentas POS/i)).toBeInTheDocument();
    expect(screen.getByText(/Sucursal Centro \(Demo\)/i)).toBeInTheDocument();
    expect(screen.getByText(/CAJA-01/i)).toBeInTheDocument();
    expect(screen.getByText(/Online|Offline/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getAllByText(/Agua Natural 600ml \(Demo\)/i).length).toBeGreaterThan(
        0,
      );
    });
  });
});
