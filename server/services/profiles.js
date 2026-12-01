import crypto from 'node:crypto';

export const DEVICE_PRESETS = [
  {
    id: 'samsung-s23-ultra',
    label: 'Samsung Galaxy S23 Ultra',
    brand: 'samsung',
    manufacturer: 'samsung',
    model: 'SM-S918B',
    device: 'dm3q',
    board: 'kalama',
    hardware: 'qcom',
    androidVersion: '13',
    sdk: '33',
    tac: '35481209',
    fingerprint: 'samsung/dm3qxxx/dm3q:13/TP1A.220624.014/S918BXXU3AWGJ:user/release-keys',
    width: 1080,
    height: 2316,
    dpi: 450,
  },
  {
    id: 'samsung-a54',
    label: 'Samsung Galaxy A54 5G',
    brand: 'samsung',
    manufacturer: 'samsung',
    model: 'SM-A546E',
    device: 'a54x',
    board: 's5e8835',
    hardware: 'exynos1380',
    androidVersion: '13',
    sdk: '33',
    tac: '35291044',
    fingerprint: 'samsung/a54xnsxx/a54x:13/TP1A.220624.014/A546EXXU4AWF3:user/release-keys',
    width: 1080,
    height: 2340,
    dpi: 420,
  },
  {
    id: 'pixel-7-pro',
    label: 'Google Pixel 7 Pro',
    brand: 'google',
    manufacturer: 'Google',
    model: 'Pixel 7 Pro',
    device: 'cheetah',
    board: 'cheetah',
    hardware: 'cheetah',
    androidVersion: '13',
    sdk: '33',
    tac: '35847631',
    fingerprint: 'google/cheetah/cheetah:13/TQ3A.230901.001/10750268:user/release-keys',
    width: 1080,
    height: 2340,
    dpi: 420,
  },
  {
    id: 'xiaomi-13',
    label: 'Xiaomi 13',
    brand: 'Xiaomi',
    manufacturer: 'Xiaomi',
    model: '2211133G',
    device: 'fuxi',
    board: 'kalama',
    hardware: 'qcom',
    androidVersion: '13',
    sdk: '33',
    tac: '86429106',
    fingerprint: 'Xiaomi/fuxi_global/fuxi:13/TKQ1.220905.001/V14.0.8.0.TMCMIXM:user/release-keys',
    width: 1080,
    height: 2400,
    dpi: 440,
  },
  {
    id: 'motorola-edge-40',
    label: 'Motorola Edge 40',
    brand: 'motorola',
    manufacturer: 'motorola',
    model: 'motorola edge 40',
    device: 'lyriq',
    board: 'mt6891',
    hardware: 'mt6891',
    androidVersion: '13',
    sdk: '33',
    tac: '35619280',
    fingerprint: 'motorola/lyriq_g/lyriq:13/T2TL33.3-22-3/a7e1f:user/release-keys',
    width: 1080,
    height: 2400,
    dpi: 400,
  },
  {
    id: 'oneplus-11',
    label: 'OnePlus 11 5G',
    brand: 'OnePlus',
    manufacturer: 'OnePlus',
    model: 'CPH2449',
    device: 'OP594DL1',
    board: 'kalama',
    hardware: 'qcom',
    androidVersion: '13',
    sdk: '33',
    tac: '86814506',
    fingerprint: 'OnePlus/CPH2449EEA/OP594DL1:13/SKQ1.221119.001/S.11c8b30-1:user/release-keys',
    width: 1080,
    height: 2412,
    dpi: 450,
  },
];

