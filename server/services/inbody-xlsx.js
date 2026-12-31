// Leitor de .xlsx sem dependências (zip com node:zlib, XML com expressões regulares simples).
// Lê só o necessário: a lista de abas, as strings compartilhadas e as células da aba escolhida.
// Não lê fórmulas (usa o valor em cache), macros, nem arquivos criptografados ou zip64.
// Entrada inválida vira AppError 422 em português, sem ecoar nenhum valor da planilha.
import { inflateRawSync } from 'node:zlib';
import { AppError } from './errors.js';

const LIMITE_ENTRADA = 50 * 1024 * 1024; // bytes descompactados por parte do arquivo
const LIMITE_LINHAS = 20000;
const LIMITE_PARTES = 200;
const ABA_PADRAO = 'InBody';

const invalido = (motivo) => new AppError(422, `Arquivo inválido: ${motivo}.`);

const decodificarXml = (texto) => texto
  .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'")
  .replace(/&amp;/g, '&');

// Lê os atributos de uma tag: name="valor". Aceita prefixos de namespace (r:id).
function atributos(trecho) {
  const out = {};
  for (const m of trecho.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) out[m[1]] = decodificarXml(m[2]);
  return out;
}

// Converte "AB12" em { coluna: 27, linha: 12 } (coluna começa em 0).
function referencia(ref) {
  const m = /^([A-Z]+)(\d+)$/.exec(ref ?? '');
  if (!m) return null;
  let coluna = 0;
  for (const letra of m[1]) coluna = coluna * 26 + (letra.charCodeAt(0) - 64);
  return { coluna: coluna - 1, linha: Number(m[2]) };
}

/** Lê o zip e devolve um mapa nome -> texto (UTF-8) das partes. */
export function lerPartesZip(entrada) {
  const buf = Buffer.isBuffer(entrada) ? entrada : Buffer.from(entrada);
  if (buf.length < 22 || buf.readUInt32LE(0) !== 0x04034b50) throw invalido('o arquivo não é uma planilha .xlsx');
  let fim = buf.length - 22;
  const minimo = Math.max(0, buf.length - 22 - 65535);
  while (fim >= minimo && buf.readUInt32LE(fim) !== 0x06054b50) fim -= 1;
  if (fim < minimo) throw invalido('índice do arquivo não encontrado');
  const total = buf.readUInt16LE(fim + 10);
  if (total > LIMITE_PARTES) throw invalido('arquivo com partes demais');
  let p = buf.readUInt32LE(fim + 16);
  const partes = new Map();
  for (let i = 0; i < total; i += 1) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw invalido('índice corrompido');
    const flags = buf.readUInt16LE(p + 8);
    const metodo = buf.readUInt16LE(p + 10);
    const tamanho = buf.readUInt32LE(p + 20);
    const nomeLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const comentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const nome = buf.toString('utf8', p + 46, p + 46 + nomeLen);
    p += 46 + nomeLen + extraLen + comentLen;
    if (flags & 1) throw invalido('arquivo protegido por senha');
    if (tamanho === 0xffffffff || local === 0xffffffff) throw invalido('formato não suportado');
    if (local + 30 > buf.length || buf.readUInt32LE(local) !== 0x04034b50) throw invalido('parte corrompida');
    const inicio = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    if (inicio + tamanho > buf.length) throw invalido('parte truncada');
    const bruto = buf.subarray(inicio, inicio + tamanho);
    let conteudo;
    try {
      if (metodo === 0) conteudo = bruto;
      else if (metodo === 8) conteudo = inflateRawSync(bruto, { maxOutputLength: LIMITE_ENTRADA });
      else throw invalido('compactação não suportada');
    } catch (erro) {
      if (erro instanceof AppError) throw erro;
      throw invalido('parte não pôde ser descompactada');
    }
    partes.set(nome, conteudo.toString('utf8'));
  }
  return partes;
}

function textoDeSi(bloco) {
  const semFonetica = bloco.replace(/<(?:\w+:)?rPh\b[^>]*>[\s\S]*?<\/(?:\w+:)?rPh>/g, '');
  let texto = '';
  for (const m of semFonetica.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?t>)/g)) {
    texto += decodificarXml(m[1] ?? '');
  }
  return texto;
}

