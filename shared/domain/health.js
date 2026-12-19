// Regras clínicas simples de saúde: questionário PAR-Q, anamnese configurável e
// restrições físicas com exercícios contraindicados.
import { isValidDate, parseISODate, toISODate } from './time.js';

export const DEFAULT_ANAMNESIS_VALIDITY_MONTHS = 6;
export const RENEWAL_MODES = ['auto', 'custom', 'none'];

export function addMonthsISO(isoDate, months) {
  if (!isValidDate(isoDate) || !Number.isInteger(months)) return '';
  const d = parseISODate(isoDate);
  const y = d.getFullYear();
  const m = d.getMonth();
  const day = d.getDate();
  const maxDay = new Date(y, m + months + 1, 0).getDate();
  return toISODate(new Date(y, m + months, Math.min(day, maxDay), 12, 0, 0));
}

export const PARQ_QUESTIONS = [
  { key: 'heart', label: 'Algum médico já disse que você possui algum problema de coração e só deve praticar atividade física com supervisão?' },
  { key: 'chest_pain_activity', label: 'Você sente dor no peito quando pratica atividade física?' },
  { key: 'chest_pain_rest', label: 'No último mês, você sentiu dor no peito quando não estava praticando atividade física?' },
  { key: 'dizziness', label: 'Você apresenta desequilíbrio por tontura ou já perdeu a consciência?' },
  { key: 'bone_joint', label: 'Você possui algum problema ósseo ou articular que possa piorar com alteração na atividade física?' },
  { key: 'medication', label: 'Algum médico prescreve atualmente medicamentos para pressão arterial ou problema de coração?' },
  { key: 'other_reason', label: 'Você sabe de alguma outra razão pela qual não deva praticar atividade física?' },
];

export const ANAMNESIS_FIELD_TYPES = [
  { value: 'text', label: 'Texto curto' },
  { value: 'textarea', label: 'Texto longo' },
  { value: 'date', label: 'Data' },
  { value: 'number', label: 'Número' },
  { value: 'yes_no', label: 'Sim / Não' },
  { value: 'select', label: 'Lista de opções' },
];

export const ANAMNESIS_SECTIONS = [
  'Dados pessoais',
  'Histórico clínico',
  'Rotina e objetivos',
  'Personalizados',
];

