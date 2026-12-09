import { AlertTriangle } from 'lucide-react';
import { BotonPos } from '@shared/components/BotonPos';
import { ModalBase } from '@shared/components/ModalBase';

export interface PropiedadesModalConfirmacion {
  readonly abierto: boolean;
  readonly titulo: string;
  readonly mensaje: string;
  readonly textoConfirmar: string;
  readonly textoCancelar?: string;
  readonly destructivo?: boolean;
  readonly alConfirmar: () => void;
  readonly alCancelar: () => void;
}

export function ModalConfirmacion({
  abierto,
  titulo,
  mensaje,
  textoConfirmar,
  textoCancelar = 'Cancelar',
  destructivo = false,
  alConfirmar,
  alCancelar,
}: PropiedadesModalConfirmacion) {
  return (
    <ModalBase abierto={abierto} titulo={titulo} alCerrar={alCancelar} anchoMaximo="sm">
      <div className="flex items-start gap-3">
        {destructivo ? (
          <div className="mt-0.5 rounded-md bg-pos-danger-bg p-2 text-pos-danger">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
        ) : null}
        <p className="text-sm text-pos-secondary">{mensaje}</p>
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <BotonPos variante="secundario" tamano="lg" onClick={alCancelar}>
          {textoCancelar}
        </BotonPos>
        <BotonPos
          variante={destructivo ? 'peligro' : 'primario'}
          tamano="lg"
          onClick={alConfirmar}
        >
          {textoConfirmar}
        </BotonPos>
      </div>
    </ModalBase>
  );
}
