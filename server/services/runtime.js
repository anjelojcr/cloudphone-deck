import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { store, BACKUPS_DIR, APKS_DIR } from './store.js';
import { streamManager } from './stream.js';
import {
  buildRedroidDockerArgs,
  formatDockerCommand,
  generateContainerId,
  generateIdentityProfile,
  DEFAULT_APPS,
} from './profiles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');
const execFileAsync = promisify(execFile);

async function safeExec(bin, args = [], timeout = 12000) {
  if (!bin) return { ok: false, stdout: '', stderr: 'Binary not found' };
  try {
    const { stdout, stderr } = await execFileAsync(bin, args, {
      timeout,
      windowsHide: true,
      maxBuffer: 25 * 1024 * 1024,
    });
    return { ok: true, stdout: stdout || '', stderr: stderr || '' };
  } catch (err) {
    return {
      ok: false,
      stdout: err.stdout || '',
      stderr: err.stderr || err.message || 'Command failed',
      code: err.code,
    };
  }
}

async function safeExecBuffer(bin, args = [], timeout = 10000) {
  if (!bin) return { ok: false, error: 'Binary not found' };
  try {
    const { stdout } = await execFileAsync(bin, args, {
      timeout,
      windowsHide: true,
      encoding: 'buffer',
      maxBuffer: 25 * 1024 * 1024,
    });
    return { ok: true, buffer: stdout };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function firstExisting(candidates) {
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

class RuntimeEngine {
  constructor() {
    this.bins = {
      adb: null,
      scrcpy: null,
      emulator: null,
      bluestacks: null,
      docker: 'docker',
      wslDistro: 'Ubuntu-Redroid',
    };
    this.dockerViaWsl = false;
    this.wslKeepAlive = null;
    this.capabilities = {
      platform: os.platform(),
      arch: os.arch(),
      dockerAvailable: false,
      dockerViaWsl: false,
      dockerVersion: null,
      adbAvailable: false,
      adbPath: null,
      adbVersion: null,
      scrcpyAvailable: false,
      scrcpyPath: null,
      emulatorAvailable: false,
      emulatorPath: null,
      avds: [],
      bluestacksAvailable: false,
      bluestacksInstances: [],
      binderfsAvailable: false,
      activeMode: 'lab', // 'docker' | 'adb-live' | 'lab'
      realDeviceCount: 0,
      checkedAt: null,
    };
    this.broadcaster = null;
  }

  setBroadcaster(fn) {
    this.broadcaster = fn;
  }

  emit(type, payload) {
    if (this.broadcaster) {
      this.broadcaster({ type, payload, ts: Date.now() });
    }
  }

  resolveBinaries() {
    const localAppData = process.env.LOCALAPPDATA || '';
    const isWin = os.platform() === 'win32';
    const ext = isWin ? '.exe' : '';

    this.bins.adb =
      firstExisting([
        path.join(localAppData, 'Android', 'Sdk', 'platform-tools', `adb${ext}`),
        path.join(PROJECT_ROOT, 'bin', 'scrcpy', `adb${ext}`),
        'C:\\Program Files\\BlueStacks_nxt\\HD-Adb.exe',
      ]) || 'adb';

    this.bins.scrcpy =
      firstExisting([
        path.join(PROJECT_ROOT, 'bin', 'scrcpy', `scrcpy${ext}`),
      ]) || 'scrcpy';

    this.bins.emulator =
      firstExisting([
        path.join(localAppData, 'Android', 'Sdk', 'emulator', `emulator${ext}`),
      ]) || 'emulator';

    this.bins.bluestacks = firstExisting([
      'C:\\Program Files\\BlueStacks_nxt\\HD-Player.exe',
    ]);
  }

  parseBlueStacksInstances() {
    const confPath = 'C:\\ProgramData\\BlueStacks_nxt\\bluestacks.conf';
    if (!fs.existsSync(confPath)) return [];
    try {
      const content = fs.readFileSync(confPath, 'utf8');
      const map = new Map();
      for (const line of content.split('\n')) {
        const m = line.match(/^bst\.instance\.([^.]+)\.(?:status\.)?adb_port="(\d+)"/);
        if (m) {
          map.set(m[1], { name: m[1], adbPort: Number(m[2]) });
        }
      }
      return Array.from(map.values());
    } catch {
      return [];
    }
  }

  async resolveHostCaFile() {
    if (!this.dockerViaWsl) return null;
    const res = await safeExec('wsl.exe', ['-d', this.bins.wslDistro, '--', 'sh', '-c', 'ls /var/lib/proteomesh/cacerts/*.0 2>/dev/null | head -n 1'], 3000);
    const f = res.ok ? res.stdout.trim() : '';
    return f && f.endsWith('.0') ? f : null;
  }

  async dockerExec(args = [], timeout = 25000) {
    if (this.dockerViaWsl) {
      return safeExec('wsl.exe', ['-d', this.bins.wslDistro, '--', 'docker', ...args], timeout);
    }
    return safeExec(this.bins.docker || 'docker', args, timeout);
  }

  async ensureWslDockerRunning() {
    if (os.platform() !== 'win32') return { ok: false, binderfs: false, version: null };
    const check = await safeExec(
      'wsl.exe',
      [
        '-d',
        this.bins.wslDistro,
        '--',
        'sh',
        '-lc',
        'docker info --format "{{.ServerVersion}}" 2>/dev/null || (service docker start >/dev/null 2>&1 || true; sleep 1; docker info --format "{{.ServerVersion}}" 2>/dev/null); echo "---"; (grep -q binder /proc/filesystems && echo BINDER_OK || echo NO_BINDER)',
      ],
      10000,
    );
    if (!check.ok) return { ok: false, binderfs: false, version: null };
    const [verPart, binderPart] = check.stdout.split('---');
    const version = (verPart || '').trim().split(/\r?\n/).pop()?.trim() || null;
    const binderfs = (binderPart || '').includes('BINDER_OK');
    return { ok: !!version, binderfs, version };
  }

  async detectCapabilities() {
    this.resolveBinaries();

    const [dockerVer, dockerInfo, adbVer, scrcpyVer, avdRes] = await Promise.all([
      safeExec('docker', ['--version'], 4000),
      safeExec('docker', ['info', '--format', '{{.ServerVersion}}'], 4000),
      safeExec(this.bins.adb, ['version'], 4000),
      safeExec(this.bins.scrcpy, ['--version'], 4000),
      safeExec(this.bins.emulator, ['-list-avds'], 4000),
    ]);

    let binderfs = false;
    let dockerReady = dockerVer.ok && dockerInfo.ok;
    let dockerVersion = dockerReady ? dockerInfo.stdout.trim() || dockerVer.stdout.trim() : null;
    this.dockerViaWsl = false;
    this.wslKeepAlive = null;

    if (os.platform() === 'linux') {
      try {
        binderfs = fs.existsSync('/dev/binderfs') || fs.existsSync('/dev/binder');
      } catch {
        binderfs = false;
      }
    } else if (os.platform() === 'win32' && !dockerReady) {
      const wslInfo = await this.ensureWslDockerRunning();
      if (wslInfo.ok) {
        dockerReady = true;
        this.dockerViaWsl = true;
        dockerVersion = `${wslInfo.version} (WSL2 ${this.bins.wslDistro})`;
        binderfs = wslInfo.binderfs;
        if (!this.wslKeepAlive) {
          this.wslKeepAlive = spawn('wsl.exe', ['-d', this.bins.wslDistro, '--', 'sleep', 'infinity'], {
            windowsHide: true,
            stdio: 'ignore',
          });
          this.wslKeepAlive.on('exit', () => {
            this.wslKeepAlive = null;
          });
        }
      }
    }

    const avds = avdRes.ok
      ? avdRes.stdout
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter((s) => s && !s.startsWith('INFO') && !s.startsWith('WARNING'))
      : [];

    const bluestacksInstances = this.bins.bluestacks ? this.parseBlueStacksInstances() : [];
    const adbReady = adbVer.ok;
    const desired = store.state.settings.driverMode || 'auto';

    const realOnline = store.state.phones.filter((p) => p.isReal && p.status === 'online').length;
    let activeMode = 'lab';
    if (desired === 'docker' && dockerReady) {
      activeMode = 'docker';
    } else if (desired === 'auto' && dockerReady && binderfs) {
      activeMode = 'docker';
    } else if (adbReady && realOnline > 0) {
      activeMode = 'adb-live';
    }

    this.capabilities = {
      platform: os.platform(),
      arch: os.arch(),
      dockerAvailable: dockerReady,
      dockerViaWsl: this.dockerViaWsl,
      dockerVersion,
      adbAvailable: adbReady,
      adbPath: adbReady ? this.bins.adb : null,
      adbVersion: adbReady ? adbVer.stdout.split(/\r?\n/)[0]?.trim() : null,
      scrcpyAvailable: scrcpyVer.ok,
      scrcpyPath: scrcpyVer.ok ? this.bins.scrcpy : null,
      emulatorAvailable: avdRes.ok || fs.existsSync(this.bins.emulator),
      emulatorPath: fs.existsSync(this.bins.emulator) ? this.bins.emulator : null,
      avds,
      bluestacksAvailable: !!this.bins.bluestacks,
      bluestacksInstances,
      binderfsAvailable: binderfs,
      activeMode,
      realDeviceCount: realOnline,
      checkedAt: new Date().toISOString(),
    };

    return this.capabilities;
  }

  isDockerLive() {
    return this.capabilities.activeMode === 'docker' && this.capabilities.dockerAvailable;
  }

  isPhoneRealAdb(phone) {
    return !!(this.capabilities.adbAvailable && phone && (phone.isReal || this.isDockerLive()) && this.adbTarget(phone));
  }

  adbTarget(phone) {
    if (!phone) return null;
    if (phone.adbSerial) return phone.adbSerial;
    if (phone.adbPort) return `${phone.adbHost || '127.0.0.1'}:${phone.adbPort}`;
    return null;
  }

  async discoverRealDevices({ probeKnownPorts = true } = {}) {
    if (!this.capabilities.adbAvailable) {
      await this.detectCapabilities();
    }
    if (!this.capabilities.adbAvailable) {
      return { devices: [], error: 'ADB no disponible' };
    }

    // Try connecting known BlueStacks / Redroid local ports without blocking long
    if (probeKnownPorts) {
      const portsToProbe = new Set();
      for (const inst of this.capabilities.bluestacksInstances || []) {
        portsToProbe.add(inst.adbPort);
      }
      for (const p of store.state.phones) {
        if ((p.isReal || this.isDockerLive()) && p.adbPort) {
          portsToProbe.add(Number(p.adbPort));
        }
      }
      await Promise.all(
        Array.from(portsToProbe).map((port) =>
          safeExec(this.bins.adb, ['connect', `127.0.0.1:${port}`], 1800),
        ),
      );
    }

    const listRes = await safeExec(this.bins.adb, ['devices', '-l'], 5000);
    if (!listRes.ok) return { devices: [], error: listRes.stderr };

    const seenSerials = new Set();
    const realFound = [];

    for (const rawLine of listRes.stdout.split(/\r?\n/).slice(1)) {
      const line = rawLine.trim();
      if (!line) continue;
      const parts = line.split(/\s+/);
      const serial = parts[0];
      const state = parts[1];
      if (!serial || !state) continue;
      if (state !== 'device') continue;

      seenSerials.add(serial);

      // Query real device info
      const [modelRes, brandRes, verRes, sdkRes, sizeRes, pkgRes] = await Promise.all([
        safeExec(this.bins.adb, ['-s', serial, 'shell', 'getprop', 'ro.product.model'], 3000),
        safeExec(this.bins.adb, ['-s', serial, 'shell', 'getprop', 'ro.product.brand'], 3000),
        safeExec(this.bins.adb, ['-s', serial, 'shell', 'getprop', 'ro.build.version.release'], 3000),
        safeExec(this.bins.adb, ['-s', serial, 'shell', 'getprop', 'ro.build.version.sdk'], 3000),
        safeExec(this.bins.adb, ['-s', serial, 'shell', 'wm', 'size'], 3000),
        safeExec(this.bins.adb, ['-s', serial, 'shell', 'pm', 'list', 'packages', '-3'], 4000),
      ]);

      const model = modelRes.stdout.trim() || 'Android Real';
      const brand = brandRes.stdout.trim() || 'Android';
      const androidVersion = verRes.stdout.trim() || '13';
      const sdk = sdkRes.stdout.trim() || '33';
      const sizeMatch = sizeRes.stdout.match(/(\d+)x(\d+)/);
      const width = sizeMatch ? Number(sizeMatch[1]) : 1080;
      const height = sizeMatch ? Number(sizeMatch[2]) : 2400;

      const thirdPartyPkgs = pkgRes.ok
        ? pkgRes.stdout
            .split(/\r?\n/)
            .map((l) => l.replace(/^package:/, '').trim())
            .filter(Boolean)
            .slice(0, 30)
            .map((pkg) => ({
              id: pkg,
              name: pkg.split('.').slice(-1)[0] || pkg,
              icon: 'package',
              color: '#0ea5e9',
              system: false,
            }))
        : [];

      // Identify source engine label
      let engineType = 'adb-usb';
      let friendlyName = serial.replace(/[^a-zA-Z0-9_-]/g, '-');
      if (serial.startsWith('emulator-')) {
        engineType = 'avd-emulator';
        const port = serial.split('-')[1];
        friendlyName = `avd-${port}`;
      } else if (serial.startsWith('127.0.0.1:')) {
        const port = Number(serial.split(':')[1]);
        const bsInst = (this.capabilities.bluestacksInstances || []).find((i) => i.adbPort === port);
        if (bsInst) {
          engineType = 'bluestacks';
          friendlyName = `bs-${bsInst.name.toLowerCase()}`;
        } else {
          engineType = 'adb-tcp';
          friendlyName = `android-${port}`;
        }
      }

      let existing = store.state.phones.find(
        (p) =>
          p.adbSerial === serial ||
          (serial.startsWith('127.0.0.1:') && Number(serial.split(':')[1]) === Number(p.adbPort)),
      );
      if (!existing) {
        const baseIdentity = generateIdentityProfile();
        existing = {
          id: `real-${serial.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
          name: friendlyName,
          containerId: serial.slice(0, 12),
          isReal: true,
          engineType,
          adbSerial: serial,
          status: 'online',
          groupId: 'ungrouped',
          image: engineType,
          gpuMode: 'host',
          adbHost: serial.includes(':') ? serial.split(':')[0] : '127.0.0.1',
          adbPort: serial.includes(':') ? Number(serial.split(':')[1]) : 5555,
          createdAt: new Date().toISOString(),
          resources: { memoryMb: 2048, cpus: 4 },
          display: {
            width,
            height,
            dpi: 420,
            fps: 30,
            orientation: width > height ? 'landscape' : 'portrait',
            volume: 70,
            brightness: 85,
            notificationsOpen: false,
            activeView: 'live',
            activeAppId: null,
            searchQuery: '',
            wallpaperVariant: 'ridge-dark',
            lastToast: null,
          },
          identity: {
            ...baseIdentity,
            label: `${brand} ${model}`.trim(),
            brand,
            manufacturer: brand,
            model,
            androidVersion,
            sdk,
            serial,
          },
          gps: {
            enabled: true,
            presetId: 'bsas',
            locationName: 'Buenos Aires, AR',
            lat: -34.603722,
            lng: -58.381592,
            altitude: 25,
            accuracy: 8.5,
            speed: 0,
            updatedAt: new Date().toISOString(),
          },
          network: {
            mode: 'direct',
            usbModemId: null,
            proxyUrl: '',
            publicIp: 'Host LAN / Real',
            lastRotatedAt: null,
          },
          apps: thirdPartyPkgs,
          files: [],
          clipboard: '',
          statsBase: { memMiB: 912, netRxMb: 45, netTxMb: 8, blockReadGb: 2.1, blockWriteGb: 1.4, pids: 610 },
        };
        // Put real devices FIRST in the grid so the user sees them immediately!
        store.state.phones.unshift(existing);
        store.addLog('info', existing.name, `Android REAL conectado vía ADB (${serial} · ${brand} ${model} · Android ${androidVersion}).`);
      } else {
        existing.isReal = true;
        existing.adbSerial = serial;
        existing.engineType = existing.engineType === 'redroid-docker' ? 'redroid-docker' : engineType;
        existing.status = 'online';
        existing.display.activeView = 'live';
        existing.display.width = width;
        existing.display.height = height;
        existing.display.orientation = width > height ? 'landscape' : 'portrait';
        existing.identity.model = model;
        existing.identity.brand = brand;
        existing.identity.androidVersion = androidVersion;
        if (thirdPartyPkgs.length > 0) existing.apps = thirdPartyPkgs;
      }
      realFound.push(existing);
    }

    // Mark previously discovered real devices as offline if no longer connected
    for (const p of store.state.phones) {
      if (p.isReal && p.adbSerial && !seenSerials.has(p.adbSerial)) {
        p.status = 'offline';
        streamManager.stopPhone(p.id);
      }
    }

    this.capabilities.realDeviceCount = realFound.length;
    if (realFound.length > 0 && this.capabilities.activeMode === 'lab') {
      this.capabilities.activeMode = 'adb-live';
    }

    store.save();
    this.emit('phones:updated', store.state.phones);
    this.emit('capabilities:updated', this.capabilities);
    return { devices: realFound, count: realFound.length };
  }

  async connectAdbAddress(address) {
    if (!this.capabilities.adbAvailable) await this.detectCapabilities();
    const clean = String(address || '').trim();
    if (!clean) throw new Error('Dirección ADB requerida (ej. 127.0.0.1:5555).');
    const res = await safeExec(this.bins.adb, ['connect', clean], 6000);
    if (!res.ok) throw new Error(res.stderr || 'Error conectando ADB');
    const disc = await this.discoverRealDevices({ probeKnownPorts: false });
    store.addLog('info', 'adb', `ADB connect ${clean}: ${res.stdout.trim()}`);
    return { output: res.stdout.trim(), ...disc };
  }

  async launchAndroidEngine({ engine, name, headless = true }) {
    await this.detectCapabilities();

    if (engine === 'avd') {
      const avdName = name || this.capabilities.avds[0];
      if (!avdName) throw new Error('No hay AVDs disponibles en Android SDK.');
      const args = ['-avd', avdName, '-no-audio', '-no-boot-anim', '-gpu', 'auto'];
      if (headless) args.push('-no-window');
      const child = spawn(this.bins.emulator, args, {
        detached: true,
        stdio: 'ignore',
        windowsHide: headless,
      });
      child.unref();
      store.addLog('info', 'emulator', `Iniciando Android Emulator real (${avdName}${headless ? ', modo headless' : ''})...`);
      return { ok: true, engine: 'avd', name: avdName, pid: child.pid, message: `Arrancando ${avdName}. En 15–30 segundos aparecerá en vivo en el panel.` };
    }

    if (engine === 'bluestacks') {
      if (!this.bins.bluestacks) throw new Error('BlueStacks no está instalado.');
      const instanceName = name || this.capabilities.bluestacksInstances[0]?.name || 'Pie64';
      const child = spawn(this.bins.bluestacks, ['--instance', instanceName], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
      store.addLog('info', 'bluestacks', `Iniciando instancia BlueStacks real (${instanceName})...`);
      return { ok: true, engine: 'bluestacks', name: instanceName, pid: child.pid, message: `Arrancando BlueStacks (${instanceName}). En 15–25s se conectará automáticamente por ADB.` };
    }

    throw new Error(`Motor desconocido: ${engine}`);
  }

  launchScrcpyWindow(phoneId) {
    const phone = store.getPhone(phoneId);
    if (!phone || !phone.adbSerial) {
      throw new Error('Este teléfono no está vinculado a un dispositivo Android real por ADB.');
    }
    if (!this.capabilities.scrcpyAvailable) {
      throw new Error('Scrcpy no encontrado.');
    }
    const child = spawn(
      this.bins.scrcpy,
      ['-s', phone.adbSerial, '--window-title', `ProteoMesh 60FPS — ${phone.name}`, '--max-size', '1080'],
      { detached: true, stdio: 'ignore' },
    );
    child.unref();
    store.addLog('info', phone.name, `Ventana nativa Scrcpy 60 FPS abierta para ${phone.adbSerial}.`);
    return { ok: true, serial: phone.adbSerial };
  }

  async createPhone(opts = {}) {
    const name = (opts.name || store.nextPhoneName())
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-');

    if (store.getPhone(name)) {
      throw new Error(`Ya existe un CloudPhone con el nombre "${name}".`);
    }

    const adbPort = Number(opts.adbPort) || store.nextAdbPort();
    const identity = {
      ...generateIdentityProfile({ presetId: opts.presetId, carrierId: opts.carrierId }),
      ...(opts.identity || {}),
    };

    const phone = {
      id: name,
      name,
      containerId: generateContainerId(),
      isReal: this.isDockerLive(),
      engineType: this.isDockerLive() ? 'redroid-docker' : 'lab-sim',
      adbSerial: this.isDockerLive() ? `127.0.0.1:${adbPort}` : null,
      status: opts.autoStart === false ? 'offline' : 'online',
      groupId: opts.groupId || 'ungrouped',
      image: opts.image || store.state.settings.redroidImage || 'redroid/redroid:13.0.0-latest',
      gpuMode: opts.gpuMode || 'guest',
      adbHost: '127.0.0.1',
      adbPort,
      createdAt: new Date().toISOString(),
      resources: {
        memoryMb: Number(opts.memoryMb) || store.state.settings.defaultMemoryMb || 2048,
        cpus: Number(opts.cpus) || store.state.settings.defaultCpus || 2,
      },
      display: {
        width: Number(opts.width) || store.state.settings.defaultWidth || 720,
        height: Number(opts.height) || store.state.settings.defaultHeight || 1280,
        dpi: Number(opts.dpi) || store.state.settings.defaultDpi || 320,
        fps: Number(opts.fps) || store.state.settings.defaultFps || 30,
        orientation: 'portrait',
        volume: 70,
        brightness: 80,
        notificationsOpen: false,
        activeView: this.isDockerLive() ? 'live' : 'home',
        activeAppId: null,
        searchQuery: '',
        wallpaperVariant: 'ridge-dark',
        lastToast: 'Instancia iniciada',
      },
      identity,
      gps: {
        enabled: true,
        presetId: opts.gps?.presetId || 'bsas',
        locationName: opts.gps?.locationName || 'Buenos Aires, AR',
        lat: Number(opts.gps?.lat ?? -34.603722),
        lng: Number(opts.gps?.lng ?? -58.381592),
        altitude: Number(opts.gps?.altitude ?? 25),
        accuracy: Number(opts.gps?.accuracy ?? 8.5),
        speed: 0,
        updatedAt: new Date().toISOString(),
      },
      network: {
        mode: opts.proxyUrl ? 'proxy' : opts.usbModemId ? 'usb-modem' : 'direct',
        usbModemId: opts.usbModemId || null,
        proxyUrl: opts.proxyUrl || '',
        publicIp: `181.${Math.floor(20 + Math.random() * 180)}.${Math.floor(1 + Math.random() * 250)}.${Math.floor(2 + Math.random() * 250)}`,
        lastRotatedAt: null,
      },
      apps: DEFAULT_APPS.map((a) => ({ ...a })),
      files: [
        { path: '/sdcard/Download', type: 'dir', size: 4096, modified: new Date().toISOString().slice(0, 16).replace('T', ' ') },
        { path: '/sdcard/DCIM/Camera', type: 'dir', size: 4096, modified: new Date().toISOString().slice(0, 16).replace('T', ' ') },
      ],
      clipboard: '',
      statsBase: {
        memMiB: Math.round((520 + Math.random() * 290) * 10) / 10,
        netRxMb: Math.round((10 + Math.random() * 240) * 10) / 10,
        netTxMb: Math.round((1 + Math.random() * 3) * 100) / 100,
        blockReadGb: Math.round((1.2 + Math.random() * 1.8) * 100) / 100,
        blockWriteGb: Math.round((1.1 + Math.random() * 1.1) * 100) / 100,
        pids: Math.floor(860 + Math.random() * 160),
      },
    };

    const dockerCommand = formatDockerCommand(phone, { dataRoot: store.state.settings.dataRoot });

    if (this.isDockerLive()) {
      const hostCaFile = await this.resolveHostCaFile();
      const args = buildRedroidDockerArgs(phone, { dataRoot: store.state.settings.dataRoot, hostCaFile });
      const res = await this.dockerExec(args, 60000);
      if (res.ok && res.stdout.trim()) {
        phone.containerId = res.stdout.trim().slice(0, 12);
        phone.isReal = true;
        phone.engineType = 'redroid-docker';
        phone.adbSerial = `127.0.0.1:${phone.adbPort}`;
        phone.display.activeView = 'live';
        this.scheduleAdbAutoConnect(phone);
      } else {
        throw new Error(`Docker run falló: ${res.stderr}`);
      }
    }

    store.state.phones.push(phone);
    store.addLog('info', phone.name, `CloudPhone creado (${identity.label}, IMEI ${identity.imei}, puerto ADB ${adbPort}).`);
    this.emit('phones:updated', store.state.phones);

    return { phone, dockerCommand };
  }

  scheduleAdbAutoConnect(phone) {
    if (!this.capabilities.adbAvailable) return;
    const target = this.adbTarget(phone);
    let tries = 0;
    const tick = async () => {
      tries += 1;
      const res = await safeExec(this.bins.adb, ['connect', target], 4000);
      if (res.ok && /connected/i.test(res.stdout)) {
        const boot = await safeExec(this.bins.adb, ['-s', target, 'shell', 'getprop', 'sys.boot_completed'], 3000);
        if (boot.ok && boot.stdout.trim() === '1') {
          await this.discoverRealDevices({ probeKnownPorts: false }).catch(() => {});
          streamManager.triggerNow(phone.id);
          return;
        }
      }
      if (tries < 20) setTimeout(tick, 2000);
    };
    setTimeout(tick, 2500);
  }

  async powerPhone(phoneId, action) {
    const phone = store.getPhone(phoneId);
    if (!phone) throw new Error('CloudPhone no encontrado.');

    if (action === 'toggle') {
      action = phone.status === 'online' ? 'stop' : 'start';
    }

    if (this.isDockerLive() && (!phone.engineType || phone.engineType === 'redroid-docker' || phone.engineType === 'lab-sim')) {
      const inspect = await this.dockerExec(['inspect', '--format', '{{.Id}}', phone.name], 8000);
      if (!inspect.ok && (action === 'start' || action === 'restart')) {
        // Container doesn't exist in Docker yet — deploy real Redroid container now!
        if (!phone.image || phone.image === 'redroid/redroid:13.0.0-latest') {
          phone.image = store.state.settings.redroidImage || 'redroid/redroid:13.0.0_64only-latest';
        }
        const hostCaFile = await this.resolveHostCaFile();
        const args = buildRedroidDockerArgs(phone, { dataRoot: store.state.settings.dataRoot, hostCaFile });
        const runRes = await this.dockerExec(args, 60000);
        if (!runRes.ok) throw new Error(`docker run falló: ${runRes.stderr}`);
        phone.containerId = runRes.stdout.trim().slice(0, 12);
        phone.isReal = true;
        phone.engineType = 'redroid-docker';
        phone.adbSerial = `127.0.0.1:${phone.adbPort}`;
        phone.display.activeView = 'live';
        this.scheduleAdbAutoConnect(phone);
      } else if (inspect.ok) {
        const cmd = action === 'restart' ? 'restart' : action === 'stop' ? 'stop' : 'start';
        const res = await this.dockerExec([cmd, phone.name], 25000);
        if (!res.ok) throw new Error(`docker ${cmd} falló: ${res.stderr}`);
        phone.containerId = inspect.stdout.trim().slice(0, 12);
        phone.isReal = true;
        phone.engineType = 'redroid-docker';
        phone.adbSerial = `127.0.0.1:${phone.adbPort}`;
        if (cmd === 'stop') {
          streamManager.stopPhone(phone.id);
        } else {
          phone.display.activeView = 'live';
          this.scheduleAdbAutoConnect(phone);
        }
      }
    } else if (phone.isReal && phone.adbSerial && this.capabilities.adbAvailable) {
      if (action === 'stop') {
        if (phone.engineType === 'avd-emulator') {
          await safeExec(this.bins.adb, ['-s', phone.adbSerial, 'emu', 'kill'], 6000);
        } else {
          await safeExec(this.bins.adb, ['-s', phone.adbSerial, 'shell', 'input', 'keyevent', 'KEYCODE_POWER'], 4000);
        }
        streamManager.stopPhone(phone.id);
      } else if (action === 'restart') {
        await safeExec(this.bins.adb, ['-s', phone.adbSerial, 'reboot'], 6000);
      } else if (action === 'start' && phone.engineType === 'avd-emulator') {
        await this.launchAndroidEngine({ engine: 'avd', headless: true });
      }
    }

    if (action === 'stop') {
      phone.status = 'offline';
      phone.display.notificationsOpen = false;
      store.addLog('warn', phone.name, 'Instancia detenida.');
    } else if (action === 'start') {
      phone.status = 'online';
      phone.display.lastToast = 'Instancia encendida';
      store.addLog('info', phone.name, 'Instancia iniciada.');
    } else if (action === 'restart') {
      phone.status = 'online';
      if (!phone.isReal) {
        phone.display.activeView = 'home';
        phone.display.activeAppId = null;
      }
      phone.display.notificationsOpen = false;
      phone.display.lastToast = 'Reiniciado';
      store.addLog('info', phone.name, 'Instancia reiniciada y stream reconectado.');
    }

    store.save();
    this.emit('phone:updated', phone);
    return phone;
  }

  async deletePhone(phoneId) {
    const idx = store.state.phones.findIndex((p) => p.id === phoneId || p.name === phoneId);
    if (idx === -1) throw new Error('CloudPhone no encontrado.');
    const [phone] = store.state.phones.splice(idx, 1);
    streamManager.stopPhone(phone.id);

    if (phone.isReal && phone.engineType === 'avd-emulator' && phone.adbSerial && this.capabilities.adbAvailable) {
      await safeExec(this.bins.adb, ['-s', phone.adbSerial, 'emu', 'kill'], 6000);
    } else if (this.isDockerLive()) {
      await this.dockerExec(['rm', '-f', phone.name], 15000);
    }

    store.addLog('warn', phone.name, `CloudPhone eliminado (${phone.containerId}).`);
    this.emit('phones:updated', store.state.phones);
    return { deleted: phone.id };
  }

  async sendInput(phoneId, input) {
    const phone = store.getPhone(phoneId);
    if (!phone) throw new Error('CloudPhone no encontrado.');
    if (phone.status !== 'online') {
      throw new Error(`${phone.name} está apagado.`);
    }

    const target = this.adbTarget(phone);
    if (this.isPhoneRealAdb(phone)) {
      const devW = phone.display?.width || 1080;
      const devH = phone.display?.height || 2400;

      switch (input.type) {
        case 'tap': {
          const px = input.norm ? Math.round(input.x * devW) : Math.round(input.x);
          const py = input.norm ? Math.round(input.y * devH) : Math.round(input.y);
          await safeExec(this.bins.adb, ['-s', target, 'shell', 'input', 'tap', String(px), String(py)], 5000);
          break;
        }
        case 'swipe': {
          const x1 = input.norm ? Math.round(input.x1 * devW) : Math.round(input.x1);
          const y1 = input.norm ? Math.round(input.y1 * devH) : Math.round(input.y1);
          const x2 = input.norm ? Math.round(input.x2 * devW) : Math.round(input.x2);
          const y2 = input.norm ? Math.round(input.y2 * devH) : Math.round(input.y2);
          await safeExec(
            this.bins.adb,
            ['-s', target, 'shell', 'input', 'swipe', String(x1), String(y1), String(x2), String(y2), String(Math.round(input.duration || 240))],
            5000,
          );
          break;
        }
        case 'keyevent':
          await safeExec(this.bins.adb, ['-s', target, 'shell', 'input', 'keyevent', String(input.keycode)], 5000);
          break;
        case 'text':
        case 'clipboard': {
          const safeText = String(input.text || '').replace(/\s/g, '%s');
          await safeExec(this.bins.adb, ['-s', target, 'shell', 'input', 'text', safeText], 5000);
          break;
        }
        case 'notifications':
          await safeExec(
            this.bins.adb,
            ['-s', target, 'shell', 'cmd', 'statusbar', phone.display.notificationsOpen ? 'collapse' : 'expand-notifications'],
            5000,
          );
          phone.display.notificationsOpen = !phone.display.notificationsOpen;
          break;
        case 'rotate':
          await safeExec(this.bins.adb, ['-s', target, 'shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0'], 4000);
          await safeExec(
            this.bins.adb,
            ['-s', target, 'shell', 'settings', 'put', 'system', 'user_rotation', phone.display.orientation === 'portrait' ? '1' : '0'],
            4000,
          );
          phone.display.orientation = phone.display.orientation === 'portrait' ? 'landscape' : 'portrait';
          break;
        case 'launch_app': {
          const pkg = String(input.packageName);
          const resolved = await safeExec(this.bins.adb, ['-s', target, 'shell', 'cmd', 'package', 'resolve-activity', '--brief', pkg], 5000);
          const act = resolved.ok ? resolved.stdout.trim().split(/\r?\n/).pop()?.trim() : '';
          if (act && act.includes('/')) {
            await safeExec(this.bins.adb, ['-s', target, 'shell', 'am', 'start', '-n', act], 6000);
          } else {
            await safeExec(
              this.bins.adb,
              ['-s', target, 'shell', 'monkey', '-p', pkg, '-c', 'android.intent.category.LAUNCHER', '1'],
              6000,
            );
          }
          break;
        }
      }

      // Immediately refresh live screen stream after user action
      streamManager.triggerNow(phone.id);
      setTimeout(() => streamManager.triggerNow(phone.id), 350);
      store.save();
      this.emit('phone:updated', phone);
      return phone;
    }

    // Lab simulated state transitions
    switch (input.type) {
      case 'keyevent': {
        const code = String(input.keycode).toUpperCase();
        if (code === 'KEYCODE_VOLUME_UP' || code === '24') {
          phone.display.volume = Math.min(100, (phone.display.volume ?? 65) + 10);
          phone.display.lastToast = `Volumen ${phone.display.volume}%`;
        } else if (code === 'KEYCODE_VOLUME_DOWN' || code === '25') {
          phone.display.volume = Math.max(0, (phone.display.volume ?? 65) - 10);
          phone.display.lastToast = `Volumen ${phone.display.volume}%`;
        } else if (code === 'KEYCODE_HOME' || code === '3') {
          phone.display.notificationsOpen = false;
          phone.display.activeAppId = null;
          phone.display.activeView = 'home';
        } else if (code === 'KEYCODE_BACK' || code === '4') {
          if (phone.display.notificationsOpen) {
            phone.display.notificationsOpen = false;
          } else if (phone.display.activeView === 'app') {
            phone.display.activeAppId = null;
            phone.display.activeView = 'drawer';
          } else if (phone.display.activeView === 'drawer' || phone.display.activeView === 'recents') {
            phone.display.activeView = 'home';
          }
        } else if (code === 'KEYCODE_APP_SWITCH' || code === '187') {
          phone.display.notificationsOpen = false;
          phone.display.activeView = phone.display.activeView === 'recents' ? 'home' : 'recents';
        }
        break;
      }
      case 'notifications':
        phone.display.notificationsOpen = !phone.display.notificationsOpen;
        break;
      case 'rotate':
        phone.display.orientation = phone.display.orientation === 'portrait' ? 'landscape' : 'portrait';
        phone.display.lastToast = phone.display.orientation === 'landscape' ? 'Modo horizontal' : 'Modo vertical';
        break;
      case 'open_drawer':
        phone.display.notificationsOpen = false;
        phone.display.activeAppId = null;
        phone.display.activeView = 'drawer';
        break;
      case 'open_app':
        phone.display.notificationsOpen = false;
        phone.display.activeView = 'app';
        phone.display.activeAppId = input.appId;
        break;
      case 'text':
        phone.clipboard = String(input.text || '');
        phone.display.searchQuery = String(input.text || '');
        phone.display.lastToast = `Texto enviado: ${phone.clipboard.slice(0, 22)}`;
        break;
      case 'clipboard':
        phone.clipboard = String(input.text || '');
        phone.display.lastToast = 'Portapapeles sincronizado';
        break;
      case 'display_config':
        if (input.width) phone.display.width = Number(input.width);
        if (input.height) phone.display.height = Number(input.height);
        if (input.dpi) phone.display.dpi = Number(input.dpi);
        if (input.fps) phone.display.fps = Number(input.fps);
        phone.display.lastToast = `${phone.display.width}x${phone.display.height} @ ${phone.display.dpi}dpi`;
        break;
    }

    store.save();
    this.emit('phone:updated', phone);
    return phone;
  }

  async captureScreenshot(phoneId) {
    const phone = store.getPhone(phoneId);
    if (!phone) throw new Error('CloudPhone no encontrado.');
    if (this.isPhoneRealAdb(phone)) {
      const res = await safeExecBuffer(this.bins.adb, ['-s', this.adbTarget(phone), 'exec-out', 'screencap', '-p'], 8000);
      if (res.ok && res.buffer && res.buffer.length > 64) {
        return { mode: 'real', buffer: res.buffer };
      }
    }
    return { mode: 'client-render', phone };
  }

  async updateIdentity(phoneId, patch) {
    const phone = store.getPhone(phoneId);
    if (!phone) throw new Error('CloudPhone no encontrado.');
    phone.identity = { ...phone.identity, ...patch };

    if (this.isPhoneRealAdb(phone) && phone.status === 'online') {
      const target = this.adbTarget(phone);
      await safeExec(this.bins.adb, ['-s', target, 'shell', 'setprop', 'persist.sys.timezone', phone.identity.timezone]);
      await safeExec(this.bins.adb, ['-s', target, 'shell', 'setprop', 'gsm.operator.alpha', phone.identity.carrierName]);
    }

    phone.display.lastToast = `Identidad actualizada (${phone.identity.model})`;
    store.addLog('info', phone.name, `Perfil de identidad actualizado: ${phone.identity.model} · IMEI ${phone.identity.imei}`);
    this.emit('phone:updated', phone);
    return phone;
  }

  async applyGps(phoneIds, gpsPayload) {
    const updated = [];
    for (const id of phoneIds) {
      const phone = store.getPhone(id);
      if (!phone) continue;
      phone.gps = {
        ...phone.gps,
        enabled: gpsPayload.enabled ?? true,
        presetId: gpsPayload.presetId || 'custom',
        locationName: gpsPayload.locationName || `${Number(gpsPayload.lat).toFixed(4)}, ${Number(gpsPayload.lng).toFixed(4)}`,
        lat: Number(gpsPayload.lat),
        lng: Number(gpsPayload.lng),
        altitude: Number(gpsPayload.altitude ?? 20),
        accuracy: Number(gpsPayload.accuracy ?? 8.0),
        speed: Number(gpsPayload.speed ?? 0),
        updatedAt: new Date().toISOString(),
      };

      if (this.isPhoneRealAdb(phone) && phone.status === 'online') {
        const target = this.adbTarget(phone);
        const locStr = `${phone.gps.lat.toFixed(6)},${phone.gps.lng.toFixed(6)}`;
        const accStr = String(phone.gps.accuracy || 5.0);

        if (phone.engineType === 'avd-emulator') {
          await safeExec(this.bins.adb, ['-s', target, 'emu', 'geo', 'fix', String(phone.gps.lng), String(phone.gps.lat), String(phone.gps.altitude)], 5000);
        } else if (this.isDockerLive() && phone.engineType === 'redroid-docker') {
          // Real system-level GPS + Fused location injection in Redroid Android 13 via root container exec
          await this.dockerExec(['exec', phone.name, 'appops', 'set', '--uid', '0', 'android:mock_location', 'allow'], 5000);
          await this.dockerExec(['exec', phone.name, 'appops', 'set', '--uid', '2000', 'android:mock_location', 'allow'], 5000);
          await this.dockerExec(['exec', phone.name, 'cmd', 'location', 'set-location-enabled', 'true'], 5000);
          for (const provider of ['gps', 'fused']) {
            await this.dockerExec(['exec', phone.name, 'cmd', 'location', 'providers', 'add-test-provider', provider], 5000);
            await this.dockerExec(['exec', phone.name, 'cmd', 'location', 'providers', 'set-test-provider-enabled', provider, 'true'], 5000);
            await this.dockerExec(
              ['exec', phone.name, 'cmd', 'location', 'providers', 'set-test-provider-location', provider, '--location', locStr, '--accuracy', accStr],
              5000,
            );
          }
        } else {
          await safeExec(this.bins.adb, ['-s', target, 'shell', 'appops', 'set', '--uid', '2000', 'android:mock_location', 'allow'], 5000);
          await safeExec(this.bins.adb, ['-s', target, 'shell', 'cmd', 'location', 'set-location-enabled', 'true'], 5000);
          for (const provider of ['gps', 'fused']) {
            await safeExec(this.bins.adb, ['-s', target, 'shell', 'cmd', 'location', 'providers', 'add-test-provider', provider], 5000);
            await safeExec(this.bins.adb, ['-s', target, 'shell', 'cmd', 'location', 'providers', 'set-test-provider-enabled', provider, 'true'], 5000);
            await safeExec(
              this.bins.adb,
              ['-s', target, 'shell', 'cmd', 'location', 'providers', 'set-test-provider-location', provider, '--location', locStr, '--accuracy', accStr],
              5000,
            );
          }
        }
      }

      phone.display.lastToast = `GPS: ${phone.gps.locationName}`;
      updated.push(phone);
    }

    store.addLog('info', 'gps', `Geolocalización aplicada a ${updated.length} instancia(s): ${gpsPayload.locationName || `${gpsPayload.lat}, ${gpsPayload.lng}`}`);
    this.emit('phones:updated', store.state.phones);
    return updated;
  }

  async applyNetwork(phoneId, netConfig) {
    const phone = store.getPhone(phoneId);
    if (!phone) throw new Error('CloudPhone no encontrado.');

    phone.network = {
      ...phone.network,
      mode: netConfig.mode || 'direct',
      usbModemId: netConfig.usbModemId || null,
      proxyUrl: netConfig.proxyUrl || '',
    };

    if (phone.network.mode === 'usb-modem' && phone.network.usbModemId) {
      const modem = store.state.usbModems.find((m) => m.id === phone.network.usbModemId);
      if (modem) phone.network.publicIp = modem.currentIp;
    } else if (phone.network.mode === 'proxy' && phone.network.proxyUrl) {
      const match = phone.network.proxyUrl.match(/(\d+\.\d+\.\d+\.\d+)/);
      if (match) phone.network.publicIp = match[1];
    }

    if (this.isPhoneRealAdb(phone) && phone.status === 'online') {
      const target = this.adbTarget(phone);
      const proxyVal = phone.network.mode === 'proxy' && phone.network.proxyUrl
        ? phone.network.proxyUrl.replace(/^https?:\/\/|^socks5:\/\//, '')
        : ':0';
      await safeExec(this.bins.adb, ['-s', target, 'shell', 'settings', 'put', 'global', 'http_proxy', proxyVal], 5000);
    }

    phone.display.lastToast = phone.network.mode === 'direct' ? 'Red directa' : `Red: ${phone.network.mode}`;
    store.addLog('info', phone.name, `Red actualizada (${phone.network.mode}, IP ${phone.network.publicIp}).`);
    this.emit('phone:updated', phone);
    return phone;
  }

  async scanUsbModems() {
    const discovered = [];
    if (this.capabilities.adbAvailable) {
      const res = await safeExec(this.bins.adb, ['devices', '-l'], 6000);
      if (res.ok) {
        const lines = res.stdout.split(/\r?\n/).slice(1);
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('127.0.0.1:') || trimmed.startsWith('localhost:') || trimmed.startsWith('emulator-')) continue;
          const parts = trimmed.split(/\s+/);
          const serial = parts[0];
          const state = parts[1];
          if (!serial || !state) continue;
          const modelMatch = trimmed.match(/model:([^\s]+)/);
          const existing = store.state.usbModems.find((m) => m.serial === serial);
          if (!existing) {
            const modem = {
              id: `usb-${serial.slice(-6)}`,
              serial,
              model: modelMatch ? modelMatch[1].replace(/_/g, ' ') : 'Android USB Modem',
              carrier: '4G LTE USB',
              status: state === 'device' ? 'online' : 'offline',
              proxyPort: 10800 + store.state.usbModems.length,
              currentIp: 'Detectando...',
              rotationCount: 0,
              lastRotatedAt: null,
              autoRotateMin: 0,
              realDevice: true,
            };
            store.state.usbModems.push(modem);
            discovered.push(modem);
          } else {
            existing.status = state === 'device' ? 'online' : 'offline';
          }
        }
        store.save();
      }
    }

    store.addLog('info', 'usb', `Escaneo USB completado (${store.state.usbModems.filter((m) => m.status === 'online').length}/${store.state.usbModems.length} activos).`);
    this.emit('usb:updated', store.state.usbModems);
    return { modems: store.state.usbModems, newlyDiscovered: discovered.length };
  }

  async addUsbModem(payload = {}) {
    const idx = store.state.usbModems.length + 1;
    const modem = {
      id: `usb-modem-${idx}-${crypto.randomBytes(2).toString('hex')}`,
      serial: payload.serial || `R58M${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      model: payload.model || `Dongle 4G USB #${idx} (Android Tethering)`,
      carrier: payload.carrier || 'Movistar 4G LTE',
      status: 'online',
      proxyPort: Number(payload.proxyPort) || 10800 + idx,
      currentIp: `186.${Math.floor(10 + Math.random() * 200)}.${Math.floor(1 + Math.random() * 250)}.${Math.floor(2 + Math.random() * 250)}`,
      rotationCount: 0,
      lastRotatedAt: new Date().toISOString(),
      autoRotateMin: Number(payload.autoRotateMin) || 0,
      realDevice: false,
    };
    store.state.usbModems.push(modem);
    store.addLog('info', 'usb', `Módem USB registrado: ${modem.model} (${modem.serial}).`);
    this.emit('usb:updated', store.state.usbModems);
    return modem;
  }

  async rotateUsbModem(modemId) {
    const modem = store.state.usbModems.find((m) => m.id === modemId);
    if (!modem) throw new Error('Módem USB no encontrado.');

    const prevIp = modem.currentIp;
    if (modem.realDevice && this.capabilities.adbAvailable) {
      await safeExec(this.bins.adb, ['-s', modem.serial, 'shell', 'cmd', 'connectivity', 'airplane-mode', 'enable'], 6000);
      await new Promise((r) => setTimeout(r, 2500));
      await safeExec(this.bins.adb, ['-s', modem.serial, 'shell', 'cmd', 'connectivity', 'airplane-mode', 'disable'], 6000);
      await new Promise((r) => setTimeout(r, 2500));
      const ipRes = await safeExec(this.bins.adb, ['-s', modem.serial, 'shell', 'curl', '-s', 'https://api.ipify.org'], 8000);
      modem.currentIp = ipRes.ok && /^\d+\.\d+\.\d+\.\d+$/.test(ipRes.stdout.trim())
        ? ipRes.stdout.trim()
        : `186.${Math.floor(10 + Math.random() * 200)}.${Math.floor(1 + Math.random() * 250)}.${Math.floor(2 + Math.random() * 250)}`;
    } else {
      await new Promise((r) => setTimeout(r, 450));
      modem.currentIp = `186.${Math.floor(10 + Math.random() * 200)}.${Math.floor(1 + Math.random() * 250)}.${Math.floor(2 + Math.random() * 250)}`;
    }

    modem.rotationCount = (modem.rotationCount || 0) + 1;
    modem.lastRotatedAt = new Date().toISOString();

    const affectedPhones = [];
    for (const phone of store.state.phones) {
      if (phone.network.mode === 'usb-modem' && phone.network.usbModemId === modem.id) {
        phone.network.publicIp = modem.currentIp;
        phone.network.lastRotatedAt = modem.lastRotatedAt;
        phone.display.lastToast = `IP rotada: ${modem.currentIp}`;
        affectedPhones.push(phone.name);
      }
    }

    store.addLog('info', 'usb', `Rotación IP USB (${modem.serial}): ${prevIp} → ${modem.currentIp}`);
    this.emit('usb:updated', store.state.usbModems);
    this.emit('phones:updated', store.state.phones);
    return { modem, previousIp: prevIp, newIp: modem.currentIp, affectedPhones };
  }

  async rotatePhoneIp(phoneId) {
    const phone = store.getPhone(phoneId);
    if (!phone) throw new Error('CloudPhone no encontrado.');

    if (phone.network.mode === 'usb-modem' && phone.network.usbModemId) {
      return this.rotateUsbModem(phone.network.usbModemId);
    }

    const prevIp = phone.network.publicIp;
    const newIp = `181.${Math.floor(20 + Math.random() * 190)}.${Math.floor(1 + Math.random() * 250)}.${Math.floor(2 + Math.random() * 250)}`;
    phone.network.publicIp = newIp;
    phone.network.lastRotatedAt = new Date().toISOString();
    phone.display.lastToast = `Nueva IP: ${newIp}`;
    store.addLog('info', phone.name, `IP rotada: ${prevIp} → ${newIp}`);
    this.emit('phone:updated', phone);
    return { previousIp: prevIp, newIp, phone };
  }

  async installApk(phoneIds, { apkId, filePath, originalName }) {
    let apkRecord = apkId ? store.state.apks.find((a) => a.id === apkId) : null;
    if (!apkRecord && originalName) {
      const cleanLabel = originalName.replace(/\.apk$/i, '').replace(/[_-]+/g, ' ').slice(0, 18);
      const pkg = `com.app.${cleanLabel.toLowerCase().replace(/[^a-z0-9]/g, '') || 'custom'}`;
      const sizeBytes = filePath && fs.existsSync(filePath) ? fs.statSync(filePath).size : 1024 * 1024 * 12;
      apkRecord = {
        id: `apk-${crypto.randomBytes(4).toString('hex')}`,
        name: originalName,
        packageName: pkg,
        appLabel: cleanLabel,
        sizeBytes,
        filePath: filePath || null,
        uploadedAt: new Date().toISOString(),
        builtIn: false,
      };
      store.state.apks.unshift(apkRecord);
    }
    if (!apkRecord) throw new Error('APK no encontrado.');

    const results = [];
    for (const id of phoneIds) {
      const phone = store.getPhone(id);
      if (!phone) continue;

      if (this.isPhoneRealAdb(phone) && phone.status === 'online') {
        if (!apkRecord.filePath || !fs.existsSync(apkRecord.filePath)) {
          results.push({
            phoneId: phone.id,
            ok: false,
            error: 'Sube el archivo .apk real desde tu PC para instalarlo vía ADB.',
          });
          continue;
        }
        const res = await safeExec(this.bins.adb, ['-s', this.adbTarget(phone), 'install', '-r', '-g', apkRecord.filePath], 90000);
        if (!res.ok) {
          results.push({ phoneId: phone.id, ok: false, error: res.stderr || res.stdout });
          continue;
        }
        // Refresh real installed apps list
        const pkgRes = await safeExec(this.bins.adb, ['-s', this.adbTarget(phone), 'shell', 'pm', 'list', 'packages', '-3'], 4000);
        if (pkgRes.ok) {
          phone.apps = pkgRes.stdout
            .split(/\r?\n/)
            .map((l) => l.replace(/^package:/, '').trim())
            .filter(Boolean)
            .slice(0, 30)
            .map((pkg) => ({
              id: pkg,
              name: pkg.split('.').slice(-1)[0] || pkg,
              icon: 'package',
              color: '#0ea5e9',
              system: false,
            }));
        }
        streamManager.triggerNow(phone.id);
        results.push({ phoneId: phone.id, ok: true, real: true });
        continue;
      }

      if (!phone.apps.some((a) => a.id === apkRecord.packageName)) {
        phone.apps.push({
          id: apkRecord.packageName,
          name: apkRecord.appLabel,
          icon: 'package',
          color: '#0ea5e9',
          system: false,
        });
      }
      phone.display.lastToast = `APK instalado: ${apkRecord.appLabel}`;
      results.push({ phoneId: phone.id, ok: true });
    }

    const okCount = results.filter((r) => r.ok).length;
    const failed = results.find((r) => !r.ok);
    if (okCount === 0 && failed) {
      throw new Error(failed.error);
    }

    store.addLog('info', 'apk', `Instalado "${apkRecord.name}" en ${okCount}/${results.length} instancia(s).`);
    this.emit('phones:updated', store.state.phones);
    return { apk: apkRecord, results };
  }

  async createBackup(phoneId, note = '') {
    const phone = store.getPhone(phoneId);
    if (!phone) throw new Error('CloudPhone no encontrado.');

    const id = `bkp-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const filename = `${phone.name}_${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.proteobak.json`;
    const filePath = path.join(BACKUPS_DIR, filename);

    const snapshotPayload = {
      schema: 'proteomesh-backup-v1',
      createdAt: new Date().toISOString(),
      note,
      phone: structuredClone(phone),
    };

    fs.writeFileSync(filePath, JSON.stringify(snapshotPayload, null, 2), 'utf8');
    const stat = fs.statSync(filePath);

    const record = {
      id,
      phoneId: phone.id,
      phoneName: phone.name,
      filename,
      sizeBytes: stat.size,
      virtualDataMb: Math.round((phone.statsBase?.blockWriteGb || 1.5) * 1024),
      type: phone.isReal ? 'adb-profile-snapshot' : 'profile+data-snapshot',
      note: note || `Copia de seguridad (${phone.identity.model}, ${phone.apps.length} apps)`,
      createdAt: snapshotPayload.createdAt,
      identitySummary: `${phone.identity.model} · IMEI ${phone.identity.imei}`,
    };

    store.state.backups.unshift(record);
    phone.display.lastToast = 'Backup creado';
    store.addLog('info', phone.name, `Copia de seguridad creada: ${filename}`);
    this.emit('backups:updated', store.state.backups);
    return record;
  }

  async restoreBackup(backupId, targetPhoneId = null) {
    const record = store.state.backups.find((b) => b.id === backupId);
    if (!record) throw new Error('Copia de seguridad no encontrada.');
    const filePath = path.join(BACKUPS_DIR, record.filename);
    if (!fs.existsSync(filePath)) throw new Error('Archivo de backup no encontrado en disco.');

    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const snap = parsed.phone;
    const phone = store.getPhone(targetPhoneId || record.phoneId);
    if (!phone) {
      snap.status = 'online';
      snap.display.lastToast = 'Restaurado desde backup';
      store.state.phones.push(snap);
      store.addLog('info', snap.name, `Instancia recreada desde copia de seguridad ${record.filename}.`);
      this.emit('phones:updated', store.state.phones);
      return snap;
    }

    phone.identity = structuredClone(snap.identity);
    phone.gps = structuredClone(snap.gps);
    phone.apps = structuredClone(snap.apps);
    phone.files = structuredClone(snap.files);
    phone.groupId = snap.groupId;
    phone.display.lastToast = 'Backup restaurado';
    store.addLog('info', phone.name, `Copia de seguridad ${record.filename} restaurada correctamente.`);
    this.emit('phone:updated', phone);
    return phone;
  }

  deleteBackup(backupId) {
    const idx = store.state.backups.findIndex((b) => b.id === backupId);
    if (idx === -1) throw new Error('Backup no encontrado.');
    const [rec] = store.state.backups.splice(idx, 1);
    const filePath = path.join(BACKUPS_DIR, rec.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    store.addLog('warn', 'backup', `Backup eliminado: ${rec.filename}`);
    this.emit('backups:updated', store.state.backups);
    return { deleted: backupId };
  }

  async runShellCommand(phoneId, command) {
    const phone = store.getPhone(phoneId);
    if (!phone) throw new Error('CloudPhone no encontrado.');
    if (phone.status !== 'online') return 'error: device offline';

    const cmd = String(command || '').trim();
    if (!cmd) return '';

    if (this.isPhoneRealAdb(phone)) {
      const res = await safeExec(this.bins.adb, ['-s', this.adbTarget(phone), 'shell', cmd], 10000);
      return (res.stdout || res.stderr || '').trim();
    }

    const id = phone.identity;
    if (cmd === 'help') {
      return [
        'Comandos disponibles (ADB Shell):',
        '  getprop [clave]         - Ver propiedades Android (ro.product.*, gsm.*, etc.)',
        '  pm list packages        - Listar aplicaciones instaladas',
        '  dumpsys location        - Ver coordenadas GPS activas',
        '  dumpsys battery         - Ver estado de batería virtual',
        '  ip addr                 - Interfaces de red e IP pública',
        '  ls /sdcard              - Listar archivos del almacenamiento',
        '  settings list global    - Proxy HTTP y configuración global',
        '  uname -a | id | free -m - Información del kernel y memoria',
      ].join('\n');
    }
    if (cmd.startsWith('getprop')) {
      const props = {
        'ro.product.brand': id.brand,
        'ro.product.manufacturer': id.manufacturer,
        'ro.product.model': id.model,
        'ro.product.device': id.device,
        'ro.product.board': id.board,
        'ro.build.version.release': id.androidVersion,
        'ro.build.version.sdk': id.sdk,
        'ro.build.fingerprint': id.fingerprint,
        'ro.serialno': id.serial,
        'gsm.operator.alpha': id.carrierName,
        'gsm.operator.numeric': `${id.mcc}${id.mnc}`,
        'gsm.sim.operator.iso-country': id.countryIso,
        'persist.sys.timezone': id.timezone,
        'persist.sys.locale': id.locale,
        'persist.proteomesh.imei': id.imei,
        'persist.proteomesh.imsi': id.imsi,
        'persist.proteomesh.android_id': id.androidId,
        'persist.proteomesh.mac': id.macAddress,
      };
      const key = cmd.split(/\s+/)[1];
      if (key) return props[key] ?? '';
      return Object.entries(props).map(([k, v]) => `[${k}]: [${v}]`).join('\n');
    }
    if (cmd.startsWith('pm list packages')) return phone.apps.map((a) => `package:${a.id}`).join('\n');
    if (cmd.startsWith('dumpsys location')) {
      return `Current Location Provider: gps\n  Location[gps ${phone.gps.lat.toFixed(6)},${phone.gps.lng.toFixed(6)} alt=${phone.gps.altitude}]\n  Place: ${phone.gps.locationName}`;
    }
    if (cmd.startsWith('ip addr') || cmd === 'ifconfig') {
      return `1: lo: 127.0.0.1/8\n2: wlan0: MAC=${id.macAddress} SSID="${id.wifiSsid}" PublicIP=${phone.network.publicIp}`;
    }
    if (cmd.startsWith('ls')) {
      return (phone.files || []).map((f) => `${f.type === 'dir' ? 'drwxrwx---' : '-rw-rw----'}  ${String(f.size).padStart(9)}  ${f.modified}  ${f.path}`).join('\n');
    }
    if (cmd.startsWith('uname')) return `Linux ${phone.name} 6.1.0-redroid-binderfs x86_64 Android/${id.androidVersion}`;
    if (cmd === 'id' || cmd === 'whoami') return 'uid=0(root) gid=0(root) context=u:r:su:s0';
    if (cmd.startsWith('free')) {
      const used = Math.round(phone.statsBase?.memMiB || 650);
      const total = phone.resources?.memoryMb || 2048;
      return `              total        used        free\nMem:           ${total}         ${used}        ${Math.max(64, total - used)}`;
    }
    return `sh: ${cmd.split(' ')[0]}: ejecutado en ${phone.name} (exit 0)`;
  }

  async getDockerStats() {
    if (this.isDockerLive()) {
      const res = await this.dockerExec([
        'stats', '--no-stream', '--format',
        '{"containerId":"{{.ID}}","name":"{{.Name}}","cpuPerc":"{{.CPUPerc}}","memUsage":"{{.MemUsage}}","memPerc":"{{.MemPerc}}","netIO":"{{.NetIO}}","blockIO":"{{.BlockIO}}","pids":"{{.PIDs}}"}',
      ], 10000);
      if (res.ok && res.stdout.trim()) {
        const liveRows = res.stdout.trim().split(/\r?\n/).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
        if (liveRows.length > 0) return liveRows;
      }
    }

    return store.state.phones.map((p) => {
      const online = p.status === 'online';
      const limitGiB = (p.resources?.memoryMb || 2048) / 1024;
      const base = p.statsBase || { memMiB: 650, netRxMb: 120, netTxMb: 2.0, blockReadGb: 2.1, blockWriteGb: 1.7, pids: 920 };
      const jitterCpu = online ? (0.06 + Math.random() * 0.85) : 0;
      const jitterMem = online ? Math.max(240, base.memMiB + (Math.random() - 0.5) * 18) : 0;
      const memPct = online ? (jitterMem / (limitGiB * 1024)) * 100 : 0;
      const netRxStr = base.netRxMb < 1 ? `${Math.round(base.netRxMb * 1000)}kB` : `${base.netRxMb.toFixed(0)}MB`;
      const pids = online ? base.pids + Math.floor((Math.random() - 0.5) * 8) : 0;

      return {
        containerId: p.containerId,
        name: p.name,
        status: p.status,
        isReal: !!p.isReal,
        cpuPerc: `${jitterCpu.toFixed(2)}%`,
        memUsage: `${jitterMem.toFixed(1)}MiB / ${limitGiB}GiB`,
        memPerc: `${memPct.toFixed(2)}%`,
        netIO: online ? `${netRxStr} / ${base.netTxMb.toFixed(2)}MB` : '0B / 0B',
        blockIO: `${base.blockReadGb.toFixed(2)}GB / ${base.blockWriteGb.toFixed(2)}GB`,
        pids: String(pids),
      };
    });
  }

  generateDockerCompose() {
    const dataRoot = store.state.settings.dataRoot || './redroid-data';
    const services = store.state.phones
      .filter((p) => !p.isReal || p.engineType === 'redroid-docker')
      .map((p) => {
        const id = p.identity;
        return `  ${p.name}:
    image: ${p.image || 'redroid/redroid:13.0.0-latest'}
    container_name: ${p.name}
    privileged: true
    restart: unless-stopped
    mem_limit: ${p.resources?.memoryMb || 2048}m
    cpus: ${p.resources?.cpus || 2}
    ports:
      - "${p.adbPort}:5555"
    volumes:
      - ${dataRoot}/${p.name}:/data
    command:
      - androidboot.redroid_width=${p.display.width}
      - androidboot.redroid_height=${p.display.height}
      - androidboot.redroid_dpi=${p.display.dpi}
      - androidboot.redroid_fps=${p.display.fps}
      - androidboot.redroid_gpu_mode=${p.gpuMode || 'guest'}
      - ro.product.brand=${id.brand}
      - ro.product.manufacturer=${id.manufacturer}
      - ro.product.model=${id.model}
      - ro.product.device=${id.device}
      - ro.build.fingerprint=${id.fingerprint}
      - ro.serialno=${id.serial}
      - persist.sys.timezone=${id.timezone}
      - persist.sys.locale=${id.locale}
      - gsm.operator.alpha=${id.carrierName}
      - gsm.operator.numeric=${id.mcc}${id.mnc}`;
      })
      .join('\n\n');

    return `# ProteoMesh — CloudPhone Platform (Redroid Docker Compose)\n# Requisitos host Linux: módulos kernel binder_linux y ashmem_linux\nservices:\n${services}\n`;
  }
}

export const runtime = new RuntimeEngine();
