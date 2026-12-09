import type { OperacionSincronizacion } from '@application/ports/repositories';
import type {
  ResultadoEnvioOperacion,
  ServicioSincronizacion,
} from '@application/ports/services';

/**
 * Implementacion explicita para modo 100% local/offline cuando no existe
 * integracion remota activa. No simula envios exitosos inexistentes.
 */
export class ServicioSincronizacionSoloLocal implements ServicioSincronizacion {
  estaDisponible(): boolean {
    return false;
  }

  async enviarOperacion(
    _operacion: OperacionSincronizacion,
  ): Promise<ResultadoEnvioOperacion> {
    void _operacion;
    return {
      estado: 'error_temporal',
      detalle: 'Sincronizacion remota no configurada; operando en modo local offline.',
    };
  }
}
