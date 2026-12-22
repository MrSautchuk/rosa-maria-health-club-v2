import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';

const ToastContext = createContext(null);
let seq = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const [announcement, setAnnouncement] = useState(null);
  const push = useCallback((message, { type = 'success', action, duration = 4000 } = {}) => {
    const id = ++seq;
    setToasts((t) => [...t.slice(-2), { id, message, type, action }]);
    setTimeout(() => dismiss(id), action ? 7000 : duration);
  }, [dismiss]);
  const api = useMemo(() => ({
    success: (m, o) => push(m, { ...o, type: 'success' }),
    error: (m, o) => push(m, { ...o, type: 'error', duration: 6000 }),
    // Só para o leitor de tela: texto oculto dentro da mesma região aria-live, sem ocupar vaga de aviso.
    announce: (m) => setAnnouncement({ id: ++seq, message: m }),
  }), [push]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {announcement && <span key={announcement.id} className="sr-only">{announcement.message}</span>}
        {toasts.map((t) => (
          // Toque em qualquer parte do aviso fecha; o botão de ação tem prioridade.
          <div key={t.id} className={`toast toast-${t.type}`} onClick={() => dismiss(t.id)}>
            {t.type === 'error' ? <AlertCircle aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
            <span>{t.message}</span>
            {t.action && (
              <button className="btn btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); t.action.onClick(); dismiss(t.id); }}>{t.action.label}</button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
