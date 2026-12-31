// Leitor de .xlsx da balança InBody (server/services/inbody-xlsx.js): lê cabeçalhos e linhas pelo XML,
// escolhe a aba "InBody" (ou a primeira), aceita células vazias e formatos comuns, e recusa arquivo inválido
// com erro 422 em português. Planilhas fictícias montadas em memória (tests/inbody-fixture.js).
import { describe, it, expect } from 'vitest';
import { lerXlsx, lerStringsCompartilhadas, escolherAba } from '../server/services/inbody-xlsx.js';
import { montarXlsx, montarZip, planilhaBalanca, CABECALHOS_BALANCA, linhaFicticia } from './inbody-fixture.js';

const expectErro422 = (fn) => {
  let erro = null;
  try { fn(); } catch (e) { erro = e; }
  expect(erro).not.toBeNull();
  expect(erro.status).toBe(422);
  expect(erro.message).toMatch(/^Arquivo inválido/);
  return erro;
};

describe('leitor de .xlsx da balança', () => {
  it('lê cabeçalhos e linhas de uma aba InBody com strings compartilhadas', () => {
    const buf = montarXlsx([{ nome: 'InBody', linhas: [['Nome', 'Peso'], ['Ana Ficticia', 70.5]] }]);
    const r = lerXlsx(buf);
    expect(r.headers).toEqual(['Nome', 'Peso']);
    expect(r.rows).toEqual([{ linha: 2, celulas: ['Ana Ficticia', 70.5] }]);
    expect(r.sheet).toBe('InBody');
    expect(r.padrao).toBe(true);
    expect(r.sheets).toEqual(['InBody']);
  });

  it('lê texto em linha inline (inlineStr) da mesma forma', () => {
    const buf = montarXlsx([{ nome: 'InBody', linhas: [['Nome', 'Obs'], ['Bia Fictícia', 'ok']] }], { inline: true });
    const r = lerXlsx(buf);
    expect(r.headers).toEqual(['Nome', 'Obs']);
    expect(r.rows[0].celulas).toEqual(['Bia Fictícia', 'ok']);
  });

  it('mantém a posição das células vazias (nenhuma célula vazia desloca a coluna seguinte)', () => {
    const buf = montarXlsx([{ nome: 'InBody', linhas: [['A', 'B', 'C'], [null, 2, null], [1, null, 3]] }]);
    const r = lerXlsx(buf);
    expect(r.rows.map((x) => x.celulas)).toEqual([[null, 2, null], [1, null, 3]]);
  });

  it('trata números como número e texto como texto', () => {
    const buf = montarXlsx([{ nome: 'InBody', linhas: [['Idade', 'Sexo'], [34, 'F']] }]);
    const r = lerXlsx(buf);
    expect(typeof r.rows[0].celulas[0]).toBe('number');
    expect(typeof r.rows[0].celulas[1]).toBe('string');
  });

  it('escolhe a aba InBody mesmo quando ela não é a primeira', () => {
    const buf = montarXlsx([
      { nome: 'Resumo', linhas: [['Total'], [9]] },
      { nome: 'InBody', linhas: [['Peso'], [70]] },
    ]);
    const r = lerXlsx(buf);
    expect(r.sheet).toBe('InBody');
    expect(r.headers).toEqual(['Peso']);
    expect(r.sheets).toEqual(['Resumo', 'InBody']);
    expect(r.padrao).toBe(true);
  });

  it('sem aba InBody usa a primeira e marca que não foi a aba padrão', () => {
    const buf = montarXlsx([{ nome: 'Plan1', linhas: [['Peso'], [70]] }]);
    const r = lerXlsx(buf);
    expect(r.sheet).toBe('Plan1');
    expect(r.padrao).toBe(false);
  });

  it('escolherAba ignora maiúsculas e espaços ao procurar InBody', () => {
    expect(escolherAba(['x', '  inbody '])).toEqual({ nome: '  inbody ', padrao: true });
    expect(escolherAba([])).toBeNull();
  });

  it('lê a planilha inteira da balança (87 colunas) com números e vazios', () => {
    const r = lerXlsx(planilhaBalanca([
      { '1. Name': 'Aluna Ficticia', '15. Weight': 68.4, '68. VFL (Visceral Fat Level)': 'Level 7' },
    ]));
    expect(r.headers).toHaveLength(CABECALHOS_BALANCA.length);
    expect(r.headers[14]).toBe('15. Weight');
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0].celulas[14]).toBe(68.4);
    expect(r.rows[0].celulas[67]).toBe('Level 7');
    expect(r.rows[0].celulas[86]).toBeNull();
  });

  it('pula linhas totalmente em branco e preserva o número da linha de cada dado', () => {
    const buf = montarXlsx([{ nome: 'InBody', linhas: [['Peso'], [70], [null], [71]] }]);
    const r = lerXlsx(buf);
    expect(r.rows.map((x) => x.linha)).toEqual([2, 4]);
  });

  it('decodifica entidades XML no cabeçalho (ex.: &amp;)', () => {
    const buf = montarXlsx([{ nome: 'InBody', linhas: [['Peso & altura', 'IMC']] }]);
    expect(lerXlsx(buf).headers).toEqual(['Peso & altura', 'IMC']);
  });

  it('ignora rich text e blocos de fonética dentro de uma string compartilhada', () => {
    const xml = '<sst><si><r><t>Peso</t></r><r><rPr/><t xml:space="preserve"> (kg)</t></r></si><si><t>Nome</t><rPh sb="0" eb="1"><t>ZZZ</t></rPh></si></sst>';
    expect(lerStringsCompartilhadas(xml)).toEqual(['Peso (kg)', 'Nome']);
  });

  it('um <si/> vazio não desloca os índices das strings seguintes', () => {
    const xml = '<sst><si><t>Primeiro</t></si><si/><si><t>Terceiro</t></si></sst>';
    expect(lerStringsCompartilhadas(xml)).toEqual(['Primeiro', '', 'Terceiro']);
    const buf = montarZip([
      ['xl/workbook.xml', '<workbook><sheets><sheet name="InBody" r:id="rId1" xmlns:r="x"/></sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'],
      ['xl/sharedStrings.xml', xml],
      ['xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>2</v></c></row><row r="2"><c r="A2" t="s"><v>0</v></c></row></sheetData></worksheet>'],
    ]);
    const r = lerXlsx(buf);
    expect(r.headers).toEqual(['Terceiro']);
    expect(r.rows[0].celulas).toEqual(['Primeiro']);
  });

  it('aceita uma parte gravada sem compactação (método 0)', () => {
    const buf = montarXlsx([{ nome: 'InBody', linhas: [['Peso'], [70]] }], { metodo: 0 });
    expect(lerXlsx(buf).rows[0].celulas).toEqual([70]);
  });

  it('recusa arquivo que não é zip', () => {
    const erro = expectErro422(() => lerXlsx(Buffer.from('isto é um texto qualquer, não uma planilha')));
    expect(erro.code).toBeUndefined();
  });

  it('recusa arquivo vazio', () => {
    expectErro422(() => lerXlsx(Buffer.alloc(0)));
  });

  it('recusa zip truncado sem vazar erro interno', () => {
    const buf = montarXlsx([{ nome: 'InBody', linhas: [['Peso'], [70]] }]);
    expectErro422(() => lerXlsx(buf.subarray(0, Math.floor(buf.length / 2))));
  });

  it('recusa planilha protegida por senha', () => {
    const buf = montarXlsx([{ nome: 'InBody', linhas: [['Peso'], [70]] }], { flags: 1 });
    expectErro422(() => lerXlsx(buf));
  });

  it('recusa XML com declaração DOCTYPE', () => {
    const buf = montarXlsx([{ nome: 'InBody', linhas: [['Peso'], [70]] }]);
    const com = montarZip([
      ['xl/workbook.xml', '<workbook><sheets><sheet name="InBody" r:id="rId1" xmlns:r="x"/></sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'],
      ['xl/worksheets/sheet1.xml', '<!DOCTYPE x [<!ENTITY e "a">]><worksheet><sheetData/></worksheet>'],
    ]);
    expect(buf.length).toBeGreaterThan(0);
    expectErro422(() => lerXlsx(com));
  });

  it('recusa arquivo sem a lista de abas', () => {
    const buf = montarZip([['xl/outro.xml', '<x/>']]);
    expectErro422(() => lerXlsx(buf));
  });

  it('linha de dados com mais colunas que o cabeçalho não some (largura ajustada)', () => {
    const buf = montarXlsx([{ nome: 'InBody', linhas: [['A'], [1, 2, 3]] }]);
    const r = lerXlsx(buf);
    expect(r.headers).toEqual(['A', '', '']);
    expect(r.rows[0].celulas).toEqual([1, 2, 3]);
  });

  it('planilha só com cabeçalho devolve zero linhas', () => {
    const r = lerXlsx(montarXlsx([{ nome: 'InBody', linhas: [['Peso', 'Altura']] }]));
    expect(r.headers).toEqual(['Peso', 'Altura']);
    expect(r.rows).toEqual([]);
  });

  it('linha de dados numa linha 1 vazia não quebra (cabeçalho vazio, sem erro)', () => {
    const buf = montarXlsx([{ nome: 'InBody', linhas: [[null, null], ['x', 'y']] }]);
    const r = lerXlsx(buf);
    expect(r.headers).toEqual(['', '']);
    expect(r.rows[0].linha).toBe(2);
  });

  it('a célula com número inválido em texto vira vazio (não zero)', () => {
    const xml = '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Peso</t></is></c></row><row r="2"><c r="A2"><v></v></c></row></sheetData></worksheet>';
    const buf = montarZip([
      ['xl/workbook.xml', '<workbook><sheets><sheet name="InBody" r:id="rId1" xmlns:r="x"/></sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="/xl/worksheets/sheet1.xml"/></Relationships>'],
      ['xl/worksheets/sheet1.xml', xml],
    ]);
    const r = lerXlsx(buf);
    expect(r.rows).toEqual([]);
    expect(r.headers).toEqual(['Peso']);
  });

  it('linha com cabeçalho e dados usa as mesmas colunas de linhaFicticia', () => {
    const buf = planilhaBalanca([linhaFicticia({ '1. Name': 'Teste', '15. Weight': 60 })]);
    const r = lerXlsx(buf);
    expect(r.rows[0].celulas[0]).toBe('Teste');
    expect(r.rows[0].celulas[14]).toBe(60);
  });
});
