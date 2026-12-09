import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/App';
import { registrarPwa } from '@shared/pwa/registrarPwa';
import '@/styles/index.css';

if (import.meta.env.PROD) {
  registrarPwa();
}

const contenedorRaiz = document.getElementById('root');

if (!contenedorRaiz) {
  throw new Error('No se encontro el elemento raiz #root en index.html');
}

createRoot(contenedorRaiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
