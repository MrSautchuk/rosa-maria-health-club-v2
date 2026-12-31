// Fallback de erro: o resumo que o ErrorBoundary mostra (nome e mensagem curta, nunca stack).
import { describe, it, expect } from 'vitest';
import { resumoDoErro } from '../src/lib/erro-tela.js';

describe('resumoDoErro', () => {
  it('devolve o nome e a mensagem do erro', () => {
    const erro = new TypeError('Cannot read properties of undefined');
    expect(resumoDoErro(erro)).toEqual({ nome: 'TypeError', mensagem: 'Cannot read properties of undefined' });
  });

  it('nunca inclui a stack', () => {
    const erro = new Error('falhou');
    const resumo = resumoDoErro(erro);
    expect(Object.values(resumo).join(' ')).not.toContain('at ');
    expect(resumo).not.toHaveProperty('stack');
  });

  it('corta mensagens longas e junta espaços', () => {
    const erro = new Error('x'.repeat(500) + '\n\n   fim');
    const { mensagem } = resumoDoErro(erro);
    expect(mensagem.length).toBeLessThanOrEqual(200);
    expect(mensagem).not.toMatch(/\s{2,}|\n/);
  });

  it('usa valores de reserva quando não há nome nem mensagem', () => {
    expect(resumoDoErro({})).toEqual({ nome: 'Error', mensagem: 'Sem mensagem' });
    expect(resumoDoErro(null)).toEqual({ nome: 'Error', mensagem: 'Sem mensagem' });
  });

  it('aceita erro lançado como texto', () => {
    expect(resumoDoErro('quebrou')).toEqual({ nome: 'Error', mensagem: 'quebrou' });
  });
});
