// API HTTP. Cada rota é fina: valida a entrada mínima e delega aos serviços.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { AppError } from './services/errors.js';
import * as admin from './services/admin.js';
import { loginAndAudit } from './services/login-audit.js';
import { logRequestError } from './middleware/error-log.js';
import { getSetting, setSetting } from './db.js';
import * as students from './services/students.js';
import * as adminStudents from './services/admin-students.js';
import * as exercises from './services/exercises.js';
import * as blocks from './services/blocks.js';
import * as schedules from './services/schedules.js';
import * as appts from './services/appointments.js';
import { getRescheduleSuggestions } from './services/reschedule-suggestions.js';
import { markExercise, undoExerciseMark } from './services/exercise-marks.js';
import * as assessments from './services/assessments.js';
import * as health from './services/health.js';
import { dashboard } from './services/dashboard.js';
import { listNotifications, markNotificationRead, dismissNotification, undoNotification } from './services/notifications.js';
import * as devices from './services/devices.js';
import { systemStatus } from './services/system.js';
import { listConflicts, resolveConflict } from './services/conflicts.js';
import { buildSnapshot } from './services/sync-snapshot.js';
import { pushOps } from './services/sync-push.js';
import { requireDevice } from './middleware/require-device.js';
import { sameOriginGuard } from './middleware/same-origin.js';
import { apiNoStore } from './middleware/api-no-store.js';
import * as auth from './services/auth.js';
import { clearSessionCookie, readSessionCookie, requireAuth, writeSessionCookie } from './middleware/require-auth.js';
import { securityHeaders } from './middleware/security-headers.js';
import { requireAnyRole, requireRole } from './middleware/require-role.js';
import { requirePasswordChange } from './middleware/require-password-change.js';
import { UPLOAD_ROLES } from '../shared/domain/permissions.js';
import { getBackupStatus, runBackupNow } from './services/backup/index.js';
import { readAdminSettings, saveAdminSettings } from './services/admin-settings.js';
import { listSessions, revokeSession } from './services/admin-sessions.js';
import { getAdminMonitor, ignoreErrorCode, monitorDevices, restoreErrorCode } from './services/admin-monitor.js';
import { readNutritionistSettings, saveNutritionistSection } from './services/nutritionist-settings.js';
import { searchStudents } from './services/nutritionist-students.js';
import { listBirthdays } from './services/birthdays.js';
import { readStudentHealth } from './services/nutritionist-health.js';
import { seedDemo, clearAll } from './seed.js';
import { validateCapacity } from '../shared/domain/validation.js';
import { assertValid } from './services/errors.js';

const id = (req, name = 'id') => {
  const n = Number(req.params[name]);
  if (!Number.isInteger(n) || n <= 0) throw new AppError(400, 'Identificador inválido.');
  return n;
};

const clientIp = (req) => req.ip || req.socket?.remoteAddress || '';

// Quem fez a ação, para a trilha do painel (o usuário da sessão e o IP).
const actorOf = (req) => ({ id: req.user?.id, username: req.user?.username, role_code: req.user?.role_code, ip: clientIp(req) });

