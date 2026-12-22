// Senha provisória, mostrada uma única vez (W18c). Não vai para toast, URL, histórico nem log: só fica
// na memória deste diálogo. Fechar só libera depois de marcar a caixa; Esc ou X pedem confirmação (T-19.7).
import { useEffect, useId, useRef, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { AdminDialog } from './AdminDialog.jsx';
import { CopyButton } from './AdminCopyButton.jsx';

function SecretCode({ password }) {
  const groups = password.split('-');
  return (
    <p className="admin-secret-box">
      <code className="admin-secret num" translate="no">
        {groups.map((group, index) => (
          <span key={index} className="admin-secret-group">{group}{index < groups.length - 1 ? '-' : ''}</span>
        ))}
      </code>
    </p>
  );
}

function LeaveConfirm({ backRef, onBack, onLeave }) {
  return (
    <>
      <p>Depois de fechar, esta senha não aparece mais. Se precisar, redefina a senha da pessoa.</p>
      <div className="admin-leave-actions">
        <button ref={backRef} type="button" className="btn btn-primary admin-action" onClick={onBack}>Voltar e copiar</button>
        <button type="button" className="btn btn-secondary admin-action" onClick={onLeave}>Já copiei</button>
      </div>
    </>
  );
}

export function TemporarySecretDialog({ name, password, onDone }) {
  const [checked, setChecked] = useState(false);
  const [askingLeave, setAskingLeave] = useState(false);
  const backRef = useRef(null);
  const checkId = useId();

  useEffect(() => {
    if (askingLeave) backRef.current?.focus();
  }, [askingLeave]);

  const requestClose = () => (checked ? onDone() : setAskingLeave(true));

  const footer = askingLeave ? null : (
    <>
      <button type="button" className="btn btn-primary admin-action" aria-disabled={!checked}
        onClick={() => { if (checked) onDone(); }}>
        Fechar
      </button>
      {!checked && <p className="admin-reason">Marque a caixa para fechar.</p>}
    </>
  );

  return (
    <AdminDialog title={askingLeave ? 'Já copiou a senha?' : `Senha provisória de ${name}`} onClose={requestClose} footer={footer}>
      {askingLeave ? (
        <LeaveConfirm backRef={backRef} onBack={() => setAskingLeave(false)} onLeave={onDone} />
      ) : (
        <div className="stack">
          <div className="notice notice-warning">
            <TriangleAlert aria-hidden="true" />
            <div className="grow"><strong>Anote ou copie agora.</strong> Ela aparece só nesta tela.</div>
          </div>
          <p>{name} troca a senha no primeiro acesso.</p>
          <SecretCode password={password} />
          <CopyButton value={password} copyText="Copiar senha" doneText="Copiada ✓" announce="Senha copiada."
            failText="Não deu para copiar. Selecione a senha e anote à mão." />
          <label className="admin-check" htmlFor={checkId}>
            <input id={checkId} type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            <span>Já copiei ou anotei a senha</span>
          </label>
        </div>
      )}
    </AdminDialog>
  );
}
