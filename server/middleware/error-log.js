// Registro de erros do painel (painel-administrativo.md, item 1): grava o erro 500 e os erros >= 400,
// exceto 401 (sem sessão) e 404 (rota que não existe). Falha ao gravar nunca troca a resposta de erro.
import { AppError } from '../services/errors.js';
import { logError } from '../services/admin-logs.js';

const SKIPPED_STATUS = [401, 404];
const ANAMNESIS_TOKEN = /\/public\/anamnesis\/[^/]+/;

// Caminho da rota sem a query. O token de uso único do link de anamnese vira marcador (é um segredo).
function routeOf(req) {
  const full = String(req.originalUrl ?? req.url ?? '').split('?')[0];
  return `${req.method} ${full.replace(ANAMNESIS_TOKEN, '/public/anamnesis/:token')}`;
}

function statusOf(err) {
  return err instanceof AppError ? err.status : Number(err.status ?? 500);
}

/** Grava o erro com o pedido e o usuário (quando há sessão). Nunca lança. */
export function logRequestError(db, req, err) {
  try {
    const status = statusOf(err);
    if (status < 400 || SKIPPED_STATUS.includes(status)) return;
    logError(db, {
      requestId: req.requestId,
      code: err.extra?.code ?? (status === 500 ? 'ERRO-500' : `ERRO-${status}`),
      userId: req.user?.id ?? null,
      username: req.user?.username ?? '',
      roleCode: req.user?.role_code ?? null,
      route: routeOf(req),
      status,
      detail: err instanceof AppError ? err.message : String(err.name ?? 'Erro'),
    });
  } catch {
    // O erro original tem prioridade: se o registro falhar, a resposta ao cliente sai igual.
  }
}
