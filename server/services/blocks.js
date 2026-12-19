import { nowIso, tx } from '../db.js';
import { AppError, assertValid, notFound } from './errors.js';
import { activeRestrictionsByStudents } from './health.js';
import {
  validateBlock, normalizeItem, blockStructureChanged, copyName, duplicateBlock,
} from '../../shared/domain/blocks.js';

export function blockItems(db, blockId) {
  return db.prepare(`
    SELECT bi.*, e.name AS exercise_name, e.category, e.photo
    FROM block_items bi JOIN exercises e ON e.id = bi.exercise_id
    WHERE bi.block_id = ? ORDER BY bi.position`).all(blockId);
}

/** Alunos/programações ativas que usam o bloco. */
export function blockUsage(db, blockId) {
  return db.prepare(`
    SELECT s.id AS schedule_id, s.weekday, s.start_time, st.id AS student_id, st.name AS student_name
    FROM schedule_blocks sb
    JOIN schedules s ON s.id = sb.schedule_id AND s.ends_on IS NULL
    JOIN students st ON st.id = s.student_id
    WHERE sb.block_id = ? ORDER BY st.name, s.weekday, s.start_time`).all(blockId);
}

export function listBlocks(db) {
  const rows = db.prepare('SELECT * FROM blocks ORDER BY active DESC, name COLLATE NOCASE').all();
  return rows.map((b) => {
    const usage = blockUsage(db, b.id);
    return {
      ...b,
      active: !!b.active,
      items: blockItems(db, b.id),
      student_count: new Set(usage.map((u) => u.student_id)).size,
    };
  });
}

export function getBlock(db, id) {
  const b = db.prepare('SELECT * FROM blocks WHERE id = ?').get(id);
  if (!b) throw notFound('Bloco');
  const source = b.source_block_id ? db.prepare('SELECT id, name FROM blocks WHERE id = ?').get(b.source_block_id) : null;
  const usage = blockUsage(db, id);
  const byStudent = activeRestrictionsByStudents(db, usage.map((u) => u.student_id));
  const studentRestrictions = [];
  const seenStudents = new Set();
  for (const u of usage) {
    if (seenStudents.has(u.student_id)) continue;
    seenStudents.add(u.student_id);
    const list = byStudent.get(u.student_id) ?? [];
    if (list.length > 0) {
      studentRestrictions.push({ student_id: u.student_id, student_name: u.student_name, restrictions: list });
    }
  }
  return { ...b, active: !!b.active, items: blockItems(db, id), usage, source, student_restrictions: studentRestrictions };
}

function prepare(data) {
  const block = {
    name: String(data.name ?? '').trim().replace(/\s+/g, ' '),
    notes: String(data.notes ?? '').trim(),
    items: data.items ?? [],
  };
  assertValid(validateBlock(block));
  block.items = block.items.map((it, i) => normalizeItem(it, i));
  return block;
}

function assertExercisesExist(db, items) {
  const check = db.prepare('SELECT id FROM exercises WHERE id = ?');
  for (const it of items) if (!check.get(it.exercise_id)) throw new AppError(422, 'Exercício inexistente no bloco.');
}

function writeItems(db, blockId, items) {
  db.prepare('DELETE FROM block_items WHERE block_id = ?').run(blockId);
  const ins = db.prepare(`INSERT INTO block_items (block_id, exercise_id, position, sets, reps, load, rest, notes)
                          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  items.forEach((it, i) => ins.run(blockId, it.exercise_id, i, it.sets, it.reps, it.load, it.rest, it.notes));
}

function insertBlock(db, block, sourceId = null) {
  const { lastInsertRowid } = db.prepare('INSERT INTO blocks (name, notes, source_block_id) VALUES (?, ?, ?)')
    .run(block.name, block.notes, sourceId);
  const id = Number(lastInsertRowid);
  writeItems(db, id, block.items);
  return id;
}

export function createBlock(db, data) {
  const block = prepare(data);
  assertExercisesExist(db, block.items);
  return getBlock(db, tx(db, () => insertBlock(db, block)));
}

/**
 * Atualiza o bloco. Se ele estiver em uso e a estrutura mudar, exige
 * confirmação explícita (applyToAll) — nunca altera o treino dos alunos em silêncio.
 */
export function updateBlock(db, id, data, { applyToAll = false } = {}) {
  const current = getBlock(db, id);
  const block = prepare(data);
  assertExercisesExist(db, block.items);
  const changed = blockStructureChanged(current, block);
  const students = [...new Map(current.usage.map((u) => [u.student_id, u.student_name])).entries()];
  if (changed && current.usage.length > 0 && !applyToAll) {
    throw new AppError(409, 'Este bloco está na programação de alunos. Escolha como aplicar a alteração.', {
      code: 'BLOCK_IN_USE',
      students: students.map(([sid, name]) => ({ id: sid, name })),
      usage: current.usage,
    });
  }
  tx(db, () => {
    db.prepare('UPDATE blocks SET name = ?, notes = ?, version = version + ?, updated_at = ? WHERE id = ?')
      .run(block.name, block.notes, changed ? 1 : 0, nowIso(), id);
    if (changed) writeItems(db, id, block.items);
  });
  return getBlock(db, id);
}

/**
 * Salva as alterações como um bloco novo e independente. O original fica intacto.
 * Opcionalmente troca o bloco original pela cópia nas programações escolhidas.
 */
export function saveBlockAsCopy(db, id, data, reassignScheduleIds = []) {
  const original = getBlock(db, id);
  const block = prepare(data);
  assertExercisesExist(db, block.items);
  if (block.name === original.name) {
    block.name = copyName(original.name, db.prepare('SELECT name FROM blocks').all().map((r) => r.name));
  }
  const validSchedules = new Set(original.usage.map((u) => u.schedule_id));
  const newId = tx(db, () => {
    const nid = insertBlock(db, block, id);
    const swap = db.prepare('UPDATE schedule_blocks SET block_id = ? WHERE schedule_id = ? AND block_id = ?');
    for (const sid of reassignScheduleIds) {
      if (validSchedules.has(Number(sid))) swap.run(nid, Number(sid), id);
    }
    return nid;
  });
  return getBlock(db, newId);
}

export function duplicateBlockById(db, id) {
  const original = getBlock(db, id);
  const names = db.prepare('SELECT name FROM blocks').all().map((r) => r.name);
  const copy = duplicateBlock(original, copyName(original.name, names));
  return getBlock(db, tx(db, () => insertBlock(db, copy, id)));
}

export function setBlockActive(db, id, active) {
  const current = getBlock(db, id);
  if (!active && current.usage.length > 0) {
    throw new AppError(409, 'Remova o bloco da programação dos alunos antes de arquivá-lo.', { code: 'BLOCK_IN_USE', usage: current.usage });
  }
  db.prepare('UPDATE blocks SET active = ?, updated_at = ? WHERE id = ?').run(active ? 1 : 0, nowIso(), id);
  return getBlock(db, id);
}
