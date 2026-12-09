import { describe, expect, it } from 'vitest';
import {
  ErrorDominio,
  cantidadDesdeTexto,
  centavosDesdeTexto,
  crearCantidadEntera,
  crearUuid,
} from '@domain/index';
import { validarVenta } from '@application/use-cases/validate-sale';

describe('validarVenta (reglas y casos limite)', () => {
  const ventaIdValido = crearUuid('b1000000-0000-4000-8000-000000000001');

  it('aprueba venta valida con pagos mixtos y descuento del 100% en caso limite', () => {
    const resultadoMixto = validarVenta({
      ventaId: ventaIdValido,
      lineas: [
        {
          cantidad: crearCantidadEntera(2),
          permiteDecimales: false,
          precioUnitarioCentavos: centavosDesdeTexto('50.00'),
          tasaImpuestoPuntosBase: 1600,
        },
      ],
      pagos: [
        {
          metodo: 'tarjeta_credito',
          montoCentavos: centavosDesdeTexto('100.00'),
          proveedorPago: 'MercadoPagoPoint',
          codigoAutorizacion: 'MP-778899',
        },
        {
          metodo: 'efectivo',
          montoCentavos: centavosDesdeTexto('20.00'),
        },
      ],
    });

    // 100.00 + 16% = 116.00; recibido 120.00 -> cambio 4.00
    expect(resultadoMixto.valida).toBe(true);
    expect(resultadoMixto.totales.totalCentavos).toBe(11600);
    expect(resultadoMixto.resumenPagos.cambioCentavos).toBe(400);

    // Caso limite: descuento 100% (total = $0.00) con saldo pendiente permitido
    const descuentoTotal = validarVenta({
      ventaId: ventaIdValido,
      lineas: [
        {
          cantidad: crearCantidadEntera(1),
          precioUnitarioCentavos: centavosDesdeTexto('40.00'),
          descuento: { tipo: 'porcentaje', puntosBase: 10_000 },
          tasaImpuestoPuntosBase: 1600,
        },
      ],
      pagos: [],
      permitirSaldoPendiente: true,
    });
    expect(descuentoTotal.totales.totalCentavos).toBe(0);
    expect(descuentoTotal.resumenPagos.saldoPendienteCentavos).toBe(0);
  });

  it('rechaza UUID invalido, cantidades invalidas, pago insuficiente y tarjeta aprobada sin autorizacion', () => {
    // UUID invalido
    expect(() =>
      validarVenta({
        ventaId: 'no-es-uuid',
        lineas: [
          {
            cantidad: crearCantidadEntera(1),
            precioUnitarioCentavos: centavosDesdeTexto('10.00'),
            tasaImpuestoPuntosBase: 0,
          },
        ],
        pagos: [{ metodo: 'efectivo', montoCentavos: centavosDesdeTexto('10.00') }],
      }),
    ).toThrow(ErrorDominio);

    // Decimales en producto que no los permite
    expect(() =>
      validarVenta({
        ventaId: ventaIdValido,
        lineas: [
          {
            cantidad: cantidadDesdeTexto('0.500'),
            permiteDecimales: false,
            precioUnitarioCentavos: centavosDesdeTexto('10.00'),
            tasaImpuestoPuntosBase: 0,
          },
        ],
        pagos: [{ metodo: 'efectivo', montoCentavos: centavosDesdeTexto('10.00') }],
      }),
    ).toThrow(ErrorDominio);

    // Pago insuficiente cuando no se permite saldo pendiente
    expect(() =>
      validarVenta({
        ventaId: ventaIdValido,
        lineas: [
          {
            cantidad: crearCantidadEntera(1),
            precioUnitarioCentavos: centavosDesdeTexto('100.00'),
            tasaImpuestoPuntosBase: 0,
          },
        ],
        pagos: [{ metodo: 'efectivo', montoCentavos: centavosDesdeTexto('99.99') }],
      }),
    ).toThrow(ErrorDominio);

    // Tarjeta marcada como aprobada sin codigo/proveedor reales
    expect(() =>
      validarVenta({
        ventaId: ventaIdValido,
        lineas: [
          {
            cantidad: crearCantidadEntera(1),
            precioUnitarioCentavos: centavosDesdeTexto('100.00'),
            tasaImpuestoPuntosBase: 0,
          },
        ],
        pagos: [
          {
            metodo: 'tarjeta_debito',
            montoCentavos: centavosDesdeTexto('100.00'),
            estadoAutorizacion: 'autorizado_externo',
          },
        ],
      }),
    ).toThrow(ErrorDominio);
  });
});
