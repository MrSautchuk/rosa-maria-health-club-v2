// Registro do celular (ADR-0011): detecção do aparelho, token guardado e marcador de revogação.
import { describe, it, expect } from 'vitest';
import {
  detectPlatform, loadDevice, saveDevice, clearDevice, ensureDevice, markRevoked, isRevokedMarked, clearRevokedMarker, DEVICE_KEY,
} from '../src/lib/device-token.js';

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
  };
}

describe('detectPlatform', () => {
  it('reconhece iPhone e Android e ignora computador', () => {
    expect(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)')).toBe('iphone');
    expect(detectPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8)')).toBe('android');
    expect(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBeNull();
    expect(detectPlatform()).toBeNull();
  });
});

describe('token guardado', () => {
  it('salva, carrega e esquece o aparelho; dado corrompido vira nulo', () => {
    const storage = memoryStorage();
    saveDevice({ device_id: 'd1', device_token: 't1', name: 'Android' }, storage);
    expect(loadDevice(storage)).toEqual({ device_id: 'd1', device_token: 't1', name: 'Android' });
    clearDevice(storage);
    expect(loadDevice(storage)).toBeNull();
    storage.setItem(DEVICE_KEY, '{nao-json');
    expect(loadDevice(storage)).toBeNull();
  });

  it('ensureDevice registra uma vez e reaproveita o token', async () => {
    const storage = memoryStorage();
    let posts = 0;
    const post = async (url, body) => {
      posts += 1;
      expect(url).toBe('/devices');
      expect(body).toEqual({ platform: 'iphone' });
      return { device_id: 'd2', device_token: 't2', name: 'iPhone' };
    };
    const [a, b] = await Promise.all([ensureDevice({ storage, post, platform: 'iphone' }), ensureDevice({ storage, post, platform: 'iphone' })]);
    expect(posts).toBe(1);
    expect(a.device_token).toBe('t2');
    expect(b.device_token).toBe('t2');
    await ensureDevice({ storage, post, platform: 'iphone' });
    expect(posts).toBe(1);
  });

  it('marcador de revogação impede o registro automático até um login novo', () => {
    const storage = memoryStorage();
    markRevoked(storage);
    expect(isRevokedMarked(storage)).toBe(true);
    clearRevokedMarker(storage);
    expect(isRevokedMarked(storage)).toBe(false);
  });
});
