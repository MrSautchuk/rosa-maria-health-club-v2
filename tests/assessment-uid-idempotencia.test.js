// Avaliação do celular sem duplicar (RN-02, CA-11.7, ADR-0002 §5): o POST /students/{id}/assessments aceita
// assessment_uid e, com um uid já usado, devolve a avaliação existente. O envio (sync-push) grava o mesmo uid.
// Cobre os dois caminhos e a mistura deles. Banco em memória; servidor local sem porta fixa.
import http from 'node:http';
import crypto from 'node:crypto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import { createStudent } from '../server/services/students.js';
import { registerDevice } from '../server/services/devices.js';
import { createMeasurementType, listAssessments } from '../server/services/assessments.js';
import { pushOps } from '../server/services/sync-push.js';
import { SYNC_FORMAT } from '../server/services/sync-snapshot.js';

const PASSWORD = 'cafe-da-manha-2026';

let db;
let server;
let base;
let cookie;
let studentId;
let otherStudentId;
let typeId;
let device;

beforeEach(async () => {
  db = openDb(':memory:');
  auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa Maria' });
  cookie = `rm_session=${auth.login(db, { username: 'rosa', password: PASSWORD, ip: '127.0.0.1' }).token}`;
  studentId = createStudent(db, { name: 'Ana Souza' }).id;
  otherStudentId = createStudent(db, { name: 'Bia Lima' }).id;
  typeId = createMeasurementType(db, { name: 'Peso', unit: 'kg' }).id;
  const reg = registerDevice(db, { platform: 'android' });
  device = { id: reg.device_id, name: reg.name };
  server = http.createServer(createApp(db));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

// Lança pelo computador (POST) para o aluno dado. extra entra no corpo (ex.: assessment_uid).
const postTo = (sid, extra = {}) => fetch(`${base}/api/students/${sid}/assessments`, {
  method: 'POST',
  headers: { Cookie: cookie, 'Content-Type': 'application/json' },
  body: JSON.stringify({ date: '2026-12-20', values: { [typeId]: '64,5' }, ...extra }),
});

// Manda uma operação assessment.create pelo envio do celular, como a fila faz (op_uid = assessment_uid).
const pushAssessment = (uid, sid = studentId, opUid = uid) => pushOps(db, device, {
  ops: [{
    op_uid: opUid,
    format: SYNC_FORMAT,
    kind: 'assessment.create',
    created_at: new Date().toISOString(),
    payload: { assessment_uid: uid, student_id: sid, date: '2026-12-20', notes: '', values: { [typeId]: '64,5' } },
  }],
});

const countAssessments = (sid = studentId) => listAssessments(db, sid).length;

describe('POST /students/{id}/assessments com assessment_uid', () => {
  it('reenvio do mesmo uid devolve a mesma avaliação e não cria a segunda', async () => {
    const uid = crypto.randomUUID();
    const first = await postTo(studentId, { assessment_uid: uid });
    const second = await postTo(studentId, { assessment_uid: uid });

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    const a = await first.json();
    const b = await second.json();
    expect(b.id).toBe(a.id);
    expect(countAssessments()).toBe(1);
  });

  it('uid que não é UUID responde 422 e nada é criado', async () => {
    const res = await postTo(studentId, { assessment_uid: 'nao-e-uuid' });
    expect(res.status).toBe(422);
    expect(countAssessments()).toBe(0);
  });

  it('uid já usado por outro aluno responde 409 e não cria nada', async () => {
    const uid = crypto.randomUUID();
    expect((await postTo(studentId, { assessment_uid: uid })).status).toBe(200);
    const res = await postTo(otherStudentId, { assessment_uid: uid });
    expect(res.status).toBe(409);
    expect(countAssessments(otherStudentId)).toBe(0);
    expect(countAssessments()).toBe(1);
  });

  it('sem assessment_uid, cada lançamento continua criando uma avaliação', async () => {
    expect((await postTo(studentId)).status).toBe(200);
    expect((await postTo(studentId)).status).toBe(200);
    expect(countAssessments()).toBe(2);
  });
});

describe('envio do celular (assessment.create) com o mesmo uid', () => {
  it('reenvio da mesma operação não cria segunda avaliação', () => {
    const uid = crypto.randomUUID();
    const first = pushAssessment(uid);
    const again = pushAssessment(uid);

    expect(first.results[0]).toMatchObject({ result: 'applied', duplicate: false });
    expect(again.results[0]).toMatchObject({ duplicate: true });
    expect(countAssessments()).toBe(1);
  });

  it('uid de outro aluno é recusado (SYNC-205) e nada é criado para ele', () => {
    const uid = crypto.randomUUID();
    pushAssessment(uid);
    // Outra operação (op_uid novo) com o mesmo assessment_uid: a regra do uid é que barra, não a da operação.
    const res = pushAssessment(uid, otherStudentId, crypto.randomUUID());

    expect(res.results[0]).toMatchObject({ result: 'rejected', error_code: 'SYNC-205' });
    expect(countAssessments(otherStudentId)).toBe(0);
    expect(countAssessments()).toBe(1);
  });
});

describe('mistura de caminhos com o mesmo uid', () => {
  it('lançado pelo computador antes; o envio do celular com o mesmo uid não duplica', async () => {
    const uid = crypto.randomUUID();
    const created = await (await postTo(studentId, { assessment_uid: uid })).json();

    const res = pushAssessment(uid);

    expect(res.results[0]).toMatchObject({ result: 'applied', target_type: 'assessment', target_id: created.id });
    expect(countAssessments()).toBe(1);
  });

  it('enviado pelo celular antes; o lançamento do computador com o mesmo uid não duplica', async () => {
    const uid = crypto.randomUUID();
    const sent = pushAssessment(uid);

    const res = await postTo(studentId, { assessment_uid: uid });

    expect(res.status).toBe(200);
    expect((await res.json()).id).toBe(sent.results[0].target_id);
    expect(countAssessments()).toBe(1);
  });
});
