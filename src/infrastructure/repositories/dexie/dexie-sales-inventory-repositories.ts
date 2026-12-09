import {
  CANTIDAD_CERO,
  type MovimientoInventario,
  type Pago,
  type SaldoInventario,
  type TicketSuspendido,
  type Uuid,
  type Venta,
  sumarCantidades,
} from '@domain/index';
import type {
  RepositorioInventario,
  RepositorioTicketsSuspendidos,
  RepositorioVentas,
} from '@application/ports/repositories';
import type {
  BaseDatosPosLocal,
  RegistroVentaLocal,
} from '@infrastructure/persistence/dexie/db-local';
import { mapearErrorAlmacenamiento } from '@infrastructure/persistence/storage-manager';

export class RepositorioVentasDexie implements RepositorioVentas {
  private readonly db: BaseDatosPosLocal;

  constructor(db: BaseDatosPosLocal) {
    this.db = db;
  }

  private async hidratarVenta(cabecera: RegistroVentaLocal): Promise<Venta> {
    const detalles = await this.db.detalles_venta
      .where('ventaId')
      .equals(cabecera.id)
      .toArray();
    return {
      ...cabecera,
      detalles,
    };
  }

  async obtenerPorId(id: Uuid): Promise<Venta | null> {
    try {
      const cabecera = await this.db.ventas.get(id);
      if (!cabecera) {
        return null;
      }
      return await this.hidratarVenta(cabecera);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async listarPorCaja(cajaId: Uuid): Promise<readonly Venta[]> {
    try {
      const cabeceras = await this.db.ventas.where('cajaId').equals(cajaId).toArray();
      return await Promise.all(cabeceras.map((cabecera) => this.hidratarVenta(cabecera)));
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async listarPorRangoFechas(
    desdeIso: string,
    hastaIso: string,
  ): Promise<readonly Venta[]> {
    try {
      const cabeceras = await this.db.ventas
        .where('creadaEnIso')
        .between(desdeIso, hastaIso, true, true)
        .toArray();
      return await Promise.all(cabeceras.map((cabecera) => this.hidratarVenta(cabecera)));
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async listarPorEstadoSincronizacion(
    estado: Venta['estadoSincronizacion'],
  ): Promise<readonly Venta[]> {
    try {
      const cabeceras = await this.db.ventas
        .where('estadoSincronizacion')
        .equals(estado)
        .toArray();
      return await Promise.all(cabeceras.map((cabecera) => this.hidratarVenta(cabecera)));
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async guardarConPagos(venta: Venta, pagos: readonly Pago[]): Promise<void> {
    try {
      const { detalles, ...cabecera } = venta;
      await this.db.transaction(
        'rw',
        [this.db.ventas, this.db.detalles_venta, this.db.pagos],
        async () => {
          await this.db.ventas.put(cabecera);
          await this.db.detalles_venta.bulkPut([...detalles]);
          if (pagos.length > 0) {
            await this.db.pagos.bulkPut([...pagos]);
          }
        },
      );
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }
}

export class RepositorioInventarioDexie implements RepositorioInventario {
  private readonly db: BaseDatosPosLocal;

  constructor(db: BaseDatosPosLocal) {
    this.db = db;
  }

  async obtenerSaldo(productoId: Uuid): Promise<SaldoInventario | null> {
    try {
      return (await this.db.saldos_inventario.get(productoId)) ?? null;
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async existeMovimiento(id: Uuid): Promise<boolean> {
    try {
      return (await this.db.movimientos_inventario.get(id)) !== undefined;
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async registrarMovimiento(movimiento: MovimientoInventario): Promise<SaldoInventario> {
    try {
      return await this.db.transaction(
        'rw',
        [this.db.movimientos_inventario, this.db.saldos_inventario],
        async () => {
          await this.db.movimientos_inventario.put(movimiento);

          const saldoPrevio = await this.db.saldos_inventario.get(movimiento.productoId);
          const cantidadAnterior = saldoPrevio?.cantidadDisponible ?? CANTIDAD_CERO;

          const saldoActualizado: SaldoInventario = {
            productoId: movimiento.productoId,
            sucursalId: movimiento.sucursalId ?? saldoPrevio?.sucursalId ?? null,
            cantidadDisponible: sumarCantidades(
              cantidadAnterior,
              movimiento.deltaCantidad,
            ),
            ultimoMovimientoId: movimiento.id,
            actualizadoEnIso: movimiento.registradoEnIso,
          };

          await this.db.saldos_inventario.put(saldoActualizado);
          return saldoActualizado;
        },
      );
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async listarMovimientosPorProducto(
    productoId: Uuid,
    limite = 50,
  ): Promise<readonly MovimientoInventario[]> {
    try {
      const movimientos = await this.db.movimientos_inventario
        .where('productoId')
        .equals(productoId)
        .toArray();

      return movimientos
        .sort((a, b) => b.registradoEnIso.localeCompare(a.registradoEnIso))
        .slice(0, limite);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }
}

export class RepositorioTicketsSuspendidosDexie implements RepositorioTicketsSuspendidos {
  private readonly db: BaseDatosPosLocal;

  constructor(db: BaseDatosPosLocal) {
    this.db = db;
  }

  async obtenerPorId(id: Uuid): Promise<TicketSuspendido | null> {
    try {
      return (await this.db.tickets_suspendidos.get(id)) ?? null;
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async listarActivosPorCaja(cajaId: Uuid): Promise<readonly TicketSuspendido[]> {
    try {
      const tickets = await this.db.tickets_suspendidos
        .where('cajaId')
        .equals(cajaId)
        .filter((ticket) => ticket.estado === 'activo')
        .toArray();
      return tickets.sort((a, b) => b.creadoEnIso.localeCompare(a.creadoEnIso));
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async guardar(ticket: TicketSuspendido): Promise<void> {
    try {
      await this.db.tickets_suspendidos.put(ticket);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async marcarRecuperado(id: Uuid, actualizadoEnIso: string): Promise<void> {
    try {
      await this.db.tickets_suspendidos.update(id, {
        estado: 'recuperado',
        actualizadoEnIso,
      });
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async marcarDescartado(id: Uuid, actualizadoEnIso: string): Promise<void> {
    try {
      await this.db.tickets_suspendidos.update(id, {
        estado: 'descartado',
        actualizadoEnIso,
      });
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async eliminar(id: Uuid): Promise<void> {
    try {
      await this.db.tickets_suspendidos.delete(id);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }
}
