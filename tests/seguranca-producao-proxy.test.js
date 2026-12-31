// M3: em produção (NODE_ENV=production) o servidor só sobe com TRUST_PROXY ligado (o app roda atrás do Caddy).
// Testa a função pura de config.js; o servidor real para antes de abrir o banco.
import { describe, it, expect } from 'vitest';
import { productionConfigError } from '../server/config.js';

describe('M3: TRUST_PROXY obrigatório em produção', () => {
  it('produção sem TRUST_PROXY: recusa, com mensagem em português que cita a variável', () => {
    const msg = productionConfigError({ NODE_ENV: 'production' });
    expect(typeof msg).toBe('string');
    expect(msg).toContain('TRUST_PROXY=1');
    expect(msg).toContain('Não deu para iniciar');
  });

  it('produção com TRUST_PROXY=1 ou true: pode subir', () => {
    expect(productionConfigError({ NODE_ENV: 'production', TRUST_PROXY: '1' })).toBeNull();
    expect(productionConfigError({ NODE_ENV: 'production', TRUST_PROXY: 'true' })).toBeNull();
  });

  it('TRUST_PROXY com outro valor em produção continua recusado', () => {
    expect(productionConfigError({ NODE_ENV: 'production', TRUST_PROXY: '0' })).not.toBeNull();
  });

  it('desenvolvimento (sem NODE_ENV de produção) não exige TRUST_PROXY', () => {
    expect(productionConfigError({})).toBeNull();
    expect(productionConfigError({ NODE_ENV: 'development' })).toBeNull();
  });
});
