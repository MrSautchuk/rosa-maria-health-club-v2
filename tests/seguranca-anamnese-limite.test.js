// B8: o limite de tentativas da anamnese pública (por IP, 40 em 15 min) continua valendo e volta a liberar
// quando a janela passa. A limpeza da memória (chaves vencidas) roda dentro das próprias chamadas.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { openDb } from '../server/db.js';
import * as health from '../server/services/health.js';

const TOKEN_FALSO = 'token-que-nao-existe-123';
const IP = '203.0.113.7';
const MINUTO = 60 * 1000;
let db;

function tentar(ip) {
  try {
    health.getPublicAnamnesis(db, TOKEN_FALSO, ip);
    return 200;
  } catch (err) {
    return err.status;
  }
}

beforeEach(() => {
  db = openDb(':memory:');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-24T12:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('B8: limite da anamnese pública por IP', () => {
  it('40 tentativas seguidas passam (404 de link inválido); a 41ª recebe 429', () => {
    for (let i = 0; i < 40; i += 1) expect(tentar(IP)).toBe(404);
    expect(tentar(IP)).toBe(429);
  });

  it('outro IP não herda o bloqueio', () => {
    for (let i = 0; i < 40; i += 1) tentar(IP);
    expect(tentar('198.51.100.9')).toBe(404);
  });

  it('depois da janela de 15 minutos o IP volta a ser atendido', () => {
    for (let i = 0; i < 41; i += 1) tentar(IP);
    expect(tentar(IP)).toBe(429);
    vi.setSystemTime(new Date(Date.now() + 15 * MINUTO + 1000));
    expect(tentar(IP)).toBe(404);
  });
});
