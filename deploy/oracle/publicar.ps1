# Publica uma nova versão do Rosa Maria Health Club na Oracle (sem Docker).
# Roda no Windows do Allan. O build é feito aqui; a máquina da Oracle só recebe o pacote.
# O acesso SSH usa o alias "oracle" do seu arquivo ~/.ssh/config (chave e senha ficam lá, não aqui).
#
# Uso (a partir da raiz do projeto):
#   powershell -NoProfile -ExecutionPolicy Bypass -File deploy\oracle\publicar.ps1
#   powershell -NoProfile -ExecutionPolicy Bypass -File deploy\oracle\publicar.ps1 -PrimeiraVez
#   powershell -NoProfile -ExecutionPolicy Bypass -File deploy\oracle\publicar.ps1 -Voltar
#   (use -SemBuild para reenviar sem rodar o npm run build)

param(
  [string]$Alias = 'oracle',
  [switch]$PrimeiraVez,
  [switch]$Voltar,
  [switch]$SemBuild
)

$ErrorActionPreference = 'Stop'
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$pasta = Join-Path $raiz 'deploy\oracle'
$sshOpts = @('-o', 'BatchMode=yes')

function Invoke-Remoto([string]$comando) {
  & ssh @sshOpts $Alias $comando
  if ($LASTEXITCODE -ne 0) { throw "Comando no servidor falhou (código $LASTEXITCODE): $comando" }
}

# Pasta de trabalho no servidor: dentro da pasta pessoal do ubuntu, com nome único (data-hora) e
# permissão 700. O rosa não lê essa pasta; quem abre o pacote é o atualizar.sh, como ubuntu.
function Obter-DestinoRemoto {
  $dirPessoal = (& ssh @sshOpts $Alias 'printf %s "$HOME"' | Select-Object -First 1)
  if ($LASTEXITCODE -ne 0 -or -not $dirPessoal) { throw 'Não consegui descobrir a pasta pessoal no servidor.' }
  return ('{0}/rosa-pacote-{1}' -f $dirPessoal.Trim(), $stamp)
}

# Cria a pasta nova (sem -p: falha se já existir) com permissão 700.
function Criar-DestinoRemoto([string]$destino) {
  Invoke-Remoto "umask 077; mkdir '$destino' && chmod 700 '$destino'"
}

# Copia um arquivo texto garantindo fim de linha LF (o servidor usa bash; o Git no Windows pode trocar para CRLF).
function Copiar-LF([string]$origem, [string]$alvo) {
  $texto = [IO.File]::ReadAllText($origem).Replace("`r`n", "`n")
  [IO.File]::WriteAllText($alvo, $texto, (New-Object System.Text.UTF8Encoding $false))
}

if ($Voltar) {
  Write-Host 'Voltando para a versão anterior no servidor...'
  $destino = Obter-DestinoRemoto
  # O atualizar.sh vai junto (a pasta do servidor pode ter sido limpa desde a última publicação).
  $atualizarVoltar = Join-Path ([IO.Path]::GetTempPath()) 'rosa-atualizar-voltar.sh'
  try {
    Copiar-LF (Join-Path $pasta 'atualizar.sh') $atualizarVoltar
    Criar-DestinoRemoto $destino
    & scp @sshOpts $atualizarVoltar "${Alias}:$destino/atualizar.sh"
    if ($LASTEXITCODE -ne 0) { throw 'Falha no envio do atualizar.sh.' }
  } finally {
    Remove-Item -Force -ErrorAction SilentlyContinue $atualizarVoltar
  }
  try {
    Invoke-Remoto "bash '$destino/atualizar.sh' --voltar"
  } finally {
    # Limpeza da pasta que este comando criou (só o atualizar.sh e a pasta; nada além disso).
    & ssh @sshOpts $Alias "rm -f '$destino/atualizar.sh'; rmdir '$destino'" | Out-Null
  }
  Write-Host 'Pronto.'
  exit 0
}

