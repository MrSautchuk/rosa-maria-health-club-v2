import { useSyncExternalStore } from 'react';
import { TEXTOS_FAIXA_ATUALIZACAO } from '../lib/atualizacao-app.js';

const ESTILO_FAIXA = {
  position: 'fixed',
  left: '12px',
  right: '12px',
  bottom: '12px',
  zIndex: 1000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
  maxWidth: '560px',
  margin: '0 auto',
  padding: '10px 14px',
  borderRadius: '10px',
  border: '1px solid var(--gold, #d4af62)',
  background: 'var(--graphite, #18181b)',
  color: 'var(--text, #f4f1ea)',
  fontSize: '0.9375rem',
};

const ESTILO_BOTAO = {
  minHeight: '44px',
  minWidth: '44px',
  padding: '8px 16px',
  borderRadius: '8px',
  border: '1px solid var(--gold, #d4af62)',
  background: 'var(--gold, #d4af62)',
  color: 'var(--on-gold, #11100c)',
  fontWeight: 700,
  cursor: 'pointer',
};

/** Faixa discreta quando há versão nova e marcações não enviadas (só recarrega ao toque). Fora do ErrorBoundary. */
export function AvisoAtualizacao({ atualizacao }) {
  const visivel = useSyncExternalStore(
    (fn) => atualizacao.assinar(fn),
    () => atualizacao.faixaVisivel(),
  );
  if (!visivel) return null;
  return (
    <div role="status" style={ESTILO_FAIXA}>
      <span>{TEXTOS_FAIXA_ATUALIZACAO.texto}</span>
      <button type="button" style={ESTILO_BOTAO} onClick={() => atualizacao.pedirAtualizacao()}>
        {TEXTOS_FAIXA_ATUALIZACAO.botao}
      </button>
    </div>
  );
}
