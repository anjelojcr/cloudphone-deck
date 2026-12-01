import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { WebSocketServer } from 'ws';

import { store, BACKUPS_DIR, APKS_DIR } from './services/store.js';
import { runtime } from './services/runtime.js';
import { streamManager } from './services/stream.js';
import {
  DEVICE_PRESETS,
  CARRIER_PRESETS,
  GPS_PRESETS,
  generateIdentityProfile,
  formatDockerCommand,
} from './services/profiles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3456);

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const upload = multer({
  dest: APKS_DIR,
  limits: { fileSize: 250 * 1024 * 1024 },
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(msg) {
  const data = JSON.stringify(msg);
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(data);
    }
  }
}

runtime.setBroadcaster(broadcast);

wss.on('connection', (ws) => {
  ws.send(
    JSON.stringify({
      type: 'init',
      payload: {
        capabilities: runtime.capabilities,
        phones: store.state.phones,
        groups: store.state.groups,
        usbModems: store.state.usbModems,
        proxies: store.state.proxies,
        backups: store.state.backups,
        apks: store.state.apks,
        settings: store.state.settings,
      },
    }),
  );

  ws.on('message', async (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'sync:input' && Array.isArray(msg.phoneIds)) {
        for (const id of msg.phoneIds) {
          try {
            await runtime.sendInput(id, msg.input);
          } catch {
            // Skip offline instances in sync broadcast
          }
        }
      } else if (msg.type === 'stream:subscribe' && msg.phoneId) {
        const phone = store.getPhone(msg.phoneId);
        if (phone && runtime.isPhoneRealAdb(phone) && phone.status === 'online') {
          streamManager.subscribe(ws, phone.id, runtime.adbTarget(phone), runtime.bins.adb);
        }
      } else if (msg.type === 'stream:unsubscribe' && msg.phoneId) {
        streamManager.unsubscribe(ws, msg.phoneId);
      }
    } catch {
      // Ignore malformed frames
    }
  });

  ws.on('close', () => {
    streamManager.unsubscribeSocket(ws);
  });
});

// Auto-discover real ADB devices every 8 seconds when ADB is available
setInterval(async () => {
  if (!runtime.capabilities.adbAvailable) return;
  try {
    await runtime.discoverRealDevices({ probeKnownPorts: true });
  } catch {
    // ignore transient adb scan errors
  }
}, 8000);

// Push live docker stats telemetry every 2.5s to connected dashboards
setInterval(async () => {
  if (wss.clients.size === 0) return;
  try {
    const stats = await runtime.getDockerStats();
    broadcast({ type: 'docker:stats', payload: stats });
  } catch {
    // ignore transient stats error
  }
}, 2500);

// === SYSTEM & PRESETS ===
app.get('/api/bootstrap', async (_req, res) => {
  const capabilities = await runtime.detectCapabilities();
  const stats = await runtime.getDockerStats();
  res.json({
    capabilities,
    phones: store.state.phones,
    groups: store.state.groups,
    usbModems: store.state.usbModems,
    proxies: store.state.proxies,
    backups: store.state.backups,
    apks: store.state.apks,
    settings: store.state.settings,
    logs: store.state.logs.slice(0, 60),
    stats,
    presets: {
      devices: DEVICE_PRESETS,
      carriers: CARRIER_PRESETS,
      gps: GPS_PRESETS,
    },
  });
});

app.get('/api/system/capabilities', async (_req, res) => {
  const capabilities = await runtime.detectCapabilities();
  res.json(capabilities);
});

