import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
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
import './styles/nutricionista.css';
import './styles/trava.css';
import './styles/acessibilidade.css';
import App from './App.jsx';
import { ErrorBoundary, registrarErrosGlobais } from './components/ErrorBoundary.jsx';
import { AvisoAtualizacao } from './components/AvisoAtualizacao.jsx';
import { criarAtualizacao } from './lib/atualizacao-app.js';
import { readQueue } from './lib/sync-outbox.js';

// Atualização do app (lib/atualizacao-app.js): registro do service worker feito aqui, sem o virtual:pwa-register,
// que recarregava sem perguntar. Só em produção (o service worker só existe no build). Ligado antes do render,
// para atualizar mesmo se a árvore do React quebrar.
const atualizacao = criarAtualizacao({
  nav: globalThis.navigator,
  win: globalThis.window,
  doc: globalThis.document,
  storage: globalThis.localStorage,
  readQueue,
});
if (import.meta.env.PROD) atualizacao.ligar();

registrarErrosGlobais();

createRoot(document.getElementById('root')).render(
  <>
    <ErrorBoundary>
      <React.StrictMode>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </React.StrictMode>
    </ErrorBoundary>
    <AvisoAtualizacao atualizacao={atualizacao} />
  </>,
);
