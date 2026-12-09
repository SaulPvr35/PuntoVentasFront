import {
  AdaptadorPersistenciaDexie,
  type BaseDatosPosLocal,
  dbLocal,
} from '@infrastructure/persistence/dexie/db-local';
import type { ContenedorRepositoriosLocales } from '@infrastructure/repositories/repository-container';
import {
  RepositorioCategoriasDexie,
  RepositorioProductosDexie,
} from '@infrastructure/repositories/dexie/dexie-catalog-repositories';
import {
  RepositorioCajaDexie,
  RepositorioColaSincronizacionDexie,
  RepositorioConfiguracionLocalDexie,
  RepositorioCursoresSyncDexie,
  RepositorioDispositivoDexie,
} from '@infrastructure/repositories/dexie/dexie-operations-repositories';
import {
  RepositorioInventarioDexie,
  RepositorioTicketsSuspendidosDexie,
  RepositorioVentasDexie,
} from '@infrastructure/repositories/dexie/dexie-sales-inventory-repositories';
import { UnidadTrabajoDexie } from '@infrastructure/repositories/dexie/dexie-unit-of-work';

export function crearContenedorRepositoriosDexie(
  db: BaseDatosPosLocal = dbLocal,
): ContenedorRepositoriosLocales {
  return {
    persistencia: new AdaptadorPersistenciaDexie(db),
    categorias: new RepositorioCategoriasDexie(db),
    productos: new RepositorioProductosDexie(db),
    ventas: new RepositorioVentasDexie(db),
    inventario: new RepositorioInventarioDexie(db),
    ticketsSuspendidos: new RepositorioTicketsSuspendidosDexie(db),
    caja: new RepositorioCajaDexie(db),
    dispositivo: new RepositorioDispositivoDexie(db),
    colaSincronizacion: new RepositorioColaSincronizacionDexie(db),
    cursoresSync: new RepositorioCursoresSyncDexie(db),
    configuracionLocal: new RepositorioConfiguracionLocalDexie(db),
    unidadTrabajo: new UnidadTrabajoDexie(db),
  };
}
