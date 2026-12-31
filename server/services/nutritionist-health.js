// Ficha de saúde somente leitura para a nutricionista (portal da nutricionista, F1, decisão D3, 31/12/2026).
// Mostra identificação, avaliações com medidas, anamnese/PAR-Q e restrições físicas. Não mostra notas livres da
// personal, fotos, treinos, agenda nem execuções: cada campo sai de uma lista explícita, para nada novo vazar sem revisão.
// Cada leitura grava na trilha só o id do aluno (decisão D14: nunca valores).
import { notFound } from './errors.js';
import { writeAudit } from './admin-logs.js';
import { listAssessments, listMeasurementTypes } from './assessments.js';
import { getAnamnesisSchema, listStudentRestrictions } from './health.js';
import { normalizeAnamnesis, parqPositiveCount, hasParqAlert, PARQ_QUESTIONS } from '../../shared/domain/health.js';

const IDENTITY_SQL = 'SELECT id, internal_code, name, phone, birth_date, active, extra FROM students WHERE id = ?';

const identityOf = (row) => ({
  id: row.id,
  internal_code: row.internal_code,
  name: row.name,
  phone: row.phone,
  birth_date: row.birth_date ?? null,
  active: row.active === 1,
});

// Anamnese e PAR-Q do campo "extra" do aluno. Sem os campos de renovação (são da personal).
function anamnesisOf(extraJson) {
  let extra;
  try { extra = JSON.parse(extraJson || '{}'); } catch { extra = {}; }
  const anamnesis = normalizeAnamnesis(extra.anamnesis);
  return {
    parq: anamnesis.parq,
    parq_date: anamnesis.parq_date,
    parq_positive_count: parqPositiveCount(anamnesis),
    parq_alert: hasParqAlert(anamnesis),
    medical_clearance: anamnesis.medical_clearance,
    goals: anamnesis.goals,
    medications: anamnesis.medications,
    surgeries: anamnesis.surgeries,
    clinical_notes: anamnesis.clinical_notes,
    answers: anamnesis.answers,
  };
}

// A avaliação traz notas e uid da personal: ficam de fora. Só data e valores por medida.
const assessmentOf = (a) => ({ id: a.id, date: a.date, values: a.values });

// Restrição: sem o campo de notas livres (decisão D3). Exercícios contraindicados entram só pelo nome.
const restrictionOf = (r) => ({
  id: r.id,
  title: r.title,
  region: r.region,
  severity: r.severity,
  active: r.active,
  contraindicated_exercises: r.contraindicated_exercises,
});

const measurementOf = (t) => ({ id: t.id, name: t.name, unit: t.unit, active: t.active });

/**
 * Ficha somente leitura do aluno. 404 se não existe. A auditoria é gravada só depois de achar o aluno.
 * @returns {object} identificação, avaliações, medidas, anamnese, rótulos e restrições
 */
export function readStudentHealth(db, actor, studentId) {
  const row = db.prepare(IDENTITY_SQL).get(studentId);
  if (!row) throw notFound('Aluno');
  const ficha = {
    student: identityOf(row),
    assessments: listAssessments(db, studentId).map(assessmentOf),
    measurement_types: listMeasurementTypes(db, { includeInactive: true }).map(measurementOf),
    anamnesis: anamnesisOf(row.extra),
    anamnesis_schema: getAnamnesisSchema(db).fields,
    parq_questions: PARQ_QUESTIONS,
    restrictions: listStudentRestrictions(db, studentId).map(restrictionOf),
  };
  writeAudit(db, { actor, action: 'nutricionista_leu_ficha', target_type: 'aluno', target_id: String(studentId) });
  return ficha;
}
