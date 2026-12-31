// B4: scripts/manage-users.js não aceita senha na linha de comando; pede a senha (no stdin, em teste).
// Roda o script de verdade com DATA_DIR de uma pasta temporária, para não tocar no banco real.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { openDb } from '../server/db.js';
import * as auth from '../server/services/auth.js';

const SCRIPT = fileURLToPath(new URL('../scripts/manage-users.js', import.meta.url));
const SENHA_NOVA = 'Treino-Seguro-2026!';
const SENHA_TROCADA = 'Cafe-Da-Manha-2026!';
let dataDir;
let dbFile;

// Roda o script com a entrada dada (stdin). Devolve o código de saída e o texto impresso.
function run(args, input = '') {
  return new Promise((resolve) => {
    const child = execFile(process.execPath, [SCRIPT, ...args], {
      env: { ...process.env, DATA_DIR: dataDir },
      timeout: 30000,
    }, (error, stdout, stderr) => {
      resolve({ code: error ? error.code ?? 1 : 0, out: `${stdout}${stderr}` });
    });
    child.stdin.end(input);
  });
}

beforeAll(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rosa-usuarios-seg-'));
  dbFile = path.join(dataDir, 'rosamaria.db');
});

afterAll(() => {
  fs.rmSync(dataDir, { recursive: true, force: true });
});

describe('B4: senha fora da linha de comando', () => {
  it('create com a senha como argumento é recusado, com aviso, e nada é criado', async () => {
    const res = await run(['create', 'rosa', 'Senha-Forte-Rosa-2026!', 'Rosa Maria', 'Personal Trainer']);
    expect(res.code).not.toBe(0);
    expect(res.out).toContain('Não passe a senha na linha de comando');
    expect(res.out).not.toContain('Senha-Forte-Rosa-2026!');
  });

  it('forma antiga com 3 posicionais (create rosa <senha> "Nome") também é recusada, sem criar nada no banco', async () => {
    const res = await run(['create', 'rosa', 'Senha-Forte-Rosa-2026!', 'Rosa Maria']);
    expect(res.code).not.toBe(0);
    expect(res.out).toContain('Não passe a senha na linha de comando');
    expect(res.out).not.toContain('Senha-Forte-Rosa-2026!');
    const db = openDb(dbFile);
    const linhas = db.prepare("SELECT COUNT(*) AS n FROM users WHERE username = 'rosa' OR name = 'Senha-Forte-Rosa-2026!'").get().n;
    db.close();
    expect(linhas).toBe(0);
  });

  it('passwd com a senha como segundo argumento é recusado', async () => {
    const res = await run(['passwd', 'rosa', 'Senha-Forte-Rosa-2026!']);
    expect(res.code).not.toBe(0);
    expect(res.out).toContain('Não passe a senha na linha de comando');
  });

  it('create pede a senha na entrada padrão e cria a conta (senha guardada só como hash)', async () => {
    const res = await run(['create', 'ana', 'Ana Lima', '--cargo', 'Personal Trainer'], `${SENHA_NOVA}\n`);
    expect(res.code).toBe(0);
    expect(res.out).toContain('criado');
    expect(res.out).not.toContain(SENHA_NOVA);

    const db = openDb(dbFile);
    const row = db.prepare("SELECT password_hash, must_change_password FROM users WHERE username = 'ana'").get();
    db.close();
    expect(row.password_hash.startsWith('scrypt$')).toBe(true);
    expect(row.password_hash).not.toContain(SENHA_NOVA);
    expect(row.must_change_password).toBe(1);
  });

  it('passwd pede a nova senha na entrada padrão e a conta entra com ela', async () => {
    const res = await run(['passwd', 'ana'], `${SENHA_TROCADA}\n`);
    expect(res.code).toBe(0);
    expect(res.out).not.toContain(SENHA_TROCADA);

    const db = openDb(dbFile);
    const logged = auth.login(db, { username: 'ana', password: SENHA_TROCADA, ip: '127.0.0.1' });
    db.close();
    expect(logged.user.username).toBe('ana');
  });
});
