import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource-variable/montserrat';
import '@fontsource-variable/manrope';
import '@fontsource/cormorant-garamond/500.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/layout.css';
import './styles/mobile.css';
import './styles/auth.css';
import './styles/admin.css';
import './styles/acessibilidade.css';
import App from './App.jsx';
import { ErrorBoundary, registrarErrosGlobais } from './components/ErrorBoundary.jsx';

// Service worker (o navegador só o ativa em HTTPS ou em localhost).
// Com a janela aberta, procura versão nova a cada minuto; achando, troca e recarrega sozinho
// (registerType: 'autoUpdate'). Sem isso a janela do app só via a versão nova ao ser reaberta.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (registration) setInterval(() => registration.update(), 60 * 1000);
  },
});

registrarErrosGlobais();

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <React.StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </React.StrictMode>
  </ErrorBoundary>,
);
