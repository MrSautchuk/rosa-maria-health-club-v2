// Atualização do app (service worker, vite.config.js). O navegador só checava sw.js a cada ~24 h, e uma
// janela presa numa versão velha ficou com a tela preta. Agora o app procura versão nova ao abrir, ao voltar
// para a aba e a cada 30 min. Quando a versão nova entra (o service worker se ativa sozinho, skipWaiting), a
// página recarrega só se não há marcação na fila do celular. Com fila, mostra a faixa "Nova versão disponível"
// e recarrega só quando a pessoa toca nela (a fila fica guardada no navegador e no IndexedDB do envio).
// A decisão é pura (decidirAtualizacao). criarAtualizacao recebe o navegador por parâmetro para o teste usar versões falsas.

export const INTERVALO_VERIFICACAO_MS = 30 * 60 * 1000;

/**
 * Depois que a versão nova assume a página: 'recarregar' (sem pendência, troca agora) ou 'avisar' (há marcações
 * não enviadas; mostra a faixa). Contagem que não é número finito conta como pendência: na dúvida, não recarrega.
 */
export function decidirAtualizacao({ pendentes } = {}) {
  const semPendencias = Number.isFinite(pendentes) && pendentes <= 0;
  return semPendencias ? 'recarregar' : 'avisar';
}

/** Só checa versão nova quando a aba volta a ficar visível. */
export function deveVerificarAoVoltar(visibilityState) {
  return visibilityState === 'visible';
}

/** Textos da faixa (T-27, docs/design/textos-da-interface.md, a aprovar pelo Allan). */
export const TEXTOS_FAIXA_ATUALIZACAO = Object.freeze({
  texto: 'Nova versão disponível',
  botao: 'Atualizar',
});

/**
 * Liga a atualização. Dependências: nav (navigator), win (window: location.reload), storage (localStorage),
 * readQueue (lê a fila), agendar (setInterval), doc (document). Devolve o estado da faixa para a tela ler.
 * Não chama o navegador sozinho: quem chama decide quando ligar (só em produção, com service worker).
 */
export function criarAtualizacao({
  nav,
  win,
  doc,
  storage,
  readQueue,
  agendar = (fn, ms) => setInterval(fn, ms),
  intervaloMs = INTERVALO_VERIFICACAO_MS,
}) {
  let faixa = false;
  const ouvintes = new Set();
  const publicar = () => ouvintes.forEach((fn) => fn());
  let controladorAntes = false;
  let ligada = false;

  const recarregar = () => win.location.reload();

  const aoTrocarControlador = () => {
    // Primeira instalação (a página não tinha service worker ao abrir): não é atualização, não faz nada.
    if (!controladorAntes) {
      controladorAntes = true;
      return;
    }
    // Com a faixa já visível, só o toque recarrega (a fila pode esvaziar, mas a pessoa decide).
    if (faixa) return;
    const pendentes = readQueue(storage).length;
    if (decidirAtualizacao({ pendentes }) === 'recarregar') {
      recarregar();
      return;
    }
    if (!faixa) {
      faixa = true;
      publicar();
    }
  };

  return {
    /** Registra /sw.js e liga as verificações. Chamar uma vez, depois que a página carregou. */
    ligar() {
      if (ligada || !nav?.serviceWorker) return;
      ligada = true;
      controladorAntes = !!nav.serviceWorker.controller;
      nav.serviceWorker.addEventListener('controllerchange', aoTrocarControlador);
      nav.serviceWorker.register('/sw.js', { scope: '/' }).then((registro) => {
        const verificar = () => {
          registro.update().catch(() => {});
        };
        verificar();
        agendar(verificar, intervaloMs);
        doc?.addEventListener('visibilitychange', () => {
          if (deveVerificarAoVoltar(doc.visibilityState)) verificar();
        });
      }).catch(() => {});
    },
    /** A faixa está visível? Para a tela (useSyncExternalStore). */
    faixaVisivel: () => faixa,
    /** Assina mudanças da faixa. Devolve a função que cancela a assinatura. */
    assinar(fn) {
      ouvintes.add(fn);
      return () => ouvintes.delete(fn);
    },
    /** Toque na faixa: a pessoa escolheu trocar agora. */
    pedirAtualizacao: recarregar,
  };
}
