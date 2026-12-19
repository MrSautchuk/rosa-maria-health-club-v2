import { useEffect, useState } from 'react';
import { Users, CopyPlus } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import { Dialog, Field } from '../../components/ui.jsx';
import { WEEKDAYS } from '../../../shared/domain/time.js';
import { copyName } from '../../../shared/domain/blocks.js';

/**
 * Regra crítica: alterar um treino em uso exige escolha explícita entre
 * (1) atualizar para todos os alunos ou (2) salvar como cópia independente.
 */
export function BlockInUseDialog({ info, blockId, originalName, payload, onClose, onUpdated, onCopied }) {
  const [mode, setMode] = useState(null);
  const [name, setName] = useState('');
  const [reassign, setReassign] = useState([]);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (info) {
      setMode(null);
      setName(payload?.name && payload.name !== originalName ? payload.name : copyName(originalName ?? payload?.name ?? ''));
      setReassign([]);
    }
  }, [info]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!info) return <Dialog open={false} />;
  const students = info.students ?? [];

  async function updateAll() {
    setBusy(true);
    try {
      await api.put(`/blocks/${blockId}`, { ...payload, apply_to_all: true });
      toast.success(`Treino atualizado para ${students.length} aluno(s). Treinos já realizados mantêm o registro original.`);
      onUpdated();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }

  async function saveCopy() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const copy = await api.post(`/blocks/${blockId}/copy`, { ...payload, name: name.trim(), reassign_schedule_ids: reassign });
      toast.success(`Cópia "${copy.name}" criada. O treino original não foi alterado.`);
      onCopied(copy);
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }

  const toggle = (sid) => setReassign((r) => (r.includes(sid) ? r.filter((x) => x !== sid) : [...r, sid]));

  return (
    <Dialog open onClose={onClose} wide title="Este treino está na programação de alunos"
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
        {mode === 'copy' && <button className="btn btn-primary" onClick={saveCopy} disabled={busy || !name.trim()}>Criar cópia</button>}
        {mode === 'all' && <button className="btn btn-primary" onClick={updateAll} disabled={busy}>Atualizar para todos</button>}
      </>}>
      <div className="stack">
        <p>
          <strong>{originalName}</strong> é usado por: {students.map((s) => s.name).join(', ')}. Como você quer aplicar as alterações?
        </p>
        <div className="stack-sm" role="radiogroup" aria-label="Como aplicar a alteração">
          <label className={`choice-card ${mode === 'all' ? 'selected' : ''}`}>
            <input type="radio" name="mode" checked={mode === 'all'} onChange={() => setMode('all')} />
            <span>
              <span className="choice-title"><Users size={16} aria-hidden="true" />Atualizar o treino para todos os alunos</span>
              <span className="choice-desc small muted">A programação futura de todos passa a usar a nova versão. Treinos já realizados não mudam.</span>
            </span>
          </label>
          <label className={`choice-card ${mode === 'copy' ? 'selected' : ''}`}>
            <input type="radio" name="mode" checked={mode === 'copy'} onChange={() => setMode('copy')} />
            <span>
              <span className="choice-title"><CopyPlus size={16} aria-hidden="true" />Criar uma cópia independente</span>
              <span className="choice-desc small muted">O treino original continua igual para todos. Você escolhe quem passa a usar a cópia.</span>
            </span>
          </label>
        </div>
        {mode === 'copy' && (
          <div className="stack">
            <Field label="Nome da cópia">{(a) => <input className="input" {...a} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
            <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="field-label">Usar a cópia na programação de <span className="opt">(opcional)</span></legend>
              {info.usage.map((u) => (
                <label key={u.schedule_id} className="check">
                  <input type="checkbox" checked={reassign.includes(u.schedule_id)} onChange={() => toggle(u.schedule_id)} />
                  {u.student_name} — {WEEKDAYS[u.weekday]} às {u.start_time}
                </label>
              ))}
              <span className="field-hint">Os não marcados continuam com o treino original.</span>
            </fieldset>
          </div>
        )}
      </div>
    </Dialog>
  );
}
