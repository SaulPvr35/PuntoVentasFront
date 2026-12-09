import {
  ErrorDominio,
  type LineaTicketSuspendido,
  type TicketSuspendido,
  type Uuid,
  calcularTotalesVenta,
} from '@domain/index';
import type { RepositorioTicketsSuspendidos } from '@application/ports/repositories';
import type { GeneradorUuid, RelojSistema } from '@application/ports/services';

export interface EntradaSuspenderTicket {
  readonly etiqueta: string;
  readonly cajaId: Uuid;
  readonly dispositivoId: Uuid;
  readonly usuarioId: Uuid;
  readonly lineas: readonly LineaTicketSuspendido[];
  readonly nota?: string | null;
}

export interface CasoUsoSuspenderTicket {
  ejecutar(entrada: EntradaSuspenderTicket): Promise<TicketSuspendido>;
}

export interface CasoUsoRecuperarTicket {
  ejecutar(ticketId: Uuid): Promise<TicketSuspendido>;
}

export interface DependenciasTicketsSuspendidos {
  readonly repositorioTickets: RepositorioTicketsSuspendidos;
  readonly generadorUuid: GeneradorUuid;
  readonly reloj: RelojSistema;
}

export function crearCasoUsoSuspenderTicket(
  dependencias: DependenciasTicketsSuspendidos,
): CasoUsoSuspenderTicket {
  return {
    async ejecutar(entrada: EntradaSuspenderTicket): Promise<TicketSuspendido> {
      const totales = calcularTotalesVenta(
        entrada.lineas.map((linea) => ({
          cantidad: linea.cantidad,
          precioUnitarioCentavos: linea.precioUnitarioCentavos,
          descuentoCentavos: linea.descuentoCentavos,
          tasaImpuestoPuntosBase: linea.tasaImpuestoPuntosBase,
        })),
      );

      const ahoraIso = dependencias.reloj.ahoraIso();
      const ticket: TicketSuspendido = {
        id: dependencias.generadorUuid.generar(),
        etiqueta: entrada.etiqueta.trim() || 'Ticket en espera',
        cajaId: entrada.cajaId,
        dispositivoId: entrada.dispositivoId,
        usuarioId: entrada.usuarioId,
        estado: 'activo',
        lineas: entrada.lineas,
        totalEstimadoCentavos: totales.totalCentavos,
        nota: entrada.nota ?? null,
        creadoEnIso: ahoraIso,
        actualizadoEnIso: ahoraIso,
      };

      await dependencias.repositorioTickets.guardar(ticket);
      return ticket;
    },
  };
}

export function crearCasoUsoRecuperarTicket(
  dependencias: Pick<DependenciasTicketsSuspendidos, 'repositorioTickets' | 'reloj'>,
): CasoUsoRecuperarTicket {
  return {
    async ejecutar(ticketId: Uuid): Promise<TicketSuspendido> {
      const ticket = await dependencias.repositorioTickets.obtenerPorId(ticketId);
      if (!ticket || ticket.estado !== 'activo') {
        throw new ErrorDominio(
          'TICKET_NO_ENCONTRADO',
          'El ticket suspendido no existe o ya fue recuperado.',
        );
      }

      const ahoraIso = dependencias.reloj.ahoraIso();
      await dependencias.repositorioTickets.marcarRecuperado(ticket.id, ahoraIso);

      return {
        ...ticket,
        estado: 'recuperado',
        actualizadoEnIso: ahoraIso,
      };
    },
  };
}
