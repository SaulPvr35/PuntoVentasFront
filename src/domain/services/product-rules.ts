import { ErrorDominio } from '@domain/errors/domain-error';
import type { Producto, UnidadMedida, VarianteProducto } from '@domain/entities/product';
import { type Centavos, crearCentavosNoNegativos } from '@domain/value-objects/money';
import { type CantidadDecimal, ESCALA_CANTIDAD } from '@domain/value-objects/quantity';
import type { Uuid } from '@domain/value-objects/uuid';

export const UNIDADES_POR_PESO_O_VOLUMEN: readonly UnidadMedida[] = [
  'kilogramo',
  'gramo',
  'litro',
  'mililitro',
  'metro',
];

export function esUnidadPorPesoOVolumen(unidad: UnidadMedida): boolean {
  return UNIDADES_POR_PESO_O_VOLUMEN.includes(unidad);
}

export function validarCantidadParaProducto(
  cantidad: CantidadDecimal,
  permiteDecimales: boolean,
): void {
  if (!Number.isSafeInteger(cantidad) || cantidad <= 0) {
    throw new ErrorDominio(
      'CANTIDAD_INVALIDA',
      'La cantidad debe ser mayor que cero y expresada en milesimas enteras.',
    );
  }

  if (!permiteDecimales && cantidad % ESCALA_CANTIDAD !== 0) {
    throw new ErrorDominio(
      'CANTIDAD_NO_ENTEROS_PERMITIDOS',
      'Este producto solo admite cantidades enteras.',
    );
  }
}

export interface ResultadoResolucionProducto {
  readonly sku: string;
  readonly nombre: string;
  readonly varianteId: Uuid | null;
  readonly precioVentaCentavos: Centavos;
}

export function resolverProductoOVarianteParaVenta(
  producto: Producto,
  varianteId?: Uuid | null,
): ResultadoResolucionProducto {
  if (producto.estado !== 'activo') {
    throw new ErrorDominio(
      'PRODUCTO_INACTIVO',
      `El producto "${producto.nombre}" esta inactivo y no puede venderse.`,
    );
  }

  if (!varianteId) {
    return {
      sku: producto.sku,
      nombre: producto.nombre,
      varianteId: null,
      precioVentaCentavos: crearCentavosNoNegativos(producto.precioVentaCentavos),
    };
  }

  const variante: VarianteProducto | undefined = producto.variantes?.find(
    (item) => item.id === varianteId,
  );

  if (!variante || variante.productoId !== producto.id) {
    throw new ErrorDominio(
      'VARIANTE_INVALIDA',
      `La variante "${varianteId}" no pertenece al producto "${producto.nombre}".`,
    );
  }

  if (variante.estado !== 'activo') {
    throw new ErrorDominio(
      'VARIANTE_INVALIDA',
      `La variante "${variante.nombre}" esta inactiva y no puede venderse.`,
    );
  }

  return {
    sku: variante.sku,
    nombre: `${producto.nombre} — ${variante.nombre}`,
    varianteId: variante.id,
    precioVentaCentavos: crearCentavosNoNegativos(variante.precioVentaCentavos),
  };
}