if (-not $SemBuild) {
  Write-Host 'Gerando o build (npm run build)...'
  Push-Location $raiz
  try {
    & npm run build
    if ($LASTEXITCODE -ne 0) { throw 'npm run build falhou. Nada foi enviado.' }
  } finally {
    Pop-Location
  }
}
if (-not (Test-Path (Join-Path $raiz 'dist\index.html'))) { throw 'Falta dist\index.html. Rode sem -SemBuild.' }

$nomePacote = "rosa-v2-$stamp.tar.gz"
$tmp = Join-Path ([IO.Path]::GetTempPath()) "rosa-pacote-$stamp"
$pacote = Join-Path ([IO.Path]::GetTempPath()) $nomePacote

try {
  Write-Host 'Empacotando (dist, server, shared, package.json, package-lock e as ferramentas)...'
  New-Item -ItemType Directory -Force -Path $tmp, (Join-Path $tmp 'scripts'), (Join-Path $tmp 'ferramentas') | Out-Null
  Copy-Item -Recurse -Force (Join-Path $raiz 'dist') (Join-Path $tmp 'dist')
  Copy-Item -Recurse -Force (Join-Path $raiz 'server') (Join-Path $tmp 'server')
  Copy-Item -Recurse -Force (Join-Path $raiz 'shared') (Join-Path $tmp 'shared')
  Copy-Item -Force (Join-Path $raiz 'package.json') $tmp
  Copy-Item -Force (Join-Path $raiz 'package-lock.json') $tmp
  Copy-Item -Force (Join-Path $raiz 'scripts\manage-users.js') (Join-Path $tmp 'scripts\manage-users.js')
  Copy-Item -Force (Join-Path $pasta 'backup-banco.mjs') (Join-Path $tmp 'ferramentas\backup-banco.mjs')

  # Trava de segurança: banco, APK, chave, certificado e .env nunca vão no pacote.
  $proibidos = Get-ChildItem -Path $tmp -Recurse -File | Where-Object {
    $_.Name -match '\.(db|db-wal|db-shm|apk|keystore|jks|pem|key)$' -or $_.Name -like '.env*'
  }
  if ($proibidos) { throw "Arquivo sensível no pacote, cancelado: $($proibidos[0].FullName)" }

  & tar -czf $pacote -C $tmp .
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao criar o pacote .tar.gz.' }
  Write-Host ("Pacote: {0} ({1:N1} MB)" -f $nomePacote, ((Get-Item $pacote).Length / 1MB))

  $atualizarLF = Join-Path $tmp 'atualizar.sh'
  Copiar-LF (Join-Path $pasta 'atualizar.sh') $atualizarLF

  $destino = Obter-DestinoRemoto
  Write-Host "Enviando para o servidor (alias ssh: $Alias, pasta: $destino)..."
  Criar-DestinoRemoto $destino
  & scp @sshOpts $pacote "${Alias}:$destino/"
  if ($LASTEXITCODE -ne 0) { throw 'Falha no envio do pacote.' }
  & scp @sshOpts $atualizarLF "${Alias}:$destino/atualizar.sh"
  if ($LASTEXITCODE -ne 0) { throw 'Falha no envio do atualizar.sh.' }
  # Arquivos de configuração do servidor: copiados para o lugar certo à mão (ver LEIA-ME-DEPLOY.md).
  foreach ($extra in @('rosa.service', 'Caddyfile.oracle', 'journald-rosa.conf')) {
    $origemExtra = Join-Path $pasta $extra
    $temporario = Join-Path $tmp $extra
    Copiar-LF $origemExtra $temporario
    & scp @sshOpts $temporario "${Alias}:$destino/$extra"
    if ($LASTEXITCODE -ne 0) { throw "Falha no envio de $extra." }
  }

  Write-Host 'Atualizando no servidor (atualizar.sh)...'
  $flag = ''
  if ($PrimeiraVez) { $flag = ' --primeira-vez' }
  Invoke-Remoto "bash '$destino/atualizar.sh' '$destino/$nomePacote'$flag"
  Write-Host "Publicação concluída. Arquivos de configuração para copiar à mão (LEIA-ME-DEPLOY.md): $destino"
} finally {
  Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $tmp
  Remove-Item -Force -ErrorAction SilentlyContinue $pacote
}
