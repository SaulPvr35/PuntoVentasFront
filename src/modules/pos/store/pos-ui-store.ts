import { create } from 'zustand';
import {
  type CantidadDecimal,
  type CarritoVenta,
  type DescuentoAplicable,
  type Producto,
  type TicketSuspendido,
  type Uuid,
} from '@domain/index';
import {
  agregarProductoCarrito,
  aplicarDescuento,
  crearCarritoVacio,
  eliminarProductoCarrito,
  modificarCantidad,
} from '@application/index';

export interface AvisoOperativoUi {
  readonly tipo: 'exito' | 'error' | 'info';
  readonly mensaje: string;
}

export type ModalPosActivo =
  'ninguno' | 'cobro' | 'tickets' | 'limpiar' | 'operaciones_recientes';

export type EstadoVisualConexion = 'online' | 'offline';

export type EstadoVisualSincronizacion =
  'al_dia' | 'pendiente' | 'sincronizando' | 'error';

/**
 * Estado exclusivo de interfaz (UI) del POS en Zustand.
 * Nunca sustituye la persistencia local en IndexedDB + Dexie.
 */
interface EstadoUiPos {
  readonly carrito: CarritoVenta;
  readonly productoSeleccionadoId: Uuid | null;
  readonly ticketSeleccionadoId: Uuid | null;
  readonly consultaBusqueda: string;
  readonly categoriaSeleccionadaId: Uuid | null;
  readonly sidebarColapsada: boolean;
  readonly modalActual: ModalPosActivo;
  readonly estadoConexion: EstadoVisualConexion;
  readonly estadoSync: EstadoVisualSincronizacion;
  readonly pendientesOutbox: number;
  readonly errorSync: string | null;
  readonly terminalCodigo: string;
  readonly sucursalNombre: string;
  readonly aviso: AvisoOperativoUi | null;

  alternarSidebar: () => void;
  establecerConsultaBusqueda: (consulta: string) => void;
  seleccionarCategoria: (categoriaId: Uuid | null) => void;
  seleccionarProducto: (productoId: Uuid | null) => void;
  seleccionarTicket: (ticketId: Uuid | null) => void;
  agregarProducto: (producto: Producto, cantidad: CantidadDecimal) => void;
  cambiarCantidad: (
    productoId: Uuid,
    varianteId: Uuid | null,
    nuevaCantidad: CantidadDecimal,
  ) => void;
  quitarProducto: (productoId: Uuid, varianteId: Uuid | null) => void;
  aplicarDescuentoLinea: (
    productoId: Uuid,
    varianteId: Uuid | null,
    descuento: DescuentoAplicable | null,
  ) => void;
  aplicarDescuentoGlobal: (descuento: DescuentoAplicable | null) => void;
  restaurarCarritoBorrador: (carrito: CarritoVenta) => void;
  restaurarDesdeTicket: (ticket: TicketSuspendido) => void;
  vaciarCarrito: () => void;
  establecerModalActual: (modal: ModalPosActivo) => void;
  establecerEstadoConexion: (estado: EstadoVisualConexion) => void;
  establecerProgresoSync: (
    estadoSync: EstadoVisualSincronizacion,
    pendientesOutbox: number,
    errorSync?: string | null,
  ) => void;
  establecerContextoTerminal: (terminalCodigo: string, sucursalNombre: string) => void;
  mostrarAviso: (aviso: AvisoOperativoUi | null) => void;
}

export const usePosUiStore = create<EstadoUiPos>((set) => ({
  carrito: crearCarritoVacio(),
  productoSeleccionadoId: null,
  ticketSeleccionadoId: null,
  consultaBusqueda: '',
  categoriaSeleccionadaId: null,
  sidebarColapsada: false,
  modalActual: 'ninguno',
  estadoConexion:
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'online',
  estadoSync: 'al_dia',
  pendientesOutbox: 0,
  errorSync: null,
  terminalCodigo: 'CAJA-01',
  sucursalNombre: 'Sucursal Centro (Demo)',
  aviso: null,

  alternarSidebar: () =>
    set((estado) => ({ sidebarColapsada: !estado.sidebarColapsada })),

  establecerConsultaBusqueda: (consulta) => set({ consultaBusqueda: consulta }),

  seleccionarCategoria: (categoriaId) => set({ categoriaSeleccionadaId: categoriaId }),

  seleccionarProducto: (productoId) => set({ productoSeleccionadoId: productoId }),

  seleccionarTicket: (ticketId) => set({ ticketSeleccionadoId: ticketId }),

  agregarProducto: (producto, cantidad) =>
    set((estado) => ({
      carrito: agregarProductoCarrito(estado.carrito, { producto, cantidad }),
      productoSeleccionadoId: producto.id,
      aviso: null,
    })),

  cambiarCantidad: (productoId, varianteId, nuevaCantidad) =>
    set((estado) => ({
      carrito: modificarCantidad(estado.carrito, {
        productoId,
        varianteId,
        nuevaCantidad,
      }),
      aviso: null,
    })),

  quitarProducto: (productoId, varianteId) =>
    set((estado) => ({
      carrito: eliminarProductoCarrito(estado.carrito, productoId, varianteId),
      aviso: null,
    })),

  aplicarDescuentoLinea: (productoId, varianteId, descuento) =>
    set((estado) => ({
      carrito: aplicarDescuento(estado.carrito, {
        alcance: 'linea',
        productoId,
        varianteId,
        descuento,
      }),
      aviso: null,
    })),

  aplicarDescuentoGlobal: (descuento) =>
    set((estado) => ({
      carrito: aplicarDescuento(estado.carrito, {
        alcance: 'venta',
        descuento,
      }),
      aviso: null,
    })),

  restaurarCarritoBorrador: (carrito) =>
    set({
      carrito,
      aviso: {
        tipo: 'info',
        mensaje: 'Se recupero el carrito en curso desde almacenamiento local.',
      },
    }),

  restaurarDesdeTicket: (ticket) =>
    set({
      carrito: {
        lineas: ticket.lineas.map((linea) => ({
          productoId: linea.productoId,
          varianteId: null,
          skuSnapshot: linea.skuSnapshot,
          nombreSnapshot: linea.nombreSnapshot,
          unidadMedida: 'pieza',
          permiteDecimales: linea.cantidad % 1000 !== 0,
          controlaInventario: true,
          cantidad: linea.cantidad,
          precioUnitarioCentavos: linea.precioUnitarioCentavos,
          descuento:
            linea.descuentoCentavos > 0
              ? { tipo: 'monto_fijo', montoCentavos: linea.descuentoCentavos }
              : null,
          tasaImpuestoPuntosBase: linea.tasaImpuestoPuntosBase,
        })),
        descuentoGlobal: null,
      },
      ticketSeleccionadoId: ticket.id,
      modalActual: 'ninguno',
      aviso: {
        tipo: 'info',
        mensaje: `Ticket "${ticket.etiqueta}" recuperado en caja.`,
      },
    }),

  vaciarCarrito: () =>
    set({
      carrito: crearCarritoVacio(),
      modalActual: 'ninguno',
      ticketSeleccionadoId: null,
    }),

  establecerModalActual: (modalActual) => set({ modalActual }),

  establecerEstadoConexion: (estadoConexion) => set({ estadoConexion }),

  establecerProgresoSync: (estadoSync, pendientesOutbox, errorSync = null) =>
    set({ estadoSync, pendientesOutbox, errorSync }),

  establecerContextoTerminal: (terminalCodigo, sucursalNombre) =>
    set({ terminalCodigo, sucursalNombre }),

  mostrarAviso: (aviso) => set({ aviso }),
}));
