// Aniversariantes (controle de aniversário, decisão de 31/12/2026): regra pura de datas (shared/domain/birthdays.js),
// serviço com banco em memória e rota GET /students/birthdays (só personal). A idade é a que a pessoa faz no aniversário.
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import { createStudent, updateStudent } from '../server/services/students.js';
import { listBirthdays } from '../server/services/birthdays.js';
import { birthdaysReport, nextBirthday } from '../shared/domain/birthdays.js';

const HOJE = '2026-12-31';
const aluno = (id, name, birth_date, extra = {}) => ({ id, name, phone: '11 90000-0000', birth_date, ...extra });

describe('regra de datas: nextBirthday', () => {
  it('hoje conta como 0 dias e a idade é a do dia', () => {
    expect(nextBirthday('1990-12-31', HOJE)).toEqual({ days_until: 0, age: 36 });
  });

  it('aniversário que já passou neste ano vale o do ano que vem', () => {
    // 30/12 já passou em 2026: próximo é 30/12/2027 (364 dias) e a pessoa faz 38 anos.
    expect(nextBirthday('1989-12-30', HOJE)).toEqual({ days_until: 364, age: 38 });
  });

  it('virada do ano: 31/12 para 02/01 são 2 dias', () => {
    expect(nextBirthday('2000-01-02', HOJE)).toEqual({ days_until: 2, age: 27 });
  });

  it('29/02 em ano que não é bissexto vale como 28/02 (RN do aniversário)', () => {
    expect(nextBirthday('2000-02-29', '2027-02-28')).toEqual({ days_until: 0, age: 27 });
    expect(nextBirthday('2000-02-29', '2027-03-01')).toEqual({ days_until: 365, age: 28 });
  });

  it('em ano bissexto, 29/02 continua sendo 29/02 (amanhã de 28/02)', () => {
    expect(nextBirthday('2000-02-29', '2028-02-28')).toEqual({ days_until: 1, age: 28 });
  });
});

describe('birthdaysReport: hoje e próximos 7 dias', () => {
  it('separa hoje de próximos, sem repetir ninguém', () => {
    const report = birthdaysReport([
      aluno(1, 'Ana', '1990-12-31'),
      aluno(2, 'Bia', '1985-01-02'),
    ], HOJE);
    expect(report.today.map((i) => i.name)).toEqual(['Ana']);
    expect(report.upcoming.map((i) => i.name)).toEqual(['Bia']);
  });

  it('inclui até o 7º dia e deixa de fora o 8º', () => {
    const report = birthdaysReport([
      aluno(1, 'Sete', '1980-01-07'),
      aluno(2, 'Oito', '1980-01-08'),
    ], HOJE);
    expect(report.upcoming).toEqual([expect.objectContaining({ id: 1, days_until: 7, age: 47 })]);
  });

  it('o item traz id, nome, data, idade, telefone e dias até (sem dado de saúde)', () => {
    const [item] = birthdaysReport([aluno(7, 'Ana', '1990-12-31')], HOJE).today;
    expect(Object.keys(item).sort()).toEqual(['age', 'birth_date', 'days_until', 'id', 'name', 'phone']);
    expect(item).toMatchObject({ id: 7, name: 'Ana', birth_date: '1990-12-31', age: 36, days_until: 0 });
  });

  it('ordena por proximidade e, empatando, por nome', () => {
    const report = birthdaysReport([
      aluno(1, 'Zélia', '1990-01-03'),
      aluno(2, 'Ana', '1991-01-03'),
      aluno(3, 'Bruno', '1992-01-01'),
      aluno(4, 'Carla', '1993-12-31'),
      aluno(5, 'Abel', '1994-12-31'),
    ], HOJE);
    expect(report.today.map((i) => i.name)).toEqual(['Abel', 'Carla']);
    expect(report.upcoming.map((i) => i.name)).toEqual(['Bruno', 'Ana', 'Zélia']);
  });

  it('ignora quem não tem data, tem data inválida ou data futura', () => {
    const report = birthdaysReport([
      aluno(1, 'Sem data', null),
      aluno(2, 'Data ruim', '2026-02-30'),
      aluno(3, 'Futuro', '2027-01-01'),
      aluno(4, 'Vazio', ''),
    ], HOJE);
    expect(report).toEqual({ today: [], upcoming: [] });
  });

  it('29/02 de quem nasceu em ano bissexto aparece em 28/02 num ano que não é bissexto', () => {
    const report = birthdaysReport([aluno(1, 'Leo', '2000-02-29')], '2027-02-28');
    expect(report.today.map((i) => i.name)).toEqual(['Leo']);
  });
});

describe('serviço listBirthdays: só alunos ativos com data', () => {
  let db;
  beforeAll(() => {
    db = openDb(':memory:');
    createStudent(db, { name: 'Ana', phone: '11 90000-0000', birth_date: '1990-12-31' });
    createStudent(db, { name: 'Sem data' });
    const bia = createStudent(db, { name: 'Bia', birth_date: '1985-01-02' });
    const caio = createStudent(db, { name: 'Caio', birth_date: '1980-12-31' });
    updateStudent(db, caio.id, { active: false });
    createStudent(db, { name: 'Dani', birth_date: '1980-01-05' });
    updateStudent(db, bia.id, { phone: '' });
  });
  afterAll(() => db.close());

  it('usa a data local de hoje e deixa de fora inativos e sem data', () => {
    const report = listBirthdays(db, new Date(2026, 11, 31, 12, 0, 0));
    expect(report.today.map((i) => i.name)).toEqual(['Ana']);
    expect(report.upcoming.map((i) => i.name)).toEqual(['Bia', 'Dani']);
  });
});

describe('rota GET /api/students/birthdays', () => {
  let db;
  let server;
  let base;
  const cookies = {};

  beforeAll(async () => {
    db = openDb(':memory:');
    const PASSWORD = 'Cafe-da-manha-2026';
    auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa Maria' });
    auth.createUser(db, { username: 'nut', password: PASSWORD, name: 'Nutri Ana', roleCode: 'nutritionist' });
    for (const [role, username] of [['personal', 'rosa'], ['nutritionist', 'nut']]) {
      const { token } = auth.login(db, { username, password: PASSWORD, ip: '127.0.0.1' });
      cookies[role] = `rm_session=${token}`;
    }
    createStudent(db, { name: 'Ana', birth_date: '1990-01-01' });
    server = http.createServer(createApp(db));
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  it('personal recebe today e upcoming', async () => {
    const res = await fetch(`${base}/api/students/birthdays`, { headers: { Cookie: cookies.personal } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.today)).toBe(true);
    expect(Array.isArray(body.upcoming)).toBe(true);
  });

  it('nutricionista recebe 403 (aniversário é da Rosa)', async () => {
    const res = await fetch(`${base}/api/students/birthdays`, { headers: { Cookie: cookies.nutritionist } });
    expect(res.status).toBe(403);
  });
});