export const DEFAULT_ANAMNESIS_FIELDS = [
  {
    key: 'birth_date',
    label: 'Data de nascimento',
    section: 'Dados pessoais',
    type: 'date',
    options: [],
    placeholder: '',
    required: true,
    active: true,
    builtin: true,
  },
  {
    key: 'profession',
    label: 'Profissão / rotina de trabalho',
    section: 'Dados pessoais',
    type: 'text',
    options: [],
    placeholder: 'Ex.: Escritório sentado 8h/dia',
    required: false,
    active: true,
    builtin: true,
  },
  {
    key: 'emergency_contact',
    label: 'Contato de emergência (nome e telefone)',
    section: 'Dados pessoais',
    type: 'text',
    options: [],
    placeholder: 'Ex.: Maria — (11) 99999-0000',
    required: false,
    active: true,
    builtin: true,
  },
  {
    key: 'pains_injuries',
    label: 'Dores, lesões ou limitações físicas atuais',
    section: 'Histórico clínico',
    type: 'textarea',
    options: [],
    placeholder: 'Descreva dores no joelho, lombar, ombro, hérnia, etc.',
    required: false,
    active: true,
    builtin: true,
  },
  {
    key: 'surgeries',
    label: 'Cirurgias, fraturas ou internações anteriores',
    section: 'Histórico clínico',
    type: 'textarea',
    options: [],
    placeholder: 'Informe cirurgias, pinos, fraturas ou diagnósticos relevantes.',
    required: false,
    active: true,
    builtin: true,
  },
  {
    key: 'medications',
    label: 'Medicamentos ou suplementos de uso contínuo',
    section: 'Histórico clínico',
    type: 'textarea',
    options: [],
    placeholder: 'Opcional',
    required: false,
    active: true,
    builtin: true,
  },
  {
    key: 'chronic_conditions',
    label: 'Condições de saúde (pressão alta, diabetes, asma, tireoide, etc.)',
    section: 'Histórico clínico',
    type: 'textarea',
    options: [],
    placeholder: 'Opcional',
    required: false,
    active: true,
    builtin: true,
  },
  {
    key: 'allergies',
    label: 'Alergias ou intolerâncias relevantes',
    section: 'Histórico clínico',
    type: 'text',
    options: [],
    placeholder: 'Opcional',
    required: false,
    active: true,
    builtin: true,
  },
  {
    key: 'goals',
    label: 'Objetivo principal com os treinos',
    section: 'Rotina e objetivos',
    type: 'textarea',
    options: [],
    placeholder: 'Ex.: Emagrecimento, hipertrofia, condicionamento, alívio de dores',
    required: true,
    active: true,
    builtin: true,
  },
  {
    key: 'activity_level',
    label: 'Nível atual de atividade física',
    section: 'Rotina e objetivos',
    type: 'select',
    options: ['Sedentário', 'Iniciante (voltando agora)', 'Praticante regular', 'Avançado'],
    placeholder: '',
    required: false,
    active: true,
    builtin: true,
  },
  {
    key: 'training_history',
    label: 'Experiência anterior com musculação ou outras modalidades',
    section: 'Rotina e objetivos',
    type: 'textarea',
    options: [],
    placeholder: 'Opcional',
    required: false,
    active: true,
    builtin: true,
  },
  {
    key: 'sleep_quality',
    label: 'Qualidade média do sono',
    section: 'Rotina e objetivos',
    type: 'select',
    options: ['Ótima (7–9h)', 'Regular (5–6h)', 'Ruim / insônia'],
    placeholder: '',
    required: false,
    active: true,
    builtin: true,
  },
  {
    key: 'smoking_alcohol',
    label: 'Tabagismo ou consumo de álcool',
    section: 'Rotina e objetivos',
    type: 'text',
    options: [],
    placeholder: 'Ex.: Não fuma · social nos fins de semana',
    required: false,
    active: true,
    builtin: true,
  },
  {
    key: 'clinical_notes',
    label: 'Observações adicionais para a personal',
    section: 'Rotina e objetivos',
    type: 'textarea',
    options: [],
    placeholder: 'Horários preferidos, desconfortos ou observações extras.',
    required: false,
    active: true,
    builtin: true,
  },
];

export const DEFAULT_ANAMNESIS_SCHEMA = {
  include_parq: true,
  fields: DEFAULT_ANAMNESIS_FIELDS,
};

const VALID_FIELD_TYPES = new Set(ANAMNESIS_FIELD_TYPES.map((t) => t.value));
const VALID_SECTIONS = new Set(ANAMNESIS_SECTIONS);
const BUILTIN_KEYS = new Set(DEFAULT_ANAMNESIS_FIELDS.map((f) => f.key));
const MIRRORED_KEYS = ['goals', 'medications', 'surgeries', 'clinical_notes'];

