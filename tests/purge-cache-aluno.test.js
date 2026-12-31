// Aluno excluído some do cache offline do celular quando o snapshot baixa online (decisão de 22/12/2026).
import { describe, it, expect } from 'vitest';
import { studentIdOfUrl, deletedStudentUrls, purgeDeletedStudents } from '../src/lib/purge-cache-core.js';

// Cache falso com a mesma forma usada pelo navegador (keys, delete, open).
function fakeCaches(urls = []) {
  const store = new Map();
  const cache = {
    store: new Set(urls),
    async keys() { return [...this.store].map((url) => ({ url })); },
    async delete(url) { return this.store.delete(url); },
  };
  return { cache, caches: { async open(name) { store.set(name, cache); return cache; } } };
}

const DOMAIN = 'https://rosa.exemplo.test';
const URLS = [
  `${DOMAIN}/api/students/3`,
  `${DOMAIN}/api/students/3/assessments`,
  `${DOMAIN}/api/students/3/progression?x=1`,
  `${DOMAIN}/api/students/7`,
  `${DOMAIN}/api/students/12/assessments`,
  `${DOMAIN}/api/students`,
  `${DOMAIN}/api/appointments?date=2026-12-22`,
  `${DOMAIN}/uploads/foto-3.jpg`,
];

describe('studentIdOfUrl', () => {
  it('lê o id do caminho /api/students/<id>, com ou sem subcaminho e query', () => {
    expect(studentIdOfUrl(`${DOMAIN}/api/students/3`)).toBe('3');
    expect(studentIdOfUrl('/api/students/12/assessments')).toBe('12');
    expect(studentIdOfUrl(`${DOMAIN}/api/students/7/progression?x=1`)).toBe('7');
  });

  it('devolve null fora de /api/students/<id>', () => {
    expect(studentIdOfUrl(`${DOMAIN}/api/students`)).toBeNull();
    expect(studentIdOfUrl(`${DOMAIN}/api/appointments`)).toBeNull();
    expect(studentIdOfUrl(`${DOMAIN}/api/students/abc`)).toBeNull();
    expect(studentIdOfUrl('não é url ::')).toBeNull();
  });
});

describe('deletedStudentUrls (regra pura)', () => {
  it('apaga só as URLs dos alunos que não estão no snapshot', () => {
    const removidas = deletedStudentUrls(URLS, [3, 12]);
    expect(removidas).toEqual([`${DOMAIN}/api/students/7`]);
  });

  it('não toca em URLs que não são de aluno', () => {
    const removidas = deletedStudentUrls(URLS, [3]);
    expect(removidas).not.toContain(`${DOMAIN}/api/students`);
    expect(removidas).not.toContain(`${DOMAIN}/api/appointments?date=2026-12-22`);
    expect(removidas).not.toContain(`${DOMAIN}/uploads/foto-3.jpg`);
  });

  it('snapshot vazio ou sem ids válidos (erro) não apaga nada', () => {
    expect(deletedStudentUrls(URLS, [])).toEqual([]);
    expect(deletedStudentUrls(URLS, null)).toEqual([]);
    expect(deletedStudentUrls(URLS, [null, undefined, 'x'])).toEqual([]);
  });
});

describe('purgeDeletedStudents', () => {
  it('apaga do cache "api" só as entradas do aluno excluído e conta quantas', async () => {
    const { cache, caches } = fakeCaches(URLS);
    const removidas = await purgeDeletedStudents({ cacheStore: caches, activeIds: [3, 12] });
    expect(removidas).toBe(1);
    expect([...cache.store]).toEqual(URLS.filter((url) => url !== `${DOMAIN}/api/students/7`));
  });

  it('apaga todas as entradas de um aluno excluído, inclusive subcaminhos', async () => {
    const { cache, caches } = fakeCaches(URLS);
    const removidas = await purgeDeletedStudents({ cacheStore: caches, activeIds: [7, 12] });
    expect(removidas).toBe(3);
    expect([...cache.store].some((url) => url.includes('/api/students/3'))).toBe(false);
    expect(cache.store.has(`${DOMAIN}/api/students/7`)).toBe(true);
  });

  it('snapshot vazio por erro não apaga nada', async () => {
    const { cache, caches } = fakeCaches(URLS);
    expect(await purgeDeletedStudents({ cacheStore: caches, activeIds: [] })).toBe(0);
    expect(cache.store.size).toBe(URLS.length);
  });

  it('é idempotente: rodar de novo não apaga mais nada', async () => {
    const { cache, caches } = fakeCaches(URLS);
    await purgeDeletedStudents({ cacheStore: caches, activeIds: [3, 12] });
    const depois = [...cache.store];
    expect(await purgeDeletedStudents({ cacheStore: caches, activeIds: [3, 12] })).toBe(0);
    expect([...cache.store]).toEqual(depois);
  });

  it('sem cache no navegador não faz nada e não é erro', async () => {
    expect(await purgeDeletedStudents({ cacheStore: undefined, activeIds: [3] })).toBe(0);
  });
});
