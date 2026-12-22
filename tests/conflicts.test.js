// Testes dos conflitos de alterações (RF-12, RN-01, CA-12.1..12.3, CA-17.3): serviço, aviso na central,
// troca e manter, e rotas HTTP com permissões. Banco em memória; servidor local sem porta fixa.
import http from 'node:http';
import crypto from 'node:crypto';
import { describe, it, expect, beforeEach, beforeAll, afterAll } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import { createStudent } from '../server/services/students.js';
import { registerDevice } from '../server/services/devices.js';
import { listNotifications } from '../server/services/notifications.js';
import { dashboard } from '../server/services/dashboard.js';
import {
  recordConflict, listConflicts, resolveConflict,
} from '../server/services/conflicts.js';
import { getAppointmentView } from '../server/services/appointments.js';
import { CONFLICT_TEXT } from '../shared/domain/conflict-texts.js';

const PASSWORD = 'cafe-da-manha-2026';
const SERVER_AT = '2026-12-20T10:00:00.000Z';
const DEVICE_AT = '2026-12-20T11:00:00.000Z';

// Código HTTP do erro lançado pelo serviço (ou undefined se não houve erro).
const statusOf = (fn) => { try { fn(); } catch (err) { return err.status; } return undefined; };

let db;
let studentId;
let deviceId;

beforeEach(() => {
  db = openDb(':memory:');
  studentId = createStudent(db, { name: 'Ana Souza' }).id;
  deviceId = registerDevice(db, { platform: 'android' }).device_id;
});

// Uids de operação em formato UUID (sync_ops exige 36 caracteres).
const UID_REJEITADA = '22222222-2222-2222-2222-222222222222';
const UID_RECUSADA = '33333333-3333-3333-3333-333333333333';
const UID_HTTP = '44444444-4444-4444-4444-444444444444';
const UID_SEGUNDO = '55555555-5555-5555-5555-555555555555';

// Operação já registrada no envio (sync_ops): sync_conflicts.op_uid é FK e o envio grava sync_ops antes do conflito.
function registerOp(database, opUid, device, result = 'conflict') {
  database.prepare(`INSERT INTO sync_ops (op_uid, device_id, kind, result, response) VALUES (?, ?, 'attendance.set', ?, '{}')`)
    .run(opUid, device, result);
}

// Cria um atendimento direto no banco (o foco aqui é o conflito, não a agenda).
function appointment({ attendance = 'presente', origin = null, kind = 'regular' } = {}) {
  const info = db.prepare(`INSERT INTO appointments (student_id, date, start_time, duration_min, kind, origin_appointment_id, attendance)
    VALUES (?, '2026-12-21', '07:00', 60, ?, ?, ?)`).run(studentId, kind, origin, attendance);
  return Number(info.lastInsertRowid);
}

// Conflito de presença em que o celular mudou depois (vale a presença do celular).
function presenceConflict(apptId, overrides = {}) {
  const opUid = overrides.opUid ?? crypto.randomUUID();
  registerOp(db, opUid, deviceId);
  return recordConflict(db, {
    opUid,
    kind: 'both_changed',
    rule: 'latest_wins',
    entityType: 'appointment',
    entityId: apptId,
    field: 'attendance',
    winner: 'device',
    serverValue: 'falta',
    serverChangedAt: SERVER_AT,
    serverChangedBy: 'computer',
    deviceValue: 'presente',
    deviceChangedAt: DEVICE_AT,
    deviceId,
    ...overrides,
  });
}

