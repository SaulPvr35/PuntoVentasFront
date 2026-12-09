import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LayoutPrincipalPos } from '@/app/LayoutPrincipalPos';
import { VistaBaseTecnica } from '@/app/VistaBaseTecnica';
import { VistaModuloPendiente } from '@/app/VistaModuloPendiente';
import { REGISTRO_MODULOS } from '@modules/registry';
import { PantallaPos } from '@modules/pos/PantallaPos';

export function App() {
  const modulosPendientes = REGISTRO_MODULOS.filter((modulo) => modulo.id !== 'pos');

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<LayoutPrincipalPos />}>
          <Route path="/" element={<Navigate to="/pos" replace />} />
          <Route path="/pos" element={<PantallaPos />} />
          {modulosPendientes.map((modulo) => (
            <Route
              key={modulo.id}
              path={modulo.rutaBase}
              element={<VistaModuloPendiente modulo={modulo} />}
            />
          ))}
        </Route>
        <Route path="/sistema" element={<VistaBaseTecnica />} />
        <Route path="*" element={<Navigate to="/pos" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
