import type {
  ContextoTransaccionLocal,
  UnidadTrabajoLocal,
} from '@application/ports/repositories';
import type { BaseDatosPosLocal } from '@infrastructure/persistence/dexie/db-local';
import { mapearErrorAlmacenamiento } from '@infrastructure/persistence/storage-manager';
import { RepositorioColaSincronizacionDexie } from '@infrastructure/repositories/dexie/dexie-operations-repositories';
import {
  RepositorioInventarioDexie,
  RepositorioVentasDexie,
} from '@infrastructure/repositories/dexie/dexie-sales-inventory-repositories';

export class UnidadTrabajoDexie implements UnidadTrabajoLocal {
  private readonly db: BaseDatosPosLocal;
  private readonly contexto: ContextoTransaccionLocal;

  constructor(db: BaseDatosPosLocal) {
    this.db = db;
    this.contexto = {
      ventas: new RepositorioVentasDexie(db),
      inventario: new RepositorioInventarioDexie(db),
      colaSincronizacion: new RepositorioColaSincronizacionDexie(db),
    };
  }

  async ejecutarEnTransaccion<T>(
    trabajo: (contexto: ContextoTransaccionLocal) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.db.transaction(
        'rw',
        [
          this.db.ventas,
          this.db.detalles_venta,
          this.db.pagos,
          this.db.movimientos_inventario,
          this.db.saldos_inventario,
          this.db.cola_sincronizacion,
          this.db.conflictos_sync,
        ],
        async () => trabajo(this.contexto),
      );
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }
}
