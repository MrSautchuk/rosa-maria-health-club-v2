// Monitoramento: "Última atualização" do card Servidor (24/12/2026). Em release (releases/AAAAMMDD-HHMMSS) vale a
// data da pasta; fora de release (desenvolvimento) vale a hora em que o processo iniciou.
import { describe, it, expect } from 'vitest';
import { installedAt } from '../server/services/admin-monitor.js';

const START = new Date('2026-12-23T12:00:00.000Z');

describe('installedAt: quando a versão instalada foi publicada', () => {
  it('release no Windows: lê a data e a hora do nome da pasta (relógio local do servidor)', () => {
    const out = installedAt('C:\\home\\rosa\\app\\releases\\20261224-123748\\', START);
    expect(out.from).toBe('release');
    expect(out.at).toEqual(new Date(2026, 11, 24, 12, 37, 48));
  });

  it('release no Linux (como no Oracle), sem barra final', () => {
    const out = installedAt('/home/rosa/app/releases/20261224-123748', START);
    expect(out).toEqual({ at: new Date(2026, 11, 24, 12, 37, 48), from: 'release' });
  });

  it('fora de release (desenvolvimento): usa a hora de início do processo', () => {
    expect(installedAt('C:\\Users\\allan\\Projetos\\rosa-wt-monit2\\', START)).toEqual({ at: START, from: 'inicio' });
  });

  it('pasta com nome parecido, mas que não é release, não conta como release', () => {
    expect(installedAt('/home/rosa/app/releases-antigas/20261224-123748/', START)).toEqual({ at: START, from: 'inicio' });
    expect(installedAt('/home/rosa/app/releases/2026-12-24/', START)).toEqual({ at: START, from: 'inicio' });
  });
});
