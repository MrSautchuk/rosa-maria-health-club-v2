// Gerenciamento de usuários via terminal (administrador).
// Uso: npm run users -- <list | create | passwd | activate | deactivate> ...
// B4: a senha NUNCA vai na linha de comando (ficaria no histórico do terminal). create e passwd pedem a senha
// por prompt, sem mostrar o que é digitado; sem terminal, leem a primeira linha do stdin.
// Papel de acesso (RN-S4): create aceita --role-code <personal|nutritionist|superuser>; padrão personal.
// Primeiro acesso: create e passwd obrigam a troca de senha no próximo login; --keep dispensa a troca.
import readline from 'node:readline';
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
// Tira uma opção com valor (ex.: --cargo "Personal Trainer") e devolve o valor (ou undefined).
function takeOption(list, flag) {
  const at = list.indexOf(flag);
  if (at === -1) return undefined;
  const value = list[at + 1];
  if (!value) throw new Error(`Informe o valor depois de ${flag}.`);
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

// Recusa a linha antiga, com senha como argumento (ex.: create rosa <senha> "Nome"): a senha não pode ficar no histórico.
const SENHA_NA_LINHA = 'Não passe a senha na linha de comando. O comando pede a senha depois (sem mostrar na tela).';

// Lê uma linha sem mostrar o que é digitado. Sem terminal (ex.: automação), lê a primeira linha do stdin.
function askSecret(question) {
  if (!process.stdin.isTTY) {
    const rl = readline.createInterface({ input: process.stdin });
    return new Promise((resolve) => {
      // Resolve antes de fechar: o close dispara sincrono e resolveria vazio.
      rl.once('line', (line) => { resolve(line); rl.close(); });
      rl.once('close', () => resolve(''));
    });
  }
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let muted = false;
    // O prompt sai normalmente; depois, o que for digitado não aparece.
    rl._writeToOutput = (text) => { if (!muted) rl.output.write(text); };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    muted = true;
  });
}

// Pede a senha duas vezes no terminal (para não errar digitando). Sem terminal, pede uma vez só (stdin).
async function askNewPassword() {
  const first = await askSecret('Nova senha (não aparece na tela): ');
  if (!process.stdin.isTTY) return first;
  const second = await askSecret('Repita a senha: ');
  if (first !== second) throw new Error('As senhas não conferem. Nada foi alterado.');
  return first;
}

function help() {
  console.log(`Uso:
  npm run users -- list
  npm run users -- create <usuario> "<Nome Completo>" [--cargo "<cargo>"] [--role-code <papel>] [--keep]
  npm run users -- passwd <usuario> [--keep]
  (a senha é pedida no terminal, sem aparecer na tela; sem --keep, a pessoa troca a senha no próximo acesso)
  npm run users -- activate <usuario>
  npm run users -- deactivate <usuario>`);
}

function listUsers(db) {
  const rows = auth.listUsers(db);
  if (rows.length === 0) console.log('Nenhum usuário cadastrado.');
  else console.table(rows.map((u) => ({ id: u.id, usuario: u.username, nome: u.name, cargo: u.role, papel: u.role_code, ativo: Boolean(u.active) })));
}

async function createUser(db) {
  const keep = takeKeep(args);
  const roleCode = takeRoleCode(args);
  const role = takeOption(args, '--cargo');
  // Só usuário e nome são posicionais: um terceiro argumento é a forma antiga (senha na linha de comando).
  if (args.length > 2) throw new Error(SENHA_NA_LINHA);
  const [username, name] = args;
  const password = await askNewPassword();
  const created = auth.createUser(db, { username, password, name, role, roleCode, mustChangePassword: !keep });
  console.log(`Usuário "${created.username}" criado (${created.name}).`);
}

async function changePassword(db) {
  const keep = takeKeep(args);
  if (args.length > 1) throw new Error(SENHA_NA_LINHA);
  const [username] = args;
  const newPassword = await askNewPassword();
  auth.setUserPassword(db, username, newPassword, { mustChange: !keep });
  console.log(`Senha de "${username}" atualizada e sessões anteriores encerradas.`);
}

async function runCommand(db) {
  if (cmd === 'list') listUsers(db);
  else if (cmd === 'create') await createUser(db);
  else if (cmd === 'passwd') await changePassword(db);
  else if (cmd === 'activate') {
    auth.setUserActive(db, args[0], true);
    console.log(`Usuário "${args[0]}" reativado.`);
  } else if (cmd === 'deactivate') {
    auth.setUserActive(db, args[0], false);
    console.log(`Usuário "${args[0]}" desativado.`);
  } else {
    help();
    process.exitCode = 1;
  }
}

const db = openDb(config.dbFile);
try {
  await runCommand(db);
} catch (err) {
  // Erros de validação trazem a mensagem de cada campo (ex.: a regra de senha); mostra as duas.
  console.error('Erro:', err.message, ...Object.values(err.extra?.errors ?? {}));
  process.exitCode = 1;
} finally {
  db.close();
}
