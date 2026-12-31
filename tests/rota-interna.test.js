// Caminho interno para navegar (M12): só destino deste site vira rota; o resto cai na reserva.
import { describe, it, expect } from 'vitest';
import { caminhoInterno } from '../src/lib/rota-interna.js';

describe('caminhoInterno', () => {
  it('aceita caminhos internos, com query e hash', () => {
    expect(caminhoInterno('/configuracoes/celular?celular=3')).toBe('/configuracoes/celular?celular=3');
    expect(caminhoInterno('/alunos/12#saude')).toBe('/alunos/12#saude');
    expect(caminhoInterno('/')).toBe('/');
  });

  it('recusa endereço de outro site, com barra dupla ou contrabarra', () => {
    expect(caminhoInterno('//evil.com')).toBe('/');
    expect(caminhoInterno('/\\evil.com')).toBe('/');
    expect(caminhoInterno('\\\\evil.com')).toBe('/');
    expect(caminhoInterno('https://evil.com')).toBe('/');
    expect(caminhoInterno('javascript:alert(1)')).toBe('/');
  });

  it('recusa caractere de controle que o navegador apagaria (tab, quebra de linha)', () => {
    expect(caminhoInterno('/\t/evil.com')).toBe('/');
    expect(caminhoInterno('/\n/evil.com')).toBe('/');
    expect(caminhoInterno('/x\u0000')).toBe('/');
  });

  it('valores ausentes ou que não são texto caem na reserva', () => {
    expect(caminhoInterno(null)).toBe('/');
    expect(caminhoInterno(undefined)).toBe('/');
    expect(caminhoInterno(42)).toBe('/');
    expect(caminhoInterno('')).toBe('/');
  });

  it('usa a reserva informada', () => {
    expect(caminhoInterno('//evil.com', '/avisos')).toBe('/avisos');
  });
});
