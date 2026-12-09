import Dexie from 'dexie';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Producto, centavosDesdeTexto, crearUuid } from '@domain/index';
import {
  cargarDatosDesarrollo,
  limpiarDatosDesarrollo,
} from '@infrastructure/persistence/dev-seed';
import { crearDbLocal } from '@infrastructure/persistence/dexie/db-local';
import {
  ErrorPersistenciaLocal,
  mapearErrorAlmacenamiento,
  solicitarAlmacenamientoPersistente,
} from '@infrastructure/persistence/storage-manager';
import { crearContenedorRepositoriosDexie } from '@infrastructure/repositories/dexie/create-dexie-container';

const basesCreadas: string[] = [];

function crearNombreBdUnico(prefijo: string): string {
  const nombre = `${prefijo}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  basesCreadas.push(nombre);
  return nombre;
}

afterEach(async () => {
  while (basesCreadas.length > 0) {
    const nombre = basesCreadas.pop();
    if (nombre) {
      await Dexie.delete(nombre);
    }
  }
});

describe('storage-manager y dev-seed (Etapa 4)', () => {
  it('mapea errores de cuota y bloquea guardar secretos en configuracion_local', async () => {
    const errorCuota = mapearErrorAlmacenamiento(
      Object.assign(new Error('Storage quota exceeded'), { name: 'QuotaExceededError' }),
    );
    expect(errorCuota).toBeInstanceOf(ErrorPersistenciaLocal);
    expect(errorCuota.codigo).toBe('CUOTA_EXCEDIDA');

    const db = crearDbLocal(crearNombreBdUnico('pos_secretos'));
    const contenedor = crearContenedorRepositoriosDexie(db);
    await contenedor.persistencia.inicializar();

    await expect(
      contenedor.configuracionLocal.guardar({
        clave: 'api_token_laravel',
        valorJson: '"secreto-en-texto-plano"',
        actualizadaEnIso: '2026-12-08T12:00:00.000Z',
      }),
    ).rejects.toMatchObject({ codigo: 'CLAVE_SENSIBLE_PROHIBIDA' });

    await contenedor.persistencia.cerrar();
  });

  it('solicita almacenamiento persistente cuando Storage API esta disponible', async () => {
    const persisted = vi.fn().mockResolvedValue(false);
    const persist = vi.fn().mockResolvedValue(true);
    const estimate = vi.fn().mockResolvedValue({ usage: 1024, quota: 1048576 });

    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: { persisted, persist, estimate },
    });

    const estado = await solicitarAlmacenamientoPersistente();
    expect(estado.soportado).toBe(true);
    expect(estado.persistente).toBe(true);
    expect(estado.usoBytes).toBe(1024);
    expect(estado.cuotaBytes).toBe(1048576);
  });

  it('aisla datos de desarrollo de los datos comerciales reales y los bloquea en produccion', async () => {
    const db = crearDbLocal(crearNombreBdUnico('pos_seed'));
    const contenedor = crearContenedorRepositoriosDexie(db);
    await contenedor.persistencia.inicializar();

    // 1. Bloqueado en produccion
    const enProd = await cargarDatosDesarrollo(db, { entorno: 'production' });
    expect(enProd.ejecutado).toBe(false);

    // 2. Carga valida en desarrollo
    const enDev = await cargarDatosDesarrollo(db, { entorno: 'development' });
    expect(enDev.ejecutado).toBe(true);
    expect(enDev.productosInsertados).toBeGreaterThan(0);

    // 3. Agregar un producto comercial real y limpiar datos de prueba sin borrar el real
    const productoReal: Producto = {
      id: crearUuid('88888888-8888-4888-8888-888888888881'),
      sku: 'REAL-001',
      codigoBarras: '7507777888899',
      nombre: 'Producto Real Comercial',
      descripcion: null,
      categoriaId: null,
      unidadMedida: 'pieza',
      permiteDecimales: false,
      precioVentaCentavos: centavosDesdeTexto('150.00'),
      costoReferenciaCentavos: centavosDesdeTexto('90.00'),
      tasaImpuestoPuntosBase: 1600,
      controlaInventario: true,
      estado: 'activo',
      creadoEnIso: '2026-12-08T12:10:00.000Z',
      actualizadoEnIso: '2026-12-08T12:10:00.000Z',
    };
    await contenedor.productos.guardar(productoReal);

    const limpieza = await limpiarDatosDesarrollo(db);
    expect(limpieza.productosEliminados).toBe(enDev.productosInsertados);

    const productoRealPersistente = await contenedor.productos.obtenerPorId(
      productoReal.id,
    );
    expect(productoRealPersistente?.nombre).toBe('Producto Real Comercial');

    // 4. Al existir datos reales, una nueva carga se omite automaticamente
    const segundaCarga = await cargarDatosDesarrollo(db, { entorno: 'development' });
    expect(segundaCarga.ejecutado).toBe(false);

    await contenedor.persistencia.cerrar();
  });
});
