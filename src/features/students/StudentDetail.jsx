import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { MessageCircle, Pencil, Send, ShieldAlert, UserCheck, UserX } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import { Async, PageHeader, ConfirmDialog, Dialog } from '../../components/ui.jsx';
import { StudentForm } from './StudentForm.jsx';
import { formatarData } from '../../lib/portal-nutri-formato.js';
import { textoDaIdade } from '../../lib/aniversarios.js';
import { SchedulePanel } from './SchedulePanel.jsx';
import { StudentAttendance, StudentExecutions } from './StudentHistory.jsx';
import { HealthPanel } from './HealthPanel.jsx';
import { AnamnesisInviteDialog } from './AnamnesisInviteDialog.jsx';
import { LoadProgressionPanel } from './LoadProgressionPanel.jsx';
import { ProgressShareDialog } from './ProgressShareDialog.jsx';
import { AssessmentsPanel } from '../evolution/AssessmentsPanel.jsx';

const TABS = [
  ['programacao', 'Programação semanal'],
  ['saude', 'Saúde & PAR-Q'],
  ['frequencia', 'Frequência'],
  ['treinos', 'Treinos realizados'],
  ['evolucao', 'Avaliações e evolução'],
  ['dados', 'Dados cadastrais'],
];

export function StudentDetail() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get('aba') ?? 'programacao';
  const state = useApi(`/students/${id}`);
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [confirmInactive, setConfirmInactive] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    if (params.get('enviarAnamnese') === '1' && state.data?.student) {
      setInviteOpen(true);
      const next = new URLSearchParams(params);
      next.delete('enviarAnamnese');
      setParams(next, { replace: true });
    }
  }, [params, setParams, state.data?.student]);

  async function setActive(active) {
    try {
      await api.put(`/students/${id}`, { active });
      toast.success(active ? 'Aluno reativado.' : 'Aluno inativado. O histórico foi mantido.');
      setConfirmInactive(false);
      state.reload({ silent: true });
    } catch (e) { toast.error(e.message); }
  }

  return (
    <Async state={state} rows={6}>
      {({ student, schedules, attendance, executions, exercise_marks = [], restrictions = [], anamnesis_invite = null, anamnesis_renewal = null, assessment_reminder = null, assessment_status = null }) => {
        const activeRestrictions = restrictions.filter((r) => r.active);
        const hasClinicalAlert = activeRestrictions.length > 0 || student.parq_alert;
        const hasHighAlert = student.parq_alert || activeRestrictions.some((r) => r.severity === 'alta');
        const alertParts = [];
        if (activeRestrictions.length > 0) {
          alertParts.push(`${activeRestrictions.length} ${activeRestrictions.length === 1 ? 'restrição' : 'restrições'}`);
        }
        if (student.parq_alert) alertParts.push('PAR-Q atenção');
        return (
        <>
          <PageHeader title={student.name} eyebrow="Ficha do aluno" back={{ to: '/alunos', label: 'Alunos' }}
            subtitle={<span className="row" style={{ gap: 8 }}>
              {student.active ? <span className="tag tag-success">Ativo</span> : <span className="tag">Inativo</span>}
              {hasClinicalAlert && (
                <button
                  type="button"
                  className={`tag ${hasHighAlert ? 'tag-danger' : 'tag-warning'}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setParams({ aba: 'saude' }, { replace: true })}
                >
                  <ShieldAlert aria-hidden="true" />{alertParts.join(' · ')}
                </button>
              )}
              {student.phone && <span className="num muted">· {student.phone}</span>}
            </span>}
            actions={<>
              <button type="button" className="btn btn-secondary" onClick={() => setInviteOpen(true)}><Send aria-hidden="true" />Anamnese do aluno</button>
              <button type="button" className="btn btn-secondary" onClick={() => setShareOpen(true)}><MessageCircle aria-hidden="true" />Resumo WhatsApp</button>
              <button className="btn btn-secondary" onClick={() => setEditing(true)}><Pencil aria-hidden="true" />Editar dados</button>
              {student.active
                ? <button className="btn btn-ghost" onClick={() => setConfirmInactive(true)}><UserX aria-hidden="true" />Inativar</button>
                : <button className="btn btn-ghost" onClick={() => setActive(true)}><UserCheck aria-hidden="true" />Reativar</button>}
            </>} />

          <div className="tabs" role="tablist" aria-label="Seções do aluno" style={{ marginBottom: 24 }}>
            {TABS.map(([key, label]) => (
              <button key={key} role="tab" className="tab" aria-selected={tab === key}
                onClick={() => setParams({ aba: key }, { replace: true })}>{label}</button>
            ))}
          </div>

          <div role="tabpanel">
            {tab === 'programacao' && <SchedulePanel student={student} schedules={schedules} restrictions={activeRestrictions} onChange={() => state.reload({ silent: true })} />}
            {tab === 'saude' && (
              <HealthPanel
                student={student}
                restrictions={restrictions}
                anamnesisInvite={anamnesis_invite}
                anamnesisRenewal={anamnesis_renewal}
                onSendAnamnesis={() => setInviteOpen(true)}
                onChange={() => state.reload({ silent: true })}
              />
            )}
            {tab === 'frequencia' && <StudentAttendance rows={attendance} />}
            {tab === 'treinos' && (
              <div className="stack">
                <LoadProgressionPanel studentId={student.id} />
                <StudentExecutions rows={executions} marks={exercise_marks} />
              </div>
            )}
            {tab === 'evolucao' && (
              <AssessmentsPanel
                studentId={student.id}
                assessmentReminder={assessment_reminder}
                assessmentStatus={assessment_status}
                onReminderChange={() => state.reload({ silent: true })}
              />
            )}
            {tab === 'dados' && (
              <div className="card card-pad stack" style={{ maxWidth: 640 }}>
                <dl className="stack-sm" style={{ margin: 0 }}>
                  <div><dt className="eyebrow">Nome completo</dt><dd style={{ margin: 0 }}>{student.name}</dd></div>
                  <div><dt className="eyebrow">Telefone</dt><dd style={{ margin: 0 }} className="num">{student.phone || '—'}</dd></div>
                  <div><dt className="eyebrow">Data de nascimento</dt><dd style={{ margin: 0 }} className="num">{formatarData(student.birth_date)}</dd></div>
                  <div><dt className="eyebrow">Idade</dt><dd style={{ margin: 0 }} className="num">{textoDaIdade(student.birth_date)}</dd></div>
                  <div><dt className="eyebrow">Observações</dt><dd style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{student.notes || '—'}</dd></div>
                </dl>
                <div><button className="btn btn-secondary" onClick={() => setEditing(true)}><Pencil aria-hidden="true" />Editar dados</button></div>
              </div>
            )}
          </div>

          <Dialog open={editing} onClose={() => setEditing(false)} title="Editar dados do aluno">
            <StudentForm initial={student} submitLabel="Salvar alterações" onCancel={() => setEditing(false)}
              onSubmit={async (v) => {
                await api.put(`/students/${id}`, v);
                toast.success('Dados atualizados.');
                setEditing(false);
                state.reload({ silent: true });
              }} />
          </Dialog>

          <AnamnesisInviteDialog
            open={inviteOpen}
            student={student}
            onClose={() => setInviteOpen(false)}
            onCreated={() => state.reload({ silent: true })}
          />

          <ProgressShareDialog
            open={shareOpen}
            student={student}
            attendance={attendance}
            onClose={() => setShareOpen(false)}
          />

          <ConfirmDialog open={confirmInactive} title="Inativar aluno?" danger confirmLabel="Inativar aluno"
            message={<>
              <p>{student.name} sairá da agenda a partir de hoje.</p>
              <p className="muted">Frequência, treinos realizados e avaliações continuam guardados. Você pode reativar quando quiser.</p>
            </>}
            onCancel={() => setConfirmInactive(false)} onConfirm={() => setActive(false)} />
        </>
        );
      }}
    </Async>
  );
}
