// Resíduos do backup (M6): pastas "rosa-backup-*" que ficaram no diretório temporário quando o processo caiu
// no meio do backup (o normal é apagá-las no fim). Antes de cada backup, apaga as antigas deste usuário.
import fs from 'node:fs';
import path from 'node:path';

export const PREFIXO_RESIDUO = 'rosa-backup-';
export const IDADE_RESIDUO_MS = 24 * 60 * 60 * 1000;

/**
 * Apaga pastas de backup esquecidas em tmpDir. Só mexe em diretórios reais (não links) com o prefixo,
 * do mesmo usuário do processo (quando o sistema informa uid) e modificados há mais de idadeMaxMs.
 * Nunca lança erro: uma pasta que não der para apagar é pulada. Devolve os caminhos apagados.
 * @param {{ tmpDir: string, agora?: number, idadeMaxMs?: number, uid?: number|null }} opcoes
 */
export function limparResiduosDeBackup({
  tmpDir,
  agora = Date.now(),
  idadeMaxMs = IDADE_RESIDUO_MS,
  uid = typeof process.getuid === 'function' ? process.getuid() : null,
}) {
  const apagados = [];
  let nomes;
  try {
    nomes = fs.readdirSync(tmpDir);
  } catch {
    return apagados;
  }
  for (const nome of nomes) {
    if (!nome.startsWith(PREFIXO_RESIDUO)) continue;
    const caminho = path.join(tmpDir, nome);
    try {
      const info = fs.lstatSync(caminho);
      if (!info.isDirectory()) continue;
      if (uid !== null && info.uid !== uid) continue;
      if (agora - info.mtimeMs <= idadeMaxMs) continue;
      fs.rmSync(caminho, { recursive: true, force: true });
      apagados.push(caminho);
    } catch {
      // Outro processo pode estar mexendo nela: segue para a próxima.
    }
  }
  return apagados;
}
