import type { DefinicionModulo } from '@modules/module-definition';

export const moduloAuditoria: DefinicionModulo = {
  id: 'audit',
  nombre: 'Auditoria',
  rutaBase: '/audit',
  descripcion: 'Bitacora local de eventos criticos y conflictos de sincronizacion.',
  estado: 'pendiente',
};
