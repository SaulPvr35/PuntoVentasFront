import type { DefinicionModulo } from '@modules/module-definition';

export const moduloCaja: DefinicionModulo = {
  id: 'cash',
  nombre: 'Caja',
  rutaBase: '/cash',
  descripcion: 'Apertura, ingresos, retiros y corte de caja por turno.',
  estado: 'pendiente',
};
