// Aniversariantes no front (decisão de 31/12/2026): telefone do wa.me, link e texto do Parabéns, rótulos de dia
// e idade. Só funções puras de src/lib/aniversarios.js; sem DOM.
import { describe, it, expect } from 'vitest';
import {
  primeiroNome, diaEMes, rotuloDia, textoIdadeQueFaz, textoDaIdade, numeroWhatsApp, textoParabens, linkParabens,
} from '../src/lib/aniversarios.js';

describe('numeroWhatsApp', () => {
  it('põe 55 quando o telefone vem só com DDD, com ou sem máscara', () => {
    expect(numeroWhatsApp('(11) 98765-4321')).toBe('5511987654321');
    expect(numeroWhatsApp('11 98765-4321')).toBe('5511987654321');
    expect(numeroWhatsApp('11987654321')).toBe('5511987654321');
  });

  it('ignora zero à frente do DDD (discagem interurbana)', () => {
    expect(numeroWhatsApp('011 98765-4321')).toBe('5511987654321');
  });

  it('não confunde DDD 55 (RS) com DDI: 55 ganha o prefixo', () => {
    expect(numeroWhatsApp('(55) 99999-9999')).toBe('5555999999999');
  });

  it('mantém o DDI quando ele já vem digitado', () => {
    expect(numeroWhatsApp('+55 11 98765-4321')).toBe('5511987654321');
    expect(numeroWhatsApp('5511987654321')).toBe('5511987654321');
  });

  it('devolve vazio quando não dá para montar o número (sem DDD ou sem dígitos)', () => {
    expect(numeroWhatsApp('98765-4321')).toBe('');
    expect(numeroWhatsApp('')).toBe('');
    expect(numeroWhatsApp(null)).toBe('');
  });
});

describe('textoParabens', () => {
  it('usa o texto aprovado (T-37), com o primeiro nome e o emoji', () => {
    expect(textoParabens('Ana Paula Souza')).toBe(
      'Parabéns, Ana! Hoje é seu dia. A equipe da Rosa Maria Health Club deseja muita saúde e alegria! 🎉',
    );
  });

  it('ignora espaços sobrando no nome', () => {
    expect(textoParabens('   Bia   Lima ')).toMatch(/^Parabéns, Bia! /);
  });
});

describe('linkParabens', () => {
  it('monta o link do wa.me com o texto codificado e o número com 55', () => {
    const link = linkParabens('(11) 98765-4321', 'Ana Souza');
    expect(link.startsWith('https://wa.me/5511987654321?text=')).toBe(true);
    expect(decodeURIComponent(link.split('?text=')[1])).toBe(textoParabens('Ana Souza'));
  });

  it('não deixa espaço nem quebra de linha cru no link', () => {
    expect(linkParabens('(11) 98765-4321', 'Ana Souza')).not.toMatch(/\s/);
  });

  it('sem nenhum dígito no telefone não há link (o botão não aparece)', () => {
    expect(linkParabens('', 'Ana')).toBeNull();
    expect(linkParabens('   ', 'Ana')).toBeNull();
    expect(linkParabens(null, 'Ana')).toBeNull();
  });

  it('telefone sem DDD abre o WhatsApp sem destinatário', () => {
    expect(linkParabens('98765-4321', 'Ana').startsWith('https://wa.me/?text=')).toBe(true);
  });
});

describe('primeiroNome', () => {
  it('pega a primeira palavra e usa o texto neutro quando não há nome', () => {
    expect(primeiroNome('Carla Mendes')).toBe('Carla');
    expect(primeiroNome('   ')).toBe('aluno(a)');
    expect(primeiroNome(undefined)).toBe('aluno(a)');
  });
});

describe('diaEMes', () => {
  it('mostra dia e mês em dd/mm, sem depender do fuso', () => {
    expect(diaEMes('1990-03-15')).toBe('15/03');
    expect(diaEMes('2000-12-01')).toBe('01/12');
  });

  it('devolve vazio para data ausente ou mal formada', () => {
    expect(diaEMes(null)).toBe('');
    expect(diaEMes('15/03/1990')).toBe('');
  });
});

describe('rotuloDia', () => {
  it('diz hoje, amanhã e em N dias', () => {
    expect(rotuloDia(0)).toBe('Hoje');
    expect(rotuloDia(1)).toBe('Amanhã');
    expect(rotuloDia(7)).toBe('Em 7 dias');
  });
});

describe('textoIdadeQueFaz e textoDaIdade', () => {
  it('idade que faz no aniversário, no singular e no plural', () => {
    expect(textoIdadeQueFaz(1)).toBe('Faz 1 ano');
    expect(textoIdadeQueFaz(36)).toBe('Faz 36 anos');
  });

  it('idade atual da ficha troca só no dia do aniversário', () => {
    expect(textoDaIdade('1990-03-15', '2026-03-14')).toBe('35 anos');
    expect(textoDaIdade('1990-03-15', '2026-03-15')).toBe('36 anos');
    expect(textoDaIdade('2025-03-15', '2026-03-15')).toBe('1 ano');
  });

  it('sem data, ou com data no futuro, diz não informada', () => {
    expect(textoDaIdade(null, '2026-12-31')).toBe('não informada');
    expect(textoDaIdade('2999-01-01', '2026-12-31')).toBe('não informada');
  });
});
