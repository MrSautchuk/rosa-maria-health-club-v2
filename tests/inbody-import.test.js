// Motor de importação da planilha InBody (shared/domain/inbody-import.js e inbody-columns.js) e o mapeamento
// configurado em /nutritionist/settings. Dados 100% fictícios. Testa: colunas por nome (ordem trocada, extra,
// faltando, renomeada), conversão de número/data/nível, avisos sem valor, duplicidade (dentro do arquivo e
// contra o que já existe), planilha vazia e bloqueios (sem aluno, aba errada, sem data, vários alunos).
import { describe, it, expect, beforeAll } from 'vitest';
import { montarImportacao, mapearCabecalhos, converterValor, separarJaImportados, chaveDoExame } from '../shared/domain/inbody-import.js';
import { CAMPOS_INBODY, CAMPOS_INBODY_CHAVES, normalizarNomeColuna, campoDoNome, ehIgnorada } from '../shared/domain/inbody-columns.js';
import { lerXlsx } from '../server/services/inbody-xlsx.js';
import { openDb } from '../server/db.js';
import * as auth from '../server/services/auth.js';
import { readNutritionistSettings, saveNutritionistSection, sobrescritasDaBalanca, validateSection } from '../server/services/nutritionist-settings.js';
import { CABECALHOS_BALANCA, EXAME_FICTICIO, linhaFicticia, montarXlsx, planilhaBalanca } from './inbody-fixture.js';

const PESSOA = 7;

// Lê uma planilha fictícia e já passa pelo motor (como a rota futura vai fazer).
const importar = (buf, opcoes = {}) => montarImportacao(lerXlsx(buf), { pessoaId: PESSOA, ...opcoes });

describe('normalização do nome da coluna', () => {
  it('minúsculas, sem acento, sem numeração inicial e sem pontuação', () => {
    expect(normalizarNomeColuna('14. Test Date / Time')).toBe('test date time');
    expect(normalizarNomeColuna('  2.  ID ')).toBe('id');
    expect(normalizarNomeColuna('E-mail')).toBe('e mail');
    expect(normalizarNomeColuna('Peso  de   Ação')).toBe('peso de acao');
  });

  it('o % vira a palavra percent (FFM% não colide com FFM)', () => {
    expect(normalizarNomeColuna('40. FFM% of Right Arm')).toBe('ffm percent of right arm');
    expect(normalizarNomeColuna('39. FFM of Right Arm')).toBe('ffm of right arm');
    expect(campoDoNome(normalizarNomeColuna('FFM% of Right Arm'))).toBe('ffm_percent_right_arm');
  });

  it('não remove número que não é numeração (20kHz-RA)', () => {
    expect(normalizarNomeColuna('72. 20kHz-RA Impedance')).toBe('20khz ra impedance');
    expect(normalizarNomeColuna('20kHz-RA Impedance')).toBe('20khz ra impedance');
    expect(campoDoNome('20khz ra impedance')).toBe('impedance_20khz_right_arm');
  });

  it('nome que não é texto devolve vazio', () => {
    expect(normalizarNomeColuna(undefined)).toBe('');
    expect(normalizarNomeColuna(12)).toBe('');
  });
});

