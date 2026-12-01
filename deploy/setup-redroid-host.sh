#!/usr/bin/env bash
# ProteoMesh — CloudPhone Platform: Bootstrap Linux host for Redroid + Docker + ADB
set -euo pipefail

echo "==> [1/4] Verificando módulos kernel binder_linux / ashmem_linux..."
sudo modprobe binder_linux devices="binder,hwbinder,vndbinder" || true
sudo modprobe ashmem_linux || true

if [ ! -d /dev/binderfs ]; then
  sudo mkdir -p /dev/binderfs
  sudo mount -t binder binder /dev/binderfs || true
fi

echo "==> [2/4] Verificando Docker y ADB..."
command -v docker >/dev/null 2>&1 || { echo "Instala Docker primero: https://docs.docker.com/engine/install/"; exit 1; }
command -v adb >/dev/null 2>&1 || sudo apt-get update && sudo apt-get install -y android-tools-adb scrcpy

echo "==> [3/4] Descargando imagen base Redroid Android 13..."
docker pull redroid/redroid:13.0.0-latest

echo "==> [4/4] Creando directorio persistente de volúmenes..."
sudo mkdir -p /var/lib/proteomesh/data
sudo chown -R "$USER:$USER" /var/lib/proteomesh/data

echo "✅ Host listo para ProteoMesh CloudPhone en modo Docker + Redroid real."
echo "   Ejecuta: npm start (y abre http://localhost:3456)"
