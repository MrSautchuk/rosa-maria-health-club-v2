// Evolução física: séries por medida e variações. Sem interpretação automática
// ("bom"/"ruim"), sem IMC ou diagnósticos — a leitura é da profissional.
import { addDays, formatDateBR, isValidDate, parseISODate, toISODate } from './time.js';

export const DEFAULT_ASSESSMENT_INTERVAL_DAYS = 60;
export const ASSESSMENT_REMINDER_MODES = ['auto', 'custom', 'none'];

export function normalizeAssessmentReminder(raw) {
  const mode = ASSESSMENT_REMINDER_MODES.includes(raw?.mode) ? raw.mode : 'auto';
  const rawDate = typeof raw?.date === 'string' ? raw.date.slice(0, 10) : '';
  return {
    mode,
    date: mode === 'custom' && isValidDate(rawDate) ? rawDate : '',
  };
}

/** @returns {Record<string,string>} */
export function validateAssessmentReminder(data) {
  const errors = {};
  const mode = data?.mode ?? 'auto';
  if (!ASSESSMENT_REMINDER_MODES.includes(mode)) {
    errors.mode = 'Modo de lembrete inválido.';
  }
  if (mode === 'custom') {
    const d = typeof data?.date === 'string' ? data.date.trim() : '';
    if (!d || !isValidDate(d)) {
      errors.date = 'Informe uma data válida para a próxima avaliação.';
    }
  }
  return errors;
}

export function computeAssessmentReminder(
  reminder,
  lastAssessmentDate,
  { today = toISODate(), defaultDays = DEFAULT_ASSESSMENT_INTERVAL_DAYS, warnDays = 7 } = {},
) {
  const norm = normalizeAssessmentReminder(reminder);
  const lastDate = isValidDate(lastAssessmentDate) ? lastAssessmentDate : null;
  if (norm.mode === 'none') {
    return { mode: 'none', status: 'none', due_date: null, days_remaining: null, last_date: lastDate };
  }

  let dueDate = null;
  if (norm.mode === 'custom') {
    dueDate = isValidDate(norm.date) ? norm.date : null;
  } else {
    const days = Number(defaultDays);
    if (!Number.isFinite(days) || days <= 0 || !lastDate) {
      return { mode: 'auto', status: 'none', due_date: null, days_remaining: null, last_date: lastDate };
    }
    dueDate = addDays(lastDate, Math.trunc(days));
  }

  if (!dueDate || !isValidDate(dueDate) || !isValidDate(today)) {
    return { mode: norm.mode, status: 'none', due_date: null, days_remaining: null, last_date: lastDate };
  }

  const daysRemaining = Math.round((parseISODate(dueDate) - parseISODate(today)) / 86_400_000);
  const status = daysRemaining < 0 ? 'overdue' : daysRemaining <= warnDays ? 'due_soon' : 'ok';
  return {
    mode: norm.mode,
    status,
    due_date: dueDate,
    days_remaining: daysRemaining,
    last_date: lastDate,
  };
}

const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

/**
 * Variação entre dois valores.
 * @returns {{absolute:number, percent:number|null}|null}
 */
export function variation(first, last) {
  if (first == null || last == null || Number.isNaN(first) || Number.isNaN(last)) return null;
  return {
    absolute: round(last - first),
    percent: first === 0 ? null : round(((last - first) / first) * 100, 1),
  };
}

/**
 * Série cronológica de uma medida.
 * @param {Array<{date:string, values:Record<number,number>}>} assessments
 */
