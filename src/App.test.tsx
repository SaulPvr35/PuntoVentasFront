import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '@/App';

describe('App (base tecnica Etapa 2)', () => {
  it('renderiza la estructura base con tokens del Design System y alias resueltos', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', {
        name: /Entorno Frontend POS Offline-First configurado/i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByRole('status')).toHaveTextContent(/En linea|Modo offline/i);
    expect(screen.getByText('$0.00')).toHaveClass('cifra-tabular');
  });
});
