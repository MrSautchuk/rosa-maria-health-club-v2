// Apagar tudo e restaurar a demonstração não existem em produção (decisão do Allan, 23/12/2026).
// Cliente: o card Dados some no build de produção (função pura em src/lib/recursos-de-producao.js).
// Servidor: com NODE_ENV=production, POST /api/demo/clear e /api/demo/reset respondem 404 sem executar nada.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mostrarAcoesDeDados } from '../src/lib/recursos-de-producao.js';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';

const PASSWORD = 'cafe-da-manha-2026';
const ROTAS = ['/demo/clear', '/demo/reset'];

describe('card Dados no cliente', () => {
  it('some no build de produção', () => {
    expect(mostrarAcoesDeDados(true)).toBe(false);
  });

  it('aparece fora de produção (desenvolvimento e teste)', () => {
    expect(mostrarAcoesDeDados(false)).toBe(true);
  });
});

describe('servidor em produção', () => {
  let db, server, base, uploadsDir, nodeEnvOriginal;
  const cookies = {};

  beforeEach(async () => {
    nodeEnvOriginal = process.env.NODE_ENV;
    auth.clearRateLimit();
    db = openDb(':memory:');
    uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rm-demo-prod-'));
    auth.createUser(db, { username: 'allan', password: PASSWORD, name: 'Allan', roleCode: 'superuser' });
    cookies.allan = `rm_session=${auth.login(db, { username: 'allan', password: PASSWORD, ip: '127.0.0.1' }).token}`;
    db.prepare('INSERT INTO students (id, name) VALUES (1, ?)').run('Aluna Real');
    server = http.createServer(createApp(db, { uploadsDir }));
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
    process.env.NODE_ENV = 'production';
  });

  afterEach(async () => {
    process.env.NODE_ENV = nodeEnvOriginal;
    await new Promise((resolve) => server.close(resolve));
    db.close();
    fs.rmSync(uploadsDir, { recursive: true, force: true });
  });

  const call = (routePath) => fetch(`${base}/api${routePath}`, {
    method: 'POST',
    headers: { Cookie: cookies.allan, 'Content-Type': 'application/json' },
    body: '{}',
  });

  const alunos = () => db.prepare('SELECT COUNT(*) AS n FROM students').get().n;

  it.each(ROTAS)('%s responde 404 até para o superuser', async (routePath) => {
    expect((await call(routePath)).status).toBe(404);
  });

  it('não apaga a aluna real nem recarrega a demonstração', async () => {
    await call('/demo/clear');
    await call('/demo/reset');
    expect(alunos()).toBe(1);
  });
});
