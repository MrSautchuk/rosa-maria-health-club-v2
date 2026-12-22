#!/usr/bin/env bash
# Atualiza o Rosa Maria Health Club (versão nova) NO SERVIDOR da Oracle.
# Chamado pelo publicar.ps1 (que envia o pacote e este arquivo para /tmp/rosa-pacote).
#
# Quem roda este script é o usuário `ubuntu` (o que conecta por SSH, com sudo sem senha).
# A pasta do app é do usuário `rosa` (sistema, sem login, /home/rosa/app em 750) e o .env é 600:
# por isso tudo que mexe na pasta do app roda como `rosa` (função como_rosa).
#
# Uso:
#   bash atualizar.sh <pacote.tar.gz>                   atualização normal
#   bash atualizar.sh <pacote.tar.gz> --primeira-vez    primeira instalação (não inicia o serviço)
#   bash atualizar.sh --voltar                          volta para a release anterior
#
# Passos da atualização:
#   1. Confere o pacote e cria a release em releases/<data-hora> (como rosa).
#   2. npm ci --omit=dev (só dependências de produção, como rosa).
#   3. Copia o banco (VACUUM INTO) para data/backups-pre-deploy, sem parar o serviço.
#   4. Ensaio: sobe a release nova numa CÓPIA do banco (roda as migrações ali). Se falhar, para aqui.
#   5. Troca o link current e reinicia o serviço.
#   6. Confere /api/health local. Se falhar, volta sozinho para a release anterior.
#   7. Guarda só as 3 últimas releases e os 10 últimos backups pré-deploy.
#
# Não guarda senha. Não toca no MercadoFácil nem em outros serviços da máquina.
set -euo pipefail

BASE=/home/rosa/app
USUARIO_APP=rosa
SERVICO=rosa
NODE_BIN=/opt/node22/bin
NODE="$NODE_BIN/node"
PORTA_ENSAIO=3199
MANTER_RELEASES=3
MANTER_BACKUPS=10
DOMINIO=https://rosamaria.204.216.176.48.sslip.io

export PATH="$NODE_BIN:$PATH"
# Começa numa pasta que todos acessam (o diretório pessoal do ubuntu não é legível pelo rosa).
cd /tmp

log() { printf '[%s] %s\n' "$(date '+%d/%m %H:%M:%S')" "$*"; }
falha() { log "ERRO: $*"; exit 1; }

# Roda um comando como o usuário rosa (sem login). Sem subshell: o PID continua sendo o do sudo.
como_rosa() {
  sudo -n -H -u "$USUARIO_APP" env PATH="$NODE_BIN:/usr/local/bin:/usr/bin:/bin" "$@"
}

# Porta do app, lida do .env (o mesmo valor que o serviço usa). O .env só o rosa lê.
porta_app() {
  local p
  p=$(como_rosa grep -E '^PORT=' "$BASE/.env" 2>/dev/null | tail -n1 | cut -d= -f2- | tr -d '"' | tr -d "'") || true
  echo "${p:-3100}"
}

# Espera o /api/health responder "ok":true na porta dada. Uma tentativa por segundo.
espera_saude() {
  local porta="$1" limite="$2" i=0 corpo
  while true; do
    corpo=$(curl -fsS --max-time 3 "http://127.0.0.1:$porta/api/health" 2>/dev/null) || corpo=""
    case "$corpo" in
      *'"ok":true'*) return 0 ;;
    esac
    i=$((i + 1))
    [ "$i" -ge "$limite" ] && return 1
    sleep 1
  done
}

# Aponta current para a release dada (troca atômica do link, feita como rosa).
troca() {
  como_rosa ln -sfn "$1" "$BASE/current.tmp"
  como_rosa mv -Tf "$BASE/current.tmp" "$BASE/current"
}

reinicia() {
  sudo -n systemctl restart "$SERVICO"
}

