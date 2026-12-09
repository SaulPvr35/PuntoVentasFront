export type CodigoErrorPersistencia =
  | 'CUOTA_EXCEDIDA'
  | 'ALMACENAMIENTO_NO_DISPONIBLE'
  | 'TRANSACCION_ABORTADA'
  | 'CLAVE_SENSIBLE_PROHIBIDA'
  | 'ERROR_APERTURA'
  | 'ERROR_DESCONOCIDO';

export class ErrorPersistenciaLocal extends Error {
  public readonly codigo: CodigoErrorPersistencia;
  public readonly causaOriginal?: unknown;

  constructor(codigo: CodigoErrorPersistencia, mensaje: string, causaOriginal?: unknown) {
    super(mensaje);
    this.name = 'ErrorPersistenciaLocal';
    this.codigo = codigo;
    this.causaOriginal = causaOriginal;
  }
}

export interface EstadoAlmacenamientoPersistente {
  readonly soportado: boolean;
  readonly persistente: boolean;
  readonly usoBytes: number | null;
  readonly cuotaBytes: number | null;
}

const PATRON_CLAVE_SENSIBLE =
  /(password|passwd|contrasena|secret|secreto|token|apikey|api_key|private_key|clave_privada)/i;

/**
 * Impide almacenar contrasenas, tokens o secretos en texto plano en configuracion_local.
 */
export function validarClaveNoSensible(clave: string): void {
  if (PATRON_CLAVE_SENSIBLE.test(clave)) {
    throw new ErrorPersistenciaLocal(
      'CLAVE_SENSIBLE_PROHIBIDA',
      `No esta permitido guardar datos sensibles en texto plano bajo la clave "${clave}".`,
    );
  }
}

export function mapearErrorAlmacenamiento(error: unknown): ErrorPersistenciaLocal {
  if (error instanceof ErrorPersistenciaLocal) {
    return error;
  }

  const nombreError =
    typeof error === 'object' && error !== null && 'name' in error
      ? String((error as { name?: unknown }).name ?? '')
      : '';
  const mensajeError =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message?: unknown }).message ?? '')
      : String(error);

  if (
    nombreError === 'QuotaExceededError' ||
    mensajeError.toLowerCase().includes('quota')
  ) {
    return new ErrorPersistenciaLocal(
      'CUOTA_EXCEDIDA',
      'Se agoto la cuota de almacenamiento local del navegador. Libere espacio o sincronice datos pendientes.',
      error,
    );
  }

  if (nombreError === 'AbortError') {
    return new ErrorPersistenciaLocal(
      'TRANSACCION_ABORTADA',
      'La transaccion local fue abortada antes de completarse.',
      error,
    );
  }

  if (
    nombreError === 'OpenFailedError' ||
    nombreError === 'DatabaseClosedError' ||
    nombreError === 'InvalidStateError'
  ) {
    return new ErrorPersistenciaLocal(
      'ERROR_APERTURA',
      'No fue posible abrir o acceder a la base de datos local IndexedDB.',
      error,
    );
  }

  return new ErrorPersistenciaLocal(
    'ERROR_DESCONOCIDO',
    `Error inesperado en persistencia local: ${mensajeError}`,
    error,
  );
}

/**
 * Solicita almacenamiento persistente al navegador cuando la Storage API esta disponible.
 */
export async function solicitarAlmacenamientoPersistente(): Promise<EstadoAlmacenamientoPersistente> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return {
      soportado: false,
      persistente: false,
      usoBytes: null,
      cuotaBytes: null,
    };
  }

  let persistente = false;
  let usoBytes: number | null = null;
  let cuotaBytes: number | null = null;

  try {
    if (typeof navigator.storage.persisted === 'function') {
      persistente = await navigator.storage.persisted();
    }
    if (!persistente && typeof navigator.storage.persist === 'function') {
      persistente = await navigator.storage.persist();
    }
    if (typeof navigator.storage.estimate === 'function') {
      const estimacion = await navigator.storage.estimate();
      usoBytes = typeof estimacion.usage === 'number' ? estimacion.usage : null;
      cuotaBytes = typeof estimacion.quota === 'number' ? estimacion.quota : null;
    }
  } catch {
    return {
      soportado: true,
      persistente: false,
      usoBytes,
      cuotaBytes,
    };
  }

  return {
    soportado: true,
    persistente,
    usoBytes,
    cuotaBytes,
  };
}
