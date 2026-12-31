// Monitoramento do painel (robô sentinela): junta servidor, disco, backup, erros, celulares, sessões e
// falhas de sincronização num JSON com semáforo por item e semáforo geral. As regras ficam em funções
// puras (classify*, buildMonitor, countErrorCodes, connectionLines...), testadas sem banco. Aviso de disco e
// de backup só aqui (decisão do Allan), não na central de notificações da Rosa.
import { fileURLToPath } from 'node:url';
import { health as adminHealth } from './admin-health.js';
import { diskAlertBytes } from './admin-settings.js';
import { listSessions } from './admin-sessions.js';
import { listDevices } from './devices.js';
import { writeAudit } from './admin-logs.js';
import { AppError } from './errors.js';
import { nowIso, tx } from '../db.js';
import { isSevereCode, worstStatus } from '../../shared/domain/monitor-status.js';

export const DISK_CRITICAL_BYTES = 256 * 1024 ** 2;
export const DISK_LOW_PERCENT = 10;
export const BACKUP_LATE_HOURS = 36;
export const SYNC_FAILURES_RED = 5;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const APP_ROOT = fileURLToPath(new URL('../../', import.meta.url));
// Pasta de release criada pelo atualizar.sh: releases/AAAAMMDD-HHMMSS (relógio do servidor, o mesmo do `date`).
const RELEASE_DIR = /[\\/]releases[\\/](\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})[\\/]*$/;

const plural = (n, singular, pluralForm) => (n === 1 ? singular : pluralForm);
const isoOrNull = (date) => (date ? date.toISOString() : null);

/** Tempo em português simples: "3 dias", "2 horas", "15 minutos", "menos de 1 minuto". */
export function formatDuration(ms) {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  if (minutes < 1) return 'menos de 1 minuto';
  if (minutes < 60) return `${minutes} ${plural(minutes, 'minuto', 'minutos')}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} ${plural(hours, 'hora', 'horas')}`;
  const days = Math.floor(hours / 24);
  return `${days} ${plural(days, 'dia', 'dias')}`;
}

const gigabytes = (bytes) => (bytes / 1024 ** 3).toFixed(1).replace('.', ',');

/**
 * Quando a versão instalada foi publicada. Em release, o nome da pasta traz a data e a hora da publicação.
 * Fora de release (desenvolvimento), vale a hora em que o processo iniciou (from: 'inicio').
 * @param {string} appRoot pasta da aplicação (a release, quando estiver em releases/)
 * @param {Date} startedAt hora de início do processo, usada fora de release
 * @returns {{ at: Date, from: 'release' | 'inicio' }}
 */
export function installedAt(appRoot = APP_ROOT, startedAt = new Date()) {
  const match = RELEASE_DIR.exec(appRoot);
  if (!match) return { at: startedAt, from: 'inicio' };
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number);
  return { at: new Date(year, month - 1, day, hour, minute, second), from: 'release' };
}

/** Servidor: quem responde a esta leitura está no ar. Mostra o tempo ligado e a versão. */
export function classifyServer({ uptimeSeconds, version }) {
  return {
    status: 'verde',
    summary: `No ar há ${formatDuration(uptimeSeconds * 1000)}. Versão ${version}.`,
    action: null,
  };
}

/** Disco: vermelho abaixo de 256 MB; amarelo abaixo do limite (1 GB ou o ajustado) ou abaixo de 10% livre. */
export function classifyDisk({ freeBytes, totalBytes, freePercent }, limitBytes) {
  const summary = `${gigabytes(freeBytes)} GB livres de ${gigabytes(totalBytes)} GB (${freePercent}% livre).`;
  if (freeBytes < DISK_CRITICAL_BYTES) {
    return { status: 'vermelho', summary, action: 'Urgente: quase sem espaço no computador. Avise o Allan agora.' };
  }
  if (freeBytes < limitBytes || freePercent < DISK_LOW_PERCENT) {
    return { status: 'amarelo', summary, action: 'Libere espaço no computador ou avise o Allan.' };
  }
  return { status: 'verde', summary, action: null };
}

