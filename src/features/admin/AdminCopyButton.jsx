// Botão de copiar do painel: mostra "Copiado" por 2 s e avisa pelo aviso único da tela (toast).
// O aviso nunca traz o valor copiado: senha e número do pedido não aparecem em voz alta nem no toast.
import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useToast } from '../../components/Toast.jsx';

const DONE_MS = 2000;

export function CopyButton({ value, copyText, doneText, announce, failText }) {
  const toast = useToast();
  const [status, setStatus] = useState('idle');

  useEffect(() => {
    if (status !== 'done') return undefined;
    const timer = setTimeout(() => setStatus('idle'), DONE_MS);
    return () => clearTimeout(timer);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus('done');
      toast.success(announce);
    } catch {
      setStatus('failed');
    }
  }

  return (
    <>
      <button type="button" className="btn btn-secondary admin-action" onClick={copy}>
        {status === 'done' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {status === 'done' ? doneText : copyText}
      </button>
      {status === 'failed' && <p className="admin-copy-fail">{failText}</p>}
    </>
  );
}
