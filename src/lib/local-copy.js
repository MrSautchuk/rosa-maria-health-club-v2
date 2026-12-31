// Cópia local do celular (ADR-0002 §3): o snapshot baixado na abertura do app e o cache de leitura da API
// do service worker (cache "api", vite.config.js). Ao sair, a cópia some e a fila fica; na revogação, a fila também.
// Funções puras. O que é apagado entra por parâmetro (storage e caches), então o teste troca por versões falsas.
import { OUTBOX_KEY } from './sync-outbox.js';
import { getErrorCode } from '../../shared/domain/error-codes.js';

export const META_KEY = 'rm_sync_meta_v1';
/** Cache de leitura da API do service worker (runtimeCaching "api" em vite.config.js). */
export const API_CACHE = 'api';
/** Cache de fotos autenticadas do service worker (runtimeCaching "fotos" em vite.config.js). */
export const CACHE_FOTOS = 'fotos';
export const COPY_KEYS = Object.freeze([META_KEY]);

/**
 * Diálogo próprio do Sair com marcações pendentes (decisão do Allan, 21/12/2026). Substitui o window.confirm.
 * A fila não é apagada ao sair: o envio usa o token do aparelho, não a sessão.
 */
export function pendingLogoutText(queueLength) {
  const head = queueLength === 1 ? 'Há 1 marcação não enviada.' : `Há ${queueLength} marcações não enviadas.`;
  return `${head} Elas ficam guardadas neste celular e seguem quando você voltar a ter internet. Sair mesmo assim?`;
}

/**
 * O que o Sair faz depois de tentar enviar: 'leave' sai direto; 'ask' mostra o diálogo com as pendências.
 * Com aparelho revogado, sai (a revogação já descartou a fila e o login mostra o aviso).
 */
export function logoutAction({ remaining = 0, revoked = false } = {}) {
  if (revoked) return 'leave';
  return remaining > 0 ? 'ask' : 'leave';
}

/** Aviso antes de sair com marcações não enviadas; null se a fila está vazia. Não usado pelo Sair desde 21/12/2026 (ver pendingLogoutText). */
export function logoutWarning(queueLength) {
  if (queueLength <= 0) return null;
  return queueLength === 1
    ? 'Há 1 marcação não enviada. Sair mesmo assim?'
    : `Há ${queueLength} marcações não enviadas. Sair mesmo assim?`;
}

/** Aviso de revogação: a fila é descartada, então o texto diz quantas marcações se perderam. */
export function revokedNotice(discarded) {
  const head = 'Este celular foi desconectado pelo computador.';
  if (discarded <= 0) return `${head} Entre de novo para conectar.`;
  const lost = discarded === 1
    ? '1 marcação não enviada foi descartada'
    : `${discarded} marcações não enviadas foram descartadas`;
  return `${head} ${lost}. Entre de novo para conectar.`;
}

/** Limite de dados guardados no celular (modelo-de-dados §6, RNF-09): acima de 40 MB, aviso SYNC-301. Não apaga nada. */
export const COPY_LIMIT_BYTES = 40 * 1024 * 1024;

/** Passou do limite? Sem medida (null/NaN), não há aviso. */
export function copyOverLimit(bytes) {
  return typeof bytes === 'number' && Number.isFinite(bytes) && bytes > COPY_LIMIT_BYTES;
}

/**
 * Quanto o app ocupa no celular, em bytes, pelo que o navegador informa (navigator.storage.estimate, §6).
 * null se o navegador não dá a medida: nesse caso não há aviso. Quem chama trata erro.
 */
export async function measureCopy(estimate) {
  const info = await estimate();
  return typeof info?.usage === 'number' ? info.usage : null;
}

/**
 * Texto do aviso de aparelho revogado (AUTH-305, catálogo) com as marcações descartadas. Outros códigos
 * (ou sem código) seguem o texto de revokedNotice, como antes.
 */
export function revokedMessage({ discarded = 0, code = null } = {}) {
  if (code !== 'AUTH-305') return revokedNotice(discarded);
  const entry = getErrorCode('AUTH-305');
  const lost = discarded <= 0 ? ''
    : discarded === 1 ? ' 1 marcação não enviada foi descartada.'
      : ` ${discarded} marcações não enviadas foram descartadas.`;
  return `${entry.message}${lost} ${entry.userAction}`;
}

/** O que apagar. Sair leva só a cópia (fila e aparelho ficam); revogação leva a cópia e a fila. */
export function wipePlan(reason) {
  const storageKeys = reason === 'revoked' ? [...COPY_KEYS, OUTBOX_KEY] : [...COPY_KEYS];
  return { storageKeys, cacheNames: [API_CACHE] };
}

/**
 * Plano do Sair comum (M7, auditoria): além da cópia e do cache da API, apaga as fotos. A fila e o aparelho
 * continuam. A revogação usa wipePlan('revoked') e segue como antes.
 */
export function logoutWipePlan() {
  const plan = wipePlan('logout');
  return { ...plan, cacheNames: [...plan.cacheNames, CACHE_FOTOS] };
}

/** Apaga o que o plano manda. Sem cache no navegador não é erro; falha ao apagar um cache também não para o resto. */
export async function applyWipe(plan, storage, cacheStore = globalThis.caches) {
  for (const key of plan.storageKeys) storage?.removeItem(key);
  if (!cacheStore) return;
  await Promise.all(plan.cacheNames.map((name) => Promise.resolve().then(() => cacheStore.delete(name)).catch(() => false)));
}
