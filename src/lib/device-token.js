// Celular conectado (ADR-0011, ADR-0002 §4): o device_token fica só neste navegador, para o laço de sincronização.
// Registro único: o celular chama POST /devices depois do login e guarda o token. Sem token, não sincroniza.
// Funções puras e de armazenamento recebem o storage por parâmetro (testável sem navegador).
export const DEVICE_KEY = 'rm_device_v1';
export const REVOKED_KEY = 'rm_device_revoked_v1';

/** 'iphone' ou 'android' pelo navegador; null se não for celular. */
export function detectPlatform(userAgent = '') {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'iphone';
  if (/Android/i.test(userAgent)) return 'android';
  return null;
}

/** Aparelho guardado, ou null (ausente ou corrompido). */
export function loadDevice(storage) {
  try {
    const data = JSON.parse(storage.getItem(DEVICE_KEY) ?? 'null');
    return data && data.device_id && data.device_token ? data : null;
  } catch {
    return null;
  }
}

export function saveDevice({ device_id: deviceId, device_token: deviceToken, name }, storage) {
  storage.setItem(DEVICE_KEY, JSON.stringify({ device_id: deviceId, device_token: deviceToken, name: name ?? '' }));
}

/** Esquece o token (celular revogado no computador). A próxima entrada registra de novo. */
export function clearDevice(storage) {
  storage.removeItem(DEVICE_KEY);
}

/** Revogado no computador: não registra sozinho de novo. Só um login novo limpa o marcador. */
export function markRevoked(storage) {
  storage.setItem(REVOKED_KEY, '1');
}
export const isRevokedMarked = (storage) => storage.getItem(REVOKED_KEY) === '1';
export function clearRevokedMarker(storage) {
  storage.removeItem(REVOKED_KEY);
}

let inflight = null;

/**
 * Garante o registro do celular. `post` é a função que chama POST /api/devices (sessão do login).
 * Chamadas simultâneas (ex.: StrictMode) compartilham a mesma requisição, então não há dois registros.
 */
export function ensureDevice({ storage, post, platform }) {
  const existing = loadDevice(storage);
  if (existing) return Promise.resolve(existing);
  if (!inflight) {
    inflight = post('/devices', { platform })
      .then((res) => { saveDevice(res, storage); return loadDevice(storage); })
      .finally(() => { inflight = null; });
  }
  return inflight;
}
