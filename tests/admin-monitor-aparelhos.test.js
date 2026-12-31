// Monitoramento: aparelhos para a Sincronização (24/12/2026). Ordem: nunca enviou primeiro, depois de quem está
// há mais tempo sem enviar para quem está há menos. Texto de duração pronto do servidor. Ponto do vínculo com
// o profissional fica nulo (decisão pendente do Allan).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { registerDevice } from '../server/services/devices.js';
import { monitorDevices, silenceText, sortBySilence } from '../server/services/admin-monitor.js';

const NOW = new Date('2026-12-23T12:00:00.000Z');
const DAY = 24 * 3600 * 1000;

describe('ordem dos aparelhos e texto de silêncio (funções puras)', () => {
  const devices = [
    { name: 'B', last_sync_at: '2026-12-20T12:00:00.000Z' },
    { name: 'A', last_sync_at: null },
    { name: 'C', last_sync_at: '2026-12-23T10:00:00.000Z' },
    { name: 'D', last_sync_at: '2026-12-10T12:00:00.000Z' },
  ];

  it('nunca enviou vem primeiro; depois, do que está há mais tempo para o que está há menos', () => {
    expect(sortBySilence(devices).map((d) => d.name)).toEqual(['A', 'D', 'B', 'C']);
  });

  it('não muda o array recebido', () => {
    const before = devices.map((d) => d.name);
    sortBySilence(devices);
    expect(devices.map((d) => d.name)).toEqual(before);
  });

  it('empate de horário (ou dois que nunca enviaram) ordena pelo nome', () => {
    const same = [
      { name: 'Zeta', last_sync_at: null },
      { name: 'Alfa', last_sync_at: null },
    ];
    expect(sortBySilence(same).map((d) => d.name)).toEqual(['Alfa', 'Zeta']);
  });

  it('texto de silêncio: nunca enviou é null; depois "há N dias" a partir da hora do envio', () => {
    expect(silenceText(null, NOW)).toBeNull();
    expect(silenceText('2026-12-20T12:00:00.000Z', NOW)).toBe('há 3 dias');
    expect(silenceText(new Date(NOW.getTime() - 5 * 60 * 1000).toISOString(), NOW)).toBe('há 5 minutos');
  });
});

describe('monitorDevices com celulares reais no banco', () => {
  let db;
  beforeEach(() => { db = openDb(':memory:'); });
  afterEach(() => db.close());

  it('lista os ativos na ordem de silêncio, com o texto pronto e o ponto do profissional vazio', () => {
    const nunca = registerDevice(db, { platform: 'android' }).device_id;
    const antigo = registerDevice(db, { platform: 'android' }).device_id;
    const recente = registerDevice(db, { platform: 'iphone' }).device_id;
    const setSync = (id, iso) => db.prepare('UPDATE devices SET last_sync_at = ? WHERE id = ?').run(iso, id);
    setSync(antigo, '2026-12-20T12:00:00.000Z');
    setSync(recente, '2026-12-23T11:50:00.000Z');

    const { items } = monitorDevices(db, NOW);
    expect(items.map((item) => item.id)).toEqual([nunca, antigo, recente]);
    expect(items[0]).toMatchObject({ last_sync_at: null, silence_text: null, professional: null });
    expect(items[1]).toMatchObject({ silence_text: 'há 3 dias' });
    expect(items[2]).toMatchObject({ silence_text: 'há 10 minutos' });
  });

  it('celular revogado não aparece', () => {
    const id = registerDevice(db, { platform: 'android' }).device_id;
    db.prepare('UPDATE devices SET revoked_at = ? WHERE id = ?').run(NOW.toISOString(), id);
    expect(monitorDevices(db, NOW).items).toEqual([]);
  });

  it('até 48 horas o texto fica em horas (regra de formatDuration); a partir daí, em dias', () => {
    expect(silenceText(new Date(NOW.getTime() - DAY).toISOString(), NOW)).toBe('há 24 horas');
    expect(silenceText(new Date(NOW.getTime() - 2 * DAY).toISOString(), NOW)).toBe('há 2 dias');
  });
});
