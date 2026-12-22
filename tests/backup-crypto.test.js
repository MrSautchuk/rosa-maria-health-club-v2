// Criptografia do backup (ADR-0014): ida e volta, chave errada, arquivo adulterado e códigos BKP-201/202.
import crypto from 'node:crypto';
import { describe, it, expect, beforeAll } from 'vitest';
import { generateKeyPair, encryptBackup, decryptBackup, loadPublicKey } from '../server/services/backup/crypto.js';
import { BackupError } from '../server/services/backup/errors.js';

let keys;
let other;
beforeAll(() => {
  // 2048 bits: só para o teste ser rápido; o padrão do produto é 3072.
  keys = generateKeyPair({ modulusLength: 2048 });
  other = generateKeyPair({ modulusLength: 2048 });
});

const codeOf = (fn) => { try { fn(); } catch (err) { return err instanceof BackupError ? err.code : err; } return null; };

describe('criptografia do backup (ADR-0014)', () => {
  it('gera par RSA: a pública tranca e a privada abre', () => {
    expect(keys.publicKeyPem).toContain('BEGIN PUBLIC KEY');
    expect(keys.privateKeyPem).toContain('BEGIN PRIVATE KEY');
  });

  it('ida e volta devolve o conteúdo original, inclusive vazio e grande', () => {
    for (const plain of [Buffer.from('banco de teste'), Buffer.alloc(0), Buffer.alloc(300_000, 7)]) {
      const container = encryptBackup(plain, keys.publicKeyPem);
      expect(decryptBackup(container, keys.privateKeyPem).equals(plain)).toBe(true);
    }
  });

  it('o arquivo cifrado não contém o texto em claro e começa com o formato ROSABKP', () => {
    const container = encryptBackup(Buffer.from('segredo-de-saude-123'), keys.publicKeyPem);
    expect(container.subarray(0, 7).toString('utf8')).toBe('ROSABKP');
    expect(container.includes(Buffer.from('segredo-de-saude-123'))).toBe(false);
  });

  it('cada arquivo usa chave e IV novos (mesmo conteúdo, arquivos diferentes)', () => {
    const a = encryptBackup(Buffer.from('igual'), keys.publicKeyPem);
    const b = encryptBackup(Buffer.from('igual'), keys.publicKeyPem);
    expect(a.equals(b)).toBe(false);
  });

  it('com a chave privada errada, reprova com BKP-201', () => {
    const container = encryptBackup(Buffer.from('x'), keys.publicKeyPem);
    expect(codeOf(() => decryptBackup(container, other.privateKeyPem))).toBe('BKP-201');
  });

  it('arquivo adulterado (um byte do texto cifrado) reprova com BKP-201', () => {
    const container = encryptBackup(Buffer.from('conteudo importante'), keys.publicKeyPem);
    container[container.length - 1] ^= 0x01;
    expect(codeOf(() => decryptBackup(container, keys.privateKeyPem))).toBe('BKP-201');
  });

  it('cabeçalho adulterado (versão ou magia) reprova com BKP-201', () => {
    const container = encryptBackup(Buffer.from('x'), keys.publicKeyPem);
    const badMagic = Buffer.from(container);
    badMagic[0] = 0x58;
    const badVersion = Buffer.from(container);
    badVersion[7] = 9;
    expect(codeOf(() => decryptBackup(badMagic, keys.privateKeyPem))).toBe('BKP-201');
    expect(codeOf(() => decryptBackup(badVersion, keys.privateKeyPem))).toBe('BKP-201');
  });

  it('arquivo truncado, vazio ou que não é Buffer reprova com BKP-201', () => {
    const container = encryptBackup(Buffer.from('abc'), keys.publicKeyPem);
    expect(codeOf(() => decryptBackup(container.subarray(0, 40), keys.privateKeyPem))).toBe('BKP-201');
    expect(codeOf(() => decryptBackup(Buffer.alloc(0), keys.privateKeyPem))).toBe('BKP-201');
    expect(codeOf(() => decryptBackup('texto', keys.privateKeyPem))).toBe('BKP-201');
  });

  it('sem chave pública configurada: BKP-202', () => {
    expect(codeOf(() => encryptBackup(Buffer.from('x'), ''))).toBe('BKP-202');
    expect(codeOf(() => encryptBackup(Buffer.from('x'), undefined))).toBe('BKP-202');
  });

  it('chave pública inválida ou que não é RSA: BKP-202', () => {
    expect(codeOf(() => loadPublicKey('isto não é uma chave'))).toBe('BKP-202');
    const ec = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).publicKey
      .export({ type: 'spki', format: 'pem' });
    expect(codeOf(() => loadPublicKey(ec))).toBe('BKP-202');
  });
});

