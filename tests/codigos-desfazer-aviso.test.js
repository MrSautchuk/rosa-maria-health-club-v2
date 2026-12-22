// Desfazer da central de avisos: POST /notifications/{id}/undo reverte dispensa e marca de lido dentro da
// janela (5 s + 3 s de folga). Janela e regras em server/services/notifications.js. Testes novos, card #26.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeEach } from 'vitest';
import { openDb } from '../server/db.js';
import {
  createNotification, dismissNotification, markNotificationRead, resolveNotification,
  undoNotification, UNDO_WINDOW_MS, UNDO_GRACE_MS, listNotifications,
} from '../server/services/notifications.js';
import { AppError } from '../server/services/errors.js';
import { rolesForRoute } from '../shared/domain/permissions.js';
import { undoDismissAction } from '../src/features/notifications/undo-dismiss.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appSource = fs.readFileSync(path.join(ROOT, 'server', 'app.js'), 'utf8');

let db;
beforeEach(() => { db = openDb(':memory:'); });

const aviso = (overrides = {}) => createNotification(db, {
  kind: 'disk_low', refType: 'disk', refId: 'c', title: 'Pouco espaço', ...overrides,
});
const tempo = (iso) => Date.parse(iso);

describe('janela do Desfazer', () => {
  it('5 s de janela e 3 s de folga do servidor', () => {
    expect(UNDO_WINDOW_MS).toBe(5000);
    expect(UNDO_GRACE_MS).toBe(3000);
  });
});

describe('desfazer dispensa', () => {
  it('dentro da janela o aviso volta a ficar aberto e não lido (ele não estava lido antes)', () => {
    const n = aviso();
    const dispensado = dismissNotification(db, n.id);
    const back = undoNotification(db, n.id, tempo(dispensado.dismissed_at) + 4000);
    expect(back.dismissed_at).toBeNull();
    expect(back.read_at).toBeNull();
    expect(listNotifications(db, 'open').items.map((x) => x.id)).toContain(n.id);
  });

  it('se estava lido antes de dispensar, continua lido ao desfazer', () => {
    const n = aviso();
    // Lido antes, em outro instante (na tela, a dispensa vem depois de uma leitura de verdade).
    db.prepare('UPDATE notifications SET read_at = ? WHERE id = ?').run('2026-12-22T09:00:00.000Z', n.id);
    const dispensado = dismissNotification(db, n.id);
    const back = undoNotification(db, n.id, tempo(dispensado.dismissed_at) + 1000);
    expect(back.dismissed_at).toBeNull();
    expect(back.read_at).toBe('2026-12-22T09:00:00.000Z');
  });

  it('dentro da folga do servidor (até 8 s) ainda desfaz', () => {
    const n = aviso();
    const d = dismissNotification(db, n.id);
    expect(() => undoNotification(db, n.id, tempo(d.dismissed_at) + UNDO_WINDOW_MS + UNDO_GRACE_MS)).not.toThrow();
  });

  it('depois da janela: 409, e o aviso segue dispensado', () => {
    const n = aviso();
    const d = dismissNotification(db, n.id);
    let err = null;
    try { undoNotification(db, n.id, tempo(d.dismissed_at) + UNDO_WINDOW_MS + UNDO_GRACE_MS + 1); } catch (e) { err = e; }
    expect(err).toBeInstanceOf(AppError);
    expect(err.status).toBe(409);
    expect(err.message).toBe('O prazo para desfazer passou.');
    expect(listNotifications(db, 'open').items.map((x) => x.id)).not.toContain(n.id);
  });

  it('com outro aviso aberto do mesmo assunto: 409 (não duplica o aberto)', () => {
    const n = aviso();
    const d = dismissNotification(db, n.id);
    aviso();
    let err = null;
    try { undoNotification(db, n.id, tempo(d.dismissed_at) + 1000); } catch (e) { err = e; }
    expect(err?.status).toBe(409);
    expect(err.message).toContain('Já existe um aviso aberto');
  });
});

describe('desfazer marca de lido', () => {
  it('lido dentro da janela volta a não lido', () => {
    const n = aviso();
    const lido = markNotificationRead(db, n.id);
    const back = undoNotification(db, n.id, tempo(lido.read_at) + 2000);
    expect(back.read_at).toBeNull();
  });

  it('lido há muito tempo: 409 com prazo passado', () => {
    const n = aviso();
    const lido = markNotificationRead(db, n.id);
    expect(() => undoNotification(db, n.id, tempo(lido.read_at) + 60000)).toThrow(/prazo/);
  });
});

describe('casos de recusa', () => {
  it('aviso inexistente: 404', () => {
    expect(() => undoNotification(db, 9999, Date.now())).toThrow(/não encontrado/);
  });

  it('aviso já resolvido: 409', () => {
    const n = aviso();
    resolveNotification(db, 'disk_low', 'disk', 'c');
    let err = null;
    try { undoNotification(db, n.id, Date.now()); } catch (e) { err = e; }
    expect(err?.status).toBe(409);
    expect(err.message).toContain('já foi resolvido');
  });

  it('aviso aberto e não lido: 409, nada para desfazer', () => {
    const n = aviso();
    let err = null;
    try { undoNotification(db, n.id, Date.now()); } catch (e) { err = e; }
    expect(err?.status).toBe(409);
    expect(err.message).toBe('Não há o que desfazer neste aviso.');
  });
});

describe('rota e permissão', () => {
  it('a rota é só do papel personal e está registrada em app.js com a forma literal', () => {
    expect(rolesForRoute('POST', '/notifications/3/undo')).toEqual(['personal']);
    expect(appSource).toContain("api.post('/notifications/:id/undo'");
  });
});

describe('botão Desfazer (toast)', () => {
  it('a ação chama o servidor, avisa a tela e mostra o texto de volta', async () => {
    const calls = [];
    const toasts = [];
    let reloaded = false;
    const toast = { success: (m) => toasts.push(['ok', m]), error: (m) => toasts.push(['erro', m]) };
    const action = undoDismissAction({
      post: async (url) => { calls.push(url); },
      toast,
      onUndone: () => { reloaded = true; },
    }, { id: 7 });
    expect(action.label).toBe('Desfazer');
    await action.onClick();
    expect(calls).toEqual(['/notifications/7/undo']);
    expect(reloaded).toBe(true);
    expect(toasts[0][0]).toBe('ok');
  });

  it('falha do servidor vira aviso de erro, sem apagar nada na tela', async () => {
    const toasts = [];
    const toast = { success: () => {}, error: (m) => toasts.push(m) };
    const action = undoDismissAction({
      post: async () => { throw new Error('O prazo para desfazer passou.'); },
      toast,
    }, { id: 8 });
    await action.onClick();
    expect(toasts).toEqual(['O prazo para desfazer passou.']);
  });
});
