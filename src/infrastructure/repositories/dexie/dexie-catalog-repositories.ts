import type { Categoria, Producto, Uuid } from '@domain/index';
import type {
  RepositorioCategorias,
  RepositorioProductos,
} from '@application/ports/repositories';
import type {
  BaseDatosPosLocal,
  RegistroProductoLocal,
} from '@infrastructure/persistence/dexie/db-local';
import { mapearErrorAlmacenamiento } from '@infrastructure/persistence/storage-manager';
import { normalizarTextoBusqueda } from '@shared/utils/format';

function aRegistroProducto(producto: Producto): RegistroProductoLocal {
  return {
    ...producto,
    esDatoPrueba: producto.esDatoPrueba ?? false,
    nombreNormalizado: normalizarTextoBusqueda(producto.nombre),
  };
}

function desdeRegistroProducto(registro: RegistroProductoLocal): Producto {
  const { nombreNormalizado, ...producto } = registro;
  void nombreNormalizado;
  return producto;
}

export class RepositorioCategoriasDexie implements RepositorioCategorias {
  private readonly db: BaseDatosPosLocal;

  constructor(db: BaseDatosPosLocal) {
    this.db = db;
  }

  async obtenerPorId(id: Uuid): Promise<Categoria | null> {
    try {
      return (await this.db.categorias.get(id)) ?? null;
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async listarTodas(sucursalId?: Uuid): Promise<readonly Categoria[]> {
    try {
      if (sucursalId) {
        return await this.db.categorias.where('sucursalId').equals(sucursalId).toArray();
      }
      return await this.db.categorias.orderBy('nombre').toArray();
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async guardar(categoria: Categoria): Promise<void> {
    try {
      await this.db.categorias.put({
        ...categoria,
        esDatoPrueba: categoria.esDatoPrueba ?? false,
      });
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async eliminar(id: Uuid): Promise<void> {
    try {
      await this.db.categorias.delete(id);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }
}

export class RepositorioProductosDexie implements RepositorioProductos {
  private readonly db: BaseDatosPosLocal;

  constructor(db: BaseDatosPosLocal) {
    this.db = db;
  }

  async obtenerPorId(id: Uuid): Promise<Producto | null> {
    try {
      const registro = await this.db.productos.get(id);
      return registro ? desdeRegistroProducto(registro) : null;
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async obtenerPorCodigoBarras(codigoBarras: string): Promise<Producto | null> {
    try {
      const limpio = codigoBarras.trim();
      if (!limpio) {
        return null;
      }
      const registro = await this.db.productos
        .where('codigoBarras')
        .equals(limpio)
        .first();
      return registro ? desdeRegistroProducto(registro) : null;
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async listarPorCategoria(categoriaId: Uuid): Promise<readonly Producto[]> {
    try {
      const registros = await this.db.productos
        .where('categoriaId')
        .equals(categoriaId)
        .toArray();
      return registros.map(desdeRegistroProducto);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async buscarPorTexto(consulta: string, limite = 25): Promise<readonly Producto[]> {
    try {
      const termino = normalizarTextoBusqueda(consulta);
      if (!termino) {
        const registros = await this.db.productos
          .orderBy('nombreNormalizado')
          .limit(limite)
          .toArray();
        return registros.map(desdeRegistroProducto);
      }

      const porPrefijo = await this.db.productos
        .where('nombreNormalizado')
        .startsWith(termino)
        .limit(limite)
        .toArray();

      if (porPrefijo.length >= limite) {
        return porPrefijo.map(desdeRegistroProducto);
      }

      const idsEncontrados = new Set(porPrefijo.map((item) => item.id));
      const adicionales = await this.db.productos
        .filter((item) => {
          if (idsEncontrados.has(item.id)) {
            return false;
          }
          return (
            item.nombreNormalizado.includes(termino) ||
            item.sku.toLowerCase().includes(termino) ||
            (item.codigoBarras !== null && item.codigoBarras.includes(consulta.trim()))
          );
        })
        .limit(limite - porPrefijo.length)
        .toArray();

      return [...porPrefijo, ...adicionales].map(desdeRegistroProducto);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async guardar(producto: Producto): Promise<void> {
    try {
      await this.db.productos.put(aRegistroProducto(producto));
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async actualizarParcial(
    id: Uuid,
    cambios: Partial<Omit<Producto, 'id'>>,
  ): Promise<void> {
    try {
      const parche: Partial<RegistroProductoLocal> = {
        ...cambios,
        ...(cambios.nombre !== undefined
          ? { nombreNormalizado: normalizarTextoBusqueda(cambios.nombre) }
          : {}),
      };
      await this.db.productos.update(id, parche);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }

  async eliminar(id: Uuid): Promise<void> {
    try {
      await this.db.productos.delete(id);
    } catch (error) {
      throw mapearErrorAlmacenamiento(error);
    }
  }
}
