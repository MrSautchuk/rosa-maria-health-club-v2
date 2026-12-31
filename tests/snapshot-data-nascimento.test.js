// Cópia para o celular leva a data de nascimento dos alunos ativos (decisão de 31/12/2026, para o aviso de
// aniversário no aparelho). Teste novo: chama o serviço direto, sem HTTP.
import { describe, it, expect } from 'vitest';
import { openDb } from '../server/db.js';
import { createStudent, updateStudent } from '../server/services/students.js';
import { buildSnapshot } from '../server/services/sync-snapshot.js';

describe('snapshot do celular: data de nascimento', () => {
  it('traz birth_date junto com internal_code, nos alunos ativos', () => {
    const db = openDb(':memory:');
    const ana = createStudent(db, { name: 'Ana', birth_date: '1990-03-15' });
    createStudent(db, { name: 'Bia' });
    const snapshot = buildSnapshot(db, { id: 'dev-1', name: 'Celular' }, new Date());
    expect(snapshot.students).toEqual([
      { id: ana.id, name: 'Ana', internal_code: ana.internal_code, birth_date: '1990-03-15' },
      expect.objectContaining({ name: 'Bia', birth_date: null }),
    ]);
    db.close();
  });

  it('aluno inativo sai do snapshot', () => {
    const db = openDb(':memory:');
    const ana = createStudent(db, { name: 'Ana', birth_date: '1990-03-15' });
    updateStudent(db, ana.id, { active: false });
    expect(buildSnapshot(db, { id: 'dev-1', name: 'Celular' }, new Date()).students).toEqual([]);
    db.close();
  });
});