/**
 * Backup (situação de getBackupStatus): vermelho se a última tentativa falhou; amarelo se não está
 * configurado, nunca rodou ou o último sucesso tem mais de 36 horas.
 */
export function classifyBackup(backup, now) {
  if (!backup.destination_configured) {
    return { status: 'amarelo', summary: 'Backup ainda não configurado.', action: 'Avise o Allan para configurar a hospedagem do backup.' };
  }
  if (backup.last_run_at === null) {
    return { status: 'amarelo', summary: 'O backup ainda não rodou.', action: 'Confira se o computador fica ligado no horário do backup.' };
  }
  if (backup.last_ok === false) {
    const code = backup.alert?.error_code ? ` Cód. de erro ${backup.alert.error_code}.` : '';
    return { status: 'vermelho', summary: 'A última tentativa de backup não deu certo.', action: `Avise o Allan agora.${code}` };
  }
  if (!backup.last_ok_at) {
    return { status: 'amarelo', summary: 'Ainda não há backup com sucesso.', action: 'Avise o Allan se continuar assim.' };
  }
  const age = now.getTime() - Date.parse(backup.last_ok_at);
  const summary = `Último backup deu certo há ${formatDuration(age)}.`;
  if (age > BACKUP_LATE_HOURS * HOUR_MS) {
    return { status: 'amarelo', summary, action: 'Faz mais de 36 horas. Confira se o computador ficou ligado no horário do backup.' };
  }
  return { status: 'verde', summary, action: null };
}

/**
 * Erros das últimas 24 h: vermelho se algum foi do servidor (grave); amarelo se houve outros erros.
 * `ignored` são ocorrências de códigos que o Allan mandou ignorar: não contam, mas aparecem na lista.
 */
export function classifyErrors({ total, serverErrors, ignored = 0 }) {
  if (serverErrors > 0) {
    return {
      status: 'vermelho',
      summary: `${total} ${plural(total, 'erro', 'erros')} nas últimas 24 horas, ${serverErrors} do servidor.`,
      action: 'Veja a lista em Erros e avise o Allan.',
    };
  }
  if (total > 0) {
    return {
      status: 'amarelo',
      summary: `${total} ${plural(total, 'erro', 'erros')} nas últimas 24 horas.`,
      action: 'Veja a lista em Erros. Se for sempre o mesmo, avise o Allan.',
    };
  }
  if (ignored > 0) {
    return {
      status: 'verde',
      summary: `Nenhum erro que conte nas últimas 24 horas. ${ignored} ${plural(ignored, 'erro ignorado', 'erros ignorados')} (continuam no log de Erros).`,
      action: null,
    };
  }
  return { status: 'verde', summary: 'Nenhum erro nas últimas 24 horas.', action: null };
}

/** Celulares: amarelo se algum está sem sincronizar há 3 dias ou mais (a mesma regra da tela de celulares). */
export function classifyDevices({ total, stale }) {
  const registered = `${total} ${plural(total, 'celular registrado', 'celulares registrados')}`;
  if (stale > 0) {
    return {
      status: 'amarelo',
      summary: `${stale} de ${registered}, sem sincronizar há 3 dias ou mais.`,
      action: 'Veja em Configurações, aba Celulares. Confira se o celular tem internet.',
    };
  }
  return { status: 'verde', summary: `${registered}.`, action: null };
}

/** Sessões ativas: informativo (sempre verde). Serve para ver quem está com o sistema aberto. */
export function classifySessions({ active }) {
  return { status: 'verde', summary: `${active} ${plural(active, 'sessão ativa', 'sessões ativas')} agora.`, action: null };
}

