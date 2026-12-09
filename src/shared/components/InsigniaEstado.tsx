import type { ReactNode } from 'react';

export type VarianteInsignia = 'exito' | 'advertencia' | 'peligro' | 'info' | 'neutro';

export interface PropiedadesInsigniaEstado {
  readonly variante: VarianteInsignia;
  readonly icono?: ReactNode;
  readonly children: ReactNode;
  readonly role?: 'status';
  readonly ariaLive?: 'polite' | 'assertive';
}

const CLASES_VARIANTE: Record<VarianteInsignia, string> = {
  exito: 'bg-pos-success-bg text-pos-success',
  advertencia: 'bg-pos-warning-bg text-pos-warning',
  peligro: 'bg-pos-danger-bg text-pos-danger',
  info: 'bg-pos-info-bg text-pos-info',
  neutro: 'bg-pos-surface-muted text-pos-text-muted',
};

export function InsigniaEstado({
  variante,
  icono,
  children,
  role,
  ariaLive,
}: PropiedadesInsigniaEstado) {
  return (
    <span
      role={role}
      aria-live={ariaLive}
      className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium ${CLASES_VARIANTE[variante]}`}
    >
      {icono}
      <span>{children}</span>
    </span>
  );
}
