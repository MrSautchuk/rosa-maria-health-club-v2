// Regra pura dos celulares (ADR-0011 §3 e §2): aviso de 3 dias sem sincronizar e nome automático.
import { describe, it, expect } from 'vitest';
import { STALE_AFTER_HOURS, isStale, daysSince } from '../shared/domain/device-staleness.js';
import { autoName, validateName, DEVICE_NAME_MAX } from '../shared/domain/device-name.js';

const HOUR = 3600 * 1000;
const T0 = Date.parse('2026-12-20T12:00:00.000Z');

describe('aviso de 3 dias (device_stale)', () => {
  it('o limite são 72 horas', () => {
    expect(STALE_AFTER_HOURS).toBe(72);
  });

  it('71 h59 não avisa; 72 h avisa (limite inclusivo)', () => {
    const ref = new Date(T0 - 72 * HOUR + 1).toISOString();
    expect(isStale(ref, T0)).toBe(false);
    expect(isStale(new Date(T0 - 72 * HOUR).toISOString(), T0)).toBe(true);
  });

  it('aceita texto ISO, Date e número', () => {
    expect(isStale('2026-12-10T12:00:00.000Z', T0)).toBe(true);
    expect(isStale(new Date(T0 - 100 * HOUR), T0)).toBe(true);
    expect(isStale(T0 - 1 * HOUR, T0)).toBe(false);
  });

  it('data inválida ou ausente não avisa (não inventa aviso)', () => {
    expect(isStale(null, T0)).toBe(false);
    expect(isStale('não é data', T0)).toBe(false);
    expect(isStale(undefined, T0)).toBe(false);
  });

  it('dias inteiros para "Não envia há {n} dias"', () => {
    expect(daysSince(new Date(T0 - 3 * 24 * HOUR).toISOString(), T0)).toBe(3);
    expect(daysSince(new Date(T0 - 3.9 * 24 * HOUR).toISOString(), T0)).toBe(3);
    expect(daysSince('lixo', T0)).toBe(0);
  });
});

describe('nome automático do celular (CA-17.5)', () => {
  it('Android e iPhone sem repetição', () => {
    expect(autoName('android', [])).toBe('Android');
    expect(autoName('iphone', [])).toBe('iPhone');
  });

  it('se já existe, acrescenta 2, 3, ...', () => {
    expect(autoName('android', ['Android'])).toBe('Android 2');
    expect(autoName('android', ['Android', 'Android 2'])).toBe('Android 3');
    expect(autoName('iphone', ['iphone', 'iPhone 2'])).toBe('iPhone 3');
  });

  it('plataforma desconhecida lança erro de programação', () => {
    expect(() => autoName('windows', [])).toThrow();
  });
});

describe('renomear: regras de nome (T-12.25)', () => {
  it('vazio ou só espaços: escreva um nome', () => {
    expect(validateName('   ', [])).toEqual({ name: 'Escreva um nome para o celular.' });
    expect(validateName(undefined, [])).toHaveProperty('name');
  });

  it('até 30 caracteres, contados como o usuário vê (emoji ou acento conta 1)', () => {
    expect(validateName('a'.repeat(DEVICE_NAME_MAX), [])).toEqual({});
    expect(validateName('a'.repeat(DEVICE_NAME_MAX + 1), [])).toEqual({ name: 'Use até 30 letras.' });
    expect(validateName('ç'.repeat(30), [])).toEqual({});
    expect(validateName('😀'.repeat(30), [])).toEqual({});
  });

  it('repetido entre celulares ativos, sem diferenciar maiúsculas e acentos ignorados pelo NOCASE', () => {
    expect(validateName('  celular da rosa ', ['Celular da Rosa'])).toEqual({
      name: 'Já existe um celular com este nome. Escolha outro.',
    });
    expect(validateName('Celular da Rosa', ['Outro'])).toEqual({});
  });
});