# Roda a release nova numa cópia do banco, na porta de ensaio. Não toca no banco real.
ensaio() {
  local rel="$1" copia="$2" dir="$BASE/ensaio" pid ok=0
  como_rosa rm -rf "$dir"
  como_rosa mkdir -p "$dir/data"
  if [ -n "$copia" ]; then como_rosa cp "$copia" "$dir/data/rosamaria.db"; fi
  # O ensaio roda como rosa: lê o .env dele e grava o log só dentro da pasta de ensaio.
  sudo -n -H -u "$USUARIO_APP" env PATH="$NODE_BIN:/usr/local/bin:/usr/bin:/bin" bash -c '
    set -a
    . "$1/.env"
    set +a
    cd "$2"
    export DATA_DIR="$3/data" PORT="$4" HOST=127.0.0.1 NODE_ENV=production
    exec "$5" server/index.js >"$3/log.txt" 2>&1
  ' bash "$BASE" "$rel" "$dir" "$PORTA_ENSAIO" "$NODE" &
  pid=$!
  espera_saude "$PORTA_ENSAIO" 25 && ok=1 || true
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  if [ "$ok" -ne 1 ]; then
    log "Log do ensaio (últimas linhas):"
    como_rosa tail -n 30 "$dir/log.txt" || true
    return 1
  fi
  como_rosa rm -rf "$dir"
  return 0
}

