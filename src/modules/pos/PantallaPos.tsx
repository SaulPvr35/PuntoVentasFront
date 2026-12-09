import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type Caja,
  type Categoria,
  type Dispositivo,
  type EntradaPagoCalculo,
  type Producto,
  type TicketSuspendido,
  type Venta,
  crearCantidadEntera,
  formatearCentavos,
} from '@domain/index';
import {
  type CoordinadorSincronizacion,
  calcularTotalVenta,
  crearCasoUsoPullSincronizacion,
  crearCasoUsoPushSincronizacion,
  crearCasoUsoRecuperarTicket,
  crearCasoUsoRegistrarVenta,
  crearCasoUsoSuspenderTicket,
  crearCoordinadorSincronizacion,
} from '@application/index';
import {
  AdaptadorApiLaravelHttp,
  AdaptadorApiSinBackend,
  ClienteHttpFetch,
  IDS_DEMO_POS,
  asegurarContextoCajaDesarrollo,
  cargarDatosDesarrollo,
  crearContenedorRepositoriosDexie,
  dbLocal,
  generadorUuidNativo,
  relojSistemaNativo,
} from '@infrastructure/index';
import { ModalCobroPos } from '@modules/pos/components/ModalCobroPos';
import { ModalOperacionesRecientesPos } from '@modules/pos/components/ModalOperacionesRecientesPos';
import { ModalTicketsSuspendidosPos } from '@modules/pos/components/ModalTicketsSuspendidosPos';
import { PanelCarritoPos } from '@modules/pos/components/PanelCarritoPos';
import { PanelProductosPos } from '@modules/pos/components/PanelProductosPos';
import {
  guardarBorradorCarritoLocal,
  limpiarBorradorCarritoLocal,
  recuperarBorradorCarritoLocal,
} from '@modules/pos/services/borrador-carrito';
import { usePosUiStore } from '@modules/pos/store/pos-ui-store';
import { ModalConfirmacion } from '@shared/components/ModalConfirmacion';
import { configuracionEntorno } from '@shared/config/env';
import { normalizarTextoBusqueda } from '@shared/utils/format';

