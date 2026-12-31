import fs from 'node:fs';
import path from 'node:path';
import { nowIso } from '../db.js';
import { AppError, assertValid, notFound } from './errors.js';
import { validateExercise } from '../../shared/domain/validation.js';

export const PHOTO_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

// B3: assinatura (magic bytes) de cada formato. O Content-Type que o navegador envia não basta:
// o arquivo tem de ser mesmo do tipo declarado. WebP: "RIFF" no início e "WEBP" nos bytes 8 a 11.
const PHOTO_SIGNATURES = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
};
const hasPhotoSignature = (buffer, mime) => PHOTO_SIGNATURES[mime]?.(buffer) === true;

const clean = (d) => ({
  name: String(d.name ?? '').trim().replace(/\s+/g, ' '),
  category: String(d.category ?? '').trim(),
  description: String(d.description ?? '').trim(),
});

export function listExercises(db) {
  return db.prepare(`
    SELECT e.*, (SELECT COUNT(DISTINCT bi.block_id) FROM block_items bi
                 JOIN blocks b ON b.id = bi.block_id AND b.active = 1
                 WHERE bi.exercise_id = e.id) AS block_count
    FROM exercises e ORDER BY e.name COLLATE NOCASE`).all()
    .map((e) => ({ ...e, active: !!e.active }));
}

export function getExercise(db, id) {
  const row = db.prepare('SELECT * FROM exercises WHERE id = ?').get(id);
  if (!row) throw notFound('Exercício');
  return { ...row, active: !!row.active };
}

export function listCategories(db) {
  return db.prepare("SELECT DISTINCT category FROM exercises WHERE category <> '' ORDER BY category").all().map((r) => r.category);
}

export function createExercise(db, data) {
  const e = clean(data);
  assertValid(validateExercise(e));
  const { lastInsertRowid } = db.prepare('INSERT INTO exercises (name, category, description) VALUES (?, ?, ?)')
    .run(e.name, e.category, e.description);
  return getExercise(db, Number(lastInsertRowid));
}

export function updateExercise(db, id, data) {
  const current = getExercise(db, id);
  const e = clean({ ...current, ...data });
  assertValid(validateExercise(e));
  const active = data.active === undefined ? current.active : !!data.active;
  db.prepare('UPDATE exercises SET name = ?, category = ?, description = ?, active = ?, updated_at = ? WHERE id = ?')
    .run(e.name, e.category, e.description, active ? 1 : 0, nowIso(), id);
  return getExercise(db, id);
}

/** Grava (ou substitui) a foto do aparelho em disco. */
export function setExercisePhoto(db, uploadsDir, id, buffer, mime) {
  const current = getExercise(db, id);
  const ext = PHOTO_TYPES[mime];
  if (!ext) throw new AppError(415, 'Formato não suportado. Use JPG, PNG ou WebP.');
  if (!buffer?.length) throw new AppError(400, 'Arquivo vazio.');
  if (buffer.length > MAX_PHOTO_BYTES) throw new AppError(413, 'Foto muito grande (máximo 5 MB).');
  if (!hasPhotoSignature(buffer, mime)) throw new AppError(415, 'Formato não suportado. Use JPG, PNG ou WebP.');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const filename = `aparelho-${id}-${Date.now()}.${ext}`;
  try {
    fs.writeFileSync(path.join(uploadsDir, filename), buffer);
  } catch {
    throw new AppError(500, 'Não foi possível salvar a foto no servidor. Tente novamente.');
  }
  db.prepare('UPDATE exercises SET photo = ?, updated_at = ? WHERE id = ?').run(filename, nowIso(), id);
  removeFile(uploadsDir, current.photo);
  return getExercise(db, id);
}

export function removeExercisePhoto(db, uploadsDir, id) {
  const current = getExercise(db, id);
  db.prepare('UPDATE exercises SET photo = NULL, updated_at = ? WHERE id = ?').run(nowIso(), id);
  removeFile(uploadsDir, current.photo);
  return getExercise(db, id);
}

function removeFile(dir, filename) {
  if (!filename) return;
  try { fs.unlinkSync(path.join(dir, path.basename(filename))); } catch { /* já não existe */ }
}
