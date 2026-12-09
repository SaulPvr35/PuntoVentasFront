import { Barcode, PackagePlus, Search, Star } from 'lucide-react';
import { type FormEvent, type RefObject } from 'react';
import {
  type Categoria,
  type Producto,
  type Uuid,
  formatearCentavos,
} from '@domain/index';
import { InsigniaEstado } from '@shared/components/InsigniaEstado';

export interface PropiedadesPanelProductosPos {
  readonly inputBuscadorRef: RefObject<HTMLInputElement | null>;
  readonly consulta: string;
  readonly alCambiarConsulta: (valor: string) => void;
  readonly alEnviarBusqueda: (evento: FormEvent) => void;
  readonly categorias: readonly Categoria[];
  readonly categoriaSeleccionadaId: Uuid | null;
  readonly alSeleccionarCategoria: (categoriaId: Uuid | null) => void;
  readonly productosDestacados: readonly Producto[];
  readonly productosFiltrados: readonly Producto[];
  readonly productoSeleccionadoId: Uuid | null;
  readonly cargando: boolean;
  readonly alSeleccionarProducto: (productoId: Uuid) => void;
  readonly alAgregarProducto: (producto: Producto) => void;
}

export function PanelProductosPos({
  inputBuscadorRef,
  consulta,
  alCambiarConsulta,
  alEnviarBusqueda,
  categorias,
  categoriaSeleccionadaId,
  alSeleccionarCategoria,
  productosDestacados,
  productosFiltrados,
  productoSeleccionadoId,
  cargando,
  alSeleccionarProducto,
  alAgregarProducto,
}: PropiedadesPanelProductosPos) {
  return (
    <section
      aria-label="Catalogo y busqueda de productos"
      className="flex flex-col gap-3 rounded-md border border-pos-border-subtle bg-pos-surface p-3 md:p-4"
    >
      <form onSubmit={alEnviarBusqueda} className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="buscador-pos"
            className="text-[13px] font-medium text-pos-secondary"
          >
            Buscar producto por nombre, SKU o escanear codigo de barras
          </label>
          <kbd className="rounded border border-pos-border bg-pos-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-pos-text-muted">
            F2
          </kbd>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-pos-text-muted"
              aria-hidden="true"
            />
            <input
              ref={inputBuscadorRef}
              id="buscador-pos"
              type="text"
              autoComplete="off"
              value={consulta}
              onChange={(e) => alCambiarConsulta(e.target.value)}
              placeholder="Ej. Agua, DEMO-AGU-600 o 7501000000011 + Enter"
              className="h-11 w-full rounded border border-pos-border bg-pos-surface pr-3 pl-9 text-sm text-pos-text placeholder:text-pos-text-muted focus-visible:border-pos-cta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta"
            />
          </div>
          <button
            type="submit"
            aria-label="Buscar o escanear codigo"
            className="inline-flex h-11 items-center gap-2 rounded-md bg-pos-cta px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-pos-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta focus-visible:ring-offset-2 motion-reduce:transition-none"
          >
            <Barcode className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Escanear</span>
          </button>
        </div>
      </form>

      {/* Filtro de categorias */}
      <div
        role="tablist"
        aria-label="Categorias de productos"
        className="flex flex-wrap gap-1.5 border-b border-pos-border-subtle pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={categoriaSeleccionadaId === null}
          onClick={() => alSeleccionarCategoria(null)}
          className={`min-h-9 rounded px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta motion-reduce:transition-none ${
            categoriaSeleccionadaId === null
              ? 'bg-pos-primary text-white'
              : 'border border-pos-border bg-pos-surface text-pos-secondary hover:bg-pos-surface-muted'
          }`}
        >
          Todas
        </button>
        {categorias.map((categoria) => {
          const activa = categoriaSeleccionadaId === categoria.id;
          return (
            <button
              key={categoria.id}
              type="button"
              role="tab"
              aria-selected={activa}
              onClick={() => alSeleccionarCategoria(categoria.id)}
              className={`min-h-9 rounded px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta motion-reduce:transition-none ${
                activa
                  ? 'bg-pos-primary text-white'
                  : 'border border-pos-border bg-pos-surface text-pos-secondary hover:bg-pos-surface-muted'
              }`}
            >
              {categoria.nombre}
            </button>
          );
        })}
      </div>

      {/* Productos destacados (acceso rapido cuando no hay filtro de texto) */}
      {!consulta.trim() &&
      categoriaSeleccionadaId === null &&
      productosDestacados.length > 0 ? (
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-pos-text-muted uppercase">
            <Star className="h-3.5 w-3.5 text-pos-cta" aria-hidden="true" />
            <span>Acceso rapido destacados</span>
          </div>
          <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
            {productosDestacados.map((producto) => (
              <button
                key={producto.id}
                type="button"
                onClick={() => alAgregarProducto(producto)}
                className="flex min-h-20 flex-col justify-between rounded-md border border-pos-border bg-pos-surface-muted p-2.5 text-left transition-colors duration-150 hover:border-pos-cta hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta motion-reduce:transition-none"
              >
                <span className="line-clamp-2 text-xs font-semibold text-pos-text">
                  {producto.nombre}
                </span>
                <div className="mt-2 flex items-baseline justify-between gap-1">
                  <span className="cifra-tabular text-sm font-bold text-pos-primary">
                    {formatearCentavos(producto.precioVentaCentavos)}
                  </span>
                  <span className="font-mono text-[11px] text-pos-text-muted">
                    /{producto.unidadMedida === 'kilogramo' ? 'kg' : 'pz'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Listado de resultados */}
      <div className="flex flex-1 flex-col">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wider text-pos-text-muted uppercase">
            Resultados ({productosFiltrados.length})
          </h2>
          {productosFiltrados.some((p) => p.esDatoPrueba) ? (
            <InsigniaEstado variante="info">Catalogo Demo local</InsigniaEstado>
          ) : null}
        </div>

        {cargando ? (
          <div
            role="status"
            className="flex min-h-40 items-center justify-center rounded border border-pos-border-subtle bg-pos-surface-muted p-6 text-sm text-pos-text-muted"
          >
            Cargando catalogo local desde IndexedDB...
          </div>
        ) : productosFiltrados.length === 0 ? (
          <div className="flex min-h-40 flex-col items-center justify-center rounded border border-pos-border-subtle bg-pos-surface-muted p-6 text-center">
            <p className="text-sm font-medium text-pos-text">
              No se encontraron productos
            </p>
            <p className="mt-1 text-xs text-pos-text-muted">
              Ajusta la busqueda o selecciona otra categoria.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded border border-pos-border-subtle">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-pos-surface-muted text-xs font-semibold tracking-wider text-pos-secondary uppercase">
                <tr className="border-b border-pos-border">
                  <th className="px-3 py-2.5">Producto</th>
                  <th className="hidden px-3 py-2.5 sm:table-cell">SKU / Codigo</th>
                  <th className="px-3 py-2.5 text-right">Precio</th>
                  <th className="px-3 py-2.5 text-right">Accion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pos-border-subtle bg-pos-surface">
                {productosFiltrados.map((producto) => {
                  const seleccionado = productoSeleccionadoId === producto.id;
                  return (
                    <tr
                      key={producto.id}
                      onClick={() => alSeleccionarProducto(producto.id)}
                      className={`transition-colors duration-100 motion-reduce:transition-none ${
                        seleccionado
                          ? 'border-l-2 border-l-pos-cta bg-sky-50'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-pos-text">{producto.nombre}</p>
                        <p className="text-xs text-pos-text-muted">
                          {producto.permiteDecimales
                            ? `Por peso (${producto.unidadMedida})`
                            : 'Por pieza'}
                          {producto.tasaImpuestoPuntosBase > 0
                            ? ` · IVA ${String(producto.tasaImpuestoPuntosBase / 100)}%`
                            : ' · Tasa 0%'}
                        </p>
                      </td>
                      <td className="hidden px-3 py-2.5 font-mono text-xs text-pos-text-muted sm:table-cell">
                        <div>{producto.sku}</div>
                        {producto.codigoBarras ? (
                          <div className="text-[11px]">{producto.codigoBarras}</div>
                        ) : null}
                      </td>
                      <td className="cifra-tabular px-3 py-2.5 text-right font-semibold text-pos-text">
                        {formatearCentavos(producto.precioVentaCentavos)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            alAgregarProducto(producto);
                          }}
                          aria-label={`Agregar ${producto.nombre} al carrito`}
                          className="inline-flex h-10 items-center gap-1.5 rounded-md border border-pos-border bg-pos-surface px-3 text-xs font-semibold text-pos-primary transition-colors duration-150 hover:border-pos-cta hover:bg-sky-50 hover:text-pos-cta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta motion-reduce:transition-none"
                        >
                          <PackagePlus className="h-4 w-4" aria-hidden="true" />
                          <span>Agregar</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