export function seriesFor(assessments, typeId) {
  return assessments
    .filter((a) => a.values?.[typeId] != null)
    .map((a) => ({ date: a.date, value: Number(a.values[typeId]) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Para cada medida: série, primeiro, último e variação entre eles. */
export function evolutionSummary(assessments, types) {
  return types.map((type) => {
    const points = seriesFor(assessments, type.id);
    const first = points[0] ?? null;
    const last = points.at(-1) ?? null;
    return {
      type,
      points,
      first,
      last,
      variation: points.length >= 2 ? variation(first.value, last.value) : null,
    };
  });
}

/** Compara duas avaliações medida a medida (b - a). */
export function compareAssessments(a, b, types) {
  return types.map((type) => {
    const va = a?.values?.[type.id];
    const vb = b?.values?.[type.id];
    return { type, a: va ?? null, b: vb ?? null, variation: variation(va ?? null, vb ?? null) };
  });
}

export function formatNumber(value, digits = 1) {
  if (value == null) return '—';
  return Number(value).toLocaleString('pt-BR', { maximumFractionDigits: digits });
}

export function formatSigned(value, digits = 1) {
  if (value == null) return '—';
  const s = formatNumber(Math.abs(value), digits);
  if (value > 0) return `+${s}`;
  if (value < 0) return `−${s}`;
  return '0';
}

export function parseLoadKg(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const m = /^(\d+(?:[.,]\d+)?)/.exec(s);
  if (!m) return null;
  const n = Number(m[1].replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? round(n, 2) : null;
}

export function summarizeLoadProgression(entries = []) {
  const byEx = new Map();
  for (const raw of entries) {
    const eid = Number(raw?.exercise_id);
    if (!eid || !raw?.date) continue;
    let group = byEx.get(eid);
    if (!group) {
      group = {
        exercise_id: eid,
        exercise_name: raw.exercise_name ?? 'Exercício',
        category: raw.category ?? '',
        byDate: new Map(),
      };
      byEx.set(eid, group);
    }
    group.byDate.set(raw.date, {
      date: raw.date,
      sets: raw.sets ?? null,
      reps: raw.reps ?? '',
      load: String(raw.load ?? '').trim(),
      numeric_load: parseLoadKg(raw.load),
    });
  }

  return [...byEx.values()]
    .map((g) => {
      const chronological = [...g.byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
      const points = chronological
        .filter((e) => e.numeric_load != null)
        .map((e) => ({ date: e.date, value: e.numeric_load }));
      const first = chronological[0] ?? null;
      const last = chronological.at(-1) ?? null;
      const bestLoad = points.length ? Math.max(...points.map((p) => p.value)) : null;
      return {
        exercise_id: g.exercise_id,
        exercise_name: g.exercise_name,
        category: g.category,
        sessions: chronological.length,
        first,
        last,
        best_load: bestLoad,
        variation: points.length >= 2 ? variation(points[0].value, points.at(-1).value) : null,
        points,
      };
    })
    .sort((a, b) => b.sessions - a.sessions || a.exercise_name.localeCompare(b.exercise_name, 'pt-BR'));
}

export function buildWhatsAppProgressSummary({
  studentName = '',
  phone = '',
  attendance30d = 0,
  loadProgression = [],
  assessmentsSummary = [],
  customText = null,
} = {}) {
  let text = customText;
  if (text == null) {
    const firstName = String(studentName ?? '').trim().split(/\s+/)[0] || 'aluno(a)';
    const lines = [`Olá, ${firstName}!`, '', 'Segue seu resumo de evolução na *Rosa Maria Health Club*:'];

    if (attendance30d > 0) {
      lines.push(`• Frequência (últimos 30 dias): ${attendance30d} treino(s) registrado(s)`);
    }

    const loadHighlights = (loadProgression ?? []).filter((it) => it.last?.load).slice(0, 5);
    if (loadHighlights.length > 0) {
      lines.push('', '*Progressão de cargas:*');
      for (const item of loadHighlights) {
        if (item.first?.numeric_load != null && item.last?.numeric_load != null && item.first.numeric_load !== item.last.numeric_load) {
          lines.push(`• ${item.exercise_name}: ${item.first.load} → ${item.last.load}`);
        } else {
          lines.push(`• ${item.exercise_name}: ${item.last.load}`);
        }
      }
    }

    const measureHighlights = (assessmentsSummary ?? []).filter((s) => s.last).slice(0, 5);
    if (measureHighlights.length > 0) {
      lines.push('', '*Avaliações físicas:*');
      for (const s of measureHighlights) {
        if (s.first && s.last && s.first.value !== s.last.value) {
          lines.push(`• ${s.type.name}: ${formatNumber(s.first.value)} ${s.type.unit} → ${formatNumber(s.last.value)} ${s.type.unit} (${formatDateBR(s.last.date)})`);
        } else {
          lines.push(`• ${s.type.name}: ${formatNumber(s.last.value)} ${s.type.unit} (${formatDateBR(s.last.date)})`);
        }
      }
    }

    lines.push('', 'Seguimos firmes na sua evolução! Qualquer ajuste, alinhamos juntas no estúdio.');
    text = lines.join('\n');
  }

  let digits = String(phone ?? '').replace(/\D/g, '');
  if ((digits.length === 10 || digits.length === 11) && !digits.startsWith('55')) {
    digits = `55${digits}`;
  }
  const encoded = encodeURIComponent(text);
  const whatsappUrl = digits.length >= 12 ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  return { text, whatsappUrl };
}
