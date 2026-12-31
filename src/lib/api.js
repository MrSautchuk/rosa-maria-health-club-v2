// Cliente da API. Erros chegam como ApiError com a mensagem do servidor em português.
import { isSessionExpired } from './session.js';

export class ApiError extends Error {
  constructor(status, message, data = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
  get code() { return this.data?.code; }
  get fieldErrors() { return this.data?.errors ?? {}; }
}

let onUnauthorized = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

async function request(method, url, body, headers = {}) {
  let res;
  try {
    res = await fetch(`/api${url}`, {
      method,
      credentials: 'same-origin',
      headers: body instanceof Blob ? headers : { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, navigator.onLine
      ? 'Não foi possível falar com o servidor. Verifique se o sistema está em execução.'
      : 'Sem conexão. Esta ação precisa de internet.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (onUnauthorized && isSessionExpired({ status: res.status, code: data.code, url })) {
      onUnauthorized();
    }
    throw new ApiError(res.status, data.error ?? 'Algo deu errado. Tente novamente.', data);
  }
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body = {}) => request('POST', url, body),
  put: (url, body = {}) => request('PUT', url, body),
  patch: (url, body = {}) => request('PATCH', url, body),
  del: (url, body) => request('DELETE', url, body),
  upload: (url, blob) => request('PUT', url, blob, { 'Content-Type': blob.type }),
};

export const photoUrl = (filename) => (filename ? `/uploads/${encodeURIComponent(filename)}` : null);
