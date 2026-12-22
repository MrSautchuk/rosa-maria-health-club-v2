// Ligação do conflito de presença do envio (RN-01, RF-12, ADR-0002 §6): um push com conflito real grava
// a linha em sync_conflicts (com as duas versões) e o aviso na central. Banco em memória, sem servidor HTTP.
import crypto from 'node:crypto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { registerDevice } from '../server/services/devices.js';
import { setAttendance, ensureDay } from '../server/services/appointments.js';
import { pushOps } from '../server/services/sync-push.js';
import { wireSyncConflicts } from '../server/services/sync-conflicts-wiring.js';
import { injectRecordConflict } from '../server/services/sync-conflicts-hook.js';
import { listConflicts } from '../server/services/conflicts.js';
import { listNotifications } from '../server/services/notifications.js';
import { toISODate, addDays } from '../shared/domain/time.js';

let db;
let device;
let apptId;

const hourAgo = () => new Date(Date.now() - 60 * 60 * 1000).toISOString();
const attendanceOp = (opts) => ({
  op_uid: crypto.randomUUID(),
  format: 1,
  kind: 'attendance.set',
  created_at: opts.createdAt,
  payload: { appointment_id: apptId, status: opts.status },
  base_version: opts.baseVersion,
});

beforeEach(() => {
  db = openDb(':memory:');
  const reg = registerDevice(db, { platform: 'android' });
  device = { id: reg.device_id, name: reg.name };
  const student = db.prepare("INSERT INTO students (name) VALUES ('Ana Teste')").run();
  db.prepare(`INSERT INTO schedules (student_id, weekday, start_time, duration_min, starts_on)
    VALUES (?, ?, '07:00', 60, ?)`).run(Number(student.lastInsertRowid), new Date().getDay(), addDays(toISODate(), -60));
  ensureDay(db, toISODate());
  apptId = db.prepare('SELECT id FROM appointments WHERE date = ? AND schedule_id IS NOT NULL').get(toISODate()).id;
  wireSyncConflicts(db);
});

afterEach(() => {
  injectRecordConflict(null);
  db.close();
});

describe('conflito de presença no envio grava em sync_conflicts e na central', () => {
  it('computador mudou depois: vale o computador, grava o conflito com as duas versões e avisa na central', () => {
    setAttendance(db, apptId, 'falta');
    const op = attendanceOp({ createdAt: hourAgo(), status: 'presente', baseVersion: 0 });

    const res = pushOps(db, device, { ops: [op] });

    expect(res.results[0]).toMatchObject({ result: 'conflict', winner: 'computer' });
    const rows = db.prepare('SELECT * FROM sync_conflicts').all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      op_uid: op.op_uid,
      entity_type: 'appointment',
      entity_id: String(apptId),
      field: 'attendance',
      kind: 'both_changed',
      rule: 'latest_wins',
      winner: 'server',
      server_value: 'falta',
      server_changed_by: 'computer',
      device_value: 'presente',
      device_id: device.id,
      status: 'open',
    });
    const open = listConflicts(db).items;
    expect(open).toHaveLength(1);
    expect(open[0]).toMatchObject({ id: rows[0].id, winner: 'server', can_swap: true });
    const notices = listNotifications(db).items.filter((n) => n.kind === 'conflict');
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ ref_type: 'conflict', ref_id: String(rows[0].id) });
  });

  it('celular mudou depois: vale o celular e a presença do atendimento muda', () => {
    setAttendance(db, apptId, 'falta');
    const later = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const op = attendanceOp({ createdAt: later, status: 'presente', baseVersion: 0 });

    const res = pushOps(db, device, { ops: [op] });

    expect(res.results[0]).toMatchObject({ result: 'conflict', winner: 'device' });
    expect(db.prepare('SELECT attendance FROM appointments WHERE id = ?').get(apptId).attendance).toBe('presente');
    expect(db.prepare('SELECT winner FROM sync_conflicts').get().winner).toBe('device');
  });

  it('reenvio da mesma operação não cria segundo conflito', () => {
    setAttendance(db, apptId, 'falta');
    const op = attendanceOp({ createdAt: hourAgo(), status: 'presente', baseVersion: 0 });
    pushOps(db, device, { ops: [op] });

    const again = pushOps(db, device, { ops: [op] });

    expect(again.results[0]).toMatchObject({ duplicate: true });
    expect(db.prepare('SELECT COUNT(*) AS n FROM sync_conflicts').get().n).toBe(1);
  });
});
