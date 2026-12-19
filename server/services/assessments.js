import { tx } from '../db.js';
import { AppError, assertValid, notFound } from './errors.js';
import { validateAssessment, validateMeasurementType } from '../../shared/domain/validation.js';

export function listMeasurementTypes(db, { includeInactive = false } = {}) {
  return db.prepare(`SELECT * FROM measurement_types ${includeInactive ? '' : 'WHERE active = 1'} ORDER BY position, id`).all()
    .map((t) => ({ ...t, active: !!t.active }));
}

export function createMeasurementType(db, data) {
  const t = { name: String(data.name ?? '').trim(), unit: String(data.unit ?? '').trim() };
  assertValid(validateMeasurementType(t));
  const dup = db.prepare('SELECT id FROM measurement_types WHERE lower(name) = lower(?)').get(t.name);
  if (dup) throw new AppError(409, 'Já existe uma medida com esse nome.', { errors: { name: 'Já existe uma medida com esse nome.' } });
  const pos = db.prepare('SELECT COALESCE(MAX(position), 0) + 1 AS p FROM measurement_types').get().p;
  const { lastInsertRowid } = db.prepare('INSERT INTO measurement_types (name, unit, position) VALUES (?, ?, ?)').run(t.name, t.unit, pos);
  return db.prepare('SELECT * FROM measurement_types WHERE id = ?').get(Number(lastInsertRowid));
}

export function updateMeasurementType(db, id, data) {
  const cur = db.prepare('SELECT * FROM measurement_types WHERE id = ?').get(id);
  if (!cur) throw notFound('Medida');
  const t = { name: String(data.name ?? cur.name).trim(), unit: String(data.unit ?? cur.unit).trim() };
  assertValid(validateMeasurementType(t));
  const active = data.active === undefined ? cur.active : (data.active ? 1 : 0);
  db.prepare('UPDATE measurement_types SET name = ?, unit = ?, active = ? WHERE id = ?').run(t.name, t.unit, active, id);
  return { ...db.prepare('SELECT * FROM measurement_types WHERE id = ?').get(id) };
}

/** Avaliações do aluno com valores indexados pelo id da medida. */
export function listAssessments(db, studentId) {
  const rows = db.prepare('SELECT * FROM assessments WHERE student_id = ? ORDER BY date, id').all(studentId);
  const vals = db.prepare('SELECT measurement_type_id, value FROM assessment_values WHERE assessment_id = ?');
  return rows.map((a) => ({
    ...a,
    values: Object.fromEntries(vals.all(a.id).map((v) => [v.measurement_type_id, v.value])),
  }));
}

function parseValues(values) {
  return Object.entries(values ?? {})
    .filter(([, v]) => v !== '' && v != null)
    .map(([id, v]) => [Number(id), Number(String(v).replace(',', '.'))]);
}

function writeValues(db, assessmentId, values) {
  const typeOk = db.prepare('SELECT id FROM measurement_types WHERE id = ?');
  db.prepare('DELETE FROM assessment_values WHERE assessment_id = ?').run(assessmentId);
  const ins = db.prepare('INSERT INTO assessment_values (assessment_id, measurement_type_id, value) VALUES (?, ?, ?)');
  for (const [tid, v] of parseValues(values)) {
    if (!typeOk.get(tid)) throw new AppError(422, 'Medida inexistente.');
    ins.run(assessmentId, tid, v);
  }
}

export function createAssessment(db, studentId, data) {
  if (!db.prepare('SELECT id FROM students WHERE id = ?').get(studentId)) throw notFound('Aluno');
  assertValid(validateAssessment(data));
  return tx(db, () => {
    const { lastInsertRowid } = db.prepare('INSERT INTO assessments (student_id, date, notes) VALUES (?, ?, ?)')
      .run(studentId, data.date, String(data.notes ?? '').trim());
    const id = Number(lastInsertRowid);
    writeValues(db, id, data.values);
    return listAssessments(db, studentId).find((a) => a.id === id);
  });
}

export function updateAssessment(db, id, data) {
  const cur = db.prepare('SELECT * FROM assessments WHERE id = ?').get(id);
  if (!cur) throw notFound('Avaliação');
  assertValid(validateAssessment(data));
  return tx(db, () => {
    db.prepare('UPDATE assessments SET date = ?, notes = ? WHERE id = ?').run(data.date, String(data.notes ?? '').trim(), id);
    writeValues(db, id, data.values);
    return listAssessments(db, cur.student_id).find((a) => a.id === id);
  });
}
