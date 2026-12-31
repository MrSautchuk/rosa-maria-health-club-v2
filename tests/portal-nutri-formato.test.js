// Funções puras do portal da nutricionista (F1, decisão D3, 31/12/2026): idade no aniversário, data em dd/mm/aaaa,
// limpeza do termo de busca, respostas da anamnese, frase de resultado e rótulo de pergunta antiga.
// Sem DOM: só as funções puras de src/lib/portal-nutri-formato.js.
import { describe, it, expect } from 'vitest';
import {
  LIMITE_BUSCA, calcularIdade, formatarData, normalizarBusca, rotuloDaPergunta, rotuloResposta, resumoDaBusca,
} from '../src/lib/portal-nutri-formato.js';

describe('calcularIdade', () => {
  it('conta anos completos e só troca no dia do aniversário', () => {
    expect(calcularIdade('1990-03-15', '2026-03-14')).toBe(35);
    expect(calcularIdade('1990-03-15', '2026-03-15')).toBe(36);
    expect(calcularIdade('1990-03-15', '2026-12-31')).toBe(36);
  });

  it('não erra o dia por causa do fuso (compara as partes da data, não um Date)', () => {
    expect(calcularIdade('2000-01-01', '2026-01-01')).toBe(26);
    expect(calcularIdade('2000-01-01', '2025-12-31')).toBe(25);
  });

  it('nascido hoje tem idade zero', () => {
    expect(calcularIdade('2026-12-31', '2026-12-31')).toBe(0);
  });

  it('sem data, data mal formada ou no futuro devolve null', () => {
    expect(calcularIdade('')).toBeNull();
    expect(calcularIdade(null, '2026-01-01')).toBeNull();
    expect(calcularIdade('15/03/1990', '2026-01-01')).toBeNull();
    expect(calcularIdade('2999-01-01', '2026-01-01')).toBeNull();
  });

  it('usa a data de hoje do aparelho quando não recebe a referência', () => {
    const hoje = new Date();
    const nascimento = `${hoje.getFullYear() - 20}-01-01`;
    expect(calcularIdade(nascimento)).toBeGreaterThanOrEqual(19);
  });
});

describe('formatarData', () => {
  it('troca AAAA-MM-DD por dd/mm/aaaa', () => {
    expect(formatarData('1990-03-15')).toBe('15/03/1990');
  });

  it('sem data (vazia ou nula) mostra o texto fixo da tela', () => {
    expect(formatarData('')).toBe('não informada');
    expect(formatarData(null)).toBe('não informada');
    expect(formatarData(undefined)).toBe('não informada');
  });

  it('valor que não é data também cai no texto fixo, sem quebrar', () => {
    expect(formatarData('ontem')).toBe('não informada');
  });
});

describe('normalizarBusca', () => {
  it('tira espaços das pontas e junta os do meio', () => {
    expect(normalizarBusca('  Ana   Souza ')).toBe('Ana Souza');
  });

  it('não tira acento, código nem telefone: quem interpreta é o servidor', () => {
    expect(normalizarBusca('José Açaí')).toBe('José Açaí');
    expect(normalizarBusca('RM-0002')).toBe('RM-0002');
    expect(normalizarBusca('(11) 98765-4321')).toBe('(11) 98765-4321');
  });

  it('corta no limite do servidor (80 caracteres)', () => {
    expect(normalizarBusca('a'.repeat(120))).toHaveLength(LIMITE_BUSCA);
    expect(LIMITE_BUSCA).toBe(80);
  });

  it('valor vazio ou nulo vira texto vazio', () => {
    expect(normalizarBusca('   ')).toBe('');
    expect(normalizarBusca(null)).toBe('');
    expect(normalizarBusca(undefined)).toBe('');
  });
});

describe('rotuloResposta', () => {
  it('booleano vira Sim ou Não', () => {
    expect(rotuloResposta(true)).toBe('Sim');
    expect(rotuloResposta(false)).toBe('Não');
  });

  it('texto preenchido aparece como está, sem espaços das pontas', () => {
    expect(rotuloResposta('  Ganhar massa ')).toBe('Ganhar massa');
  });

  it('vazio, nulo ou ausente vira Não respondido (nunca Não)', () => {
    expect(rotuloResposta('')).toBe('Não respondido');
    expect(rotuloResposta('   ')).toBe('Não respondido');
    expect(rotuloResposta(undefined)).toBe('Não respondido');
    expect(rotuloResposta(null)).toBe('Não respondido');
  });
});

describe('resumoDaBusca (frase anunciada ao leitor de tela)', () => {
  it('zero, um e vários resultados', () => {
    expect(resumoDaBusca(0)).toBe('Nenhum aluno encontrado.');
    expect(resumoDaBusca(1)).toBe('1 aluno encontrado.');
    expect(resumoDaBusca(7)).toBe('7 alunos encontrados.');
  });

  it('com 30 resultados avisa que a lista pode estar cortada', () => {
    expect(resumoDaBusca(30)).toMatch(/^Mostrando até 30 alunos/);
    expect(resumoDaBusca(30)).toMatch(/refine a busca/);
  });
});

describe('rotuloDaPergunta', () => {
  const modelo = [{ key: 'goals', label: 'Objetivo principal com os treinos' }];

  it('usa o rótulo do modelo atual', () => {
    expect(rotuloDaPergunta(modelo, 'goals')).toBe('Objetivo principal com os treinos');
  });

  it('chave que saiu do modelo ganha um rótulo genérico, sem mostrar a chave', () => {
    expect(rotuloDaPergunta(modelo, 'campo_antigo')).toBe('Pergunta fora do modelo atual');
    expect(rotuloDaPergunta(undefined, 'x')).toBe('Pergunta fora do modelo atual');
  });
});
