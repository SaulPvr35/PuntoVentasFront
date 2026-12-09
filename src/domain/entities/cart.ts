import type { Centavos } from '@domain/value-objects/money';
import type { CantidadDecimal } from '@domain/value-objects/quantity';
import type { Uuid } from '@domain/value-objects/uuid';
import type { UnidadMedida } from '@domain/entities/product';

export type DescuentoAplicable =
  | {
      readonly tipo: 'monto_fijo';
      readonly montoCentavos: Centavos;
      readonly motivo?: string | null;
    }
  | {
      readonly tipo: 'porcentaje';
      /** Puntos base: 1000 = 10.00%, 10000 = 100.00%. */
      readonly puntosBase: number;
      readonly motivo?: string | null;
    };

export interface LineaCarrito {
  readonly productoId: Uuid;
  readonly varianteId: Uuid | null;
  readonly skuSnapshot: string;
  readonly nombreSnapshot: string;
  readonly unidadMedida: UnidadMedida;
  readonly permiteDecimales: boolean;
  readonly controlaInventario: boolean;
  readonly cantidad: CantidadDecimal;
  readonly precioUnitarioCentavos: Centavos;
  readonly descuento: DescuentoAplicable | null;
  readonly tasaImpuestoPuntosBase: number;
}

export interface CarritoVenta {
  readonly lineas: readonly LineaCarrito[];
  readonly descuentoGlobal: DescuentoAplicable | null;
}
