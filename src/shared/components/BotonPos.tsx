import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type VarianteBotonPos =
  'primario' | 'cobro' | 'secundario' | 'fantasma' | 'peligro' | 'peligro_sutil';

export type TamanoBotonPos = 'sm' | 'md' | 'lg';

export interface PropiedadesBotonPos extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variante?: VarianteBotonPos;
  readonly tamano?: TamanoBotonPos;
  readonly children: ReactNode;
}

const CLASES_VARIANTE: Record<VarianteBotonPos, string> = {
  primario:
    'bg-pos-cta text-white border border-transparent hover:bg-pos-cta-hover active:bg-sky-900',
  cobro:
    'bg-pos-success text-white border border-transparent hover:bg-green-800 active:bg-green-900 font-semibold',
  secundario:
    'bg-pos-surface text-pos-primary border border-pos-border hover:bg-pos-surface-muted active:bg-slate-200',
  fantasma:
    'bg-transparent text-pos-secondary border border-transparent hover:bg-pos-surface-muted active:bg-slate-200',
  peligro:
    'bg-pos-danger text-white border border-transparent hover:bg-red-800 active:bg-red-900',
  peligro_sutil:
    'bg-pos-surface text-pos-danger border border-red-300 hover:bg-pos-danger-bg active:bg-red-200',
};

const CLASES_TAMANO: Record<TamanoBotonPos, string> = {
  sm: 'h-8 px-3 text-xs font-medium rounded',
  md: 'h-10 px-4 text-sm font-medium rounded-md',
  lg: 'min-h-11 px-5 py-2.5 text-sm font-semibold rounded-md',
};

export function BotonPos({
  variante = 'secundario',
  tamano = 'md',
  className = '',
  type = 'button',
  children,
  ...resto
}: PropiedadesBotonPos) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${CLASES_VARIANTE[variante]} ${CLASES_TAMANO[tamano]} ${className}`}
      {...resto}
    >
      {children}
    </button>
  );
}
