// Diálogo do painel: montado = aberto. Foco vai para o elemento escolhido, volta a quem abriu ao fechar,
// e Esc chama onClose (quem decide se pode fechar, por exemplo a senha provisória).
import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

const FIRST_FIELD = '.dialog-body input:not([disabled]), .dialog-body select:not([disabled]), .dialog-body button:not([aria-disabled="true"])';

export function AdminDialog({ title, onClose, initialFocusRef, footer, children }) {
  const ref = useRef(null);
  const opener = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    opener.current = document.activeElement;
    dialog.showModal();
    (initialFocusRef?.current ?? dialog.querySelector(FIRST_FIELD))?.focus();
    return () => {
      if (dialog.open) dialog.close();
      opener.current?.focus?.();
    };
  }, [initialFocusRef]);

  // Esc duplo no Chrome fecha o diálogo mesmo com preventDefault: se ele ainda está montado, reabre.
  function reopenIfMounted() {
    const dialog = ref.current;
    if (dialog?.isConnected && !dialog.open) dialog.showModal();
  }

  return (
    <dialog ref={ref} className="dialog admin-dialog" aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }} onClose={reopenIfMounted}>
      <div className="dialog-head">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="btn btn-ghost btn-icon admin-icon-action" onClick={onClose} aria-label="Fechar">
          <X aria-hidden="true" />
        </button>
      </div>
      <div className="dialog-body">{children}</div>
      {footer && <div className="dialog-foot">{footer}</div>}
    </dialog>
  );
}