export function slugifyFieldKey(label) {
  const clean = String(label ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  return clean || 'campo';
}

export function normalizeAnamnesisSchema(raw) {
  if (!raw || !Array.isArray(raw.fields) || raw.fields.length === 0) {
    return {
      include_parq: DEFAULT_ANAMNESIS_SCHEMA.include_parq,
      fields: DEFAULT_ANAMNESIS_FIELDS.map((f) => ({ ...f, options: [...f.options] })),
    };
  }
  const seen = new Set();
  const fields = raw.fields.map((f, idx) => {
    const baseKey = String(f?.key ?? '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_') || slugifyFieldKey(f?.label) || `campo_${idx + 1}`;
    let key = baseKey;
    let suffix = 2;
    while (seen.has(key)) key = `${baseKey}_${suffix++}`;
    seen.add(key);

    const type = VALID_FIELD_TYPES.has(f?.type) ? f.type : 'text';
    const options = type === 'select' && Array.isArray(f?.options)
      ? f.options.map((o) => String(o ?? '').trim()).filter(Boolean)
      : [];
    const section = VALID_SECTIONS.has(f?.section) ? f.section : 'Personalizados';

    return {
      key,
      label: String(f?.label ?? '').trim(),
      section,
      type,
      options,
      placeholder: String(f?.placeholder ?? '').trim(),
      required: Boolean(f?.required),
      active: f?.active !== false,
      builtin: typeof f?.builtin === 'boolean' ? f.builtin : BUILTIN_KEYS.has(key),
    };
  });
  return {
    include_parq: raw.include_parq !== false,
    fields,
  };
}

/** @returns {Record<string,string>} */
export function validateAnamnesisSchema(schema) {
  const errors = {};
  if (!schema || !Array.isArray(schema.fields) || schema.fields.length === 0) {
    errors.fields = 'Mantenha pelo menos um campo na ficha de anamnese.';
    return errors;
  }
  if (schema.fields.length > 60) {
    errors.fields = 'Limite máximo de 60 campos na anamnese.';
    return errors;
  }
  const seenKeys = new Set();
  schema.fields.forEach((f, i) => {
    const key = String(f?.key ?? '').trim();
    if (!/^[a-z0-9_]{2,50}$/.test(key) || seenKeys.has(key)) {
      errors[`fields.${i}.key`] = 'Identificador do campo inválido ou repetido.';
    }
    seenKeys.add(key);
    const label = String(f?.label ?? '').trim();
    if (label.length < 2 || label.length > 120) {
      errors[`fields.${i}.label`] = 'Informe o título da pergunta (2 a 120 caracteres).';
    }
    if (!VALID_FIELD_TYPES.has(f?.type)) {
      errors[`fields.${i}.type`] = 'Tipo de campo inválido.';
    }
    if (f?.type === 'select') {
      const opts = Array.isArray(f.options) ? f.options.map((o) => String(o ?? '').trim()).filter(Boolean) : [];
      if (opts.length < 2) {
        errors[`fields.${i}.options`] = 'Lista de opções precisa de pelo menos 2 itens.';
      }
    }
  });
  return errors;
}

export const RESTRICTION_SEVERITIES = ['atencao', 'alta'];

export const SEVERITY_LABEL = {
  atencao: 'Atenção',
  alta: 'Restrição alta',
};

export const RESTRICTION_REGIONS = [
  'Joelho',
  'Lombar / Coluna',
  'Ombro',
  'Quadril',
  'Cervical',
  'Punho / Cotovelo',
  'Tornozelo',
  'Cardiovascular',
  'Outro',
];

export function normalizeAnamnesis(raw) {
  const parq = {};
  for (const q of PARQ_QUESTIONS) {
    parq[q.key] = Boolean(raw?.parq?.[q.key]);
  }
  const answers = {};
  if (raw?.answers && typeof raw.answers === 'object' && !Array.isArray(raw.answers)) {
    for (const [k, v] of Object.entries(raw.answers)) {
      if (!/^[a-z0-9_]{2,50}$/.test(k)) continue;
      answers[k] = typeof v === 'boolean' ? v : String(v ?? '').trim();
    }
  }
  for (const k of MIRRORED_KEYS) {
    if (answers[k] !== undefined) {
      answers[k] = String(answers[k] ?? '').trim();
    } else if (raw?.[k] !== undefined && String(raw[k]).trim() !== '') {
      answers[k] = String(raw[k]).trim();
    }
  }
  const renewalMode = RENEWAL_MODES.includes(raw?.renewal_mode) ? raw.renewal_mode : 'auto';
  const rawRenewalDate = typeof raw?.renewal_date === 'string' ? raw.renewal_date.slice(0, 10) : '';
  return {
    parq,
    parq_date: typeof raw?.parq_date === 'string' ? raw.parq_date.slice(0, 10) : '',
    medical_clearance: Boolean(raw?.medical_clearance),
    goals: answers.goals ?? String(raw?.goals ?? '').trim(),
    medications: answers.medications ?? String(raw?.medications ?? '').trim(),
    surgeries: answers.surgeries ?? String(raw?.surgeries ?? '').trim(),
    clinical_notes: answers.clinical_notes ?? String(raw?.clinical_notes ?? '').trim(),
    answers,
    renewal_mode: renewalMode,
    renewal_date: renewalMode === 'custom' && isValidDate(rawRenewalDate) ? rawRenewalDate : '',
    submitted_by_student_at: raw?.submitted_by_student_at ?? null,
    declaration_accepted: Boolean(raw?.declaration_accepted),
    updated_at: raw?.updated_at ?? null,
  };
}

/** @returns {Record<string,string>} */
export function validateAnamnesis(data) {
  const errors = {};
  const parqDate = typeof data?.parq_date === 'string' ? data.parq_date.trim() : '';
  if (parqDate && !isValidDate(parqDate)) {
    errors.parq_date = 'Data inválida.';
  }
  const mode = data?.renewal_mode ?? 'auto';
  if (!RENEWAL_MODES.includes(mode)) {
    errors.renewal_mode = 'Modo de renovação inválido.';
  }
  if (mode === 'custom') {
    const rd = typeof data?.renewal_date === 'string' ? data.renewal_date.trim() : '';
    if (!rd || !isValidDate(rd)) {
      errors.renewal_date = 'Informe uma data válida para a renovação.';
    }
  }
  return errors;
}

export function computeAnamnesisRenewal(anamnesis, { today = toISODate(), defaultMonths = DEFAULT_ANAMNESIS_VALIDITY_MONTHS, warnDays = 15 } = {}) {
  const norm = normalizeAnamnesis(anamnesis);
  if (norm.renewal_mode === 'none') {
    return { mode: 'none', status: 'none', due_date: null, days_remaining: null };
  }

  let dueDate = null;
  if (norm.renewal_mode === 'custom') {
    dueDate = isValidDate(norm.renewal_date) ? norm.renewal_date : null;
  } else {
    const months = Number(defaultMonths);
    if (!Number.isFinite(months) || months <= 0) {
      return { mode: 'auto', status: 'none', due_date: null, days_remaining: null };
    }
    const baseRaw = norm.parq_date || norm.submitted_by_student_at?.slice(0, 10) || norm.updated_at?.slice(0, 10) || '';
    if (!isValidDate(baseRaw)) {
      return { mode: 'auto', status: 'none', due_date: null, days_remaining: null };
    }
    dueDate = addMonthsISO(baseRaw, Math.trunc(months));
  }

  if (!dueDate || !isValidDate(dueDate) || !isValidDate(today)) {
    return { mode: norm.renewal_mode, status: 'none', due_date: null, days_remaining: null };
  }

  const daysRemaining = Math.round((parseISODate(dueDate) - parseISODate(today)) / 86_400_000);
  const status = daysRemaining < 0 ? 'expired' : daysRemaining <= warnDays ? 'due_soon' : 'valid';
  return {
    mode: norm.renewal_mode,
    status,
    due_date: dueDate,
    days_remaining: daysRemaining,
  };
}

/** @returns {Record<string,string>} */
export function validatePublicAnamnesisSubmission(schema, payload) {
  const errors = {};
  if (!payload?.declaration_accepted) {
    errors.declaration_accepted = 'Confirme a declaração de veracidade para enviar.';
  }
  const ans = payload?.answers ?? {};
  for (const field of schema?.fields ?? []) {
    if (!field.active) continue;
    const val = ans[field.key];
    if (field.required) {
      if (field.type === 'yes_no') {
        if (typeof val !== 'boolean') errors[`answers.${field.key}`] = 'Campo obrigatório.';
      } else if (!String(val ?? '').trim()) {
        errors[`answers.${field.key}`] = 'Campo obrigatório.';
      }
    }
    if (field.type === 'date' && typeof val === 'string' && val.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
      errors[`answers.${field.key}`] = 'Data inválida.';
    }
  }
  return errors;
}

export function buildWhatsAppAnamnesisUrl(phone, studentName, linkUrl) {
  let digits = String(phone ?? '').replace(/\D/g, '');
  if ((digits.length === 10 || digits.length === 11) && !digits.startsWith('55')) {
    digits = `55${digits}`;
  }
  const firstName = String(studentName ?? '').trim().split(/\s+/)[0] || 'aluno(a)';
  const msg = `Olá ${firstName}! Aqui é da Rosa Maria Health Club. Antes do nosso treino, por favor preencha sua ficha de anamnese neste link exclusivo: ${linkUrl}`;
  const encoded = encodeURIComponent(msg);
  return digits.length >= 12 ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function parqPositiveCount(anamnesis) {
  const norm = normalizeAnamnesis(anamnesis);
  return PARQ_QUESTIONS.filter((q) => norm.parq[q.key]).length;
}

export function hasParqAlert(anamnesis) {
  return parqPositiveCount(anamnesis) > 0 && !anamnesis?.medical_clearance;
}

export function normalizeExerciseIdList(ids) {
  if (!Array.isArray(ids)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of ids) {
    const n = Number(raw);
    if (Number.isInteger(n) && n > 0 && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

/** @returns {Record<string,string>} */
export function validateRestriction(data) {
  const errors = {};
  const title = String(data?.title ?? '').trim().replace(/\s+/g, ' ');
  if (title.length < 2 || title.length > 80) {
    errors.title = 'Informe o título da restrição (2 a 80 caracteres).';
  }
  const severity = data?.severity ?? 'atencao';
  if (!RESTRICTION_SEVERITIES.includes(severity)) {
    errors.severity = 'Severidade inválida.';
  }
  const region = String(data?.region ?? '').trim();
  if (region.length > 40) {
    errors.region = 'Região: máximo de 40 caracteres.';
  }
  const notes = String(data?.notes ?? '').trim();
  if (notes.length > 500) {
    errors.notes = 'Observações: máximo de 500 caracteres.';
  }
  if (data?.contraindicated_exercise_ids !== undefined && !Array.isArray(data.contraindicated_exercise_ids)) {
    errors.contraindicated_exercise_ids = 'Lista de exercícios contraindicados inválida.';
  } else if (Array.isArray(data?.contraindicated_exercise_ids)) {
    const invalid = data.contraindicated_exercise_ids.some((id) => !Number.isInteger(Number(id)) || Number(id) <= 0);
    if (invalid) errors.contraindicated_exercise_ids = 'Exercício contraindicado inválido.';
  }
  return errors;
}

/**
 * Cruza restrições ativas com os exercícios de um bloco/lista e devolve
 * conflitos deduplicados por (restriction_id, exercise_id).
 */
export function findRestrictionConflicts(restrictions = [], items = []) {
  if (!restrictions?.length || !items?.length) return [];
  const byExId = new Map();
  for (const it of items) {
    const eid = Number(it.exercise_id);
    if (eid && !byExId.has(eid)) byExId.set(eid, it);
  }
  const conflicts = [];
  const seen = new Set();
  for (const r of restrictions) {
    if (r.active === false) continue;
    const ids = r.contraindicated_exercise_ids ?? [];
    for (const rawId of ids) {
      const eid = Number(rawId);
      const item = byExId.get(eid);
      if (!item) continue;
      const key = `${r.id}:${eid}`;
      if (seen.has(key)) continue;
      seen.add(key);
      conflicts.push({
        restriction_id: r.id,
        title: r.title,
        region: r.region ?? '',
        severity: r.severity ?? 'atencao',
        exercise_id: eid,
        exercise_name: item.exercise_name ?? item.name ?? 'Exercício',
      });
    }
  }
  return conflicts;
}
