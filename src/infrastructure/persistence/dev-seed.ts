import {
  type Caja,
  type Categoria,
  type Dispositivo,
  type Producto,
  centavosDesdeTexto,
  crearUuid,
} from '@domain/index';
import type { BaseDatosPosLocal } from '@infrastructure/persistence/dexie/db-local';
import {
  RepositorioCategoriasDexie,
  RepositorioProductosDexie,
} from '@infrastructure/repositories/dexie/dexie-catalog-repositories';
import {
  RepositorioCajaDexie,
  RepositorioDispositivoDexie,
} from '@infrastructure/repositories/dexie/dexie-operations-repositories';

export interface OpcionesCargaDatosDesarrollo {
  readonly entorno: 'development' | 'staging' | 'production' | 'test';
  readonly permitirConDatosReales?: boolean;
}

export interface ResultadoCargaDatosDesarrollo {
  readonly ejecutado: boolean;
  readonly motivo: string;
  readonly categoriasInsertadas: number;
  readonly productosInsertados: number;
}

export const IDS_DEMO_POS = {
  negocioId: crearUuid('90000000-0000-4000-8000-000000000000'),
  sucursalId: crearUuid('90000000-0000-4000-8000-000000000001'),
  dispositivoId: crearUuid('90000000-0000-4000-8000-000000000002'),
  usuarioId: crearUuid('90000000-0000-4000-8000-000000000003'),
  cajaId: crearUuid('90000000-0000-4000-8000-000000000004'),
} as const;

const CAT_BEBIDAS_ID = crearUuid('90000000-0000-4000-8000-000000000101');
const CAT_GRANEL_ID = crearUuid('90000000-0000-4000-8000-000000000102');
const CAT_PANADERIA_ID = crearUuid('90000000-0000-4000-8000-000000000103');

const FECHA_SEMILLA_ISO = '2026-12-08T00:00:00.000Z';

const CATEGORIAS_DESARROLLO: readonly Categoria[] = [
  {
    id: CAT_BEBIDAS_ID,
    sucursalId: IDS_DEMO_POS.sucursalId,
    nombre: 'Bebidas (Demo)',
    descripcion: 'Categoria de prueba para desarrollo local',
    activa: true,
    esDatoPrueba: true,
    creadaEnIso: FECHA_SEMILLA_ISO,
    actualizadaEnIso: FECHA_SEMILLA_ISO,
  },
  {
    id: CAT_GRANEL_ID,
    sucursalId: IDS_DEMO_POS.sucursalId,
    nombre: 'Abarrotes a Granel (Demo)',
    descripcion: 'Productos de prueba con cantidades decimales por peso',
    activa: true,
    esDatoPrueba: true,
    creadaEnIso: FECHA_SEMILLA_ISO,
    actualizadaEnIso: FECHA_SEMILLA_ISO,
  },
  {
    id: CAT_PANADERIA_ID,
    sucursalId: IDS_DEMO_POS.sucursalId,
    nombre: 'Panaderia y Snacks (Demo)',
    descripcion: 'Productos de prueba de alta rotacion en mostrador',
    activa: true,
    esDatoPrueba: true,
    creadaEnIso: FECHA_SEMILLA_ISO,
    actualizadaEnIso: FECHA_SEMILLA_ISO,
  },
];

