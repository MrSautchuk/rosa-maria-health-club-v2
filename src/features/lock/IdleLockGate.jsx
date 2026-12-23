// Trava por falta de uso no computador (RN-11, ADR-0015 §10, W16). Conta pelo carimbo da última
// interação (Date.now), não por soma de timers: o navegador congela timers em aba escondida e o
// computador pode ficar suspenso. Ao voltar com o limite estourado, trava antes de mostrar a tela.
// Tela travada: cobre o sistema e deixa o conteúdo de baixo montado e inerte (o rascunho não se perde).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../lib/auth.jsx';
import { useMediaQuery } from '../../lib/hooks.js';
import { CONSULTA_MODO_CELULAR } from '../../lib/modo-de-tela.js';
import {
  ehTravaDoComputador, estadoInatividade, formatarMinSeg, segundosDoAviso, tempoRestanteMs,
} from '../../lib/trava-inatividade.js';
import { TelaTravadaComputador } from './TelaTravadaComputador.jsx';

// Interações que contam como uso (o carimbo é atualizado por elas).
const EVENTOS_DE_USO = ['pointerdown', 'keydown', 'wheel'];
const INTERVALO_VERIFICACAO_MS = 1000;

// W16 (T-16.1): textos do aviso antes de travar.
const TEXTO_AVISO = {
  titulo: 'Vai travar por segurança',
  botao: 'Continuar usando',
};

/**
 * @param {{ children: React.ReactNode }} props
 */
export function IdleLockGate({ children }) {
  const { user } = useAuth();
  const modoCelular = useMediaQuery(CONSULTA_MODO_CELULAR);
  const userAgent = globalThis.navigator?.userAgent ?? '';
  const ativa = Boolean(user) && ehTravaDoComputador({ modoCelular, userAgent });

  const ultimaAtividade = useRef(Date.now());
  const [segundosAviso, setSegundosAviso] = useState(null);
  const [travadoAgora, setTravadoAgora] = useState(false);
  const travado = ativa && travadoAgora;

  // Conta pelo carimbo: se o tempo estourou (inclusive depois de suspensão), trava.
  const verificar = useCallback(() => {
    const agoraMs = Date.now();
    const estado = estadoInatividade({ ultimaAtividadeMs: ultimaAtividade.current, agoraMs });
    if (estado === 'travar') {
      setSegundosAviso(null);
      setTravadoAgora(true);
      return;
    }
    if (estado === 'aviso') {
      const restante = tempoRestanteMs({ ultimaAtividadeMs: ultimaAtividade.current, agoraMs });
      setSegundosAviso(segundosDoAviso(restante));
      return;
    }
    setSegundosAviso(null);
  }, []);

  const continuarUsando = useCallback(() => {
    ultimaAtividade.current = Date.now();
    setSegundosAviso(null);
  }, []);

  const aoDesbloquear = useCallback(() => {
    ultimaAtividade.current = Date.now();
    setSegundosAviso(null);
    setTravadoAgora(false);
  }, []);

  useEffect(() => {
    if (!ativa) {
      setSegundosAviso(null);
      return undefined;
    }
    // Começa a contar agora, com o carimbo de hoje.
    ultimaAtividade.current = Date.now();
    const registrarUso = () => {
      ultimaAtividade.current = Date.now();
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

  // Quando a trava deixa de valer (ex.: a janela ficou estreita e virou modo celular), some junto.
  useEffect(() => {
    if (!ativa) setTravadoAgora(false);
  }, [ativa]);

  const avisoVisivel = ativa && !travado && segundosAviso !== null;

  return (
    <>
      <div inert={travado ? '' : undefined} aria-hidden={travado ? 'true' : undefined}>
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
            {' '}por falta de uso. O que você digitou fica guardado.
          </p>
          <button type="button" className="btn btn-primary btn-lg" onClick={continuarUsando}>
            {TEXTO_AVISO.botao}
          </button>
        </div>
      )}
      {travado && <TelaTravadaComputador onDesbloqueado={aoDesbloquear} />}
    </>
  );
}
