// Gera docs/arquitetura/openapi.yaml a partir de um objeto JS e confere consistência.
import fs from 'node:fs';

const out = process.argv[2];
const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const rref = (n) => ({ $ref: `#/components/responses/${n}` });
const json = (schema, description = 'OK') => ({ description, content: { 'application/json': { schema } } });
const body = (schema, required = true) => ({ required, content: { 'application/json': { schema } } });
const obj = (properties, required = []) => ({ type: 'object', required: required.length ? required : undefined, properties });
const S = { type: 'string' };
const I = { type: 'integer' };
const B = { type: 'boolean' };
const DT = { type: 'string', format: 'date-time' };
const DTN = { type: ['string', 'null'], format: 'date-time' };
const D = { type: 'string', format: 'date' };
const UUID = { type: 'string', format: 'uuid' };
const HHMM = { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$', example: '07:30' };
const DEVNAME = { type: 'string', minLength: 1, maxLength: 30, example: 'Android', description: '1 a 30 caracteres, sem espaço no começo/fim (CA-17.5, T-12.25)' };
const ERRCODE = { type: 'string', pattern: '^(BKP|SYNC|NET|DISK|UPD|AUTH)-\\d{3}$', example: 'SYNC-101' };
const idParam = (name = 'id', d = 'Identificador numérico') => ({ name, in: 'path', required: true, schema: { type: 'integer', minimum: 1 }, description: d });
const std = { 401: rref('Unauthorized'), 500: rref('ServerError') };

function op(o) {
  const { req, tag, summary, description, params, reqBody, res, pub, local, computerOnly, deprecated, id } = o;
  const r = {
    tags: [tag], summary, operationId: id,
    'x-requirement': req,
  };
  if (description) r.description = description;
  if (deprecated) r.deprecated = true;
  if (local) r['x-local-only'] = true;
  if (pub) r.security = [];
  else if (computerOnly) r.security = [{ cookieSession: [] }]; // só a sessão do computador; device token recebe 401
  if (params) r.parameters = params;
  if (reqBody) r.requestBody = reqBody;
  r.responses = { ...res, ...(pub ? { 500: rref('ServerError') } : std) };
  return r;
}

const paths = {};
const add = (p, method, o) => { (paths[p] ??= {})[method] = op(o); };

// ---------------- Sistema ----------------
add('/health', 'get', { id: 'getHealth', tag: 'Sistema', req: 'RF-15, RF-16', pub: true,
  summary: 'O sistema está no ar? Qual versão?',
  description: 'Sem dado de aluno. Usado pelo atualizador (CA-15.3/15.4) e pelo celular para saber se acha o computador (CA-16.4). Responde também pela porta HTTP para quem vem da rede (ADR-0003).',
  res: { 200: json(ref('Health')) } });
add('/info', 'get', { id: 'getInfo', tag: 'Sistema', req: 'RF-16',
  summary: 'Endereços para abrir pelo celular e link do certificado',
  res: { 200: json(ref('Info')) } });
add('/system/status', 'get', { id: 'getSystemStatus', tag: 'Sistema', req: 'RF-16, RF-15, CA-16.2',
  summary: 'Versão, espaço em disco, nome na rede e aparelhos',
  res: { 200: json(ref('SystemStatus')) } });
add('/system/lan-hostname', 'put', { id: 'setLanHostname', tag: 'Sistema', req: 'RF-16, CA-13.7', local: true,
  summary: 'Escolhe o nome do computador na rede (dia da instalação, ADR-0003)',
  reqBody: body(obj({ lan_hostname: { type: 'string', enum: ['', 'rosamaria.local', 'rosamaria.home.arpa'] } }, ['lan_hostname'])),
  res: { 200: json(ref('Info')), 422: rref('ValidationError') } });

// ---------------- Acesso ----------------
add('/auth/status', 'get', { id: 'getAuthStatus', tag: 'Acesso', req: 'RF-13, CA-13.1, CA-13.4', pub: true,
  summary: 'Sistema configurado? Sessão aberta? Espera ativa?',
  res: { 200: json(ref('AuthStatus')) } });
add('/auth/setup', 'post', { id: 'setupAuth', tag: 'Acesso', req: 'RF-13, CA-13.1, RN-05, RF-14', pub: true, local: true,
  summary: 'Primeira configuração: gera o código de acesso e o de recuperação',
  description: 'Só funciona uma vez e só no computador. Os dois códigos aparecem só nesta resposta (RNF-SEG-05). Também cria o par de chaves do backup (ADR-0005). Abre a sessão (cookie rm_session).',
  res: { 201: json(ref('GeneratedCodes'), 'Códigos gerados (mostrar uma única vez)'), 409: rref('Conflict') } });
add('/auth/unlock', 'post', { id: 'unlock', tag: 'Acesso', req: 'RF-13, CA-13.2, CA-13.4, RN-04, RNF-SEG-01, RNF-SEG-02', pub: true,
  summary: 'Abre a sessão com o código de acesso (cookie rm_session)',
  reqBody: body(obj({ access_code: { type: 'string', pattern: '^RM-\\d{6}$' } }, ['access_code'])),
  res: { 204: { description: 'Sessão aberta. Cabeçalho Set-Cookie rm_session (HttpOnly, SameSite=Strict)' }, 401: rref('WrongCode'), 429: rref('Locked') } });
add('/auth/lock', 'post', { id: 'lock', tag: 'Acesso', req: 'RN-11',
  summary: 'Bloqueia agora (encerra a sessão)', res: { 204: { description: 'Sessão encerrada' } } });
add('/auth/verify', 'post', { id: 'verifyCode', tag: 'Acesso', req: 'CA-13.8, CA-13.3',
  summary: 'Celular confere o código novo depois de uma troca (com device token)',
  reqBody: body(obj({ access_code: { type: 'string', pattern: '^RM-\\d{6}$' } }, ['access_code'])),
  res: { 200: json(obj({ ok: B, access_code_version: I }, ['ok', 'access_code_version'])), 401: rref('WrongCode'), 429: rref('Locked') } });
add('/auth/access-code/rotate', 'post', { id: 'rotateAccessCode', tag: 'Acesso', req: 'CA-13.6, CA-13.8',
  summary: 'Gera novo código de acesso informando o atual',
  reqBody: body(obj({ current_code: { type: 'string', pattern: '^RM-\\d{6}$' } }, ['current_code'])),
  res: { 200: json(obj({ access_code: { type: 'string', pattern: '^RM-\\d{6}$' }, access_code_version: I }, ['access_code', 'access_code_version'])), 401: rref('WrongCode'), 429: rref('Locked') } });
add('/auth/recover', 'post', { id: 'recoverAccess', tag: 'Acesso', req: 'CA-13.5, RN-04', pub: true, local: true,
  summary: 'Gera novo código de acesso com o código de recuperação (só no computador)',
  reqBody: body(obj({ recovery_code: ref('RecoveryCode') }, ['recovery_code'])),
  res: { 200: json(obj({ access_code: { type: 'string', pattern: '^RM-\\d{6}$' }, access_code_version: I }, ['access_code', 'access_code_version'])), 401: rref('WrongCode'), 429: rref('Locked') } });

// ---------------- Aparelhos ----------------
add('/devices', 'get', { id: 'listDevices', tag: 'Aparelhos', req: 'RF-13, RF-16',
  summary: 'Aparelhos registrados (celulares)', res: { 200: json({ type: 'array', items: ref('Device') }) } });
add('/devices', 'post', { id: 'registerDevice', tag: 'Aparelhos', req: 'RF-11, RF-13',
  summary: 'Registra este celular (exige sessão aberta pelo código)',
  description: 'O device_token aparece só nesta resposta; o celular guarda cifrado (ADR-0004). No banco fica só o resumo. Nome automático (CA-17.5, ADR-0011): o celular manda só o tipo do aparelho; o servidor dá o nome "Android" ou "iPhone" e, se já houver um celular ativo com esse nome, acrescenta " 2", " 3"… (T-12.23). Não se lê o modelo do aparelho.',
  reqBody: body(obj({ platform: { type: 'string', enum: ['android', 'iphone'], description: 'android quando o navegador diz Android; iphone nos demais (iPhone/iPad)' } }, ['platform'])),
  res: { 201: json(obj({ device_id: UUID, device_token: { type: 'string', minLength: 43 }, name: DEVNAME }, ['device_id', 'device_token', 'name'])), 422: rref('ValidationError') } });
add('/devices/{deviceId}', 'patch', { id: 'renameDevice', tag: 'Aparelhos', req: 'CA-17.5, RF-13', computerOnly: true,
  summary: 'Renomeia um celular (Configurações › Celular)',
  description: 'O servidor tira os espaços do começo e do fim. Regras (ADR-0011): 1 a 30 caracteres; sem repetir o nome de outro celular ativo (sem diferenciar maiúsculas). Erros em errors.name (422): vazio, longo ou repetido (T-12.25). Celular revogado ou inexistente: 404. O nome novo vale na hora na lista, nos conflitos (device_name) e no título do aviso de 3 dias que estiver aberto.',
  params: [{ name: 'deviceId', in: 'path', required: true, schema: UUID }],
  reqBody: body(obj({ name: DEVNAME }, ['name'])),
  res: { 200: json(ref('Device')), 404: rref('NotFound'), 422: rref('ValidationError') } });
add('/devices/{deviceId}', 'delete', { id: 'revokeDevice', tag: 'Aparelhos', req: 'RF-13',
  summary: 'Revoga um celular (perdido ou trocado). O token para de valer na hora',
  description: 'Também resolve o aviso de 3 dias (device_stale) desse celular, se houver.',
  params: [{ name: 'deviceId', in: 'path', required: true, schema: UUID }],
  res: { 204: { description: 'Revogado' }, 404: rref('NotFound') } });

// ---------------- Sincronização ----------------
add('/sync/snapshot', 'get', { id: 'getSyncSnapshot', tag: 'Sincronização', req: 'RF-11, CA-11.1, CA-11.6, RF-19, RNF-09',
  summary: 'Cópia para o celular: hoje−30 até hoje+14',
  description: 'Só com device token. Antes de montar, o servidor cria os atendimentos regulares da janela (ensureRange) para que tenham id estável. Não inclui avaliações (CA-11.7). Chamar sempre DEPOIS do push (ADR-0002 §3). É o último passo da sincronização: ao responder 200, grava devices.last_sync_at e resolve o aviso device_stale do aparelho (CA-17.4, ADR-0011).',
  res: { 200: json(ref('Snapshot')) } });
add('/sync/push', 'post', { id: 'pushSyncOps', tag: 'Sincronização', req: 'RF-11, CA-11.3, CA-11.7, RF-12, RF-19, CA-19.5, RNF-05, RNF-08, RNF-10',
  summary: 'Envia um lote de até 100 operações da fila do celular',
  description: 'O lote inteiro roda numa transação. Operação repetida (mesmo op_uid) devolve o resultado guardado, sem aplicar de novo (duplicate=true). Toda operação recebe resultado final: applied, conflict ou rejected; o celular tira da fila. Formato desconhecido de uma operação → 400 SYNC- no lote inteiro e nada é gravado.',
  reqBody: body(obj({ device_id: UUID, ops: { type: 'array', minItems: 1, maxItems: 100, items: ref('SyncOp') } }, ['device_id', 'ops'])),
  res: { 200: json(ref('PushResult')), 400: rref('SyncFormatError') } });

// ---------------- Conflitos ----------------
add('/conflicts', 'get', { id: 'listConflicts', tag: 'Conflitos', req: 'RF-12, CA-12.2, CA-12.3',
  summary: 'Conflitos com as duas versões',
  params: [{ name: 'status', in: 'query', schema: { type: 'string', enum: ['open', 'resolved', 'all'], default: 'open' } }],
  res: { 200: json(obj({ items: { type: 'array', items: ref('Conflict') }, open_count: I }, ['items', 'open_count'])) } });
add('/conflicts/{id}/resolve', 'post', { id: 'resolveConflict', tag: 'Conflitos', req: 'RF-12, CA-12.2, RN-01, CA-17.3',
  summary: 'Rosa confere: mantém a que valeu ou troca pela outra',
  description: 'swap passa pelas regras normais. Se a regra não deixa (ex.: falta com remarcação, RN-E3) responde 409 e o conflito continua aberto. Resolver fecha o aviso da central.',
  params: [idParam()],
  reqBody: body(obj({ choice: { type: 'string', enum: ['keep', 'swap'] } }, ['choice'])),
  res: { 200: json(ref('Conflict')), 404: rref('NotFound'), 409: rref('Conflict') } });

// ---------------- Notificações ----------------
add('/notifications', 'get', { id: 'listNotifications', tag: 'Notificações', req: 'RF-17, CA-17.2, RF-18, CA-18.1',
  summary: 'Central de avisos do computador',
  params: [{ name: 'status', in: 'query', schema: { type: 'string', enum: ['open', 'all'], default: 'open' } }],
  res: { 200: json(obj({ items: { type: 'array', items: ref('Notification') }, unread_count: I, open_count: I }, ['items', 'unread_count', 'open_count'])) } });
add('/notifications/{id}/read', 'post', { id: 'markNotificationRead', tag: 'Notificações', req: 'RF-17, CA-17.2',
  summary: 'Marca como lido (não resolve o assunto)', params: [idParam()],
  res: { 200: json(ref('Notification')), 404: rref('NotFound') } });
add('/notifications/{id}/dismiss', 'post', { id: 'dismissNotification', tag: 'Notificações', req: 'RF-17, CA-17.3, CA-18.3',
  summary: 'Dispensa um aviso que não exige ação (ex.: "não vai remarcar")',
  description: 'Aviso com requires_action=true (backup falhando, conflito, celular 3 dias sem sincronizar) não pode ser dispensado: 409.',
  params: [idParam()], res: { 200: json(ref('Notification')), 404: rref('NotFound'), 409: rref('Conflict') } });

// ---------------- Backup ----------------
add('/backup', 'get', { id: 'getBackupStatus', tag: 'Backup', req: 'RF-14, CA-14.1, CA-14.4, CA-14.5',
  summary: 'Configuração e situação do backup', res: { 200: json(ref('BackupStatus')) } });
add('/backup/settings', 'put', { id: 'updateBackupSettings', tag: 'Backup', req: 'RF-14, CA-14.1',
  summary: 'E-mail e horário do backup',
  description: 'A senha do e-mail NÃO passa por aqui (ADR-0010): campo a mais no corpo (inclusive app_password) responde 422. Para gravar ou trocar a senha, POST /backup/password.',
  reqBody: body({ ...obj({ backup_email: { type: 'string', format: 'email' }, backup_time: HHMM }, ['backup_email', 'backup_time']), additionalProperties: false }),
  res: { 200: json(ref('BackupStatus')), 422: rref('ValidationError') } });
add('/backup/password', 'post', { id: 'setBackupMailPassword', tag: 'Backup', req: 'RF-14, RNF-SEG-05, RN-04', local: true, computerOnly: true,
  summary: 'Grava ou troca a senha do e-mail do backup, só com o código de recuperação (só o Allan)',
  description: 'Mesmo contador de espera do código de recuperação (auth_lockout scope=recovery, RN-04), compartilhado com /auth/recover e /backup/restore. Dois usos (ADR-0010): (1) passo 1 do diálogo: manda só recovery_code; confere o código e não muda nada; (2) passo 2: manda recovery_code de novo + app_password; confere e grava. Acertar zera o contador. A senha vai só para dados/segredos/email.json (fora do banco e do Git) e nunca é devolvida; a resposta traz app_password_configured. O servidor também tira espaços da senha antes de validar (16 letras, T-12.21).',
  reqBody: body(obj({ recovery_code: ref('RecoveryCode'), app_password: { type: 'string', writeOnly: true, pattern: '^[A-Za-z]{16}$', description: 'Senha de app do Google, 16 letras, sem espaços (o front tira). Ausente = só conferir o código' } }, ['recovery_code'])),
  res: { 200: json(ref('BackupStatus'), 'Código confere; senha gravada se veio app_password'), 401: rref('WrongCode'), 422: rref('ValidationError'), 429: rref('Locked') } });
add('/backup/run', 'post', { id: 'runBackupNow', tag: 'Backup', req: 'RF-14, CA-14.1, CA-14.2, RN-08',
  summary: 'Envia um backup agora (botão de teste)',
  res: { 200: json(ref('BackupRun'), 'Terminou (ok ou failed com código BKP-)'), 409: rref('Conflict') } });
add('/backup/restore', 'post', { id: 'restoreBackup', tag: 'Backup', req: 'RF-14, CA-14.6, RNF-SEG-04, RN-04', local: true,
  summary: 'Restaura um arquivo .rmbackup com o código de recuperação (só no computador)',
  description: 'Permitido sem sessão só se o sistema ainda não foi configurado (computador novo); senão exige sessão. Limite do corpo: 35 MB. Guarda o banco atual em copias\\ antes de trocar. Fotos ficam em branco.',
  reqBody: body(obj({ file_base64: { type: 'string', contentEncoding: 'base64' }, recovery_code: ref('RecoveryCode') }, ['file_base64', 'recovery_code'])),
  res: { 200: json(obj({ ok: B, schema_version: I, backup_created_at: DT, photos_missing: I }, ['ok', 'schema_version', 'backup_created_at', 'photos_missing'])),
    401: rref('WrongCode'), 422: rref('BackupFileError'), 429: rref('Locked') } });

// ---------------- Atendimentos (novos e alterados) ----------------
add('/appointments/{id}/exercise-marks', 'post', { id: 'markExercise', tag: 'Atendimentos', req: 'RF-19, CA-19.1, CA-19.3, CA-19.4, RN-12',
  summary: 'Marca um exercício como feito (computador; o celular usa /sync/push)',
  description: 'Idempotente pelo uid. Se o exercício já tem marcação ativa, responde 200 sem criar outra. Com falta registrada: 409 (regra mantida, ADR-0008).',
  params: [idParam()],
  reqBody: body(obj({ uid: UUID, block_id: I, position: { type: 'integer', minimum: 0 }, exercise_id: I }, ['uid', 'block_id', 'position', 'exercise_id'])),
  res: { 200: json(ref('AppointmentView')), 404: rref('NotFound'), 409: rref('Conflict'), 422: rref('ValidationError') } });
add('/exercise-marks/{uid}/undo', 'post', { id: 'undoExerciseMark', tag: 'Atendimentos', req: 'RF-19, CA-19.2, RN-12, RN-E5',
  summary: 'Desmarca (grava undone_at; não apaga)',
  params: [{ name: 'uid', in: 'path', required: true, schema: UUID }],
  res: { 200: json(ref('AppointmentView')), 404: rref('NotFound') } });
add('/appointments/{id}/reschedule-suggestions', 'get', { id: 'getRescheduleSuggestions', tag: 'Atendimentos', req: 'RF-18, CA-18.2, CA-18.4, RN-09',
  summary: 'Até 3 melhores horários e a agenda de 7 dias com lotado/livre',
  description: 'Só para atendimento com falta e ainda sem remarcação. Regra em shared/domain/reschedule-suggestions.js.',
  params: [idParam()], res: { 200: json(ref('RescheduleSuggestions')), 404: rref('NotFound'), 409: rref('Conflict') } });
add('/appointments/{id}/attendance', 'put', { id: 'setAttendance', tag: 'Atendimentos', req: 'RF-08, RF-12, RF-18, CA-18.1',
  summary: 'Presença/falta pelo computador (sobe a versão; falta cria aviso "remarcar?")',
  params: [idParam()],
  reqBody: body(obj({ status: { type: 'string', enum: ['pendente', 'presente', 'falta'] } }, ['status'])),
  res: { 200: json(ref('AppointmentView')), 404: rref('NotFound'), 409: rref('Conflict') } });
add('/appointments/{id}/reschedule', 'post', { id: 'rescheduleAppointment', tag: 'Atendimentos', req: 'RF-08, RF-18, CA-18.3, RN-E1, RN-E3',
  summary: 'Remarca uma falta (resolve o aviso "remarcar?")',
  params: [idParam()],
  reqBody: body(obj({ date: D, start_time: HHMM, duration_min: I, force: B }, ['date', 'start_time', 'duration_min'])),
  res: { 200: json(ref('AppointmentView')), 409: rref('Conflict'), 422: rref('ValidationError') } });
add('/appointments/{id}', 'get', { id: 'getAppointment', tag: 'Atendimentos', req: 'RF-06, RF-19',
  summary: 'Atendimento com treinos, exercícios, marcações e andamento', params: [idParam()],
  res: { 200: json(ref('AppointmentView')), 404: rref('NotFound') } });
add('/day', 'get', { id: 'getDay', tag: 'Atendimentos', req: 'RF-05, RF-06, RF-18, CA-18.2',
  summary: 'Agenda de um dia por horário, com ocupação',
  params: [{ name: 'date', in: 'query', required: true, schema: D }],
  res: { 200: json(ref('Day')), 400: rref('BadRequest') } });
add('/attendance', 'get', { id: 'getAttendanceReport', tag: 'Atendimentos', req: 'RF-08',
  summary: 'Relatório de frequência',
  params: [{ name: 'from', in: 'query', schema: D }, { name: 'to', in: 'query', schema: D }, { name: 'studentId', in: 'query', schema: I }],
  res: { 200: json(ref('Loose')) } });
add('/appointments/{id}/executions', 'post', { id: 'markExecutionLegacy', tag: 'Atendimentos', req: 'RF-07', deprecated: true,
  summary: 'LEGADO: marca o treino inteiro. Sai no card #30 (substituído por RF-19)', params: [idParam()],
  reqBody: body(obj({ block_id: I }, ['block_id'])), res: { 200: json(ref('AppointmentView')) } });
add('/executions/{id}/revert', 'post', { id: 'revertExecutionLegacy', tag: 'Atendimentos', req: 'RF-07', deprecated: true,
  summary: 'LEGADO: desfaz treino inteiro. Sai no card #30', params: [idParam()], res: { 200: json(ref('AppointmentView')) } });

// ---------------- Já existentes (RF-01..RF-10), contrato resumido ----------------
const loose = (id, tag, req, method, p, summary, extra = {}) => add(p, method, { id, tag, req, summary,
  params: p.includes('{id}') ? [idParam()] : undefined,
  reqBody: ['post', 'put'].includes(method) && !extra.noBody ? body(ref('Loose')) : undefined,
  res: { 200: json(extra.schema ?? ref('Loose')), ...(p.includes('{id}') ? { 404: rref('NotFound') } : {}), ...(['post', 'put'].includes(method) && !extra.noBody ? { 422: rref('ValidationError') } : {}) } });
loose('getDashboard', 'Visão geral', 'RF-01, CA-12.3, CA-14.4, CA-16.2, CA-17.2', 'get', '/dashboard', 'Visão geral calculada', { schema: ref('Dashboard') });
loose('getSettings', 'Configurações', 'RF-05', 'get', '/settings', 'Capacidade e duração padrão');
loose('updateSettings', 'Configurações', 'RF-05', 'put', '/settings', 'Altera capacidade e duração padrão');
loose('resetDemo', 'Configurações', 'RF-01', 'post', '/demo/reset', 'Recarrega a demonstração', { noBody: true });
loose('clearAll', 'Configurações', 'RF-01', 'post', '/demo/clear', 'Começa do zero', { noBody: true });
loose('listStudents', 'Alunos', 'RF-02', 'get', '/students', 'Lista alunos');
loose('createStudent', 'Alunos', 'RF-02', 'post', '/students', 'Cria aluno');
loose('getStudent', 'Alunos', 'RF-02, RF-10, RF-19', 'get', '/students/{id}', 'Ficha do aluno com histórico (executions antigas + exercise_marks)');
loose('updateStudent', 'Alunos', 'RF-02', 'put', '/students/{id}', 'Edita ou inativa aluno');
add('/students/{id}/assessments', 'get', { id: 'listAssessments', tag: 'Avaliações', req: 'RF-09', summary: 'Avaliações do aluno (só no computador, CA-11.7)', params: [idParam()], res: { 200: json({ type: 'array', items: ref('Loose') }), 404: rref('NotFound') } });
add('/students/{id}/assessments', 'post', { id: 'createAssessment', tag: 'Avaliações', req: 'RF-09', summary: 'Lança avaliação pelo computador (o celular usa /sync/push, assessment.create)', params: [idParam()], reqBody: body(ref('AssessmentInput')), res: { 200: json(ref('Loose')), 404: rref('NotFound'), 422: rref('ValidationError') } });
loose('updateAssessment', 'Avaliações', 'RF-09', 'put', '/assessments/{id}', 'Edita avaliação');
loose('listMeasurementTypes', 'Avaliações', 'RF-09', 'get', '/measurement-types', 'Tipos de medida');
loose('createMeasurementType', 'Avaliações', 'RF-09', 'post', '/measurement-types', 'Cria tipo de medida');
loose('updateMeasurementType', 'Avaliações', 'RF-09', 'put', '/measurement-types/{id}', 'Edita tipo de medida');
loose('listExercises', 'Exercícios', 'RF-03', 'get', '/exercises', 'Biblioteca de exercícios');
loose('createExercise', 'Exercícios', 'RF-03', 'post', '/exercises', 'Cria exercício');
loose('updateExercise', 'Exercícios', 'RF-03', 'put', '/exercises/{id}', 'Edita exercício');
add('/exercises/{id}/photo', 'put', { id: 'setExercisePhoto', tag: 'Exercícios', req: 'RF-03', summary: 'Envia foto do aparelho (até 5 MB)', params: [idParam()],
  reqBody: { required: true, content: { 'image/jpeg': { schema: { type: 'string', format: 'binary' } }, 'image/png': { schema: { type: 'string', format: 'binary' } }, 'image/webp': { schema: { type: 'string', format: 'binary' } } } },
  res: { 200: json(ref('Loose')), 404: rref('NotFound'), 413: rref('BadRequest') } });
add('/exercises/{id}/photo', 'delete', { id: 'removeExercisePhoto', tag: 'Exercícios', req: 'RF-03', summary: 'Remove a foto', params: [idParam()], res: { 200: json(ref('Loose')), 404: rref('NotFound') } });
loose('listBlocks', 'Treinos', 'RF-04', 'get', '/blocks', 'Lista treinos');
loose('createBlock', 'Treinos', 'RF-04', 'post', '/blocks', 'Cria treino');
loose('getBlock', 'Treinos', 'RF-04', 'get', '/blocks/{id}', 'Treino com itens e uso');
loose('updateBlock', 'Treinos', 'RF-04, RN-E4', 'put', '/blocks/{id}', 'Edita treino (409 BLOCK_IN_USE pede escolha)');
loose('copyBlock', 'Treinos', 'RF-04, RN-E4', 'post', '/blocks/{id}/copy', 'Salva como cópia independente');
loose('duplicateBlock', 'Treinos', 'RF-04', 'post', '/blocks/{id}/duplicate', 'Duplica', { noBody: true });
loose('setBlockActive', 'Treinos', 'RF-04, RN-E6', 'put', '/blocks/{id}/active', 'Arquiva ou reativa');
loose('listSchedules', 'Programação', 'RF-05', 'get', '/schedules', 'Programação semanal');
loose('createSchedule', 'Programação', 'RF-05, RN-E1', 'post', '/schedules', 'Cria programação');
loose('updateSchedule', 'Programação', 'RF-05, RN-E1', 'put', '/schedules/{id}', 'Altera programação');
add('/schedules/{id}', 'delete', { id: 'endSchedule', tag: 'Programação', req: 'RF-05, RN-E6', summary: 'Encerra programação (lógico)', params: [idParam()], res: { 200: json(ref('Loose')), 404: rref('NotFound') } });

// ---------------- Componentes ----------------
const AppError = obj({
  error: { type: 'string', description: 'Mensagem em português, mostrada à Rosa' },
  code: { type: 'string', description: 'Código RN-06 (ex.: SYNC-101) para falha de ambiente/acesso, ou código de negócio (CAPACITY, BLOCK_IN_USE)' },
  errors: { type: 'object', additionalProperties: { type: 'string' }, description: 'Erros por campo' },
  retry_after_seconds: { type: 'integer', description: 'Só em 429 (RN-04)' },
  failures: { type: 'integer', description: 'Erros seguidos (401 de código)' },
}, ['error']);
const errResp = (d, schema = ref('AppError')) => json(schema, d);

const schemas = {
  AppError,
  Loose: { type: 'object', additionalProperties: true, description: 'Contrato já existente (RF-01..RF-10), sem mudança nesta rodada; ver server/services.' },
  RecoveryCode: { type: 'string', pattern: '^RM-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$', example: 'RM-7KQ2-X9MB-4TJP-8WHN' },
  ErrorCode: ERRCODE,
  Health: obj({ ok: B, version: { type: 'string', example: '1.3.0' }, time: DT }, ['ok', 'version', 'time']),
  Info: obj({
    port: I, https_port: { type: ['integer', 'null'] },
    lan_hostname: { type: 'string', enum: ['', 'rosamaria.local', 'rosamaria.home.arpa'] },
    phone_url: { type: ['string', 'null'], description: 'Endereço do app no celular (nome escolhido ou IP)' },
    cert_url: { type: ['string', 'null'] },
    lan: { type: 'array', items: obj({ ip: S, app_url: S, cert_url: { type: ['string', 'null'] } }) },
  }, ['port', 'lan_hostname', 'lan']),
  SystemStatus: obj({
    version: S, schema_version: I, disk_free_bytes: I, disk_low: { type: 'boolean', description: 'true abaixo de 1 GB (CA-16.2)' },
    lan_hostname: S, mdns_active: B, mdns_error_code: { type: ['string', 'null'] },
    devices: { type: 'array', items: ref('Device') },
  }, ['version', 'schema_version', 'disk_free_bytes', 'disk_low', 'lan_hostname', 'mdns_active', 'devices']),
  AuthStatus: obj({ configured: B, session_active: B, locked_until: DTN, retry_after_seconds: I, access_code_version: { type: ['integer', 'null'] } }, ['configured', 'session_active', 'locked_until']),
  GeneratedCodes: obj({ access_code: { type: 'string', pattern: '^RM-\\d{6}$', example: 'RM-482915' }, recovery_code: ref('RecoveryCode') }, ['access_code', 'recovery_code']),
  Device: obj({ id: UUID, name: DEVNAME, created_at: DT, last_seen_at: DTN, last_sync_at: { ...DTN, description: 'Última sincronização completa (fim do GET /sync/snapshot)' }, stale: { type: 'boolean', description: 'true = 72 h ou mais sem sincronizar (CA-17.4; regra em shared/domain/device-staleness.js)' }, revoked_at: DTN }, ['id', 'name', 'created_at', 'stale']),
  Snapshot: obj({
    server_time: DT, app_version: S, access_code_version: I, sync_format_min: I, sync_format_max: I,
    from: D, to: D, capacity: I,
    students: { type: 'array', items: obj({ id: I, name: S }, ['id', 'name']), description: 'Só ativos, só nome (para a agenda e a avaliação offline)' },
    measurement_types: { type: 'array', items: obj({ id: I, name: S, unit: S }, ['id', 'name', 'unit']) },
    days: { type: 'array', items: ref('Day') },
  }, ['server_time', 'access_code_version', 'sync_format_min', 'sync_format_max', 'from', 'to', 'capacity', 'students', 'measurement_types', 'days']),
  Day: obj({ date: D, capacity: I, slots: { type: 'array', items: obj({ start_time: HHMM, end_time: HHMM, duration_min: I, occupancy: I, capacity: I, appointments: { type: 'array', items: ref('AppointmentView') } }, ['start_time', 'end_time', 'occupancy', 'capacity', 'appointments']) } }, ['date', 'capacity', 'slots']),
  AppointmentView: obj({
    id: I, student_id: I, student_name: S, date: D, start_time: HHMM, end_time: HHMM, duration_min: I,
    kind: { type: 'string', enum: ['regular', 'remarcacao'] },
    attendance: { type: 'string', enum: ['pendente', 'presente', 'falta'] },
    version: { type: 'integer', minimum: 1, description: 'Vai como base_version em attendance.set (ADR-0002 §5)' },
    attendance_changed_at: DTN,
    origin_appointment_id: { type: ['integer', 'null'] }, rescheduled_id: { type: ['integer', 'null'] },
    has_open_conflict: { type: 'boolean', description: 'Selo "conflito" (CA-12.1)' },
    blocks: { type: 'array', items: ref('BlockProgress') },
    legacy_executions: { type: 'array', items: ref('Loose'), description: 'Histórico antigo de treino inteiro (somente leitura)' },
  }, ['id', 'student_id', 'student_name', 'date', 'start_time', 'end_time', 'kind', 'attendance', 'version', 'has_open_conflict', 'blocks']),
  BlockProgress: obj({
    id: I, name: S, notes: S,
    done_count: I, total_count: I,
    completed: { type: 'boolean', description: 'RN-12: todos os exercícios marcados' },
    items: { type: 'array', items: obj({
      position: { type: 'integer', minimum: 0 }, exercise_id: I, exercise_name: S, category: S, photo: { type: ['string', 'null'] },
      sets: { type: ['integer', 'null'] }, reps: S, load: S, rest: S, notes: S,
      mark: { oneOf: [{ type: 'null' }, ref('ExerciseMark')] },
    }, ['position', 'exercise_id', 'exercise_name', 'mark']) },
  }, ['id', 'name', 'done_count', 'total_count', 'completed', 'items']),
  ExerciseMark: obj({ uid: UUID, done_at: DT, origin: S, snapshot: ref('ExerciseSnapshot') }, ['uid', 'done_at', 'origin', 'snapshot']),
  ExerciseSnapshot: obj({ block_id: I, block_name: S, position: I, exercise_id: I, exercise_name: S, category: S, sets: { type: ['integer', 'null'] }, reps: S, load: S, rest: S, notes: S },
    ['block_id', 'block_name', 'position', 'exercise_id', 'exercise_name', 'sets', 'reps']),
  AssessmentInput: obj({ date: D, notes: S, values: { type: 'object', additionalProperties: { type: ['number', 'string'] }, description: 'chave = id do tipo de medida' } }, ['date', 'values']),
  SyncOp: {
    description: 'Operação da fila do celular, formato 1 (ADR-0002 §2). created_at = relógio do celular.',
    oneOf: [ref('OpAttendanceSet'), ref('OpExerciseMarkSet'), ref('OpExerciseMarkUndo'), ref('OpAssessmentCreate')],
    discriminator: { propertyName: 'kind', mapping: {
      'attendance.set': '#/components/schemas/OpAttendanceSet', 'exercise_mark.set': '#/components/schemas/OpExerciseMarkSet',
      'exercise_mark.undo': '#/components/schemas/OpExerciseMarkUndo', 'assessment.create': '#/components/schemas/OpAssessmentCreate' } },
  },
  OpBase: obj({ op_uid: UUID, format: { type: 'integer', minimum: 1 }, kind: S, created_at: DT }, ['op_uid', 'format', 'kind', 'created_at']),
  OpAttendanceSet: { allOf: [ref('OpBase'), obj({ kind: { const: 'attendance.set' }, base_version: { type: 'integer', minimum: 1 }, payload: obj({ appointment_id: I, status: { type: 'string', enum: ['pendente', 'presente', 'falta'] } }, ['appointment_id', 'status']) }, ['base_version', 'payload'])], 'x-requirement': 'RF-11, CA-11.2, RN-01' },
  OpExerciseMarkSet: { allOf: [ref('OpBase'), obj({ kind: { const: 'exercise_mark.set' }, payload: obj({ mark_uid: UUID, appointment_id: I, block_id: I, position: { type: 'integer', minimum: 0 }, exercise_id: I, snapshot: ref('ExerciseSnapshot') }, ['mark_uid', 'appointment_id', 'block_id', 'position', 'exercise_id', 'snapshot']) }, ['payload'])], 'x-requirement': 'RF-19, CA-19.3, CA-19.5' },
  OpExerciseMarkUndo: { allOf: [ref('OpBase'), obj({ kind: { const: 'exercise_mark.undo' }, payload: obj({ mark_uid: UUID }, ['mark_uid']) }, ['payload'])], 'x-requirement': 'RF-19, RN-E5' },
  OpAssessmentCreate: { allOf: [ref('OpBase'), obj({ kind: { const: 'assessment.create' }, payload: { allOf: [obj({ assessment_uid: UUID, student_id: I }, ['assessment_uid', 'student_id']), ref('AssessmentInput')] } }, ['payload'])], 'x-requirement': 'CA-11.7, RN-02' },
  PushResult: obj({
    server_time: DT, access_code_version: { type: 'integer', description: 'Mudou? O celular pede o código novo uma vez (CA-13.8)' },
    results: { type: 'array', items: obj({
      op_uid: UUID,
      result: { type: 'string', enum: ['applied', 'conflict', 'rejected'], description: 'Sempre final: o celular tira da fila' },
      duplicate: { type: 'boolean', description: 'true = já tinha recebido esse op_uid (RNF-05)' },
      target_type: { type: ['string', 'null'], enum: ['appointment', 'exercise_mark', 'assessment', null] },
      target_id: { type: ['string', 'null'] },
      version: { type: ['integer', 'null'], description: 'Versão do atendimento depois da operação (o celular atualiza a cópia)' },
      conflict_id: { type: ['integer', 'null'] },
      error_code: { oneOf: [{ type: 'null' }, ERRCODE] },
      message: { type: ['string', 'null'] },
    }, ['op_uid', 'result', 'duplicate']) },
  }, ['server_time', 'access_code_version', 'results']),
  Conflict: obj({
    id: I, kind: { type: 'string', enum: ['both_changed', 'rejected'] },
    rule: { type: 'string', enum: ['latest_wins', 'absence_rescheduled', 'rule_violation', 'target_missing'] },
    entity_type: { type: 'string', enum: ['appointment', 'exercise_mark', 'assessment'] }, entity_id: S, field: S,
    student_name: { type: ['string', 'null'] }, appointment_date: { type: ['string', 'null'], format: 'date' }, appointment_time: { type: ['string', 'null'] },
    winner: { type: ['string', 'null'], enum: ['server', 'device', null] },
    server: obj({ value: { type: ['string', 'null'] }, changed_at: DTN, changed_by: { type: ['string', 'null'] }, where: { type: 'string', example: 'Computador' } }, ['value']),
    device: obj({ value: { type: ['string', 'null'] }, changed_at: DT, device_id: UUID, device_name: S, received_at: DT, where: { type: 'string', example: 'Celular' } }, ['value', 'changed_at', 'received_at']),
    error_code: { oneOf: [{ type: 'null' }, ERRCODE] },
    can_swap: { type: 'boolean', description: 'false quando a regra não deixa trocar (ex.: RN-E3)' },
    status: { type: 'string', enum: ['open', 'resolved'] }, resolution: { type: ['string', 'null'], enum: ['kept', 'swapped', null] }, resolved_at: DTN,
  }, ['id', 'kind', 'rule', 'entity_type', 'entity_id', 'field', 'winner', 'server', 'device', 'can_swap', 'status']),
  Notification: obj({
    id: I, kind: { type: 'string', enum: ['backup_failed', 'conflict', 'disk_low', 'update', 'absence', 'device_stale'], description: 'device_stale = celular 72 h sem sincronizar (CA-17.4): ref_type=device, ref_id=UUID do celular, requires_action=true, target_route=/configuracoes/celular?celular={id}' },
    ref_type: { type: 'string', description: 'Texto; vazio quando não há alvo' }, ref_id: { type: 'string', description: 'Texto: número ou versão (ex.: 1.4.0)' },
    title: S, body: S, error_code: { oneOf: [{ type: 'null' }, ERRCODE] },
    requires_action: { type: 'boolean', description: 'true = só some quando o assunto é resolvido (CA-17.3)' },
    target_route: { type: 'string', description: 'Tela que resolve o assunto (ex.: /conflitos/12, /remarcar/345, /configuracoes/celular?celular={id})', example: '/remarcar/345' },
    created_at: DT, read_at: DTN, resolved_at: DTN, dismissed_at: DTN,
  }, ['id', 'kind', 'ref_type', 'ref_id', 'title', 'requires_action', 'target_route', 'created_at']),
  BackupStatus: obj({
    backup_email: S, backup_time: HHMM, app_password_configured: B,
    last_success_at: DTN, last_run: { oneOf: [{ type: 'null' }, ref('BackupRun')] },
    alert: { oneOf: [{ type: 'null' }, obj({ message: S, error_code: ERRCODE }, ['message', 'error_code'])], description: 'RN-08: presente desde a 1ª falha até um backup ok' },
  }, ['backup_email', 'backup_time', 'app_password_configured', 'last_success_at', 'alert']),
  BackupRun: obj({ id: I, started_at: DT, finished_at: DTN, status: { type: 'string', enum: ['running', 'ok', 'failed'] }, trigger: { type: 'string', enum: ['schedule', 'catch_up', 'manual'] }, error_code: { oneOf: [{ type: 'null' }, ERRCODE] }, size_bytes: { type: ['integer', 'null'] } }, ['id', 'started_at', 'status', 'trigger']),
  RescheduleSuggestions: obj({
    appointment_id: I,
    suggestions: { type: 'array', maxItems: 3, items: obj({ date: D, start_time: HHMM, duration_min: I, occupancy: I, capacity: I, reason: { type: 'string', enum: ['same_regular_time', 'nearest_time'] } }, ['date', 'start_time', 'duration_min', 'occupancy', 'capacity', 'reason']) },
    days: { type: 'array', items: obj({ date: D, slots: { type: 'array', items: obj({ start_time: HHMM, end_time: HHMM, occupancy: I, capacity: I, status: { type: 'string', enum: ['full', 'free'], description: 'Cor + texto/ícone na tela (CA-18.4)' } }, ['start_time', 'occupancy', 'capacity', 'status']) } }, ['date', 'slots']) },
  }, ['appointment_id', 'suggestions', 'days']),
  Dashboard: { allOf: [ref('Loose'), obj({
    conflicts_open: { type: 'integer', description: 'CA-12.3' },
    notifications_unread: { type: 'integer', description: 'CA-17.2' },
    backup_alert: { oneOf: [{ type: 'null' }, obj({ message: S, error_code: ERRCODE }, ['message', 'error_code'])], description: 'CA-14.4' },
    disk_low: { type: 'boolean', description: 'CA-16.2' },
  }, ['conflicts_open', 'notifications_unread', 'backup_alert', 'disk_low'])] },
};

const responses = {
  BadRequest: errResp('Pedido inválido'),
  Unauthorized: errResp('Sem sessão/token válido ou sessão vencida (15 min, RN-11). code AUTH-'),
  WrongCode: errResp('Código errado. code AUTH-, failures = erros seguidos'),
  Locked: errResp('Espera crescente ativa (RN-04). Cabeçalho Retry-After e retry_after_seconds'),
  NotFound: errResp('Não encontrado'),
  Conflict: errResp('Regra de negócio impede (mensagem em português)'),
  ValidationError: errResp('Revise os campos destacados (errors por campo)'),
  SyncFormatError: errResp('Formato de operação não suportado; nada do lote foi gravado. code SYNC-'),
  BackupFileError: errResp('Arquivo de backup inválido ou corrompido. code BKP-'),
  ServerError: errResp('Erro inesperado. Mensagem genérica; detalhe só no log'),
};

const doc = {
  openapi: '3.1.0',
  info: {
    title: 'Rosa Maria Health Club — API local',
    version: '1.2.0-contrato',
    description: [
      'Contrato entre servidor (Express) e telas (React/PWA). Back e front ficam presos a ele.',
      'Fonte: docs/spec/ (aprovação 1) e ADRs em docs/arquitetura/adr/ (aprovação 2, 29/11/2026).',
      'Regras gerais: JSON com nomes em snake_case; datas-hora ISO 8601 UTC; erros sempre no formato AppError (docs/arquitetura/padroes.md).',
      'Autenticação: computador por cookie rm_session (POST /auth/unlock); celular por Authorization Bearer device_token (POST /devices).',
      'x-requirement: RF/CA/RN de origem. x-local-only: true = só aceita conexão da própria máquina (loopback); de outra origem responde 403 AUTH-.',
      'Ajustes da aprovação 3 (29/11/2026): PATCH /devices/{deviceId}, POST /devices com platform, aviso device_stale, POST /backup/password (ADR-0010, ADR-0011).',
      'Rotas sem x-requirement novo (RF-01..RF-10) mantêm o comportamento atual; o esquema Loose indica contrato existente não detalhado nesta rodada.',
    ].join('\n'),
  },
  servers: [
    { url: 'http://localhost:3000/api', description: 'Computador (só loopback)' },
    { url: 'https://rosamaria.local:3443/api', description: 'Celular, nome por mDNS (ADR-0003)' },
    { url: 'https://rosamaria.home.arpa:3443/api', description: 'Celular, nome pelo DNS do roteador (ADR-0003)' },
  ],
  security: [{ cookieSession: [] }, { deviceToken: [] }],
  tags: ['Sistema', 'Acesso', 'Aparelhos', 'Sincronização', 'Conflitos', 'Notificações', 'Backup', 'Atendimentos', 'Visão geral', 'Configurações', 'Alunos', 'Avaliações', 'Exercícios', 'Treinos', 'Programação'].map((name) => ({ name })),
  paths,
  components: {
    securitySchemes: {
      cookieSession: { type: 'apiKey', in: 'cookie', name: 'rm_session', description: 'Sessão do computador; vence com 15 min sem uso (RN-11)' },
      deviceToken: { type: 'http', scheme: 'bearer', description: 'Token do celular registrado (ADR-0004 §4); revogável' },
    },
    responses, schemas,
  },
};

// ---------- conferências ----------
const problems = [];
const ids = new Set();
const methods = ['get', 'post', 'put', 'patch', 'delete'];
for (const [p, item] of Object.entries(paths)) for (const m of methods) {
  const o = item[m]; if (!o) continue;
  if (ids.has(o.operationId)) problems.push(`operationId repetido ${o.operationId}`); ids.add(o.operationId);
  if (!/^(RF|CA|RN|RNF)-/.test(o['x-requirement'] ?? '')) problems.push(`sem x-requirement ${m} ${p}`);
  const pathParams = [...p.matchAll(/\{(\w+)\}/g)].map((x) => x[1]);
  for (const pp of pathParams) if (!(o.parameters ?? []).some((q) => q.in === 'path' && q.name === pp)) problems.push(`param ${pp} faltando ${m} ${p}`);
}
const walk = (v) => { if (Array.isArray(v)) return v.forEach(walk); if (v && typeof v === 'object') { for (const [k, x] of Object.entries(v)) { if (k === '$ref' || (k === 'mapping')) { const refs = k === '$ref' ? [x] : Object.values(x); for (const r of refs) { const [, , sec, name] = r.split('/'); if (!doc.components[sec]?.[name]) problems.push(`ref quebrada ${r}`); } } else walk(x); } } };
walk(doc);
const covered = JSON.stringify(paths);
for (let n = 11; n <= 19; n++) if (!covered.includes(`RF-${n}`)) problems.push(`RF-${n} sem rota`);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

// ---------- YAML ----------
const plainKey = (k) => /^[A-Za-z_$][\w$.-]*$/.test(k) && !['true', 'false', 'null', 'yes', 'no', 'on', 'off', 'y', 'n'].includes(k.toLowerCase());
const key = (k) => (plainKey(k) ? k : JSON.stringify(k));
const scalar = (v) => {
  if (v === null) return 'null';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (/^[A-Za-zÀ-ú][\w À-ú.,()/'-]*$/.test(v) && !/[:#]/.test(v) && !/\s$/.test(v) && !['true', 'false', 'null', 'yes', 'no', 'on', 'off', 'y', 'n'].includes(v.toLowerCase())) return v;
  return JSON.stringify(v);
};
function dump(v, ind = '') {
  const lines = [];
  if (Array.isArray(v)) {
    if (!v.length) return ['[]'];
    for (const x of v) {
      if (x && typeof x === 'object' && (Array.isArray(x) ? x.length : Object.keys(x).length)) {
        const sub = dump(x, ind + '  ');
        lines.push(`${ind}- ${sub[0].trimStart()}`, ...sub.slice(1));
      } else lines.push(`${ind}- ${x && typeof x === 'object' ? (Array.isArray(x) ? '[]' : '{}') : scalar(x)}`);
    }
    return lines;
  }
  for (const [k, x] of Object.entries(v)) {
    if (x === undefined) continue;
    if (typeof x === 'string' && x.includes('\n')) {
      lines.push(`${ind}${key(k)}: |-`, ...x.split('\n').map((l) => `${ind}  ${l}`));
    } else if (x && typeof x === 'object') {
      const empty = Array.isArray(x) ? !x.length : !Object.keys(x).length;
      if (empty) lines.push(`${ind}${key(k)}: ${Array.isArray(x) ? '[]' : '{}'}`);
      else { lines.push(`${ind}${key(k)}:`); lines.push(...dump(x, ind + '  ')); }
    } else lines.push(`${ind}${key(k)}: ${scalar(x)}`);
  }
  return lines;
}
const header = '# Contrato da API — Rosa Maria Health Club. GERADO a partir do desenho da etapa 2 (29/11/2026).\n# Mudou um endpoint? Atualize este arquivo no mesmo PR e cite o RF. Revisão do Arquiteto confere.\n';
fs.writeFileSync(out, header + dump(doc).join('\n') + '\n');
const opsCount = Object.values(paths).reduce((n, it) => n + methods.filter((m) => it[m]).length, 0);
console.log(`ok: ${Object.keys(paths).length} paths, ${opsCount} operações, ${Object.keys(schemas).length} schemas`);