describe('catálogo de colunas', () => {
  it('os 87 cabeçalhos reais são todos reconhecidos ou ignorados de propósito, sem desconhecidas', () => {
    const mapa = mapearCabecalhos(CABECALHOS_BALANCA);
    expect(mapa.colunasNaoReconhecidas).toEqual([]);
    expect(mapa.camposAusentes).toEqual([]);
    const campos = Object.values(mapa.porCampo);
    expect(new Set(campos).size).toBe(campos.length);
    const ignoradas = CABECALHOS_BALANCA.filter((h) => ehIgnorada(normalizarNomeColuna(h)));
    expect(ignoradas).toHaveLength(10);
    expect(campos.length + ignoradas.length).toBe(CABECALHOS_BALANCA.length);
  });

  it('nenhum nome normalizado pertence a dois campos (catálogo sem colisão)', () => {
    const vistos = new Map();
    for (const campo of CAMPOS_INBODY_CHAVES) {
      for (const alias of CAMPOS_INBODY[campo].aliases) {
        expect(vistos.has(alias), `alias repetido: ${alias}`).toBe(false);
        vistos.set(alias, campo);
      }
    }
    expect(vistos.size).toBe(CABECALHOS_BALANCA.length - 10);
  });

  it('mantém os 8 campos históricos da tela com as mesmas chaves', () => {
    for (const k of ['test_date', 'weight', 'skeletal_muscle_mass', 'body_fat_mass', 'body_fat_percent', 'bmi', 'visceral_fat_level', 'basal_metabolic_rate']) {
      expect(CAMPOS_INBODY_CHAVES).toContain(k);
    }
  });

  it('o rótulo de exame "ID" não é usado como identidade da pessoa', () => {
    expect(campoDoNome('id')).toBe('exam_label');
    expect(chaveDoExame(PESSOA, '2026-03-10 09:30')).not.toMatch(/100326/);
  });
});

describe('mapeamento de cabeçalhos', () => {
  it('ordem das colunas trocada: acha pelo nome, não pela posição', () => {
    const invertidos = [...CABECALHOS_BALANCA].reverse();
    const direto = mapearCabecalhos(CABECALHOS_BALANCA).porCampo;
    const invertido = mapearCabecalhos(invertidos).porCampo;
    for (const campo of CAMPOS_INBODY_CHAVES) {
      if (direto[campo] === undefined) continue;
      expect(invertidos[invertido[campo]]).toBe(CABECALHOS_BALANCA[direto[campo]]);
    }
  });

  it('coluna extra desconhecida fica em colunasNaoReconhecidas e não quebra a leitura', () => {
    const cab = [...CABECALHOS_BALANCA, 'Coluna Nova Da Versao 9'];
    const mapa = mapearCabecalhos(cab);
    expect(mapa.colunasNaoReconhecidas).toEqual(['Coluna Nova Da Versao 9']);
    expect(mapa.camposAusentes).toEqual([]);
  });

  it('coluna faltando: o campo vai para camposAusentes e a importação segue', () => {
    const sem = CABECALHOS_BALANCA.filter((h) => h !== '30. SMM (Skeletal Muscle Mass)');
    const mapa = mapearCabecalhos(sem);
    expect(mapa.camposAusentes).toEqual(['skeletal_muscle_mass']);
    const r = montarImportacao({ headers: sem, rows: [{ linha: 2, celulas: sem.map((h) => (h === '14. Test Date / Time' ? '2026.03.10. 09:30' : null)) }] }, { pessoaId: PESSOA });
    expect(r.bloqueada).toBe(false);
    expect(r.exames).toHaveLength(1);
    expect(r.exames[0].valores).not.toHaveProperty('skeletal_muscle_mass');
  });

  it('cabeçalho renomeado via configuração (sobrescrita) é usado no lugar do padrão', () => {
    const cab = CABECALHOS_BALANCA.map((h) => (h === '15. Weight' ? 'Peso (kg)' : h));
    const semSobrescrita = mapearCabecalhos(cab);
    expect(semSobrescrita.camposAusentes).toContain('weight');
    const comSobrescrita = mapearCabecalhos(cab, { weight: 'Peso (kg)' });
    expect(comSobrescrita.porCampo.weight).toBe(cab.indexOf('Peso (kg)'));
    expect(comSobrescrita.camposAusentes).not.toContain('weight');
  });

  it('sobrescrita que não existe na planilha cai no nome padrão e avisa', () => {
    const mapa = mapearCabecalhos(CABECALHOS_BALANCA, { weight: 'Peso Que Nao Existe' });
    expect(mapa.porCampo.weight).toBe(CABECALHOS_BALANCA.indexOf('15. Weight'));
    expect(mapa.avisos.some((a) => a.includes('não está na planilha'))).toBe(true);
  });

  it('sobrescrita com campo fora do catálogo é ignorada com aviso', () => {
    const mapa = mapearCabecalhos(CABECALHOS_BALANCA, { campo_inventado: 'Weight' });
    expect(mapa.avisos.some((a) => a.includes('desconhecido'))).toBe(true);
    expect(mapa.porCampo).not.toHaveProperty('campo_inventado');
  });

  it('a mesma coluna configurada para dois campos: o segundo usa o nome padrão', () => {
    const mapa = mapearCabecalhos(CABECALHOS_BALANCA, { weight: 'Protein', protein: 'Protein' });
    expect(mapa.porCampo.weight).toBe(CABECALHOS_BALANCA.indexOf('21. Protein'));
    expect(mapa.porCampo).not.toHaveProperty('protein');
    expect(mapa.avisos.some((a) => a.includes('dois campos'))).toBe(true);
  });

  it('cabeçalho repetido usa a primeira coluna e avisa', () => {
    const cab = [...CABECALHOS_BALANCA, '15. Weight'];
    const mapa = mapearCabecalhos(cab);
    expect(mapa.porCampo.weight).toBe(CABECALHOS_BALANCA.indexOf('15. Weight'));
    expect(mapa.avisos.some((a) => a.includes('repetido'))).toBe(true);
  });
});

