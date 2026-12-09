import type { Centavos } from '@domain/value-objects/money';
import type { Uuid } from '@domain/value-objects/uuid';

export type UnidadMedida =
  'pieza' | 'kilogramo' | 'gramo' | 'litro' | 'mililitro' | 'metro';

export type EstadoProducto = 'activo' | 'inactivo';

export interface VarianteProducto {
  readonly id: Uuid;
  readonly productoId: Uuid;
  readonly sku: string;
  readonly codigoBarras: string | null;
  readonly nombre: string;
  readonly atributos: Readonly<Record<string, string>>;
  readonly precioVentaCentavos: Centavos;
  readonly costoReferenciaCentavos: Centavos;
  readonly estado: EstadoProducto;
}

export interface Producto {
  readonly id: Uuid;
  readonly sucursalId?: Uuid | null;
  readonly sku: string;
  readonly codigoBarras: string | null;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly categoriaId: Uuid | null;
  readonly unidadMedida: UnidadMedida;
  readonly permiteDecimales: boolean;
  readonly precioVentaCentavos: Centavos;
  readonly costoReferenciaCentavos: Centavos;
  /** Tasa de impuesto en puntos base (ej. 1600 = 16.00%). */
  readonly tasaImpuestoPuntosBase: number;
  readonly controlaInventario: boolean;
  readonly estado: EstadoProducto;
  readonly variantes?: readonly VarianteProducto[];
  readonly esDatoPrueba?: boolean;
  readonly creadoEnIso: string;
  readonly actualizadoEnIso: string;
}
