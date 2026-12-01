import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_APPS,
  GPS_PRESETS,
  generateContainerId,
  generateIdentityProfile,
} from './profiles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(__dirname, '../data');
export const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
export const APKS_DIR = path.join(DATA_DIR, 'apks');
export const STATE_FILE = path.join(DATA_DIR, 'state.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(BACKUPS_DIR, { recursive: true });
fs.mkdirSync(APKS_DIR, { recursive: true });

function makeInitialPhone({ name, adbPort, containerId, presetId, carrierId, gpsId, screenView, memMiB, netRxMb, netTxMb, blockReadGb, blockWriteGb, pids, wallpaperVariant }) {
  const gpsPreset = GPS_PRESETS.find((g) => g.id === gpsId) || GPS_PRESETS[0];
  const identity = generateIdentityProfile({ presetId, carrierId });
  return {
    id: name,
    name,
    containerId: containerId || generateContainerId(),
    status: 'online', // 'online' | 'offline' | 'booting'
    groupId: 'ungrouped',
    image: 'redroid/redroid:13.0.0_64only-latest',
    gpuMode: 'guest',
    adbHost: '127.0.0.1',
    adbPort,
    createdAt: new Date(Date.now() - 86400_000 * 3).toISOString(),
    resources: {
      memoryMb: 2048,
      cpus: 2,
    },
    display: {
      width: 720,
      height: 1280,
      dpi: 320,
      fps: 30,
      orientation: 'portrait', // 'portrait' | 'landscape'
      volume: 65,
      brightness: 82,
      notificationsOpen: false,
      activeView: screenView || 'home', // 'home' | 'drawer' | 'app' | 'recents'
      activeAppId: null,
      searchQuery: '',
      wallpaperVariant: wallpaperVariant || 'ridge-dark',
      lastToast: null,
    },
    identity,
    gps: {
      enabled: true,
      presetId: gpsPreset.id,
      locationName: gpsPreset.name,
      lat: gpsPreset.lat,
      lng: gpsPreset.lng,
      altitude: gpsPreset.altitude,
      accuracy: gpsPreset.accuracy,
      speed: 0,
      updatedAt: new Date().toISOString(),
    },
    network: {
      mode: 'direct', // 'direct' | 'usb-modem' | 'proxy'
      usbModemId: null,
      proxyUrl: '',
      publicIp: `181.${Math.floor(20 + Math.random() * 180)}.${Math.floor(1 + Math.random() * 250)}.${Math.floor(2 + Math.random() * 250)}`,
      lastRotatedAt: null,
    },
    apps: DEFAULT_APPS.map((a) => ({ ...a })),
    files: [
      { path: '/sdcard/Download', type: 'dir', size: 4096, modified: '2026-11-30 17:40' },
      { path: '/sdcard/DCIM/Camera', type: 'dir', size: 4096, modified: '2026-11-30 16:12' },
      { path: '/sdcard/Download/magisk-v27.0.apk', type: 'file', size: 12451840, modified: '2026-11-29 14:22' },
      { path: '/sdcard/Download/LSPosed-v1.9.2-zygisk.zip', type: 'file', size: 2841920, modified: '2026-11-29 14:25' },
      { path: '/sdcard/Documents/profile_props.conf', type: 'file', size: 1420, modified: '2026-11-30 18:02' },
    ],
    clipboard: '',
    statsBase: {
      memMiB,
      netRxMb,
      netTxMb,
      blockReadGb,
      blockWriteGb,
      pids,
    },
  };
}

function createInitialState() {
  const phones = [
    makeInitialPhone({
      name: 'phone-80',
      adbPort: 5580,
      containerId: '011f35f45717',
      presetId: 'samsung-s23-ultra',
      carrierId: 'movistar-ar',
      gpsId: 'bsas',
      screenView: 'home',
      memMiB: 824.3,
      netRxMb: 0.305,
      netTxMb: 2.22,
      blockReadGb: 1.55,
      blockWriteGb: 1.71,
      pids: 893,
      wallpaperVariant: 'ridge-dark',
    }),
    makeInitialPhone({
      name: 'phone-82',
      adbPort: 5582,
      containerId: 'e37a3fc39524',
      presetId: 'samsung-a54',
      carrierId: 'claro-ar',
      gpsId: 'bsas',
      screenView: 'drawer',
      memMiB: 650.2,
      netRxMb: 252,
      netTxMb: 2.15,
      blockReadGb: 2.79,
      blockWriteGb: 1.83,
      pids: 944,
      wallpaperVariant: 'ridge-dark',
    }),
    makeInitialPhone({
      name: 'phone-84',
      adbPort: 5584,
      containerId: 'e74e88d32830',
      presetId: 'pixel-7-pro',
      carrierId: 'personal-ar',
      gpsId: 'cordoba',
      screenView: 'home',
      memMiB: 546.7,
      netRxMb: 252,
      netTxMb: 2.0,
      blockReadGb: 2.96,
      blockWriteGb: 1.89,
      pids: 933,
      wallpaperVariant: 'ridge-dark',
    }),
    makeInitialPhone({
      name: 'phone-86',
      adbPort: 5586,
      containerId: '5d339579a92c',
      presetId: 'xiaomi-13',
      carrierId: 'movistar-es',
      gpsId: 'madrid',
      screenView: 'home',
      memMiB: 766.9,
      netRxMb: 252,
      netTxMb: 1.86,
      blockReadGb: 2.74,
      blockWriteGb: 1.75,
      pids: 1008,
      wallpaperVariant: 'ridge-dark',
    }),
  ];

  return {
    groups: [
      { id: 'ungrouped', name: 'Sin grupo', color: '#14b8a6', system: true },
      { id: 'grp-social', name: 'Campaña Social', color: '#38bdf8', system: false },
      { id: 'grp-qa', name: 'QA / Testing', color: '#a78bfa', system: false },
    ],
    phones,
    usbModems: [],
    proxies: [
      {
        id: 'px-1',
        label: 'SOCKS5 Residencial AR-01',
        protocol: 'socks5',
        host: '190.210.44.12',
        port: 1080,
        username: '',
        password: '',
        country: 'AR',
        status: 'ready',
        assignedPhones: [],
      },
      {
        id: 'px-2',
        label: 'HTTP Móvil 4G ES-Madrid',
        protocol: 'http',
        host: '88.24.119.50',
        port: 8080,
        username: '',
        password: '',
        country: 'ES',
        status: 'ready',
        assignedPhones: [],
      },
    ],
    backups: [],
    apks: [
      {
        id: 'apk-aurora',
        name: 'AuroraStore_4.5.1.apk',
        packageName: 'com.aurora.store',
        appLabel: 'Aurora Store',
        sizeBytes: 8_420_112,
        uploadedAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
        builtIn: true,
      },
      {
        id: 'apk-fakewifi',
        name: 'FakeWifi_2.1.apk',
        packageName: 'com.fakewifi.app',
        appLabel: 'Fake Wifi',
        sizeBytes: 3_190_440,
        uploadedAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
        builtIn: true,
      },
      {
        id: 'apk-whatsapp',
        name: 'WhatsApp_2.26.14.apk',
        packageName: 'com.whatsapp',
        appLabel: 'WhatsApp',
        sizeBytes: 64_120_832,
        uploadedAt: new Date(Date.now() - 86400_000).toISOString(),
        builtIn: true,
      },
      {
        id: 'apk-instagram',
        name: 'Instagram_352.0.apk',
        packageName: 'com.instagram.android',
        appLabel: 'Instagram',
        sizeBytes: 58_441_210,
        uploadedAt: new Date(Date.now() - 86400_000).toISOString(),
        builtIn: true,
      },
      {
        id: 'apk-tiktok',
        name: 'TikTok_37.4.apk',
        packageName: 'com.zhiliaoapp.musically',
        appLabel: 'TikTok',
        sizeBytes: 91_205_100,
        uploadedAt: new Date(Date.now() - 43200_000).toISOString(),
        builtIn: true,
      },
    ],
    settings: {
      driverMode: 'auto', // 'auto' | 'docker' | 'lab'
      redroidImage: 'redroid/redroid:13.0.0_64only-latest',
      dataRoot: '/var/lib/proteomesh/data',
      webrtcSignalingUrl: 'https://localhost:8443',
      webrtcEnabled: false,
      defaultMemoryMb: 2048,
      defaultCpus: 2,
      defaultWidth: 720,
      defaultHeight: 1280,
      defaultDpi: 320,
      defaultFps: 30,
      streamFps: 15,
    },
    logs: [
      {
        id: crypto.randomUUID(),
        ts: new Date().toISOString(),
        level: 'info',
        source: 'system',
        message: 'ProteoMesh CloudPhone Platform inicializado (4 instancias Redroid listas).',
      },
    ],
  };
}

class Store {
  constructor() {
    this.state = this.load();
  }

  load() {
    try {
      if (fs.existsSync(STATE_FILE)) {
        const raw = fs.readFileSync(STATE_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.phones) && Array.isArray(parsed.groups)) {
          return parsed;
        }
      }
    } catch (err) {
      console.error('[store] Failed to load state.json, reinitializing:', err.message);
    }
    const fresh = createInitialState();
    this.save(fresh);
    return fresh;
  }

  save(nextState = this.state) {
    this.state = nextState;
    fs.writeFileSync(STATE_FILE, JSON.stringify(this.state, null, 2), 'utf8');
  }

  addLog(level, source, message) {
    const entry = {
      id: crypto.randomUUID(),
      ts: new Date().toISOString(),
      level,
      source,
      message,
    };
    this.state.logs.unshift(entry);
    if (this.state.logs.length > 200) {
      this.state.logs = this.state.logs.slice(0, 200);
    }
    this.save();
    return entry;
  }

  getPhone(id) {
    return this.state.phones.find((p) => p.id === id || p.name === id);
  }

  nextAdbPort() {
    const used = new Set(this.state.phones.map((p) => Number(p.adbPort)));
    let port = 5580;
    while (used.has(port)) port += 2;
    return port;
  }

  nextPhoneName() {
    const used = new Set(this.state.phones.map((p) => p.name));
    let n = 80;
    while (used.has(`phone-${n}`)) n += 2;
    return `phone-${n}`;
  }
}

export const store = new Store();