export function lerStringsCompartilhadas(xml) {
  if (!xml) return [];
  const lista = [];
  for (const m of xml.matchAll(/<(?:\w+:)?si(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)) {
    lista.push(textoDeSi(m[1] ?? ''));
  }
  return lista;
}

/** Abas do workbook: [{ nome, alvo }] com o caminho da parte do zip. */
export function listarAbas(partes) {
  const wb = partes.get('xl/workbook.xml');
  if (!wb) throw invalido('falta a lista de abas');
  const rels = new Map();
  for (const m of (partes.get('xl/_rels/workbook.xml.rels') ?? '').matchAll(/<(?:\w+:)?Relationship\b([^>]*?)\/?>/g)) {
    const a = atributos(m[1]);
    rels.set(a.Id, a.Target);
  }
  const abas = [];
  for (const m of wb.matchAll(/<(?:\w+:)?sheet\b([^>]*?)\/?>/g)) {
    const a = atributos(m[1]);
    const alvo = rels.get(a['r:id'] ?? a.id);
    if (!a.name || !alvo) continue;
    const caminho = alvo.startsWith('/') ? alvo.slice(1) : `xl/${alvo}`;
    abas.push({ nome: a.name, alvo: caminho });
  }
  return abas;
}

/**
 * Escolhe a aba: "InBody" (sem diferenciar maiúsculas) se existir, senão a primeira.
 * Devolve o nome e se foi a aba padrão (para o aviso "usei a primeira aba").
 */
export function escolherAba(nomes, preferida = ABA_PADRAO) {
  if (!nomes.length) return null;
  const alvo = preferida.toLowerCase();
  const achada = nomes.find((n) => n.trim().toLowerCase() === alvo);
  return achada ? { nome: achada, padrao: true } : { nome: nomes[0], padrao: false };
}

function valorDaCelula(atrs, corpo, sst) {
  const tipo = atrs.t ?? 'n';
  if (tipo === 'inlineStr') {
    const is = /<(?:\w+:)?is\b[^>]*>([\s\S]*?)<\/(?:\w+:)?is>/.exec(corpo);
    return is ? textoDeSi(is[1]) : '';
  }
  const v = /<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/.exec(corpo)?.[1];
  if (v === undefined || v.trim() === '') return null;
  if (tipo === 's') {
    const i = Number(v);
    return Number.isInteger(i) && i >= 0 && i < sst.length ? sst[i] : null;
  }
  if (tipo === 'str') return decodificarXml(v);
  if (tipo === 'b') return v.trim() === '1';
  if (tipo === 'e') return null;
  const numero = Number(v);
  return Number.isFinite(numero) ? numero : decodificarXml(v);
}

/**
 * Lê uma aba. Devolve { headers, rows, colunas } onde headers é a linha 1 (texto, uma posição por coluna)
 * e rows é [{ linha, celulas }] das linhas de dados (sem linhas em branco), com celulas alinhadas às colunas.
 */
export function lerAba(xml, sst) {
  const linhas = [];
  let largura = 0;
  let proximaLinha = 1;
  for (const m of xml.matchAll(/<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
    const attrRow = atributos(m[1]);
    const numeroLinha = attrRow.r ? Number(attrRow.r) : proximaLinha;
    proximaLinha = numeroLinha + 1;
    if (numeroLinha > LIMITE_LINHAS) throw invalido('planilha com linhas demais');
    const celulas = new Map();
    let proximaColuna = 0;
    for (const c of (m[2] ?? '').matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const atrs = atributos(c[1]);
      const ref = referencia(atrs.r);
      const coluna = ref && ref.linha === numeroLinha ? ref.coluna : proximaColuna;
      proximaColuna = coluna + 1;
      celulas.set(coluna, valorDaCelula(atrs, c[2] ?? '', sst));
      largura = Math.max(largura, coluna + 1);
    }
    linhas.push({ numero: numeroLinha, celulas });
  }
  const cabecalho = linhas.find((l) => l.numero === 1);
  const headers = [];
  for (let i = 0; i < largura; i += 1) {
    const v = cabecalho?.celulas.get(i);
    headers.push(v === null || v === undefined ? '' : String(v).trim());
  }
  const rows = [];
  for (const l of linhas) {
    if (l.numero === 1) continue;
    const celulas = [];
    let vazia = true;
    for (let i = 0; i < largura; i += 1) {
      const v = l.celulas.get(i) ?? null;
      if (v !== null && v !== '') vazia = false;
      celulas.push(v);
    }
    if (!vazia) rows.push({ linha: l.numero, celulas });
  }
  return { headers, rows, colunas: largura };
}

/**
 * Função principal: recebe o arquivo (Buffer) e devolve { sheets, sheet, padrao, headers, rows }.
 * sheets: nomes de todas as abas. rows: [{ linha, celulas }].
 */
export function lerXlsx(entrada, { aba = ABA_PADRAO } = {}) {
  const partes = lerPartesZip(entrada);
  const abas = listarAbas(partes);
  const escolhida = escolherAba(abas.map((a) => a.nome), aba);
  if (!escolhida) throw invalido('a planilha não tem abas');
  const alvo = abas.find((a) => a.nome === escolhida.nome);
  const xml = partes.get(alvo.alvo);
  if (xml === undefined) throw invalido('aba sem conteúdo');
  if (/<!DOCTYPE/i.test(xml)) throw invalido('XML não permitido');
  const sst = lerStringsCompartilhadas(partes.get('xl/sharedStrings.xml'));
  const { headers, rows } = lerAba(xml, sst);
  return { sheets: abas.map((a) => a.nome), sheet: escolhida.nome, padrao: escolhida.padrao, headers, rows };
}
