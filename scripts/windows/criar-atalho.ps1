# Cria os atalhos "Rosa Maria Health Club" na Área de Trabalho e no Menu Iniciar.
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$shell = New-Object -ComObject WScript.Shell
$ps = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$icon = "$root\public\icons\app.ico"

function New-Atalho($pasta, $nome, $script, $descricao) {
  $lnk = $shell.CreateShortcut((Join-Path $pasta "$nome.lnk"))
  $lnk.TargetPath = $ps
  $lnk.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$PSScriptRoot\$script`""
  $lnk.WorkingDirectory = $root
  $lnk.IconLocation = "$icon,0"
  $lnk.Description = $descricao
  $lnk.WindowStyle = 7
  $lnk.Save()
}

$desktop = [Environment]::GetFolderPath('Desktop')
$menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Rosa Maria Health Club'
New-Item -ItemType Directory -Force $menu | Out-Null

New-Atalho $desktop 'Rosa Maria Health Club' 'iniciar.ps1' 'Abrir o sistema de treinos'
New-Atalho $menu 'Rosa Maria Health Club' 'iniciar.ps1' 'Abrir o sistema de treinos'
New-Atalho $menu 'Parar servidor Rosa Maria' 'parar.ps1' 'Encerrar o servidor do sistema'
Write-Output "Atalhos criados em: $desktop e no Menu Iniciar."
