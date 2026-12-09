import Dexie, { type Table } from 'dexie';
import type {
  Caja,
  Categoria,
  DetalleVenta,
  MovimientoCaja,
  MovimientoInventario,
  Pago,
  Producto,
  SaldoInventario,
  TicketSuspendido,
  Venta,
} from '@domain/index';
import type {
  ConflictoSincronizacion,
  CursorSincronizacion,
  EntradaConfiguracionLocal,
  OperacionSincronizacion,
} from '@application/ports/repositories';
import type {
  AdaptadorPersistenciaLocal,
  EstadoPersistenciaLocal,
} from '@infrastructure/persistence/local-storage-port';
import {
  mapearErrorAlmacenamiento,
  solicitarAlmacenamientoPersistente,
} from '@infrastructure/persistence/storage-manager';
import { normalizarTextoBusqueda } from '@shared/utils/format';

export const NOMBRE_BD_LOCAL = 'puntoventas_pos_local';
export const VERSION_ESQUEMA_LOCAL = 3;

export interface RegistroProductoLocal extends Producto {
  readonly nombreNormalizado: string;
}

/**
 * Cabecera de venta persistida en `ventas`; las lineas viven normalizadas en `detalles_venta`.
 */
export type RegistroVentaLocal = Omit<Venta, 'detalles'>;

export class BaseDatosPosLocal extends Dexie {
  public productos!: Table<RegistroProductoLocal, string>;
  public categorias!: Table<Categoria, string>;
  public ventas!: Table<RegistroVentaLocal, string>;
  public detalles_venta!: Table<DetalleVenta, string>;
  public pagos!: Table<Pago, string>;
  public movimientos_inventario!: Table<MovimientoInventario, string>;
  public saldos_inventario!: Table<SaldoInventario, string>;
  public tickets_suspendidos!: Table<TicketSuspendido, string>;
  public cola_sincronizacion!: Table<OperacionSincronizacion, string>;
  public cursores_sync!: Table<CursorSincronizacion, string>;
  public configuracion_local!: Table<EntradaConfiguracionLocal, string>;
  public cajas!: Table<Caja, string>;
  public movimientos_caja!: Table<MovimientoCaja, string>;
  public conflictos_sync!: Table<ConflictoSincronizacion, string>;

