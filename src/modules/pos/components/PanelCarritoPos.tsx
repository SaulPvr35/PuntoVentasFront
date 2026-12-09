import {
  CreditCard,
  FolderOpen,
  History,
  Minus,
  PauseCircle,
  Percent,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import {
  CENTAVOS_CERO,
  type CantidadDecimal,
  type CarritoVenta,
  type DescuentoAplicable,
  type ResultadoCalculoTotalesVenta,
  type Uuid,
  cantidadDesdeTexto,
  centavosDesdeTexto,
  crearCantidadDesdeMilesimas,
  formatearCantidad,
  formatearCentavos,
} from '@domain/index';
import { BotonPos } from '@shared/components/BotonPos';

export interface PropiedadesPanelCarritoPos {
  readonly carrito: CarritoVenta;
  readonly totales: ResultadoCalculoTotalesVenta | null;
  readonly cantidadTicketsActivos: number;
  readonly cantidadVentasRecientes: number;
  readonly alCambiarCantidad: (
    productoId: Uuid,
    varianteId: Uuid | null,
    nuevaCantidad: CantidadDecimal,
  ) => void;
  readonly alQuitarLinea: (productoId: Uuid, varianteId: Uuid | null) => void;
  readonly alAplicarDescuentoGlobal: (descuento: DescuentoAplicable | null) => void;
  readonly alAbrirCobro: () => void;
  readonly alSuspenderTicket: () => void;
  readonly alAbrirTickets: () => void;
  readonly alAbrirRecientes: () => void;
  readonly alSolicitarLimpiar: () => void;
  readonly alReportarError: (mensaje: string) => void;
}

export function PanelCarritoPos({
  carrito,
  totales,
  cantidadTicketsActivos,
  cantidadVentasRecientes,
  alCambiarCantidad,
  alQuitarLinea,
  alAplicarDescuentoGlobal,
  alAbrirCobro,
  alSuspenderTicket,
  alAbrirTickets,
  alAbrirRecientes,
  alSolicitarLimpiar,
  alReportarError,
}: PropiedadesPanelCarritoPos) {
  const [mostrarDescuento, setMostrarDescuento] = useState(false);
  const [tipoDescuento, setTipoDescuento] = useState<'porcentaje' | 'monto_fijo'>(
    'porcentaje',
  );
  const [valorDescuento, setValorDescuento] = useState('');

  const carritoVacio = carrito.lineas.length === 0;

  const manejarIncremento = (
    productoId: Uuid,
    varianteId: Uuid | null,
    cantidadActual: CantidadDecimal,
    permiteDecimales: boolean,
    direccion: 1 | -1,
  ) => {
    const paso = permiteDecimales ? 250 : 1000;
    const nueva = cantidadActual + paso * direccion;
    if (nueva <= 0) {
      alQuitarLinea(productoId, varianteId);
      return;
    }
    try {
      alCambiarCantidad(productoId, varianteId, crearCantidadDesdeMilesimas(nueva));
    } catch (error) {
      alReportarError(error instanceof Error ? error.message : 'Cantidad invalida.');
    }
  };

  const manejarEdicionManualCantidad = (
    productoId: Uuid,
    varianteId: Uuid | null,
    permiteDecimales: boolean,
    texto: string,
  ) => {
    if (!texto.trim()) {
      return;
    }
    try {
      const nueva = cantidadDesdeTexto(texto, permiteDecimales);
      alCambiarCantidad(productoId, varianteId, nueva);
    } catch (error) {
      alReportarError(error instanceof Error ? error.message : 'Cantidad invalida.');
    }
  };

  const manejarAplicarDescuento = (evento: FormEvent) => {
    evento.preventDefault();
    const limpio = valorDescuento.trim();
    if (!limpio) {
      alAplicarDescuentoGlobal(null);
      setMostrarDescuento(false);
      return;
    }

    try {
      if (tipoDescuento === 'porcentaje') {
        const porcentaje = Number(limpio);
        if (!Number.isFinite(porcentaje) || porcentaje < 0 || porcentaje > 100) {
          throw new Error('Ingresa un porcentaje valido entre 0 y 100.');
        }
        alAplicarDescuentoGlobal({
          tipo: 'porcentaje',
          puntosBase: Math.round(porcentaje * 100),
          motivo: 'Descuento autorizado en caja',
        });
      } else {
        alAplicarDescuentoGlobal({
          tipo: 'monto_fijo',
          montoCentavos: centavosDesdeTexto(limpio),
          motivo: 'Descuento autorizado en caja',
        });
      }
      setMostrarDescuento(false);
      setValorDescuento('');
    } catch (error) {
      alReportarError(
        error instanceof Error ? error.message : 'No fue posible aplicar el descuento.',
      );
    }
  };

  return (
    <section
      aria-label="Ticket actual y cobro"
      className="flex flex-col justify-between rounded-md border border-pos-border-subtle bg-pos-surface p-3 md:p-4"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-pos-border-subtle pb-2.5">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-pos-primary" aria-hidden="true" />
            <h2 className="text-base font-semibold text-pos-text">
              Ticket actual ({carrito.lineas.length})
            </h2>
          </div>

          <button
            type="button"
            disabled={carritoVacio}
            onClick={() => setMostrarDescuento((v) => !v)}
            className="inline-flex h-8 items-center gap-1 rounded border border-pos-border bg-pos-surface px-2.5 text-xs font-medium text-pos-secondary transition-colors duration-150 hover:bg-pos-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta disabled:opacity-50 motion-reduce:transition-none"
          >
            <Percent className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Descuento</span>
          </button>
        </div>

        {/* Panel de descuento global autorizado */}
        {mostrarDescuento && !carritoVacio ? (
          <form
            onSubmit={manejarAplicarDescuento}
            className="rounded border border-pos-border bg-pos-surface-muted p-3"
          >
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label
                  htmlFor="tipo-descuento-pos"
                  className="block text-xs font-medium text-pos-secondary"
                >
                  Tipo
                </label>
                <select
                  id="tipo-descuento-pos"
                  value={tipoDescuento}
                  onChange={(e) =>
                    setTipoDescuento(e.target.value as 'porcentaje' | 'monto_fijo')
                  }
                  className="mt-1 h-9 rounded border border-pos-border bg-pos-surface px-2 text-xs text-pos-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta"
                >
                  <option value="porcentaje">Porcentaje (%)</option>
                  <option value="monto_fijo">Monto fijo ($)</option>
                </select>
              </div>

              <div className="flex-1">
                <label
                  htmlFor="valor-descuento-pos"
                  className="block text-xs font-medium text-pos-secondary"
                >
                  {tipoDescuento === 'porcentaje' ? 'Porcentaje (0-100)' : 'Monto ($)'}
                </label>
                <input
                  id="valor-descuento-pos"
                  type="text"
                  inputMode="decimal"
                  value={valorDescuento}
                  onChange={(e) => setValorDescuento(e.target.value)}
                  placeholder={tipoDescuento === 'porcentaje' ? '10' : '15.00'}
                  className="cifra-tabular mt-1 h-9 w-full rounded border border-pos-border bg-pos-surface px-2.5 text-right text-sm text-pos-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta"
                />
              </div>

              <BotonPos type="submit" variante="primario" tamano="sm">
                Aplicar
              </BotonPos>
              {carrito.descuentoGlobal ? (
                <BotonPos
                  variante="peligro_sutil"
                  tamano="sm"
                  onClick={() => {
                    alAplicarDescuentoGlobal(null);
                    setMostrarDescuento(false);
                  }}
                >
                  Quitar
                </BotonPos>
              ) : null}
            </div>
          </form>
        ) : null}

        {/* Listado de productos en carrito */}
        {carritoVacio ? (
          <div className="flex min-h-52 flex-col items-center justify-center rounded border border-dashed border-pos-border bg-pos-surface-muted p-6 text-center">
            <ShoppingCart className="h-8 w-8 text-pos-text-muted" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-pos-text">
              El carrito esta vacio
            </p>
            <p className="mt-1 text-xs text-pos-text-muted">
              Escanea un codigo de barras o selecciona un producto del catalogo.
            </p>
          </div>
        ) : (
          <ul
            aria-label="Lineas del ticket"
            className="max-h-80 divide-y divide-pos-border-subtle overflow-y-auto rounded border border-pos-border-subtle"
          >
            {carrito.lineas.map((linea, indice) => {
              const calculoLinea = totales?.lineas[indice];
              const claveLinea = `${linea.productoId}-${linea.varianteId ?? 'base'}`;

              return (
                <li
                  key={claveLinea}
                  className="flex flex-col gap-2 bg-pos-surface p-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-pos-text">
                      {linea.nombreSnapshot}
                    </p>
                    <p className="cifra-tabular text-xs text-pos-text-muted">
                      {formatearCentavos(linea.precioUnitarioCentavos)} c/u ·{' '}
                      {linea.skuSnapshot}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Disminuir cantidad de ${linea.nombreSnapshot}`}
                        onClick={() =>
                          manejarIncremento(
                            linea.productoId,
                            linea.varianteId,
                            linea.cantidad,
                            linea.permiteDecimales,
                            -1,
                          )
                        }
                        className="inline-flex h-9 w-9 items-center justify-center rounded border border-pos-border bg-pos-surface text-pos-primary hover:bg-pos-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Cantidad de ${linea.nombreSnapshot}`}
                        defaultValue={formatearCantidad(linea.cantidad)}
                        key={`${claveLinea}-${String(linea.cantidad)}`}
                        onBlur={(e) =>
                          manejarEdicionManualCantidad(
                            linea.productoId,
                            linea.varianteId,
                            linea.permiteDecimales,
                            e.target.value,
                          )
                        }
                        className="cifra-tabular h-9 w-16 rounded border border-pos-border bg-pos-surface px-1.5 text-center text-sm font-medium text-pos-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta"
                      />

                      <button
                        type="button"
                        aria-label={`Aumentar cantidad de ${linea.nombreSnapshot}`}
                        onClick={() =>
                          manejarIncremento(
                            linea.productoId,
                            linea.varianteId,
                            linea.cantidad,
                            linea.permiteDecimales,
                            1,
                          )
                        }
                        className="inline-flex h-9 w-9 items-center justify-center rounded border border-pos-border bg-pos-surface text-pos-primary hover:bg-pos-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="cifra-tabular w-20 text-right text-sm font-semibold text-pos-text">
                      {formatearCentavos(
                        calculoLinea?.totalLineaCentavos ?? CENTAVOS_CERO,
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label={`Eliminar ${linea.nombreSnapshot} del carrito`}
                      onClick={() => alQuitarLinea(linea.productoId, linea.varianteId)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded text-pos-danger transition-colors duration-150 hover:bg-pos-danger-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta motion-reduce:transition-none"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Resumen y acciones de caja */}
      <div className="mt-4 border-t border-pos-border-subtle pt-3">
        <dl className="space-y-1.5 text-sm">
          <div className="flex items-center justify-between text-pos-secondary">
            <dt>Subtotal</dt>
            <dd className="cifra-tabular font-medium">
              {formatearCentavos(totales?.subtotalCentavos ?? CENTAVOS_CERO)}
            </dd>
          </div>
          <div className="flex items-center justify-between text-pos-secondary">
            <dt>Descuentos</dt>
            <dd className="cifra-tabular font-medium text-pos-warning">
              -{formatearCentavos(totales?.descuentoTotalCentavos ?? CENTAVOS_CERO)}
            </dd>
          </div>
          <div className="flex items-center justify-between text-pos-secondary">
            <dt>Impuestos</dt>
            <dd className="cifra-tabular font-medium">
              {formatearCentavos(totales?.impuestoTotalCentavos ?? CENTAVOS_CERO)}
            </dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-pos-border pt-2">
            <dt className="text-base font-semibold text-pos-text">Total</dt>
            <dd
              data-testid="pos-total-venta"
              className="cifra-tabular text-3xl font-bold tracking-tight text-pos-primary"
            >
              {formatearCentavos(totales?.totalCentavos ?? CENTAVOS_CERO)}
            </dd>
          </div>
        </dl>

        <div className="mt-4 flex flex-col gap-2">
          <BotonPos
            variante="cobro"
            tamano="lg"
            disabled={carritoVacio}
            onClick={alAbrirCobro}
            className="w-full justify-between"
          >
            <span className="inline-flex items-center gap-2">
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              <span>Cobrar</span>
            </span>
            <kbd className="rounded bg-green-800 px-1.5 py-0.5 font-mono text-xs text-green-100">
              F9
            </kbd>
          </BotonPos>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <BotonPos
              variante="secundario"
              tamano="md"
              disabled={carritoVacio}
              onClick={alSuspenderTicket}
              className="px-2 text-xs"
            >
              <PauseCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Suspender</span>
            </BotonPos>

            <BotonPos
              variante="secundario"
              tamano="md"
              onClick={alAbrirTickets}
              className="px-2 text-xs"
            >
              <FolderOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Recuperar ({cantidadTicketsActivos})</span>
            </BotonPos>

            <BotonPos
              variante="secundario"
              tamano="md"
              onClick={alAbrirRecientes}
              className="px-2 text-xs"
            >
              <History className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Recientes ({cantidadVentasRecientes})</span>
            </BotonPos>

            <BotonPos
              variante="peligro_sutil"
              tamano="md"
              disabled={carritoVacio}
              onClick={alSolicitarLimpiar}
              className="px-2 text-xs"
            >
              <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Limpiar</span>
            </BotonPos>
          </div>
        </div>
      </div>
    </section>
  );
}
