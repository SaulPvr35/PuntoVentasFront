import type { Caja, Dispositivo, MovimientoCaja, Uuid } from '@domain/index';
import type {
  ConflictoSincronizacion,
  CursorSincronizacion,
  EntradaConfiguracionLocal,
  EstadoOperacionSincronizacion,
  OperacionSincronizacion,
  RepositorioCaja,
  RepositorioColaSincronizacion,
  RepositorioConfiguracionLocal,
  RepositorioCursoresSync,
  RepositorioDispositivo,
  TipoEntidadSincronizable,
} from '@application/ports/repositories';
import type { BaseDatosPosLocal } from '@infrastructure/persistence/dexie/db-local';
import {
  mapearErrorAlmacenamiento,
  validarClaveNoSensible,
} from '@infrastructure/persistence/storage-manager';

const CLAVE_DISPOSITIVO_ACTUAL = 'dispositivo_actual';

export class RepositorioCajaDexie implements RepositorioCaja {
  private readonly db: BaseDatosPosLocal;

  constructor(db: BaseDatosPosLocal) {
    this.db = db;
  }

  async obtenerCajaAbierta(dispositivoId: Uuid): Promise<Caja | null> {
    try {
      const caja = await this.db.cajas
        .where('dispositivoId')
        .equals(dispositivoId)
        .filter((item) => item.estado === 'abierta')
        .first();
      return caja ?? null;
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async obtenerPorId(id: Uuid): Promise<Caja | null> {
    try {
      return (await this.db.cajas.get(id)) ?? null;
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async guardarCaja(caja: Caja): Promise<void> {
    try {
      await this.db.cajas.put(caja);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async registrarMovimientoCaja(movimiento: MovimientoCaja): Promise<void> {
    try {
      await this.db.movimientos_caja.put(movimiento);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }
}

export class RepositorioConfiguracionLocalDexie implements RepositorioConfiguracionLocal {
  private readonly db: BaseDatosPosLocal;

  constructor(db: BaseDatosPosLocal) {
    this.db = db;
  }

  async obtener(clave: string): Promise<EntradaConfiguracionLocal | null> {
    try {
      return (await this.db.configuracion_local.get(clave)) ?? null;
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async guardar(entrada: EntradaConfiguracionLocal): Promise<void> {
    validarClaveNoSensible(entrada.clave);
    try {
      await this.db.configuracion_local.put(entrada);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async eliminar(clave: string): Promise<void> {
    try {
      await this.db.configuracion_local.delete(clave);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }
}

export class RepositorioDispositivoDexie implements RepositorioDispositivo {
  private readonly configRepo: RepositorioConfiguracionLocalDexie;

  constructor(db: BaseDatosPosLocal) {
    this.configRepo = new RepositorioConfiguracionLocalDexie(db);
  }

  async obtenerActual(): Promise<Dispositivo | null> {
    const entrada = await this.configRepo.obtener(CLAVE_DISPOSITIVO_ACTUAL);
    if (!entrada) {
      return null;
    }
    return JSON.parse(entrada.valorJson) as Dispositivo;
  }

  async guardar(dispositivo: Dispositivo): Promise<void> {
    await this.configRepo.guardar({
      clave: CLAVE_DISPOSITIVO_ACTUAL,
      valorJson: JSON.stringify(dispositivo),
      actualizadaEnIso:
        dispositivo.ultimaSincronizacionIso ?? dispositivo.registradoEnIso,
    });
  }
}

export class RepositorioColaSincronizacionDexie implements RepositorioColaSincronizacion {
  private readonly db: BaseDatosPosLocal;

  constructor(db: BaseDatosPosLocal) {
    this.db = db;
  }

  async encolar(operacion: OperacionSincronizacion): Promise<void> {
    try {
      const existente = await this.db.cola_sincronizacion
        .where('claveIdempotencia')
        .equals(operacion.claveIdempotencia)
        .first();
      if (existente) {
        return;
      }
      await this.db.cola_sincronizacion.put(operacion);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async obtenerPorId(operacionId: Uuid): Promise<OperacionSincronizacion | null> {
    try {
      return (await this.db.cola_sincronizacion.get(operacionId)) ?? null;
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async obtenerPorClaveIdempotencia(
    claveIdempotencia: Uuid,
  ): Promise<OperacionSincronizacion | null> {
    try {
      return (
        (await this.db.cola_sincronizacion
          .where('claveIdempotencia')
          .equals(claveIdempotencia)
          .first()) ?? null
      );
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async listarPendientes(
    limite = 50,
    ahoraIso?: string,
  ): Promise<readonly OperacionSincronizacion[]> {
    try {
      const operaciones = await this.db.cola_sincronizacion
        .where('estado')
        .anyOf(['pending', 'failed'])
        .toArray();

      const elegibles = ahoraIso
        ? operaciones.filter(
            (op) => op.proximoIntentoIso === null || op.proximoIntentoIso <= ahoraIso,
          )
        : operaciones;

      return elegibles
        .sort((a, b) => a.creadaEnIso.localeCompare(b.creadaEnIso))
        .slice(0, limite);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async actualizarEstado(
    operacionId: Uuid,
    estado: EstadoOperacionSincronizacion,
    actualizadaEnIso: string,
    ultimoError: string | null = null,
    proximoIntentoIso: string | null = null,
  ): Promise<void> {
    try {
      const actual = await this.db.cola_sincronizacion.get(operacionId);
      if (!actual) {
        return;
      }
      await this.db.cola_sincronizacion.update(operacionId, {
        estado,
        actualizadaEnIso,
        ultimoError,
        proximoIntentoIso,
        intentos: estado === 'processing' ? actual.intentos + 1 : actual.intentos,
      });
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async registrarConflicto(conflicto: ConflictoSincronizacion): Promise<void> {
    try {
      await this.db.conflictos_sync.put(conflicto);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async listarConflictosPendientes(): Promise<readonly ConflictoSincronizacion[]> {
    try {
      const conflictos = await this.db.conflictos_sync
        .filter((item) => !item.resuelto)
        .toArray();
      return conflictos.sort((a, b) => b.detectadoEnIso.localeCompare(a.detectadoEnIso));
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }
}

export class RepositorioCursoresSyncDexie implements RepositorioCursoresSync {
  private readonly db: BaseDatosPosLocal;

  constructor(db: BaseDatosPosLocal) {
    this.db = db;
  }

  async obtener(entidad: TipoEntidadSincronizable): Promise<CursorSincronizacion | null> {
    try {
      return (await this.db.cursores_sync.get(entidad)) ?? null;
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async guardar(cursor: CursorSincronizacion): Promise<void> {
    try {
      await this.db.cursores_sync.put(cursor);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }
}