export function createApp(db, { uploadsDir, distDir, apkFile, backup = {} } = {}) {
  const app = express();
  app.disable('x-powered-by');
  const trustProxy = process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true';
  if (trustProxy) app.set('trust proxy', 1);
  // Número do pedido (8 caracteres): vai no cabeçalho X-Request-Id e no registro de erros.
  app.use((req, res, next) => {
    req.requestId = randomUUID().slice(0, 8);
    res.set('X-Request-Id', req.requestId);
    next();
  });
  // Cabeçalhos de segurança em toda resposta (CSP, nosniff, HSTS só em HTTPS etc.)
  app.use(securityHeaders());
  // P-03: nenhuma resposta da API fica em cache (definido antes das rotas, que podem sobrescrever).
  app.use('/api', apiNoStore);
  // M4: escrita de outro site (Origin diferente do Host, ou Sec-Fetch-Site cross-site) não passa na API.
  app.use('/api', sameOriginGuard({ trustProxy }));
  app.use('/api', express.json({ limit: '200kb' }));

  const api = express.Router();
  const r = (fn) => (req, res, next) => {
    try { res.json(fn(req, res)); } catch (err) { next(err); }
  };

  api.get('/health', r(() => ({ ok: true, time: new Date().toISOString() })));

  // Autenticação pública (sem cadastro público; contas gerenciadas pelo admin)
  api.get('/auth/me', r((req) => {
    const session = auth.authenticateSession(db, readSessionCookie(req));
    return session ? { authenticated: true, user: session.user } : { authenticated: false, user: null };
  }));
  api.post('/auth/login', r((req, res) => {
    const { token, user } = loginAndAudit(db, {
      username: req.body?.username,
      password: req.body?.password,
      ip: clientIp(req),
    });
    // Entrou pelo celular (o navegador manda o device_token guardado): o celular passa a ser deste profissional.
    devices.vincularAparelhoPeloToken(db, req.body?.device_token, user.id);
    writeSessionCookie(req, res, token);
    return { user };
  }));
  api.post('/auth/logout', r((req, res) => {
    auth.logout(db, readSessionCookie(req));
    clearSessionCookie(req, res);
    return { ok: true };
  }));

  // Anamnese pública do aluno (acesso exclusivo por token temporário de uso único)
  api.get('/public/anamnesis/:token', r((req) => health.getPublicAnamnesis(db, req.params.token, req.ip || req.socket?.remoteAddress || '')));
  api.post('/public/anamnesis/:token', r((req) => health.submitPublicAnamnesis(db, req.params.token, req.body ?? {}, req.ip || req.socket?.remoteAddress || '')));

  // Sincronização do celular (ADR-0002 §3, §4): device token no lugar da sessão de usuário (ADR-0011).
  api.get('/sync/snapshot', requireDevice(db), r((req) => buildSnapshot(db, req.device)));
  api.post('/sync/push', requireDevice(db), r((req) => pushOps(db, req.device, req.body ?? {})));

  api.use(requireAuth(db));
  // Primeiro acesso: com senha provisória, só a troca de senha passa (AUTH-307). Antes do papel.
  api.use(requirePasswordChange());
  // Papel por rota (tabela em shared/domain/permissions.js). Fechado por padrão: vale para tudo abaixo.
  api.use(requireRole());
  api.post('/auth/change-password', r((req) => {
    const out = auth.changePassword(db, req.user.id, req.sessionId, req.body ?? {});
    admin.writeAudit(db, { actor: actorOf(req), action: 'troca_senha' });
    return out;
  }));

  // Configurações
  api.get('/settings', r(() => ({
    capacity: Number(getSetting(db, 'capacity')),
    default_duration: Number(getSetting(db, 'default_duration')),
    demo_data: getSetting(db, 'demo_data') === '1',
    anamnesis_validity_months: Number(getSetting(db, 'anamnesis_validity_months') ?? 6),
    assessment_interval_days: Number(getSetting(db, 'assessment_interval_days') ?? 60),
  })));
  api.put('/settings', r((req) => {
    if (req.body.capacity !== undefined) {
      assertValid(validateCapacity(req.body.capacity));
      setSetting(db, 'capacity', Number(req.body.capacity));
    }
    if (req.body.default_duration !== undefined) {
      const d = Number(req.body.default_duration);
      if (!Number.isInteger(d) || d < 10 || d > 240) throw new AppError(422, 'Duração entre 10 e 240 minutos.', { errors: { default_duration: 'Duração entre 10 e 240 minutos.' } });
      setSetting(db, 'default_duration', d);
    }
    if (req.body.anamnesis_validity_months !== undefined) {
      const m = Number(req.body.anamnesis_validity_months);
      if (!Number.isInteger(m) || m < 0 || m > 36) {
        throw new AppError(422, 'Validade da anamnese: 0 (sem renovação) a 36 meses.', {
          errors: { anamnesis_validity_months: 'Validade entre 0 e 36 meses.' },
        });
      }
      setSetting(db, 'anamnesis_validity_months', String(m));
    }
    if (req.body.assessment_interval_days !== undefined) {
      const days = Number(req.body.assessment_interval_days);
      if (!Number.isInteger(days) || days < 0 || days > 365) {
        throw new AppError(422, 'Periodicidade da avaliação: 0 (sem lembrete) a 365 dias.', {
          errors: { assessment_interval_days: 'Periodicidade entre 0 e 365 dias.' },
        });
      }
      setSetting(db, 'assessment_interval_days', String(days));
    }
    return {
      capacity: Number(getSetting(db, 'capacity')),
      default_duration: Number(getSetting(db, 'default_duration')),
      anamnesis_validity_months: Number(getSetting(db, 'anamnesis_validity_months') ?? 6),
      assessment_interval_days: Number(getSetting(db, 'assessment_interval_days') ?? 60),
    };
  }));
  // Decisão do Allan (23/12/2026): apagar e restaurar demonstração não existem em produção (404, sem executar nada).
  const foraDeProducao = (handler) => (req, res, next) => (
    process.env.NODE_ENV === 'production' ? res.status(404).json({ error: 'Rota não encontrada.' }) : handler(req, res, next)
  );
  api.post('/demo/reset', foraDeProducao(r(() => { seedDemo(db, uploadsDir); return { ok: true }; })));
  // Começar do zero: apaga tudo e mantém só as medidas padrão (uso real).
  api.post('/demo/clear', foraDeProducao(r(() => { clearAll(db, uploadsDir); return { ok: true }; })));

  // Modelo configurável da anamnese
  api.get('/anamnesis-schema', r(() => health.getAnamnesisSchema(db)));
  api.put('/anamnesis-schema', r((req) => health.saveAnamnesisSchema(db, req.body ?? {})));
  api.post('/anamnesis-schema/reset', r(() => health.resetAnamnesisSchema(db)));

  api.get('/dashboard', r(() => dashboard(db)));

  // Backup em outra hospedagem (RF-14, ADR-0014): situação e rodar agora (só o superuser).
  api.get('/backup', r(() => getBackupStatus(db, backup)));
  api.post('/backup/run', async (req, res, next) => {
    try { res.json(await runBackupNow(db, backup, { trigger: 'manual' })); } catch (err) { next(err); }
  });

  // Configurações do painel do superuser (Administração > Configurações): horário do backup, alerta de disco,
  // retenção. Celulares reaproveitam os serviços da Rosa; sessões: de todas as contas, menos a que está em uso.
  api.get('/admin/settings', r(() => readAdminSettings(db)));
  api.put('/admin/settings', r((req) => saveAdminSettings(db, actorOf(req), req.body ?? {})));
  api.get('/admin/devices', r(() => ({ items: devices.listDevices(db) })));
  api.delete('/admin/devices/:deviceId', (req, res, next) => {
    try {
      devices.revokeDevice(db, req.params.deviceId);
      admin.writeAudit(db, { actor: actorOf(req), action: 'celular_revogado', target_type: 'celular', target_id: req.params.deviceId });
      res.status(204).end();
    } catch (err) { next(err); }
  });
  api.get('/admin/sessions', r((req) => ({ items: listSessions(db, req.sessionId) })));
  api.delete('/admin/sessions/:id', (req, res, next) => {
    try { revokeSession(db, actorOf(req), req.sessionId, id(req)); res.status(204).end(); } catch (err) { next(err); }
  });

  // Configurações da nutricionista (/nutritionist/settings): cada conta vê só a sua. Senha: POST /auth/change-password.
  api.get('/nutritionist/settings', r((req) => readNutritionistSettings(db, req.user.id)));
  api.put('/nutritionist/settings/:section', r((req) => saveNutritionistSection(db, actorOf(req), req.params.section, req.body ?? {})));

  // Portal da nutricionista (F1): busca de aluno e ficha de saúde somente leitura (só a nutricionista).
  api.get('/nutritionist/students', r((req) => searchStudents(db, req.query.q)));
  api.get('/nutritionist/students/:id/health', r((req) => readStudentHealth(db, actorOf(req), id(req))));

  // Central de avisos (RF-17, RF-18)
  api.get('/notifications', r((req) => listNotifications(db, req.query.status ?? 'open')));
  api.post('/notifications/:id/read', r((req) => markNotificationRead(db, id(req))));
  api.post('/notifications/:id/dismiss', r((req) => dismissNotification(db, id(req))));
  api.post('/notifications/:id/undo', r((req) => undoNotification(db, id(req))));

  // Conflitos de alterações (RF-12, RN-01): conferir as duas versões e manter ou trocar.
  api.get('/conflicts', r((req) => listConflicts(db, req.query.status ?? 'open')));
  api.post('/conflicts/:id/resolve', r((req) => resolveConflict(db, id(req), req.body?.choice)));

  // Celulares (ADR-0011, RF-13): registro pelo celular (201), lista, renomear e revogar (204).
  api.get('/system/status', r(() => systemStatus(db)));
  api.get('/devices', r(() => devices.listDevices(db)));
  api.post('/devices', (req, res, next) => {
    try { res.status(201).json(devices.registerDevice(db, req.body ?? {}, req.user?.id)); } catch (err) { next(err); }
  });
  api.patch('/devices/:deviceId', r((req) => devices.renameDevice(db, req.params.deviceId, req.body ?? {})));
  api.delete('/devices/:deviceId', (req, res, next) => {
    try { devices.revokeDevice(db, req.params.deviceId); res.status(204).end(); } catch (err) { next(err); }
  });

  // Alunos
  // Aniversariantes antes de /students/:id, senão 'birthdays' seria lido como id.
  api.get('/students/birthdays', r(() => listBirthdays(db)));
  api.get('/students', r(() => students.listStudents(db)));
  api.post('/students', r((req) => students.createStudent(db, req.body)));
  api.get('/students/:id', r((req) => students.studentOverview(db, id(req))));
  api.put('/students/:id', r((req) => students.updateStudent(db, id(req), req.body)));
  api.put('/students/:id/anamnesis', r((req) => health.saveAnamnesis(db, id(req), req.body ?? {})));
  api.post('/students/:id/anamnesis-invite', r((req) => health.createAnamnesisInvite(db, id(req))));
  api.post('/students/:id/restrictions', r((req) => health.createRestriction(db, id(req), req.body ?? {})));
  api.put('/restrictions/:id', r((req) => health.updateRestriction(db, id(req), req.body ?? {})));
  api.delete('/restrictions/:id', r((req) => health.deleteRestriction(db, id(req))));
  api.get('/students/:id/assessments', r((req) => assessments.listAssessments(db, id(req))));
  api.post('/students/:id/assessments', r((req) => assessments.createAssessment(db, id(req), req.body)));
  api.put('/students/:id/assessment-reminder', r((req) => students.saveAssessmentReminder(db, id(req), req.body ?? {})));
  api.get('/students/:id/progression', r((req) => appts.studentLoadProgression(db, id(req))));
  api.put('/assessments/:id', r((req) => assessments.updateAssessment(db, id(req), req.body)));

  // Medidas
  api.get('/measurement-types', r((req) => assessments.listMeasurementTypes(db, { includeInactive: req.query.all === '1' })));
  api.post('/measurement-types', r((req) => assessments.createMeasurementType(db, req.body)));
  api.put('/measurement-types/:id', r((req) => assessments.updateMeasurementType(db, id(req), req.body)));

  // Exercícios
  api.get('/exercises', r(() => ({ items: exercises.listExercises(db), categories: exercises.listCategories(db) })));
  api.post('/exercises', r((req) => exercises.createExercise(db, req.body)));
  api.put('/exercises/:id', r((req) => exercises.updateExercise(db, id(req), req.body)));
  api.put('/exercises/:id/photo',
    express.raw({ type: Object.keys(exercises.PHOTO_TYPES), limit: exercises.MAX_PHOTO_BYTES }),
    r((req) => exercises.setExercisePhoto(db, uploadsDir, id(req), req.body, req.headers['content-type'])));
  api.delete('/exercises/:id/photo', r((req) => exercises.removeExercisePhoto(db, uploadsDir, id(req))));

  // Blocos
  api.get('/blocks', r(() => blocks.listBlocks(db)));
  api.post('/blocks', r((req) => blocks.createBlock(db, req.body)));
  api.get('/blocks/:id', r((req) => blocks.getBlock(db, id(req))));
  api.put('/blocks/:id', r((req) => blocks.updateBlock(db, id(req), req.body, { applyToAll: !!req.body.apply_to_all })));
  api.post('/blocks/:id/copy', r((req) => blocks.saveBlockAsCopy(db, id(req), req.body, req.body.reassign_schedule_ids ?? [])));
  api.post('/blocks/:id/duplicate', r((req) => blocks.duplicateBlockById(db, id(req))));
  api.put('/blocks/:id/active', r((req) => blocks.setBlockActive(db, id(req), !!req.body.active)));

  // Programação semanal
  api.get('/schedules', r(() => schedules.listSchedules(db)));
  api.post('/schedules', r((req) => schedules.createSchedule(db, req.body, { force: !!req.body.force })));
  api.put('/schedules/:id', r((req) => schedules.updateSchedule(db, id(req), req.body, { force: !!req.body.force })));
  api.delete('/schedules/:id', r((req) => schedules.endSchedule(db, id(req))));

  // Atendimentos
  api.get('/day', r((req) => appts.getDay(db, String(req.query.date ?? ''))));
  api.get('/appointments/:id', r((req) => appts.getAppointmentView(db, id(req))));
  api.put('/appointments/:id/attendance', r((req) => appts.setAttendance(db, id(req), req.body.status)));
  api.post('/appointments/:id/reschedule', r((req) => appts.rescheduleAppointment(db, id(req), req.body, { force: !!req.body.force })));
  api.get('/appointments/:id/reschedule-suggestions', r((req) => getRescheduleSuggestions(db, id(req))));
  // RF-19 (ADR-0008): marcação por exercício. A rota de treino inteiro (executions) saiu de vez.
  api.post('/appointments/:id/exercise-marks', r((req) => markExercise(db, id(req), req.body ?? {})));
  api.post('/exercise-marks/:uid/undo', r((req) => undoExerciseMark(db, req.params.uid)));
  api.put('/appointments/:id/executions/items/adjust', r((req) => appts.adjustExecutionItem(db, id(req), {
    blockId: Number(req.body?.block_id),
    itemId: Number(req.body?.item_id),
    exerciseId: req.body?.exercise_id,
    sets: req.body?.sets,
    reps: req.body?.reps,
    load: req.body?.load,
    rest: req.body?.rest,
  })));
  api.put('/appointments/:id/feedback', r((req) => appts.saveSessionFeedback(db, id(req), req.body ?? {})));
  api.get('/attendance', r((req) => appts.attendanceReport(db, req.query)));

  // Painel do superuser (só o papel superuser: shared/domain/permissions.js). Ações entram na trilha.
  api.get('/admin/users', r(() => ({ items: admin.listUsers(db) })));
  api.post('/admin/users', r((req) => admin.createUser(db, actorOf(req), req.body ?? {})));
  api.put('/admin/users/:id', r((req) => admin.updateUser(db, actorOf(req), id(req), req.body ?? {})));
  api.delete('/admin/users/:id', r((req) => admin.deleteUser(db, actorOf(req), id(req))));
  api.post('/admin/users/:id/reset-password', r((req) => admin.resetPassword(db, actorOf(req), id(req))));
  api.post('/admin/users/:id/unlock', r((req) => admin.unlockUser(db, actorOf(req), id(req))));
  api.get('/admin/audit', r((req) => admin.listAudit(db, req.query)));
  api.get('/admin/errors', r((req) => admin.listErrors(db, req.query)));
  // Exclusão de aluno (decisão do Allan, 22/12/2026): só o superuser; a confirmação por nome é conferida aqui.
  api.get('/admin/students', r((req) => adminStudents.listStudentsForAdmin(db, req.query.busca)));
  api.delete('/admin/students/:id', r((req) => adminStudents.deleteStudentForAdmin(
    db, { actor: actorOf(req), uploadsDir }, id(req), req.body?.confirmacao)));
  api.get('/admin/health', r(() => admin.health(db, { backup })));
  // Monitoramento (robô sentinela): semáforo por item e geral, atualizado pela tela a cada 30 s (só com a página visível).
  api.get('/admin/monitor', r(() => getAdminMonitor(db, { backup })));
  // Ignorar erro (24/12/2026): o erro segue no log de Erros; só sai do semáforo e do aviso. Grave nunca é ignorado (400).
  api.post('/admin/monitor/ignored-errors', r((req) => ignoreErrorCode(db, actorOf(req), req.body ?? {})));
  api.delete('/admin/monitor/ignored-errors/:code', (req, res, next) => {
    try { restoreErrorCode(db, actorOf(req), req.params.code); res.status(204).end(); } catch (err) { next(err); }
  });
  // Aparelhos para a Sincronização: do que está há mais tempo sem enviar para o que está há menos.
  api.get('/admin/monitor/devices', r(() => monitorDevices(db)));

  api.use((req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));
  app.use('/api', api);

  // Fotos dos aparelhos: sessão (401) e papel personal (403 para os demais). RN-S4
  if (uploadsDir) {
    // B3: fotos são privadas: nada de cache público "immutable" (o nome do arquivo já muda a cada envio).
    // O ETag segue valendo (volta 304 quando não mudou).
    const privatePhotos = express.static(uploadsDir, {
      fallthrough: false,
      cacheControl: false,
      setHeaders: (res) => res.set('Cache-Control', 'private, no-cache'),
    });
    app.use('/uploads', requireAuth(db), requirePasswordChange(), requireAnyRole(UPLOAD_ROLES), privatePhotos);
  }

  // APK Android do serviço de atendimento
  if (apkFile) {
    app.get('/rosa-maria-mobile.apk', (req, res) => {
      if (!fs.existsSync(apkFile)) return res.status(404).send('APK mobile ainda não gerado.');
      res.set('Content-Type', 'application/vnd.android.package-archive');
      res.set('Content-Disposition', 'attachment; filename="rosa-maria-mobile.apk"');
      res.set('Cache-Control', 'no-store');
      res.sendFile(apkFile);
    });
  }

  // Interface (build do Vite) com fallback para as rotas do app
  if (distDir && fs.existsSync(distDir)) {
    app.use(express.static(distDir, {
      setHeaders(res, file) {
        if (file.endsWith('sw.js') || file.endsWith('.html') || file.endsWith('.webmanifest')) res.set('Cache-Control', 'no-cache');
      },
    }));
    app.get('*', (req, res) => res.sendFile(path.join(distDir, 'index.html')));
  }

  // Erros
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    logRequestError(db, req, err);
    if (err instanceof AppError) return res.status(err.status).json({ error: err.message, ...err.extra });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Arquivo muito grande (máximo 5 MB).' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Dados inválidos.' });
    if (err.status === 404) return res.status(404).json({ error: 'Arquivo não encontrado.' });
    console.error(err);
    // Número do pedido só no erro interno: os demais erros têm código próprio e os testes fixam o corpo deles.
    res.status(500).json({ error: 'Erro inesperado no servidor. Tente novamente.', request_id: req.requestId });
  });

  return app;
}
