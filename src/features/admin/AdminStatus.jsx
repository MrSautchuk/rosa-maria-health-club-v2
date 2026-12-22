// Estados do painel: aviso de falha (T-00.2, T-18.4), carregamento, etiqueta de estado da pessoa e botão de detalhe.
import { AlertCircle, Clock, KeyRound, Lock, UserCheck, UserX } from 'lucide-react';
import { Loading } from '../../components/ui.jsx';
import { failureMessage } from './admin-rules.js';
import { stateLabel } from './admin-format.js';

/** Aviso de falha: texto, código e, quando cabe, "Tentar de novo". Cor nunca é o único sinal. */
export function ErrorNotice({ failure, onRetry }) {
  return (
    <div className="notice notice-danger admin-error" role="alert">
      <AlertCircle aria-hidden="true" />
      <div className="grow stack-sm">
        <span>{failure.message}</span>
        {failure.code && <span className="num">Cód. de erro {failure.code}</span>}
        {onRetry && (
          <div><button type="button" className="btn btn-secondary admin-action" onClick={onRetry}>Tentar de novo</button></div>
        )}
      </div>
    </div>
  );
}

/** Falha ao carregar uma área (T-00.2). Sem "Tentar de novo" quando é falta de acesso. */
export function LoadError({ error, onRetry, fallback = 'Não deu para carregar esta parte.' }) {
  const failure = failureMessage(error, fallback);
  return <ErrorNotice failure={failure} onRetry={error?.status === 403 ? undefined : onRetry} />;
}

/** Carregando (esqueleto), falha, ou o conteúdo. Com dados já na tela, mantém os dados. */
export function AdminAsync({ state, rows = 5, children }) {
  if (state.loading && !state.data) return <Loading rows={rows} label="Carregando…" />;
  if (state.error && !state.data) return <LoadError error={state.error} onRetry={state.reload} />;
  if (!state.data) return null;
  return children(state.data);
}

const STATE_TAG = {
  ativo: { cls: 'tag-success', Icon: UserCheck },
  bloqueado: { cls: 'tag-danger', Icon: Lock },
  troca_pendente: { cls: 'tag-warning', Icon: KeyRound },
  inativo: { cls: 'tag-outline', Icon: UserX },
};

/** Estado da pessoa (T-19.2): ícone e texto, nunca só cor. */
export function UserStateTag({ state }) {
  const { cls, Icon } = STATE_TAG[state] ?? STATE_TAG.inativo;
  return <span className={`tag ${cls}`}><Icon aria-hidden="true" />{stateLabel(state)}</span>;
}

/** Valor de saúde que ainda não existe no servidor (backup, sincronização): neutro, sem alarme. */
export function NotYetValue({ text }) {
  return <span className="admin-not-yet"><Clock aria-hidden="true" />{text}</span>;
}

/** Botão "Ver detalhes" / "Esconder detalhes" com aria-expanded e aria-controls. */
export function DetailToggle({ open, controlsId, subject, onToggle }) {
  const text = open ? 'Esconder detalhes' : 'Ver detalhes';
  return (
    <button type="button" className="btn btn-secondary admin-action" aria-expanded={open}
      aria-controls={controlsId} aria-label={`${text} ${subject}`} onClick={onToggle}>
      {text}
    </button>
  );
}
