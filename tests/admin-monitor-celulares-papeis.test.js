// Monitoramento: conexões ativas por papel no card Celulares (24/12/2026). Conta sessões não vencidas e não
// revogadas (listSessions) por papel. Alunos não têm sessão: sempre 0. Superuser fica fora das três linhas.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import * as auth from '../server/services/auth.js';
import { listSessions } from '../server/services/admin-sessions.js';
import { connectionLines, countConnectionsByRole } from '../server/services/admin-monitor.js';

const PASSWORD = 'cafe-da-manha-2026';

describe('contagem de conexões por papel (funções puras)', () => {
  it('conta personal e nutricionista; superuser e alunos não entram na contagem por sessão', () => {
    const sessions = [
      { user: { role_code: 'personal' } },
      { user: { role_code: 'personal' } },
      { user: { role_code: 'nutritionist' } },
      { user: { role_code: 'superuser' } },
    ];
    expect(countConnectionsByRole(sessions)).toEqual({ personal: 2, alunos: 0, nutritionist: 1 });
  });

  it('sem sessões, tudo zero', () => {
    expect(countConnectionsByRole([])).toEqual({ personal: 0, alunos: 0, nutritionist: 0 });
  });

  it('as três linhas do card com singular e plural corretos', () => {
    expect(connectionLines({ personal: 1, alunos: 0, nutritionist: 3 })).toEqual([
      'Personal: 1 conexão ativa',
      'Alunos: 0 conexões ativas',
      'Nutricionista: 3 conexões ativas',
    ]);
  });
});

describe('contagem com sessões reais no banco', () => {
  let db;
  beforeEach(() => {
    db = openDb(':memory:');
    auth.clearRateLimit();
    auth.createUser(db, { username: 'allan', password: PASSWORD, name: 'Allan', roleCode: 'superuser' });
    auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
    auth.createUser(db, { username: 'nut', password: PASSWORD, name: 'Nutri', roleCode: 'nutritionist' });
  });
  afterEach(() => db.close());

  it('duas sessões da Rosa, uma da nutricionista e uma do superuser: 2, 0 e 1 (superuser fora)', () => {
    auth.login(db, { username: 'rosa', password: PASSWORD, ip: '127.0.0.1' });
    auth.login(db, { username: 'rosa', password: PASSWORD, ip: '127.0.0.2' });
    auth.login(db, { username: 'nut', password: PASSWORD, ip: '127.0.0.3' });
    auth.login(db, { username: 'allan', password: PASSWORD, ip: '127.0.0.4' });
    const counts = countConnectionsByRole(listSessions(db, null, new Date()));
    expect(counts).toEqual({ personal: 2, alunos: 0, nutritionist: 1 });
  });
});