/** Falhas de sincronização nas últimas 24 h (operações recusadas): vermelho a partir de 5. */
export function classifySync({ failures }) {
  if (failures >= SYNC_FAILURES_RED) {
    return {
      status: 'vermelho',
      summary: `${failures} operações recusadas nas últimas 24 horas.`,
      action: 'Avise o Allan agora.',
    };
  }
  if (failures > 0) {
    return {
      status: 'amarelo',
      summary: `${failures} ${plural(failures, 'operação recusada', 'operações recusadas')} nas últimas 24 horas.`,
      action: 'Se continuar, avise o Allan.',
    };
  }
  return { status: 'verde', summary: 'Nenhuma falha nas últimas 24 horas.', action: null };
}

// Papéis do card Celulares (T-32). Alunos não têm sessão no sistema (o link de anamnese é de uso único,
// sem login), então a contagem fica sempre em 0.
export const CONNECTION_ROLES = Object.freeze([
  { key: 'personal', label: 'Personal' },
  { key: 'alunos', label: 'Alunos' },
  { key: 'nutritionist', label: 'Nutricionista' },
]);

/** Sessões não vencidas e não revogadas (listSessions) por papel. Superuser fica de fora das três linhas. */
export function countConnectionsByRole(sessions) {
  const counts = { personal: 0, alunos: 0, nutritionist: 0 };
  for (const session of sessions) {
    const role = session.user?.role_code;
    if (role === 'personal' || role === 'nutritionist') counts[role] += 1;
  }
  return counts;
}

/** Linhas do card Celulares: "Personal: 1 conexão ativa", "Alunos: 0 conexões ativas", ... */
export function connectionLines(counts) {
  return CONNECTION_ROLES.map(({ key, label }) => {
    const n = counts[key] ?? 0;
    return `${label}: ${n} ${plural(n, 'conexão ativa', 'conexões ativas')}`;
  });
}

/**
 * Erros das últimas 24 h por código, unidos aos códigos ignorados (um ignorado sem ocorrência recente também
 * aparece, para dar para voltar a avisar). Função pura.
 * @param {{code: string, total: number, max_status: number | null}[]} rows ocorrências por código
 * @param {Map<string, {ignored_at: string}>} ignored códigos ignorados
 */
export function errorCodeList(rows, ignored) {
  const byCode = new Map(rows.map((row) => [row.code, { code: row.code, total: row.total, max_status: row.max_status }]));
  for (const code of ignored.keys()) {
    if (!byCode.has(code)) byCode.set(code, { code, total: 0, max_status: null });
  }
  return [...byCode.values()]
    .map((row) => {
      // Grave nunca fica ignorado: um código ignorado que depois deu 500 volta a vermelho e sem botão.
      const severe = isSevereCode(row.code, row.max_status);
      const entry = ignored.get(row.code);
      const isIgnored = Boolean(entry) && !severe;
      return {
        code: row.code,
        total: row.total,
        severe,
        can_ignore: !severe,
        ignored: isIgnored,
        ignored_at: isIgnored ? entry.ignored_at : null,
      };
    })
    .sort((a, b) => b.total - a.total || a.code.localeCompare(b.code));
}

/** Contagem para o semáforo: ignorados não contam; erros graves contam como do servidor (vermelho). Função pura. */
export function countErrorCodes(codes) {
  let total = 0;
  let serverErrors = 0;
  let ignored = 0;
  for (const code of codes) {
    if (code.ignored) {
      ignored += code.total;
      continue;
    }
    total += code.total;
    if (code.severe) serverErrors += code.total;
  }
  return { total, serverErrors, ignored };
}

/** Celulares: o texto de há quanto tempo não enviam dados. Nunca enviou: null (a tela escreve "nunca enviou"). */
export function silenceText(lastSyncAt, now) {
  if (!lastSyncAt) return null;
  return `há ${formatDuration(now.getTime() - Date.parse(lastSyncAt))}`;
}

/**
 * Ordem da lista de aparelhos: quem está há mais tempo sem enviar primeiro; quem nunca enviou vem antes de
 * todos. Devolve cópia (listDevices não muda). Função pura.
 */
