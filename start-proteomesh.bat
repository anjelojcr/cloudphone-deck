@echo off
title ProteoMesh — CloudPhone Platform
cd /d "%~dp0"
if not exist "client\dist\index.html" (
  echo [ProteoMesh] Compilando interfaz web...
  call npm --prefix client run build
)
echo [ProteoMesh] Iniciando plataforma en http://localhost:3456 ...
start "" http://localhost:3456
node server/index.js
pause
