// Papéis de acesso ao sistema (RN-S4). A lista de códigos é usada pelo banco (CHECK), pela criação de
// usuário, pela sessão e pela tabela de rotas. users.role é só texto para a tela.
// A tabela ROUTE_ROLES diz quem pode usar cada rota da API (/api). Rota que não está nela fica fechada:
// ninguém passa (rolesForRoute devolve null e o middleware responde 403).

export const ROLE_CODES = Object.freeze(['personal', 'nutritionist', 'superuser']);

// Quem já existia no banco (e a conta inicial) entra como personal: a Rosa não pode perder o acesso.
export const DEFAULT_ROLE_CODE = 'personal';

const PERSONAL = Object.freeze(['personal']);
const SUPERUSER = Object.freeze(['superuser']);
const NUTRITIONIST = Object.freeze(['nutritionist']);
const EVERY_ROLE = Object.freeze([...ROLE_CODES]);

// Fotos dos aparelhos (/uploads, fora da API): só o personal. Nutricionista e superuser recebem 403.
export const UPLOAD_ROLES = PERSONAL;

// Rotas que não passam pelo requireAuth nem pelo requireRole (acesso público por design).
export const PUBLIC_ROUTES = Object.freeze([
  'GET /health',
  'GET /auth/me',
  'POST /auth/login',
  'POST /auth/logout',
  'GET /public/anamnesis/{token}',
  'POST /public/anamnesis/{token}',
  // Sincronização do celular: sem sessão de usuário, só o device token (ADR-0002 §4, ADR-0011).
  'GET /sync/snapshot',
  'POST /sync/push',
]);

// Enquanto a senha provisória não foi trocada (must_change_password = 1), só esta rota passa (decisão de 17/12/2026).
const FIRST_LOGIN_ROUTES = Object.freeze(['POST /auth/change-password']);

/** "MÉTODO /caminho" (sem /api) -> papéis que podem usar. Os parâmetros entram como {nome}. */
export const ROUTE_ROLES = Object.freeze({
  // Sessão: vale para qualquer papel logado.
  'POST /auth/change-password': EVERY_ROLE,

  // Configurações e demonstração (a Rosa).
  'GET /settings': PERSONAL,
  'PUT /settings': PERSONAL,
  'GET /anamnesis-schema': PERSONAL,
  'PUT /anamnesis-schema': PERSONAL,
  'POST /anamnesis-schema/reset': PERSONAL,
  'GET /dashboard': PERSONAL,

  // Central de avisos (RF-17, RF-18).
  'GET /notifications': PERSONAL,
  'POST /notifications/{id}/read': PERSONAL,
  'POST /notifications/{id}/dismiss': PERSONAL,
  'POST /notifications/{id}/undo': PERSONAL,

  // Conflitos de alterações (RF-12): conferir as duas versões.
  'GET /conflicts': PERSONAL,
  'POST /conflicts/{id}/resolve': PERSONAL,

  // Alunos, saúde e avaliações.
  'GET /students': PERSONAL,
  // Aniversariantes: só personal. Superusuário fica de fora porque a interseção com GET /students/{id} (personal) o barra.
  'GET /students/birthdays': PERSONAL,
  'POST /students': PERSONAL,
  'GET /students/{id}': PERSONAL,
  'PUT /students/{id}': PERSONAL,
  'PUT /students/{id}/anamnesis': PERSONAL,
  'POST /students/{id}/anamnesis-invite': PERSONAL,
  'POST /students/{id}/restrictions': PERSONAL,
  'PUT /restrictions/{id}': PERSONAL,
  'DELETE /restrictions/{id}': PERSONAL,
  'GET /students/{id}/assessments': PERSONAL,
  'POST /students/{id}/assessments': PERSONAL,
  'PUT /students/{id}/assessment-reminder': PERSONAL,
  'GET /students/{id}/progression': PERSONAL,
  'PUT /assessments/{id}': PERSONAL,

  // Medidas e exercícios.
  'GET /measurement-types': PERSONAL,
  'POST /measurement-types': PERSONAL,
  'PUT /measurement-types/{id}': PERSONAL,
  'GET /exercises': PERSONAL,
  'POST /exercises': PERSONAL,
  'PUT /exercises/{id}': PERSONAL,
  'PUT /exercises/{id}/photo': PERSONAL,
  'DELETE /exercises/{id}/photo': PERSONAL,

  // Blocos de treino e programação.
  'GET /blocks': PERSONAL,
  'POST /blocks': PERSONAL,
  'GET /blocks/{id}': PERSONAL,
  'PUT /blocks/{id}': PERSONAL,
  'POST /blocks/{id}/copy': PERSONAL,
  'POST /blocks/{id}/duplicate': PERSONAL,
  'PUT /blocks/{id}/active': PERSONAL,
  'GET /schedules': PERSONAL,
  'POST /schedules': PERSONAL,
  'PUT /schedules/{id}': PERSONAL,
  'DELETE /schedules/{id}': PERSONAL,

  // Celulares (ADR-0011, RF-13): lista, registro pelo celular, renomear e revogar.
  'GET /devices': PERSONAL,
  'GET /system/status': SUPERUSER,
  'POST /devices': PERSONAL,
  'PATCH /devices/{deviceId}': PERSONAL,
  'DELETE /devices/{deviceId}': PERSONAL,

  // Atendimentos.
  'GET /day': PERSONAL,
  'GET /appointments/{id}': PERSONAL,
  'PUT /appointments/{id}/attendance': PERSONAL,
  'POST /appointments/{id}/reschedule': PERSONAL,
  'GET /appointments/{id}/reschedule-suggestions': PERSONAL,
  'POST /appointments/{id}/exercise-marks': PERSONAL,
  'POST /exercise-marks/{uid}/undo': PERSONAL,
  'PUT /appointments/{id}/executions/items/adjust': PERSONAL,
  'PUT /appointments/{id}/feedback': PERSONAL,
  'GET /attendance': PERSONAL,

  // Apagar tudo e restaurar a demonstração apagam dados reais: só o superuser (decisão do Allan, 23/12/2026).
  'POST /demo/reset': SUPERUSER,
  'POST /demo/clear': SUPERUSER,

  // Painel administrativo do Allan (docs/spec/painel-administrativo.md): só o superuser.
  'GET /admin/users': SUPERUSER,
  'POST /admin/users': SUPERUSER,
  'PUT /admin/users/{id}': SUPERUSER,
  'DELETE /admin/users/{id}': SUPERUSER,
  'POST /admin/users/{id}/reset-password': SUPERUSER,
  'POST /admin/users/{id}/unlock': SUPERUSER,
  'GET /admin/audit': SUPERUSER,
  'GET /admin/errors': SUPERUSER,
  'GET /admin/health': SUPERUSER,
  'GET /admin/monitor': SUPERUSER,
  'POST /admin/monitor/ignored-errors': SUPERUSER,
  'DELETE /admin/monitor/ignored-errors/{code}': SUPERUSER,
  'GET /admin/monitor/devices': SUPERUSER,
  'GET /admin/students': SUPERUSER,
  'DELETE /admin/students/{id}': SUPERUSER,

  // Backup em outra hospedagem (RF-14, ADR-0014): situação e rodar agora, só o superuser.
  'GET /backup': SUPERUSER,
  'POST /backup/run': SUPERUSER,

  // Configurações do painel (Administração > Configurações): só o superuser.
  'GET /admin/settings': SUPERUSER,
  'PUT /admin/settings': SUPERUSER,
  'GET /admin/devices': SUPERUSER,
  'DELETE /admin/devices/{deviceId}': SUPERUSER,
  'GET /admin/sessions': SUPERUSER,
  'DELETE /admin/sessions/{id}': SUPERUSER,

  // Configurações da nutricionista (perfil, balança, laudo, avisos): só a nutricionista.
  'GET /nutritionist/settings': NUTRITIONIST,
  'PUT /nutritionist/settings/{section}': NUTRITIONIST,

  // Portal da nutricionista (F1): busca de aluno e ficha de saúde somente leitura. Personal e superuser: 403.
  'GET /nutritionist/students': NUTRITIONIST,
  'GET /nutritionist/students/{id}/health': NUTRITIONIST,
});

