import { Link } from 'react-router-dom';
import type { DefinicionModulo } from '@modules/module-definition';
import { BotonPos } from '@shared/components/BotonPos';
import { InsigniaEstado } from '@shared/components/InsigniaEstado';

export interface PropiedadesVistaModuloPendiente {
  readonly modulo: DefinicionModulo;
}

export function VistaModuloPendiente({ modulo }: PropiedadesVistaModuloPendiente) {
  return (
    <section className="mx-auto max-w-2xl rounded-md border border-pos-border-subtle bg-pos-surface p-6">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold text-pos-text">{modulo.nombre}</h1>
        <InsigniaEstado variante="neutro">Etapa posterior</InsigniaEstado>
      </div>
      <p className="mt-2 text-sm text-pos-text-muted">{modulo.descripcion}</p>
      <div className="mt-6">
        <Link to="/pos">
          <BotonPos variante="primario" tamano="lg">
            Volver a Punto de Venta
          </BotonPos>
        </Link>
      </div>
    </section>
  );
}
