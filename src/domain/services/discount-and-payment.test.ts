import { describe, expect, it } from 'vitest';
import {
  ErrorDominio,
  calcularMontoDescuento,
  calcularResumenPagos,
  calcularTotalesVenta,
  cantidadDesdeTexto,
  centavosDesdeTexto,
  crearCantidadEntera,
  crearCentavos,
  prorratearDescuentoGlobal,
  resolverEstadoAutorizacionPago,
} from '@domain/index';

describe('reglas de descuento, redondeo y pagos mixtos (Etapa 5)', () => {
  it('calcula descuentos fijos y porcentuales con redondeo half-up exacto', () => {
    // 10.00% de $33.35 = $3.335 -> redondeo half-up = $3.34 (334 centavos)
    expect(
      calcularMontoDescuento(centavosDesdeTexto('33.35'), {
        tipo: 'porcentaje',
        puntosBase: 1000,
      }),
    ).toBe(334);

    expect(
      calcularMontoDescuento(centavosDesdeTexto('50.00'), {
        tipo: 'monto_fijo',
        montoCentavos: centavosDesdeTexto('12.50'),
      }),
    ).toBe(1250);

    // Rechaza porcentaje > 100% o monto mayor a la base
    expect(() =>
      calcularMontoDescuento(centavosDesdeTexto('50.00'), {
        tipo: 'porcentaje',
        puntosBase: 10_001,
      }),
    ).toThrow(ErrorDominio);
    expect(() =>
      calcularMontoDescuento(centavosDesdeTexto('10.00'), {
        tipo: 'monto_fijo',
        montoCentavos: centavosDesdeTexto('10.01'),
      }),
    ).toThrow(ErrorDominio);
  });

  it('prorratea descuento global sin perder ni un centavo y mantiene consistencia linea-total', () => {
    // 3 lineas identicas de $10.00 con descuento global de $1.00 (100 centavos):
    // 33 + 33 + 34 = 100 centavos exactos
    const prorrateos = prorratearDescuentoGlobal(
      [
        centavosDesdeTexto('10.00'),
        centavosDesdeTexto('10.00'),
        centavosDesdeTexto('10.00'),
      ],
      centavosDesdeTexto('1.00'),
    );
    expect(prorrateos).toEqual([33, 33, 34]);

    const totales = calcularTotalesVenta(
      [
        {
          cantidad: crearCantidadEntera(1),
          precioUnitarioCentavos: centavosDesdeTexto('10.00'),
          tasaImpuestoPuntosBase: 1600,
        },
        {
          cantidad: crearCantidadEntera(1),
          precioUnitarioCentavos: centavosDesdeTexto('10.00'),
          tasaImpuestoPuntosBase: 1600,
        },
        {
          cantidad: crearCantidadEntera(1),
          precioUnitarioCentavos: centavosDesdeTexto('10.00'),
          tasaImpuestoPuntosBase: 1600,
        },
      ],
      {
        descuentoGlobal: {
          tipo: 'monto_fijo',
          montoCentavos: centavosDesdeTexto('1.00'),
        },
      },
    );

    const sumaLineas = totales.lineas.reduce(
      (acum, linea) => acum + linea.totalLineaCentavos,
      0,
    );
    expect(totales.descuentoGlobalCentavos).toBe(100);
    expect(totales.baseImponibleCentavos).toBe(2900);
    expect(sumaLineas).toBe(totales.totalCentavos);
  });

  it('calcula productos por peso con 3 decimales y redondeo exacto sin float', () => {
    // 0.333 kg a $99.95/kg = 33.28335 -> 3328 centavos ($33.28)
    const totales = calcularTotalesVenta([
      {
        cantidad: cantidadDesdeTexto('0.333'),
        precioUnitarioCentavos: centavosDesdeTexto('99.95'),
        tasaImpuestoPuntosBase: 0,
      },
    ]);

    expect(totales.subtotalCentavos).toBe(3328);
    expect(totales.totalCentavos).toBe(3328);
  });

  it('soporta pagos mixtos, cambio solo por efectivo y saldo pendiente', () => {
    const total = centavosDesdeTexto('250.00');

    // Pago mixto: $150 tarjeta (pendiente autorizacion externa) + $200 efectivo -> cambio $100
    const mixto = calcularResumenPagos(total, [
      { metodo: 'tarjeta_debito', montoCentavos: centavosDesdeTexto('150.00') },
      { metodo: 'efectivo', montoCentavos: centavosDesdeTexto('200.00') },
    ]);

    expect(mixto.estaCubierta).toBe(true);
    expect(mixto.importeRecibidoCentavos).toBe(35000);
    expect(mixto.cambioCentavos).toBe(10000);
    expect(mixto.saldoPendienteCentavos).toBe(0);

    // Pago parcial -> calcula saldo pendiente exacto
    const parcial = calcularResumenPagos(total, [
      { metodo: 'efectivo', montoCentavos: centavosDesdeTexto('100.00') },
    ]);
    expect(parcial.estaCubierta).toBe(false);
    expect(parcial.cambioCentavos).toBe(0);
    expect(parcial.saldoPendienteCentavos).toBe(15000);

    // Rechaza pagos electronicos que exceden el total
    expect(() =>
      calcularResumenPagos(total, [
        { metodo: 'tarjeta_credito', montoCentavos: centavosDesdeTexto('260.00') },
      ]),
    ).toThrow(ErrorDominio);
  });

  it('nunca afirma que una tarjeta fue aprobada sin autorizacion real del proveedor', () => {
    // Sin codigo ni proveedor -> queda pendiente_autorizacion / pendiente_verificacion
    const sinAutorizacion = resolverEstadoAutorizacionPago({
      metodo: 'tarjeta_credito',
      montoCentavos: crearCentavos(5000),
    });
    expect(sinAutorizacion.estadoAutorizacion).toBe('pendiente_autorizacion');
    expect(sinAutorizacion.estadoPago).toBe('pendiente_verificacion');

    // Intentar marcarla como autorizado_externo sin codigo ni proveedor -> error de dominio
    expect(() =>
      resolverEstadoAutorizacionPago({
        metodo: 'tarjeta_debito',
        montoCentavos: crearCentavos(5000),
        estadoAutorizacion: 'autorizado_externo',
      }),
    ).toThrow(ErrorDominio);

    // Con proveedorPago y codigoAutorizacion reales -> autorizado_externo / aplicado
    const conAutorizacionReal = resolverEstadoAutorizacionPago({
      metodo: 'tarjeta_debito',
      montoCentavos: crearCentavos(5000),
      estadoAutorizacion: 'autorizado_externo',
      proveedorPago: 'ClipTerminal',
      codigoAutorizacion: 'AUTH-994821',
    });
    expect(conAutorizacionReal.estadoAutorizacion).toBe('autorizado_externo');
    expect(conAutorizacionReal.estadoPago).toBe('aplicado');
  });
});