  constructor(nombreBaseDatos = NOMBRE_BD_LOCAL) {
    super(nombreBaseDatos);

    // Version 1: Esquema base con UUID e indices esenciales (sin indices redundantes)
    this.version(1).stores({
      productos: 'id, codigoBarras, nombre, categoriaId, sucursalId, estado',
      categorias: 'id, nombre, sucursalId',
      ventas: 'id, creadaEnIso, estadoSincronizacion, cajaId, sucursalId',
      detalles_venta: 'id, ventaId, productoId',
      pagos: 'id, ventaId, registradoEnIso',
      movimientos_inventario:
        'id, productoId, referenciaOperacionId, registradoEnIso, sucursalId',
      saldos_inventario: 'productoId, sucursalId, actualizadoEnIso',
      tickets_suspendidos: 'id, cajaId, estado, creadoEnIso',
      cola_sincronizacion: 'id, &claveIdempotencia, estado, entidadId, creadaEnIso',
      cursores_sync: 'entidad, actualizadoEnIso',
      configuracion_local: 'clave',
      cajas: 'id, dispositivoId, estado, abiertaEnIso',
      movimientos_caja: 'id, cajaId, registradoEnIso',
      conflictos_sync: 'id, operacionId, entidadId, resuelto, detectadoEnIso',
    });

    // Version 2: Migracion no destructiva que agrega indice nombreNormalizado y normaliza bandera esDatoPrueba
    this.version(2)
      .stores({
        productos:
          'id, codigoBarras, nombre, nombreNormalizado, categoriaId, sucursalId, estado',
        categorias: 'id, nombre, sucursalId',
        ventas: 'id, creadaEnIso, estadoSincronizacion, cajaId, sucursalId',
        detalles_venta: 'id, ventaId, productoId',
        pagos: 'id, ventaId, registradoEnIso',
        movimientos_inventario:
          'id, productoId, referenciaOperacionId, registradoEnIso, sucursalId',
        saldos_inventario: 'productoId, sucursalId, actualizadoEnIso',
        tickets_suspendidos: 'id, cajaId, estado, creadoEnIso',
        cola_sincronizacion: 'id, &claveIdempotencia, estado, entidadId, creadaEnIso',
        cursores_sync: 'entidad, actualizadoEnIso',
        configuracion_local: 'clave',
        cajas: 'id, dispositivoId, estado, abiertaEnIso',
        movimientos_caja: 'id, cajaId, registradoEnIso',
        conflictos_sync: 'id, operacionId, entidadId, resuelto, detectadoEnIso',
      })
      .upgrade(async (tx) => {
        await tx
          .table('productos')
          .toCollection()
          .modify(
            (producto: {
              nombre?: string;
              nombreNormalizado?: string;
              esDatoPrueba?: boolean;
            }) => {
              producto.nombreNormalizado = normalizarTextoBusqueda(producto.nombre ?? '');
              if (producto.esDatoPrueba === undefined) {
                producto.esDatoPrueba = false;
              }
            },
          );

        await tx
          .table('categorias')
          .toCollection()
          .modify((categoria: { esDatoPrueba?: boolean }) => {
            if (categoria.esDatoPrueba === undefined) {
              categoria.esDatoPrueba = false;
            }
          });
      });

    // Version 3: Transactional Outbox con proximoIntentoIso y estados normalizados (pending/processing/synced/failed)
    this.version(3)
      .stores({
        productos:
          'id, codigoBarras, nombre, nombreNormalizado, categoriaId, sucursalId, estado',
        categorias: 'id, nombre, sucursalId',
        ventas: 'id, creadaEnIso, estadoSincronizacion, cajaId, sucursalId',
        detalles_venta: 'id, ventaId, productoId',
        pagos: 'id, ventaId, registradoEnIso',
        movimientos_inventario:
          'id, productoId, referenciaOperacionId, registradoEnIso, sucursalId',
        saldos_inventario: 'productoId, sucursalId, actualizadoEnIso',
        tickets_suspendidos: 'id, cajaId, estado, creadoEnIso',
        cola_sincronizacion:
          'id, &claveIdempotencia, estado, entidadId, proximoIntentoIso, creadaEnIso',
        cursores_sync: 'entidad, actualizadoEnIso',
        configuracion_local: 'clave',
        cajas: 'id, dispositivoId, estado, abiertaEnIso',
        movimientos_caja: 'id, cajaId, registradoEnIso',
        conflictos_sync: 'id, operacionId, entidadId, resuelto, detectadoEnIso',
      })
      .upgrade(async (tx) => {
        const mapaEstados: Record<string, string> = {
          pendiente: 'pending',
          en_proceso: 'processing',
          sincronizada: 'synced',
          error: 'failed',
          conflicto: 'failed',
        };

        await tx
          .table('cola_sincronizacion')
          .toCollection()
          .modify(
            (op: {
              estado?: string;
              tipo?: string;
              entidad?: string;
              proximoIntentoIso?: string | null;
            }) => {
              if (op.estado && mapaEstados[op.estado]) {
                op.estado = mapaEstados[op.estado];
              }
              if (!op.tipo) {
                op.tipo =
                  op.entidad === 'movimiento_inventario'
                    ? 'movimiento_inventario_registrado'
                    : 'venta_registrada';
              }
              if (op.proximoIntentoIso === undefined) {
                op.proximoIntentoIso = null;
              }
            },
          );
      });
  }
}

export function crearDbLocal(nombreBaseDatos = NOMBRE_BD_LOCAL): BaseDatosPosLocal {
  return new BaseDatosPosLocal(nombreBaseDatos);
}

export const dbLocal = crearDbLocal();

export class AdaptadorPersistenciaDexie implements AdaptadorPersistenciaLocal {
  public readonly nombreBaseDatos: string;
  public readonly versionEsquema = VERSION_ESQUEMA_LOCAL;
  private estado: EstadoPersistenciaLocal = 'no_inicializada';
  private readonly db: BaseDatosPosLocal;

  constructor(db: BaseDatosPosLocal = dbLocal) {
    this.db = db;
    this.nombreBaseDatos = db.name;
  }

  obtenerEstado(): EstadoPersistenciaLocal {
    return this.estado;
  }

  async inicializar(): Promise<void> {
    try {
      await this.db.open();
      await solicitarAlmacenamientoPersistente();
      this.estado = 'lista';
    } catch (error) {
      this.estado = 'error';
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async cerrar(): Promise<void> {
    this.db.close();
    this.estado = 'no_inicializada';
  }
}