describe('conversão de valores', () => {
  it('vírgula decimal e unidade no fim: "70,5 kg" vira 70.5', () => {
    expect(converterValor('numero', '70,5 kg')).toEqual({ ok: true, valor: 70.5 });
    expect(converterValor('numero', '25,3%')).toEqual({ ok: true, valor: 25.3 });
  });

  it('ponto como milhar com vírgula decimal: "1.234,5" vira 1234.5', () => {
    expect(converterValor('numero', '1.234,5')).toEqual({ ok: true, valor: 1234.5 });
  });

  it('número com ponto decimal ou inteiro', () => {
    expect(converterValor('numero', '72.4')).toEqual({ ok: true, valor: 72.4 });
    expect(converterValor('numero', 1380)).toEqual({ ok: true, valor: 1380 });
  });

  it('"-" e vazio viram null (sem erro)', () => {
    expect(converterValor('numero', '-')).toEqual({ ok: true, valor: null });
    expect(converterValor('numero', '  ')).toEqual({ ok: true, valor: null });
    expect(converterValor('numero', null)).toEqual({ ok: true, valor: null });
  });

  it('nível: "Level 7" vira 7 e número puro também', () => {
    expect(converterValor('nivel', 'Level 7')).toEqual({ ok: true, valor: 7 });
    expect(converterValor('nivel', '5')).toEqual({ ok: true, valor: 5 });
  });

  it('número com texto que não é número é recusado (sem devolver o valor)', () => {
    const r = converterValor('numero', 'abc');
    expect(r).toEqual({ ok: false });
  });

  it('data YYYY.MM.DD. com e sem hora', () => {
    expect(converterValor('data', '2026.03.10.')).toEqual({ ok: true, valor: '2026-03-10' });
    expect(converterValor('data', '2026.03.10. 09:30')).toEqual({ ok: true, valor: '2026-03-10 09:30' });
    expect(converterValor('data', '10/03/2026 9:05')).toEqual({ ok: true, valor: '2026-03-10 09:05' });
  });

  it('data que não existe no calendário é recusada (2026.02.30)', () => {
    expect(converterValor('data', '2026.02.30.')).toEqual({ ok: false });
    expect(converterValor('data', '2026.03.10. 25:00')).toEqual({ ok: false });
  });

  it('data como número de série do Excel é convertida', () => {
    // 46091 = 2026-03-10 (dias desde 1899-12-30).
    expect(converterValor('data', 46091)).toEqual({ ok: true, valor: '2026-03-10' });
  });

  it('texto vira texto aparado', () => {
    expect(converterValor('texto', '  Feminino ')).toEqual({ ok: true, valor: 'Feminino' });
  });
});

