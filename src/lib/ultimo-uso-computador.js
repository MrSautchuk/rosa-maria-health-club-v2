// Último uso no computador, guardado no localStorage (compartilhado entre as abas do navegador).
// Cada aba conta pelo próprio relógio e também por este carimbo: uma aba ociosa não encerra a sessão
// de outra aba que está em uso. Sem acesso ao armazenamento, devolve 0 (a aba conta só por si).
export const CHAVE_ULTIMO_USO = 'rm_ultimo_uso_computador_v1';

/** Grava o carimbo do último uso. Falha de armazenamento é ignorada. */
export function gravarUltimoUso(storage, agoraMs) {
  try {
    storage?.setItem(CHAVE_ULTIMO_USO, String(agoraMs));
  } catch {
    // sem gravação, cada aba conta só por si
  }
}

/** Lê o carimbo do último uso; 0 se não há valor válido. */
export function lerUltimoUso(storage) {
  try {
    const valor = Number(storage?.getItem(CHAVE_ULTIMO_USO));
    return Number.isFinite(valor) && valor > 0 ? valor : 0;
  } catch {
    return 0;
  }
}
