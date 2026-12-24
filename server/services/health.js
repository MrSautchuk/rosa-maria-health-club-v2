// Restrições físicas, lesões, anamnese/PAR-Q configurável e links públicos de preenchimento.
import crypto from 'node:crypto';
import { getSetting, nowIso, setSetting, tx } from '../db.js';
import { AppError, assertValid, notFound } from './errors.js';
import { writeAudit } from './admin-logs.js';
import { buildConsentRecord } from './consentimento-anamnese.js';
import { toISODate } from '../../shared/domain/time.js';
import {
  DEFAULT_ANAMNESIS_SCHEMA,
  normalizeAnamnesis,
  normalizeAnamnesisSchema,
  normalizeExerciseIdList,
  parqPositiveCount,
  hasParqAlert,
  validateAnamnesis,
  validateAnamnesisSchema,
  validatePublicAnamnesisSubmission,
  validateRestriction,
} from '../../shared/domain/health.js';

const ANAMNESIS_SCHEMA_KEY = 'anamnesis_schema';
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PUBLIC_RATE_WINDOW_MS = 15 * 60 * 1000;
const PUBLIC_RATE_MAX = 40;
const publicRateHits = new Map();
const PUBLIC_RATE_SWEEP_MS = 60 * 1000;
let lastPublicRateSweep = 0;

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

// B8: tira do Map os IPs que não tentaram mais dentro da janela. Roda no máximo a cada minuto.
function sweepPublicRateLimit(now) {
  if (now - lastPublicRateSweep < PUBLIC_RATE_SWEEP_MS) return;
  lastPublicRateSweep = now;
  const cutoff = now - PUBLIC_RATE_WINDOW_MS;
  for (const [key, hits] of publicRateHits) {
    if (!hits.some((ts) => ts > cutoff)) publicRateHits.delete(key);
  }
}

function assertPublicRateLimit(ip) {
  const key = String(ip || 'local');
  const now = Date.now();
  sweepPublicRateLimit(now);
  const cutoff = now - PUBLIC_RATE_WINDOW_MS;
  const recent = (publicRateHits.get(key) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= PUBLIC_RATE_MAX) {
    throw new AppError(429, 'Muitas tentativas em sequência. Aguarde alguns minutos e tente novamente.');
  }
  recent.push(now);
  publicRateHits.set(key, recent);
}

function loadExerciseNameMap(db, ids) {
  const unique = normalizeExerciseIdList(ids);
  const map = new Map();
  if (unique.length === 0) return map;
  const placeholders = unique.map(() => '?').join(', ');
  const rows = db.prepare(`SELECT id, name FROM exercises WHERE id IN (${placeholders})`).all(...unique);
  for (const r of rows) map.set(r.id, r.name);
  return map;
}