describe('montagem da importação', () => {
  it('converte o exame fictício completo (vírgula, nível, data e vazios)', () => {
    const r = importar(planilhaBalanca([EXAME_FICTICIO]));
    expect(r.bloqueada).toBe(false);
    expect(r.exames).toHaveLength(1);
    const e = r.exames[0];
    expect(e.data).toBe('2026-03-10 09:30');
    expect(e.valores.weight).toBe(68.4);
    expect(e.valores.visceral_fat_level).toBe(7);
    expect(e.valores.basal_metabolic_rate).toBe(1380);
    expect(e.valores.skeletal_muscle_mass).toBe(25.1);
    expect(e.valores.bmi).toBe(23.1);
    expect(e.valores.total_body_water).toBeNull();
    expect(e.rotuloExame).toBe('100326-1');
    expect(e.linha).toBe(2);
  });

  it('não guarda o nome nem a data de nascimento como dado do exame', () => {
    const r = importar(planilhaBalanca([EXAME_FICTICIO]));
    expect(r.exames[0].valores).not.toHaveProperty('name');
    expect(r.exames[0].valores).not.toHaveProperty('birth_date');
  });

  it('valor inválido em campo opcional fica vazio e gera aviso sem mostrar o valor', () => {
    const r = importar(planilhaBalanca([linhaFicticia({ '14. Test Date / Time': '2026.03.10.', '15. Weight': 'pesou muito' })]));
    expect(r.exames).toHaveLength(1);
    expect(r.exames[0].valores.weight).toBeNull();
    const aviso = r.avisos.find((a) => a.includes('Peso'));
    expect(aviso).toBeTruthy();
    expect(aviso).not.toContain('pesou muito');
  });

  it('data inválida vai para linhasComErro sem mostrar o valor no motivo', () => {
    const r = importar(planilhaBalanca([linhaFicticia({ '14. Test Date / Time': '2026.02.30. 10:00', '15. Weight': 70 })]));
    expect(r.exames).toEqual([]);
    expect(r.linhasComErro).toEqual([{ linha: 2, motivo: 'data e hora do exame ausentes ou inválidas' }]);
    expect(JSON.stringify(r)).not.toContain('2026.02.30');
  });

  it('linha sem data vai para linhasComErro e as outras continuam', () => {
    const r = importar(planilhaBalanca([
      linhaFicticia({ '15. Weight': 70 }),
      linhaFicticia({ '14. Test Date / Time': '2026.04.01. 08:00', '15. Weight': 71 }),
    ]));
    expect(r.linhasComErro.map((x) => x.linha)).toEqual([2]);
    expect(r.exames.map((x) => x.linha)).toEqual([3]);
  });

  it('duplicidade dentro do arquivo: a mesma pessoa e data aparece uma vez, com aviso', () => {
    const r = importar(planilhaBalanca([EXAME_FICTICIO, EXAME_FICTICIO]));
    expect(r.exames).toHaveLength(1);
    expect(r.avisos.some((a) => a.includes('repete') && a.includes('linha 2'))).toBe(true);
  });

  it('o ID (rótulo) não muda a chave: mesmo exame com outro ID é duplicado', () => {
    const r = importar(planilhaBalanca([
      { ...EXAME_FICTICIO, '2. ID': 'AAAA-1' },
      { ...EXAME_FICTICIO, '2. ID': 'BBBB-2' },
    ]));
    expect(r.exames).toHaveLength(1);
  });

  it('planilha vazia (só cabeçalho) não é bloqueada e devolve zero exames', () => {
    const r = importar(planilhaBalanca([]));
    expect(r.bloqueada).toBe(false);
    expect(r.exames).toEqual([]);
    expect(r.linhasComErro).toEqual([]);
  });

  it('arquivo inválido (não zip) aparece como erro de leitura, nunca como importação', () => {
    expect(() => importar(Buffer.from('não é planilha'))).toThrow(/Arquivo inválido/);
  });

  it('sem aluno escolhido: bloqueia a importação', () => {
    const r = montarImportacao(lerXlsx(planilhaBalanca([EXAME_FICTICIO])), {});
    expect(r.bloqueada).toBe(true);
    expect(r.exames).toEqual([]);
  });

  it('aba errada (sem colunas da balança) é bloqueada com mensagem clara', () => {
    const buf = montarXlsx([{ nome: 'Plan1', linhas: [['Produto', 'Preço'], ['Caneca', 10]] }]);
    const r = importar(buf);
    expect(r.bloqueada).toBe(true);
    expect(r.motivoBloqueio).toMatch(/Nenhuma coluna da balança/);
    expect(r.exames).toEqual([]);
  });

  it('aba InBody ao lado de outra aba: importa a InBody', () => {
    const cab = CABECALHOS_BALANCA.slice();
    const buf = montarXlsx([
      { nome: 'Resumo', linhas: [['Total'], [3]] },
      { nome: 'InBody', linhas: [cab, linhaFicticia(EXAME_FICTICIO)] },
    ]);
    const r = importar(buf);
    expect(r.bloqueada).toBe(false);
    expect(r.exames).toHaveLength(1);
  });

  it('planilha sem a coluna da data é bloqueada', () => {
    const sem = CABECALHOS_BALANCA.filter((h) => h !== '14. Test Date / Time');
    const r = montarImportacao({ headers: sem, rows: [] }, { pessoaId: PESSOA });
    expect(r.bloqueada).toBe(true);
    expect(r.motivoBloqueio).toMatch(/Test Date \/ Time/);
  });

  it('planilha com mais de um aluno é bloqueada', () => {
    const r = importar(planilhaBalanca([
      { ...EXAME_FICTICIO, '1. Name': 'Pessoa A Ficticia' },
      { ...EXAME_FICTICIO, '1. Name': 'Pessoa B Ficticia', '14. Test Date / Time': '2026.03.11. 09:30' },
    ]));
    expect(r.bloqueada).toBe(true);
    expect(r.exames).toEqual([]);
  });

  it('nomes iguais com acento diferente contam como a mesma pessoa', () => {
    const r = importar(planilhaBalanca([
      { ...EXAME_FICTICIO, '1. Name': 'Joao Ficticio' },
      { ...EXAME_FICTICIO, '1. Name': 'João Fictício', '14. Test Date / Time': '2026.03.11. 09:30' },
    ]));
    expect(r.bloqueada).toBe(false);
    expect(r.exames).toHaveLength(2);
  });

  it('colunas desconhecidas aparecem na resposta', () => {
    const cab = [...CABECALHOS_BALANCA, 'Campo Novo'];
    const buf = montarXlsx([{ nome: 'InBody', linhas: [cab, [...linhaFicticia(EXAME_FICTICIO), 'x']] }]);
    const r = importar(buf);
    expect(r.colunasNaoReconhecidas).toEqual(['Campo Novo']);
    expect(r.exames).toHaveLength(1);
  });

  it('a mesma planilha reimportada não duplica nada (separarJaImportados)', () => {
    const primeira = importar(planilhaBalanca([EXAME_FICTICIO, linhaFicticia({ ...EXAME_FICTICIO, '14. Test Date / Time': '2026.03.20. 10:00' })]));
    const chaves = primeira.exames.map((e) => e.chave);
    const segunda = importar(planilhaBalanca([EXAME_FICTICIO, linhaFicticia({ ...EXAME_FICTICIO, '14. Test Date / Time': '2026.03.20. 10:00' })]));
    const { novos, repetidos } = separarJaImportados(segunda.exames, chaves);
    expect(novos).toEqual([]);
    expect(repetidos).toHaveLength(2);
  });

  it('exame novo numa reimportação é separado dos antigos', () => {
    const antigos = importar(planilhaBalanca([EXAME_FICTICIO]));
    const nova = importar(planilhaBalanca([EXAME_FICTICIO, linhaFicticia({ ...EXAME_FICTICIO, '14. Test Date / Time': '2026.05.01. 07:45' })]));
    const { novos, repetidos } = separarJaImportados(nova.exames, antigos.exames.map((e) => e.chave));
    expect(repetidos).toHaveLength(1);
    expect(novos.map((e) => e.data)).toEqual(['2026-05-01 07:45']);
  });

  it('duas pessoas diferentes com a mesma data entram como exames distintos (chave tem a pessoa)', () => {
    const a = montarImportacao(lerXlsx(planilhaBalanca([EXAME_FICTICIO])), { pessoaId: 1 });
    const b = montarImportacao(lerXlsx(planilhaBalanca([EXAME_FICTICIO])), { pessoaId: 2 });
    expect(a.exames[0].chave).not.toBe(b.exames[0].chave);
  });

  it('a configuração (sobrescrita) do mapeamento entra na importação de ponta a ponta', () => {
    const cab = CABECALHOS_BALANCA.map((h) => (h === '15. Weight' ? 'Peso (kg)' : h));
    const buf = montarXlsx([{ nome: 'InBody', linhas: [cab, linhaFicticia({ ...EXAME_FICTICIO, '15. Weight': 66.2 })] }]);
    const semConfig = importar(buf);
    expect(semConfig.exames[0].valores.weight).toBeUndefined();
    const comConfig = importar(buf, { sobrescritas: { weight: 'Peso (kg)' } });
    expect(comConfig.exames[0].valores.weight).toBe(66.2);
  });
});

