# Encerra o servidor do Rosa Maria Health Club iniciado pelo atalho.
$procs = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
  Where-Object { $_.CommandLine -like '*server/index.js*' -or $_.CommandLine -like '*server\index.js*' }
foreach ($p in $procs) { Stop-Process -Id $p.ProcessId -Force }
Add-Type -AssemblyName System.Windows.Forms
$msg = if ($procs) { 'Servidor encerrado.' } else { 'O servidor nao estava em execucao.' }
[System.Windows.Forms.MessageBox]::Show($msg, 'Rosa Maria Health Club') | Out-Null
