// Cache offline do celular (cache "api" do service worker, vite.config.js): quando o snapshot baixa online,
// tira do cache as respostas de aluno que o servidor não lista mais (excluído ou desativado).
// Regras (decisão do Allan, 22/12/2026): só apaga URLs /api/students/<id>... cujo id não está no snapshot;
// nunca apaga o cache inteiro; snapshot sem ids válidos (erro ou vazio) não apaga nada; roda de novo sem efeito.
import { API_CACHE } from './local-copy.js';

const STUDENT_PATH = /^\/api\/students\/(\d+)(?:\/|$)/;

/** Id do aluno numa URL /api/students/<id>... (caminho, sem query). null se a URL não é de um aluno. */
export function studentIdOfUrl(url) {
  let path;
  try {
    path = new URL(url, 'http://localhost').pathname;
  } catch {
    return null;
  }
  const match = STUDENT_PATH.exec(path);
  return match ? match[1] : null;
}

/** Ids válidos do snapshot (inteiros em texto ou número), sem repetição. */
function activeIdSet(activeIds) {
  if (!Array.isArray(activeIds)) return new Set();
  return new Set(activeIds.filter((id) => /^\d+$/.test(String(id))).map(String));
}

/**
 * URLs do cache que são de aluno fora da lista ativa. Sem nenhum id válido no snapshot, devolve [] (não é
 * para apagar nada por erro de sincronização).
 */
export function deletedStudentUrls(urls, activeIds) {
  const active = activeIdSet(activeIds);
  if (active.size === 0) return [];
  return urls.filter((url) => {
    const id = studentIdOfUrl(url);
    return id !== null && !active.has(id);
  });
}

/**
 * Apaga do cache as respostas de alunos excluídos. Devolve quantas apagou. Falha ao abrir o cache propaga
 * (quem chama trata). Sem cache no navegador ou sem ids válidos, não faz nada e devolve 0.
 */
export async function purgeDeletedStudents({ cacheStore = globalThis.caches, activeIds, cacheName = API_CACHE } = {}) {
  if (!cacheStore || activeIdSet(activeIds).size === 0) return 0;
  const cache = await cacheStore.open(cacheName);
  const keys = await cache.keys();
  const targets = deletedStudentUrls(keys.map((request) => request.url), activeIds);
  let removed = 0;
  for (const url of targets) {
    if (await cache.delete(url)) removed += 1;
  }
  return removed;
}
