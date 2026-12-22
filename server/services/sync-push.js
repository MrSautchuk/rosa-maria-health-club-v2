// Envio do celular (ADR-0002 §2, §5, §6, §7, §8; openapi POST /sync/push). Um lote é uma transação.
// Idempotente pelo op_uid (tabela sync_ops). Toda operação recebe resultado final: applied, conflict ou
// rejected. Falha de formato recusa o lote inteiro (SYNC-201) antes de gravar qualquer coisa.
import { tx, nowIso } from '../db.js';
import { AppError } from './errors.js';
import { markExercise, undoExerciseMark } from './exercise-marks.js';
import { createAssessment } from './assessments.js';
import { canChangeAttendance } from '../../shared/domain/attendance.js';
import { recordConflict } from './sync-conflicts-hook.js';
import { SYNC_FORMAT } from './sync-snapshot.js';

export const MAX_OPS_PER_BATCH = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POSITIVE_INT = (n) => Number.isInteger(n) && n > 0;
const STATUSES = ['pendente', 'presente', 'falta'];

// Campos obrigatórios de cada tipo (ADR-0002 §2). Formato fora daqui = lote recusado.
const VALIDATORS = {
  'attendance.set': (op) => POSITIVE_INT(op.payload.appointment_id) && STATUSES.includes(op.payload.status)
    && Number.isInteger(op.base_version) && op.base_version >= 0,
  'exercise_mark.set': (op) => UUID.test(String(op.payload.mark_uid ?? ''))
    && POSITIVE_INT(op.payload.appointment_id) && POSITIVE_INT(op.payload.block_id)
    && POSITIVE_INT(op.payload.exercise_id) && Number.isInteger(op.payload.position) && op.payload.position >= 0,
  'exercise_mark.undo': (op) => UUID.test(String(op.payload.mark_uid ?? '')),
  'assessment.create': (op) => UUID.test(String(op.payload.assessment_uid ?? ''))
    && POSITIVE_INT(op.payload.student_id) && typeof op.payload.date === 'string'
    && op.payload.values !== null && typeof op.payload.values === 'object',
};

const formatError = () => new AppError(400, 'Este celular está com uma versão diferente do computador e não conseguiu enviar as marcações.', { code: 'SYNC-201' });

// Confere o lote inteiro antes de qualquer gravação: um formato ruim derruba tudo (ADR-0002 §2).
function validateBatch(ops) {
  if (!Array.isArray(ops) || ops.length < 1 || ops.length > MAX_OPS_PER_BATCH) throw formatError();
  for (const op of ops) {
    const ok = op && typeof op === 'object' && UUID.test(String(op.op_uid ?? ''))
      && Number.isInteger(op.format) && op.format >= 1 && op.format <= SYNC_FORMAT
      && Object.hasOwn(VALIDATORS, op.kind) && op.payload && typeof op.payload === 'object'
      && VALIDATORS[op.kind](op);
    if (!ok) throw formatError();
  }
  return ops;
}

const rejected = (code) => ({ result: 'rejected', error_code: code, target_type: null, target_id: null });

function findAppointment(db, id) {
  return db.prepare(`SELECT a.*, st.active AS student_active FROM appointments a
    JOIN students st ON st.id = a.student_id WHERE a.id = ?`).get(id);
}

// Erro de regra que sobrou depois das conferências (ex.: treino mudou): vira rejeição, sem gravar nada.
function ruleRejection(err, code) {
  if (err instanceof AppError && err.status >= 400 && err.status < 500) return rejected(code);
  throw err;
}

// Presença (ADR-0002 §6). Mesmo atendimento: aplica se a versão bate ou se a última mudança foi deste celular.
// Senão é conflito: vale a mudança mais recente (relógio do celular × computador); empate vale o computador.
function handleAttendance(db, device, op) {
  const { appointment_id: id, status } = op.payload;
  const appt = findAppointment(db, id);
  if (!appt) return rejected('SYNC-202');
  if (!appt.student_active) return rejected('SYNC-203');
  const target = { target_type: 'appointment', target_id: appt.id };
  if (appt.attendance === status) return { result: 'applied', ...target };
  const hasChild = !!db.prepare('SELECT 1 FROM appointments WHERE origin_appointment_id = ?').get(appt.id);
  const check = canChangeAttendance(appt, status, hasChild);
  const deviceAt = Date.parse(op.created_at);
  const serverAt = appt.attendance_at ? Date.parse(appt.attendance_at) : 0;
  const sameDevice = op.base_version === appt.version || appt.attendance_changed_by === device.id;
  if (sameDevice && check.ok) {
    applyAttendance(db, device, appt, status, op.created_at);
    return { result: 'applied', ...target };
  }
  // RN-01: a regra que decide se a mudança do celular vale (falta com remarcação não vira presença) fica no check.
  const deviceWins = check.ok && deviceAt > serverAt;
  // A gravação do conflito espera o registro da operação em sync_ops (FK sync_conflicts.op_uid): processOne grava.
  const pendingConflict = {
    kind: 'attendance',
    rule: check.ok ? 'latest_wins' : 'absence_rescheduled',
    appointment_id: appt.id,
    op_uid: op.op_uid,
    device: device.name,
    device_id: device.id,
    server: {
      attendance: appt.attendance,
      version: appt.version,
      at: appt.attendance_at,
      changed_by: appt.attendance_changed_by,
    },
    device_value: { attendance: status, at: op.created_at, base_version: op.base_version },
    winner: deviceWins ? 'device' : 'computer',
    reason: check.ok ? 'mudança mais recente' : check.error,
  };
  if (deviceWins) applyAttendance(db, device, appt, status, op.created_at);
  return { result: 'conflict', winner: deviceWins ? 'device' : 'computer', ...target, pendingConflict };
}