describe('recordConflict (aviso e registro)', () => {
  it('grava as duas versões, o nome do celular e o aviso para conferir', () => {
    const apptId = appointment({ attendance: 'presente' });
    const conflict = presenceConflict(apptId);
    expect(conflict).toMatchObject({
      kind: 'both_changed',
      rule: 'latest_wins',
      winner: 'device',
      status: 'open',
      can_swap: true,
      server: { value: 'falta', where: 'Computador' },
      device: { value: 'presente', device_name: 'Android', where: 'Celular' },
      student_name: 'Ana Souza',
    });
    const notices = listNotifications(db, 'open').items;
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({
      kind: 'conflict',
      title: CONFLICT_TEXT.noticeTitle,
      requires_action: true,
      target_route: `/conflitos/${conflict.id}`,
    });
  });

  it('recusa conflito sem versão vencedora, com código de erro SYNC e sem outra versão', () => {
    const apptId = appointment();
    registerOp(db, UID_REJEITADA, deviceId, 'rejected');
    const rejected = recordConflict(db, {
      opUid: UID_REJEITADA,
      kind: 'rejected',
      rule: 'target_missing',
      entityType: 'appointment',
      entityId: apptId,
      field: 'attendance',
      deviceValue: { status: 'presente' },
      deviceChangedAt: DEVICE_AT,
      deviceId,
      errorCode: 'SYNC-202',
    });
    expect(rejected).toMatchObject({ kind: 'rejected', winner: null, can_swap: false, error_code: 'SYNC-202' });
    expect(JSON.parse(rejected.device.value)).toEqual({ status: 'presente' });
    expect(listNotifications(db, 'open').items[0].title).toBe(CONFLICT_TEXT.noticeRejected);
  });

  it('rejeita dados fora do contrato (422)', () => {
    expect(statusOf(() => recordConflict(db, { kind: 'inventado', deviceId, deviceChangedAt: DEVICE_AT, opUid: 'x', entityType: 'appointment', rule: 'latest_wins', field: 'attendance' }))).toBe(422);
    expect(statusOf(() => recordConflict(db, { kind: 'both_changed', rule: 'latest_wins', entityType: 'appointment', opUid: 'x', field: 'attendance', deviceId, deviceChangedAt: DEVICE_AT }))).toBe(422);
  });
});

describe('listar conflitos (CA-12.3)', () => {
  it('lista os abertos com o contador e aceita o filtro all', () => {
    const apptId = appointment();
    presenceConflict(apptId);
    presenceConflict(apptId, { opUid: UID_SEGUNDO });
    const open = listConflicts(db);
    expect(open.open_count).toBe(2);
    expect(open.items).toHaveLength(2);
    expect(listConflicts(db, 'all').items).toHaveLength(2);
    expect(listConflicts(db, 'resolved').items).toHaveLength(0);
  });

  it('filtro desconhecido é recusado com 422', () => {
    expect(statusOf(() => listConflicts(db, 'qualquer'))).toBe(422);
  });
});

describe('resolver: manter ou trocar (CA-12.2)', () => {
  it('manter fecha o conflito e o aviso, sem mudar o atendimento', () => {
    const apptId = appointment({ attendance: 'presente' });
    const conflict = presenceConflict(apptId);
    const done = resolveConflict(db, conflict.id, 'keep');
    expect(done).toMatchObject({ status: 'resolved', resolution: 'kept' });
    expect(getAppointmentView(db, apptId).attendance).toBe('presente');
    expect(listNotifications(db, 'open').items).toHaveLength(0);
    expect(listConflicts(db).open_count).toBe(0);
  });

  it('trocar aplica a outra versão pela regra normal da presença', () => {
    const apptId = appointment({ attendance: 'presente' });
    const conflict = presenceConflict(apptId);
    const done = resolveConflict(db, conflict.id, 'swap');
    expect(done).toMatchObject({ status: 'resolved', resolution: 'swapped' });
    expect(getAppointmentView(db, apptId).attendance).toBe('falta');
  });

  it('exceção RN-01: falta remarcada não aceita trocar por presença (409) e o conflito continua aberto', () => {
    const apptId = appointment({ attendance: 'falta' });
    appointment({ attendance: 'pendente', origin: apptId, kind: 'remarcacao' });
    const conflict = presenceConflict(apptId, {
      rule: 'absence_rescheduled',
      winner: 'server',
      serverValue: 'falta',
      deviceValue: 'presente',
    });
    expect(conflict).toMatchObject({ winner: 'server', rule: 'absence_rescheduled', can_swap: false });
    expect(conflict.swap_blocked_reason).toContain('essa falta já foi remarcada para 21/12');
    expect(() => resolveConflict(db, conflict.id, 'swap')).toThrow(/já foi remarcada/);
    expect(listConflicts(db).open_count).toBe(1);
    expect(resolveConflict(db, conflict.id, 'keep')).toMatchObject({ resolution: 'kept' });
  });

  it('conflito recusado: "Entendi" mantém e a troca não é aceita', () => {
    const apptId = appointment();
    registerOp(db, UID_RECUSADA, deviceId, 'rejected');
    const rejected = recordConflict(db, {
      opUid: UID_RECUSADA, kind: 'rejected', rule: 'rule_violation', entityType: 'appointment', entityId: apptId,
      field: 'attendance', deviceValue: 'presente', deviceChangedAt: DEVICE_AT, deviceId, errorCode: 'SYNC-204',
    });
    expect(() => resolveConflict(db, rejected.id, 'swap')).toThrow();
    expect(resolveConflict(db, rejected.id, 'keep')).toMatchObject({ status: 'resolved', resolution: 'kept' });
  });

  it('não resolve duas vezes (409), escolha inválida (422) e conflito inexistente (404)', () => {
    const conflict = presenceConflict(appointment());
    resolveConflict(db, conflict.id, 'keep');
    expect(() => resolveConflict(db, conflict.id, 'keep')).toThrow(CONFLICT_TEXT.alreadyDone);
    expect(() => resolveConflict(db, 999, 'keep')).toThrow(/não foi encontrada/);
    const other = presenceConflict(appointment());
    expect(statusOf(() => resolveConflict(db, other.id, 'talvez'))).toBe(422);
  });
});

