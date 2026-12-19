// Blocos de treino: prescrição (séries, repetições, carga...) pertence ao item do
// bloco, não ao cadastro global do exercício.

const PARAM_FIELDS = ['sets', 'reps', 'load', 'rest', 'notes'];

export function normalizeItem(item, position) {
  return {
    exercise_id: Number(item.exercise_id),
    position,
    sets: item.sets === '' || item.sets == null ? null : Number(item.sets),
    reps: String(item.reps ?? '').trim(),
    load: String(item.load ?? '').trim(),
    rest: String(item.rest ?? '').trim(),
    notes: String(item.notes ?? '').trim(),
  };
}

/** @returns {Record<string,string>} erros por campo (vazio = válido) */
export function validateBlock(data) {
  const errors = {};
  if (!String(data.name ?? '').trim()) errors.name = 'Informe o nome do treino.';
  const items = data.items ?? [];
  if (items.length === 0) errors.items = 'Adicione pelo menos um exercício.';
  items.forEach((item, i) => {
    if (!item.exercise_id) errors[`items.${i}.exercise_id`] = 'Escolha o exercício.';
    const sets = item.sets === '' || item.sets == null ? null : Number(item.sets);
    if (sets == null || !Number.isInteger(sets) || sets < 1 || sets > 20) {
      errors[`items.${i}.sets`] = 'Séries: número inteiro de 1 a 20.';
    }
    if (!String(item.reps ?? '').trim()) errors[`items.${i}.reps`] = 'Informe as repetições.';
  });
  return errors;
}

/** A estrutura ou algum parâmetro mudou? (ordem, exercícios ou valores) */
export function blockStructureChanged(before, after) {
  const a = (before.items ?? []).map((it, i) => normalizeItem(it, i));
  const b = (after.items ?? []).map((it, i) => normalizeItem(it, i));
  if (a.length !== b.length) return true;
  return a.some((it, i) => it.exercise_id !== b[i].exercise_id ||
    PARAM_FIELDS.some((f) => it[f] !== b[i][f]));
}

/** Nome livre para a cópia: "Treino A (cópia)", "Treino A (cópia 2)"... */
export function copyName(name, existingNames = []) {
  const base = name.replace(/ \(cópia(?: \d+)?\)$/, '');
  const taken = new Set(existingNames);
  let candidate = `${base} (cópia)`;
  let n = 2;
  while (taken.has(candidate)) candidate = `${base} (cópia ${n++})`;
  return candidate;
}

/** Cópia independente do bloco (sem id), mantendo os parâmetros de cada item. */
export function duplicateBlock(block, newName) {
  return {
    name: newName,
    notes: block.notes ?? '',
    source_block_id: block.id ?? null,
    items: (block.items ?? []).map((it, i) => normalizeItem(it, i)),
  };
}

/**
 * Fotografia do bloco no momento da execução. É gravada junto com a execução,
 * então alterações futuras no bloco não reescrevem o passado.
 * @param {{id:number, name:string, items:Array<{exercise_name:string, category?:string}>}} block
 */
export function makeExecutionSnapshot(block) {
  return JSON.parse(JSON.stringify({
    block_id: block.id,
    block_name: block.name,
    items: (block.items ?? []).map((it) => ({
      exercise_id: it.exercise_id,
      exercise_name: it.exercise_name,
      category: it.category ?? '',
      sets: it.sets,
      reps: it.reps,
      load: it.load ?? '',
      rest: it.rest ?? '',
      notes: it.notes ?? '',
    })),
  }));
}
