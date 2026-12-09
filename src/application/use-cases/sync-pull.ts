import { CANTIDAD_CERO, formatearCantidad } from '@domain/index';
import type {
  RepositorioCategorias,
  RepositorioColaSincronizacion,
  RepositorioConfiguracionLocal,
  RepositorioCursoresSync,
  RepositorioInventario,
  RepositorioProductos,
  TipoEntidadSincronizable,
} from '@application/ports/repositories';
import type { GeneradorUuid, RelojSistema } from '@application/ports/services';
import type {
  AdaptadorApiSincronizacion,
  ContextoMultiempresa,
  EntidadPullSync,
} from '@application/ports/sync-contracts';

export interface ResultadoPullSincronizacion {
  readonly omitidoPorSinBackend: boolean;
  readonly categoriasActualizadas: number;
  readonly productosActualizados: number;
  readonly preciosActualizados: number;
  readonly movimientosAplicados: number;
  readonly configuracionesActualizadas: number;
  readonly conflictosStockNegativo: number;
  readonly hayMasPaginas: boolean;
}

export interface CasoUsoPullSincronizacion {
  ejecutar(limite?: number): Promise<ResultadoPullSincronizacion>;
}

export interface DependenciasPullSincronizacion {
  readonly contexto: ContextoMultiempresa;
  readonly adaptadorApi: AdaptadorApiSincronizacion;
  readonly categorias: RepositorioCategorias;
  readonly productos: RepositorioProductos;
  readonly inventario: RepositorioInventario;
  readonly configuracionLocal: RepositorioConfiguracionLocal;
  readonly cursoresSync: RepositorioCursoresSync;
  readonly colaSincronizacion: RepositorioColaSincronizacion;
  readonly generadorUuid: GeneradorUuid;
  readonly reloj: RelojSistema;
}

const MAPA_ENTIDAD_CURSOR: Readonly<Record<EntidadPullSync, TipoEntidadSincronizable>> = {
  productos: 'producto',
  precios: 'precio',
  categorias: 'categoria',
  inventario: 'movimiento_inventario',
  configuracion: 'configuracion',
};

export function crearCasoUsoPullSincronizacion(
  dependencias: DependenciasPullSincronizacion,
): CasoUsoPullSincronizacion {
  return {
    async ejecutar(limite = 100): Promise<ResultadoPullSincronizacion> {
      if (!dependencias.adaptadorApi.estaConfigurado()) {
        return {
          omitidoPorSinBackend: true,
          categoriasActualizadas: 0,
          productosActualizados: 0,
          preciosActualizados: 0,
          movimientosAplicados: 0,
          configuracionesActualizadas: 0,
          conflictosStockNegativo: 0,
          hayMasPaginas: false,
        };
      }

      // 1. Leer cursores existentes para descarga estrictamente incremental
      const entidades: EntidadPullSync[] = [
        'categorias',
        'productos',
        'precios',
        'inventario',
        'configuracion',
      ];
      const cursores: Partial<Record<EntidadPullSync, string | null>> = {};
      for (const entidad of entidades) {
        const cursor = await dependencias.cursoresSync.obtener(
          MAPA_ENTIDAD_CURSOR[entidad],
        );
        cursores[entidad] = cursor?.ultimoToken ?? null;
      }

      // 2. Solicitar deltas incrementales al backend Laravel
      const respuesta = await dependencias.adaptadorApi.pull({
        negocio_id: dependencias.contexto.negocioId,
        sucursal_id: dependencias.contexto.sucursalId,
        dispositivo_id: dependencias.contexto.dispositivoId,
        cursores,
        limite,
      });

      const ahoraIso = dependencias.reloj.ahoraIso();
      let categoriasActualizadas = 0;
      let productosActualizados = 0;
      let preciosActualizados = 0;
      let movimientosAplicados = 0;
      let configuracionesActualizadas = 0;
      let conflictosStockNegativo = 0;

      // 3. Aplicar deltas de categorias
      for (const categoria of respuesta.deltas.categorias ?? []) {
        await dependencias.categorias.guardar(categoria);
        categoriasActualizadas += 1;
      }

      // 4. Aplicar deltas de productos
      for (const producto of respuesta.deltas.productos ?? []) {
        await dependencias.productos.guardar(producto);
        productosActualizados += 1;
      }

      // 5. Aplicar actualizaciones de precios
      for (const precio of respuesta.deltas.precios ?? []) {
        await dependencias.productos.actualizarParcial(precio.productoId, {
          precioVentaCentavos: precio.precioVentaCentavos,
          ...(precio.costoReferenciaCentavos !== undefined
            ? { costoReferenciaCentavos: precio.costoReferenciaCentavos }
            : {}),
          actualizadoEnIso: precio.actualizadoEnIso,
        });
        preciosActualizados += 1;
      }

      // 6. Aplicar movimientos de inventario de otras cajas sin duplicar ni ocultar historial
      for (const movimiento of respuesta.deltas.movimientosInventario ?? []) {
        const yaExiste =
          (await dependencias.inventario.existeMovimiento?.(movimiento.id)) ?? false;
        if (yaExiste) {
          continue;
        }

        const saldoConsolidado =
          await dependencias.inventario.registrarMovimiento(movimiento);
        movimientosAplicados += 1;

        // Detectar stock negativo consolidado (ej. dos cajas vendieron las ultimas unidades offline)
        if (saldoConsolidado.cantidadDisponible < CANTIDAD_CERO) {
          await dependencias.colaSincronizacion.registrarConflicto({
            id: dependencias.generadorUuid.generar(),
            operacionId: movimiento.id,
            entidad: 'movimiento_inventario',
            entidadId: movimiento.productoId,
            motivo: `Stock negativo consolidado (${formatearCantidad(saldoConsolidado.cantidadDisponible)}) tras recibir movimiento ${movimiento.id}. Requiere revision administrativa.`,
            resuelto: false,
            detectadoEnIso: ahoraIso,
          });
          conflictosStockNegativo += 1;
        }
      }

      // 7. Aplicar configuracion no sensible
      for (const entradaConfig of respuesta.deltas.configuracion ?? []) {
        await dependencias.configuracionLocal.guardar(entradaConfig);
        configuracionesActualizadas += 1;
      }

      // 8. Guardar nuevos cursores incrementales solo tras aplicar los deltas
      for (const entidad of entidades) {
        const nuevoToken = respuesta.nuevos_cursores[entidad];
        if (nuevoToken) {
          await dependencias.cursoresSync.guardar({
            entidad: MAPA_ENTIDAD_CURSOR[entidad],
            ultimoToken: nuevoToken,
            actualizadoEnIso: respuesta.servidor_tiempo_iso || ahoraIso,
          });
        }
      }

      return {
        omitidoPorSinBackend: false,
        categoriasActualizadas,
        productosActualizados,
        preciosActualizados,
        movimientosAplicados,
        configuracionesActualizadas,
        conflictosStockNegativo,
        hayMasPaginas: respuesta.hay_mas,
      };
    },
  };
}
