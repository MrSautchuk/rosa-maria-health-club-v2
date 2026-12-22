// Cliente R2 mínimo (ADR-0014): assinatura SigV4 conferida com o exemplo oficial da AWS, PUT/GET/DELETE/LIST
// e falhas de conexão ou resposta viram BKP-101. Sem rede real: fetch falso.
import { describe, it, expect } from 'vitest';
import { signV4, createR2Client } from '../server/services/backup/r2-client.js';
import { BackupError } from '../server/services/backup/errors.js';

const EMPTY_SHA = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

// Fetch falso: guarda as requisições e responde pela função dada.
function fakeFetch(respond) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: init.body });
    return respond({ url, init });
  };
  return { fetchImpl, calls };
}
const ok = (body = '', status = 200) => new Response(body, { status });
const fixedNow = () => new Date('2026-12-22T03:00:00.000Z');
const CREDS = { accessKeyId: 'AKIDTESTE', secretAccessKey: 'segredo-de-teste' };

describe('assinatura SigV4', () => {
  it('bate com o exemplo oficial da AWS (GET com Range)', () => {
    const authorization = signV4({
      method: 'GET',
      canonicalUri: '/test.txt',
      headers: {
        host: 'examplebucket.s3.amazonaws.com',
        range: 'bytes=0-9',
        'x-amz-content-sha256': EMPTY_SHA,
        'x-amz-date': '20130524T000000Z',
      },
      payloadHash: EMPTY_SHA,
      amzDate: '20130524T000000Z',
      region: 'us-east-1',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
    });
    expect(authorization).toBe(
      'AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, '
      + 'SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, '
      + 'Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41',
    );
  });
});

describe('cliente R2 de mentira (fetch falso)', () => {
  it('PUT vai para o endpoint no formato bucket/caminho, com corpo e assinatura', async () => {
    const { fetchImpl, calls } = fakeFetch(() => ok());
    const client = createR2Client({ endpoint: 'https://conta.r2.example', bucket: 'rosa', ...CREDS, fetchImpl, now: fixedNow });
    await client.putObject('banco/rosamaria-2026-12-22T03-00-00Z.db.enc', Buffer.from('abc'));
    expect(calls).toHaveLength(1);
    expect(calls[0].method).toBe('PUT');
    expect(calls[0].url).toBe('https://conta.r2.example/rosa/banco/rosamaria-2026-12-22T03-00-00Z.db.enc');
    expect(calls[0].headers.authorization).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDTESTE\/20261222\/auto\/s3\/aws4_request/);
    expect(calls[0].headers['x-amz-date']).toBe('20261222T030000Z');
    expect(calls[0].body.toString()).toBe('abc');
  });

  it('a assinatura muda quando o corpo muda (o conteúdo entra na assinatura)', async () => {
    const { fetchImpl, calls } = fakeFetch(() => ok());
    const client = createR2Client({ endpoint: 'https://conta.r2.example', bucket: 'rosa', ...CREDS, fetchImpl, now: fixedNow });
    await client.putObject('k', Buffer.from('um'));
    await client.putObject('k', Buffer.from('dois'));
    expect(calls[0].headers.authorization).not.toBe(calls[1].headers.authorization);
  });

  it('GET devolve o conteúdo como Buffer', async () => {
    const { fetchImpl } = fakeFetch(() => ok('conteudo'));
    const client = createR2Client({ endpoint: 'https://conta.r2.example', bucket: 'rosa', ...CREDS, fetchImpl, now: fixedNow });
    expect((await client.getObject('banco/x.db.enc')).toString()).toBe('conteudo');
  });

  it('DELETE usa o método DELETE', async () => {
    const { fetchImpl, calls } = fakeFetch(() => new Response(null, { status: 204 }));
    const client = createR2Client({ endpoint: 'https://conta.r2.example', bucket: 'rosa', ...CREDS, fetchImpl, now: fixedNow });
    await client.deleteObject('banco/x.db.enc');
    expect(calls[0].method).toBe('DELETE');
  });

  it('LIST segue a paginação e devolve todas as chaves (com entidades XML desfeitas)', async () => {
    const pages = [
      '<ListBucketResult><IsTruncated>true</IsTruncated><NextContinuationToken>tok1</NextContinuationToken>'
        + '<Contents><Key>banco/a.db.enc</Key></Contents></ListBucketResult>',
      '<ListBucketResult><IsTruncated>false</IsTruncated>'
        + '<Contents><Key>banco/b&amp;c.db.enc</Key></Contents></ListBucketResult>',
    ];
    let page = 0;
    const { fetchImpl, calls } = fakeFetch(() => ok(pages[page++]));
    const client = createR2Client({ endpoint: 'https://conta.r2.example', bucket: 'rosa', ...CREDS, fetchImpl, now: fixedNow });
    const keys = await client.listKeys('banco/');
    expect(keys).toEqual(['banco/a.db.enc', 'banco/b&c.db.enc']);
    expect(calls[0].url).toContain('list-type=2');
    expect(calls[0].url).toContain('prefix=banco%2F');
    expect(calls[1].url).toContain('continuation-token=tok1');
  });

  it('falha de conexão vira BKP-101', async () => {
    const { fetchImpl } = fakeFetch(() => { throw new TypeError('fetch failed'); });
    const client = createR2Client({ endpoint: 'https://conta.r2.example', bucket: 'rosa', ...CREDS, fetchImpl, now: fixedNow });
    await expect(client.putObject('k', Buffer.from('x'))).rejects.toMatchObject({ code: 'BKP-101' });
    await expect(client.putObject('k', Buffer.from('x'))).rejects.toBeInstanceOf(BackupError);
  });

  it('resposta de erro (ex.: 403 de chave errada) vira BKP-101', async () => {
    const { fetchImpl } = fakeFetch(() => ok('negado', 403));
    const client = createR2Client({ endpoint: 'https://conta.r2.example', bucket: 'rosa', ...CREDS, fetchImpl, now: fixedNow });
    await expect(client.getObject('k')).rejects.toMatchObject({ code: 'BKP-101' });
  });
});
