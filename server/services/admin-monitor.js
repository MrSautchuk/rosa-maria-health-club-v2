// Monitoramento do painel (robô sentinela): junta servidor, disco, backup, erros, celulares, sessões e
// falhas de sincronização num JSON com semáforo por item e semáforo geral. As regras ficam em funções
// puras (classify*, buildMonitor), testadas sem banco. Aviso de disco e de backup só aqui (decisão do Allan),
// não na central de notificações da Rosa.
import { health as adminHealth } from './admin-health.js';
import { diskAlertBytes } from './admin-settings.js';
import { listSessions } from './admin-sessions.js';
import { listDevices } from './devices.js';
import { worstStatus } from '../../shared/domain/monitor-status.js';

export const DISK_CRITICAL_BYTES = 256 * 1024 ** 2;
export const DISK_LOW_PERCENT = 10;
export const BACKUP_LATE_HOURS = 36;
export const SYNC_FAILURES_RED = 5;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const plural = (n, singular, pluralForm) => (n === 1 ? singular : pluralForm);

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

/** Erros das últimas 24 h: vermelho se algum foi do servidor (500); amarelo se houve outros erros. */
export function classifyErrors({ total, serverErrors }) {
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

const OVERALL_TITLE = { verde: 'Tudo certo.', amarelo: 'Algo pede atenção.', vermelho: 'Algo urgente.' };

/**
 * Monta a resposta do monitoramento a partir dos fatos já lidos (função pura).
 * @param {object} facts leituras: uptimeSeconds, version, disk, diskLimitBytes, backup, errors, devices, sessions, syncFailures
 * @param {Date} now agora (usado nas idades: backup e tempo)
 */
export function buildMonitor(facts, now) {
  const items = [
    { id: 'servidor', title: 'Servidor', ...classifyServer({ uptimeSeconds: facts.uptimeSeconds, version: facts.version }) },
    { id: 'disco', title: 'Disco', ...classifyDisk(facts.disk, facts.diskLimitBytes) },
    { id: 'backup', title: 'Backup', ...classifyBackup(facts.backup, now) },
    { id: 'erros', title: 'Erros (24 h)', ...classifyErrors(facts.errors) },
    { id: 'celulares', title: 'Celulares', ...classifyDevices(facts.devices) },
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

/**
 * GET /admin/monitor (superuser). Lê o banco e o disco uma vez e devolve o semáforo.
 * `statfs` e `backup` (cliente e chave do R2) e `uptimeSeconds` são injetáveis nos testes.
 */
export function getAdminMonitor(db, { backup = {}, statfs, now = new Date(), uptimeSeconds = process.uptime() } = {}) {
  const current = adminHealth(db, { statfs, backup });
  const since = new Date(now.getTime() - DAY_MS).toISOString();
  const errorRow = db.prepare(`SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN status >= 500 THEN 1 ELSE 0 END), 0) AS server
    FROM error_log WHERE at >= ?`).get(since);
  const syncRow = db.prepare(`SELECT COUNT(*) AS failures FROM sync_ops WHERE result = 'rejected' AND received_at >= ?`).get(since);
  const devices = listDevices(db, now);
  return buildMonitor({
    uptimeSeconds,
    version: current.version,
    disk: {
      freeBytes: current.disk_free_bytes,
      totalBytes: current.disk_total_bytes,
      freePercent: current.disk_free_percent,
    },
    diskLimitBytes: diskAlertBytes(db),
    backup: current.backup,
    errors: { total: errorRow.total, serverErrors: errorRow.server },
    devices: { total: devices.length, stale: devices.filter((device) => device.stale).length },
    sessions: { active: listSessions(db, null, now).length },
    sync: { failures: syncRow.failures },
  }, now);
}
