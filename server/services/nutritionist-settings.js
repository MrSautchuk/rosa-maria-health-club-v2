// Configurações da nutricionista (/nutritionist/settings): perfil, mapeamento da balança InBody, modelo
// do laudo e avisos que ela quer receber. Cada conta guarda a sua (chave em settings, por usuário).
// Texto simples: nada aqui é HTML. A trilha registra só os nomes dos campos alterados, nunca os valores.
import { getSetting, tx } from '../db.js';
import { AppError, notFound } from './errors.js';
import { writeAudit } from './admin-logs.js';
import { CAMPOS_INBODY_CHAVES, normalizarNomeColuna } from '../../shared/domain/inbody-columns.js';

export const NUTRITIONIST_SECTIONS = Object.freeze(['profile', 'inbody', 'report', 'notices']);

// Campos do exame aceitos no mapeamento: todo o catálogo da planilha (shared/domain/inbody-columns.js).
export const INBODY_FIELDS = CAMPOS_INBODY_CHAVES;
// Campos mostrados na tela de configurações (a lista completa vale para a importação).
const CAMPOS_DA_TELA = Object.freeze([
  'test_date', 'weight', 'skeletal_muscle_mass', 'body_fat_mass', 'body_fat_percent',
  'bmi', 'visceral_fat_level', 'basal_metabolic_rate',
]);

const NOTICE_KEYS = Object.freeze(['assessment_due', 'anamnesis_due', 'new_inbody_exam']);

export function defaultsFor() {
  return {
    profile: { name: '', contact: '', registration: '' },
    inbody: { columns: Object.fromEntries(CAMPOS_DA_TELA.map((field) => [field, field === 'test_date' ? 'Test Date / Time' : ''])) },
    report: { header: '', signature: '' },
    notices: { assessment_due: true, anamnesis_due: true, new_inbody_exam: true },
  };
}

const keyOf = (userId) => `nutritionist_settings:${Number(userId)}`;

function storedOf(db, userId) {
  const raw = getSetting(db, keyOf(userId));
  if (!raw) return {};
  try {
    return JSON.parse(raw) ?? {};
  } catch {
    return {};
  }
}

/** Todas as seções da nutricionista (com os padrões onde ainda não há valor). */
const SECTION_FIELD_LABELS = {
  profile: 'perfil',
  report: 'laudo',
  notices: 'avisos',
};

// Nomes dos campos que mudaram (nunca os valores), para a trilha.
function changedNames(section, before, clean) {
  if (section === 'inbody') {
    return Object.keys(clean.columns ?? {})
      .filter((k) => (before.columns?.[k] ?? '') !== clean.columns[k])
      .map((k) => `coluna ${k}`);
  }
  return Object.keys(clean).filter((k) => before[k] !== clean[k]).map((k) => `${SECTION_FIELD_LABELS[section] ?? section}.${k}`);
}

function userNameOf(db, userId) {
  return db.prepare('SELECT name FROM users WHERE id = ?').get(Number(userId))?.name ?? '';
}

export function readNutritionistSettings(db, userId) {
  const defaults = defaultsFor();
  defaults.profile.name = userNameOf(db, userId);
  const stored = storedOf(db, userId);
  const merged = {};
  for (const section of NUTRITIONIST_SECTIONS) {
    merged[section] = { ...defaults[section], ...(stored[section] ?? {}) };
  }
  merged.inbody.columns = { ...defaults.inbody.columns, ...(stored.inbody?.columns ?? {}) };
  return merged;
}

const plainText = (value, max) => typeof value === 'string'
  && value.length <= max
  && !/[<>]/.test(value);

