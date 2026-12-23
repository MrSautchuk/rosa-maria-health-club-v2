// Trava por falta de uso no computador (RN-11, ADR-0015 §10, W16). Conta pelo carimbo da última
// interação (Date.now), não por soma de timers: o navegador congela timers em aba escondida e o
// computador pode ficar suspenso. Ao voltar com o limite estourado, sai antes de mostrar a tela.
// O último uso também fica no localStorage: uma aba ociosa não derruba a sessão de outra aba em uso.
// Decisão do Allan (23/12/2026): ao travar, o usuário sai do sistema e vai para o login com a mensagem
// "Usuário bloqueado por ociosidade." (sem tela de senha). Quem usa o sistema nunca trava: cada clique,
// tecla ou rolagem zera a contagem.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../lib/auth.jsx';
import { useMediaQuery } from '../../lib/hooks.js';
import { CONSULTA_MODO_CELULAR } from '../../lib/modo-de-tela.js';
import {
  ehTravaDoComputador, estadoInatividade, formatarMinSeg, segundosDoAviso, tempoRestanteMs,
} from '../../lib/trava-inatividade.js';
import { armazenamentoLocal } from '../../lib/armazenamento-local.js';
import { gravarUltimoUso, lerUltimoUso } from '../../lib/ultimo-uso-computador.js';

// Interações que contam como uso (o carimbo é atualizado por elas).
const EVENTOS_DE_USO = ['pointerdown', 'keydown', 'wheel'];
const INTERVALO_VERIFICACAO_MS = 1000;
// O uso é gravado no localStorage no máximo uma vez por segundo (a rolagem dispara muitos eventos).
const GRAVACAO_DO_USO_MIN_MS = 1000;

// W16 (T-16.1): textos do aviso antes de travar.
const TEXTO_AVISO = {
  titulo: 'Vai travar por segurança',
  botao: 'Continuar usando',
};

/**
 * @param {{ children: React.ReactNode }} props
 */
export function IdleLockGate({ children }) {
  const { user, sairPorOciosidade } = useAuth();
  const modoCelular = useMediaQuery(CONSULTA_MODO_CELULAR);
  const userAgent = globalThis.navigator?.userAgent ?? '';
  const ativa = Boolean(user) && ehTravaDoComputador({ modoCelular, userAgent });

  const ultimaAtividade = useRef(Date.now());
  const ultimaGravacao = useRef(0);
  // Enquanto a saída por ociosidade está em andamento, não dispara outra.
  const saindo = useRef(false);
  const [segundosAviso, setSegundosAviso] = useState(null);

  // Conta pelo carimbo: se o tempo estourou (inclusive depois de suspensão), sai e vai para o login.
  const verificar = useCallback(() => {
    if (saindo.current) return;
    const agoraMs = Date.now();
    // Vale o uso mais recente entre as abas.
    const ultimoUso = Math.max(ultimaAtividade.current, lerUltimoUso(armazenamentoLocal()));
    const estado = estadoInatividade({ ultimaAtividadeMs: ultimoUso, agoraMs });
    if (estado === 'travar') {
      saindo.current = true;
      setSegundosAviso(null);
      sairPorOciosidade().catch(() => { saindo.current = false; });
      return;
    }
    if (estado === 'aviso') {
      const restante = tempoRestanteMs({ ultimaAtividadeMs: ultimoUso, agoraMs });
      setSegundosAviso(segundosDoAviso(restante));
      return;
    }
    setSegundosAviso(null);
  }, [sairPorOciosidade]);

  const continuarUsando = useCallback(() => {
    const agora = Date.now();
    ultimaAtividade.current = agora;
    ultimaGravacao.current = agora;
    gravarUltimoUso(armazenamentoLocal(), agora);
    setSegundosAviso(null);
  }, []);

  useEffect(() => {
    if (!ativa) {
      setSegundosAviso(null);
      return undefined;
    }
    // Começa a contar agora, com o carimbo de hoje.
    saindo.current = false;
    const inicio = Date.now();
    ultimaAtividade.current = inicio;
    ultimaGravacao.current = inicio;
    gravarUltimoUso(armazenamentoLocal(), inicio);
    const registrarUso = () => {
      const agora = Date.now();
      ultimaAtividade.current = agora;
      if (agora - ultimaGravacao.current >= GRAVACAO_DO_USO_MIN_MS) {
        ultimaGravacao.current = agora;
        gravarUltimoUso(armazenamentoLocal(), agora);
      }
      setSegundosAviso(null);
    };
    EVENTOS_DE_USO.forEach((nome) => window.addEventListener(nome, registrarUso, { capture: true, passive: true }));
    // Voltar à aba ou à janela: verifica na hora, antes de mostrar a tela.
    const aoVoltar = () => { if (document.visibilityState === 'visible') verificar(); };
    document.addEventListener('visibilitychange', aoVoltar);
    window.addEventListener('focus', verificar);
    const id = setInterval(verificar, INTERVALO_VERIFICACAO_MS);
    return () => {
      EVENTOS_DE_USO.forEach((nome) => window.removeEventListener(nome, registrarUso, { capture: true }));
      document.removeEventListener('visibilitychange', aoVoltar);
      window.removeEventListener('focus', verificar);
      clearInterval(id);
    };
  }, [ativa, verificar]);

  const avisoVisivel = ativa && segundosAviso !== null;

  return (
    <>
      <div>
        {children}
      </div>
      {avisoVisivel && (
        // O anúncio (role=alert) lê o aviso uma vez, quando aparece. A contagem visível fica fora da
        // leitura (aria-hidden), para não ser anunciada a cada segundo.
        <div className="trava-aviso" role="alert">
          <p>
            <strong>{TEXTO_AVISO.titulo}</strong>
            <br />
            O sistema trava em{' '}
            <span aria-hidden="true" className="num">{formatarMinSeg(segundosAviso)}</span>
            <span className="sr-only">menos de um minuto</span>
            {' '}por falta de uso. Salve o que estiver digitando.
          </p>
          <button type="button" className="btn btn-primary btn-lg" onClick={continuarUsando}>
            {TEXTO_AVISO.botao}
          </button>
        </div>
      )}
    </>
  );
}