export function PantallaPos() {
  const inputBuscadorRef = useRef<HTMLInputElement | null>(null);
  const borradorHidratadoRef = useRef(false);
  const coordinadorSyncRef = useRef<CoordinadorSincronizacion | null>(null);
  const contenedor = useMemo(() => crearContenedorRepositoriosDexie(dbLocal), []);

  const [cargando, setCargando] = useState(true);
  const [bdLista, setBdLista] = useState(false);
  const [procesandoCobro, setProcesandoCobro] = useState(false);
  const [categorias, setCategorias] = useState<readonly Categoria[]>([]);
  const [productosDestacados, setProductosDestacados] = useState<readonly Producto[]>([]);
  const [productosFiltrados, setProductosFiltrados] = useState<readonly Producto[]>([]);
  const [ticketsActivos, setTicketsActivos] = useState<readonly TicketSuspendido[]>([]);
  const [ventasRecientes, setVentasRecientes] = useState<readonly Venta[]>([]);
  const [contextoCaja, setContextoCaja] = useState<{
    dispositivo: Dispositivo;
    caja: Caja;
  } | null>(null);

  const carrito = usePosUiStore((s) => s.carrito);
  const productoSeleccionadoId = usePosUiStore((s) => s.productoSeleccionadoId);
  const ticketSeleccionadoId = usePosUiStore((s) => s.ticketSeleccionadoId);
  const consulta = usePosUiStore((s) => s.consultaBusqueda);
  const categoriaSeleccionadaId = usePosUiStore((s) => s.categoriaSeleccionadaId);
  const modalActual = usePosUiStore((s) => s.modalActual);
  const aviso = usePosUiStore((s) => s.aviso);

  const establecerConsulta = usePosUiStore((s) => s.establecerConsultaBusqueda);
  const seleccionarCategoria = usePosUiStore((s) => s.seleccionarCategoria);
  const seleccionarProducto = usePosUiStore((s) => s.seleccionarProducto);
  const seleccionarTicket = usePosUiStore((s) => s.seleccionarTicket);
  const agregarProducto = usePosUiStore((s) => s.agregarProducto);
  const cambiarCantidad = usePosUiStore((s) => s.cambiarCantidad);
  const quitarProducto = usePosUiStore((s) => s.quitarProducto);
  const aplicarDescuentoGlobal = usePosUiStore((s) => s.aplicarDescuentoGlobal);
  const restaurarCarritoBorrador = usePosUiStore((s) => s.restaurarCarritoBorrador);
  const restaurarDesdeTicket = usePosUiStore((s) => s.restaurarDesdeTicket);
  const vaciarCarrito = usePosUiStore((s) => s.vaciarCarrito);
  const establecerModalActual = usePosUiStore((s) => s.establecerModalActual);
  const establecerProgresoSync = usePosUiStore((s) => s.establecerProgresoSync);
  const establecerContextoTerminal = usePosUiStore((s) => s.establecerContextoTerminal);
  const mostrarAviso = usePosUiStore((s) => s.mostrarAviso);

  const enfocarBuscador = useCallback(() => {
    inputBuscadorRef.current?.focus();
    inputBuscadorRef.current?.select();
  }, []);

  const recargarIndicadoresLocales = useCallback(
    async (cajaId?: Caja['id']) => {
      const pendientes = await contenedor.colaSincronizacion.listarPendientes(200);
      const hayFallidas = pendientes.some((op) => op.estado === 'failed');
      establecerProgresoSync(
        hayFallidas ? 'error' : pendientes.length > 0 ? 'pendiente' : 'al_dia',
        pendientes.length,
        hayFallidas ? 'Hay operaciones pendientes con error' : null,
      );

      if (cajaId) {
        const [tickets, ventas] = await Promise.all([
          contenedor.ticketsSuspendidos.listarActivosPorCaja(cajaId),
          contenedor.ventas.listarPorCaja(cajaId),
        ]);
        setTicketsActivos(tickets);
        setVentasRecientes(
          [...ventas].sort((a, b) => b.creadaEnIso.localeCompare(a.creadaEnIso)),
        );
      }
    },
    [contenedor, establecerProgresoSync],
  );

  // 1. Inicializacion de Dexie, datos demo, caja y recuperacion del carrito tras cierre inesperado
  useEffect(() => {
    let activo = true;

    async function inicializarPos() {
      try {
        await contenedor.persistencia.inicializar();

        const entornoSeed =
          configuracionEntorno.entorno === 'production' ? 'production' : 'development';
        await cargarDatosDesarrollo(dbLocal, { entorno: entornoSeed });
        const contexto = await asegurarContextoCajaDesarrollo(dbLocal, entornoSeed);

        const [listaCategorias, catalogoInicial, borradorRecuperado] = await Promise.all([
          contenedor.categorias.listarTodas(),
          contenedor.productos.buscarPorTexto('', 100),
          recuperarBorradorCarritoLocal(contenedor.configuracionLocal),
        ]);

        if (!activo) {
          return;
        }

        setCategorias(listaCategorias);
        setProductosDestacados(catalogoInicial.slice(0, 4));
        setProductosFiltrados(catalogoInicial);

        if (borradorRecuperado && usePosUiStore.getState().carrito.lineas.length === 0) {
          restaurarCarritoBorrador(borradorRecuperado);
        }
        borradorHidratadoRef.current = true;

        if (contexto) {
          setContextoCaja(contexto);
          establecerContextoTerminal(
            contexto.dispositivo.codigoTerminal,
            'Sucursal Centro (Demo)',
          );
          await recargarIndicadoresLocales(contexto.caja.id);
        } else {
          await recargarIndicadoresLocales();
        }
        setBdLista(true);
      } catch (error) {
        if (!activo) {
          return;
        }
        const mensaje =
          error instanceof Error
            ? error.message
            : 'No fue posible inicializar la base de datos local.';
        establecerProgresoSync('error', 0, mensaje);
        mostrarAviso({ tipo: 'error', mensaje });
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    }

    void inicializarPos();
    return () => {
      activo = false;
    };
  }, [
    contenedor,
    establecerContextoTerminal,
    establecerProgresoSync,
    mostrarAviso,
    recargarIndicadoresLocales,
    restaurarCarritoBorrador,
  ]);

  // 2. Consulta directa a repositorios Dexie cuando cambia busqueda o categoria
  useEffect(() => {
    if (!bdLista) {
      return;
    }
    let activo = true;

    async function consultarCatalogoDexie() {
      try {
        const texto = consulta.trim();
        let resultados: readonly Producto[];

        if (categoriaSeleccionadaId !== null) {
          const porCategoria = await contenedor.productos.listarPorCategoria(
            categoriaSeleccionadaId,
          );
          if (!texto) {
            resultados = porCategoria;
          } else {
            const termino = normalizarTextoBusqueda(texto);
            resultados = porCategoria.filter(
              (producto) =>
                normalizarTextoBusqueda(producto.nombre).includes(termino) ||
                producto.sku.toLowerCase().includes(termino) ||
                (producto.codigoBarras !== null && producto.codigoBarras.includes(texto)),
            );
          }
        } else {
          resultados = await contenedor.productos.buscarPorTexto(texto, 100);
        }

        if (activo) {
          setProductosFiltrados(resultados);
        }
      } catch (error) {
        if (activo) {
          mostrarAviso({
            tipo: 'error',
            mensaje:
              error instanceof Error
                ? error.message
                : 'Error al consultar el catalogo local.',
          });
        }
      }
    }

    void consultarCatalogoDexie();
    return () => {
      activo = false;
    };
  }, [bdLista, categoriaSeleccionadaId, consulta, contenedor.productos, mostrarAviso]);

  // 3. Guardar borrador del carrito activo en Dexie para sobrevivir a cierres inesperados
  useEffect(() => {
    if (!bdLista || !borradorHidratadoRef.current) {
      return;
    }
    void guardarBorradorCarritoLocal(
      contenedor.configuracionLocal,
      carrito,
      relojSistemaNativo.ahoraIso(),
    );
  }, [bdLista, carrito, contenedor.configuracionLocal]);

  // 4. Coordinador de sincronizacion en segundo plano (no bloquea ventas locales)
  useEffect(() => {
    if (!bdLista || !contextoCaja) {
      return;
    }

    const contextoMulti = {
      negocioId: contextoCaja.dispositivo.negocioId ?? IDS_DEMO_POS.negocioId,
      sucursalId: contextoCaja.dispositivo.sucursalId ?? IDS_DEMO_POS.sucursalId,
      dispositivoId: contextoCaja.dispositivo.id,
    };

    const adaptadorApi =
      configuracionEntorno.sincronizacionHabilitada &&
      configuracionEntorno.urlBaseApi.trim().length > 0
        ? new AdaptadorApiLaravelHttp(
            new ClienteHttpFetch({ urlBase: configuracionEntorno.urlBaseApi }),
            true,
          )
        : new AdaptadorApiSinBackend();

    const casoUsoPush = crearCasoUsoPushSincronizacion({
      contexto: contextoMulti,
      colaSincronizacion: contenedor.colaSincronizacion,
      adaptadorApi,
      generadorUuid: generadorUuidNativo,
      reloj: relojSistemaNativo,
    });

    const casoUsoPull = crearCasoUsoPullSincronizacion({
      contexto: contextoMulti,
      adaptadorApi,
      categorias: contenedor.categorias,
      productos: contenedor.productos,
      inventario: contenedor.inventario,
      configuracionLocal: contenedor.configuracionLocal,
      cursoresSync: contenedor.cursoresSync,
      colaSincronizacion: contenedor.colaSincronizacion,
      generadorUuid: generadorUuidNativo,
      reloj: relojSistemaNativo,
    });

    const coordinador = crearCoordinadorSincronizacion({
      casoUsoPush,
      casoUsoPull,
      colaSincronizacion: contenedor.colaSincronizacion,
      alCambiarEstado: (snapshot) => {
        establecerProgresoSync(snapshot.estado, snapshot.pendientes, snapshot.error);
      },
    });

    coordinadorSyncRef.current = coordinador;
    coordinador.iniciar();

    return () => {
      coordinador.detener();
      coordinadorSyncRef.current = null;
    };
  }, [bdLista, contenedor, contextoCaja, establecerProgresoSync]);

  const totales = useMemo(() => {
    if (carrito.lineas.length === 0) {
      return null;
    }
    return calcularTotalVenta({
      lineas: carrito.lineas.map((linea) => ({
        cantidad: linea.cantidad,
        precioUnitarioCentavos: linea.precioUnitarioCentavos,
        descuento: linea.descuento,
        tasaImpuestoPuntosBase: linea.tasaImpuestoPuntosBase,
      })),
      descuentoGlobal: carrito.descuentoGlobal,
    });
  }, [carrito]);

  const manejarAgregarProducto = useCallback(
    (producto: Producto) => {
      try {
        agregarProducto(producto, crearCantidadEntera(1));
      } catch (error) {
        mostrarAviso({
          tipo: 'error',
          mensaje:
            error instanceof Error
              ? error.message
              : 'No fue posible agregar el producto.',
        });
      }
    },
    [agregarProducto, mostrarAviso],
  );

  const manejarEnviarBusqueda = async (evento: FormEvent) => {
    evento.preventDefault();
    const limpio = consulta.trim();
    if (!limpio) {
      return;
    }

    // 1. Prioridad: coincidencia exacta por codigo de barras en IndexedDB
    const porCodigo = await contenedor.productos.obtenerPorCodigoBarras(limpio);
    if (porCodigo) {
      manejarAgregarProducto(porCodigo);
      establecerConsulta('');
      enfocarBuscador();
      return;
    }

    // 2. Si hay un unico resultado en la consulta Dexie, agregar directamente
    if (productosFiltrados.length === 1 && productosFiltrados[0]) {
      manejarAgregarProducto(productosFiltrados[0]);
      establecerConsulta('');
      enfocarBuscador();
      return;
    }

    if (productosFiltrados.length === 0) {
      mostrarAviso({
        tipo: 'error',
        mensaje: `No existe ningun producto con el codigo o termino "${limpio}".`,
      });
    }
  };

  const manejarSuspenderTicket = useCallback(async () => {
    if (carrito.lineas.length === 0 || !contextoCaja) {
      return;
    }
    try {
      const casoUso = crearCasoUsoSuspenderTicket({
        repositorioTickets: contenedor.ticketsSuspendidos,
        generadorUuid: generadorUuidNativo,
        reloj: relojSistemaNativo,
      });

      const ticket = await casoUso.ejecutar({
        etiqueta: `Ticket ${String(ticketsActivos.length + 1)}`,
        cajaId: contextoCaja.caja.id,
        dispositivoId: contextoCaja.dispositivo.id,
        usuarioId: IDS_DEMO_POS.usuarioId,
        lineas: carrito.lineas.map((linea, idx) => ({
          productoId: linea.productoId,
          skuSnapshot: linea.skuSnapshot,
          nombreSnapshot: linea.nombreSnapshot,
          cantidad: linea.cantidad,
          precioUnitarioCentavos: linea.precioUnitarioCentavos,
          descuentoCentavos: totales?.lineas[idx]?.descuentoCentavos ?? (0 as never),
          tasaImpuestoPuntosBase: linea.tasaImpuestoPuntosBase,
        })),
      });

      vaciarCarrito();
      await limpiarBorradorCarritoLocal(contenedor.configuracionLocal);
      await recargarIndicadoresLocales(contextoCaja.caja.id);
      mostrarAviso({
        tipo: 'info',
        mensaje: `"${ticket.etiqueta}" suspendido localmente en IndexedDB.`,
      });
      enfocarBuscador();
    } catch (error) {
      mostrarAviso({
        tipo: 'error',
        mensaje:
          error instanceof Error ? error.message : 'No fue posible suspender el ticket.',
      });
    }
  }, [
    carrito.lineas,
    contextoCaja,
    contenedor.configuracionLocal,
    contenedor.ticketsSuspendidos,
    enfocarBuscador,
    mostrarAviso,
    recargarIndicadoresLocales,
    ticketsActivos.length,
    totales?.lineas,
    vaciarCarrito,
  ]);

  const manejarRecuperarTicket = async (ticket: TicketSuspendido) => {
    if (!contextoCaja) {
      return;
    }
    try {
      const casoUso = crearCasoUsoRecuperarTicket({
        repositorioTickets: contenedor.ticketsSuspendidos,
        reloj: relojSistemaNativo,
      });
      const recuperado = await casoUso.ejecutar(ticket.id);
      restaurarDesdeTicket(recuperado);
      await recargarIndicadoresLocales(contextoCaja.caja.id);
      enfocarBuscador();
    } catch (error) {
      mostrarAviso({
        tipo: 'error',
        mensaje:
          error instanceof Error ? error.message : 'No fue posible recuperar el ticket.',
      });
    }
  };

  const manejarEliminarTicket = async (ticket: TicketSuspendido) => {
    if (!contextoCaja) {
      return;
    }
    if (contenedor.ticketsSuspendidos.eliminar) {
      await contenedor.ticketsSuspendidos.eliminar(ticket.id);
    } else {
      await contenedor.ticketsSuspendidos.marcarDescartado(
        ticket.id,
        relojSistemaNativo.ahoraIso(),
      );
    }
    await recargarIndicadoresLocales(contextoCaja.caja.id);
  };

  const manejarConfirmarCobro = async (pagos: readonly EntradaPagoCalculo[]) => {
    if (!contextoCaja || carrito.lineas.length === 0) {
      return;
    }
    setProcesandoCobro(true);
    try {
      const casoUsoVenta = crearCasoUsoRegistrarVenta({
        repositorioCaja: contenedor.caja,
        unidadTrabajo: contenedor.unidadTrabajo,
        generadorUuid: generadorUuidNativo,
        reloj: relojSistemaNativo,
      });

      const folioLocal = `V-${String(Date.now()).slice(-6)}`;
      const resultado = await casoUsoVenta.ejecutar({
        folioLocal,
        cajaId: contextoCaja.caja.id,
        dispositivoId: contextoCaja.dispositivo.id,
        usuarioId: IDS_DEMO_POS.usuarioId,
        sucursalId: contextoCaja.dispositivo.sucursalId,
        lineas: carrito.lineas.map((linea) => ({
          productoId: linea.productoId,
          varianteId: linea.varianteId,
          skuSnapshot: linea.skuSnapshot,
          nombreSnapshot: linea.nombreSnapshot,
          cantidad: linea.cantidad,
          permiteDecimales: linea.permiteDecimales,
          precioUnitarioCentavos: linea.precioUnitarioCentavos,
          descuento: linea.descuento,
          tasaImpuestoPuntosBase: linea.tasaImpuestoPuntosBase,
          controlaInventario: linea.controlaInventario,
        })),
        descuentoGlobal: carrito.descuentoGlobal,
        pagos,
      });

      vaciarCarrito();
      await limpiarBorradorCarritoLocal(contenedor.configuracionLocal);
      establecerModalActual('ninguno');
      await recargarIndicadoresLocales(contextoCaja.caja.id);
      coordinadorSyncRef.current?.notificarNuevaOperacionPendiente();

      const textoCambio =
        resultado.venta.cambioCentavos > 0
          ? ` · Cambio: ${formatearCentavos(resultado.venta.cambioCentavos)}`
          : '';
      mostrarAviso({
        tipo: 'exito',
        mensaje: `Venta ${resultado.venta.folioLocal} registrada (${formatearCentavos(resultado.venta.totalCentavos)})${textoCambio}`,
      });
      enfocarBuscador();
    } finally {
      setProcesandoCobro(false);
    }
  };

  // Atajos de teclado de operacion rapida en caja
  useEffect(() => {
    const manejarAtajos = (evento: KeyboardEvent) => {
      if (evento.key === 'F2') {
        evento.preventDefault();
        enfocarBuscador();
      } else if (evento.key === 'F6' && carrito.lineas.length > 0) {
        evento.preventDefault();
        void manejarSuspenderTicket();
      } else if (evento.key === 'F7') {
        evento.preventDefault();
        establecerModalActual('tickets');
      } else if (evento.key === 'F8' && carrito.lineas.length > 0) {
        evento.preventDefault();
        establecerModalActual('limpiar');
      } else if (evento.key === 'F9' && carrito.lineas.length > 0) {
        evento.preventDefault();
        establecerModalActual('cobro');
      }
    };

    window.addEventListener('keydown', manejarAtajos);
    return () => window.removeEventListener('keydown', manejarAtajos);
  }, [
    carrito.lineas.length,
    enfocarBuscador,
    establecerModalActual,
    manejarSuspenderTicket,
  ]);

  return (
    <div className="flex flex-col gap-3">
      {aviso ? (
        <div
          role={aviso.tipo === 'error' ? 'alert' : 'status'}
          aria-live={aviso.tipo === 'error' ? 'assertive' : 'polite'}
          className={`flex items-center justify-between rounded-md border px-3 py-2 text-sm font-medium ${
            aviso.tipo === 'error'
              ? 'border-red-300 bg-pos-danger-bg text-pos-danger'
              : aviso.tipo === 'exito'
                ? 'border-green-300 bg-pos-success-bg text-pos-success'
                : 'border-blue-300 bg-pos-info-bg text-pos-info'
          }`}
        >
          <span>{aviso.mensaje}</span>
          <button
            type="button"
            onClick={() => mostrarAviso(null)}
            className="ml-3 text-xs underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta"
          >
            Ocultar
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)]">
        <PanelProductosPos
          inputBuscadorRef={inputBuscadorRef}
          consulta={consulta}
          alCambiarConsulta={establecerConsulta}
          alEnviarBusqueda={(e) => void manejarEnviarBusqueda(e)}
          categorias={categorias}
          categoriaSeleccionadaId={categoriaSeleccionadaId}
          alSeleccionarCategoria={seleccionarCategoria}
          productosDestacados={productosDestacados}
          productosFiltrados={productosFiltrados}
          productoSeleccionadoId={productoSeleccionadoId}
          cargando={cargando}
          alSeleccionarProducto={seleccionarProducto}
          alAgregarProducto={manejarAgregarProducto}
        />

        <PanelCarritoPos
          carrito={carrito}
          totales={totales}
          cantidadTicketsActivos={ticketsActivos.length}
          cantidadVentasRecientes={ventasRecientes.length}
          alCambiarCantidad={cambiarCantidad}
          alQuitarLinea={quitarProducto}
          alAplicarDescuentoGlobal={aplicarDescuentoGlobal}
          alAbrirCobro={() => establecerModalActual('cobro')}
          alSuspenderTicket={() => void manejarSuspenderTicket()}
          alAbrirTickets={() => establecerModalActual('tickets')}
          alAbrirRecientes={() => establecerModalActual('operaciones_recientes')}
          alSolicitarLimpiar={() => establecerModalActual('limpiar')}
          alReportarError={(mensaje) => mostrarAviso({ tipo: 'error', mensaje })}
        />
      </div>

      <ModalCobroPos
        abierto={modalActual === 'cobro'}
        totalCentavos={totales?.totalCentavos ?? (0 as never)}
        procesando={procesandoCobro}
        alCerrar={() => {
          establecerModalActual('ninguno');
          enfocarBuscador();
        }}
        alConfirmarCobro={manejarConfirmarCobro}
      />

      <ModalTicketsSuspendidosPos
        abierto={modalActual === 'tickets'}
        tickets={ticketsActivos}
        ticketSeleccionadoId={ticketSeleccionadoId}
        alSeleccionarTicket={seleccionarTicket}
        alCerrar={() => {
          establecerModalActual('ninguno');
          enfocarBuscador();
        }}
        alRecuperar={(ticket) => void manejarRecuperarTicket(ticket)}
        alEliminar={(ticket) => void manejarEliminarTicket(ticket)}
      />

      <ModalOperacionesRecientesPos
        abierto={modalActual === 'operaciones_recientes'}
        ventas={ventasRecientes}
        alCerrar={() => {
          establecerModalActual('ninguno');
          enfocarBuscador();
        }}
      />

      <ModalConfirmacion
        abierto={modalActual === 'limpiar'}
        titulo="Limpiar carrito actual"
        mensaje="Se eliminaran todas las lineas del ticket en curso. Esta accion no afecta ventas ya registradas."
        textoConfirmar="Si, limpiar carrito"
        destructivo
        alConfirmar={() => {
          vaciarCarrito();
          void limpiarBorradorCarritoLocal(contenedor.configuracionLocal);
          mostrarAviso({ tipo: 'info', mensaje: 'Carrito limpiado.' });
          enfocarBuscador();
        }}
        alCancelar={() => {
          establecerModalActual('ninguno');
          enfocarBuscador();
        }}
      />
    </div>
  );
}
