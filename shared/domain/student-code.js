// Código interno do aluno (decisão D4 do portal da nutricionista, 31/12/2026): "RM-" + número com 4 dígitos
// no mínimo (RM-0001, RM-0002...). Função pura: usada pelo servidor e pela migração. Sem CPF.

/** Monta o código a partir do número. 7 vira "RM-0007"; 10000 vira "RM-10000". */
export function formatInternalCode(number) {
  return `RM-${String(number).padStart(4, '0')}`;
}

/** Só o número do código: "RM-0007" -> 7. Devolve NaN se o texto não for um código. */
export function internalCodeNumber(code) {
  return /^RM-\d+$/.test(String(code ?? '')) ? Number(String(code).slice(3)) : NaN;
}
