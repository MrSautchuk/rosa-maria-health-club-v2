// Testes de aceite do card #26 (Taiga 9749179): lista de códigos de erro.
// Revisado em 20/12/2026 (autorizado pelo Allan): códigos obsoletos da versão local removidos, ver ADR-0014; AUTH-* alinhados ao login e senha (ADR-0012).
// Origem: RN-06, CA-16.3, RNF-14, padroes.md §1, openapi.yaml (schema ErrorCode), ADR-0002..0006,
// ADR-0010 e modelo-de-dados.md (D4 e §6). Escritos antes do código (etapa 4); travados pelo test-lock.
//
// Contrato que o código precisa cumprir:
//   shared/domain/error-codes.js
//     export const ERROR_CODES: Array<{ code, meaning, message, userAction, supportAction }>
//     export function getErrorCode(code): entrada do catálogo; lança erro se o código não existe
//   server/services/errors.js
//     AppError ganha `code` (= extra.code); código no formato RN-06 fora da lista lança erro.
//   docs/suporte/codigos-de-erro.md
//     tabela(s) com as colunas Código | Significado | O que a Rosa faz | O que o Allan faz
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CATALOG_PATH = path.join(ROOT, 'shared', 'domain', 'error-codes.js');
const SUPPORT_DOC_PATH = path.join(ROOT, 'docs', 'suporte', 'codigos-de-erro.md');
const OPENAPI_PATH = path.join(ROOT, 'docs', 'arquitetura', 'openapi.yaml');