function hydrateRestriction(row, exerciseMap) {
  let rawIds;
  try { rawIds = JSON.parse(row.contraindicated_exercise_ids || '[]'); } catch { rawIds = []; }
  const ids = normalizeExerciseIdList(rawIds);
  return {
    id: row.id,
    student_id: row.student_id,
    title: row.title,
    region: row.region,
    severity: row.severity,
    notes: row.notes,
    contraindicated_exercise_ids: ids,
    contraindicated_exercises: ids.map((eid) => ({ id: eid, name: exerciseMap.get(eid) })).filter((x) => x.name),
    active: !!row.active,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function assertExercisesExist(db, exerciseIds) {
  if (exerciseIds.length === 0) return;
  const found = loadExerciseNameMap(db, exerciseIds);
  for (const eid of exerciseIds) {
    if (!found.has(eid)) throw new AppError(422, 'Exercício contraindicado inexistente.');
  }
}

export function listStudentRestrictions(db, studentId, { activeOnly = false } = {}) {
  const sql = `
    SELECT * FROM student_restrictions
    WHERE student_id = ? ${activeOnly ? 'AND active = 1' : ''}
    ORDER BY active DESC, CASE severity WHEN 'alta' THEN 0 ELSE 1 END, id DESC`;
  const rows = db.prepare(sql).all(Number(studentId));
  if (rows.length === 0) return [];
  const allIds = rows.flatMap((r) => {
    try { return JSON.parse(r.contraindicated_exercise_ids || '[]'); } catch { return []; }
  });
  const exMap = loadExerciseNameMap(db, allIds);
  return rows.map((r) => hydrateRestriction(r, exMap));
}

export function activeRestrictionsByStudents(db, studentIds) {
  const unique = normalizeExerciseIdList(studentIds);
  const byStudent = new Map();
  if (unique.length === 0) return byStudent;
  const placeholders = unique.map(() => '?').join(', ');
  const rows = db.prepare(`
    SELECT * FROM student_restrictions
    WHERE student_id IN (${placeholders}) AND active = 1
    ORDER BY CASE severity WHEN 'alta' THEN 0 ELSE 1 END, id DESC`).all(...unique);
  if (rows.length === 0) return byStudent;
  const allIds = rows.flatMap((r) => {
    try { return JSON.parse(r.contraindicated_exercise_ids || '[]'); } catch { return []; }
  });
  const exMap = loadExerciseNameMap(db, allIds);
  for (const row of rows) {
    const hydrated = hydrateRestriction(row, exMap);
    let list = byStudent.get(row.student_id);
    if (!list) {
      list = [];
      byStudent.set(row.student_id, list);
    }
    list.push(hydrated);
  }
  return byStudent;
}

export function getRestriction(db, restrictionId) {
  const row = db.prepare('SELECT * FROM student_restrictions WHERE id = ?').get(Number(restrictionId));
  if (!row) throw notFound('Restrição');
  const ids = (() => {
    try { return JSON.parse(row.contraindicated_exercise_ids || '[]'); } catch { return []; }
  })();
  return hydrateRestriction(row, loadExerciseNameMap(db, ids));
}

export function createRestriction(db, studentId, data) {
  const sid = Number(studentId);
  const student = db.prepare('SELECT id FROM students WHERE id = ?').get(sid);
  if (!student) throw notFound('Aluno');
  assertValid(validateRestriction(data));
  const title = String(data.title).trim().replace(/\s+/g, ' ');
  const region = String(data.region ?? '').trim();
  const severity = data.severity ?? 'atencao';
  const notes = String(data.notes ?? '').trim();
  const exerciseIds = normalizeExerciseIdList(data.contraindicated_exercise_ids);
  assertExercisesExist(db, exerciseIds);
  const { lastInsertRowid } = db.prepare(`
    INSERT INTO student_restrictions (student_id, title, region, severity, notes, contraindicated_exercise_ids)
    VALUES (?, ?, ?, ?, ?, ?)`)
    .run(sid, title, region, severity, notes, JSON.stringify(exerciseIds));
  return getRestriction(db, Number(lastInsertRowid));
}

export function updateRestriction(db, restrictionId, data) {
  const existing = getRestriction(db, restrictionId);
  const merged = {
    title: data.title !== undefined ? String(data.title).trim().replace(/\s+/g, ' ') : existing.title,
    region: data.region !== undefined ? String(data.region ?? '').trim() : existing.region,
    severity: data.severity !== undefined ? data.severity : existing.severity,
    notes: data.notes !== undefined ? String(data.notes ?? '').trim() : existing.notes,
    contraindicated_exercise_ids: data.contraindicated_exercise_ids !== undefined
      ? data.contraindicated_exercise_ids
      : existing.contraindicated_exercise_ids,
    active: data.active !== undefined ? Boolean(data.active) : existing.active,
  };
  assertValid(validateRestriction(merged));
  const exerciseIds = normalizeExerciseIdList(merged.contraindicated_exercise_ids);
  assertExercisesExist(db, exerciseIds);
  db.prepare(`
    UPDATE student_restrictions
    SET title = ?, region = ?, severity = ?, notes = ?, contraindicated_exercise_ids = ?, active = ?, updated_at = ?
    WHERE id = ?`)
    .run(merged.title, merged.region, merged.severity, merged.notes, JSON.stringify(exerciseIds), merged.active ? 1 : 0, nowIso(), Number(restrictionId));
  return getRestriction(db, Number(restrictionId));
}

export function deleteRestriction(db, restrictionId) {
  getRestriction(db, restrictionId);
  db.prepare('DELETE FROM student_restrictions WHERE id = ?').run(Number(restrictionId));
  return { ok: true };
}

export function getAnamnesisSchema(db) {
  const raw = getSetting(db, ANAMNESIS_SCHEMA_KEY);
  if (!raw) return normalizeAnamnesisSchema(null);
  try {
    return normalizeAnamnesisSchema(JSON.parse(raw));
  } catch {
    return normalizeAnamnesisSchema(null);
  }
}

export function saveAnamnesisSchema(db, raw) {
  if (!raw || !Array.isArray(raw.fields) || raw.fields.length === 0) {
    assertValid(validateAnamnesisSchema(raw));
  }
  const norm = normalizeAnamnesisSchema(raw);
  assertValid(validateAnamnesisSchema(norm));
  setSetting(db, ANAMNESIS_SCHEMA_KEY, JSON.stringify(norm));
  return norm;
}

export function resetAnamnesisSchema(db) {
  const norm = normalizeAnamnesisSchema(DEFAULT_ANAMNESIS_SCHEMA);
  setSetting(db, ANAMNESIS_SCHEMA_KEY, JSON.stringify(norm));
  return norm;
}

export function latestAnamnesisInvite(db, studentId) {
  const row = db.prepare(`
    SELECT created_at, expires_at, used_at, revoked_at
    FROM anamnesis_invites
    WHERE student_id = ?
    ORDER BY id DESC LIMIT 1`)
    .get(Number(studentId));
  if (!row) return null;
  let status = 'pending';
  if (row.used_at) status = 'used';
  else if (row.revoked_at) status = 'revoked';
  else if (row.expires_at <= nowIso()) status = 'expired';
  return {
    status,
    created_at: row.created_at,
    expires_at: row.expires_at,
    used_at: row.used_at,
  };
}

export function createAnamnesisInvite(db, studentId) {
  const sid = Number(studentId);
  const student = db.prepare('SELECT id, name, phone FROM students WHERE id = ?').get(sid);
  if (!student) throw notFound('Aluno');
  const now = nowIso();
  const token = crypto.randomBytes(24).toString('base64url');
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();
  tx(db, () => {
    db.prepare(`
      UPDATE anamnesis_invites SET revoked_at = ?
      WHERE student_id = ? AND used_at IS NULL AND revoked_at IS NULL`)
      .run(now, sid);
    db.prepare(`
      INSERT INTO anamnesis_invites (student_id, token_hash, created_at, expires_at)
      VALUES (?, ?, ?, ?)`)
      .run(sid, tokenHash, now, expiresAt);
  });
  return {
    token,
    path: `/anamnese/${token}`,
    expires_at: expiresAt,
    student_id: student.id,
    student_name: student.name,
    student_phone: student.phone,
  };
}

function resolvePublicInvite(db, rawToken, ip) {
  assertPublicRateLimit(ip);
  if (typeof rawToken !== 'string' || rawToken.length < 16 || rawToken.length > 128) {
    throw new AppError(404, 'Link inválido. Peça um novo link para a personal.');
  }
  const row = db.prepare(`
    SELECT i.*, st.name AS student_name, st.extra AS student_extra
    FROM anamnesis_invites i
    JOIN students st ON st.id = i.student_id
    WHERE i.token_hash = ?`)
    .get(sha256(rawToken));
  if (!row) {
    throw new AppError(404, 'Link inválido. Peça um novo link para a personal.');
  }
  if (row.used_at) {
    throw new AppError(410, 'Esta anamnese já foi preenchida e enviada. Se precisar atualizar, peça um novo link.', { code: 'INVITE_USED' });
  }
  if (row.revoked_at || row.expires_at <= nowIso()) {
    throw new AppError(410, 'Este link expirou ou foi substituído. Peça um novo link para a personal.', { code: 'INVITE_EXPIRED' });
  }
  return row;
}

export function getPublicAnamnesis(db, rawToken, ip = 'local') {
  const row = resolvePublicInvite(db, rawToken, ip);
  const firstName = String(row.student_name ?? '').trim().split(/\s+/)[0] || 'Aluno(a)';
  const schema = getAnamnesisSchema(db);
  return {
    first_name: firstName,
    studio_name: 'Rosa Maria Health Club',
    expires_at: row.expires_at,
    schema: {
      include_parq: schema.include_parq,
      fields: schema.fields.filter((f) => f.active),
    },
  };
}

export function submitPublicAnamnesis(db, rawToken, data, ip = 'local') {
  const row = resolvePublicInvite(db, rawToken, ip);
  const schema = getAnamnesisSchema(db);
  const activeSchema = {
    include_parq: schema.include_parq,
    fields: schema.fields.filter((f) => f.active),
  };
  assertValid(validatePublicAnamnesisSubmission(activeSchema, data));

  const now = nowIso();
  const activeKeys = new Set(activeSchema.fields.map((f) => f.key));
  const filteredAnswers = {};
  for (const [k, v] of Object.entries(data?.answers ?? {})) {
    if (activeKeys.has(k)) filteredAnswers[k] = v;
  }
  const firstName = String(row.student_name ?? '').trim().split(/\s+/)[0] || 'Aluno(a)';
  // LGPD art. 8º §2º: o aceite (data/hora UTC e versão) fica junto da anamnese, fora da normalização.
  const consent = buildConsentRecord(data, now);

  tx(db, () => {
    let extra;
    try { extra = JSON.parse(row.student_extra || '{}'); } catch { extra = {}; }
    const anamnesis = normalizeAnamnesis({
      parq: activeSchema.include_parq ? data?.parq : extra.anamnesis?.parq,
      parq_date: toISODate(),
      medical_clearance: false,
      answers: filteredAnswers,
      renewal_mode: extra.anamnesis?.renewal_mode === 'none' ? 'none' : 'auto',
      renewal_date: '',
      declaration_accepted: true,
      submitted_by_student_at: now,
      updated_at: now,
    });
    extra.anamnesis = anamnesis;
    if (consent) extra.anamnesis_consent = consent;
    db.prepare('UPDATE students SET extra = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(extra), now, row.student_id);
    db.prepare('UPDATE anamnesis_invites SET used_at = ? WHERE id = ?')
      .run(now, row.id);
  });
  // Trilha: só o fato do consentimento, sem texto nem resposta de saúde.
  if (consent) {
    writeAudit(db, { action: 'anamnese_consentimento', target_type: 'aluno', target_id: String(row.student_id), detail: 'consentimento registrado no envio da anamnese', ip });
  }

  return {
    ok: true,
    submitted_at: now,
    first_name: firstName,
  };
}

export function saveAnamnesis(db, studentId, data) {
  const sid = Number(studentId);
  const student = db.prepare('SELECT id, extra FROM students WHERE id = ?').get(sid);
  if (!student) throw notFound('Aluno');
  const rawDate = typeof data?.parq_date === 'string' ? data.parq_date.trim() : '';
  const now = nowIso();
  let extra;
  try { extra = JSON.parse(student.extra || '{}'); } catch { extra = {}; }
  const prev = extra.anamnesis ?? {};
  const merged = {
    ...prev,
    ...data,
    answers: { ...(prev.answers ?? {}), ...(data?.answers ?? {}) },
    parq_date: rawDate,
    renewal_mode: data?.renewal_mode !== undefined ? data.renewal_mode : (prev.renewal_mode ?? 'auto'),
    renewal_date: data?.renewal_date !== undefined ? data.renewal_date : (prev.renewal_date ?? ''),
    submitted_by_student_at: data?.submitted_by_student_at ?? prev.submitted_by_student_at ?? null,
    declaration_accepted: data?.declaration_accepted ?? prev.declaration_accepted ?? false,
    updated_at: now,
  };
  assertValid(validateAnamnesis(merged));
  const anamnesis = normalizeAnamnesis(merged);
  extra.anamnesis = anamnesis;
  db.prepare('UPDATE students SET extra = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(extra), now, sid);
  return {
    anamnesis,
    parq_positive_count: parqPositiveCount(anamnesis),
    parq_alert: hasParqAlert(anamnesis),
  };
}
