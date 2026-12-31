// Exclusão de aluno pelo superuser (decisão do Allan, 22/12/2026). Só o superuser apaga: a personal só inativa.
// Apaga tudo o que está ligado ao aluno numa transação (tabelas, avisos, conflitos de sincronização), grava a
// trilha sem nome nem dado de saúde (só o id e as contagens) e, depois do COMMIT, remove as fotos do disco.
// Irreversível. As cópias já enviadas ao backup (R2) não são tocadas por aqui.
import fs from 'node:fs';
import path from 'node:path';
import { tx } from '../db.js';
import { AppError, notFound } from './errors.js';
import { foldName, namesMatch } from '../../shared/domain/confirm-name.js';
import { writeAudit } from './admin-logs.js';

const NAME_MISMATCH = 'Digite o nome do aluno exatamente como aparece para confirmar.';
const MAX_SEARCH = 120;

// Marcas de placeholder para listas de ids (IN (?, ?, ...)). Lista vazia vira IN () e não casa nada.
const marks = (list) => list.map(() => '?').join(',');

// Pasta das fotos de um aluno. O ADR-0014 só fixa uploads/alunos/ ("a implementar"); a subpasta <id>/ é escolha
// desta exclusão. Hoje nenhum código grava foto de aluno: se a gravação usar outro caminho, ela não será apagada aqui.
export const studentPhotoDir = (uploadsDir, id) => path.join(uploadsDir, 'alunos', String(id));

function countFiles(dir) {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) total += 1;
    }
  };
  walk(dir);
  return total;
}

/**
 * Lista enxuta para a tela de exclusão: só id, nome e se está ativo (sem telefone, anamnese nem agenda).
 * A busca é feita aqui, sem acento e sem diferença de maiúsculas (o LIKE do SQLite não faz isso).
 * @returns {{ items: Array<{ id: number, name: string, active: boolean }> }}
 */
export function listStudentsForAdmin(db, busca = '') {
  const termo = foldName(String(busca ?? '').slice(0, MAX_SEARCH));
  const rows = db.prepare('SELECT id, name, active FROM students ORDER BY name COLLATE NOCASE').all()
    .map((row) => ({ id: row.id, name: row.name, active: row.active === 1 }));
  const items = termo ? rows.filter((row) => foldName(row.name).includes(termo)) : rows;
  return { items };
}

/** Ids ligados ao aluno que precisam ser conhecidos antes de apagar (atendimentos, avaliações, marcações, conflitos). */
function linkedIds(db, id) {
  const col = (sql, ...args) => db.prepare(sql).all(...args).map((row) => row.v);
  const appointments = col('SELECT id AS v FROM appointments WHERE student_id = ?', id);
  const assessments = col('SELECT id AS v FROM assessments WHERE student_id = ?', id);
  const assessUids = col('SELECT uid AS v FROM assessments WHERE student_id = ? AND uid IS NOT NULL', id);
  const marksUids = col('SELECT uid AS v FROM exercise_marks WHERE student_id = ?', id);
  const schedules = col('SELECT id AS v FROM schedules WHERE student_id = ?', id);
  const apptTexts = appointments.map(String);
  const assessTexts = [...assessments.map(String), ...assessUids];
  const conflicts = col(`SELECT id AS v FROM sync_conflicts WHERE
      (entity_type = 'appointment' AND entity_id IN (${marks(apptTexts)}))
   OR (entity_type = 'assessment' AND entity_id IN (${marks(assessTexts)}))
   OR (entity_type = 'exercise_mark' AND entity_id IN (${marks(marksUids)}))`,
  ...apptTexts, ...assessTexts, ...marksUids);
  return { appointments, assessments, marksUids, schedules, conflicts };
}

/**
 * Exclui o aluno e tudo o que é dele. Devolve as contagens do que foi apagado.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {{ actor: object, uploadsDir?: string }} ctx actor = quem excluiu (id, username, role_code, ip)
 * @param {number} id
 * @param {unknown} confirmacao o nome digitado pelo superuser (conferido aqui, não só na tela)
 */
