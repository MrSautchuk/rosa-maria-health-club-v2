// Motor de importação da planilha InBody (puro: recebe cabeçalhos e linhas já lidos, não acessa banco nem arquivo).
// Acha cada dado pelo nome da coluna (catálogo em inbody-columns.js), converte os valores (vírgula decimal,
// datas YYYY.MM.DD., "-" = vazio, "Level 7" = 7) e separa exames novos dos já importados.
// Chave anti-duplicidade: aluno + data/hora do exame. O "ID" da planilha é só rótulo e não entra na chave.
// Avisos e motivos de erro trazem linha, campo e motivo, nunca o valor da célula.
import {
  CAMPOS_INBODY,
  CAMPOS_INBODY_CHAVES,
  TIPOS,
  campoDoNome,
  ehIgnorada,
  normalizarNomeColuna,
} from './inbody-columns.js';

// Campos de identidade: lidos para conferência e não guardados como dado do exame.
const SO_IDENTIDADE = Object.freeze(['name', 'birth_date']);
const ROTULO_DO_EXAME = 'exam_label';
const CAMPO_DATA = 'test_date';

const vazio = (v) => v === null || v === undefined || (typeof v === 'string' && (v.trim() === '' || v.trim() === '-' || v.trim() === '—'));

/**
 * Relaciona cada campo canônico à posição da coluna. A sobrescrita (campo -> nome do cabeçalho, vinda das
 * configurações) vence o nome padrão. Se a sobrescrita não existir na planilha, usa o nome padrão e avisa.
 */
export function mapearCabecalhos(headers = [], sobrescritas = {}) {
  const normalizados = headers.map(normalizarNomeColuna);
  const primeira = new Map();
  normalizados.forEach((nome, i) => {
    if (nome && !primeira.has(nome)) primeira.set(nome, i);
  });
  const avisos = [];
  const porCampo = {};
  const usados = new Map();

  for (const [campo, rotuloConfigurado] of Object.entries(sobrescritas ?? {})) {
    if (!CAMPOS_INBODY[campo]) {
      avisos.push('mapeamento de campo desconhecido ignorado');
      continue;
    }
    const nome = normalizarNomeColuna(rotuloConfigurado);
    if (!nome) continue;
    const i = primeira.get(nome);
    if (i === undefined) {
      avisos.push(`coluna configurada para "${CAMPOS_INBODY[campo].rotulo}" não está na planilha; usei o nome padrão`);
    } else if (usados.has(i)) {
      avisos.push(`a mesma coluna foi configurada para dois campos; "${CAMPOS_INBODY[campo].rotulo}" ficou sem coluna`);
    } else {
      porCampo[campo] = i;
      usados.set(i, campo);
    }
  }

  for (const campo of CAMPOS_INBODY_CHAVES) {
    if (porCampo[campo] !== undefined) continue;
    for (const alias of CAMPOS_INBODY[campo].aliases) {
      const i = primeira.get(alias);
      if (i !== undefined && !usados.has(i)) {
        porCampo[campo] = i;
        usados.set(i, campo);
        break;
      }
    }
  }

  const contagem = new Map();
  normalizados.forEach((nome) => { if (nome) contagem.set(nome, (contagem.get(nome) ?? 0) + 1); });
  for (const [nome, n] of contagem) {
    if (n > 1 && campoDoNome(nome)) avisos.push(`cabeçalho repetido "${headers[primeira.get(nome)]}"; usei a primeira coluna`);
  }

  const colunasNaoReconhecidas = [];
  normalizados.forEach((nome, i) => {
    if (!nome || usados.has(i) || campoDoNome(nome) || ehIgnorada(nome)) return;
    colunasNaoReconhecidas.push(headers[i]);
  });

  const camposAusentes = CAMPOS_INBODY_CHAVES.filter((campo) => porCampo[campo] === undefined);
  return { porCampo, colunasNaoReconhecidas, camposAusentes, avisos };
}

const diaValido = (ano, mes, dia) => {
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
};

