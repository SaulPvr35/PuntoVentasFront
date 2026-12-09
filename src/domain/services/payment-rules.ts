import { ErrorDominio } from '@domain/errors/domain-error';
import type {
  EstadoAutorizacionPago,
  EstadoPago,
  MetodoPago,
} from '@domain/entities/payment';
import {
  CENTAVOS_CERO,
  type Centavos,
  crearCentavosNoNegativos,
  restarCentavos,
  sumarCentavos,
} from '@domain/value-objects/money';

export interface EntradaPagoCalculo {
  readonly metodo: MetodoPago;
  readonly montoCentavos: Centavos;
  readonly referenciaExterna?: string | null;
  readonly estadoAutorizacion?: EstadoAutorizacionPago;
  readonly proveedorPago?: string | null;
  readonly codigoAutorizacion?: string | null;
}

export interface ResumenPagosVenta {
  readonly totalVentaCentavos: Centavos;
  readonly importeRecibidoCentavos: Centavos;
  readonly importeEfectivoCentavos: Centavos;
  readonly importeNoEfectivoCentavos: Centavos;
  readonly cambioCentavos: Centavos;
  readonly saldoPendienteCentavos: Centavos;
  readonly estaCubierta: boolean;
}

export function esMetodoTarjeta(metodo: MetodoPago): boolean {
  return metodo === 'tarjeta_debito' || metodo === 'tarjeta_credito';
}

/**
 * Resuelve y valida el estado de autorizacion de un pago.
 * Regla innegociable: nunca afirmar que una tarjeta fue aprobada sin autorizacion real
 * del proveedor (proveedorPago + codigoAutorizacion no vacios).
 */
export function resolverEstadoAutorizacionPago(pago: EntradaPagoCalculo): {
  estadoAutorizacion: EstadoAutorizacionPago;
  estadoPago: EstadoPago;
} {
  if (pago.estadoAutorizacion === 'rechazado') {
    throw new ErrorDominio(
      'PAGO_RECHAZADO',
      'No es posible registrar un pago cuyo estado de autorizacion es rechazado.',
    );
  }

  if (pago.metodo === 'efectivo') {
    return {
      estadoAutorizacion: 'no_requerida',
      estadoPago: 'aplicado',
    };
  }

  const tieneCodigo = Boolean(pago.codigoAutorizacion?.trim());
  const tieneProveedor = Boolean(pago.proveedorPago?.trim());

  if (esMetodoTarjeta(pago.metodo)) {
    if (pago.estadoAutorizacion === 'autorizado_externo') {
      if (!tieneCodigo || !tieneProveedor) {
        throw new ErrorDominio(
          'TARJETA_SIN_AUTORIZACION_REAL',
          'No se puede marcar un pago con tarjeta como aprobado sin proveedorPago y codigoAutorizacion reales.',
        );
      }
      return {
        estadoAutorizacion: 'autorizado_externo',
        estadoPago: 'aplicado',
      };
    }

    if (tieneCodigo && tieneProveedor) {
      return {
        estadoAutorizacion: 'autorizado_externo',
        estadoPago: 'aplicado',
      };
    }

    // Operacion offline o terminal externa sin respuesta automatica del procesador
    return {
      estadoAutorizacion: 'pendiente_autorizacion',
      estadoPago: 'pendiente_verificacion',
    };
  }

  // Transferencia
  if (tieneCodigo && tieneProveedor) {
    return {
      estadoAutorizacion: 'autorizado_externo',
      estadoPago: 'aplicado',
    };
  }

  return {
    estadoAutorizacion: pago.estadoAutorizacion ?? 'pendiente_autorizacion',
    estadoPago:
      pago.estadoAutorizacion === 'no_requerida' ? 'aplicado' : 'pendiente_verificacion',
  };
}

export function calcularResumenPagos(
  totalVentaCentavos: Centavos,
  pagos: readonly EntradaPagoCalculo[],
): ResumenPagosVenta {
  const totalValido = crearCentavosNoNegativos(totalVentaCentavos);
  let importeEfectivo = CENTAVOS_CERO;
  let importeNoEfectivo = CENTAVOS_CERO;

  for (const pago of pagos) {
    const monto = crearCentavosNoNegativos(pago.montoCentavos);
    if (monto <= 0) {
      throw new ErrorDominio(
        'PAGO_INVALIDO',
        'Cada pago debe tener un monto estrictamente mayor que cero.',
      );
    }

    resolverEstadoAutorizacionPago(pago);

    if (pago.metodo === 'efectivo') {
      importeEfectivo = sumarCentavos(importeEfectivo, monto);
    } else {
      importeNoEfectivo = sumarCentavos(importeNoEfectivo, monto);
    }
  }

  if (importeNoEfectivo > totalValido) {
    throw new ErrorDominio(
      'PAGO_NO_EFECTIVO_EXCEDE_TOTAL',
      'La suma de pagos electronicos (tarjeta/transferencia) no puede exceder el total de la venta.',
    );
  }

  const importeRecibido = sumarCentavos(importeEfectivo, importeNoEfectivo);
  const estaCubierta = importeRecibido >= totalValido;
  const cambio = estaCubierta
    ? restarCentavos(importeRecibido, totalValido)
    : CENTAVOS_CERO;
  const saldoPendiente = estaCubierta
    ? CENTAVOS_CERO
    : restarCentavos(totalValido, importeRecibido);

  return {
    totalVentaCentavos: totalValido,
    importeRecibidoCentavos: importeRecibido,
    importeEfectivoCentavos: importeEfectivo,
    importeNoEfectivoCentavos: importeNoEfectivo,
    cambioCentavos: cambio,
    saldoPendienteCentavos: saldoPendiente,
    estaCubierta,
  };
}
