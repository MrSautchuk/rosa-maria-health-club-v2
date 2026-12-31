// Aniversariantes no front (controle de aniversário, decisão de 31/12/2026): textos, rótulos de dia e o link
// do botão Parabéns pelo WhatsApp. Funções puras, sem DOM: testadas em tests/aniversarios-front.test.js.
import { calcularIdade } from './portal-nutri-formato.js';

const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const NOME_PADRAO = 'aluno(a)';

/** Primeiro nome para a mensagem: "  Ana Paula Souza " -> "Ana". Sem nome, usa o texto neutro. */
export function primeiroNome(nomeCompleto) {
  return String(nomeCompleto ?? '').trim().split(/\s+/)[0] || NOME_PADRAO;
}

/** Dia e mês de uma data ISO: "1990-03-15" -> "15/03". Corta a string, sem new Date(), para o fuso não trocar o dia. */
export function diaEMes(dataISO) {
  const partes = DATA_ISO.exec(String(dataISO ?? ''));
  return partes ? `${partes[3]}/${partes[2]}` : '';
}

/** Rótulo do dia do aniversário: "Hoje", "Amanhã" ou "Em N dias". */
export function rotuloDia(diasAte) {
  if (diasAte === 0) return 'Hoje';
  if (diasAte === 1) return 'Amanhã';
  return `Em ${diasAte} dias`;
}

/** Idade que a pessoa faz no aniversário: "Faz 36 anos" ou "Faz 1 ano". */
export function textoIdadeQueFaz(idade) {
  return idade === 1 ? 'Faz 1 ano' : `Faz ${idade} anos`;
}

/** Idade atual para a ficha: "35 anos", "1 ano" ou "não informada" (sem data ou com data no futuro). */
export function textoDaIdade(dataNascimento, hoje) {
  const idade = calcularIdade(dataNascimento, hoje);
  if (idade === null) return 'não informada';
  return idade === 1 ? '1 ano' : `${idade} anos`;
}

/**
 * Telefone no formato do wa.me: só dígitos, com DDI 55 quando falta.
 * Com DDD (10 ou 11 dígitos) ganha 55; com DDI (começa com "+" ou tem de 12 a 15 dígitos) fica como está.
 * Não olha o código de área: "(55) 99999-9999" também ganha 55 na frente (DDD 55 é o RS).
 * Sem DDD ou incompleto devolve '' (o link abre a lista de contatos do WhatsApp).
 */
export function numeroWhatsApp(telefone) {
  const texto = String(telefone ?? '').trim();
  const digitos = texto.replace(/\D/g, '');
  if (texto.startsWith('+') && digitos.length >= 12 && digitos.length <= 15) return digitos;
  const semZeros = digitos.replace(/^0+/, '');
  if (semZeros.length === 10 || semZeros.length === 11) return `55${semZeros}`;
  if (semZeros.length >= 12 && semZeros.length <= 15) return semZeros;
  return '';
}

/** Mensagem de parabéns. O texto foi aprovado pelo Allan e está no bloco T-37 de docs/design/textos-da-interface.md. */
export function textoParabens(nomeCompleto) {
  return `Parabéns, ${primeiroNome(nomeCompleto)}! Hoje é seu dia. A equipe da Rosa Maria Health Club deseja muita saúde e alegria! 🎉`;
}

/**
 * Link do botão Parabéns. Sem nenhum dígito no telefone devolve null e o botão não aparece (T-37).
 * Telefone sem DDD abre o WhatsApp sem destinatário, para a personal escolher o contato.
 */
export function linkParabens(telefone, nomeCompleto) {
  if (!String(telefone ?? '').replace(/\D/g, '')) return null;
  const numero = numeroWhatsApp(telefone);
  return `https://wa.me/${numero}?text=${encodeURIComponent(textoParabens(nomeCompleto))}`;
}
