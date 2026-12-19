// Desenvolvimento: servidor da API (porta 3000) + Vite com recarga (porta 5173).
import { spawn } from 'node:child_process';

const run = (cmd, args, name) => {
  const p = spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  p.on('exit', (code) => { console.log(`[${name}] encerrado (${code})`); process.exit(code ?? 0); });
  return p;
};

const api = run('node', ['--watch', 'server/index.js'], 'api');
const web = run('npx', ['vite'], 'vite');
process.on('SIGINT', () => { api.kill(); web.kill(); process.exit(0); });
