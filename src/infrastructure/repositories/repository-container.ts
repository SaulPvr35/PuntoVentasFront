import type {
  RepositorioCaja,
  RepositorioCategorias,
  RepositorioColaSincronizacion,
  RepositorioConfiguracionLocal,
  RepositorioCursoresSync,
  RepositorioDispositivo,
  RepositorioInventario,
  RepositorioProductos,
  RepositorioTicketsSuspendidos,
  RepositorioVentas,
  UnidadTrabajoLocal,
} from '@application/ports/repositories';
import type { AdaptadorPersistenciaLocal } from '@infrastructure/persistence/local-storage-port';

/**
 * Punto de extension para ensamblar implementaciones concretas de repositorios locales.
 */
export interface ContenedorRepositoriosLocales {
  readonly persistencia: AdaptadorPersistenciaLocal;
  readonly categorias: RepositorioCategorias;
  readonly productos: RepositorioProductos;
  readonly ventas: RepositorioVentas;
  readonly inventario: RepositorioInventario;
  readonly ticketsSuspendidos: RepositorioTicketsSuspendidos;
  readonly caja: RepositorioCaja;
  readonly dispositivo: RepositorioDispositivo;
  readonly colaSincronizacion: RepositorioColaSincronizacion;
  readonly cursoresSync: RepositorioCursoresSync;
  readonly configuracionLocal: RepositorioConfiguracionLocal;
  readonly unidadTrabajo: UnidadTrabajoLocal;
}
