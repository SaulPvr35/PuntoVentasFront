import {
  type CantidadDecimal,
  type CarritoVenta,
  type DescuentoAplicable,
  ErrorDominio,
  type LineaCarrito,
  type Producto,
  type Uuid,
  calcularMontoDescuento,
  calcularTotalesVenta,
  multiplicarCentavosPorCantidad,
  resolverProductoOVarianteParaVenta,
  sumarCantidades,
  validarCantidadParaProducto,
  validarDescuentoAplicable,
} from '@domain/index';

export interface EntradaAgregarProductoCarrito {
  readonly producto: Producto;
  readonly varianteId?: Uuid | null;
  readonly cantidad: CantidadDecimal;
}

export interface EntradaModificarCantidad {
  readonly productoId: Uuid;
  readonly varianteId?: Uuid | null;
  readonly nuevaCantidad: CantidadDecimal;
}

export type EntradaAplicarDescuento =
  | {
      readonly alcance: 'venta';
      readonly descuento: DescuentoAplicable | null;
    }
  | {
      readonly alcance: 'linea';
      readonly productoId: Uuid;
      readonly varianteId?: Uuid | null;
      readonly descuento: DescuentoAplicable | null;
    };

export function crearCarritoVacio(): CarritoVenta {
  return {
    lineas: [],
    descuentoGlobal: null,
  };
}

function coincideLinea(
  linea: LineaCarrito,
  productoId: Uuid,
  varianteId?: Uuid | null,
): boolean {
  return (
    linea.productoId === productoId && (linea.varianteId ?? null) === (varianteId ?? null)
  );
}

export function agregarProductoCarrito(
  carrito: CarritoVenta,
  entrada: EntradaAgregarProductoCarrito,
): CarritoVenta {
  validarCantidadParaProducto(entrada.cantidad, entrada.producto.permiteDecimales);
  const resuelto = resolverProductoOVarianteParaVenta(
    entrada.producto,
    entrada.varianteId,
  );

  const indiceExistente = carrito.lineas.findIndex((linea) =>
    coincideLinea(linea, entrada.producto.id, resuelto.varianteId),
  );

  if (indiceExistente >= 0) {
    const lineasActualizadas = carrito.lineas.map((linea, indice) => {
      if (indice !== indiceExistente) {
        return linea;
      }
      return {
        ...linea,
        cantidad: sumarCantidades(linea.cantidad, entrada.cantidad),
      };
    });

    return {
      ...carrito,
      lineas: lineasActualizadas,
    };
  }

  const nuevaLinea: LineaCarrito = {
    productoId: entrada.producto.id,
    varianteId: resuelto.varianteId,
    skuSnapshot: resuelto.sku,
    nombreSnapshot: resuelto.nombre,
    unidadMedida: entrada.producto.unidadMedida,
    permiteDecimales: entrada.producto.permiteDecimales,
    controlaInventario: entrada.producto.controlaInventario,
    cantidad: entrada.cantidad,
    precioUnitarioCentavos: resuelto.precioVentaCentavos,
    descuento: null,
    tasaImpuestoPuntosBase: entrada.producto.tasaImpuestoPuntosBase,
  };

  return {
    ...carrito,
    lineas: [...carrito.lineas, nuevaLinea],
  };
}

export function eliminarProductoCarrito(
  carrito: CarritoVenta,
  productoId: Uuid,
  varianteId?: Uuid | null,
): CarritoVenta {
  const nuevasLineas = carrito.lineas.filter(
    (linea) => !coincideLinea(linea, productoId, varianteId),
  );

  if (nuevasLineas.length === carrito.lineas.length) {
    throw new ErrorDominio(
      'LINEA_NO_ENCONTRADA',
      'El producto especificado no existe en el carrito.',
    );
  }

  return {
    lineas: nuevasLineas,
    descuentoGlobal: nuevasLineas.length === 0 ? null : carrito.descuentoGlobal,
  };
}

export function modificarCantidad(
  carrito: CarritoVenta,
  entrada: EntradaModificarCantidad,
): CarritoVenta {
  const indice = carrito.lineas.findIndex((linea) =>
    coincideLinea(linea, entrada.productoId, entrada.varianteId),
  );

  if (indice < 0) {
    throw new ErrorDominio(
      'LINEA_NO_ENCONTRADA',
      'No se encontro la linea a modificar en el carrito.',
    );
  }

  const lineaActual = carrito.lineas[indice]!;
  validarCantidadParaProducto(entrada.nuevaCantidad, lineaActual.permiteDecimales);

  // Si la linea tiene descuento fijo, verificar que no exceda el nuevo subtotal
  if (lineaActual.descuento) {
    const nuevoSubtotal = multiplicarCentavosPorCantidad(
      lineaActual.precioUnitarioCentavos,
      entrada.nuevaCantidad,
    );
    calcularMontoDescuento(nuevoSubtotal, lineaActual.descuento);
  }

  const lineasActualizadas = carrito.lineas.map((linea, i) =>
    i === indice ? { ...linea, cantidad: entrada.nuevaCantidad } : linea,
  );

  return {
    ...carrito,
    lineas: lineasActualizadas,
  };
}

export function aplicarDescuento(
  carrito: CarritoVenta,
  entrada: EntradaAplicarDescuento,
): CarritoVenta {
  if (entrada.descuento) {
    validarDescuentoAplicable(entrada.descuento);
  }

  if (entrada.alcance === 'venta') {
    if (carrito.lineas.length === 0 && entrada.descuento !== null) {
      throw new ErrorDominio(
        'VENTA_SIN_DETALLES',
        'No es posible aplicar un descuento global a un carrito vacio.',
      );
    }

    if (carrito.lineas.length > 0 && entrada.descuento !== null) {
      // Valida que el descuento global no exceda el subtotal neto de las lineas
      calcularTotalesVenta(
        carrito.lineas.map((linea) => ({
          cantidad: linea.cantidad,
          precioUnitarioCentavos: linea.precioUnitarioCentavos,
          descuento: linea.descuento,
          tasaImpuestoPuntosBase: linea.tasaImpuestoPuntosBase,
        })),
        { descuentoGlobal: entrada.descuento },
      );
    }

    return {
      ...carrito,
      descuentoGlobal: entrada.descuento,
    };
  }

  const indice = carrito.lineas.findIndex((linea) =>
    coincideLinea(linea, entrada.productoId, entrada.varianteId),
  );

  if (indice < 0) {
    throw new ErrorDominio(
      'LINEA_NO_ENCONTRADA',
      'No se encontro la linea para aplicar el descuento.',
    );
  }

  const lineaObjetivo = carrito.lineas[indice]!;
  if (entrada.descuento) {
    const subtotalLinea = multiplicarCentavosPorCantidad(
      lineaObjetivo.precioUnitarioCentavos,
      lineaObjetivo.cantidad,
    );
    calcularMontoDescuento(subtotalLinea, entrada.descuento);
  }

  const lineasActualizadas = carrito.lineas.map((linea, i) =>
    i === indice ? { ...linea, descuento: entrada.descuento } : linea,
  );

  return {
    ...carrito,
    lineas: lineasActualizadas,
  };
}
