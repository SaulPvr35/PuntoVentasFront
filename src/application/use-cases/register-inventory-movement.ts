import {
  CANTIDAD_CERO,
  type CantidadDecimal,
  ErrorDominio,
  type MovimientoInventario,
  type SaldoInventario,
  type TipoMovimientoInventario,
  type Uuid,
} from '@domain/index';
import type {
  OperacionSincronizacion,
  UnidadTrabajoLocal,
} from '@application/ports/repositories';
import type { GeneradorUuid, RelojSistema } from '@application/ports/services';

export interface EntradaRegistrarMovimientoInventario {
  readonly movimientoId?: Uuid;
  readonly sucursalId?: Uuid | null;
  readonly productoId: Uuid;
  readonly dispositivoId: Uuid;
  readonly usuarioId: Uuid;
  readonly tipo: TipoMovimientoInventario;
  readonly deltaCantidad: CantidadDecimal;
  readonly referenciaOperacionId?: Uuid | null;
  readonly motivo?: string | null;
}

export interface ResultadoRegistrarMovimientoInventario {
  readonly movimiento: MovimientoInventario;
  readonly saldoActualizado: SaldoInventario;
  readonly operacionOutboxId: Uuid;
}

export interface CasoUsoRegistrarMovimientoInventario {
  ejecutar(
    entrada: EntradaRegistrarMovimientoInventario,
  ): Promise<ResultadoRegistrarMovimientoInventario>;
}

export interface DependenciasMovimientoInventario {
  readonly unidadTrabajo: UnidadTrabajoLocal;
  readonly generadorUuid: GeneradorUuid;
  readonly reloj: RelojSistema;
}

const TIPOS_SOLO_ENTRADA: readonly TipoMovimientoInventario[] = [
  'entrada',
  'compra',
  'devolucion',
  'anulacion_venta',
  'ajuste_entrada',
];

const TIPOS_SOLO_SALIDA: readonly TipoMovimientoInventario[] = [
  'venta',
  'merma',
  'ajuste_salida',
];

function validarSignoMovimiento(
  tipo: TipoMovimientoInventario,
  deltaCantidad: CantidadDecimal,
): void {
  if (deltaCantidad === CANTIDAD_CERO) {
    throw new ErrorDominio(
      'MOVIMIENTO_INVENTARIO_INVALIDO',
      'El delta de cantidad de un movimiento de inventario no puede ser cero.',
    );
  }

  if (TIPOS_SOLO_ENTRADA.includes(tipo) && deltaCantidad < 0) {
    throw new ErrorDominio(
      'MOVIMIENTO_INVENTARIO_INVALIDO',
      `El movimiento de tipo "${tipo}" requiere un delta de cantidad positivo.`,
    );
  }

  if (TIPOS_SOLO_SALIDA.includes(tipo) && deltaCantidad > 0) {
    throw new ErrorDominio(
      'MOVIMIENTO_INVENTARIO_INVALIDO',
      `El movimiento de tipo "${tipo}" requiere un delta de cantidad negativo.`,
    );
  }
}

export function crearCasoUsoRegistrarMovimientoInventario(
  dependencias: DependenciasMovimientoInventario,
): CasoUsoRegistrarMovimientoInventario {
  return {
    async ejecutar(
      entrada: EntradaRegistrarMovimientoInventario,
    ): Promise<ResultadoRegistrarMovimientoInventario> {
      validarSignoMovimiento(entrada.tipo, entrada.deltaCantidad);

      const ahoraIso = dependencias.reloj.ahoraIso();
      const movimientoId = entrada.movimientoId ?? dependencias.generadorUuid.generar();
      const operacionOutboxId = dependencias.generadorUuid.generar();

      const movimiento: MovimientoInventario = {
        id: movimientoId,
        sucursalId: entrada.sucursalId ?? null,
        productoId: entrada.productoId,
        dispositivoId: entrada.dispositivoId,
        usuarioId: entrada.usuarioId,
        tipo: entrada.tipo,
        deltaCantidad: entrada.deltaCantidad,
        referenciaOperacionId: entrada.referenciaOperacionId ?? null,
        motivo: entrada.motivo ?? null,
        registradoEnIso: ahoraIso,
      };

      const operacionSync: OperacionSincronizacion = {
        id: operacionOutboxId,
        claveIdempotencia: movimientoId,
        tipo: 'movimiento_inventario_registrado',
        entidad: 'movimiento_inventario',
        entidadId: movimientoId,
        dispositivoId: entrada.dispositivoId,
        cargaJson: JSON.stringify({
          id_operacion: operacionOutboxId,
          clave_idempotencia: movimientoId,
          tipo: 'movimiento_inventario_registrado',
          entidad: 'movimiento_inventario',
          entidad_id: movimientoId,
          datos: movimiento,
        }),
        estado: 'pending',
        intentos: 0,
        ultimoError: null,
        proximoIntentoIso: null,
        creadaEnIso: ahoraIso,
        actualizadaEnIso: ahoraIso,
      };

      const saldoActualizado = await dependencias.unidadTrabajo.ejecutarEnTransaccion(
        async (tx) => {
          const saldo = await tx.inventario.registrarMovimiento(movimiento);
          await tx.colaSincronizacion.encolar(operacionSync);
          return saldo;
        },
      );

      return { movimiento, saldoActualizado, operacionOutboxId };
    },
  };
}
