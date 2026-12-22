#!/usr/bin/env bash
# Atualiza o Rosa Maria Health Club (versão nova) NO SERVIDOR da Oracle.
# Chamado pelo publicar.ps1 (que envia o pacote e este arquivo para ~/rosa-v2/envio).
#
# Uso:
#   bash atualizar.sh <pacote.tar.gz>                   atualização normal
#   bash atualizar.sh <pacote.tar.gz> --primeira-vez    primeira instalação (não inicia o serviço)
#   bash atualizar.sh --voltar                          volta para a release anterior
#
# Passos da atualização:
#   1. Confere o pacote e cria a release em releases/<data-hora>.
#   2. npm ci --omit=dev (só dependências de produção).
#   3. Copia o banco (VACUUM INTO) para data/backups-pre-deploy, sem parar o serviço.
#   4. Ensaio: sobe a release nova numa CÓPIA do banco (roda as migrações ali). Se falhar, para aqui.
#   5. Troca o link current e reinicia o serviço.
#   6. Confere /api/health local. Se falhar, volta sozinho para a release anterior.
#   7. Guarda só as 3 últimas releases e os 10 últimos backups pré-deploy.
#
# Não guarda senha. Não toca no MercadoFácil nem em outros serviços da máquina.
set -euo pipefail

BASE=/home/ubuntu/rosa-v2
SERVICO=rosa
NODE_BIN=/home/ubuntu/.local/node22/bin
NODE="$NODE_BIN/node"
PORTA_ENSAIO=3199
MANTER_RELEASES=3
MANTER_BACKUPS=10
DOMINIO=https://rosamaria.204.216.176.48.sslip.io

export PATH="$NODE_BIN:$PATH"

log() { printf '[%s] %s\n' "$(date '+%d/%m %H:%M:%S')" "$*"; }
falha() { log "ERRO: $*"; exit 1; }

# Porta do app, lida do .env (o mesmo valor que o serviço usa).
porta_app() {
  local p
  p=$(grep -E '^PORT=' "$BASE/.env" 2>/dev/null | tail -n1 | cut -d= -f2- | tr -d '"' | tr -d "'") || true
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

# Aponta current para a release dada (troca atômica do link).
troca() {
  ln -sfn "$1" "$BASE/current.tmp"
  mv -Tf "$BASE/current.tmp" "$BASE/current"
}

reinicia() {
  sudo -n systemctl restart "$SERVICO"
}

# Roda a release nova numa cópia do banco, na porta de ensaio. Não toca no banco real.
ensaio() {
  local rel="$1" copia="$2" dir="$BASE/ensaio" pid ok=0
  rm -rf "$dir"
  mkdir -p "$dir/data"
  if [ -n "$copia" ]; then cp "$copia" "$dir/data/rosamaria.db"; fi
  (
    set -a
    . "$BASE/.env"
    set +a
    cd "$rel"
    export DATA_DIR="$dir/data" PORT="$PORTA_ENSAIO" HOST=127.0.0.1 NODE_ENV=production
    exec "$NODE" server/index.js
  ) >"$dir/log.txt" 2>&1 &
  pid=$!
  espera_saude "$PORTA_ENSAIO" 25 && ok=1 || true
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  if [ "$ok" -ne 1 ]; then
    log "Log do ensaio (últimas linhas):"
    tail -n 30 "$dir/log.txt" || true
    return 1
  fi
  rm -rf "$dir"
  return 0
}

# Apaga releases antigas (mantém as MANTER_RELEASES mais novas e a atual) e backups antigos.
poda() {
  local atual nome
  atual=$(basename "$(readlink -f "$BASE/current")")
  ls -1 "$BASE/releases" 2>/dev/null | sort -r | tail -n +$((MANTER_RELEASES + 1)) | while read -r nome; do
    [ "$nome" = "$atual" ] || rm -rf "$BASE/releases/$nome"
  done
  ls -1t "$BASE"/data/backups-pre-deploy/*.db 2>/dev/null | tail -n +$((MANTER_BACKUPS + 1)) | xargs -r rm -f
  return 0
}

# Release anterior à atual, pelo nome (data-hora): a imediatamente menor.
release_anterior() {
  local atual nome
  atual=$(basename "$(readlink -f "$BASE/current")")
  nome=$(ls -1 "$BASE/releases" 2>/dev/null | sort | awk -v a="$atual" '$0 < a' | tail -n1)
  [ -n "$nome" ] && echo "$BASE/releases/$nome"
  return 0
}

voltar() {
  [ -L "$BASE/current" ] || falha "Não há versão atual para voltar."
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
  [ -x "$NODE" ] || falha "Node 22 não encontrado em $NODE"
  [ -f "$BASE/.env" ] || falha "Falta $BASE/.env (ver LEIA-ME-DEPLOY.md)."
  if [ ! -f "$banco" ] && [ "$primeira" -ne 1 ]; then
    falha "O banco ainda não existe. Para a primeira instalação, use -PrimeiraVez no publicar.ps1."
  fi

  mkdir -p "$BASE/releases" "$BASE/data/backups-pre-deploy" "$BASE/envio"
  id=$(date +%Y%m%d-%H%M%S)
  rel="$BASE/releases/$id"
  mkdir -p "$rel"
  tar -xzf "$pacote" -C "$rel" || falha "Não consegui abrir o pacote."
  [ -f "$rel/dist/index.html" ] && [ -f "$rel/server/index.js" ] && [ -f "$rel/ferramentas/backup-banco.mjs" ] \
    || falha "Pacote incompleto (faltam dist, server ou ferramentas)."
  if [ -e "$rel/.env" ]; then rm -rf "$rel"; falha "O pacote não pode conter .env."; fi

  log "Instalando dependências de produção..."
  (cd "$rel" && npm ci --omit=dev --no-audit --no-fund) || { rm -rf "$rel"; falha "npm ci falhou. Versão atual intacta."; }

  if [ -L "$BASE/current" ]; then anterior=$(readlink -f "$BASE/current"); fi

  if [ -f "$banco" ]; then
    copia="$BASE/data/backups-pre-deploy/rosamaria-$id.db"
    "$NODE" "$rel/ferramentas/backup-banco.mjs" "$banco" "$copia" || { rm -rf "$rel"; falha "Backup do banco falhou. Versão atual intacta."; }
    log "Backup pré-deploy: $copia"
  fi

  log "Ensaio da versão nova numa cópia do banco..."
  if ! ensaio "$rel" "$copia"; then
    rm -rf "$rel"
    falha "O ensaio falhou. A versão atual continua no ar."
  fi
  log "Ensaio ok."

  if [ "$primeira" -eq 1 ] && [ ! -f "$banco" ]; then
    troca "$rel"
    log "Primeira instalação: versão instalada, serviço NÃO iniciado."
    log "Siga o LEIA-ME-DEPLOY.md: criar o primeiro usuário, marcar a inicialização e subir o serviço."
    poda
    return 0
  fi

  troca "$rel"
  reinicia
  if espera_saude "$porta" 40; then
    log "Versão $id no ar (porta $porta)."
  else
    log "A versão nova não respondeu. Voltando para a anterior."
    if [ -n "$anterior" ] && [ -d "$anterior" ]; then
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
  log "Concluído."
}

mkdir -p "$BASE"
exec 9>"$BASE/.atualizar.lock"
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
