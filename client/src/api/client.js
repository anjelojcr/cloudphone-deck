const API_BASE = '';

async function request(url, options = {}) {
  const isFormData = options.body instanceof FormData;
  const res = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers: isFormData
      ? options.headers
      : { 'Content-Type': 'application/json', ...(options.headers || {}) },
    body: isFormData
      ? options.body
      : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
  });

  if (!res.ok) {
    let msg = `Error HTTP ${res.status}`;
    try {
      const data = await res.json();
      if (data?.error) msg = data.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return res.json();
  return res;
}

export const api = {
  bootstrap: () => request('/api/bootstrap'),
  getCapabilities: () => request('/api/system/capabilities'),
  updateSettings: (data) => request('/api/settings', { method: 'PUT', body: data }),
  getDockerStats: () => request('/api/docker/stats'),
  getDockerCompose: () => request('/api/docker/compose'),
  getLogs: () => request('/api/logs'),

  createPhone: (data) => request('/api/phones', { method: 'POST', body: data }),
  updatePhone: (id, data) => request(`/api/phones/${encodeURIComponent(id)}`, { method: 'PUT', body: data }),
  deletePhone: (id) => request(`/api/phones/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  powerPhone: (id, action) => request(`/api/phones/${encodeURIComponent(id)}/power`, { method: 'POST', body: { action } }),
  sendInput: (id, input) => request(`/api/phones/${encodeURIComponent(id)}/input`, { method: 'POST', body: input }),
  getDockerCommand: (id) => request(`/api/phones/${encodeURIComponent(id)}/docker-command`),
  updateIdentity: (id, data) => request(`/api/phones/${encodeURIComponent(id)}/identity`, { method: 'PUT', body: data }),
  randomizeIdentity: (id, data = {}) => request(`/api/phones/${encodeURIComponent(id)}/identity/randomize`, { method: 'POST', body: data }),
  updateNetwork: (id, data) => request(`/api/phones/${encodeURIComponent(id)}/network`, { method: 'PUT', body: data }),
  rotatePhoneIp: (id) => request(`/api/phones/${encodeURIComponent(id)}/rotate-ip`, { method: 'POST' }),
  runShell: (id, command) => request(`/api/phones/${encodeURIComponent(id)}/shell`, { method: 'POST', body: { command } }),
  getFiles: (id) => request(`/api/phones/${encodeURIComponent(id)}/files`),
  uploadFileMeta: (id, data) => request(`/api/phones/${encodeURIComponent(id)}/files`, { method: 'POST', body: data }),
  deleteFile: (id, filePath) => request(`/api/phones/${encodeURIComponent(id)}/files`, { method: 'DELETE', body: { path: filePath } }),

  applyGps: (data) => request('/api/gps/apply', { method: 'POST', body: data }),

  createGroup: (data) => request('/api/groups', { method: 'POST', body: data }),
  deleteGroup: (id) => request(`/api/groups/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  scanUsb: () => request('/api/usb/scan', { method: 'POST' }),
  addUsbModem: (data) => request('/api/usb/modems', { method: 'POST', body: data }),
  rotateUsbModem: (id) => request(`/api/usb/modems/${encodeURIComponent(id)}/rotate`, { method: 'POST' }),
  deleteUsbModem: (id) => request(`/api/usb/modems/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  addProxy: (data) => request('/api/proxies', { method: 'POST', body: data }),
  deleteProxy: (id) => request(`/api/proxies/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  createBackup: (phoneId, note) => request('/api/backups', { method: 'POST', body: { phoneId, note } }),
  restoreBackup: (id, targetPhoneId) => request(`/api/backups/${encodeURIComponent(id)}/restore`, { method: 'POST', body: { targetPhoneId } }),
  deleteBackup: (id) => request(`/api/backups/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  installApk: (apkId, phoneIds) => request('/api/apks/install', { method: 'POST', body: { apkId, phoneIds } }),
  uploadApk: (file, phoneIds) => {
    const fd = new FormData();
    if (file) fd.append('apk', file);
    fd.append('phoneIds', JSON.stringify(phoneIds));
    return request('/api/apks/upload', { method: 'POST', body: fd });
  },

  batchAction: (phoneIds, action, payload = {}) => request('/api/batch/action', { method: 'POST', body: { phoneIds, action, payload } }),

  discoverAdb: () => request('/api/adb/discover', { method: 'POST' }),
  connectAdb: (address) => request('/api/adb/connect', { method: 'POST', body: { address } }),
  launchEngine: (payload) => request('/api/engines/launch', { method: 'POST', body: payload }),
  openScrcpy: (phoneId) => request(`/api/phones/${encodeURIComponent(phoneId)}/scrcpy`, { method: 'POST' }),
};

export function createWsClient(onMessage, onBinaryFrame) {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const url = `${proto}//${window.location.host}/ws`;
  let ws = null;
  let closed = false;
  let timer = null;
  const decoder = new TextDecoder();

  function connect() {
    if (closed) return;
    ws = new WebSocket(url);
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => {
      onMessage({ type: '__ws_open__' });
    };
    ws.onmessage = (evt) => {
      if (evt.data instanceof ArrayBuffer) {
        if (!onBinaryFrame || evt.data.byteLength < 4) return;
        const view = new DataView(evt.data);
        const idLen = view.getUint16(0, false);
        if (evt.data.byteLength <= 2 + idLen) return;
        const phoneId = decoder.decode(new Uint8Array(evt.data, 2, idLen));
        const pngBlob = new Blob([new Uint8Array(evt.data, 2 + idLen)], { type: 'image/png' });
        onBinaryFrame(phoneId, pngBlob);
        return;
      }
      try {
        onMessage(JSON.parse(evt.data));
      } catch {
        // ignore
      }
    };
    ws.onclose = () => {
      if (!closed) {
        timer = setTimeout(connect, 2000);
      }
    };
  }

  connect();

  return {
    send(msg) {
      if (ws && ws.readyState === 1) {
        ws.send(JSON.stringify(msg));
      }
    },
    close() {
      closed = true;
      clearTimeout(timer);
      if (ws) ws.close();
    },
  };
}
