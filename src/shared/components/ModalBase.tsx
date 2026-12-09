import { X } from 'lucide-react';
import { type ReactNode, useEffect } from 'react';

export interface PropiedadesModalBase {
  readonly abierto: boolean;
  readonly titulo: string;
  readonly descripcion?: string;
  readonly alCerrar: () => void;
  readonly anchoMaximo?: 'sm' | 'md' | 'lg';
  readonly children: ReactNode;
}

const CLASES_ANCHO: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-2xl',
};

export function ModalBase({
  abierto,
  titulo,
  descripcion,
  alCerrar,
  anchoMaximo = 'md',
  children,
}: PropiedadesModalBase) {
  useEffect(() => {
    if (!abierto) {
      return;
    }

    const manejarTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        evento.stopPropagation();
        alCerrar();
      }
    };

    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, [abierto, alCerrar]);

  if (!abierto) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-titulo-pos"
    >
      <div
        className={`w-full ${CLASES_ANCHO[anchoMaximo]} rounded-lg border border-pos-border bg-pos-surface shadow-lg`}
      >
        <div className="flex items-start justify-between border-b border-pos-border-subtle px-6 py-4">
          <div>
            <h2 id="modal-titulo-pos" className="text-base font-semibold text-pos-text">
              {titulo}
            </h2>
            {descripcion ? (
              <p className="mt-0.5 text-xs text-pos-text-muted">{descripcion}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar ventana"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-pos-text-muted transition-colors duration-150 hover:bg-pos-surface-muted hover:text-pos-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta motion-reduce:transition-none"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
