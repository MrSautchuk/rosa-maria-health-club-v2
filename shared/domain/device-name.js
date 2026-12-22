// Nome do celular (ADR-0011, CA-17.5, T-12.23 a T-12.25). Função pura: usada pelo servidor
// (registro e renomear) e pela tela. O celular manda só o tipo ("android" ou "iphone").
export const DEVICE_NAME_MAX = 30;
export const DEVICE_PLATFORMS = Object.freeze(['android', 'iphone']);

const BASE_NAME = Object.freeze({ android: 'Android', iphone: 'iPhone' });

// Comparação sem diferença de maiúsculas, como o usuário lê (pt-BR).
const key = (name) => String(name).toLocaleLowerCase('pt-BR');

/** Tira os espaços do começo e do fim. */
export function cleanName(raw) {
  return String(raw ?? '').trim();
}

/**
 * Nome automático: "Android" ou "iPhone"; se já houver um celular ativo com esse nome, " 2", " 3"...
 * @param {'android'|'iphone'} platform
 * @param {string[]} activeNames nomes dos celulares ativos
 * @returns {string}
 */
export function autoName(platform, activeNames = []) {
  const base = BASE_NAME[platform];
  if (!base) throw new Error(`Tipo de celular desconhecido: ${platform}`);
  const taken = new Set(activeNames.map(key));
  if (!taken.has(key(base))) return base;
  let n = 2;
  while (taken.has(key(`${base} ${n}`))) n += 1;
  return `${base} ${n}`;
}

/**
 * Confere o nome escolhido para o celular. 1 a 30 caracteres (como o usuário conta) e sem repetir
 * o nome de outro celular ativo.
 * @param {unknown} raw nome digitado (espaços das pontas não contam)
 * @param {string[]} otherActiveNames nomes dos outros celulares ativos (sem o próprio)
 * @returns {Record<string, string>} { name: mensagem } ou {} se válido
 */
export function validateName(raw, otherActiveNames = []) {
  const name = cleanName(raw);
  const e = {};
  if (!name) e.name = 'Escreva um nome para o celular.';
  else if ([...name].length > DEVICE_NAME_MAX) e.name = 'Use até 30 letras.';
  else if (otherActiveNames.some((other) => key(other) === key(name))) {
    e.name = 'Já existe um celular com este nome. Escolha outro.';
  }
  return e;
}
