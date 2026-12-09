import type {
  Categoria,
  Centavos,
  MovimientoInventario,
  Producto,
  Uuid,
} from '@domain/index';
import type {
  EntradaConfiguracionLocal,
  TipoEntidadSincronizable,
  TipoOperacionOutbox,
} from '@application/ports/repositories';

/**
 * Contexto multiempresa enviado en solicitudes de sincronizacion.
 * NOTA DE SEGURIDAD: Estos identificadores NO son mecanismo de autorizacion;
 * el backend Laravel debe validar pertenencia y permisos en el servidor.
 */
export interface ContextoMultiempresa {
  readonly negocioId: Uuid;
  readonly sucursalId: Uuid;
  readonly dispositivoId: Uuid;
}

export type EntidadPullSync =
  'productos' | 'precios' | 'categorias' | 'inventario' | 'configuracion';

export interface OperacionPushLaravel {
  readonly id_operacion: Uuid;
  readonly clave_idempotencia: Uuid;
  readonly tipo: TipoOperacionOutbox;
  readonly entidad: TipoEntidadSincronizable;
  readonly entidad_id: Uuid;
  readonly negocio_id: Uuid;
  readonly sucursal_id: Uuid;
  readonly dispositivo_id: Uuid;
  readonly ocurrida_en_iso: string;
  readonly datos: unknown;
}

export interface SolicitudPushSync {
  readonly negocio_id: Uuid;
  readonly sucursal_id: Uuid;
  readonly dispositivo_id: Uuid;
  readonly operaciones: readonly OperacionPushLaravel[];
}

export type EstadoResultadoPushLaravel =
  'aceptada' | 'duplicada_aceptada' | 'conflicto' | 'rechazada_temporal';

export interface ResultadoOperacionPushLaravel {
  readonly id_operacion: Uuid;
  readonly estado: EstadoResultadoPushLaravel;
  readonly codigo_conflicto?: string | null;
  readonly detalle?: string | null;
  readonly saldo_consolidado_milesimas?: number | null;
}

export interface RespuestaPushSync {
  readonly servidor_tiempo_iso: string;
  readonly resultados: readonly ResultadoOperacionPushLaravel[];
}

export interface SolicitudPullSync {
  readonly negocio_id: Uuid;
  readonly sucursal_id: Uuid;
  readonly dispositivo_id: Uuid;
  readonly cursores: Readonly<Partial<Record<EntidadPullSync, string | null>>>;
  readonly limite?: number;
}

export interface ActualizacionPrecioRemota {
  readonly productoId: Uuid;
  readonly precioVentaCentavos: Centavos;
  readonly costoReferenciaCentavos?: Centavos;
  readonly actualizadoEnIso: string;
}

export interface DeltaPullSync {
  readonly categorias?: readonly Categoria[];
  readonly productos?: readonly Producto[];
  readonly precios?: readonly ActualizacionPrecioRemota[];
  readonly movimientosInventario?: readonly MovimientoInventario[];
  readonly configuracion?: readonly EntradaConfiguracionLocal[];
}

export interface RespuestaPullSync {
  readonly servidor_tiempo_iso: string;
  readonly deltas: DeltaPullSync;
  readonly nuevos_cursores: Readonly<Partial<Record<EntidadPullSync, string>>>;
  readonly hay_mas: boolean;
}

/**
 * Puerto desacoplado para comunicacion de sincronizacion con el futuro backend Laravel.
 */
export interface AdaptadorApiSincronizacion {
  estaConfigurado(): boolean;
  push(solicitud: SolicitudPushSync): Promise<RespuestaPushSync>;
  pull(solicitud: SolicitudPullSync): Promise<RespuestaPullSync>;
}
