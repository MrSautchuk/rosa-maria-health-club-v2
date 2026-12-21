// Efeitos da trava do PWA (ADR-0015): WebAuthn local, sem servidor. As regras de tempo ficam em
// shared/domain/app-lock.js. Nada disto guarda segredo: só o id da credencial de plataforma.

export const LOCK_CREDENTIAL_KEY = 'rm_lock_cred_v1';
const CEREMONY_TIMEOUT_MS = 60000;
const RP_NAME = 'Rosa Maria Health Club';

let unlockedThisSession = false;

/** Desbloqueio pela senha (login) ou pela trava: a página não pede a trava de novo até recarregar. */
export function markUnlockedThisSession() {
  unlockedThisSession = true;
}

export function isUnlockedThisSession() {
  return unlockedThisSession;
}

/** Só para os testes de navegador e de remontagem: volta ao estado de página recém-aberta. */
export function resetUnlockedThisSession() {
  unlockedThisSession = false;
}

function randomBytes(size) {
  const bytes = new Uint8Array(size);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

function toBase64Url(bytes) {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return globalThis.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text) {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(text.length / 4) * 4, '=');
  const binary = globalThis.atob(padded);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

/**
 * A trava só existe onde há WebAuthn (contexto seguro: HTTPS ou localhost) e onde o aparelho tem
 * digital ou código de tela. Sem isso, o app abre sem trava (aviso fixo, ADR-0015 §8).
 */
export async function isLockAvailable() {
  const Credential = globalThis.PublicKeyCredential;
  if (!globalThis.isSecureContext || !Credential || !globalThis.navigator?.credentials) return false;
  try {
    return await Credential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

function registrationOptions() {
  return {
    challenge: randomBytes(32),
    rp: { name: RP_NAME },
    user: { id: randomBytes(16), name: 'rosa-maria-celular', displayName: 'Rosa Maria' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: {
      authenticatorAttachment: 'platform',
      userVerification: 'required',
      residentKey: 'discouraged',
    },
    attestation: 'none',
    timeout: CEREMONY_TIMEOUT_MS,
  };
}

function requestOptions(credentialId) {
  return {
    challenge: randomBytes(32),
    allowCredentials: [{ type: 'public-key', id: fromBase64Url(credentialId), transports: ['internal'] }],
    userVerification: 'required',
    timeout: CEREMONY_TIMEOUT_MS,
  };
}

/**
 * Pede a digital ou o código do aparelho. Resultado:
 * - 'ok': desbloqueou (na primeira vez, cria a credencial e guarda o id);
 * - 'no-lock': o aparelho não tem o que pedir; o app abre sem trava;
 * - 'cancel': a pessoa cancelou ou não reconheceu; a tela continua trancada;
 * - 'error': outra falha; a tela continua trancada e oferece a senha.
 */
export async function authenticateDevice(storage) {
  if (!(await isLockAvailable())) return { status: 'no-lock' };
  const credentialId = storage.getItem(LOCK_CREDENTIAL_KEY);
  try {
    if (credentialId) {
      await globalThis.navigator.credentials.get({ publicKey: requestOptions(credentialId) });
    } else {
      const credential = await globalThis.navigator.credentials.create({ publicKey: registrationOptions() });
      storage.setItem(LOCK_CREDENTIAL_KEY, toBase64Url(new Uint8Array(credential.rawId)));
    }
    return { status: 'ok' };
  } catch (err) {
    return { status: err?.name === 'NotAllowedError' ? 'cancel' : 'error' };
  }
}