export const CARRIER_PRESETS = [
  { id: 'claro-pe', name: 'Claro PE', countryIso: 'pe', mcc: '716', mnc: '10', timezone: 'America/Lima', locale: 'es-PE', dialCode: '+51' },
  { id: 'movistar-pe', name: 'Movistar PE', countryIso: 'pe', mcc: '716', mnc: '06', timezone: 'America/Lima', locale: 'es-PE', dialCode: '+51' },
  { id: 'entel-pe', name: 'Entel PE', countryIso: 'pe', mcc: '716', mnc: '17', timezone: 'America/Lima', locale: 'es-PE', dialCode: '+51' },
  { id: 'bitel-pe', name: 'Bitel PE', countryIso: 'pe', mcc: '716', mnc: '15', timezone: 'America/Lima', locale: 'es-PE', dialCode: '+51' },
  { id: 'movistar-ar', name: 'Movistar AR', countryIso: 'ar', mcc: '722', mnc: '07', timezone: 'America/Argentina/Buenos_Aires', locale: 'es-AR', dialCode: '+54' },
  { id: 'claro-ar', name: 'Claro AR', countryIso: 'ar', mcc: '722', mnc: '310', timezone: 'America/Argentina/Buenos_Aires', locale: 'es-AR', dialCode: '+54' },
  { id: 'personal-ar', name: 'Personal AR', countryIso: 'ar', mcc: '722', mnc: '34', timezone: 'America/Argentina/Buenos_Aires', locale: 'es-AR', dialCode: '+54' },
  { id: 'telcel-mx', name: 'Telcel MX', countryIso: 'mx', mcc: '334', mnc: '020', timezone: 'America/Mexico_City', locale: 'es-MX', dialCode: '+52' },
  { id: 'claro-co', name: 'Claro CO', countryIso: 'co', mcc: '732', mnc: '101', timezone: 'America/Bogota', locale: 'es-CO', dialCode: '+57' },
  { id: 'movistar-es', name: 'Movistar ES', countryIso: 'es', mcc: '214', mnc: '07', timezone: 'Europe/Madrid', locale: 'es-ES', dialCode: '+34' },
  { id: 'tmobile-us', name: 'T-Mobile US', countryIso: 'us', mcc: '310', mnc: '260', timezone: 'America/New_York', locale: 'en-US', dialCode: '+1' },
  { id: 'att-us', name: 'AT&T US', countryIso: 'us', mcc: '310', mnc: '410', timezone: 'America/Chicago', locale: 'en-US', dialCode: '+1' },
  { id: 'vivo-br', name: 'Vivo BR', countryIso: 'br', mcc: '724', mnc: '10', timezone: 'America/Sao_Paulo', locale: 'pt-BR', dialCode: '+55' },
];

export const GPS_PRESETS = [
  { id: 'lima-centro', name: 'Lima Centro, PE', lat: -12.046374, lng: -77.042793, altitude: 154, accuracy: 5.0, carrierId: 'claro-pe' },
  { id: 'lima-miraflores', name: 'Lima — Miraflores, PE', lat: -12.111062, lng: -77.031591, altitude: 79, accuracy: 5.0, carrierId: 'movistar-pe' },
  { id: 'lima-sanisidro', name: 'Lima — San Isidro, PE', lat: -12.097754, lng: -77.036526, altitude: 109, accuracy: 5.5, carrierId: 'entel-pe' },
  { id: 'arequipa', name: 'Arequipa, PE', lat: -16.409047, lng: -71.537451, altitude: 2335, accuracy: 6.0, carrierId: 'claro-pe' },
  { id: 'cusco', name: 'Cusco, PE', lat: -13.53195, lng: -71.967463, altitude: 3399, accuracy: 6.5, carrierId: 'bitel-pe' },
  { id: 'trujillo', name: 'Trujillo, PE', lat: -8.111678, lng: -79.028774, altitude: 34, accuracy: 5.8, carrierId: 'movistar-pe' },
  { id: 'bsas', name: 'Buenos Aires, AR', lat: -34.603722, lng: -58.381592, altitude: 25, accuracy: 8.5, carrierId: 'movistar-ar' },
  { id: 'cdmx', name: 'Ciudad de México, MX', lat: 19.432608, lng: -99.133209, altitude: 2240, accuracy: 9.2, carrierId: 'telcel-mx' },
  { id: 'bogota', name: 'Bogotá, CO', lat: 4.710989, lng: -74.072092, altitude: 2640, accuracy: 11.0, carrierId: 'claro-co' },
  { id: 'madrid', name: 'Madrid, ES', lat: 40.416775, lng: -3.70379, altitude: 650, accuracy: 7.4, carrierId: 'movistar-es' },
  { id: 'miami', name: 'Miami, US', lat: 25.761681, lng: -80.191788, altitude: 4, accuracy: 6.8, carrierId: 'tmobile-us' },
  { id: 'saopaulo', name: 'São Paulo, BR', lat: -23.55052, lng: -46.633308, altitude: 760, accuracy: 9.5, carrierId: 'vivo-br' },
];

