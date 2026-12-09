import { describe, expect, it } from 'vitest';
import {
  ErrorDominio,
  type Producto,
  cantidadDesdeTexto,
  centavosDesdeTexto,
  crearCantidadEntera,
  crearUuid,
} from '@domain/index';
import {
  agregarProductoCarrito,
  aplicarDescuento,
  crearCarritoVacio,
  eliminarProductoCarrito,
  modificarCantidad,
} from '@application/use-cases/cart-operations';
import { calcularTotalVenta } from '@application/use-cases/calculate-sale-total';

const prodCamisaId = crearUuid('a1000000-0000-4000-8000-000000000001');
const varChicaId = crearUuid('a1000000-0000-4000-8000-000000000011');
const varGrandeId = crearUuid('a1000000-0000-4000-8000-000000000012');
const prodQuesoId = crearUuid('a1000000-0000-4000-8000-000000000002');
const prodInactivoId = crearUuid('a1000000-0000-4000-8000-000000000003');

const productoConVariantes: Producto = {
  id: prodCamisaId,
  sku: 'CAM-BASE',
  codigoBarras: null,
  nombre: 'Playera Basica',
  descripcion: null,
  categoriaId: null,
  unidadMedida: 'pieza',
  permiteDecimales: false,
  precioVentaCentavos: centavosDesdeTexto('199.00'),
  costoReferenciaCentavos: centavosDesdeTexto('90.00'),
  tasaImpuestoPuntosBase: 1600,
  controlaInventario: true,
  estado: 'activo',
  variantes: [
    {
      id: varChicaId,
      productoId: prodCamisaId,
      sku: 'CAM-CH',
      codigoBarras: '7500000000111',
      nombre: 'Talla CH',
      atributos: { talla: 'CH' },
      precioVentaCentavos: centavosDesdeTexto('199.00'),
      costoReferenciaCentavos: centavosDesdeTexto('90.00'),
      estado: 'activo',
    },
    {
      id: varGrandeId,
      productoId: prodCamisaId,
      sku: 'CAM-G',
      codigoBarras: '7500000000112',
      nombre: 'Talla G',
      atributos: { talla: 'G' },
      precioVentaCentavos: centavosDesdeTexto('219.00'),
      costoReferenciaCentavos: centavosDesdeTexto('100.00'),
      estado: 'inactivo',
    },
  ],
  creadoEnIso: '2026-12-08T00:00:00.000Z',
  actualizadoEnIso: '2026-12-08T00:00:00.000Z',
};

const productoPorPeso: Producto = {
  id: prodQuesoId,
  sku: 'QUE-KG',
  codigoBarras: '7500000000222',
  nombre: 'Queso Oaxaca',
  descripcion: null,
  categoriaId: null,
  unidadMedida: 'kilogramo',
  permiteDecimales: true,
  precioVentaCentavos: centavosDesdeTexto('180.00'),
  costoReferenciaCentavos: centavosDesdeTexto('120.00'),
  tasaImpuestoPuntosBase: 0,
  controlaInventario: true,
  estado: 'activo',
  creadoEnIso: '2026-12-08T00:00:00.000Z',
  actualizadoEnIso: '2026-12-08T00:00:00.000Z',
};

describe('casos de uso de carrito (sin React)', () => {
  it('agrega productos, acumula cantidades por producto/variante y soporta peso decimal', () => {
    let carrito = crearCarritoVacio();

    carrito = agregarProductoCarrito(carrito, {
      producto: productoConVariantes,
      varianteId: varChicaId,
      cantidad: crearCantidadEntera(1),
    });

    // Agregar misma variante acumula cantidad a 3
    carrito = agregarProductoCarrito(carrito, {
      producto: productoConVariantes,
      varianteId: varChicaId,
      cantidad: crearCantidadEntera(2),
    });

    // Agregar producto por peso decimal
    carrito = agregarProductoCarrito(carrito, {
      producto: productoPorPeso,
      cantidad: cantidadDesdeTexto('0.750'),
    });

    expect(carrito.lineas).toHaveLength(2);
    expect(carrito.lineas[0]?.cantidad).toBe(crearCantidadEntera(3));
    expect(carrito.lineas[0]?.skuSnapshot).toBe('CAM-CH');
    expect(carrito.lineas[1]?.cantidad).toBe(750);
  });

  it('modifica cantidad, aplica descuentos por linea/venta y elimina productos', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarProductoCarrito(carrito, {
      producto: productoPorPeso,
      cantidad: cantidadDesdeTexto('1.000'),
    });

    carrito = modificarCantidad(carrito, {
      productoId: prodQuesoId,
      nuevaCantidad: cantidadDesdeTexto('1.500'),
    });
    expect(carrito.lineas[0]?.cantidad).toBe(1500);

    // Descuento 10% a la linea ($270.00 -> -$27.00 = $243.00)
    carrito = aplicarDescuento(carrito, {
      alcance: 'linea',
      productoId: prodQuesoId,
      descuento: { tipo: 'porcentaje', puntosBase: 1000 },
    });

    // Descuento global fijo de $3.00 -> $240.00
    carrito = aplicarDescuento(carrito, {
      alcance: 'venta',
      descuento: { tipo: 'monto_fijo', montoCentavos: centavosDesdeTexto('3.00') },
    });

    const totales = calcularTotalVenta({
      lineas: carrito.lineas,
      descuentoGlobal: carrito.descuentoGlobal,
    });
    expect(totales.subtotalCentavos).toBe(27000);
    expect(totales.descuentoLineasCentavos).toBe(2700);
    expect(totales.descuentoGlobalCentavos).toBe(300);
    expect(totales.totalCentavos).toBe(24000);

    // Eliminar linea deja el carrito vacio y limpia el descuento global
    carrito = eliminarProductoCarrito(carrito, prodQuesoId);
    expect(carrito.lineas).toHaveLength(0);
    expect(carrito.descuentoGlobal).toBeNull();
  });

  it('rechaza productos inactivos, variantes inactivas y decimales en productos por pieza', () => {
    const carrito = crearCarritoVacio();

    expect(() =>
      agregarProductoCarrito(carrito, {
        producto: { ...productoPorPeso, id: prodInactivoId, estado: 'inactivo' },
        cantidad: crearCantidadEntera(1),
      }),
    ).toThrow(ErrorDominio);

    expect(() =>
      agregarProductoCarrito(carrito, {
        producto: productoConVariantes,
        varianteId: varGrandeId,
        cantidad: crearCantidadEntera(1),
      }),
    ).toThrow(ErrorDominio);

    expect(() =>
      agregarProductoCarrito(carrito, {
        producto: productoConVariantes,
        varianteId: varChicaId,
        cantidad: cantidadDesdeTexto('1.500'),
      }),
    ).toThrow(ErrorDominio);
  });
});
