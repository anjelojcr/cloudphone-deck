# CloudPhone Deck — Redroid CloudPhone Platform

[![License: MIT](https://img.shields.io/badge/License-MIT-14b8a6.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-22c55e.svg)](https://nodejs.org/)
[![Docker + Redroid](https://img.shields.io/badge/Runtime-Redroid%20Docker%20%2B%20ADB-0ea5e9.svg)](https://github.com/remote-android/redroid-doc)

**CloudPhone Deck** es una plataforma web full-stack de código abierto (Node.js + Express + WebSocket + React + Vite) para orquestar, monitorear y controlar en tiempo real múltiples instancias livianas de **Android en Docker ([Redroid](https://github.com/remote-android/redroid-doc))** y dispositivos **ADB** desde un solo panel oscuro.

A diferencia de emuladores pesados basados en máquinas virtuales completas (que consumen 3–4 GB de RAM por instancia), los contenedores **Redroid** comparten el kernel Linux mediante `binderfs`, permitiendo correr múltiples teléfonos Android 13 reales usando aproximadamente **~550–900 MiB de RAM por instancia**.

## Capturas en vivo

### Matriz en vivo (`Docker + Redroid`) + `docker stats` en tiempo real
![CloudPhone Deck — Matriz en vivo y Docker Stats](./docs/screenshots/dashboard-live.png)

### GPS Real (OpenStreetMap sin API Key) + Selector de idiomas en vivo (`ES / EN / PT / FR / 中文`)
| Mapa GPS Real (Android 13 `gps` + `fused`) | Cambio de idioma instantáneo (5 idiomas) |
| :---: | :---: |
| ![GPS OpenStreetMap en modo oscuro](./docs/screenshots/gps-map.png) | ![Selector de idiomas en vivo](./docs/screenshots/i18n-switcher.png) |

---

## Características principales

- **Matriz en vivo multi-dispositivo (`LIVE` + `60FPS`)**:
  - Streaming de pantalla en tiempo real sobre WebSocket binario (`<canvas>`), con soporte de clic táctil (`input tap`), arrastre/scroll (`input swipe`) y teclado directo.
  - Botón **60FPS** integrado para abrir ventanas nativas aceleradas por hardware con [Scrcpy](https://github.com/Genymobile/scrcpy) cuando está instalado.
  - Barra lateral de **18 acciones por teléfono**: Encender/Apagar, Reiniciar, Volumen `+ / -`, Atrás, Inicio, Recientes, Captura PNG real, Rotar pantalla, Conexión ADB/Scrcpy/WebRTC/Docker, Red/Proxy/Rotar IP, Notificaciones, Vista enfocada, Instalar APK, Archivos `/sdcard` & Backup rápido, Consola ADB Shell + Portapapeles, Editar y Eliminar.
- **GPS real a nivel de sistema Android (OpenStreetMap + Leaflet)**:
  - Mapa interactivo real (OpenStreetMap / CARTO Dark) con buscador de calles y ciudades (Nominatim), presets de **Perú** (`Lima Centro`, `Miraflores`, `San Isidro`, `Arequipa`, `Cusco`, `Trujillo`) y Latinoamérica/Europa/USA.
  - Inyección directa en los proveedores del sistema Android 13 (`gps` y `fused`) mediante `appops` + `cmd location` (sin requerir apps de terceros).
- **Perfiles de dispositivo y operadoras**:
  - Plantillas de propiedades (`ro.product.*`, `ro.serialno`, `ro.build.fingerprint`), generador IMEI con checksum Luhn, MAC, zona horaria, idioma y operadoras (incluyendo **Perú**: Claro PE `716/10`, Movistar PE `716/06`, Entel PE `716/17`, Bitel PE `716/15`, además de AR, MX, CO, ES, US, BR) y campo de número SIM (`+51`).
  - *Nota transparente*: el número SIM configura propiedades locales del perfil; para recibir códigos SMS reales (OTP) se requiere una SIM física vía USB o un proveedor VoIP/SMS con API.
- **Grupos y Modo Sincronización (Multi-Control)**:
  - Búsqueda instantánea, filtros `Todos / Online / Offline`, organización por grupos con contador en vivo (`Sin grupo 4/4`) y replicación de controles/acciones en lote.
- **Red, Proxies SOCKS5/HTTP y Rotación de IP por USB**:
  - Escaneo de dispositivos USB vía `adb devices -l`, rotación de IP 4G mediante modo avión (`cmd connectivity airplane-mode`) y pool de proxies por instancia.
- **Copias de Seguridad y Biblioteca de APKs**:
  - Snapshots descargables y restaurables, más subida e instalación de `.apk` reales (`adb install -r -g`) con lanzamiento directo de la Activity principal (`cmd package resolve-activity` + `am start`).
- **Monitor `docker stats` en tiempo real + Exportador `docker-compose.yml`**:
  - Terminal integrada en la barra inferior con `CONTAINER ID`, `NAME`, `CPU %`, `MEM USAGE / LIMIT`, `MEM %`, `NET I/O`, `BLOCK I/O` y `PIDS`.
- **Cambio de idioma en vivo (Multi-idioma instantáneo)**:
  - Selector global en la barra superior (`ES / EN / PT / FR / 中文`) con cambio inmediato sin recargar la página y persistencia local (`Español`, `English`, `Português`, `Français`, `简体中文`).
- **Modo Dual automático**:
  - **Linux / Windows WSL2 con Docker + BinderFS**: orquestación completa de contenedores Redroid reales.
  - **Modo Lab Interactivo**: si el equipo aún no tiene Docker/BinderFS, permite explorar, diseñar perfiles y exportar comandos `docker run` / `docker-compose.yml`.

---

## Arquitectura

```text
Navegador (React + Vite + Leaflet)
   │  REST API + WebSocket (JSON + PNG frames binarios)
   ▼
Servidor Node.js (Express + ws) — http://localhost:3456
   ├── Driver Docker / WSL2 (Ubuntu-Redroid) ──► Contenedores Redroid Android 13
   ├── Driver ADB (platform-tools)           ──► Tap, Swipe, Keys, APK, Shell, GPS (cmd location), USB IP
   └── Launcher Scrcpy (opcional)            ──► Ventanas nativas 60 FPS
```

---

## Instalación rápida

### Requisitos previos
- **Node.js 20+** y **npm**
- **Android Platform Tools (`adb`)**
- *(Opcional)* **[Scrcpy](https://github.com/Genymobile/scrcpy/releases)** en el `PATH` o en `bin/scrcpy/` para ventanas nativas a 60 FPS
- **Docker + kernel Linux con `binder_linux` / `binderfs`** (nativo en Ubuntu/Debian o vía WSL2 en Windows 11)

### 1. Clonar e iniciar la aplicación

```bash
git clone https://github.com/anjelojcr/cloudphone-deck.git
cd cloudphone-deck
npm --prefix server install
npm --prefix client install
npm --prefix client run build
npm start
```

Abre **`http://localhost:3456`** en tu navegador.  
En Windows también puedes usar doble clic en `start-proteomesh.bat`.

---

### 2A. Configurar Redroid en **Ubuntu / Debian Linux** (opción más directa)

```bash
sudo apt update && sudo apt install -y linux-modules-extra-$(uname -r) docker.io android-tools-adb
chmod +x deploy/setup-redroid-host.sh
./deploy/setup-redroid-host.sh
npm start
```

### 2B. Configurar Redroid en **Windows 11 con WSL2** (sin Docker Desktop ni emuladores pesados)

1. Activa virtualización y WSL2 en PowerShell como Administrador:
   ```powershell
   bcdedit /set hypervisorlaunchtype auto
   wsl --install -d Ubuntu
   ```
   *(Reinicia Windows si se solicita).*
2. Dentro de tu distro Ubuntu en WSL2, instala Docker Engine y herramientas de compilación:
   ```bash
   sudo apt update && sudo apt install -y docker.io build-essential flex bison dwarves libssl-dev libelf-dev cpio git bc pahole curl ca-certificates iptables
   ```
3. El kernel estándar de WSL2 no incluye `CONFIG_ANDROID_BINDERFS`. Compila el kernel oficial de Microsoft WSL2 con `binderfs` + red de Docker integrados usando el script incluido:
   ```bash
   chmod +x deploy/build-wsl2-redroid-kernel.sh
   ./deploy/build-wsl2-redroid-kernel.sh /mnt/c/WSL/kernel
   ```
4. Crea o edita `C:\Users\<TU_USUARIO>\.wslconfig`:
   ```ini
   [wsl2]
   kernel=C:\\WSL\\kernel\\bzImage-redroid
   memory=8GB
   processors=8
   swap=2GB
   localhostForwarding=true
   vmIdleTimeout=-1
   ```
5. Reinicia WSL2 (`wsl --shutdown`), inicia Docker en WSL2, descarga la imagen oficial de Redroid y arranca `npm start`:
   ```bash
   docker pull redroid/redroid:13.0.0-latest
   ```

> **Nota sobre Antivirus con Análisis HTTPS (ej. Avast / Kaspersky):** Si tu antivirus realiza inspección SSL/TLS del tráfico saliente, aplicaciones Android con *Certificate Pinning* (como Aurora Store, WhatsApp o Facebook) rechazarán el certificado intermediario. Desactiva el análisis HTTPS para el tráfico de WSL2 o agrega los dominios necesarios en excepciones.

---

## Créditos, Inspiración y Licencias de Terceros

El código fuente de **CloudPhone Deck** (`server/`, `client/`, `deploy/`) fue escrito desde cero y se distribuye bajo la **[Licencia MIT](./LICENSE)**.

Este proyecto **no redistribuye binarios propietarios ni de terceros**; en su lugar, orquesta o se integra opcionalmente con los siguientes proyectos open-source a los que damos pleno reconocimiento:

| Proyecto | Uso / Relación | Licencia | Enlace |
|---|---|---|---|
| **Redroid (Remote Android)** | Imágenes oficiales de contenedores Android en Docker (`redroid/redroid`) | Apache 2.0 | [remote-android/redroid-doc](https://github.com/remote-android/redroid-doc) |
| **Scrcpy** | Streaming nativo opcional de baja latencia a 60 FPS | Apache 2.0 | [Genymobile/scrcpy](https://github.com/Genymobile/scrcpy) |
| **Android Debug Bridge (ADB)** | Control de dispositivos, instalación APK, shell y `cmd location` | Apache 2.0 | [Android Platform Tools](https://developer.android.com/tools/releases/platform-tools) |
| **Microsoft WSL2 Linux Kernel** | Fuente oficial para compilar el kernel WSL2 con `binderfs` en Windows | GPL-2.0 | [microsoft/WSL2-Linux-Kernel](https://github.com/microsoft/WSL2-Linux-Kernel) |
| **ScrcpyOverWebRTC** | Referencia arquitectónica e integración opcional por enlace WebRTC | MIT (frontend) / Apache 2.0 | [hqw700/ScrcpyOverWebRTC](https://github.com/hqw700/ScrcpyOverWebRTC) |
| **Leaflet & OpenStreetMap / CARTO** | Mapa interactivo y geocodificación (Nominatim) para la vista de GPS | BSD-2-Clause / ODbL | [leafletjs.com](https://leafletjs.com/) |
| **React, Vite, Express, ws, Lucide** | Stack frontend y backend de la aplicación | MIT / ISC | Ver `package.json` |

---

## Aviso de uso responsable

Este software se proporciona estrictamente para **desarrollo de aplicaciones Android, pruebas de QA multi-dispositivo, investigación técnica y laboratorios personales**. No utilices esta herramienta para infringir términos de servicio, cometer fraude ni realizar actividades ilícitas.