export const DEFAULT_APPS = [
  { id: 'com.android.documentsui', name: 'Archivos', icon: 'folder', color: '#3b82f6', system: true },
  { id: 'com.aurora.store', name: 'Aurora Store', icon: 'shopping-bag', color: '#8b5cf6', system: false },
  { id: 'com.android.camera2', name: 'Cámara', icon: 'camera', color: '#2563eb', system: true },
  { id: 'com.android.settings', name: 'Configuración', icon: 'settings', color: '#475569', system: true },
  { id: 'com.android.contacts', name: 'Contactos', icon: 'user-square', color: '#0284c7', system: true },
  { id: 'com.facebook.katana', name: 'Facebook', icon: 'facebook', color: '#1877f2', system: false },
  { id: 'com.fakewifi.app', name: 'Fake Wifi', icon: 'wifi', color: '#e2e8f0', system: false },
  { id: 'org.mozilla.firefox', name: 'Firefox', icon: 'flame', color: '#f97316', system: false },
  { id: 'com.sec.android.app.samsungapps', name: 'Galaxy Store', icon: 'android-store', color: '#64748b', system: false },
  { id: 'com.facebook.lite', name: 'Lite', icon: 'facebook-lite', color: '#f8fafc', system: false },
  { id: 'org.lsposed.manager', name: 'LSPosed', icon: 'lsposed', color: '#6366f1', system: false },
  { id: 'com.topjohnwu.magisk', name: 'Magisk', icon: 'magisk', color: '#10b981', system: false },
  { id: 'com.android.vending', name: 'Play Store', icon: 'play-store', color: '#ffffff', system: false },
  { id: 'com.android.deskclock', name: 'Reloj', icon: 'clock', color: '#f8fafc', system: true },
  { id: 'org.chromium.webview_shell', name: 'WebView Br...', icon: 'globe-android', color: '#84cc16', system: true },
];

export function generateLuhnImei(tac = '35481209') {
  let digits = String(tac).replace(/\D/g, '').slice(0, 8).padEnd(8, '5');
  while (digits.length < 14) {
    digits += Math.floor(Math.random() * 10);
  }
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    let n = parseInt(digits[i], 10);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return digits + String(checkDigit);
}

export function generateMacAddress() {
  const bytes = crypto.randomBytes(6);
  bytes[0] = (bytes[0] & 0xfe) | 0x02; // unicast, locally administered
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(':');
}

export function generateSerial(brand = 'SM') {
  const prefix = brand.slice(0, 2).toUpperCase().replace(/[^A-Z]/g, 'R');
  const hex = crypto.randomBytes(5).toString('hex').toUpperCase();
  return `${prefix}${hex}`;
}

export function generateAndroidId() {
  return crypto.randomBytes(8).toString('hex');
}

export function generateImsi(mcc = '722', mnc = '07') {
  const base = `${mcc}${mnc}`.replace(/\D/g, '');
  let rest = '';
  while (base.length + rest.length < 15) {
    rest += Math.floor(Math.random() * 10);
  }
  return base + rest;
}

export function generateContainerId() {
  return crypto.randomBytes(6).toString('hex');
}

export function generatePhoneNumber(countryIso = 'pe') {
  const rand = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');
  if (countryIso === 'pe') return `+51 9${rand(2)} ${rand(3)} ${rand(3)}`;
  if (countryIso === 'ar') return `+54 9 11 ${rand(4)}-${rand(4)}`;
  if (countryIso === 'mx') return `+52 55 ${rand(4)} ${rand(4)}`;
  if (countryIso === 'co') return `+57 3${rand(2)} ${rand(3)} ${rand(4)}`;
  if (countryIso === 'es') return `+34 6${rand(2)} ${rand(3)} ${rand(3)}`;
  if (countryIso === 'br') return `+55 11 9${rand(4)}-${rand(4)}`;
  return `+1 305 ${rand(3)} ${rand(4)}`;
}

