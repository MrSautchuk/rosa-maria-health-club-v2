@echo off
rem Abre o sistema (liga o servidor se necessario). O atalho da Area de Trabalho faz o mesmo.
powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0scripts\windows\iniciar.ps1"
