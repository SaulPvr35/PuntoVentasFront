import { ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { configuracionEntorno } from '@shared/config/env';

export function VistaBaseTecnica() {
  const [enLinea, setEnLinea] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const manejarOnline = () => setEnLinea(true);
    const manejarOffline = () => setEnLinea(false);

    window.addEventListener('online', manejarOnline);
    window.addEventListener('offline', manejarOffline);

    return () => {
      window.removeEventListener('online', manejarOnline);
      window.removeEventListener('offline', manejarOffline);
    };
  }, []);

  return (
    <div className="min-h-screen bg-pos-bg text-pos-text">
      <header className="flex h-12 items-center justify-between border-b border-pos-border-subtle bg-pos-primary px-4 text-white">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-sky-400" aria-hidden="true" />
          <span className="text-sm font-semibold tracking-tight">
            {configuracionEntorno.nombreAplicacion}
          </span>
        </div>

        <div
          role="status"
          aria-live="polite"
          className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium ${
            enLinea
              ? 'bg-pos-success-bg text-pos-success'
              : 'bg-pos-info-bg text-pos-info'
          }`}
        >
          {enLinea ? (
            <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{enLinea ? 'En linea' : 'Modo offline'}</span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl p-4 md:p-6">
        <section className="rounded-md border border-pos-border-subtle bg-pos-surface p-6">
          <p className="text-xs font-semibold tracking-wider text-pos-text-muted uppercase">
            Base tecnica — Etapa 2
          </p>
          <h1 className="mt-1 text-xl font-semibold text-pos-text">
            Entorno Frontend POS Offline-First configurado
          </h1>
          <p className="mt-2 text-sm text-pos-text-muted">
            Estructura base lista con React, TypeScript estricto, Tailwind CSS, PWA,
            tokens del sistema de diseno y pruebas automatizadas. Los modulos comerciales
            se implementaran en etapas posteriores.
          </p>

          <dl className="mt-6 grid grid-cols-1 gap-3 border-t border-pos-border-subtle pt-4 sm:grid-cols-3">
            <div className="rounded border border-pos-border-subtle bg-pos-surface-muted p-3">
              <dt className="text-xs font-medium text-pos-text-muted">Entorno activo</dt>
              <dd className="cifra-tabular mt-1 text-sm font-semibold text-pos-text">
                {configuracionEntorno.entorno}
              </dd>
            </div>
            <div className="rounded border border-pos-border-subtle bg-pos-surface-muted p-3">
              <dt className="text-xs font-medium text-pos-text-muted">
                Sincronizacion remota
              </dt>
              <dd className="cifra-tabular mt-1 text-sm font-semibold text-pos-text">
                {configuracionEntorno.sincronizacionHabilitada
                  ? 'Habilitada'
                  : 'Deshabilitada (Local)'}
              </dd>
            </div>
            <div className="rounded border border-pos-border-subtle bg-pos-surface-muted p-3">
              <dt className="text-xs font-medium text-pos-text-muted">
                Verificacion tabular
              </dt>
              <dd className="cifra-tabular mt-1 text-sm font-semibold text-pos-text">
                $0.00
              </dd>
            </div>
          </dl>
        </section>
      </main>
    </div>
  );
}
