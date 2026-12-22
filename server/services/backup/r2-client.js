// Cliente mínimo do Cloudflare R2 (API compatível com S3), sem SDK: assinatura AWS SigV4 com node:crypto
// e fetch para PUT, GET, DELETE e LIST. Endpoint, bucket e chaves vêm de variáveis de ambiente (ver
// server/config.js); nenhum valor real fica no código. Falha de rede ou resposta de erro vira BKP-101.
import crypto from 'node:crypto';
import { BackupError } from './errors.js';

const sha256Hex = (data) => crypto.createHash('sha256').update(data).digest('hex');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();

// Codificação exigida pelo SigV4: tudo fora de A-Z a-z 0-9 - _ . ~ vira %XX.
const encodeRfc3986 = (value) => encodeURIComponent(value)
  .replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

const XML_ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
const unescapeXml = (text) => text.replace(/&(amp|lt|gt|quot|apos);/g, (entity) => XML_ENTITIES[entity]);

/**
 * Assinatura AWS SigV4 (serviço s3). Devolve o valor do cabeçalho Authorization.
 * headers: nomes em minúsculas (todos entram na assinatura). query: objeto simples.
 * Exportada para o teste conferir com o exemplo oficial da AWS.
 */
export function signV4({
  method, canonicalUri, query = {}, headers, payloadHash, amzDate, region, accessKeyId, secretAccessKey,
}) {
  const dateStamp = amzDate.slice(0, 8);
  const names = Object.keys(headers).map((n) => n.toLowerCase()).sort();
  const canonicalHeaders = names.map((n) => `${n}:${String(headers[n]).trim()}\n`).join('');
  const signedHeaders = names.join(';');
  const canonicalQuery = Object.keys(query).sort()
    .map((name) => `${encodeRfc3986(name)}=${encodeRfc3986(query[name])}`).join('&');
  const canonicalRequest = [method, canonicalUri, canonicalQuery, canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const kSigning = hmac(hmac(hmac(kDate, region), 's3'), 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');
  return `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
}

/**
 * @param {{ endpoint: string, bucket: string, accessKeyId: string, secretAccessKey: string,
 *   region?: string, fetchImpl?: typeof fetch, now?: () => Date }} options
 */
export function createR2Client({
  endpoint, bucket, accessKeyId, secretAccessKey, region = 'auto', fetchImpl = globalThis.fetch, now = () => new Date(),
}) {
  const base = new URL(endpoint);
  const host = base.host;
  const basePath = base.pathname.replace(/\/+$/, '');

  // Assina e envia uma requisição. query: objeto simples; body: Buffer ou null.
  async function send(method, { key = '', query = {}, body = null }) {
    const amzDate = now().toISOString().replace(/[:-]|\.\d{3}/g, '');
    const payloadHash = sha256Hex(body ?? '');
    const canonicalUri = `${basePath}/${encodeRfc3986(bucket)}${key ? `/${key.split('/').map(encodeRfc3986).join('/')}` : ''}`;
    const headers = { host, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate };
    const authorization = signV4({
      method, canonicalUri, query, headers, payloadHash, amzDate, region, accessKeyId, secretAccessKey,
    });
    const canonicalQuery = Object.keys(query).sort()
      .map((name) => `${encodeRfc3986(name)}=${encodeRfc3986(query[name])}`).join('&');
    const url = `${base.origin}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ''}`;
    let response;
    try {
      response = await fetchImpl(url, {
        method,
        headers: { authorization, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate },
        body: body ?? undefined,
      });
    } catch {
      throw new BackupError('BKP-101', 'Não consegui conectar com a hospedagem de backup.');
    }
    if (!response.ok) {
      throw new BackupError('BKP-101', `A hospedagem de backup respondeu com erro ${response.status}.`);
    }
    return response;
  }
  return {
    /** Grava (ou substitui) um objeto. */
    async putObject(key, body) {
      await send('PUT', { key, body: Buffer.from(body) });
    },
    /** Lê um objeto como Buffer. */
    async getObject(key) {
      const response = await send('GET', { key });
      return Buffer.from(await response.arrayBuffer());
    },
    /** Apaga um objeto. */
    async deleteObject(key) {
      await send('DELETE', { key });
    },
    /** Lista as chaves que começam com prefix (segue a paginação do LIST v2). */
    async listKeys(prefix = '') {
      const keys = [];
      let token;
      do {
        const query = { 'list-type': '2', prefix, ...(token ? { 'continuation-token': token } : {}) };
        const response = await send('GET', { query });
        const xml = await response.text();
        for (const match of xml.matchAll(/<Key>([\s\S]*?)<\/Key>/g)) keys.push(unescapeXml(match[1]));
        const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
        const next = xml.match(/<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/);
        token = truncated && next ? unescapeXml(next[1]) : undefined;
      } while (token);
      return keys;
    },
  };
}
