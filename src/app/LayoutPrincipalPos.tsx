import {
  AlertCircle,
  BarChart3,
  Boxes,
  Building2,
  ClipboardList,
  CloudOff,
  Monitor,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Wallet,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { type ComponentType, useEffect } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import type { IdentificadorModulo } from '@modules/module-definition';
import { REGISTRO_MODULOS } from '@modules/registry';
import { usePosUiStore } from '@modules/pos/store/pos-ui-store';
import { InsigniaEstado } from '@shared/components/InsigniaEstado';
import { configuracionEntorno } from '@shared/config/env';

const ICONOS_MODULO: Record<
  IdentificadorModulo,
  ComponentType<{ className?: string }>
> = {
  pos: ShoppingCart,
  catalog: Package,
  inventory: Boxes,
  cash: Wallet,
  reports: BarChart3,
  audit: ClipboardList,
  settings: Settings,
};

export function LayoutPrincipalPos() {
  const sidebarColapsada = usePosUiStore((s) => s.sidebarColapsada);
  const alternarSidebar = usePosUiStore((s) => s.alternarSidebar);
  const estadoConexion = usePosUiStore((s) => s.estadoConexion);
  const establecerEstadoConexion = usePosUiStore((s) => s.establecerEstadoConexion);
  const estadoSync = usePosUiStore((s) => s.estadoSync);
  const pendientesOutbox = usePosUiStore((s) => s.pendientesOutbox);
  const errorSync = usePosUiStore((s) => s.errorSync);
  const terminalCodigo = usePosUiStore((s) => s.terminalCodigo);
  const sucursalNombre = usePosUiStore((s) => s.sucursalNombre);

  useEffect(() => {
    const actualizar = () => {
      establecerEstadoConexion(navigator.onLine ? 'online' : 'offline');
    };
    actualizar();

    window.addEventListener('online', actualizar);
    window.addEventListener('offline', actualizar);

    return () => {
      window.removeEventListener('online', actualizar);
      window.removeEventListener('offline', actualizar);
    };
  }, [establecerEstadoConexion]);

  const enLinea = estadoConexion === 'online';

  const insigniaSync = (() => {
    if (estadoSync === 'sincronizando') {
      return {
        variante: 'info' as const,
        texto: 'Sincronizando...',
        icono: (
          <RefreshCw
            className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
        ),
      };
    }
    if (estadoSync === 'error') {
      return {
        variante: 'peligro' as const,
        texto: errorSync ? `Error sync: ${errorSync}` : 'Error de sincronizacion',
        icono: <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />,
      };
    }
    if (estadoSync === 'pendiente' || pendientesOutbox > 0) {
      return {
        variante: 'advertencia' as const,
        texto: `Pendientes de sincronizacion: ${String(pendientesOutbox)}`,
        icono: <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />,
      };
    }
    return {
      variante: 'neutro' as const,
      texto: 'Sin pendientes',
      icono: <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />,
    };
  })();

  return (
    <div className="flex min-h-screen flex-col bg-pos-bg text-pos-text">
      <header className="sticky top-0 z-30 flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-pos-primary px-3 py-1.5 text-white">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={alternarSidebar}
            aria-label={
              sidebarColapsada
                ? 'Expandir barra de navegacion'
                : 'Colapsar barra de navegacion'
            }
            className="inline-flex h-9 w-9 items-center justify-center rounded text-slate-200 transition-colors duration-150 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 motion-reduce:transition-none"
          >
            {sidebarColapsada ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <span className="text-sm font-semibold tracking-tight">
              {configuracionEntorno.nombreAplicacion}
            </span>
          </div>

          <div className="hidden items-center gap-3 border-l border-slate-700 pl-3 text-xs text-slate-300 md:flex">
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>{sucursalNombre}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Monitor className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span className="cifra-tabular font-medium text-white">
                {terminalCodigo}
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <InsigniaEstado
            variante={insigniaSync.variante}
            ariaLive="polite"
            icono={insigniaSync.icono}
          >
            <span className="cifra-tabular">{insigniaSync.texto}</span>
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
            {enLinea ? 'Online' : 'Offline'}
          </InsigniaEstado>
        </div>
      </header>

      <div className="flex flex-1 overflow-x-hidden">
        <aside
          aria-label="Navegacion principal"
          className={`shrink-0 border-r border-pos-border-subtle bg-pos-surface transition-[width] duration-150 motion-reduce:transition-none ${
            sidebarColapsada ? 'w-16' : 'w-16 lg:w-52'
          }`}
        >
          <nav className="flex flex-col gap-1 p-2">
            {REGISTRO_MODULOS.map((modulo) => {
              const Icono = ICONOS_MODULO[modulo.id];
              return (
                <NavLink
                  key={modulo.id}
                  to={modulo.rutaBase}
                  title={modulo.nombre}
                  className={({ isActive }) =>
                    `flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta motion-reduce:transition-none ${
                      isActive
                        ? 'border-l-2 border-l-pos-cta bg-sky-50 text-pos-cta'
                        : 'text-pos-secondary hover:bg-pos-surface-muted hover:text-pos-text'
                    }`
                  }
                >
                  <Icono className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span
                    className={`truncate ${sidebarColapsada ? 'hidden' : 'hidden lg:inline'}`}
                  >
                    {modulo.nombre}
                  </span>
                </NavLink>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 p-3 md:p-4">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
