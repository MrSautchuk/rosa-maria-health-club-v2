# Gera um keystore NOVO para assinar o APK. A senha aparece só nesta janela; anote antes de continuar.
# Depois de anotar, coloque no .env:  APK_KEYSTORE_PASSWORD=<a senha>
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$ks = Join-Path $raiz 'android\rosa-maria-release.keystore'

if (Test-Path $ks) {
  $antigo = "$ks.antigo-$(Get-Date -Format yyyyMMdd-HHmmss)"
  Move-Item $ks $antigo
  Write-Host "Keystore antigo guardado em: $antigo"
}

$alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'.ToCharArray()
$bytes = New-Object byte[] 24
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$senha = -join ($bytes | ForEach-Object { $alfabeto[$_ % $alfabeto.Length] })

Write-Host ''
Write-Host '=== SENHA DO KEYSTORE (anote agora; ela não será mostrada de novo) ===' -ForegroundColor Yellow
Write-Host $senha -ForegroundColor Green
Write-Host '======================================================================' -ForegroundColor Yellow
Write-Host ''
Read-Host 'Depois de anotar a senha, aperte Enter para gerar o keystore e o APK'

$env:APK_KEYSTORE_PASSWORD = $senha
Set-Location $raiz
node scripts/build-apk.mjs
Write-Host ''
Write-Host 'Pronto. Coloque APK_KEYSTORE_PASSWORD=<senha> no seu .env e limpe esta janela.'