app.post('/api/adb/discover', async (_req, res) => {
  try {
    const result = await runtime.discoverRealDevices({ probeKnownPorts: true });
    res.json({ ...result, phones: store.state.phones, capabilities: runtime.capabilities });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/adb/connect', async (req, res) => {
  try {
    const result = await runtime.connectAdbAddress(req.body?.address);
    res.json({ ...result, phones: store.state.phones, capabilities: runtime.capabilities });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/engines/launch', async (req, res) => {
  try {
    const result = await runtime.launchAndroidEngine(req.body || {});
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/phones/:id/scrcpy', (req, res) => {
  try {
    const result = runtime.launchScrcpyWindow(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/settings', async (req, res) => {
  store.state.settings = { ...store.state.settings, ...req.body };
  store.save();
  const capabilities = await runtime.detectCapabilities();
  store.addLog('info', 'settings', `Configuración del sistema actualizada (driver: ${store.state.settings.driverMode}).`);
  broadcast({ type: 'settings:updated', payload: { settings: store.state.settings, capabilities } });
  res.json({ settings: store.state.settings, capabilities });
});

app.get('/api/docker/stats', async (_req, res) => {
  const stats = await runtime.getDockerStats();
  res.json({ stats, capabilities: runtime.capabilities });
});

app.get('/api/docker/compose', (_req, res) => {
  res.json({ yaml: runtime.generateDockerCompose() });
});

app.get('/api/logs', (_req, res) => {
  res.json({ logs: store.state.logs });
});

// === PHONES CRUD & ACTIONS ===
app.get('/api/phones', (_req, res) => {
  res.json({ phones: store.state.phones });
});

app.post('/api/phones', async (req, res) => {
  try {
    const result = await runtime.createPhone(req.body || {});
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/phones/:id', (req, res) => {
  const phone = store.getPhone(req.params.id);
  if (!phone) return res.status(404).json({ error: 'CloudPhone no encontrado.' });
  const { name, groupId, resources, display, image, gpuMode } = req.body || {};
  if (name && name !== phone.name) {
    const clean = name.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    if (store.getPhone(clean)) return res.status(400).json({ error: 'Nombre ya en uso.' });
    phone.name = clean;
  }
  if (groupId !== undefined) phone.groupId = groupId;
  if (image) phone.image = image;
  if (gpuMode) phone.gpuMode = gpuMode;
  if (resources) phone.resources = { ...phone.resources, ...resources };
  if (display) phone.display = { ...phone.display, ...display };

  store.addLog('info', phone.name, 'Configuración de instancia actualizada.');
  broadcast({ type: 'phone:updated', payload: phone });
  res.json({ phone });
});

app.delete('/api/phones/:id', async (req, res) => {
  try {
    const result = await runtime.deletePhone(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/phones/:id/power', async (req, res) => {
  try {
    const phone = await runtime.powerPhone(req.params.id, req.body?.action || 'toggle');
    res.json({ phone });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/phones/:id/input', async (req, res) => {
  try {
    const phone = await runtime.sendInput(req.params.id, req.body || {});
    res.json({ phone });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/phones/:id/screenshot', async (req, res) => {
  try {
    const result = await runtime.captureScreenshot(req.params.id);
    if (result.mode === 'real') {
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Content-Disposition', `attachment; filename="${req.params.id}.png"`);
      return res.send(result.buffer);
    }
    res.json({ mode: 'client-render', phoneId: req.params.id });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/phones/:id/docker-command', (req, res) => {
  const phone = store.getPhone(req.params.id);
  if (!phone) return res.status(404).json({ error: 'CloudPhone no encontrado.' });
  res.json({
    command: formatDockerCommand(phone, { dataRoot: store.state.settings.dataRoot }),
    adbConnect: `adb connect ${phone.adbHost}:${phone.adbPort}`,
    scrcpyCmd: `scrcpy -s ${phone.adbHost}:${phone.adbPort} --window-title="${phone.name}"`,
    webrtcUrl: `${store.state.settings.webrtcSignalingUrl}/#/device/${phone.name}`,
  });
});

app.put('/api/phones/:id/identity', async (req, res) => {
  try {
    const phone = await runtime.updateIdentity(req.params.id, req.body || {});
    res.json({ phone });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/phones/:id/identity/randomize', async (req, res) => {
  try {
    const profile = generateIdentityProfile(req.body || {});
    const phone = await runtime.updateIdentity(req.params.id, profile);
    res.json({ phone });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/phones/:id/network', async (req, res) => {
  try {
    const phone = await runtime.applyNetwork(req.params.id, req.body || {});
    res.json({ phone });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/phones/:id/rotate-ip', async (req, res) => {
  try {
    const result = await runtime.rotatePhoneIp(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/phones/:id/shell', async (req, res) => {
  try {
    const output = await runtime.runShellCommand(req.params.id, req.body?.command || '');
    res.json({ output });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/phones/:id/files', (req, res) => {
  const phone = store.getPhone(req.params.id);
  if (!phone) return res.status(404).json({ error: 'CloudPhone no encontrado.' });
  res.json({ files: phone.files || [] });
});

app.post('/api/phones/:id/files', (req, res) => {
  const phone = store.getPhone(req.params.id);
  if (!phone) return res.status(404).json({ error: 'CloudPhone no encontrado.' });
  const { filename, size = 1024 } = req.body || {};
  if (!filename) return res.status(400).json({ error: 'Nombre de archivo requerido.' });
  const filePath = filename.startsWith('/') ? filename : `/sdcard/Download/${filename}`;
  phone.files.push({
    path: filePath,
    type: 'file',
    size: Number(size),
    modified: new Date().toISOString().slice(0, 16).replace('T', ' '),
  });
  phone.display.lastToast = `Archivo subido: ${path.basename(filePath)}`;
  store.addLog('info', phone.name, `Archivo enviado a dispositivo: ${filePath}`);
  broadcast({ type: 'phone:updated', payload: phone });
  res.json({ files: phone.files });
});

app.delete('/api/phones/:id/files', (req, res) => {
  const phone = store.getPhone(req.params.id);
  if (!phone) return res.status(404).json({ error: 'CloudPhone no encontrado.' });
  const targetPath = req.body?.path;
  phone.files = (phone.files || []).filter((f) => f.path !== targetPath);
  store.save();
  broadcast({ type: 'phone:updated', payload: phone });
  res.json({ files: phone.files });
});

// === GPS ===
app.post('/api/gps/apply', async (req, res) => {
  try {
    const { phoneIds = [], ...gpsPayload } = req.body || {};
    const phones = await runtime.applyGps(phoneIds, gpsPayload);
    res.json({ phones });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === GROUPS ===
app.get('/api/groups', (_req, res) => {
  res.json({ groups: store.state.groups });
});

app.post('/api/groups', (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Nombre de grupo requerido.' });
  const group = {
    id: `grp-${crypto.randomBytes(3).toString('hex')}`,
    name,
    color: req.body?.color || '#22d3ee',
    system: false,
  };
  store.state.groups.push(group);
  store.addLog('info', 'groups', `Grupo creado: "${name}".`);
  broadcast({ type: 'groups:updated', payload: store.state.groups });
  res.status(201).json({ group, groups: store.state.groups });
});

app.delete('/api/groups/:id', (req, res) => {
  if (req.params.id === 'ungrouped') {
    return res.status(400).json({ error: 'No se puede eliminar "Sin grupo".' });
  }
  store.state.groups = store.state.groups.filter((g) => g.id !== req.params.id);
  for (const phone of store.state.phones) {
    if (phone.groupId === req.params.id) phone.groupId = 'ungrouped';
  }
  store.save();
  broadcast({ type: 'groups:updated', payload: store.state.groups });
  broadcast({ type: 'phones:updated', payload: store.state.phones });
  res.json({ groups: store.state.groups });
});

// === USB MODEMS & PROXIES ===
app.get('/api/usb', (_req, res) => {
  res.json({ modems: store.state.usbModems, proxies: store.state.proxies });
});

app.post('/api/usb/scan', async (_req, res) => {
  const result = await runtime.scanUsbModems();
  res.json(result);
});

app.post('/api/usb/modems', async (req, res) => {
  const modem = await runtime.addUsbModem(req.body || {});
  res.status(201).json({ modem, modems: store.state.usbModems });
});

app.post('/api/usb/modems/:id/rotate', async (req, res) => {
  try {
    const result = await runtime.rotateUsbModem(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/usb/modems/:id', (req, res) => {
  store.state.usbModems = store.state.usbModems.filter((m) => m.id !== req.params.id);
  for (const p of store.state.phones) {
    if (p.network.usbModemId === req.params.id) {
      p.network.usbModemId = null;
      p.network.mode = 'direct';
    }
  }
  store.save();
  broadcast({ type: 'usb:updated', payload: store.state.usbModems });
  broadcast({ type: 'phones:updated', payload: store.state.phones });
  res.json({ modems: store.state.usbModems });
});

app.post('/api/proxies', (req, res) => {
  const { label, protocol = 'socks5', host, port, username = '', password = '', country = 'AR' } = req.body || {};
  if (!host || !port) return res.status(400).json({ error: 'Host y puerto requeridos.' });
  const proxy = {
    id: `px-${crypto.randomBytes(3).toString('hex')}`,
    label: label || `${protocol.toUpperCase()} ${host}:${port}`,
    protocol,
    host,
    port: Number(port),
    username,
    password,
    country,
    status: 'ready',
  };
  store.state.proxies.unshift(proxy);
  store.addLog('info', 'network', `Proxy agregado: ${proxy.label}`);
  broadcast({ type: 'proxies:updated', payload: store.state.proxies });
  res.status(201).json({ proxy, proxies: store.state.proxies });
});

app.delete('/api/proxies/:id', (req, res) => {
  store.state.proxies = store.state.proxies.filter((p) => p.id !== req.params.id);
  store.save();
  broadcast({ type: 'proxies:updated', payload: store.state.proxies });
  res.json({ proxies: store.state.proxies });
});

// === BACKUPS ===
app.get('/api/backups', (_req, res) => {
  res.json({ backups: store.state.backups });
});

app.post('/api/backups', async (req, res) => {
  try {
    const { phoneId, note } = req.body || {};
    const record = await runtime.createBackup(phoneId, note);
    res.status(201).json({ backup: record, backups: store.state.backups });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/backups/:id/restore', async (req, res) => {
  try {
    const phone = await runtime.restoreBackup(req.params.id, req.body?.targetPhoneId || null);
    res.json({ phone });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/backups/:id/download', (req, res) => {
  const rec = store.state.backups.find((b) => b.id === req.params.id);
  if (!rec) return res.status(404).json({ error: 'Backup no encontrado.' });
  const full = path.join(BACKUPS_DIR, rec.filename);
  if (!fs.existsSync(full)) return res.status(404).json({ error: 'Archivo faltante.' });
  res.download(full, rec.filename);
});

app.delete('/api/backups/:id', (req, res) => {
  try {
    const result = runtime.deleteBackup(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === APKs ===
app.get('/api/apks', (_req, res) => {
  res.json({ apks: store.state.apks });
});

app.post('/api/apks/upload', upload.single('apk'), async (req, res) => {
  try {
    const file = req.file;
    const phoneIds = req.body?.phoneIds ? JSON.parse(req.body.phoneIds) : [];
    const originalName = file?.originalname || req.body?.name || 'CustomApp.apk';
    let finalPath = null;
    if (file) {
      finalPath = path.join(APKS_DIR, `${Date.now()}_${originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
      fs.renameSync(file.path, finalPath);
    }
    const result = await runtime.installApk(phoneIds, { filePath: finalPath, originalName });
    broadcast({ type: 'apks:updated', payload: store.state.apks });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/apks/install', async (req, res) => {
  try {
    const { apkId, phoneIds = [] } = req.body || {};
    const result = await runtime.installApk(phoneIds, { apkId });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === BATCH OPERATIONS ===
app.post('/api/batch/action', async (req, res) => {
  const { phoneIds = [], action, payload = {} } = req.body || {};
  const results = [];
  for (const id of phoneIds) {
    try {
      if (action === 'start' || action === 'stop' || action === 'restart') {
        await runtime.powerPhone(id, action);
      } else if (action === 'backup') {
        await runtime.createBackup(id, payload.note || 'Backup en lote');
      } else if (action === 'assign_group') {
        const phone = store.getPhone(id);
        if (phone) {
          phone.groupId = payload.groupId || 'ungrouped';
          store.save();
        }
      } else if (action === 'rotate_ip') {
        await runtime.rotatePhoneIp(id);
      } else if (action === 'randomize_identity') {
        await runtime.updateIdentity(id, generateIdentityProfile(payload));
      } else if (action === 'keyevent') {
        await runtime.sendInput(id, { type: 'keyevent', keycode: payload.keycode });
      }
      results.push({ id, ok: true });
    } catch (err) {
      results.push({ id, ok: false, error: err.message });
    }
  }
  broadcast({ type: 'phones:updated', payload: store.state.phones });
  res.json({ results, phones: store.state.phones });
});

// === SERVE FRONTEND IN PRODUCTION ===
const clientDist = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

await runtime.detectCapabilities();
if (runtime.capabilities.adbAvailable) {
  await runtime.discoverRealDevices({ probeKnownPorts: true }).catch(() => {});
}

server.listen(PORT, () => {
  console.log(`\n🚀 ProteoMesh — CloudPhone Platform backend listening on http://localhost:${PORT}`);
  console.log(`   Runtime mode : ${runtime.capabilities.activeMode.toUpperCase()} (Docker: ${runtime.capabilities.dockerAvailable}, ADB: ${runtime.capabilities.adbAvailable}, Scrcpy: ${runtime.capabilities.scrcpyAvailable}, AVDs: ${runtime.capabilities.avds.join(', ') || 'none'}, BlueStacks: ${runtime.capabilities.bluestacksInstances.map((i) => i.name).join(', ') || 'none'})`);
});
