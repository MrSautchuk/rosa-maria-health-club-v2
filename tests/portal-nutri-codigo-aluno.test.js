// Portal da nutricionista (decisão D4, 31/12/2026): código interno RM-XXXX e data de nascimento do aluno.
// Cobre a migração 4 (colunas, preenchimento dos alunos antigos, índice único), o próximo código em createStudent
// (sem repetir, nem depois de excluir o último aluno) e a validação de birth_date. Banco em memória.
import { describe, it, expect } from 'vitest';
import { openDb } from '../server/db.js';
import { migrate, SCHEMA_VERSION } from '../server/migrations.js';
import { createStudent, updateStudent, getStudent } from '../server/services/students.js';
import { deleteStudentForAdmin } from '../server/services/admin-students.js';
import { formatInternalCode } from '../shared/domain/student-code.js';

const ATOR = { id: 1, username: 'allan', role_code: 'superuser' };
const versao = (db) => db.prepare('PRAGMA user_version').get().user_version;

// Deixa o banco como estava na versão 3: sem as duas colunas novas e sem o índice único.
function voltarParaVersao3(db) {
  db.exec('DROP INDEX IF EXISTS ux_students_internal_code');
  db.exec('ALTER TABLE students DROP COLUMN internal_code');
  db.exec('ALTER TABLE students DROP COLUMN birth_date');
  db.exec('PRAGMA user_version = 3');
}

const codigos = (db) => db.prepare('SELECT id, internal_code FROM students ORDER BY id').all();

describe('migração 4: código interno e data de nascimento', () => {
  it('a versão do esquema é a 4 ou mais, e o banco novo sai com ela', () => {
    const db = openDb(':memory:');
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(4);
    expect(versao(db)).toBe(SCHEMA_VERSION);
    const colunas = db.prepare('PRAGMA table_info(students)').all().map((c) => c.name);
    expect(colunas).toEqual(expect.arrayContaining(['internal_code', 'birth_date']));
  });

  it('dá código a todo aluno antigo, na ordem dos ids, mesmo com buracos nos ids', () => {
    const db = openDb(':memory:');
    db.exec(`INSERT INTO students (id, name) VALUES (3, 'Ana'), (10, 'Bia'), (11, 'Carla')`);
    voltarParaVersao3(db);
    migrate(db);
    expect(codigos(db)).toEqual([
      { id: 3, internal_code: 'RM-0001' },
      { id: 10, internal_code: 'RM-0002' },
      { id: 11, internal_code: 'RM-0003' },
    ]);
    expect(versao(db)).toBe(SCHEMA_VERSION);
  });

  it('rodar a migração de novo não troca códigos já dados (idempotente)', () => {
    const db = openDb(':memory:');
    db.exec(`INSERT INTO students (name) VALUES ('Ana'), ('Bia')`);
    voltarParaVersao3(db);
    migrate(db);
    const antes = codigos(db);
    migrate(db);
    expect(codigos(db)).toEqual(antes);
  });

  it('o índice único impede dois alunos com o mesmo código', () => {
    const db = openDb(':memory:');
    createStudent(db, { name: 'Ana' });
    expect(() => db.prepare(`INSERT INTO students (internal_code, name) VALUES ('RM-0001', 'Outra')`).run())
      .toThrow(/UNIQUE/);
  });
});

describe('código do novo aluno', () => {
  it('createStudent dá o próximo código e devolve internal_code na resposta', () => {
    const db = openDb(':memory:');
    const ana = createStudent(db, { name: 'Ana' });
    const bia = createStudent(db, { name: 'Bia' });
    expect(ana.internal_code).toBe('RM-0001');
    expect(bia.internal_code).toBe('RM-0002');
    expect(getStudent(db, bia.id).internal_code).toBe('RM-0002');
  });

  it('o código de um aluno excluído não volta: o próximo cadastro ganha um número novo', () => {
    const db = openDb(':memory:');
    const ana = createStudent(db, { name: 'Ana' });
    const carla = createStudent(db, { name: 'Carla' });
    expect(carla.internal_code).toBe('RM-0002');
    deleteStudentForAdmin(db, { actor: ATOR }, carla.id, 'Carla');
    const nova = createStudent(db, { name: 'Dani' });
    expect(nova.internal_code).toBe('RM-0003');
    expect(ana.internal_code).toBe('RM-0001');
  });

  it('depois de RM-9999 o código continua com 5 dígitos, sem repetir', () => {
    const db = openDb(':memory:');
    db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('student_code_last', '9999')`).run();
    expect(createStudent(db, { name: 'Ana' }).internal_code).toBe('RM-10000');
    expect(formatInternalCode(7)).toBe('RM-0007');
  });

  it('o código nunca muda ao editar o aluno, mesmo se a edição trouxer outro código', () => {
    const db = openDb(':memory:');
    const ana = createStudent(db, { name: 'Ana' });
    const editada = updateStudent(db, ana.id, { name: 'Ana Souza', internal_code: 'RM-9999' });
    expect(editada.name).toBe('Ana Souza');
    expect(editada.internal_code).toBe('RM-0001');
  });
});

describe('data de nascimento', () => {
  it('aceita data real no formato AAAA-MM-DD e devolve na resposta', () => {
    const db = openDb(':memory:');
    const ana = createStudent(db, { name: 'Ana', birth_date: '1990-03-15' });
    expect(ana.birth_date).toBe('1990-03-15');
  });

  it('vazio ou nulo fica sem data (NULL), e não é obrigatório', () => {
    const db = openDb(':memory:');
    expect(createStudent(db, { name: 'Ana' }).birth_date).toBeNull();
    expect(createStudent(db, { name: 'Bia', birth_date: '' }).birth_date).toBeNull();
  });

  it.each([
    ['formato errado', '15/03/1990'],
    ['dia que não existe', '2026-02-30'],
    ['texto', 'ontem'],
  ])('recusa %s com 422 e aponta o campo', (_motivo, valor) => {
    const db = openDb(':memory:');
    let erro;
    try { createStudent(db, { name: 'Ana', birth_date: valor }); } catch (err) { erro = err; }
    expect(erro?.status).toBe(422);
    expect(erro.extra.errors.birth_date).toBeTruthy();
    expect(db.prepare('SELECT COUNT(*) AS n FROM students').get().n).toBe(0);
  });

  it('recusa data no futuro', () => {
    const db = openDb(':memory:');
    let erro;
    try { createStudent(db, { name: 'Ana', birth_date: '2999-01-01' }); } catch (err) { erro = err; }
    expect(erro?.status).toBe(422);
    expect(erro.extra.errors.birth_date).toMatch(/futuro/);
  });

  it('editar troca a data; mandar vazio limpa; não mandar o campo mantém a data', () => {
    const db = openDb(':memory:');
    const ana = createStudent(db, { name: 'Ana', birth_date: '1990-03-15' });
    expect(updateStudent(db, ana.id, { name: 'Ana', birth_date: '1991-04-16' }).birth_date).toBe('1991-04-16');
    expect(updateStudent(db, ana.id, { name: 'Ana', birth_date: '' }).birth_date).toBeNull();
    const bia = createStudent(db, { name: 'Bia', birth_date: '1980-01-02' });
    expect(updateStudent(db, bia.id, { phone: '11 99999-0000' }).birth_date).toBe('1980-01-02');
  });
});