const PRODUCTOS_DESARROLLO: readonly Producto[] = [
  {
    id: crearUuid('90000000-0000-4000-8000-000000000201'),
    sucursalId: IDS_DEMO_POS.sucursalId,
    sku: 'DEMO-AGU-600',
    codigoBarras: '7501000000011',
    nombre: 'Agua Natural 600ml (Demo)',
    descripcion: 'Producto de prueba por pieza',
    categoriaId: CAT_BEBIDAS_ID,
    unidadMedida: 'pieza',
    permiteDecimales: false,
    precioVentaCentavos: centavosDesdeTexto('14.00'),
    costoReferenciaCentavos: centavosDesdeTexto('7.50'),
    tasaImpuestoPuntosBase: 0,
    controlaInventario: true,
    estado: 'activo',
    esDatoPrueba: true,
    creadoEnIso: FECHA_SEMILLA_ISO,
    actualizadoEnIso: FECHA_SEMILLA_ISO,
  },
  {
    id: crearUuid('90000000-0000-4000-8000-000000000202'),
    sucursalId: IDS_DEMO_POS.sucursalId,
    sku: 'DEMO-REF-355',
    codigoBarras: '7501000000028',
    nombre: 'Refresco Cola 355ml (Demo)',
    descripcion: 'Producto de prueba con IVA 16%',
    categoriaId: CAT_BEBIDAS_ID,
    unidadMedida: 'pieza',
    permiteDecimales: false,
    precioVentaCentavos: centavosDesdeTexto('18.50'),
    costoReferenciaCentavos: centavosDesdeTexto('11.00'),
    tasaImpuestoPuntosBase: 1600,
    controlaInventario: true,
    estado: 'activo',
    esDatoPrueba: true,
    creadoEnIso: FECHA_SEMILLA_ISO,
    actualizadoEnIso: FECHA_SEMILLA_ISO,
  },
  {
    id: crearUuid('90000000-0000-4000-8000-000000000203'),
    sucursalId: IDS_DEMO_POS.sucursalId,
    sku: 'DEMO-AZU-KG',
    codigoBarras: '7501000000035',
    nombre: 'Azucar Estandar a Granel (Demo)',
    descripcion: 'Producto de prueba por kilogramo',
    categoriaId: CAT_GRANEL_ID,
    unidadMedida: 'kilogramo',
    permiteDecimales: true,
    precioVentaCentavos: centavosDesdeTexto('32.00'),
    costoReferenciaCentavos: centavosDesdeTexto('24.00'),
    tasaImpuestoPuntosBase: 0,
    controlaInventario: true,
    estado: 'activo',
    esDatoPrueba: true,
    creadoEnIso: FECHA_SEMILLA_ISO,
    actualizadoEnIso: FECHA_SEMILLA_ISO,
  },
  {
    id: crearUuid('90000000-0000-4000-8000-000000000204'),
    sucursalId: IDS_DEMO_POS.sucursalId,
    sku: 'DEMO-CAF-500',
    codigoBarras: '7501000000042',
    nombre: 'Cafe Molido 500g (Demo)',
    descripcion: 'Producto de prueba con IVA 16%',
    categoriaId: CAT_BEBIDAS_ID,
    unidadMedida: 'pieza',
    permiteDecimales: false,
    precioVentaCentavos: centavosDesdeTexto('125.00'),
    costoReferenciaCentavos: centavosDesdeTexto('82.00'),
    tasaImpuestoPuntosBase: 1600,
    controlaInventario: true,
    estado: 'activo',
    esDatoPrueba: true,
    creadoEnIso: FECHA_SEMILLA_ISO,
    actualizadoEnIso: FECHA_SEMILLA_ISO,
  },
  {
    id: crearUuid('90000000-0000-4000-8000-000000000205'),
    sucursalId: IDS_DEMO_POS.sucursalId,
    sku: 'DEMO-PAN-INT',
    codigoBarras: '7501000000059',
    nombre: 'Pan de Caja Integral (Demo)',
    descripcion: 'Producto de prueba por pieza',
    categoriaId: CAT_PANADERIA_ID,
    unidadMedida: 'pieza',
    permiteDecimales: false,
    precioVentaCentavos: centavosDesdeTexto('46.00'),
    costoReferenciaCentavos: centavosDesdeTexto('31.00'),
    tasaImpuestoPuntosBase: 0,
    controlaInventario: true,
    estado: 'activo',
    esDatoPrueba: true,
    creadoEnIso: FECHA_SEMILLA_ISO,
    actualizadoEnIso: FECHA_SEMILLA_ISO,
  },
  {
    id: crearUuid('90000000-0000-4000-8000-000000000206'),
    sucursalId: IDS_DEMO_POS.sucursalId,
    sku: 'DEMO-FRJ-KG',
    codigoBarras: '7501000000066',
    nombre: 'Frijol Negro a Granel (Demo)',
    descripcion: 'Producto de prueba por kilogramo',
    categoriaId: CAT_GRANEL_ID,
    unidadMedida: 'kilogramo',
    permiteDecimales: true,
    precioVentaCentavos: centavosDesdeTexto('44.00'),
    costoReferenciaCentavos: centavosDesdeTexto('30.00'),
    tasaImpuestoPuntosBase: 0,
    controlaInventario: true,
    estado: 'activo',
    esDatoPrueba: true,
    creadoEnIso: FECHA_SEMILLA_ISO,
    actualizadoEnIso: FECHA_SEMILLA_ISO,
  },
];