const fmtData = (ano, mes, dia) => `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
const fmtHora = (h, m) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

function dataDeSerial(serial) {
  if (!Number.isFinite(serial) || serial < 1 || serial >= 2958466) return null;
  const dias = Math.floor(serial);
  const minutos = Math.round((serial - dias) * 24 * 60);
  const d = new Date(Date.UTC(1899, 11, 30) + dias * 86400000);
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return { ano: d.getUTCFullYear(), mes: d.getUTCMonth() + 1, dia: d.getUTCDate(), hora: minutos > 0 ? { h, m } : null };
}

/** Número em texto: aceita vírgula ou ponto decimal, unidade no fim ("72,4 kg") e prefixo "Level"/"Nível" (nível). */
function numeroDeTexto(texto, nivel) {
  let s = texto.trim();
  if (nivel) s = s.replace(/^(?:level|nivel|nível)\s*/i, '');
  const m = /^([+-]?\d[\d.,]*)\s*[^\d\s]{0,6}$/.exec(s);
  if (!m) return null;
  let n = m[1];
  const temVirgula = n.includes(',');
  const temPonto = n.includes('.');
  if (temVirgula && temPonto) {
    const ultimo = n.lastIndexOf(',') > n.lastIndexOf('.') ? ',' : '.';
    const outro = ultimo === ',' ? '.' : ',';
    n = n.split(outro).join('');
    n = n.replace(',', '.');
  } else if (temVirgula) {
    if ((n.match(/,/g) ?? []).length > 1) return null;
    n = n.replace(',', '.');
  } else if (temPonto && (n.match(/\./g) ?? []).length > 1) {
    n = n.replace(/\./g, '');
  }
  if (!/^[+-]?\d+(\.\d+)?$/.test(n)) return null;
  const valor = Number(n);
  return Number.isFinite(valor) ? valor : null;
}

/**
 * Converte um valor da célula conforme o tipo do campo.
 * Devolve { ok: true, valor } (valor null quando vazio) ou { ok: false } sem dizer o valor.
 */
export function converterValor(tipo, bruto) {
  if (vazio(bruto)) return { ok: true, valor: null };
  if (tipo === TIPOS.TEXTO) return { ok: true, valor: String(bruto).trim() };
  if (tipo === TIPOS.NUMERO || tipo === TIPOS.NIVEL) {
    if (typeof bruto === 'number') return Number.isFinite(bruto) ? { ok: true, valor: bruto } : { ok: false };
    if (typeof bruto !== 'string') return { ok: false };
    const valor = numeroDeTexto(bruto, tipo === TIPOS.NIVEL);
    return valor === null ? { ok: false } : { ok: true, valor };
  }
  if (tipo === TIPOS.DATA) {
    if (typeof bruto === 'number') {
      const p = dataDeSerial(bruto);
      if (!p) return { ok: false };
      const data = fmtData(p.ano, p.mes, p.dia);
      return { ok: true, valor: p.hora ? `${data} ${fmtHora(p.hora.h, p.hora.m)}` : data };
    }
    if (typeof bruto !== 'string') return { ok: false };
    const t = bruto.trim();
    const iso = /^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})\.?(?:\s+(\d{1,2}):(\d{2})(?::\d{2})?)?$/.exec(t);
    const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::\d{2})?)?$/.exec(t);
    const p = iso
      ? { ano: +iso[1], mes: +iso[2], dia: +iso[3], h: iso[4], m: iso[5] }
      : br && { ano: +br[3], mes: +br[2], dia: +br[1], h: br[4], m: br[5] };
    if (!p || !diaValido(p.ano, p.mes, p.dia)) return { ok: false };
    const data = fmtData(p.ano, p.mes, p.dia);
    if (p.h === undefined) return { ok: true, valor: data };
    const h = +p.h;
    const m = +p.m;
    if (h > 23 || m > 59) return { ok: false };
    return { ok: true, valor: `${data} ${fmtHora(h, m)}` };
  }
  return { ok: false };
}

/** Chave anti-duplicidade: aluno + data/hora do exame. */
export const chaveDoExame = (pessoaId, dataExame) => `${String(pessoaId)}|${dataExame}`;

/**
 * Monta a importação a partir dos cabeçalhos e linhas já lidos (saída de lerXlsx).
 * Opções: pessoaId (aluno escolhido na tela; obrigatório) e sobrescritas (campo -> nome do cabeçalho).
 * Devolve { bloqueada, motivoBloqueio, exames, colunasNaoReconhecidas, camposAusentes, avisos, linhasComErro }.
 */
export function montarImportacao({ headers = [], rows = [] } = {}, { pessoaId, sobrescritas = {} } = {}) {
  const base = {
    bloqueada: false,
    motivoBloqueio: null,
    exames: [],
    colunasNaoReconhecidas: [],
    camposAusentes: [],
    avisos: [],
    linhasComErro: [],
  };
  const bloqueia = (motivo, extra = {}) => ({ ...base, ...extra, bloqueada: true, motivoBloqueio: motivo });

  if (pessoaId === undefined || pessoaId === null || pessoaId === '') {
    return bloqueia('Escolha o aluno antes de importar a planilha.');
  }
  const mapa = mapearCabecalhos(headers, sobrescritas);
  const { porCampo } = mapa;
  const comMapa = { ...base, colunasNaoReconhecidas: mapa.colunasNaoReconhecidas, camposAusentes: mapa.camposAusentes, avisos: [...mapa.avisos] };

  if (Object.keys(porCampo).length === 0) {
    return bloqueia('Nenhuma coluna da balança foi reconhecida. Confira se a aba é a da balança InBody.', comMapa);
  }
  if (porCampo[CAMPO_DATA] === undefined) {
    return bloqueia('A planilha não tem a coluna da data e hora do exame (Test Date / Time).', comMapa);
  }

  const nomesVistos = new Set();
  const colunaNome = porCampo.name;
  const linhasDados = rows.filter((r) => Array.isArray(r.celulas));
  if (colunaNome !== undefined) {
    for (const r of linhasDados) {
      const nome = normalizarNomeColuna(String(r.celulas[colunaNome] ?? ''));
      if (nome) nomesVistos.add(nome);
    }
    if (nomesVistos.size > 1) {
      return bloqueia('A planilha tem mais de um aluno. Separe um arquivo por aluno.', comMapa);
    }
  }

  const exames = [];
  const porChave = new Map();
  const linhasComErro = [];
  const avisos = [...comMapa.avisos];
  const campos = Object.keys(porCampo).filter((c) => !SO_IDENTIDADE.includes(c) && c !== CAMPO_DATA && c !== ROTULO_DO_EXAME);

  for (const r of linhasDados) {
    const celula = (campo) => r.celulas[porCampo[campo]];
    const linha = r.linha;
    const dataConv = converterValor(TIPOS.DATA, celula(CAMPO_DATA));
    if (!dataConv.ok || dataConv.valor === null) {
      linhasComErro.push({ linha, motivo: 'data e hora do exame ausentes ou inválidas' });
      continue;
    }
    const valores = {};
    for (const campo of campos) {
      const def = CAMPOS_INBODY[campo];
      const conv = converterValor(def.tipo, celula(campo));
      if (!conv.ok) {
        avisos.push(`linha ${linha}: valor inválido em "${def.rotulo}"; campo ficou vazio`);
        valores[campo] = null;
      } else {
        valores[campo] = conv.valor;
      }
    }
    const chave = chaveDoExame(pessoaId, dataConv.valor);
    if (porChave.has(chave)) {
      avisos.push(`linha ${linha} repete o exame da linha ${porChave.get(chave)}; ignorada`);
      continue;
    }
    porChave.set(chave, linha);
    const rotulo = porCampo[ROTULO_DO_EXAME] !== undefined ? celula(ROTULO_DO_EXAME) : null;
    exames.push({
      chave,
      linha,
      data: dataConv.valor,
      rotuloExame: vazio(rotulo) ? null : String(rotulo).trim(),
      valores,
    });
  }

  return { ...comMapa, avisos, exames, linhasComErro };
}

/**
 * Separa os exames que já estão no sistema (pelas chaves guardadas) dos novos.
 * Reimportar a mesma planilha não cria duplicado: tudo cai em "repetidos".
 */
export function separarJaImportados(exames = [], chavesExistentes = []) {
  const existentes = new Set(chavesExistentes);
  const novos = [];
  const repetidos = [];
  for (const e of exames) {
    (existentes.has(e.chave) ? repetidos : novos).push(e);
  }
  return { novos, repetidos };
}
