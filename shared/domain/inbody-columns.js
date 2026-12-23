// Catálogo das colunas da planilha da balança InBody (LookinBody 120). O motor acha cada dado pelo NOME
// do cabeçalho (linha 1), nunca pela posição. Cada campo canônico tem os nomes (aliases) que a exportação
// pode usar, já normalizados. Nomes sem dado útil para a Evolução entram em IGNORADOS: são reconhecidos
// (não viram "coluna desconhecida") e nunca são importados (dados pessoais de contato e endereço, por exemplo).
// Função pura: sem acesso a banco, arquivo ou rede.

export const TIPOS = Object.freeze({ NUMERO: 'numero', NIVEL: 'nivel', DATA: 'data', TEXTO: 'texto' });

/**
 * Normaliza o nome de uma coluna: minúsculas, sem acento, sem numeração inicial ("14. "),
 * "%" vira a palavra "percent" (senão "FFM%" e "FFM" colidiriam) e pontuação vira espaço.
 */
export function normalizarNomeColuna(nome) {
  if (typeof nome !== 'string') return '';
  return nome
    .replace(/^\s*\d+\s*\.\s*/, '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/%/g, ' percent ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Métricas com faixa normal. "cabecalho" é o nome da coluna do exame; "curta" é o código usado nos limites
// ("Lower Limit (TBW Normal Range)").
const METRICAS = [
  { campo: 'weight', cabecalho: 'Weight', curta: 'Weight', rotulo: 'Peso', unidade: 'kg' },
  { campo: 'total_body_water', cabecalho: 'TBW (Total Body Water)', curta: 'TBW', rotulo: 'Água corporal total', unidade: 'L' },
  { campo: 'protein', cabecalho: 'Protein', curta: 'Protein', rotulo: 'Proteína', unidade: 'kg' },
  { campo: 'minerals', cabecalho: 'Minerals', curta: 'Minerals', rotulo: 'Minerais', unidade: 'kg' },
  { campo: 'body_fat_mass', cabecalho: 'BFM (Body Fat Mass)', curta: 'BFM', rotulo: 'Massa de gordura', unidade: 'kg' },
  { campo: 'skeletal_muscle_mass', cabecalho: 'SMM (Skeletal Muscle Mass)', curta: 'SMM', rotulo: 'Massa muscular esquelética', unidade: 'kg' },
  { campo: 'bmi', cabecalho: 'BMI (Body Mass Index)', curta: 'BMI', rotulo: 'IMC', unidade: 'kg/m²' },
  { campo: 'body_fat_percent', cabecalho: 'PBF (Percent Body Fat)', curta: 'PBF', rotulo: 'Percentual de gordura', unidade: '%' },
  { campo: 'whr', cabecalho: 'WHR (Waist-Hip Ratio)', curta: 'WHR', rotulo: 'Relação cintura-quadril', unidade: '' },
  { campo: 'obesity_degree', cabecalho: 'Obesity Degree', curta: 'Obesity Degree', rotulo: 'Grau de obesidade', unidade: '%' },
  { campo: 'basal_metabolic_rate', cabecalho: 'BMR (Basal Metabolic Rate)', curta: 'BMR', rotulo: 'Taxa metabólica basal', unidade: 'kcal' },
];

// Segmentos corporais da análise segmentar (sigla da planilha e nome em inglês).
const SEGMENTOS = [
  { sigla: 'RA', nome: 'Right Arm', chave: 'right_arm' },
  { sigla: 'LA', nome: 'Left Arm', chave: 'left_arm' },
  { sigla: 'TR', nome: 'Trunk', chave: 'trunk' },
  { sigla: 'RL', nome: 'Right Leg', chave: 'right_leg' },
  { sigla: 'LL', nome: 'Left Leg', chave: 'left_leg' },
];

const campoBase = (rotulo, tipo, unidade, aliases) => ({ rotulo, tipo, unidade, aliases });

const CAMPOS_MAPA = {
  // Exame e pessoa (a pessoa vem do aluno escolhido na importação; o nome só confere a planilha).
  test_date: campoBase('Data e hora do exame', TIPOS.DATA, '', ['Test Date / Time']),
  exam_label: campoBase('Rótulo do exame (digitado à mão)', TIPOS.TEXTO, '', ['ID']),
  name: campoBase('Nome na planilha (só para conferência)', TIPOS.TEXTO, '', ['Name']),
  birth_date: campoBase('Data de nascimento', TIPOS.DATA, '', ['Date of Birth']),
  gender: campoBase('Sexo', TIPOS.TEXTO, '', ['Gender']),
  age: campoBase('Idade', TIPOS.NUMERO, 'anos', ['Age']),
  height: campoBase('Altura', TIPOS.NUMERO, 'cm', ['Height']),
  inbody_type: campoBase('Tipo do exame InBody', TIPOS.TEXTO, '', ['InBody Type']),
  // Pontuações e controles da balança.
  inbody_score: campoBase('Escore InBody', TIPOS.NUMERO, 'pontos', ['InBody Score']),
  target_weight: campoBase('Peso alvo', TIPOS.NUMERO, 'kg', ['Target Weight']),
  weight_control: campoBase('Controle de peso', TIPOS.NUMERO, 'kg', ['Weight Control']),
  bfm_control: campoBase('Controle de gordura', TIPOS.NUMERO, 'kg', ['BFM Control']),
  ffm_control: campoBase('Controle de massa livre de gordura', TIPOS.NUMERO, 'kg', ['FFM Control']),
  visceral_fat_level: campoBase('Gordura visceral (nível)', TIPOS.NIVEL, 'nível', ['VFL (Visceral Fat Level)']),
};

// Métricas com faixa normal (valor e limites).
for (const m of METRICAS) {
  CAMPOS_MAPA[m.campo] = campoBase(m.rotulo, TIPOS.NUMERO, m.unidade, [m.cabecalho]);
  CAMPOS_MAPA[`${m.campo}_limite_inferior`] = campoBase(`${m.rotulo}: limite inferior`, TIPOS.NUMERO, m.unidade, [`Lower Limit (${m.curta} Normal Range)`]);
  CAMPOS_MAPA[`${m.campo}_limite_superior`] = campoBase(`${m.rotulo}: limite superior`, TIPOS.NUMERO, m.unidade, [`Upper Limit (${m.curta} Normal Range)`]);
}

// Análise segmentar: massa livre de gordura e de gordura por segmento, e impedância em 20 e 100 kHz.
for (const seg of SEGMENTOS) {
  CAMPOS_MAPA[`ffm_${seg.chave}`] = campoBase(`Massa livre de gordura: ${seg.nome}`, TIPOS.NUMERO, 'kg', [`FFM of ${seg.nome}`]);
  CAMPOS_MAPA[`ffm_percent_${seg.chave}`] = campoBase(`Massa livre de gordura %: ${seg.nome}`, TIPOS.NUMERO, '%', [`FFM% of ${seg.nome}`]);
  CAMPOS_MAPA[`bfm_${seg.chave}`] = campoBase(`Gordura: ${seg.nome}`, TIPOS.NUMERO, 'kg', [`BFM of ${seg.nome}`]);
  CAMPOS_MAPA[`bfm_percent_${seg.chave}`] = campoBase(`Gordura %: ${seg.nome}`, TIPOS.NUMERO, '%', [`BFM% of ${seg.nome}`]);
  CAMPOS_MAPA[`impedance_20khz_${seg.chave}`] = campoBase(`Impedância 20 kHz: ${seg.nome}`, TIPOS.NUMERO, 'Ω', [`20kHz-${seg.sigla} Impedance`]);
  CAMPOS_MAPA[`impedance_100khz_${seg.chave}`] = campoBase(`Impedância 100 kHz: ${seg.nome}`, TIPOS.NUMERO, 'Ω', [`100kHz-${seg.sigla} Impedance`]);
}

// Reconhecidos mas não importados (contato, endereço, observações e dados médicos ficam fora da Evolução).
export const IGNORADOS = Object.freeze([
  'Mobile Number', 'Phone Number', 'Zip Code', 'Address', 'E-mail', 'Date of Registration',
  'Memo', 'Medical History', 'Group', 'Local ID',
]);

/** Campos importáveis: { campo: { rotulo, tipo, unidade, aliases } } com os aliases já normalizados. */
export const CAMPOS_INBODY = Object.freeze(Object.fromEntries(
  Object.entries(CAMPOS_MAPA).map(([campo, def]) => [campo, Object.freeze({
    campo,
    rotulo: def.rotulo,
    tipo: def.tipo,
    unidade: def.unidade,
    aliases: Object.freeze(def.aliases.map(normalizarNomeColuna)),
  })]),
));

export const CAMPOS_INBODY_CHAVES = Object.freeze(Object.keys(CAMPOS_INBODY));

// Mapa nome normalizado -> campo, e a lista dos reconhecidos sem importar. Um nome não pode servir a dois campos.
const MAPA_ALIAS = new Map();
for (const [campo, def] of Object.entries(CAMPOS_INBODY)) {
  for (const alias of def.aliases) {
    if (MAPA_ALIAS.has(alias)) throw new Error(`Alias de coluna repetido: ${alias}`);
    MAPA_ALIAS.set(alias, campo);
  }
}
const NOMES_IGNORADOS = new Set(IGNORADOS.map(normalizarNomeColuna));
for (const nome of NOMES_IGNORADOS) {
  if (MAPA_ALIAS.has(nome)) throw new Error(`Coluna ignorada também é campo: ${nome}`);
}

/** Campo canônico de um nome de coluna (já normalizado), ou null. */
export function campoDoNome(nomeNormalizado) {
  return MAPA_ALIAS.get(nomeNormalizado) ?? null;
}

/** Verdadeiro para colunas reconhecidas e de propósito ignoradas (não aparecem como "desconhecidas"). */
export function ehIgnorada(nomeNormalizado) {
  return NOMES_IGNORADOS.has(nomeNormalizado);
}