export function deleteStudentForAdmin(db, { actor = {}, uploadsDir } = {}, id, confirmacao) {
  const student = db.prepare('SELECT id, name FROM students WHERE id = ?').get(id);
  if (!student) throw notFound('Aluno');
  if (!namesMatch(confirmacao, student.name)) {
    throw new AppError(422, NAME_MISMATCH, { errors: { confirmacao: NAME_MISMATCH } });
  }

  const photoDir = uploadsDir ? studentPhotoDir(uploadsDir, id) : null;
  const photosFound = photoDir ? countFiles(photoDir) : 0;

  const counts = tx(db, () => {
    const ids = linkedIds(db, id);
    const appt = marks(ids.appointments);
    const assess = marks(ids.assessments);
    const count = (sql, ...args) => db.prepare(sql).run(...args).changes;
    const n = {};

    // 1) Avisos ligados ao aluno: o aviso de falta leva o nome dele no texto, então vai junto (inclusive resolvido).
    const conflictTexts = ids.conflicts.map(String);
    n.avisos = count(`DELETE FROM notifications WHERE
        (ref_type = 'appointment' AND ref_id IN (${marks(ids.appointments.map(String))}))
     OR (ref_type = 'conflict' AND ref_id IN (${marks(conflictTexts)}))`,
    ...ids.appointments.map(String), ...conflictTexts);
    // 2) Conflitos de sincronização (as operações do sync ficam: são a idempotência do envio).
    n.conflitos = count(`DELETE FROM sync_conflicts WHERE id IN (${marks(ids.conflicts)})`, ...ids.conflicts);
    // 3) Marcações, execuções e feedback.
    n.marcacoes_exercicio = count('DELETE FROM exercise_marks WHERE student_id = ?', id);
    n.execucoes = count('DELETE FROM executions WHERE student_id = ?', id);
    n.itens_execucao = count(`DELETE FROM execution_items WHERE appointment_id IN (${appt})`, ...ids.appointments);
    n.ajustes_atendimento = count(`DELETE FROM appointment_item_overrides WHERE appointment_id IN (${appt})`, ...ids.appointments);
    n.feedbacks = count('DELETE FROM session_feedback WHERE student_id = ?', id);
    // 4) Atendimentos (antes da programação, que eles referenciam).
    count(`UPDATE appointments SET origin_appointment_id = NULL WHERE origin_appointment_id IN (${appt})`, ...ids.appointments);
    n.atendimentos = count('DELETE FROM appointments WHERE student_id = ?', id);
    // 5) Programação: blocos da programação primeiro, depois a programação (contada).
    count(`DELETE FROM schedule_blocks WHERE schedule_id IN (${marks(ids.schedules)})`, ...ids.schedules);
    n.programacoes = count('DELETE FROM schedules WHERE student_id = ?', id);
    // 6) Avaliações físicas.
    n.valores_avaliacao = count(`DELETE FROM assessment_values WHERE assessment_id IN (${assess})`, ...ids.assessments);
    n.avaliacoes = count('DELETE FROM assessments WHERE student_id = ?', id);
    // 7) Restrições, convites de anamnese e o próprio cadastro.
    n.restricoes = count('DELETE FROM student_restrictions WHERE student_id = ?', id);
    n.convites_anamnese = count('DELETE FROM anamnesis_invites WHERE student_id = ?', id);
    // Registro de fotos enviadas ao backup: só o controle local. O arquivo no R2 não é apagado aqui.
    n.fotos_no_backup = count("DELETE FROM backup_photos WHERE rel_path LIKE ?", `${id}/%`);
    count('DELETE FROM students WHERE id = ?', id);

    writeAudit(db, {
      actor,
      action: 'aluno_excluido',
      target_type: 'aluno',
      target_id: String(id),
      detail: Object.entries({ ...n, fotos: photosFound }).map(([k, v]) => `${k}: ${v}`).join(', '),
    });
    return { ...n, fotos: photosFound };
  });

  // Fotos do disco só depois do COMMIT: se a transação falhar, nenhum arquivo some sem o banco acompanhar.
  let fotosNaoRemovidas = 0;
  if (photoDir && photosFound > 0) {
    try {
      fs.rmSync(photoDir, { recursive: true, force: true });
    } catch {
      fotosNaoRemovidas = countFiles(photoDir);
    }
  }
  return { deleted: true, removed: counts, fotos_nao_removidas: fotosNaoRemovidas };
}
