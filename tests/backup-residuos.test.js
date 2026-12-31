// Limpeza de resíduos do backup (M6): pastas "rosa-backup-*" esquecidas no diretório temporário.
// Só apaga o que é do prefixo, do mesmo usuário, é pasta real e tem mais de 1 dia. Nunca lança erro.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { limparResiduosDeBackup, IDADE_RESIDUO_MS } from '../server/services/backup/residuos.js';

const UM_DIA = IDADE_RESIDUO_MS;
const AGORA = Date.UTC(2026, 11, 24, 12, 0, 0);
let tmp;

// Cria uma pasta e define a data de modificação dela (antiga ou recente).
function criarPasta(nome, idadeMs) {
  const caminho = path.join(tmp, nome);
  fs.mkdirSync(caminho);
  fs.writeFileSync(path.join(caminho, 'rosamaria.db'), 'copia');
  const quando = new Date(AGORA - idadeMs);
  fs.utimesSync(caminho, quando, quando);
  return caminho;
}

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rosa-teste-residuos-'));
});

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe('limparResiduosDeBackup', () => {
  it('apaga a pasta de backup antiga (mais de 1 dia) e mantém a recente', () => {
    const antiga = criarPasta('rosa-backup-antiga', 3 * UM_DIA);
    const recente = criarPasta('rosa-backup-recente', 60 * 1000);

    const apagados = limparResiduosDeBackup({ tmpDir: tmp, agora: AGORA, uid: null });

    expect(apagados).toEqual([antiga]);
    expect(fs.existsSync(antiga)).toBe(false);
    expect(fs.existsSync(recente)).toBe(true);
  });

  it('não mexe em pastas com outro prefixo, mesmo antigas', () => {
    const outra = criarPasta('rosa-teste-backup-antiga', 5 * UM_DIA);
    const alheia = criarPasta('outro-programa', 5 * UM_DIA);

    limparResiduosDeBackup({ tmpDir: tmp, agora: AGORA, uid: null });

    expect(fs.existsSync(outra)).toBe(true);
    expect(fs.existsSync(alheia)).toBe(true);
  });

  it('não apaga arquivo com o prefixo, só diretório', () => {
    const arquivo = path.join(tmp, 'rosa-backup-arquivo.db');
    fs.writeFileSync(arquivo, 'x');
    const quando = new Date(AGORA - 5 * UM_DIA);
    fs.utimesSync(arquivo, quando, quando);

    const apagados = limparResiduosDeBackup({ tmpDir: tmp, agora: AGORA, uid: null });

    expect(apagados).toEqual([]);
    expect(fs.existsSync(arquivo)).toBe(true);
  });

  it('não apaga pasta de outro usuário (uid diferente do processo)', () => {
    const antiga = criarPasta('rosa-backup-de-outro', 3 * UM_DIA);

    const apagados = limparResiduosDeBackup({ tmpDir: tmp, agora: AGORA, uid: 999999 });

    expect(apagados).toEqual([]);
    expect(fs.existsSync(antiga)).toBe(true);
  });

  it('respeita a idade mínima informada', () => {
    const pasta = criarPasta('rosa-backup-de-duas-horas', 2 * 60 * 60 * 1000);

    const apagados = limparResiduosDeBackup({ tmpDir: tmp, agora: AGORA, idadeMaxMs: 60 * 60 * 1000, uid: null });

    expect(apagados).toEqual([pasta]);
  });

  it('devolve lista vazia e não lança erro quando o diretório não existe', () => {
    const ausente = path.join(tmp, 'nao-existe');

    expect(limparResiduosDeBackup({ tmpDir: ausente, agora: AGORA, uid: null })).toEqual([]);
  });
});
