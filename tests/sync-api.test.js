// Sincronização do celular pela API (ADR-0002, card #77): device token, cópia, envio idempotente,
// conflito de presença (RN-01) pelo ponto de extensão e resolução do aviso device_stale.
import http from 'node:http';
import crypto from 'node:crypto';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as devices from '../server/services/devices.js';
import * as auth from '../server/services/auth.js';
import { setAttendance, ensureDay } from '../server/services/appointments.js';
import { injectRecordConflict } from '../server/services/sync-conflicts-hook.js';
import { toISODate, addDays } from '../shared/domain/time.js';

const PASSWORD = 'Cafe-da-manha-2026';
let db;
let server;
let base;
let cookie;
let device;
let apptId;
let blockId;
let exerciseId;
const conflicts = [];

async function call(method, routePath, opts = {}) {
  const { body, cookieHeader } = opts;
  const token = 'token' in opts ? opts.token : device.device_token;
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookieHeader) headers.Cookie = cookieHeader;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(`${base}/api${routePath}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const op = (kind, payload, extra = {}) => ({
  op_uid: crypto.randomUUID(), format: 1, kind, created_at: new Date().toISOString(), payload, ...extra,
});

beforeAll(async () => {
  db = openDb(':memory:');
  auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa Maria' });
  cookie = `rm_session=${auth.login(db, { username: 'rosa', password: PASSWORD, ip: '127.0.0.1' }).token}`;
  device = devices.registerDevice(db, { platform: 'android' });
  // Dados mínimos: um aluno com programação para hoje (cria os atendimentos da janela).
  const student = db.prepare("INSERT INTO students (name) VALUES ('Ana Teste')").run();
  const exercise = db.prepare("INSERT INTO exercises (name, category) VALUES ('Agachamento', 'Pernas')").run();
  exerciseId = Number(exercise.lastInsertRowid);
  const block = db.prepare("INSERT INTO blocks (name) VALUES ('Treino A')").run();
  blockId = Number(block.lastInsertRowid);
  db.prepare('INSERT INTO block_items (block_id, exercise_id, position, sets, reps) VALUES (?, ?, 0, 3, \'10\')').run(blockId, exerciseId);
  const schedule = db.prepare(`INSERT INTO schedules (student_id, weekday, start_time, duration_min, starts_on)
    VALUES (?, ?, '07:00', 60, ?)`).run(Number(student.lastInsertRowid), new Date().getDay(), addDays(toISODate(), -60));
  db.prepare('INSERT INTO schedule_blocks (schedule_id, block_id, position) VALUES (?, ?, 0)').run(Number(schedule.lastInsertRowid), blockId);
  ensureDay(db, toISODate());
  server = http.createServer(createApp(db));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => {
  conflicts.length = 0;
  injectRecordConflict((conflict) => { conflicts.push(conflict); return { result: 'conflict' }; });
  apptId = db.prepare("SELECT id FROM appointments WHERE date = ? AND schedule_id IS NOT NULL").get(toISODate()).id;
});

afterAll(async () => {
  injectRecordConflict(null);
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

describe('autenticação do celular', () => {
  it('recusa sem token e com token errado (SYNC-302)', async () => {
    for (const token of [undefined, 'nao-existe']) {
      const res = await call('GET', '/sync/snapshot', { token });
      expect(res.status).toBe(401);
      expect((await res.json()).code).toBe('SYNC-302');
    }
    expect((await call('POST', '/sync/push', { token: 'x', body: { ops: [] } })).status).toBe(401);
  });

  it('a sessão de usuário não serve para o celular', async () => {
    const res = await call('GET', '/sync/snapshot', { token: undefined, cookieHeader: cookie });
    expect(res.status).toBe(401);
  });

  it('revogar o celular invalida o token', async () => {
    const other = devices.registerDevice(db, { platform: 'iphone' });
    expect((await call('GET', '/sync/snapshot', { token: other.device_token })).status).toBe(200);
    devices.revokeDevice(db, other.device_id);
    expect((await call('GET', '/sync/snapshot', { token: other.device_token })).status).toBe(401);
  });
});

describe('cópia para o celular', () => {
  it('traz a janela, o treino do dia e grava last_sync_at', async () => {
    db.prepare(`INSERT INTO notifications (kind, ref_type, ref_id, title, requires_action)
      VALUES ('device_stale', 'device', ?, 'Sem sincronizar', 1)`).run(device.device_id);
    const res = await call('GET', '/sync/snapshot');
    expect(res.status).toBe(200);
    const snap = await res.json();
    expect(snap.from).toBe(addDays(toISODate(), -30));
    expect(snap.to).toBe(addDays(toISODate(), 14));
    expect(snap.sync_format_max).toBe(1);
    const today = snap.days.find((d) => d.date === toISODate());
    const appt = today.appointments.find((a) => a.id === apptId);
    expect(appt.blocks[0].items[0].exercise_name).toBe('Agachamento');
    expect(appt.version).toBe(0);
    expect(snap.students.map((s) => s.name)).toContain('Ana Teste');
    expect(JSON.stringify(snap)).not.toMatch(/anamnese|restriction|token_hash/i);
    const row = db.prepare('SELECT last_sync_at FROM devices WHERE id = ?').get(device.device_id);
    expect(row.last_sync_at).not.toBeNull();
    const notice = db.prepare("SELECT resolved_at FROM notifications WHERE ref_id = ? AND kind = 'device_stale'").get(device.device_id);
    expect(notice.resolved_at).not.toBeNull();
  });
});

describe('envio do celular (POST /sync/push)', () => {
  it('aplica presença e é idempotente pelo op_uid', async () => {
    const operation = op('attendance.set', { appointment_id: apptId, status: 'presente' }, { base_version: 0 });
    const first = await (await call('POST', '/sync/push', { body: { ops: [operation] } })).json();
    expect(first.results[0]).toMatchObject({ op_uid: operation.op_uid, result: 'applied', duplicate: false });
    const again = await (await call('POST', '/sync/push', { body: { ops: [operation] } })).json();
    expect(again.results[0]).toMatchObject({ result: 'applied', duplicate: true });
    const appt = db.prepare('SELECT attendance, version, attendance_changed_by FROM appointments WHERE id = ?').get(apptId);
    expect(appt).toMatchObject({ attendance: 'presente', version: 1, attendance_changed_by: device.device_id });
  });

  it('conflito de presença: a mudança mais antiga do celular perde para o computador', async () => {
    setAttendance(db, apptId, 'falta');
    const before = db.prepare('SELECT version FROM appointments WHERE id = ?').get(apptId).version;
    const stale = op('attendance.set', { appointment_id: apptId, status: 'presente' }, {
      base_version: before - 1,
      created_at: new Date(Date.now() - 120000).toISOString(),
    });
    const res = await (await call('POST', '/sync/push', { body: { ops: [stale] } })).json();
    expect(res.results[0]).toMatchObject({ result: 'conflict', winner: 'computer' });
    expect(conflicts[0]).toMatchObject({ kind: 'attendance', appointment_id: apptId, winner: 'computer' });
    expect(db.prepare('SELECT attendance FROM appointments WHERE id = ?').get(apptId).attendance).toBe('falta');
  });

  it('conflito de presença: a mudança mais recente do celular vale', async () => {
    setAttendance(db, apptId, 'presente');
    const before = db.prepare('SELECT version FROM appointments WHERE id = ?').get(apptId).version;
    setAttendance(db, apptId, 'falta');
    const newer = op('attendance.set', { appointment_id: apptId, status: 'presente' }, {
      base_version: before,
      created_at: new Date(Date.now() + 60000).toISOString(),
    });
    const res = await (await call('POST', '/sync/push', { body: { ops: [newer] } })).json();
    expect(res.results[0]).toMatchObject({ result: 'conflict', winner: 'device' });
    expect(db.prepare('SELECT attendance FROM appointments WHERE id = ?').get(apptId).attendance).toBe('presente');
  });

  it('marcação de exercício: aplica, é idempotente, e falta trava com SYNC-204', async () => {
    const markUid = crypto.randomUUID();
    const set = op('exercise_mark.set', {
      mark_uid: markUid, appointment_id: apptId, block_id: blockId, position: 0, exercise_id: exerciseId, snapshot: {},
    });
    const res = await (await call('POST', '/sync/push', { body: { ops: [set] } })).json();
    expect(res.results[0]).toMatchObject({ result: 'applied', target_type: 'exercise_mark' });
    const row = db.prepare('SELECT origin FROM exercise_marks WHERE uid = ?').get(markUid);
    expect(row.origin).toBe(device.name);
    const second = op('exercise_mark.set', {
      mark_uid: crypto.randomUUID(), appointment_id: apptId, block_id: blockId, position: 0, exercise_id: exerciseId, snapshot: {},
    });
    const dup = await (await call('POST', '/sync/push', { body: { ops: [second] } })).json();
    expect(dup.results[0].result).toBe('applied');
    setAttendance(db, apptId, 'falta');
    const locked = op('exercise_mark.set', {
      mark_uid: crypto.randomUUID(), appointment_id: apptId, block_id: blockId, position: 0, exercise_id: exerciseId, snapshot: {},
    });
    const lockedRes = await (await call('POST', '/sync/push', { body: { ops: [locked] } })).json();
    expect(lockedRes.results[0]).toMatchObject({ result: 'rejected', error_code: 'SYNC-204' });
    setAttendance(db, apptId, 'presente');
  });

  it('atendimento que não existe é rejeitado com SYNC-202 e a operação recebe resultado final', async () => {
    const lost = op('attendance.set', { appointment_id: 999999, status: 'presente' }, { base_version: 0 });
    const res = await (await call('POST', '/sync/push', { body: { ops: [lost] } })).json();
    expect(res.results[0]).toMatchObject({ result: 'rejected', error_code: 'SYNC-202' });
  });

  it('formato desconhecido recusa o lote inteiro (SYNC-201) e não grava nada', async () => {
    const before = db.prepare('SELECT COUNT(*) AS n FROM sync_ops').get().n;
    const good = op('attendance.set', { appointment_id: apptId, status: 'falta' }, { base_version: 0 });
    const bad = op('treino.inteiro', {}, {});
    const res = await call('POST', '/sync/push', { body: { ops: [good, bad] } });
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe('SYNC-201');
    expect(db.prepare('SELECT COUNT(*) AS n FROM sync_ops').get().n).toBe(before);
  });

  it('lote vazio ou acima de 100 operações também é recusado', async () => {
    expect((await call('POST', '/sync/push', { body: { ops: [] } })).status).toBe(400);
    const many = Array.from({ length: 101 }, () => op('attendance.set', { appointment_id: apptId, status: 'presente' }, { base_version: 0 }));
    expect((await call('POST', '/sync/push', { body: { ops: many } })).status).toBe(400);
  });
});
