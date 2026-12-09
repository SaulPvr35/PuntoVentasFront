import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { VistaBaseTecnica } from '@/app/VistaBaseTecnica';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<VistaBaseTecnica />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
