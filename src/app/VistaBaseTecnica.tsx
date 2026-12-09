import { Database, ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  VERSION_ESQUEMA_LOCAL,
  crearContenedorRepositoriosDexie,
  dbLocal,
} from '@infrastructure/index';
import { REGISTRO_MODULOS } from '@modules/registry';
import { InsigniaEstado } from '@shared/components/InsigniaEstado';
import { configuracionEntorno } from '@shared/config/env';

interface ResumenLocal {
  readonly estadoBd: 'cargando' | 'lista' | 'error';
  readonly pendientesOutbox: number;
  readonly productosLocales: number;
  readonly ventasLocales: number;
}

export function VistaBaseTecnica() {
  const [enLinea, setEnLinea] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [resumenLocal, setResumenLocal] = useState<ResumenLocal>({
    estadoBd: 'cargando',
    pendientesOutbox: 0,
    productosLocales: 0,
    ventasLocales: 0,
  });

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

  useEffect(() => {
    let activo = true;
    const contenedor = crearContenedorRepositoriosDexie(dbLocal);

    async function verificarPersistencia() {
      try {
        await contenedor.persistencia.inicializar();
        const [pendientes, totalProductos, totalVentas] = await Promise.all([
          contenedor.colaSincronizacion.listarPendientes(100),
          dbLocal.productos.count(),
          dbLocal.ventas.count(),
        ]);

        if (!activo) {
          return;
        }

        setResumenLocal({
          estadoBd: 'lista',
          pendientesOutbox: pendientes.length,
          productosLocales: totalProductos,
          ventasLocales: totalVentas,
        });
      } catch {
        if (!activo) {
          return;
        }
        setResumenLocal((previo) => ({ ...previo, estadoBd: 'error' }));
      }
    }

    void verificarPersistencia();

    return () => {
      activo = false;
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

        <div className="flex items-center gap-2">
          <InsigniaEstado
            variante={
              resumenLocal.estadoBd === 'lista'
                ? 'exito'
                : resumenLocal.estadoBd === 'error'
                  ? 'peligro'
                  : 'neutro'
            }
            icono={<Database className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            {resumenLocal.estadoBd === 'lista'
              ? `IndexedDB v${String(VERSION_ESQUEMA_LOCAL)}`
              : resumenLocal.estadoBd === 'error'
                ? 'Error BD local'
                : 'Iniciando BD...'}
          </InsigniaEstado>

          <InsigniaEstado
            variante={enLinea ? 'exito' : 'info'}
            role="status"
            ariaLive="polite"
            icono={
              enLinea ? (
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              )
            }
          >
            {enLinea ? 'En linea' : 'Modo offline'}
          </InsigniaEstado>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
        <section className="rounded-md border border-pos-border-subtle bg-pos-surface p-6">
          <p className="text-xs font-semibold tracking-wider text-pos-text-muted uppercase">
            Base tecnica — Etapas 1 a 6 completadas
          </p>
          <h1 className="mt-1 text-xl font-semibold text-pos-text">
            Nucleo POS Offline-First listo para interfaz comercial
          </h1>
          <p className="mt-2 text-sm text-pos-text-muted">
            Arquitectura modular, persistencia IndexedDB + Dexie (v
            {String(VERSION_ESQUEMA_LOCAL)}), motor de ventas sin float y Transactional
            Outbox validados. Los modulos de interfaz comercial se construiran a partir de
            la Etapa 7.
          </p>

          <dl className="mt-6 grid grid-cols-1 gap-3 border-t border-pos-border-subtle pt-4 sm:grid-cols-4">
            <div className="rounded border border-pos-border-subtle bg-pos-surface-muted p-3">
              <dt className="text-xs font-medium text-pos-text-muted">Entorno activo</dt>
              <dd className="cifra-tabular mt-1 text-sm font-semibold text-pos-text">
                {configuracionEntorno.entorno}
              </dd>
            </div>
            <div className="rounded border border-pos-border-subtle bg-pos-surface-muted p-3">
              <dt className="text-xs font-medium text-pos-text-muted">
                Productos locales
              </dt>
              <dd className="cifra-tabular mt-1 text-sm font-semibold text-pos-text">
                {resumenLocal.productosLocales}
              </dd>
            </div>
            <div className="rounded border border-pos-border-subtle bg-pos-surface-muted p-3">
              <dt className="text-xs font-medium text-pos-text-muted">Ventas locales</dt>
              <dd className="cifra-tabular mt-1 text-sm font-semibold text-pos-text">
                {resumenLocal.ventasLocales}
              </dd>
            </div>
            <div className="rounded border border-pos-border-subtle bg-pos-surface-muted p-3">
              <dt className="text-xs font-medium text-pos-text-muted">
                Outbox pendiente
              </dt>
              <dd className="cifra-tabular mt-1 text-sm font-semibold text-pos-text">
                {resumenLocal.pendientesOutbox}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-md border border-pos-border-subtle bg-pos-surface p-6">
          <h2 className="text-base font-semibold text-pos-text">
            Modulos funcionales registrados ({REGISTRO_MODULOS.length})
          </h2>
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {REGISTRO_MODULOS.map((modulo) => (
              <li
                key={modulo.id}
                className="flex items-center justify-between rounded border border-pos-border-subtle bg-pos-surface-muted px-3 py-2"
              >
                <div>
                  <p className="text-sm font-medium text-pos-text">{modulo.nombre}</p>
                  <p className="cifra-tabular text-xs text-pos-text-muted">
                    {modulo.rutaBase}
                  </p>
                </div>
                <InsigniaEstado
                  variante={modulo.estado === 'activo' ? 'exito' : 'neutro'}
                >
                  {modulo.estado === 'activo' ? 'Activo' : 'Pendiente'}
                </InsigniaEstado>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
