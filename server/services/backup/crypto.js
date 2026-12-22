// Criptografia do backup (ADR-0014). Cifragem híbrida:
//   - cada arquivo recebe uma chave simétrica AES-256-GCM aleatória;
//   - essa chave é trancada com a chave PÚBLICA RSA-OAEP (SHA-256). O servidor só tem a pública.
//   - a chave PRIVADA fica só com o Allan, fora do servidor; quem tem só a pública não abre nada.
// Formato do arquivo (big-endian):
//   "ROSABKP" (7 bytes) | versão (1 byte, = 1) | tamanho da chave trancada (2 bytes)
//   | chave AES trancada (RSA-OAEP) | IV (12 bytes) | tag GCM (16 bytes) | texto cifrado
// O cabeçalho (até o IV) entra como dado autenticado (AAD): mudar qualquer byte dele reprova o arquivo.
import crypto from 'node:crypto';
import { BackupError } from './errors.js';

const MAGIC = Buffer.from('ROSABKP', 'utf8');
const VERSION = 1;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;
const HEADER_FIXED = MAGIC.length + 1 + 2;

/**
 * Gera o par de chaves RSA do backup. Usado uma vez pelo Allan (scripts/restaurar-backup.mjs --gerar-par-de-chaves).
 * @returns {{ publicKeyPem: string, privateKeyPem: string }}
 */
export function generateKeyPair({ modulusLength = 3072 } = {}) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  return { publicKeyPem: publicKey, privateKeyPem: privateKey };
}

/** Lê a chave pública (PEM RSA). Sem chave ou chave inválida: BKP-202 (o backup não pode sair sem trancar). */
export function loadPublicKey(publicKeyPem) {
  if (!publicKeyPem || !String(publicKeyPem).trim()) {
    throw new BackupError('BKP-202', 'Chave pública do backup não configurada.');
  }
  try {
    const key = crypto.createPublicKey(String(publicKeyPem));
    if (key.asymmetricKeyType !== 'rsa') throw new Error('não é RSA');
    return key;
  } catch {
    throw new BackupError('BKP-202', 'Chave pública do backup inválida.');
  }
}

/**
 * Tranca o conteúdo com uma chave AES aleatória e devolve o arquivo cifrado (Buffer).
 * @param {Buffer} plain conteúdo em claro (ex.: cópia do banco)
 * @param {string} publicKeyPem chave pública RSA em PEM
 */
export function encryptBackup(plain, publicKeyPem) {
  const publicKey = loadPublicKey(publicKeyPem);
  const aesKey = crypto.randomBytes(KEY_BYTES);
  const iv = crypto.randomBytes(IV_BYTES);
  const wrapped = crypto.publicEncrypt(
    { key: publicKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
    aesKey,
  );
  const lengthBytes = Buffer.alloc(2);
  lengthBytes.writeUInt16BE(wrapped.length);
  const header = Buffer.concat([MAGIC, Buffer.from([VERSION]), lengthBytes, wrapped, iv]);

  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
  cipher.setAAD(header);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([header, cipher.getAuthTag(), body]);
}

/**
 * Abre o arquivo cifrado com a chave PRIVADA. Arquivo fora do formato, corrompido ou com chave errada: BKP-201.
 * @param {Buffer} container arquivo cifrado
 * @param {string} privateKeyPem chave privada RSA em PEM (só o Allan tem)
 * @returns {Buffer} conteúdo em claro
 */
export function decryptBackup(container, privateKeyPem) {
  const fail = () => new BackupError('BKP-201', 'Arquivo de backup inválido ou chave privada que não abre este arquivo.');
  if (!Buffer.isBuffer(container) || container.length < HEADER_FIXED) throw fail();
  if (!container.subarray(0, MAGIC.length).equals(MAGIC)) throw fail();
  if (container[MAGIC.length] !== VERSION) throw fail();
  const wrappedLength = container.readUInt16BE(MAGIC.length + 1);
  const ivStart = HEADER_FIXED + wrappedLength;
  const tagStart = ivStart + IV_BYTES;
  const bodyStart = tagStart + TAG_BYTES;
  if (wrappedLength === 0 || container.length < bodyStart) throw fail();

  const wrapped = container.subarray(HEADER_FIXED, ivStart);
  const iv = container.subarray(ivStart, tagStart);
  const tag = container.subarray(tagStart, bodyStart);
  const header = container.subarray(0, tagStart);
  const body = container.subarray(bodyStart);

  let aesKey;
  try {
    aesKey = crypto.privateDecrypt(
      { key: crypto.createPrivateKey(String(privateKeyPem)), padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
      wrapped,
    );
  } catch {
    throw fail();
  }
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey, iv);
    decipher.setAAD(header);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]);
  } catch {
    throw fail();
  }
}