describe('configuração do mapeamento em /nutritionist/settings', () => {
  let db;
  let nutri;
  beforeAll(() => {
    db = openDb(':memory:');
    auth.createUser(db, { username: 'nutri', password: 'cafe-da-manha-2026', name: 'Nutri Ficticia', roleCode: 'nutritionist' });
    nutri = { id: db.prepare('SELECT id FROM users WHERE username = ?').get('nutri').id };
  });

  it('padrão: test_date com "Test Date / Time" e os demais em branco (contrato da tela)', () => {
    const cols = readNutritionistSettings(db, nutri.id).inbody.columns;
    expect(cols.test_date).toBe('Test Date / Time');
    expect(cols.weight).toBe('');
    expect(Object.keys(cols)).toHaveLength(8);
    expect(sobrescritasDaBalanca(db, nutri.id)).toEqual({ test_date: 'Test Date / Time' });
  });

  it('grava o cabeçalho do peso e o motor passa a usá-lo', () => {
    const r = saveNutritionistSection(db, nutri, 'inbody', { columns: { weight: 'Peso (kg)' } });
    expect(r.inbody.columns.weight).toBe('Peso (kg)');
    expect(sobrescritasDaBalanca(db, nutri.id).weight).toBe('Peso (kg)');
  });

  it('campo fora do catálogo é recusado (422)', () => {
    let erro = null;
    try { saveNutritionistSection(db, nutri, 'inbody', { columns: { peso_inventado: 'X' } }); } catch (e) { erro = e; }
    expect(erro?.status).toBe(422);
  });

  it('campo do catálogo fora da tela (limite inferior do BMR) é aceito na validação; campo inventado não', () => {
    expect(validateSection('inbody', { columns: { basal_metabolic_rate_limite_inferior: 'Lower Limit (BMR Normal Range)' } }).errors).toEqual({});
    expect(validateSection('inbody', { columns: { campo_inventado: 'X' } }).errors).toHaveProperty('columns');
  });

  it('duas colunas com o mesmo nome são recusadas (não dá para ler um dado em dois campos)', () => {
    let erro = null;
    try { saveNutritionistSection(db, nutri, 'inbody', { columns: { weight: 'Test Date / Time' } }); } catch (e) { erro = e; }
    expect(erro?.status).toBe(422);
    expect(erro?.extra.errors.columns).toMatch(/mesmo nome/);
  });

  it('nome de coluna só com pontuação é recusado', () => {
    let erro = null;
    try { saveNutritionistSection(db, nutri, 'inbody', { columns: { weight: '--- ..' } }); } catch (e) { erro = e; }
    expect(erro?.status).toBe(422);
  });

  it('coluna vazia volta ao nome padrão do catálogo', () => {
    saveNutritionistSection(db, nutri, 'inbody', { columns: { weight: '' } });
    expect(sobrescritasDaBalanca(db, nutri.id)).toEqual({ test_date: 'Test Date / Time' });
    const cab = CABECALHOS_BALANCA.slice();
    const mapa = mapearCabecalhos(cab, sobrescritasDaBalanca(db, nutri.id));
    expect(mapa.porCampo.weight).toBe(cab.indexOf('15. Weight'));
  });
});
