import { FolderOpen, Trash2 } from 'lucide-react';
import { type TicketSuspendido, type Uuid, formatearCentavos } from '@domain/index';
import { BotonPos } from '@shared/components/BotonPos';
import { ModalBase } from '@shared/components/ModalBase';
import { formatearFechaHoraLocal } from '@shared/utils/format';

export interface PropiedadesModalTicketsSuspendidosPos {
  readonly abierto: boolean;
  readonly tickets: readonly TicketSuspendido[];
  readonly ticketSeleccionadoId: Uuid | null;
  readonly alSeleccionarTicket: (ticketId: Uuid) => void;
  readonly alCerrar: () => void;
  readonly alRecuperar: (ticket: TicketSuspendido) => void;
  readonly alEliminar: (ticket: TicketSuspendido) => void;
}

export function ModalTicketsSuspendidosPos({
  abierto,
  tickets,
  ticketSeleccionadoId,
  alSeleccionarTicket,
  alCerrar,
  alRecuperar,
  alEliminar,
}: PropiedadesModalTicketsSuspendidosPos) {
  return (
    <ModalBase
      abierto={abierto}
      titulo="Tickets suspendidos"
      descripcion="Guardados localmente en IndexedDB. Sobreviven a recargas, cierre de navegador y operacion offline."
      alCerrar={alCerrar}
      anchoMaximo="md"
    >
      {tickets.length === 0 ? (
        <div className="rounded border border-pos-border-subtle bg-pos-surface-muted p-6 text-center text-sm text-pos-text-muted">
          No hay tickets suspendidos activos en esta caja.
        </div>
      ) : (
        <ul className="divide-y divide-pos-border-subtle rounded border border-pos-border-subtle">
          {tickets.map((ticket) => {
            const seleccionado = ticketSeleccionadoId === ticket.id;
            return (
              <li
                key={ticket.id}
                onClick={() => alSeleccionarTicket(ticket.id)}
                className={`flex flex-wrap items-center justify-between gap-3 p-3 transition-colors duration-100 motion-reduce:transition-none ${
                  seleccionado
                    ? 'border-l-2 border-l-pos-cta bg-sky-50'
                    : 'bg-pos-surface hover:bg-slate-50'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-pos-text">{ticket.etiqueta}</p>
                  <p className="text-xs text-pos-text-muted">
                    {ticket.lineas.length} lineas ·{' '}
                    {formatearFechaHoraLocal(ticket.creadoEnIso)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="cifra-tabular text-sm font-bold text-pos-primary">
                    {formatearCentavos(ticket.totalEstimadoCentavos)}
                  </span>
                  <BotonPos
                    variante="primario"
                    tamano="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      alRecuperar(ticket);
                    }}
                  >
                    <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Recuperar</span>
                  </BotonPos>
                  <button
                    type="button"
                    aria-label={`Eliminar ${ticket.etiqueta}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      alEliminar(ticket);
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-pos-danger hover:bg-pos-danger-bg"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </ModalBase>
  );
}
