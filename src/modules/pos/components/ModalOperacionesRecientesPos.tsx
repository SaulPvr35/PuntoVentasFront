import { Receipt } from 'lucide-react';
import { type Venta, formatearCentavos } from '@domain/index';
import { InsigniaEstado } from '@shared/components/InsigniaEstado';
import { ModalBase } from '@shared/components/ModalBase';
import { formatearFechaHoraLocal } from '@shared/utils/format';

export interface PropiedadesModalOperacionesRecientesPos {
  readonly abierto: boolean;
  readonly ventas: readonly Venta[];
  readonly alCerrar: () => void;
}

export function ModalOperacionesRecientesPos({
  abierto,
  ventas,
  alCerrar,
}: PropiedadesModalOperacionesRecientesPos) {
  return (
    <ModalBase
      abierto={abierto}
      titulo="Operaciones recientes (Local IndexedDB)"
      descripcion="Ventas registradas en esta caja. Disponibles para consulta incluso sin conexion a internet."
      alCerrar={alCerrar}
      anchoMaximo="lg"
    >
      {ventas.length === 0 ? (
        <div className="rounded border border-pos-border-subtle bg-pos-surface-muted p-6 text-center text-sm text-pos-text-muted">
          Aun no hay ventas registradas en esta caja.
        </div>
      ) : (
        <div className="max-h-96 overflow-y-auto rounded border border-pos-border-subtle">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 bg-pos-surface-muted text-xs font-semibold tracking-wider text-pos-secondary uppercase">
              <tr className="border-b border-pos-border">
                <th className="px-3 py-2">Folio</th>
                <th className="px-3 py-2">Fecha</th>
                <th className="px-3 py-2 text-right">Lineas</th>
                <th className="px-3 py-2 text-right">Total</th>
                <th className="px-3 py-2 text-right">Sincronizacion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pos-border-subtle bg-pos-surface">
              {ventas.map((venta) => (
                <tr key={venta.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono text-xs font-semibold text-pos-text">
                    <span className="inline-flex items-center gap-1.5">
                      <Receipt
                        className="h-3.5 w-3.5 text-pos-text-muted"
                        aria-hidden="true"
                      />
                      <span>{venta.folioLocal}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2 text-xs text-pos-text-muted">
                    {formatearFechaHoraLocal(venta.creadaEnIso)}
                  </td>
                  <td className="cifra-tabular px-3 py-2 text-right text-xs text-pos-secondary">
                    {venta.detalles.length}
                  </td>
                  <td className="cifra-tabular px-3 py-2 text-right font-semibold text-pos-primary">
                    {formatearCentavos(venta.totalCentavos)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <InsigniaEstado
                      variante={
                        venta.estadoSincronizacion === 'sincronizada'
                          ? 'exito'
                          : venta.estadoSincronizacion === 'conflicto'
                            ? 'peligro'
                            : 'advertencia'
                      }
                    >
                      {venta.estadoSincronizacion === 'sincronizada'
                        ? 'Sincronizada'
                        : venta.estadoSincronizacion === 'conflicto'
                          ? 'Conflicto'
                          : 'Pendiente'}
                    </InsigniaEstado>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ModalBase>
  );
}