# Apaga releases antigas (mantém as MANTER_RELEASES mais novas e a atual) e backups antigos.
poda() {
  como_rosa bash -s "$BASE" "$MANTER_RELEASES" "$MANTER_BACKUPS" <<'FIM'
base="$1"; manter="$2"; manter_backups="$3"
atual=$(basename "$(readlink -f "$base/current")")
ls -1 "$base/releases" 2>/dev/null | sort -r | tail -n +$((manter + 1)) | while read -r nome; do
  [ "$nome" = "$atual" ] || rm -rf "$base/releases/$nome"
done
ls -1t "$base"/data/backups-pre-deploy/*.db 2>/dev/null | tail -n +$((manter_backups + 1)) | xargs -r rm -f
exit 0
FIM
  return 0
}

# Release anterior à atual, pelo nome (data-hora): a imediatamente menor.
release_anterior() {
  como_rosa bash -s "$BASE" <<'FIM'
base="$1"
atual=$(basename "$(readlink -f "$base/current")")
nome=$(ls -1 "$base/releases" 2>/dev/null | sort | awk -v a="$atual" '$0 < a' | tail -n1)
[ -n "$nome" ] && echo "$base/releases/$nome"
exit 0
FIM
  return 0
}

voltar() {
  como_rosa test -L "$BASE/current" || falha "Não há versão atual para voltar."
  local anterior
  anterior=$(release_anterior)
  [ -n "$anterior" ] || falha "Não há release anterior guardada."
  log "Voltando para: $anterior"
  troca "$anterior"
  reinicia
  if espera_saude "$(porta_app)" 40; then
    log "Versão anterior no ar."
  else
    falha "A versão anterior não respondeu. Ver: sudo journalctl -u $SERVICO -n 80"
  fi
  log "Obs.: o banco NÃO foi revertido (as migrações são aditivas). Para restaurar um backup, ver LEIA-ME-DEPLOY.md."
}

atualizar() {
  local pacote="$1" primeira="$2" porta id rel anterior="" copia="" banco="$BASE/data/rosamaria.db"
  porta=$(porta_app)

  [ -f "$pacote" ] || falha "Pacote não encontrado: $pacote"
  como_rosa test -x "$NODE" || falha "Node 22 não encontrado em $NODE"
  como_rosa test -f "$BASE/.env" || falha "Falta $BASE/.env (ver LEIA-ME-DEPLOY.md)."
  if ! como_rosa test -f "$banco" && [ "$primeira" -ne 1 ]; then
    falha "O banco ainda não existe. Para a primeira instalação, use -PrimeiraVez no publicar.ps1."
  fi

  como_rosa mkdir -p "$BASE/releases" "$BASE/data/backups-pre-deploy"
  id=$(date +%Y%m%d-%H%M%S)
  rel="$BASE/releases/$id"
  como_rosa mkdir -p "$rel"
  como_rosa tar -xzf "$pacote" -C "$rel" || { como_rosa rm -rf "$rel"; falha "Não consegui abrir o pacote."; }
  como_rosa test -f "$rel/dist/index.html" && como_rosa test -f "$rel/server/index.js" && como_rosa test -f "$rel/ferramentas/backup-banco.mjs" \
    || { como_rosa rm -rf "$rel"; falha "Pacote incompleto (faltam dist, server ou ferramentas)."; }
  if como_rosa test -e "$rel/.env"; then como_rosa rm -rf "$rel"; falha "O pacote não pode conter .env."; fi

  log "Instalando dependências de produção (como rosa)..."
  como_rosa sh -c 'cd "$1" && npm ci --omit=dev --no-audit --no-fund' sh "$rel" \
    || { como_rosa rm -rf "$rel"; falha "npm ci falhou. Versão atual intacta."; }

  if como_rosa test -L "$BASE/current"; then anterior=$(como_rosa readlink -f "$BASE/current"); fi

  if como_rosa test -f "$banco"; then
    copia="$BASE/data/backups-pre-deploy/rosamaria-$id.db"
    como_rosa "$NODE" "$rel/ferramentas/backup-banco.mjs" "$banco" "$copia" \
      || { como_rosa rm -rf "$rel"; falha "Backup do banco falhou. Versão atual intacta."; }
    log "Backup pré-deploy: $copia"
  fi

  log "Ensaio da versão nova numa cópia do banco..."
  if ! ensaio "$rel" "$copia"; then
    como_rosa rm -rf "$rel"
    falha "O ensaio falhou. A versão atual continua no ar."
  fi
  log "Ensaio ok."

  if [ "$primeira" -eq 1 ] && ! como_rosa test -f "$banco"; then
    troca "$rel"
    log "Primeira instalação: versão instalada, serviço NÃO iniciado."
    log "Siga o LEIA-ME-DEPLOY.md: criar o primeiro usuário, marcar a inicialização e subir o serviço."
    poda
    rm -f "$pacote"
    return 0
  fi

  troca "$rel"
  reinicia
  if espera_saude "$porta" 40; then
    log "Versão $id no ar (porta $porta)."
  else
    log "A versão nova não respondeu. Voltando para a anterior."
    if [ -n "$anterior" ] && como_rosa test -d "$anterior"; then
      troca "$anterior"
      reinicia
      espera_saude "$porta" 40 && log "Versão anterior restaurada." || log "ATENÇÃO: a versão anterior também não respondeu."
    fi
    falha "Atualização revertida. Ver: sudo journalctl -u $SERVICO -n 80"
  fi

  if curl -fsS --max-time 15 "$DOMINIO/api/health" >/dev/null 2>&1; then
    log "Endereço público respondeu."
  else
    log "AVISO: o endereço público não respondeu (Caddy, DNS ou portas 80/443). O app local está ok."
  fi
  poda
  rm -f "$pacote"
  log "Concluído."
}

# Trava contra duas atualizações ao mesmo tempo (arquivo em /tmp, dono ubuntu).
exec 9>/tmp/rosa-atualizar.lock
flock -n 9 || falha "Outra atualização está em andamento."

case "${1:-}" in
  --voltar)
    voltar
    ;;
  ""|-h|--help)
    echo "Uso: bash atualizar.sh <pacote.tar.gz> [--primeira-vez] | bash atualizar.sh --voltar"
    exit 2
    ;;
  *)
    primeira=0
    [ "${2:-}" = "--primeira-vez" ] && primeira=1
    atualizar "$1" "$primeira"
    ;;
esac
