export type CodigoErrorDominio =
  | 'UUID_INVALIDO'
  | 'IMPORTE_INVALIDO'
  | 'IMPORTE_NEGATIVO_NO_PERMITIDO'
  | 'CANTIDAD_INVALIDA'
  | 'CANTIDAD_NO_ENTEROS_PERMITIDOS'
  | 'TASA_IMPUESTO_INVALIDA'
  | 'DESCUENTO_INVALIDO'
  | 'DESCUENTO_EXCEDE_SUBTOTAL'
  | 'PRODUCTO_INACTIVO'
  | 'VARIANTE_INVALIDA'
  | 'LINEA_NO_ENCONTRADA'
  | 'VENTA_SIN_DETALLES'
  | 'PAGO_INVALIDO'
  | 'PAGO_INSUFICIENTE'
  | 'PAGO_NO_EFECTIVO_EXCEDE_TOTAL'
  | 'TARJETA_SIN_AUTORIZACION_REAL'
  | 'PAGO_RECHAZADO'
  | 'INCONSISTENCIA_TOTALES_VENTA'
  | 'CAJA_CERRADA'
  | 'TICKET_NO_ENCONTRADO'
  | 'MOVIMIENTO_INVENTARIO_INVALIDO';

export class ErrorDominio extends Error {
  public readonly codigo: CodigoErrorDominio;

  constructor(codigo: CodigoErrorDominio, mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominio';
    this.codigo = codigo;
  }
}
