@echo off
title Deteniendo CloudPhone Deck (0%% RAM)
echo [1/4] Deteniendo contenedores Redroid en Docker...
wsl -d Ubuntu-Redroid -- sh -c "docker ps -q | xargs -r docker stop" 2>nul
echo [2/4] Apagando WSL2 completamente (libera vmmemWSL)...
wsl --shutdown
echo [3/4] Deteniendo servidor ADB...
if exist "%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe" (
  "%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe" kill-server 2>nul
) else (
  adb kill-server 2>nul
)
echo [4/4] Cerrando servidor web CloudPhone Deck (puerto 3456)...
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 3456 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"
echo.
echo [OK] Todo detenido. 0 procesos en segundo plano.
pause
