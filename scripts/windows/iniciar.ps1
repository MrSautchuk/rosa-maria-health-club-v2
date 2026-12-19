# Inicia o Rosa Maria Health Club: liga o servidor (se necessário) e abre o
# sistema em janela própria, sem barra de endereços (modo aplicativo).
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$port = if ($env:PORT) { $env:PORT } else { 3000 }
$url = "http://localhost:$port"

Add-Type -AssemblyName System.Windows.Forms
function Show-Erro($msg) {
  [System.Windows.Forms.MessageBox]::Show($msg, 'Rosa Maria Health Club', 'OK', 'Error') | Out-Null
  exit 1
}
function Test-Servidor {
  try { return (Invoke-WebRequest "http://127.0.0.1:$port/api/health" -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch { return $false }
}

if (-not (Test-Servidor)) {
  $node = (Get-Command node -ErrorAction SilentlyContinue).Source
  if (-not $node) { Show-Erro 'O Node.js nao foi encontrado. Instale o Node.js 22 ou superior (nodejs.org) e tente novamente.' }
  if (-not (Test-Path "$root\node_modules")) {
    Show-Erro 'Dependencias nao instaladas. Abra a pasta do sistema no terminal e rode: npm install'
  }
  if (-not (Test-Path "$root\dist\index.html")) {
    Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'npm run build' -WorkingDirectory $root -WindowStyle Hidden -Wait
  }
  New-Item -ItemType Directory -Force "$root\data" | Out-Null
  Start-Process -FilePath $node -ArgumentList 'server/index.js' -WorkingDirectory $root -WindowStyle Hidden `
    -RedirectStandardOutput "$root\data\servidor.log" -RedirectStandardError "$root\data\servidor-erros.log"
  $ok = $false
  for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-Servidor) { $ok = $true; break }
  }
  if (-not $ok) { Show-Erro "O servidor nao respondeu. Veja o arquivo data\servidor-erros.log na pasta do sistema." }
}

# Abre como aplicativo (sem barra de endereços). Preferência: Edge, depois Chrome.
$navegadores = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LocalAppData\Google\Chrome\Application\chrome.exe"
)
$nav = $navegadores | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($nav) {
  Start-Process -FilePath $nav -ArgumentList "--app=$url", '--window-size=1366,860'
} else {
  Start-Process $url
}
