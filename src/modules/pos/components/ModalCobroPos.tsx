import {
  ArrowLeftRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import {
  CENTAVOS_CERO,
  type Centavos,
  type EntradaPagoCalculo,
  type MetodoPago,
  calcularResumenPagos,
  centavosDesdeTexto,
  esMetodoTarjeta,
  formatearCentavos,
  resolverEstadoAutorizacionPago,
} from '@domain/index';
import { BotonPos } from '@shared/components/BotonPos';
import { InsigniaEstado } from '@shared/components/InsigniaEstado';
import { ModalBase } from '@shared/components/ModalBase';

export interface PropiedadesModalCobroPos {
  readonly abierto: boolean;
  readonly totalCentavos: Centavos;
  readonly procesando: boolean;
  readonly alCerrar: () => void;
  readonly alConfirmarCobro: (pagos: readonly EntradaPagoCalculo[]) => Promise<void>;
}

interface PagoEnLista extends EntradaPagoCalculo {
  readonly claveLocal: string;
}

const ETIQUETA_METODO: Record<MetodoPago, string> = {
  efectivo: 'Efectivo',
  tarjeta_debito: 'Tarjeta debito',
  tarjeta_credito: 'Tarjeta credito',
  transferencia: 'Transferencia',
};

export function ModalCobroPos({
  abierto,
  totalCentavos,
  procesando,
  alCerrar,
  alConfirmarCobro,
}: PropiedadesModalCobroPos) {
  const [metodo, setMetodo] = useState<MetodoPago>('efectivo');
  const [montoTexto, setMontoTexto] = useState('');
  const [autorizadoExterno, setAutorizadoExterno] = useState(false);
  const [proveedorPago, setProveedorPago] = useState('');
  const [codigoAutorizacion, setCodigoAutorizacion] = useState('');
  const [pagos, setPagos] = useState<PagoEnLista[]>([]);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  const resumen = useMemo(() => {
    try {
      return calcularResumenPagos(totalCentavos, pagos);
    } catch {
      return {
        totalVentaCentavos: totalCentavos,
        importeRecibidoCentavos: CENTAVOS_CERO,
        importeEfectivoCentavos: CENTAVOS_CERO,
        importeNoEfectivoCentavos: CENTAVOS_CERO,
        cambioCentavos: CENTAVOS_CERO,
        saldoPendienteCentavos: totalCentavos,
        estaCubierta: false,
      };
    }
  }, [totalCentavos, pagos]);

  const reiniciarEstado = () => {
    setMetodo('efectivo');
    setMontoTexto('');
    setAutorizadoExterno(false);
    setProveedorPago('');
    setCodigoAutorizacion('');
    setPagos([]);
    setErrorLocal(null);
  };

  const manejarCerrar = () => {
    reiniciarEstado();
    alCerrar();
  };

  const agregarPago = (evento: FormEvent) => {
    evento.preventDefault();
    setErrorLocal(null);

    try {
      const textoEfectivo =
        montoTexto.trim() || (resumen.saldoPendienteCentavos / 100).toFixed(2);
      const montoCentavos = centavosDesdeTexto(textoEfectivo);

      const nuevoPago: EntradaPagoCalculo = {
        metodo,
        montoCentavos,
        ...(metodo !== 'efectivo' && autorizadoExterno
          ? {
              estadoAutorizacion: 'autorizado_externo' as const,
              proveedorPago: proveedorPago.trim(),
              codigoAutorizacion: codigoAutorizacion.trim(),
            }
          : metodo !== 'efectivo'
            ? { estadoAutorizacion: 'pendiente_autorizacion' as const }
            : {}),
      };

      const siguientes: PagoEnLista[] = [
        ...pagos,
        {
          ...nuevoPago,
          claveLocal: `${metodo}-${String(Date.now())}-${String(pagos.length)}`,
        },
      ];

      // Validar inmediatamente con el motor de pagos (sin duplicar reglas)
      calcularResumenPagos(totalCentavos, siguientes);

      setPagos(siguientes);
      setMontoTexto('');
      setAutorizadoExterno(false);
      setProveedorPago('');
      setCodigoAutorizacion('');
    } catch (error) {
      setErrorLocal(
        error instanceof Error ? error.message : 'No fue posible agregar el pago.',
      );
    }
  };

  const quitarPago = (claveLocal: string) => {
    setPagos((prev) => prev.filter((item) => item.claveLocal !== claveLocal));
    setErrorLocal(null);
  };

  const confirmar = async () => {
    setErrorLocal(null);
    try {
      let pagosFinales: readonly EntradaPagoCalculo[] = pagos;

      // Atajo de caja: si no hay pagos agregados pero el usuario escribio monto en efectivo
      if (pagos.length === 0 && montoTexto.trim()) {
        const pagoDirecto: EntradaPagoCalculo = {
          metodo,
          montoCentavos: centavosDesdeTexto(montoTexto),
          ...(metodo !== 'efectivo' && autorizadoExterno
            ? {
                estadoAutorizacion: 'autorizado_externo' as const,
                proveedorPago: proveedorPago.trim(),
                codigoAutorizacion: codigoAutorizacion.trim(),
              }
            : metodo !== 'efectivo'
              ? { estadoAutorizacion: 'pendiente_autorizacion' as const }
              : {}),
        };
        pagosFinales = [pagoDirecto];
      }

      const validacion = calcularResumenPagos(totalCentavos, pagosFinales);
      if (!validacion.estaCubierta) {
        setErrorLocal('El importe recibido aun no cubre el total de la venta.');
        return;
      }

      await alConfirmarCobro(pagosFinales);
      reiniciarEstado();
    } catch (error) {
      setErrorLocal(
        error instanceof Error ? error.message : 'Error al registrar el cobro.',
      );
    }
  };

  const esElectronico = metodo !== 'efectivo';

  return (
    <ModalBase
      abierto={abierto}
      titulo="Cobrar venta"
      descripcion="Soporta pago simple o mixto. Los pagos con tarjeta sin autorizacion del procesador se registran como pendientes de verificacion."
      alCerrar={manejarCerrar}
      anchoMaximo="lg"
    >
      {/* Resumen superior de cobro */}
      <dl className="grid grid-cols-2 gap-3 rounded-md border border-pos-border-subtle bg-pos-surface-muted p-3 sm:grid-cols-4">
        <div>
          <dt className="text-xs font-medium text-pos-text-muted">Total a pagar</dt>
          <dd className="cifra-tabular mt-0.5 text-lg font-bold text-pos-primary">
            {formatearCentavos(resumen.totalVentaCentavos)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-pos-text-muted">Recibido</dt>
          <dd className="cifra-tabular mt-0.5 text-lg font-semibold text-pos-text">
            {formatearCentavos(resumen.importeRecibidoCentavos)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-pos-text-muted">Saldo pendiente</dt>
          <dd
            className={`cifra-tabular mt-0.5 text-lg font-semibold ${
              resumen.saldoPendienteCentavos > 0 ? 'text-pos-warning' : 'text-pos-success'
            }`}
          >
            {formatearCentavos(resumen.saldoPendienteCentavos)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-pos-text-muted">Cambio</dt>
          <dd className="cifra-tabular mt-0.5 text-lg font-bold text-pos-success">
            {formatearCentavos(resumen.cambioCentavos)}
          </dd>
        </div>
      </dl>

      {errorLocal ? (
        <div
          role="alert"
          aria-live="assertive"
          className="mt-3 rounded border border-red-300 bg-pos-danger-bg px-3 py-2 text-xs font-medium text-pos-danger"
        >
          {errorLocal}
        </div>
      ) : null}

      {/* Formulario para agregar pago (simple o mixto) */}
      <form onSubmit={agregarPago} className="mt-4 space-y-3">
        <div>
          <span className="block text-xs font-medium text-pos-secondary">
            Metodo de pago
          </span>
          <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ['efectivo', 'Efectivo', Banknote],
                ['tarjeta_debito', 'Debito', CreditCard],
                ['tarjeta_credito', 'Credito', CreditCard],
                ['transferencia', 'Transferencia', ArrowLeftRight],
              ] as const
            ).map(([valor, etiqueta, Icono]) => (
              <button
                key={valor}
                type="button"
                onClick={() => {
                  setMetodo(valor);
                  setErrorLocal(null);
                }}
                className={`flex min-h-11 items-center justify-center gap-1.5 rounded-md border px-2 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta motion-reduce:transition-none ${
                  metodo === valor
                    ? 'border-pos-cta bg-sky-50 text-pos-cta'
                    : 'border-pos-border bg-pos-surface text-pos-secondary hover:bg-pos-surface-muted'
                }`}
              >
                <Icono className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{etiqueta}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-40 flex-1">
            <label
              htmlFor="monto-pago-pos"
              className="block text-xs font-medium text-pos-secondary"
            >
              Importe ({ETIQUETA_METODO[metodo]})
            </label>
            <input
              id="monto-pago-pos"
              type="text"
              inputMode="decimal"
              value={montoTexto}
              onChange={(e) => setMontoTexto(e.target.value)}
              placeholder={(resumen.saldoPendienteCentavos / 100).toFixed(2)}
              className="cifra-tabular mt-1 h-11 w-full rounded border border-pos-border bg-pos-surface px-3 text-right text-base font-semibold text-pos-text focus-visible:border-pos-cta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta"
            />
          </div>

          <BotonPos type="submit" variante="primario" tamano="lg">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Agregar pago</span>
          </BotonPos>
        </div>

        {/* Atajos rapidos en efectivo */}
        {metodo === 'efectivo' && resumen.saldoPendienteCentavos > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() =>
                setMontoTexto((resumen.saldoPendienteCentavos / 100).toFixed(2))
              }
              className="h-8 rounded border border-pos-border bg-pos-surface px-2.5 text-xs font-medium text-pos-secondary hover:bg-pos-surface-muted"
            >
              Exacto ({formatearCentavos(resumen.saldoPendienteCentavos)})
            </button>
            {['100.00', '200.00', '500.00'].map((billete) => (
              <button
                key={billete}
                type="button"
                onClick={() => setMontoTexto(billete)}
                className="cifra-tabular h-8 rounded border border-pos-border bg-pos-surface px-2.5 text-xs font-medium text-pos-secondary hover:bg-pos-surface-muted"
              >
                ${billete}
              </button>
            ))}
          </div>
        ) : null}

        {/* Distincion explicita entre pago registrado vs autorizado externamente */}
        {esElectronico ? (
          <div className="rounded border border-pos-border-subtle bg-pos-surface-muted p-3">
            <label className="flex items-center gap-2 text-xs font-medium text-pos-text">
              <input
                type="checkbox"
                checked={autorizadoExterno}
                onChange={(e) => setAutorizadoExterno(e.target.checked)}
                className="h-4 w-4 rounded border-pos-border text-pos-cta focus:ring-pos-cta"
              />
              <span>Cuenta con autorizacion real de terminal o proveedor externo</span>
            </label>

            {autorizadoExterno ? (
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="proveedor-pago-pos"
                    className="block text-xs font-medium text-pos-secondary"
                  >
                    Proveedor de pago
                  </label>
                  <input
                    id="proveedor-pago-pos"
                    type="text"
                    value={proveedorPago}
                    onChange={(e) => setProveedorPago(e.target.value)}
                    placeholder="Ej. Clip, MercadoPago Point, BBVA"
                    className="mt-1 h-9 w-full rounded border border-pos-border bg-pos-surface px-2.5 text-xs text-pos-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta"
                  />
                </div>
                <div>
                  <label
                    htmlFor="codigo-autorizacion-pos"
                    className="block text-xs font-medium text-pos-secondary"
                  >
                    Codigo de autorizacion
                  </label>
                  <input
                    id="codigo-autorizacion-pos"
                    type="text"
                    value={codigoAutorizacion}
                    onChange={(e) => setCodigoAutorizacion(e.target.value)}
                    placeholder="Ej. AUTH-482910"
                    className="cifra-tabular mt-1 h-9 w-full rounded border border-pos-border bg-pos-surface px-2.5 text-xs text-pos-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-cta"
                  />
                </div>
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-pos-text-muted">
                {esMetodoTarjeta(metodo)
                  ? 'Sin autorizacion real del proveedor, el pago quedara registrado como "Pendiente de verificacion" y no como tarjeta aprobada.'
                  : 'La transferencia quedara registrada como pendiente de verificacion hasta confirmar su abono.'}
              </p>
            )}
          </div>
        ) : null}
      </form>

      {/* Lista de pagos agregados (soporte mixto) */}
      {pagos.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-xs font-semibold tracking-wider text-pos-text-muted uppercase">
            Pagos registrados en este cobro ({pagos.length})
          </h3>
          <ul className="mt-2 divide-y divide-pos-border-subtle rounded border border-pos-border-subtle">
            {pagos.map((pago) => {
              const estadoAuth = resolverEstadoAutorizacionPago(pago);
              return (
                <li
                  key={pago.claveLocal}
                  className="flex flex-wrap items-center justify-between gap-2 bg-pos-surface px-3 py-2 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-pos-text">
                      {ETIQUETA_METODO[pago.metodo]}
                    </span>
                    {estadoAuth.estadoAutorizacion === 'autorizado_externo' ? (
                      <InsigniaEstado
                        variante="exito"
                        icono={
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        }
                      >
                        Autorizado externamente ({pago.proveedorPago} ·{' '}
                        {pago.codigoAutorizacion})
                      </InsigniaEstado>
                    ) : estadoAuth.estadoAutorizacion === 'pendiente_autorizacion' ? (
                      <InsigniaEstado
                        variante="advertencia"
                        icono={<ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Registrado — Pendiente autorizacion
                      </InsigniaEstado>
                    ) : (
                      <InsigniaEstado variante="neutro">
                        Registrado en caja
                      </InsigniaEstado>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="cifra-tabular font-semibold text-pos-text">
                      {formatearCentavos(pago.montoCentavos)}
                    </span>
                    <button
                      type="button"
                      aria-label={`Quitar pago de ${ETIQUETA_METODO[pago.metodo]}`}
                      onClick={() => quitarPago(pago.claveLocal)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded text-pos-danger hover:bg-pos-danger-bg"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <div className="mt-6 flex justify-end gap-2 border-t border-pos-border-subtle pt-4">
        <BotonPos
          variante="secundario"
          tamano="lg"
          disabled={procesando}
          onClick={manejarCerrar}
        >
          Cancelar
        </BotonPos>
        <BotonPos
          variante="cobro"
          tamano="lg"
          disabled={procesando || (!resumen.estaCubierta && !montoTexto.trim())}
          onClick={() => void confirmar()}
        >
          {procesando ? 'Registrando venta...' : 'Confirmar cobro'}
        </BotonPos>
      </div>
    </ModalBase>
  );
}