export function sortBySilence(devices) {
  return [...devices].sort((a, b) => {
    if (!a.last_sync_at || !b.last_sync_at) {
      if (a.last_sync_at === b.last_sync_at) return a.name.localeCompare(b.name);
      return a.last_sync_at ? 1 : -1;
    }
    return Date.parse(a.last_sync_at) - Date.parse(b.last_sync_at) || a.name.localeCompare(b.name);
  });
}

const OVERALL_TITLE = { verde: 'Tudo certo.', amarelo: 'Algo pede atenção.', vermelho: 'Algo urgente.' };

/**
 * Monta a resposta do monitoramento a partir dos fatos já lidos (função pura).
 * Os campos novos (updated_at, last_ok_at, next_run_at, codes, lines) são opcionais nos fatos e vêm nulos/vazios.
 * @param {object} facts leituras: uptimeSeconds, version, installed, disk, diskLimitBytes, backup, errors, devices,
 *   connections, sessions, sync
 * @param {Date} now agora (usado nas idades: backup e tempo)
 */
export function buildMonitor(facts, now) {
  const items = [
    {
      id: 'servidor',
      title: 'Servidor',
      ...classifyServer({ uptimeSeconds: facts.uptimeSeconds, version: facts.version }),
      updated_at: isoOrNull(facts.installed?.at),
      updated_from: facts.installed?.from ?? null,
    },
    { id: 'disco', title: 'Disco', ...classifyDisk(facts.disk, facts.diskLimitBytes) },
    {
      id: 'backup',
      title: 'Backup',
      ...classifyBackup(facts.backup, now),
      last_ok_at: facts.backup.last_ok_at ?? null,
      next_run_at: facts.backup.destination_configured ? (facts.backup.next_run_at ?? null) : null,
    },
    {
      id: 'erros',
      title: 'Erros (24 h)',
      ...classifyErrors(facts.errors),
      codes: facts.errors.codes ?? [],
      ignored_total: facts.errors.ignored ?? 0,
    },
    {
      id: 'celulares',
      title: 'Celulares',
      ...classifyDevices(facts.devices),
      lines: facts.connections ? connectionLines(facts.connections) : [],
    },
    { id: 'sessoes', title: 'Sessões ativas', ...classifySessions(facts.sessions) },
    { id: 'sincronizacao', title: 'Sincronização (24 h)', ...classifySync(facts.sync) },
  ];
  const status = worstStatus(items.map((item) => item.status));
  const attention = items.filter((item) => item.status !== 'verde').map((item) => item.title);
  return {
    checked_at: now.toISOString(),
    overall: {
      status,
      title: OVERALL_TITLE[status],
      summary: attention.length ? `Ver: ${attention.join(', ')}.` : 'Todos os itens estão bem.',
    },
    items,
  };
}

// Códigos ignorados pelo superuser (tabela monitor_ignored_codes): código -> quando e quem.
function ignoredCodes(db) {
  return new Map(db.prepare('SELECT code, ignored_at, ignored_by FROM monitor_ignored_codes').all()
    .map((row) => [row.code, row]));
}

// Formato do código que o painel aceita ignorar: código RN-06 ou ERRO-xxx (AUTH-306, ERRO-422), ou código de
// negócio em maiúsculas com _ (CAPACITY, BLOCK_IN_USE). Texto livre e AUTH-30 são recusados.
const CODE_FORMAT = /^([A-Z]{2,6}-\d{3}|[A-Z][A-Z0-9_]{2,31})$/;

/**
 * POST /admin/monitor/ignored-errors ({code}). Erro grave não pode ser ignorado (400). Ignorar de novo não muda nada.
 * O erro continua no log de Erros; só deixa de contar no semáforo e de disparar aviso.
 */
