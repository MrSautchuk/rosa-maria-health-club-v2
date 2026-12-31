// Diálogo de exclusão com digitação (estilo "apagar repositório"): explica a consequência e só libera
// o botão de excluir quando a pessoa digita o nome exato. Montado = aberto (como AdminDialog).
// Foco vai para o campo; Esc e "Voltar" cancelam; o botão fica desligado (disabled) até bater.
import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { namesMatch } from '../../shared/domain/confirm-name.js';

export function TypeToConfirmDialog({
  title,
  consequence,
  expected,
  fieldLabel,
  confirmLabel,
  busyLabel = 'Excluindo…',
  cancelLabel = 'Voltar',
  busy = false,
  error = null,
  onConfirm,
  onCancel,
}) {
  const ref = useRef(null);
  const inputRef = useRef(null);
  const opener = useRef(null);
  const [typed, setTyped] = useState('');
  const titleId = useId();
  const consequenceId = useId();
  const inputId = useId();
  const hintId = useId();
  const matches = namesMatch(typed, expected);

  useEffect(() => {
    const dialog = ref.current;
    opener.current = document.activeElement;
    dialog.showModal();
    inputRef.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      opener.current?.focus?.();
    };
  }, []);

  // Esc duplo no Chrome fecha o diálogo mesmo com preventDefault: se ele ainda está montado, reabre.
  function reopenIfMounted() {
    const dialog = ref.current;
    if (dialog?.isConnected && !dialog.open) dialog.showModal();
  }

  function submit(event) {
    event.preventDefault();
    if (matches && !busy) onConfirm();
  }

  return (
    <dialog ref={ref} className="dialog" role="alertdialog" aria-labelledby={titleId} aria-describedby={consequenceId}
      onCancel={(event) => { event.preventDefault(); onCancel(); }} onClose={reopenIfMounted}>
      <form onSubmit={submit}>
        <div className="dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onCancel} aria-label="Fechar">
            <X aria-hidden="true" />
          </button>
        </div>
        <div className="dialog-body stack">
          <p id={consequenceId}>{consequence}</p>
          {error}
          <div className="field">
            <label className="field-label" htmlFor={inputId}>{fieldLabel}</label>
            <input id={inputId} ref={inputRef} className="input" type="text" value={typed}
              autoComplete="off" autoCapitalize="none" spellCheck={false}
              aria-describedby={hintId} onChange={(event) => setTyped(event.target.value)} />
            <span className="field-hint" id={hintId}>
              Para liberar o botão, escreva <strong>{expected}</strong>. Maiúsculas e acentos não contam.
            </span>
          </div>
        </div>
        <div className="dialog-foot">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>{cancelLabel}</button>
          <button type="submit" className="btn btn-danger" disabled={!matches || busy}>
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