function applyAttendance(db, device, appt, status, atIso) {
  db.prepare(`UPDATE appointments SET attendance = ?, attendance_at = ?, version = version + 1,
    attendance_changed_by = ? WHERE id = ?`)
    .run(status, status === 'pendente' ? null : atIso, device.id, appt.id);
}

// Marcação de exercício (ADR-0002 §8): o uid é a chave; marcar de novo o mesmo exercício dá applied.
function handleMarkSet(db, device, op) {
  const p = op.payload;
  const appt = findAppointment(db, p.appointment_id);
  if (!appt) return rejected('SYNC-202');
  if (!appt.student_active) return rejected('SYNC-203');
  if (appt.attendance === 'falta') return rejected('SYNC-204');
  try {
    markExercise(db, appt.id, { uid: p.mark_uid, block_id: p.block_id, position: p.position, exercise_id: p.exercise_id }, device.name);
  } catch (err) {
    return ruleRejection(err, 'SYNC-206');
  }
  return { result: 'applied', target_type: 'exercise_mark', target_id: p.mark_uid };
}

function handleMarkUndo(db, device, op) {
  const mark = db.prepare('SELECT appointment_id, undone_at FROM exercise_marks WHERE uid = ?').get(op.payload.mark_uid);
  if (!mark) return rejected('SYNC-202');
  const appt = findAppointment(db, mark.appointment_id);
  if (!mark.undone_at && appt.attendance === 'falta') return rejected('SYNC-204');
  try {
    undoExerciseMark(db, op.payload.mark_uid, device.name);
  } catch (err) {
    return ruleRejection(err, 'SYNC-202');
  }
  return { result: 'applied', target_type: 'exercise_mark', target_id: op.payload.mark_uid };
}

// Avaliação nova (CA-11.7). Medida que não existe mais = SYNC-205.
function handleAssessment(db, device, op) {
  const p = op.payload;
  const student = db.prepare('SELECT active FROM students WHERE id = ?').get(p.student_id);
  if (!student || !student.active) return rejected('SYNC-203');
  const activeTypes = new Set(db.prepare('SELECT id FROM measurement_types WHERE active = 1').all().map((r) => String(r.id)));
  const filled = Object.entries(p.values).filter(([, v]) => v !== '' && v != null);
  if (filled.some(([typeId]) => !activeTypes.has(String(typeId)))) return rejected('SYNC-205');
  try {
    // assessment_uid = chave de idempotência: se o computador já recebeu esta avaliação (POST do mesmo uid), não duplica.
    const created = createAssessment(db, p.student_id, {
      assessment_uid: p.assessment_uid, date: p.date, notes: p.notes ?? '', values: p.values,
    });
    return { result: 'applied', target_type: 'assessment', target_id: created.id };
  } catch (err) {
    return ruleRejection(err, 'SYNC-205');
  }
}

const HANDLERS = {
  'attendance.set': handleAttendance,
  'exercise_mark.set': handleMarkSet,
  'exercise_mark.undo': handleMarkUndo,
  'assessment.create': handleAssessment,
};

// Uma operação: se o op_uid já foi processado, devolve o resultado guardado (duplicate = true, RNF-05).
function processOne(db, device, op) {
  const stored = db.prepare('SELECT response FROM sync_ops WHERE op_uid = ?').get(op.op_uid);
  if (stored) return { ...JSON.parse(stored.response), duplicate: true };
  const { pendingConflict, ...outcome } = HANDLERS[op.kind](db, device, op);
  const response = { op_uid: op.op_uid, duplicate: false, ...outcome };
  db.prepare('INSERT INTO sync_ops (op_uid, device_id, kind, result, response) VALUES (?, ?, ?, ?, ?)')
    .run(op.op_uid, device.id, op.kind, outcome.result, JSON.stringify(response));
  if (pendingConflict) recordConflict(pendingConflict);
  return response;
}

/**
 * Recebe o lote do celular e devolve o resultado de cada operação (PushResult).
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {{ id: string, name: string }} device aparelho autenticado
 * @param {{ ops?: unknown[] }} body
 */
export function pushOps(db, device, body = {}) {
  const ops = validateBatch(body.ops);
  return tx(db, () => {
    const results = ops.map((op) => processOne(db, device, op));
    db.prepare('UPDATE devices SET last_seen_at = ? WHERE id = ?').run(nowIso(), device.id);
    return { server_time: nowIso(), access_code_version: 0, results };
  });
}
