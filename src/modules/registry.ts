import { moduloAuditoria } from '@modules/audit';
import { moduloCaja } from '@modules/cash';
import { moduloCatalogo } from '@modules/catalog';
import { moduloInventario } from '@modules/inventory';
import type { DefinicionModulo, IdentificadorModulo } from '@modules/module-definition';
import { moduloPos } from '@modules/pos';
import { moduloReportes } from '@modules/reports';
import { moduloConfiguracion } from '@modules/settings';

export const REGISTRO_MODULOS: readonly DefinicionModulo[] = [
  moduloPos,
  moduloCatalogo,
  moduloInventario,
  moduloCaja,
  moduloReportes,
  moduloAuditoria,
  moduloConfiguracion,
];

export function obtenerModuloPorId(
  id: IdentificadorModulo,
): DefinicionModulo | undefined {
  return REGISTRO_MODULOS.find((modulo) => modulo.id === id);
}
