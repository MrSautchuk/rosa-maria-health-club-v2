// Sair e apagar os dados deste aparelho (tela de erro): o que é apagado e o texto da confirmação.
import { describe, it, expect } from 'vitest';
import { planoApagarDoAparelho, textoConfirmacaoApagar, CACHE_FOTOS } from '../src/lib/saida-tela-erro.js';
import { META_KEY, API_CACHE, applyWipe } from '../src/lib/local-copy.js';
import { OUTBOX_KEY } from '../src/lib/sync-outbox.js';
import { DEVICE_KEY } from '../src/lib/device-token.js';
import { LOCK_CREDENTIAL_KEY } from '../src/lib/app-lock.js';

describe('planoApagarDoAparelho', () => {
  it('apaga a cópia, a fila e o cache da API e das fotos', () => {
    const plano = planoApagarDoAparelho();
    expect(plano.storageKeys).toEqual(expect.arrayContaining([META_KEY, OUTBOX_KEY]));
    expect(plano.cacheNames).toEqual([API_CACHE, CACHE_FOTOS]);
    expect(CACHE_FOTOS).toBe('fotos');
  });

  it('não apaga o aparelho (identidade do envio) nem a trava do celular', () => {
    const plano = planoApagarDoAparelho();
    expect(plano.storageKeys).not.toContain(DEVICE_KEY);
    expect(plano.storageKeys).not.toContain(LOCK_CREDENTIAL_KEY);
  });

  it('o plano é aplicado pelo applyWipe com efeitos falsos', async () => {
    const removidos = [];
    const storage = { removeItem: (k) => removidos.push(k) };
    const apagados = [];
    const cacheStore = { delete: async (nome) => { apagados.push(nome); return true; } };
    await applyWipe(planoApagarDoAparelho(), storage, cacheStore);
    expect(removidos).toEqual(expect.arrayContaining([META_KEY, OUTBOX_KEY]));
    expect(apagados).toEqual([API_CACHE, CACHE_FOTOS]);
  });
});

describe('textoConfirmacaoApagar', () => {
  it('sem marcações não enviadas, não fala em perda', () => {
    expect(textoConfirmacaoApagar(0)).not.toMatch(/perdid/);
    expect(textoConfirmacaoApagar(NaN)).not.toMatch(/perdid/);
    expect(textoConfirmacaoApagar(undefined)).not.toMatch(/perdid/);
  });

  it('com uma marcação não enviada, diz que ela será perdida (singular)', () => {
    expect(textoConfirmacaoApagar(1)).toContain('Há 1 marcação não enviada: ela será perdida.');
  });

  it('com várias marcações não enviadas, diz quantas serão perdidas (plural)', () => {
    expect(textoConfirmacaoApagar(3)).toContain('Há 3 marcações não enviadas: elas serão perdidas.');
  });

  it('não mostra fração de marcação', () => {
    expect(textoConfirmacaoApagar(2.7)).toContain('Há 2 marcações não enviadas');
  });
});