// RN-06: prefixo por área + 3 dígitos (mesmo pattern do schema ErrorCode do openapi.yaml).
const RN06_CODE = /^(BKP|SYNC|NET|DISK|UPD|AUTH)-\d{3}$/;
const RN06_CODE_IN_SOURCE = /['"`]((?:BKP|SYNC|NET|DISK|UPD|AUTH)-\d{3})['"`]/g;

// Códigos exigidos pelas fontes aprovadas. Números seguem as faixas de padroes.md §1
// (x-1xx conexão/envio, x-2xx dados/formato, x-3xx permissão/espaço, x-9xx inesperado) e
// reaproveitam os códigos já usados nos textos da interface (textos-da-interface.md).
const REQUIRED_CODES = [
  ['BKP-101', 'could not send the backup to the backup host (ADR-0014)'],
  ['BKP-201', 'backup file cannot be opened on restore (openapi BackupFileError, T-12.17)'],
  ['BKP-202', 'backup setup incomplete: no public key to lock the file (ADR-0014)'],
  ['BKP-901', 'backup left "running" was interrupted (modelo-de-dados D4)'],
  ['SYNC-201', 'unsupported operation format, whole batch refused (openapi SyncFormatError)'],
  ['SYNC-202', 'rejected op: appointment no longer exists (ADR-0002 §6)'],
  ['SYNC-203', 'rejected op: student was deactivated (ADR-0002 §6)'],
  ['SYNC-204', 'rejected op: exercise marked on an appointment with absence (ADR-0002 §6)'],
  ['SYNC-205', 'rejected op: measurement type no longer exists (ADR-0002 §6)'],
  ['SYNC-301', 'phone storage above 40 MB (modelo-de-dados §6, RNF-09)'],
  ['NET-102', 'phone cannot reach the system for 2 minutes (CA-16.4)'],
  ['DISK-301', 'computer disk below 1 GB (CA-16.2, T-12.11)'],
  ['AUTH-301', 'no valid session (ADR-0012, openapi Unauthorized)'],
  ['AUTH-302', 'wrong username or password on login (ADR-0012)'],
  ['AUTH-901', 'unexpected failure checking the login (ADR-0012)'],
];

// RNF-14 + textos-da-interface.md + padroes.md §1: o que a Rosa lê não tem termo técnico.
const FORBIDDEN_FOR_ROSA = [
  /sincroniz/i, /servidor/i, /\btoken\b/i, /offline/i, /erro 500/i, /\bstack\b/i, /\bSQL\b/i,
  /\bHTTPS?\b/i, /\bAPI\b/, /\bmDNS\b/i, /\bSMTP\b/i, /\bUDP\b/i, /\bJSON\b/i, /\bnull\b/i,
  /\bundefined\b/i, /exception/i, /[A-Za-z]:\\/,
];

const SCANNED_SOURCE_DIRS = ['server', 'src', 'shared', 'updater', 'scripts'];
const SCANNED_EXTENSIONS = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ps1']);

let catalog;

beforeAll(async () => {
  catalog = await import('../shared/domain/error-codes.js');
});

const codesInCatalog = () => catalog.ERROR_CODES.map((entry) => entry.code);

function readSupportDoc() {
  return fs.readFileSync(SUPPORT_DOC_PATH, 'utf8');
}

function splitTableRow(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((cell) => cell.trim());
}

function parseSupportDocRows(markdown) {
  return markdown
    .split(/\r?\n/)
    .filter((line) => line.trim().startsWith('|'))
    .map(splitTableRow)
    .map((cells) => ({ code: cells[0].replace(/`/g, '').trim(), cells }))
    .filter((row) => RN06_CODE.test(row.code));
}

function normalize(text) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function readOpenApiErrorCodePattern() {
  const yaml = fs.readFileSync(OPENAPI_PATH, 'utf8');
  const match = yaml.match(/\n\s+ErrorCode:\s*\n\s+type: string\s*\n\s+pattern: "([^"]+)"/);
  return new RegExp(match[1].replace(/\\\\/g, '\\'));
}

function listSourceFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : listSourceFiles(full);
    return SCANNED_EXTENSIONS.has(path.extname(entry.name)) ? [full] : [];
  });
}

function findUnusedCode(prefix) {
  const used = new Set(codesInCatalog());
  for (let n = 999; n >= 0; n -= 1) {
    const candidate = `${prefix}-${String(n).padStart(3, '0')}`;
    if (!used.has(candidate)) return candidate;
  }
  throw new Error(`no free ${prefix} code`);
}

describe('error code catalog (RN-06)', () => {
  it('exists as a non-empty list in shared/domain/error-codes.js', () => {
    expect(fs.existsSync(CATALOG_PATH)).toBe(true);
    expect(Array.isArray(catalog.ERROR_CODES)).toBe(true);
    expect(catalog.ERROR_CODES.length).toBeGreaterThan(0);
  });

  it('every code follows the RN-06 format AREA-ddd', () => {
    const malformed = codesInCatalog().filter((code) => !RN06_CODE.test(code));
    expect(malformed).toEqual([]);
  });

  it('every code matches the ErrorCode pattern of openapi.yaml (contract)', () => {
    const pattern = readOpenApiErrorCodePattern();
    const outOfContract = codesInCatalog().filter((code) => !pattern.test(code));
    expect(outOfContract).toEqual([]);
  });

  it('has no repeated code', () => {
    const codes = codesInCatalog();
    const repeated = codes.filter((code, i) => codes.indexOf(code) !== i);
    expect(repeated).toEqual([]);
  });

  it('every code has meaning, message for Rosa, what Rosa does and what Allan does', () => {
    const fields = ['meaning', 'message', 'userAction', 'supportAction'];
    const incomplete = catalog.ERROR_CODES
      .filter((entry) => fields.some((f) => typeof entry[f] !== 'string' || entry[f].trim() === ''))
      .map((entry) => entry.code);
    expect(incomplete).toEqual([]);
  });

  // RNF-14 / CA-16.3: mensagem em português, sem termo técnico.
  it('texts shown to Rosa (message, userAction) have no forbidden technical term', () => {
    const offending = catalog.ERROR_CODES.flatMap((entry) => ['message', 'userAction']
      .flatMap((field) => FORBIDDEN_FOR_ROSA
        .filter((term) => term.test(entry[field] ?? ''))
        .map((term) => `${entry.code}.${field} ~ ${term}`)));
    expect(offending).toEqual([]);
  });

  // RN-06: "ex.: BKP-101 falha ao conectar no e-mail".
  it('BKP-101 means a failure sending to the backup host (ADR-0014)', () => {
    const entry = catalog.getErrorCode('BKP-101');
    expect(normalize(entry.meaning)).toMatch(/hospedagem|destino/);
    expect(normalize(entry.meaning)).toMatch(/conect|conexao/);
  });
});

describe('codes required by the approved sources (ADRs, modelo-de-dados, openapi, CA-16)', () => {
  it.each(REQUIRED_CODES)('includes %s — %s', (code) => {
    expect(codesInCatalog()).toContain(code);
  });
});

describe('getErrorCode', () => {
  it('returns the catalog entry for a known code', () => {
    const entry = catalog.getErrorCode('NET-102');
    expect(entry.code).toBe('NET-102');
    expect(entry.message.length).toBeGreaterThan(0);
  });

  it('throws for a code that is not in the list (padroes.md §1)', () => {
    const unknown = findUnusedCode('SYNC');
    expect(() => catalog.getErrorCode(unknown)).toThrow();
  });
});

describe('AppError uses the catalog (padroes.md §1, mapa-de-cards #26)', () => {
  let AppError;

  beforeAll(async () => {
    ({ AppError } = await import('../server/services/errors.js'));
  });

  it('exposes the RN-06 code as err.code and keeps it in extra.code', () => {
    const err = new AppError(500, 'Não deu para enviar o backup.', { code: 'BKP-101' });
    expect(err.code).toBe('BKP-101');
    expect(err.extra.code).toBe('BKP-101');
  });

  it('refuses an RN-06 code that is not in the list', () => {
    const unknown = findUnusedCode('BKP');
    expect(() => new AppError(500, 'Falha.', { code: unknown })).toThrow();
  });

  it('still accepts existing business codes such as CAPACITY', () => {
    const err = new AppError(409, 'Horário lotado.', { code: 'CAPACITY' });
    expect(err.code).toBe('CAPACITY');
  });

  it('has no code when none is given (validation errors)', () => {
    const err = new AppError(422, 'Revise os campos destacados.', { errors: { name: 'Obrigatório' } });
    expect(err.code).toBeUndefined();
  });
});

describe('support document docs/suporte/codigos-de-erro.md (RN-06)', () => {
  it('exists', () => {
    expect(fs.existsSync(SUPPORT_DOC_PATH)).toBe(true);
  });

  it('has the columns Código, Significado, O que a Rosa faz, O que o Allan faz', () => {
    const headerRows = readSupportDoc().split(/\r?\n/)
      .filter((line) => line.trim().startsWith('|'))
      .map((line) => splitTableRow(line).map(normalize));
    const hasHeader = headerRows.some((cells) => cells[0] === 'codigo'
      && cells.includes('significado') && cells.includes('o que a rosa faz') && cells.includes('o que o allan faz'));
    expect(hasHeader).toBe(true);
  });

  it('every row has a filled meaning, Rosa action and Allan action', () => {
    const incomplete = parseSupportDocRows(readSupportDoc())
      .filter((row) => row.cells.length < 4 || row.cells.slice(0, 4).some((cell) => cell === ''))
      .map((row) => row.code);
    expect(incomplete).toEqual([]);
  });

  it('has no repeated code', () => {
    const codes = parseSupportDocRows(readSupportDoc()).map((row) => row.code);
    const repeated = codes.filter((code, i) => codes.indexOf(code) !== i);
    expect(repeated).toEqual([]);
  });

  it('lists exactly the same codes as the catalog in code', () => {
    const docCodes = parseSupportDocRows(readSupportDoc()).map((row) => row.code).sort();
    expect(docCodes).toEqual([...codesInCatalog()].sort());
  });
});

// padroes.md §1: "Nenhum código é usado no código sem estar na lista."
describe('no RN-06 code is used in the source code without being in the list', () => {
  it('every AREA-ddd literal in server/, src/, shared/, updater/ and scripts/ is in the catalog', () => {
    const known = new Set(codesInCatalog());
    const unknown = SCANNED_SOURCE_DIRS
      .flatMap((dir) => listSourceFiles(path.join(ROOT, dir)))
      .flatMap((file) => [...fs.readFileSync(file, 'utf8').matchAll(RN06_CODE_IN_SOURCE)]
        .map((m) => m[1])
        .filter((code) => !known.has(code))
        .map((code) => `${path.relative(ROOT, file)}: ${code}`));
    expect(unknown).toEqual([]);
  });
});
