// Testes das funções puras do painel administrativo: formatação de datas e bytes, rótulos, montagem de query
// e contagem de filtros. Datas são montadas no horário local, então o teste passa em qualquer fuso.
import { describe, it, expect } from 'vitest';
import {
  buildQuery, countFilters, filterButtonLabel, formatDate, formatDateTime, formatDayTimeAt,
  formatGigabytes, formatLastLogin, formatMegabytes, formatShortDayTime, formatTime, formatUpdatedAt,
  actorLabel, actionLabel, roleLabel, stateLabel, targetLabel, routeLabel, summarize, PAGE_SIZE,
} from '../src/features/admin/admin-format.js';

const localIso = (y, mo, d, h, mi) => new Date(y, mo - 1, d, h, mi).toISOString();

describe('formatação de datas (T-19.4, T-21.4, T-22.5)', () => {
  const iso = localIso(2026, 12, 5, 8, 7);

  it('dd/mm/aaaa e hh:mm com zero à esquerda', () => {
    expect(formatDate(iso)).toBe('05/12/2026');
    expect(formatTime(iso)).toBe('08:07');
  });

  it('data e hora juntas, e a forma "às"', () => {
    expect(formatDateTime(iso)).toBe('05/12/2026 08:07');
    expect(formatDayTimeAt(iso)).toBe('05/12/2026 às 08:07');
  });

  it('backup usa dd/mm às hh:mm', () => {
    expect(formatShortDayTime(iso)).toBe('05/12 às 08:07');
  });

  it('valor vazio ou inválido vira traço, nunca "Invalid Date"', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDateTime('não é data')).toBe('—');
    expect(formatTime(undefined)).toBe('—');
  });

  it('nunca entrou quando não há último acesso', () => {
    expect(formatLastLogin(null)).toBe('Nunca entrou');
    expect(formatLastLogin(iso)).toBe('05/12/2026 08:07');
  });

  it('atualizado às hh:mm (T-22.7)', () => {
    expect(formatUpdatedAt(new Date(localIso(2026, 12, 5, 9, 30)))).toBe('Atualizado às 09:30');
  });
});

describe('tamanhos de disco e banco (T-22.3)', () => {
  it('gigabytes com vírgula decimal', () => {
    expect(formatGigabytes(1.5 * 1024 ** 3)).toBe('1,5');
    expect(formatGigabytes(0)).toBe('0,0');
  });

  it('megabytes inteiros com ponto de milhar', () => {
    expect(formatMegabytes(12 * 1024 ** 2)).toBe('12');
    expect(formatMegabytes(1234 * 1024 ** 2)).toBe('1.234');
  });

  it('valor que não é número vira traço', () => {
    expect(formatGigabytes(undefined)).toBe('—');
    expect(formatMegabytes('abc')).toBe('—');
  });
});

describe('rótulos (T-19.3, T-19.3b, T-20.5)', () => {
  it('papel, estado e ação viram o nome da tela', () => {
    expect(roleLabel('superuser')).toBe('Administrador');
    expect(roleLabel('nutritionist')).toBe('Nutricionista');
    expect(stateLabel('troca_pendente')).toBe('Troca de senha pendente');
    expect(actionLabel('usuario_excluido')).toBe('Excluiu usuário');
  });

  it('código desconhecido não vaza o código para a tela', () => {
    expect(roleLabel('x')).toBe('Sem papel');
    expect(actionLabel('x')).toBe('Outra ação');
  });

  it('quem fez a ação mostra nome e papel', () => {
    expect(actorLabel('allan', 'superuser')).toBe('allan (Administrador)');
    expect(actorLabel(null, null)).toBe('—');
  });

  it('alvo de usuário e tela não informada', () => {
    expect(targetLabel('usuario', 7)).toBe('Usuário nº 7');
    expect(targetLabel('usuario', null)).toBe('—');
    expect(routeLabel('')).toBe('Tela não informada');
    expect(routeLabel('/atendimento')).toBe('/atendimento');
  });

  it('resumo corta texto longo com reticência', () => {
    expect(summarize('curto')).toBe('curto');
    expect(summarize('a'.repeat(70), 60)).toHaveLength(60);
    expect(summarize('a'.repeat(70), 60).endsWith('…')).toBe(true);
  });
});

describe('montagem da query da API', () => {
  it('deixa de fora campos vazios, nulos e indefinidos', () => {
    expect(buildQuery({ action: '', user: 'maria', from: null, to: undefined })).toBe('?user=maria');
  });

  it('sem nenhum campo preenchido, devolve texto vazio', () => {
    expect(buildQuery({ code: '' })).toBe('');
  });

  it('paginação entra como número na query', () => {
    expect(buildQuery({ limit: PAGE_SIZE, offset: 50 })).toBe('?limit=50&offset=50');
  });

  it('codifica caracteres especiais', () => {
    expect(buildQuery({ code: 'AUTH 306' })).toBe('?code=AUTH+306');
  });
});

describe('contagem de filtros (Filtrar · n filtros)', () => {
  it('conta só os preenchidos', () => {
    expect(countFilters({ action: 'login_ok', user: '', from: '2026-12-01', to: '' })).toBe(2);
  });

  it('texto do botão no singular e no plural', () => {
    expect(filterButtonLabel(0)).toBe('Filtrar');
    expect(filterButtonLabel(1)).toBe('Filtrar · 1 filtro');
    expect(filterButtonLabel(3)).toBe('Filtrar · 3 filtros');
  });
});