/**
 * Carga productos y categorias de prueba aislados mediante `esDatoPrueba: true`.
 * Bloqueado en produccion y protegido contra mezcla accidental con datos reales.
 */
export async function cargarDatosDesarrollo(
  db: BaseDatosPosLocal,
  opciones: OpcionesCargaDatosDesarrollo,
): Promise<ResultadoCargaDatosDesarrollo> {
  if (opciones.entorno === 'production') {
    return {
      ejecutado: false,
      motivo: 'Bloqueado en entorno de produccion.',
      categoriasInsertadas: 0,
      productosInsertados: 0,
    };
  }

  const existenProductosReales =
    (await db.productos.filter((item) => item.esDatoPrueba !== true).count()) > 0;

  if (existenProductosReales && !opciones.permitirConDatosReales) {
    return {
      ejecutado: false,
      motivo: 'Se detectaron datos comerciales reales; semilla de desarrollo omitida.',
      categoriasInsertadas: 0,
      productosInsertados: 0,
    };
  }

  const repoCategorias = new RepositorioCategoriasDexie(db);
  const repoProductos = new RepositorioProductosDexie(db);

  for (const categoria of CATEGORIAS_DESARROLLO) {
    await repoCategorias.guardar(categoria);
  }
  for (const producto of PRODUCTOS_DESARROLLO) {
    await repoProductos.guardar(producto);
  }

  return {
    ejecutado: true,
    motivo: 'Datos de desarrollo cargados correctamente.',
    categoriasInsertadas: CATEGORIAS_DESARROLLO.length,
    productosInsertados: PRODUCTOS_DESARROLLO.length,
  };
}

/**
 * Asegura un dispositivo y una caja abierta de desarrollo en IndexedDB
 * para operar la interfaz del POS sin backend real.
 */
export async function asegurarContextoCajaDesarrollo(
  db: BaseDatosPosLocal,
  entorno: OpcionesCargaDatosDesarrollo['entorno'],
): Promise<{ dispositivo: Dispositivo; caja: Caja } | null> {
  if (entorno === 'production') {
    return null;
  }

  const repoDispositivo = new RepositorioDispositivoDexie(db);
  const repoCaja = new RepositorioCajaDexie(db);

  let dispositivo = await repoDispositivo.obtenerActual();
  if (!dispositivo) {
    dispositivo = {
      id: IDS_DEMO_POS.dispositivoId,
      negocioId: IDS_DEMO_POS.negocioId,
      sucursalId: IDS_DEMO_POS.sucursalId,
      nombreCaja: 'Caja Principal (Demo)',
      codigoTerminal: 'CAJA-01',
      modalidad: 'local_autonomo',
      activo: true,
      registradoEnIso: FECHA_SEMILLA_ISO,
      ultimaSincronizacionIso: null,
    };
    await repoDispositivo.guardar(dispositivo);
  }

  let caja = await repoCaja.obtenerCajaAbierta(dispositivo.id);
  if (!caja) {
    caja = {
      id: IDS_DEMO_POS.cajaId,
      dispositivoId: dispositivo.id,
      usuarioAperturaId: IDS_DEMO_POS.usuarioId,
      usuarioCierreId: null,
      estado: 'abierta',
      fondoInicialCentavos: centavosDesdeTexto('1000.00'),
      montoCierreDeclaradoCentavos: null,
      abiertaEnIso: FECHA_SEMILLA_ISO,
      cerradaEnIso: null,
    };
    await repoCaja.guardarCaja(caja);
  }

  return { dispositivo, caja };
}

/**
 * Elimina unicamente registros marcados como `esDatoPrueba === true` sin afectar datos reales.
 */
export async function limpiarDatosDesarrollo(db: BaseDatosPosLocal): Promise<{
  categoriasEliminadas: number;
  productosEliminados: number;
}> {
  return await db.transaction('rw', [db.categorias, db.productos], async () => {
    const productosPrueba = await db.productos
      .filter((item) => item.esDatoPrueba === true)
      .primaryKeys();
    const categoriasPrueba = await db.categorias
      .filter((item) => item.esDatoPrueba === true)
      .primaryKeys();

    await db.productos.bulkDelete(productosPrueba);
    await db.categorias.bulkDelete(categoriasPrueba);

    return {
      categoriasEliminadas: categoriasPrueba.length,
      productosEliminados: productosPrueba.length,
    };
  });
}
