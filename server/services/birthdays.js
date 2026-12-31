// Aniversariantes para a Visão Geral da Rosa (controle de aniversário, decisão de 31/12/2026).
// Lê só os alunos ativos com data de nascimento; a conta de datas fica em shared/domain/birthdays.js.
import { toISODate } from '../../shared/domain/time.js';
import { birthdaysReport } from '../../shared/domain/birthdays.js';

/** Hoje é a data local do servidor (mesma regra do resto do app, shared/domain/time.js). */
export function listBirthdays(db, now = new Date()) {
  const students = db.prepare(`SELECT id, name, phone, birth_date FROM students
    WHERE active = 1 AND birth_date IS NOT NULL ORDER BY name COLLATE NOCASE`).all();
  return birthdaysReport(students, toISODate(now));
}