// Caminho depois de normalizado: só estes caracteres. Qualquer outro (%, ;, espaço, acento...) não
// casa com nenhuma rota, então recebe null (403) para todos os papéis.
const CANONICAL_PATH = /^[a-z0-9._~/-]+$/;

const COMPILED = Object.entries(ROUTE_ROLES).map(([key, roles]) => {
  const [method, routePath] = key.split(' ');
  const pattern = routePath.replace(/\{[^}]+\}/g, '[^/]+');
  return { method, regex: new RegExp(`^${pattern}$`), roles };
});

/**
 * Como o Express compara o caminho: sem diferença de maiúsculas e com ou sem uma barra final.
 * Só A–Z é baixado: toLowerCase() baixaria o K de Kelvin (U+212A) para 'k', e a comparação
 * ficaria diferente da do Express.
 * @param {string} path caminho sem query, ex.: '/Students/12/'
 * @returns {string} ex.: '/students/12'
 */
export function normalizeRoutePath(path) {
  const lower = path.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
  return lower.length > 1 && lower.endsWith('/') ? lower.slice(0, -1) : lower;
}

// Papéis de um caminho (cru ou decodificado). Se mais de uma rota casa, vale a interseção (a mais restrita).
function rolesOfPath(method, path) {
  const normalized = normalizeRoutePath(path);
  if (!CANONICAL_PATH.test(normalized)) return null;
  const matches = COMPILED.filter((route) => route.method === method && route.regex.test(normalized));
  if (matches.length === 0) return null;
  return matches.reduce((allowed, route) => allowed.filter((role) => route.roles.includes(role)), [...EVERY_ROLE]);
}

// %xx malformado (ex.: %zz) não decodifica: devolve null, e a rota é recusada.
function safeDecode(path) {
  try {
    return decodeURIComponent(path);
  } catch {
    return null;
  }
}

/**
 * Confere se a rota está liberada no primeiro acesso. Cru e decodificado têm de dar a mesma rota
 * liberada; qualquer caminho que não decodifica fica de fora.
 * @param {string} method ex.: 'POST'
 * @param {string} path caminho sem /api e sem query
 * @returns {boolean}
 */
export function isFirstLoginRoute(method, path) {
  const decoded = safeDecode(path);
  if (decoded === null) return false;
  return [path, decoded].every((p) => FIRST_LOGIN_ROUTES.includes(`${method} ${normalizeRoutePath(p)}`));
}

/**
 * Papéis que podem usar a rota, ou null se a rota não está na tabela (o middleware recusa o null).
 * O caminho é conferido cru e decodificado: vale só o que as duas formas permitem (a mais restrita).
 * @param {string} method ex.: 'PUT'
 * @param {string} path caminho sem /api e sem query, ex.: '/students/12'
 * @returns {readonly string[] | null}
 */
export function rolesForRoute(method, path) {
  const decoded = safeDecode(path);
  if (decoded === null) return null;
  const raw = rolesOfPath(method, path);
  const plain = rolesOfPath(method, decoded);
  if (raw === null || plain === null) return null;
  return raw.filter((role) => plain.includes(role));
}
