// M1: celular do profissional some junto com ele. Desativar ou excluir o usuário revoga os aparelhos dele
// (AUTH-305). Redefinir senha não revoga. Aparelho sem dono (anterior ao v3) segue valendo.
import { describe, it, expect, beforeEach } from 'vitest';
import { openDb } from '../server/db.js';
import * as auth from '../server/services/auth.js';
import * as admin from '../server/services/admin-users.js';
import * as devices from '../server/services/devices.js';
import { requireDevice } from '../server/middleware/require-device.js';

const PASSWORD = 'Treino-Seguro-2026!';
let db;
let actor;

// Passa o token pelo middleware de verdade. Devolve o erro, ou null se o aparelho passou.
function checkDevice(token) {
  let error = null;
  let passed = false;
  const req = { headers: { authorization: `Bearer ${token}` } };
  try {
    requireDevice(db)(req, {}, () => { passed = true; });
  } catch (err) {
    error = err;
  }
  return { error, passed };
}

function celularDe(userId, platform = 'android') {
  return devices.registerDevice(db, { platform }, userId);
}

beforeEach(() => {
  auth.clearRateLimit();
  db = openDb(':memory:');
  const allan = auth.createUser(db, { username: 'allan', password: PASSWORD, name: 'Allan', roleCode: 'superuser' });
  actor = { id: allan.id, username: 'allan', role_code: 'superuser' };
});

describe('M1: desativar ou excluir o profissional revoga o celular dele', () => {
  it('celular do profissional ativo passa', () => {
    const rosa = auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
    const { device_token } = celularDe(rosa.id);
    expect(checkDevice(device_token).passed).toBe(true);
  });

  it('desativar pelo painel derruba o celular (AUTH-305)', () => {
    const rosa = auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
    const { device_token } = celularDe(rosa.id);
    admin.updateUser(db, actor, rosa.id, { active: false });
    const { error, passed } = checkDevice(device_token);
    expect(passed).toBe(false);
    expect(error.status).toBe(401);
    expect(error.code).toBe('AUTH-305');
  });

  it('desativar pelo terminal (setUserActive) também derruba o celular', () => {
    const rosa = auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
    const { device_token } = celularDe(rosa.id);
    auth.setUserActive(db, 'rosa', false);
    expect(checkDevice(device_token).error.code).toBe('AUTH-305');
  });

  it('excluir o profissional sem histórico revoga o celular antes de apagar (não vira "sem dono")', () => {
    const ana = auth.createUser(db, { username: 'ana', password: PASSWORD, name: 'Ana', roleCode: 'personal' });
    const { device_id, device_token } = celularDe(ana.id);
    const out = admin.deleteUser(db, actor, ana.id);
    expect(out.deleted).toBe(true);
    const row = db.prepare('SELECT revoked_at FROM devices WHERE id = ?').get(device_id);
    expect(row.revoked_at).not.toBeNull();
    expect(checkDevice(device_token).error.code).toBe('AUTH-305');
  });

  it('redefinir a senha NÃO revoga o celular', () => {
    const rosa = auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
    const { device_token } = celularDe(rosa.id);
    admin.resetPassword(db, actor, rosa.id);
    expect(checkDevice(device_token).passed).toBe(true);
  });

  it('aparelho sem dono (user_id NULL, de antes do v3) continua valendo', () => {
    const rosa = auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
    const legado = celularDe(null, 'iphone');
    admin.updateUser(db, actor, rosa.id, { active: false });
    expect(checkDevice(legado.device_token).passed).toBe(true);
  });

  it('o celular de outro profissional não é afetado', () => {
    const rosa = auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
    const nut = auth.createUser(db, { username: 'nut', password: PASSWORD, name: 'Nut', roleCode: 'nutritionist' });
    const doNut = celularDe(nut.id, 'iphone');
    admin.updateUser(db, actor, rosa.id, { active: false });
    expect(checkDevice(doNut.device_token).passed).toBe(true);
  });
});