export function ignoreErrorCode(db, actor, body = {}, now = new Date()) {
  const code = typeof body?.code === 'string' ? body.code.trim() : '';
  if (!CODE_FORMAT.test(code)) throw new AppError(400, 'Informe um código de erro válido, como AUTH-306.');
  // Mesma janela de 24 h da lista do card: o que o botão mostra é o que o clique confere.
  const since = new Date(now.getTime() - DAY_MS).toISOString();
  const { max_status: maxStatus } = db.prepare('SELECT MAX(status) AS max_status FROM error_log WHERE code = ? AND at >= ?')
    .get(code, since);
  if (isSevereCode(code, maxStatus)) {
    throw new AppError(400, 'Este erro é grave e não pode ser ignorado. Ele continua em destaque para o Allan verificar.',
      { code: 'SEVERE_ERROR' });
  }
  return tx(db, () => {
    const { changes } = db.prepare('INSERT OR IGNORE INTO monitor_ignored_codes (code, ignored_at, ignored_by) VALUES (?, ?, ?)')
      .run(code, nowIso(), actor.username ?? '');
    if (changes > 0) writeAudit(db, { actor, action: 'erro_ignorado', target_type: 'erro', target_id: code });
    return { code, ignored: true };
  });
}

/** DELETE /admin/monitor/ignored-errors/:code. Voltar a avisar de um código que não está ignorado não muda nada. */
export function restoreErrorCode(db, actor, code) {
  const value = String(code);
  return tx(db, () => {
    const { changes } = db.prepare('DELETE FROM monitor_ignored_codes WHERE code = ?').run(value);
    if (changes > 0) writeAudit(db, { actor, action: 'erro_volta_a_avisar', target_type: 'erro', target_id: value });
    return { code: value, ignored: false };
  });
}

/**
 * GET /admin/monitor/devices (superuser): celulares ativos, do que está há mais tempo sem enviar para o que está há
 * menos. `professional` é quem usou o celular por último (nome e papel); nulo = sem vínculo.
 */
export function monitorDevices(db, now = new Date()) {
  return {
    items: sortBySilence(listDevices(db, now)).map((device) => ({
      id: device.id,
      name: device.name,
      last_sync_at: device.last_sync_at,
      silence_text: silenceText(device.last_sync_at, now),
      professional: device.professional ?? null,
    })),
  };
}

/**
 * GET /admin/monitor (superuser). Lê o banco e o disco uma vez e devolve o semáforo.
 * `statfs`, `backup` (cliente e chave do R2), `uptimeSeconds` e `appRoot` são injetáveis nos testes.
 */
export function getAdminMonitor(db, {
  backup = {}, statfs, now = new Date(), uptimeSeconds = process.uptime(), appRoot = APP_ROOT,
} = {}) {
  const current = adminHealth(db, { statfs, backup });
  const since = new Date(now.getTime() - DAY_MS).toISOString();
  const rows = db.prepare(`SELECT code, COUNT(*) AS total, MAX(status) AS max_status
    FROM error_log WHERE at >= ? GROUP BY code`).all(since);
  const codes = errorCodeList(rows, ignoredCodes(db));
  const syncRow = db.prepare(`SELECT COUNT(*) AS failures FROM sync_ops WHERE result = 'rejected' AND received_at >= ?`).get(since);
  const devices = listDevices(db, now);
  const sessions = listSessions(db, null, now);
  return buildMonitor({
    uptimeSeconds,
    version: current.version,
    installed: installedAt(appRoot, new Date(now.getTime() - uptimeSeconds * 1000)),
    disk: {
      freeBytes: current.disk_free_bytes,
      totalBytes: current.disk_total_bytes,
      freePercent: current.disk_free_percent,
    },
    diskLimitBytes: diskAlertBytes(db),
    backup: current.backup,
    errors: { ...countErrorCodes(codes), codes },
    devices: { total: devices.length, stale: devices.filter((device) => device.stale).length },
    connections: countConnectionsByRole(sessions),
    sessions: { active: sessions.length },
    sync: { failures: syncRow.failures },
  }, now);
}