export function generateIdentityProfile({ presetId, carrierId } = {}) {
  const preset =
    DEVICE_PRESETS.find((p) => p.id === presetId) ||
    DEVICE_PRESETS[Math.floor(Math.random() * DEVICE_PRESETS.length)];
  const carrier =
    CARRIER_PRESETS.find((c) => c.id === carrierId) ||
    CARRIER_PRESETS[Math.floor(Math.random() * CARRIER_PRESETS.length)];

  return {
    presetId: preset.id,
    label: preset.label,
    brand: preset.brand,
    manufacturer: preset.manufacturer,
    model: preset.model,
    device: preset.device,
    board: preset.board,
    hardware: preset.hardware,
    androidVersion: preset.androidVersion,
    sdk: preset.sdk,
    fingerprint: preset.fingerprint,
    imei: generateLuhnImei(preset.tac),
    imsi: generateImsi(carrier.mcc, carrier.mnc),
    phoneNumber: generatePhoneNumber(carrier.countryIso),
    serial: generateSerial(preset.brand),
    androidId: generateAndroidId(),
    macAddress: generateMacAddress(),
    wifiSsid: `ClaroWifi-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    carrierId: carrier.id,
    carrierName: carrier.name,
    mcc: carrier.mcc,
    mnc: carrier.mnc,
    countryIso: carrier.countryIso,
    locale: carrier.locale,
    timezone: carrier.timezone,
    magiskEnabled: true,
    lsposedEnabled: true,
    fakeWifiEnabled: true,
    playIntegrityMode: 'device',
  };
}

export function buildRedroidDockerArgs(phone, { dataRoot = '/var/lib/proteomesh/data', hostCaFile = null } = {}) {
  const id = phone.identity;
  const width = phone.display?.width || 720;
  const height = phone.display?.height || 1280;
  const dpi = phone.display?.dpi || 320;
  const fps = phone.display?.fps || 30;
  const ramMb = phone.resources?.memoryMb || 2048;
  const cpus = phone.resources?.cpus || 2;
  const image = phone.image || 'redroid/redroid:13.0.0_64only-latest';

  const args = [
    'run',
    '-itd',
    '--privileged',
    '--restart',
    'unless-stopped',
    '--name',
    phone.name,
    '--label',
    'proteomesh.managed=true',
    '--label',
    `proteomesh.id=${phone.id}`,
    '--label',
    `proteomesh.group=${phone.groupId || 'ungrouped'}`,
    '--memory',
    `${ramMb}m`,
    '--cpus',
    String(cpus),
    '-v',
    `${dataRoot}/${phone.name}:/data`,
    ...(hostCaFile ? ['-v', `${hostCaFile}:/system/etc/security/cacerts/${hostCaFile.split('/').pop()}:ro`] : []),
    '-p',
    `${phone.adbPort}:5555`,
    image,
    `androidboot.redroid_width=${width}`,
    `androidboot.redroid_height=${height}`,
    `androidboot.redroid_dpi=${dpi}`,
    `androidboot.redroid_fps=${fps}`,
    `androidboot.redroid_gpu_mode=${phone.gpuMode || 'guest'}`,
    `ro.product.brand=${id.brand}`,
    `ro.product.manufacturer=${id.manufacturer}`,
    `ro.product.model=${id.model}`,
    `ro.product.device=${id.device}`,
    `ro.product.board=${id.board}`,
    `ro.build.fingerprint=${id.fingerprint}`,
    `ro.serialno=${id.serial}`,
    `persist.sys.timezone=${id.timezone}`,
    `persist.sys.locale=${id.locale}`,
    `gsm.operator.alpha=${id.carrierName}`,
    `gsm.operator.numeric=${id.mcc}${id.mnc}`,
    `gsm.sim.operator.iso-country=${id.countryIso}`,
    `persist.proteomesh.imei=${id.imei}`,
    `persist.proteomesh.mac=${id.macAddress}`,
  ];

  return args;
}

export function formatDockerCommand(phone, opts) {
  const args = buildRedroidDockerArgs(phone, opts);
  const quoted = args.map((a) => (/\s/.test(a) ? `"${a}"` : a));
  return `docker ${quoted.join(' \\\n  ')}`;
}
