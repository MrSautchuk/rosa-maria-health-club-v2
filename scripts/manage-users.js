// Gerenciamento de usuários via terminal (administrador).
// Uso: npm run users -- <list | create | passwd | activate | deactivate> ...
// Papel de acesso (RN-S4): create aceita --role-code <personal|nutritionist|superuser>; padrão personal.
// Primeiro acesso: create e passwd obrigam a troca de senha no próximo login; --keep dispensa a troca.
import { config } from '../server/config.js';
import { openDb } from '../server/db.js';
import * as auth from '../server/services/auth.js';

const [, , cmd, ...args] = process.argv;

// Tira a opção --role-code da lista e devolve o valor (ou undefined: a criação usa personal).
function takeRoleCode(list) {
  const at = list.indexOf('--role-code');
  if (at === -1) return undefined;
  const value = list[at + 1];
  if (!value) throw new Error('Informe o papel depois de --role-code: personal, nutritionist ou superuser.');
  list.splice(at, 2);
  return value;
}
// Tira a opção --keep da lista (não obriga a troca de senha no próximo acesso). Devolve true se ela veio.
function takeKeep(list) {
  const at = list.indexOf('--keep');
  if (at === -1) return false;
  list.splice(at, 1);
  return true;
}
const db = openDb(config.dbFile);

function help() {
  console.log(`Uso:
  npm run users -- list
  npm run users -- create <usuario> <senha> "<Nome Completo>" [cargo] [--role-code <papel>] [--keep]
  npm run users -- passwd <usuario> <novaSenha> [--keep]
  (sem --keep, a pessoa é obrigada a trocar a senha no próximo acesso)
  npm run users -- activate <usuario>
  npm run users -- deactivate <usuario>`);
}

try {
  if (cmd === 'list') {
    const rows = auth.listUsers(db);
    if (rows.length === 0) console.log('Nenhum usuário cadastrado.');
    else console.table(rows.map((u) => ({ id: u.id, usuario: u.username, nome: u.name, cargo: u.role, papel: u.role_code, ativo: Boolean(u.active) })));
  } else if (cmd === 'create') {
    const keep = takeKeep(args);
    const roleCode = takeRoleCode(args);
    const [username, password, name, role] = args;
    const created = auth.createUser(db, { username, password, name, role, roleCode, mustChangePassword: !keep });
    console.log(`Usuário "${created.username}" criado (${created.name}).`);
  } else if (cmd === 'passwd') {
    const keep = takeKeep(args);
    const [username, newPassword] = args;
    auth.setUserPassword(db, username, newPassword, { mustChange: !keep });
    console.log(`Senha de "${username}" atualizada e sessões anteriores encerradas.`);
  } else if (cmd === 'activate') {
    auth.setUserActive(db, args[0], true);
    console.log(`Usuário "${args[0]}" reativado.`);
  } else if (cmd === 'deactivate') {
    auth.setUserActive(db, args[0], false);
    console.log(`Usuário "${args[0]}" desativado.`);
  } else {
    help();
    process.exitCode = 1;
  }
} catch (err) {
  // Erros de validação trazem a mensagem de cada campo (ex.: a regra de senha); mostra as duas.
  console.error('Erro:', err.message, ...Object.values(err.extra?.errors ?? {}));
  process.exitCode = 1;
} finally {
  db.close();
}