/** Regras por seção. Devolve { clean, errors } sem gravar nada. */
export function validateSection(section, body = {}) {
  const errors = {};
  const clean = {};
  if (!NUTRITIONIST_SECTIONS.includes(section)) throw notFound('Seção');
  const input = body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  if (!input) throw new AppError(422, 'Confira os campos destacados.', { errors: { _: 'Envie os campos da seção.' } });

  const text = (key, max, required = false) => {
    if (input[key] === undefined) return;
    const value = typeof input[key] === 'string' ? input[key].trim() : input[key];
    if (required && value === '') errors[key] = 'Campo obrigatório.';
    else if (!plainText(value, max)) errors[key] = `Use texto simples, até ${max} caracteres, sem < e >.`;
    else clean[key] = value;
  };

  if (section === 'profile') {
    allowed(input, ['name', 'contact', 'registration'], errors);
    text('name', 120, true);
    text('contact', 120);
    text('registration', 60);
  } else if (section === 'inbody') {
    allowed(input, ['columns'], errors);
    if (input.columns !== undefined) {
      const cols = input.columns && typeof input.columns === 'object' && !Array.isArray(input.columns) ? input.columns : null;
      if (!cols) errors.columns = 'Informe as colunas da planilha.';
      else {
        const unknown = Object.keys(cols).filter((k) => !INBODY_FIELDS.includes(k));
        if (unknown.length) errors.columns = 'Campo de exame desconhecido.';
        const values = {};
        for (const field of Object.keys(cols)) {
          const value = typeof cols[field] === 'string' ? cols[field].trim() : cols[field];
          if (!plainText(value, 80)) errors.columns = 'Cada coluna: texto simples, até 80 caracteres.';
          else if (value !== '' && !normalizarNomeColuna(value)) errors.columns = 'Nome de coluna sem letras ou números.';
          else values[field] = value;
        }
        if (!errors.columns) clean.columns = values;
      }
    }
  } else if (section === 'report') {
    allowed(input, ['header', 'signature'], errors);
    text('header', 1000);
    text('signature', 500);
  } else if (section === 'notices') {
    allowed(input, NOTICE_KEYS, errors);
    for (const key of NOTICE_KEYS) {
      if (input[key] === undefined) continue;
      if (typeof input[key] !== 'boolean') errors[key] = 'Use sim ou não.';
      else clean[key] = input[key];
    }
  }
  return { clean, errors };
}

function allowed(input, keys, errors) {
  for (const key of Object.keys(input)) {
    if (!keys.includes(key)) errors[key] = 'Campo desconhecido.';
  }
}

// Duas colunas configuradas com o mesmo nome (depois de normalizado) fariam um dado ser lido em dois campos.
function assertColumnsDistinct(columns) {
  const vistos = new Map();
  for (const [field, header] of Object.entries(columns)) {
    const nome = normalizarNomeColuna(header);
    if (!nome) continue;
    if (vistos.has(nome)) {
      throw new AppError(422, 'Confira os campos destacados.', { errors: { columns: 'Duas colunas não podem ter o mesmo nome.' } });
    }
    vistos.set(nome, field);
  }
}

/**
 * Mapeamento da balança para o motor de importação: campo -> nome do cabeçalho configurado.
 * Só traz os campos preenchidos (vazio = nome padrão do catálogo).
 */
export function sobrescritasDaBalanca(db, userId) {
  const columns = readNutritionistSettings(db, userId).inbody.columns;
  const out = {};
  for (const [field, header] of Object.entries(columns)) {
    if (INBODY_FIELDS.includes(field) && typeof header === 'string' && header.trim() !== '') out[field] = header.trim();
  }
  return out;
}

/** Grava uma seção (a conta da nutricionista logada) e registra na trilha só os nomes dos campos. */
export function saveNutritionistSection(db, actor, section, body = {}) {
  const { clean, errors } = validateSection(section, body);
  if (Object.keys(errors).length) throw new AppError(422, 'Confira os campos destacados.', { errors });
  const userId = actor.id;
  return tx(db, () => {
    const before = readNutritionistSettings(db, userId)[section];
    const changed = changedNames(section, before, clean);
    const stored = storedOf(db, userId);
    const next = { ...stored, [section]: { ...(stored[section] ?? {}), ...clean } };
    if (section === 'inbody') next.inbody.columns = { ...(stored.inbody?.columns ?? {}), ...(clean.columns ?? {}) };
    if (section === 'inbody') assertColumnsDistinct({ ...before.columns, ...clean.columns });
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .run(keyOf(userId), JSON.stringify(next));
    if (changed.length) {
      writeAudit(db, {
        actor,
        action: 'configuracao_alterada',
        target_type: 'configuracao_nutricionista',
        target_id: section,
        detail: `campos: ${changed.join(', ')}`,
      });
    }
    return readNutritionistSettings(db, userId);
  });
}
