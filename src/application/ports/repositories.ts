import type {
  Caja,
  Categoria,
  Dispositivo,
  MovimientoCaja,
  MovimientoInventario,
  Pago,
  Producto,
  SaldoInventario,
  TicketSuspendido,
  Uuid,
  Venta,
} from '@domain/index';

export type TipoEntidadSincronizable =
  | 'venta'
  | 'pago'
  | 'movimiento_inventario'
  | 'caja'
  | 'movimiento_caja'
  | 'producto'
  | 'categoria'
  | 'precio'
  | 'configuracion';

export type TipoOperacionOutbox =
  | 'venta_registrada'
  | 'movimiento_inventario_registrado'
  | 'caja_actualizada'
  | 'movimiento_caja_registrado'
  | 'producto_actualizado';

export type EstadoOperacionSincronizacion =
  'pending' | 'processing' | 'synced' | 'failed';

export interface OperacionSincronizacion {
  /** Identificador UUID persistente de la operacion (id_operacion en Laravel). */
  readonly id: Uuid;
  /** Clave de idempotencia estable; nunca cambia en reintentos. */
  readonly claveIdempotencia: Uuid;
  readonly tipo: TipoOperacionOutbox;
  readonly entidad: TipoEntidadSincronizable;
  readonly entidadId: Uuid;
  readonly negocioId?: Uuid | null;
  readonly sucursalId?: Uuid | null;
  readonly dispositivoId: Uuid;
  readonly cargaJson: string;
  readonly estado: EstadoOperacionSincronizacion;
  readonly intentos: number;
  readonly ultimoError: string | null;
  readonly proximoIntentoIso: string | null;
  readonly creadaEnIso: string;
  readonly actualizadaEnIso: string;
}

export interface ConflictoSincronizacion {
  readonly id: Uuid;
  readonly operacionId: Uuid;
  readonly entidad: TipoEntidadSincronizable;
  readonly entidadId: Uuid;
  readonly motivo: string;
  readonly resuelto: boolean;
  readonly detectadoEnIso: string;
}

export interface CursorSincronizacion {
  readonly entidad: TipoEntidadSincronizable;
  readonly ultimoToken: string | null;
  readonly actualizadoEnIso: string;
}

export interface EntradaConfiguracionLocal {
  readonly clave: string;
  readonly valorJson: string;
  readonly actualizadaEnIso: string;
}

export interface RepositorioCategorias {
  obtenerPorId(id: Uuid): Promise<Categoria | null>;
  listarTodas(sucursalId?: Uuid): Promise<readonly Categoria[]>;
  guardar(categoria: Categoria): Promise<void>;
  eliminar(id: Uuid): Promise<void>;
}

export interface RepositorioProductos {
  obtenerPorId(id: Uuid): Promise<Producto | null>;
  obtenerPorCodigoBarras(codigoBarras: string): Promise<Producto | null>;
  listarPorCategoria(categoriaId: Uuid): Promise<readonly Producto[]>;
  buscarPorTexto(consulta: string, limite?: number): Promise<readonly Producto[]>;
  guardar(producto: Producto): Promise<void>;
  actualizarParcial(id: Uuid, cambios: Partial<Omit<Producto, 'id'>>): Promise<void>;
  eliminar(id: Uuid): Promise<void>;
}

export interface RepositorioVentas {
  obtenerPorId(id: Uuid): Promise<Venta | null>;
  listarPorCaja(cajaId: Uuid): Promise<readonly Venta[]>;
  listarPorRangoFechas?(desdeIso: string, hastaIso: string): Promise<readonly Venta[]>;
  listarPorEstadoSincronizacion?(
    estado: Venta['estadoSincronizacion'],
  ): Promise<readonly Venta[]>;
  guardarConPagos(venta: Venta, pagos: readonly Pago[]): Promise<void>;
}

export interface RepositorioInventario {
  obtenerSaldo(productoId: Uuid): Promise<SaldoInventario | null>;
  existeMovimiento?(id: Uuid): Promise<boolean>;
  registrarMovimiento(movimiento: MovimientoInventario): Promise<SaldoInventario>;
  listarMovimientosPorProducto(
    productoId: Uuid,
    limite?: number,
  ): Promise<readonly MovimientoInventario[]>;
}

export interface RepositorioTicketsSuspendidos {
  obtenerPorId(id: Uuid): Promise<TicketSuspendido | null>;
  listarActivosPorCaja(cajaId: Uuid): Promise<readonly TicketSuspendido[]>;
  guardar(ticket: TicketSuspendido): Promise<void>;
  marcarRecuperado(id: Uuid, actualizadoEnIso: string): Promise<void>;
  marcarDescartado(id: Uuid, actualizadoEnIso: string): Promise<void>;
  eliminar?(id: Uuid): Promise<void>;
}

export interface RepositorioCaja {
  obtenerCajaAbierta(dispositivoId: Uuid): Promise<Caja | null>;
  obtenerPorId(id: Uuid): Promise<Caja | null>;
  guardarCaja(caja: Caja): Promise<void>;
  registrarMovimientoCaja(movimiento: MovimientoCaja): Promise<void>;
}

export interface RepositorioDispositivo {
  obtenerActual(): Promise<Dispositivo | null>;
  guardar(dispositivo: Dispositivo): Promise<void>;
}

export interface RepositorioColaSincronizacion {
  encolar(operacion: OperacionSincronizacion): Promise<void>;
  obtenerPorId?(operacionId: Uuid): Promise<OperacionSincronizacion | null>;
  obtenerPorClaveIdempotencia?(
    claveIdempotencia: Uuid,
  ): Promise<OperacionSincronizacion | null>;
  listarPendientes(
    limite?: number,
    ahoraIso?: string,
  ): Promise<readonly OperacionSincronizacion[]>;
  actualizarEstado(
    operacionId: Uuid,
    estado: EstadoOperacionSincronizacion,
    actualizadaEnIso: string,
    ultimoError?: string | null,
    proximoIntentoIso?: string | null,
  ): Promise<void>;
  registrarConflicto(conflicto: ConflictoSincronizacion): Promise<void>;
  listarConflictosPendientes?(): Promise<readonly ConflictoSincronizacion[]>;
}

export interface RepositorioCursoresSync {
  obtener(entidad: TipoEntidadSincronizable): Promise<CursorSincronizacion | null>;
  guardar(cursor: CursorSincronizacion): Promise<void>;
}

export interface RepositorioConfiguracionLocal {
  obtener(clave: string): Promise<EntradaConfiguracionLocal | null>;
  guardar(entrada: EntradaConfiguracionLocal): Promise<void>;
  eliminar(clave: string): Promise<void>;
}

export interface ContextoTransaccionLocal {
  readonly ventas: RepositorioVentas;
  readonly inventario: RepositorioInventario;
  readonly colaSincronizacion: RepositorioColaSincronizacion;
}

/**
 * Contrato de transaccion atomica local (implementado en infraestructura, p. ej. Dexie).
 */
export interface UnidadTrabajoLocal {
  ejecutarEnTransaccion<T>(
    trabajo: (contexto: ContextoTransaccionLocal) => Promise<T>,
  ): Promise<T>;
}
