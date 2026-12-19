# Libera as portas do sistema no Firewall do Windows (rede privada) para o celular acessar.
# Execute como Administrador: clique com o botão direito > "Executar com o PowerShell" como administrador.
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
  Start-Process powershell.exe -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
  exit
}
Get-NetFirewallRule -DisplayName 'Rosa Maria Health Club' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
New-NetFirewallRule -DisplayName 'Rosa Maria Health Club' -Direction Inbound -Protocol TCP -LocalPort 3000, 3443 -Action Allow -Profile Private | Out-Null
Write-Output 'Portas 3000 e 3443 liberadas para redes privadas.'
Write-Output 'Confira se o Wi-Fi esta marcado como "Rede privada" nas configuracoes do Windows.'
Read-Host 'Pressione Enter para fechar'