describe('Visão geral (CA-12.3)', () => {
  it('o painel conta os conflitos abertos', () => {
    presenceConflict(appointment());
    expect(dashboard(db).conflicts_open).toBe(1);
  });
});

describe('rotas HTTP dos conflitos', () => {
  let server;
  let base;
  let cookies;
  let conflictId;

  beforeAll(async () => {
    const httpDb = openDb(':memory:');
    auth.createUser(httpDb, { username: 'rosa', password: PASSWORD, name: 'Rosa Maria' });
    auth.createUser(httpDb, { username: 'nut', password: PASSWORD, name: 'Nutri', roleCode: 'nutritionist' });
    cookies = {};
    for (const [role, username] of [['personal', 'rosa'], ['nutritionist', 'nut']]) {
      const { token } = auth.login(httpDb, { username, password: PASSWORD, ip: '127.0.0.1' });
      cookies[role] = `rm_session=${token}`;
    }
    const sid = createStudent(httpDb, { name: 'Bia Lima' }).id;
    const dev = registerDevice(httpDb, { platform: 'iphone' }).device_id;
    const apptId = Number(httpDb.prepare(`INSERT INTO appointments (student_id, date, start_time, duration_min, attendance)
      VALUES (?, '2026-12-22', '08:00', 60, 'presente')`).run(sid).lastInsertRowid);
    registerOp(httpDb, UID_HTTP, dev);
    conflictId = recordConflict(httpDb, {
      opUid: UID_HTTP, kind: 'both_changed', rule: 'latest_wins', entityType: 'appointment', entityId: apptId,
      field: 'attendance', winner: 'device', serverValue: 'falta', serverChangedAt: SERVER_AT, serverChangedBy: 'computer',
      deviceValue: 'presente', deviceChangedAt: DEVICE_AT, deviceId: dev,
    }).id;
    server = http.createServer(createApp(httpDb));
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  const call = (role, url, { method = 'GET', body } = {}) => fetch(`${base}/api${url}`, {
    method,
    headers: { Cookie: cookies[role], ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });

  it('personal lista os conflitos abertos com o nome do celular', async () => {
    const res = await call('personal', '/conflicts');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.open_count).toBe(1);
    expect(body.items[0]).toMatchObject({ id: conflictId, device: { device_name: 'iPhone' } });
  });

  it('nutricionista não lista nem resolve conflitos (403)', async () => {
    expect((await call('nutritionist', '/conflicts')).status).toBe(403);
    expect((await call('nutritionist', `/conflicts/${conflictId}/resolve`, { method: 'POST', body: { choice: 'keep' } })).status).toBe(403);
  });

  it('filtro inválido responde 422 e escolha inválida também', async () => {
    expect((await call('personal', '/conflicts?status=xyz')).status).toBe(422);
    expect((await call('personal', `/conflicts/${conflictId}/resolve`, { method: 'POST', body: { choice: 'x' } })).status).toBe(422);
  });

  it('personal confere (manter) e o contador zera', async () => {
    const res = await call('personal', `/conflicts/${conflictId}/resolve`, { method: 'POST', body: { choice: 'keep' } });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: conflictId, status: 'resolved', resolution: 'kept' });
    expect((await (await call('personal', '/conflicts')).json()).open_count).toBe(0);
  });

  it('conflito inexistente responde 404 e id inválido responde 400', async () => {
    expect((await call('personal', '/conflicts/999/resolve', { method: 'POST', body: { choice: 'keep' } })).status).toBe(404);
    expect((await call('personal', '/conflicts/abc/resolve', { method: 'POST', body: { choice: 'keep' } })).status).toBe(400);
  });
});
