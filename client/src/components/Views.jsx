import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Plug,
  RefreshCw,
  Plus,
  Trash2,
  MapPin,
  FolderArchive,
  Download,
  RotateCcw,
  ShieldCheck,
  Shuffle,
  Upload,
  Box,
  Settings,
  Copy,
  CheckCircle2,
  Globe,
  Cpu,
  Wifi,
  Search,
} from 'lucide-react';
import { api } from '../api/client.js';

function fmtBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UsbNetworkView({ phones, usbModems, proxies, onRefresh, notify }) {
  const [scanning, setScanning] = useState(false);
  const [rotatingId, setRotatingId] = useState(null);
  const [modemModel, setModemModel] = useState('');
  const [modemCarrier, setModemCarrier] = useState('Movistar 4G LTE');
  const [proxyForm, setProxyForm] = useState({
    label: '',
    protocol: 'socks5',
    host: '',
    port: '1080',
    country: 'AR',
  });

  const handleScan = async () => {
    setScanning(true);
    try {
      const res = await api.scanUsb();
      notify(`Escaneo USB finalizado (${res.modems.length} módems detectados).`);
      onRefresh();
    } catch (e) {
      notify(e.message, true);
    } finally {
      setScanning(false);
    }
  };

  const handleAddModem = async (e) => {
    e.preventDefault();
    try {
      await api.addUsbModem({ model: modemModel || undefined, carrier: modemCarrier });
      setModemModel('');
      notify('Módem USB 4G registrado y listo para rotación de IP.');
      onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleRotate = async (id) => {
    setRotatingId(id);
    try {
      const res = await api.rotateUsbModem(id);
      notify(`IP rotada: ${res.previousIp} → ${res.newIp}`);
      onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setRotatingId(null);
    }
  };

  const handleBindPhone = async (phoneId, mode, usbModemId, proxyUrl) => {
    try {
      await api.updateNetwork(phoneId, { mode, usbModemId, proxyUrl });
      notify(`Red actualizada para ${phoneId}`);
      onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleAddProxy = async (e) => {
    e.preventDefault();
    try {
      await api.addProxy(proxyForm);
      setProxyForm({ label: '', protocol: 'socks5', host: '', port: '1080', country: 'AR' });
      notify('Proxy agregado al pool.');
      onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  return (
    <div className="pm-page">
      <div className="pm-page-header">
        <div>
          <div className="pm-page-title">
            <Plug size={18} color="#22d3ee" /> Rotación de IP por USB & Pool de Proxies
          </div>
          <div className="pm-page-subtitle">
            Gestiona teléfonos/módems USB 4G con rotación por modo avión (ADB) y asigna salidas SOCKS5/HTTP a cada CloudPhone.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="pm-btn" onClick={handleScan} disabled={scanning}>
            <RefreshCw size={13} /> {scanning ? 'Escaneando...' : 'Escanear puertos USB (ADB)'}
          </button>
        </div>
      </div>

      <div className="pm-grid-2">
        {/* USB Modems Card */}
        <div className="pm-card">
          <div className="pm-card-title">
            <span>Módems / Teléfonos USB ({usbModems.filter((m) => m.status === 'online').length}/{usbModems.length})</span>
            <span className="pm-badge teal">Rotación 4G</span>
          </div>

          <form onSubmit={handleAddModem} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <input
              className="pm-input"
              placeholder="Nombre (ej. Huawei E3372 / Redmi 4G USB)"
              value={modemModel}
              onChange={(e) => setModemModel(e.target.value)}
            />
            <input
              className="pm-input"
              style={{ width: 150 }}
              placeholder="Operadora"
              value={modemCarrier}
              onChange={(e) => setModemCarrier(e.target.value)}
            />
            <button type="submit" className="pm-btn pm-btn-primary">
              <Plus size={13} /> Conectar
            </button>
          </form>

          {usbModems.length === 0 ? (
            <div style={{ padding: '20px 10px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
              Sin módems USB conectados (`USB: 0/0`). Conecta un dispositivo Android con depuración USB y pulsa <b>Escanear puertos USB</b>, o agrega un módem de prueba arriba.
            </div>
          ) : (
            <div className="pm-table-wrap">
              <table className="pm-table">
                <thead>
                  <tr>
                    <th>Dispositivo</th>
                    <th>Puerto</th>
                    <th>IP Actual</th>
                    <th>Rotaciones</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {usbModems.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{m.model}</div>
                        <div className="pm-mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                          {m.serial} · {m.carrier}
                        </div>
                      </td>
                      <td className="pm-mono">:{m.proxyPort}</td>
                      <td className="pm-mono" style={{ color: '#22d3ee' }}>{m.currentIp}</td>
                      <td className="pm-mono">{m.rotationCount || 0}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="pm-btn pm-btn-primary pm-btn-sm"
                            disabled={rotatingId === m.id}
                            onClick={() => handleRotate(m.id)}
                          >
                            <RefreshCw size={12} /> {rotatingId === m.id ? '...' : 'Rotar IP'}
                          </button>
                          <button
                            type="button"
                            className="pm-btn pm-btn-danger pm-btn-sm"
                            onClick={async () => {
                              await api.deleteUsbModem(m.id);
                              onRefresh();
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Proxies Pool */}
        <div className="pm-card">
          <div className="pm-card-title">
            <span>Pool de Proxies SOCKS5 / HTTP ({proxies.length})</span>
            <Globe size={14} color="#98a6b5" />
          </div>

          <form onSubmit={handleAddProxy} style={{ display: 'grid', gridTemplateColumns: '1fr 90px 1fr 76px auto', gap: 6, marginBottom: 12 }}>
            <input
              className="pm-input"
              placeholder="Etiqueta"
              value={proxyForm.label}
              onChange={(e) => setProxyForm({ ...proxyForm, label: e.target.value })}
            />
            <select
              className="pm-select"
              value={proxyForm.protocol}
              onChange={(e) => setProxyForm({ ...proxyForm, protocol: e.target.value })}
            >
              <option value="socks5">SOCKS5</option>
              <option value="http">HTTP</option>
            </select>
            <input
              className="pm-input"
              placeholder="IP / Host"
              required
              value={proxyForm.host}
              onChange={(e) => setProxyForm({ ...proxyForm, host: e.target.value })}
            />
            <input
              className="pm-input"
              placeholder="Puerto"
              required
              value={proxyForm.port}
              onChange={(e) => setProxyForm({ ...proxyForm, port: e.target.value })}
            />
            <button type="submit" className="pm-btn pm-btn-primary">
              <Plus size={13} />
            </button>
          </form>

          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Endpoint</th>
                  <th>País</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {proxies.map((px) => (
                  <tr key={px.id}>
                    <td>{px.label}</td>
                    <td className="pm-mono" style={{ color: '#a5f3fc' }}>
                      {px.protocol}://{px.host}:{px.port}
                    </td>
                    <td><span className="pm-badge gray">{px.country}</span></td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="pm-btn pm-btn-danger pm-btn-sm"
                        onClick={async () => {
                          await api.deleteProxy(px.id);
                          onRefresh();
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Per-Phone Routing Table */}
      <div className="pm-card">
        <div className="pm-card-title">
          <span>Enrutamiento de Red por CloudPhone</span>
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Asigna salida directa, módem USB 4G o proxy dedicado</span>
        </div>
        <div className="pm-table-wrap">
          <table className="pm-table">
            <thead>
              <tr>
                <th>CloudPhone</th>
                <th>Estado</th>
                <th>IP Salida</th>
                <th>Modo / Asignación</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {phones.map((p) => (
                <tr key={p.id}>
                  <td className="pm-mono" style={{ fontWeight: 600 }}>{p.name}</td>
                  <td>
                    <span className={`pm-badge ${p.status === 'online' ? 'green' : 'gray'}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="pm-mono" style={{ color: '#22d3ee' }}>{p.network?.publicIp}</td>
                  <td>
                    <select
                      className="pm-select"
                      style={{ maxWidth: 320 }}
                      value={
                        p.network?.mode === 'usb-modem'
                          ? `usb:${p.network.usbModemId}`
                          : p.network?.mode === 'proxy'
                            ? `proxy:${p.network.proxyUrl}`
                            : 'direct'
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === 'direct') {
                          handleBindPhone(p.id, 'direct', null, '');
                        } else if (v.startsWith('usb:')) {
                          handleBindPhone(p.id, 'usb-modem', v.slice(4), '');
                        } else if (v.startsWith('proxy:')) {
                          handleBindPhone(p.id, 'proxy', null, v.slice(6));
                        }
                      }}
                    >
                      <option value="direct">Red directa (Host)</option>
                      {usbModems.map((m) => (
                        <option key={m.id} value={`usb:${m.id}`}>
                          USB 4G: {m.model} ({m.currentIp})
                        </option>
                      ))}
                      {proxies.map((px) => {
                        const url = `${px.protocol}://${px.host}:${px.port}`;
                        return (
                          <option key={px.id} value={`proxy:${url}`}>
                            Proxy: {px.label} ({url})
                          </option>
                        );
                      })}
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="pm-btn pm-btn-sm"
                      onClick={async () => {
                        const res = await api.rotatePhoneIp(p.id);
                        notify(`${p.name}: IP ${res.previousIp} → ${res.newIp}`);
                        onRefresh();
                      }}
                    >
                      <RefreshCw size={12} /> Rotar IP
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function GpsView({ phones, presets, onRefresh, notify }) {
  const [selectedIds, setSelectedIds] = useState(() => phones.map((p) => p.id));
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [form, setForm] = useState({
    presetId: 'lima-centro',
    locationName: 'Lima Centro, PE',
    lat: -12.046374,
    lng: -77.042793,
    altitude: 154,
    accuracy: 5.0,
    speed: 0,
  });

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [form.lat, form.lng],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      maxZoom: 19,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: 'pm-leaflet-pin',
      html: '<div style="width:18px;height:18px;border-radius:50%;background:#22d3ee;border:3px solid #042f2e;box-shadow:0 0 16px #22d3ee;"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });

    const marker = L.marker([form.lat, form.lng], { icon: pinIcon }).addTo(map);

    map.on('click', (e) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      marker.setLatLng([lat, lng]);
      setForm((prev) => ({
        ...prev,
        presetId: 'custom',
        locationName: `Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        lat,
        lng,
      }));
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current && Number.isFinite(Number(form.lat)) && Number.isFinite(Number(form.lng))) {
      markerRef.current.setLatLng([Number(form.lat), Number(form.lng)]);
    }
  }, [form.lat, form.lng]);

  const flyToLocation = (lat, lng, zoom = 13) => {
    if (mapRef.current) {
      mapRef.current.flyTo([lat, lng], zoom, { duration: 0.7 });
    }
  };

  const toggleId = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const pickPreset = (preset) => {
    setForm({
      presetId: preset.id,
      locationName: preset.name,
      lat: preset.lat,
      lng: preset.lng,
      altitude: preset.altitude,
      accuracy: preset.accuracy,
      speed: 0,
    });
    flyToLocation(preset.lat, preset.lng, 13);
  };

  const handleSearchPlace = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(searchQuery.trim())}`,
      );
      const list = await res.json();
      if (!list || list.length === 0) {
        notify('Ubicación no encontrada. Prueba ej. "Miraflores, Lima, Peru".', true);
      } else {
        const hit = list[0];
        const lat = Number(Number(hit.lat).toFixed(6));
        const lng = Number(Number(hit.lon).toFixed(6));
        setForm((prev) => ({
          ...prev,
          presetId: 'search',
          locationName: String(hit.display_name || searchQuery).split(',').slice(0, 2).join(', '),
          lat,
          lng,
        }));
        flyToLocation(lat, lng, 14);
      }
    } catch {
      notify('Error buscando dirección en OpenStreetMap.', true);
    } finally {
      setSearching(false);
    }
  };

  const applyGps = async () => {
    if (selectedIds.length === 0) return notify('Selecciona al menos un CloudPhone.', true);
    try {
      await api.applyGps({ phoneIds: selectedIds, ...form });
      notify(`GPS real inyectado (gps + fused: ${form.locationName}) en ${selectedIds.length} teléfono(s).`);
      onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  return (
    <div className="pm-page">
      <div className="pm-page-header">
        <div>
          <div className="pm-page-title">
            <MapPin size={18} color="#22d3ee" /> GPS Real en Vivo (Android System Location)
          </div>
          <div className="pm-page-subtitle">
            Busca cualquier calle o ciudad en OpenStreetMap, haz clic en el mapa e inyecta coordenadas reales en los proveedores <code>gps</code> y <code>fused</code> de Android 13.
          </div>
        </div>
        <button type="button" className="pm-btn pm-btn-primary" onClick={applyGps}>
          <MapPin size={13} /> Inyectar GPS real en {selectedIds.length} instancia(s)
        </button>
      </div>

      <div className="pm-grid-2">
        <div className="pm-card">
          <div className="pm-card-title">
            <span>Mapa Real (OpenStreetMap / CARTO Dark)</span>
            <span className="pm-mono" style={{ fontSize: 11, color: '#22d3ee' }}>
              {Number(form.lat).toFixed(5)}, {Number(form.lng).toFixed(5)}
            </span>
          </div>

          <form onSubmit={handleSearchPlace} style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            <input
              className="pm-input"
              placeholder="Buscar calle o ciudad (ej. Miraflores Lima, Plaza de Armas Cusco, Arequipa)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit" className="pm-btn pm-btn-primary" disabled={searching}>
              <Search size={13} /> {searching ? '...' : 'Buscar'}
            </button>
          </form>

          <div
            ref={mapContainerRef}
            style={{
              height: 290,
              width: '100%',
              borderRadius: 8,
              border: '1px solid var(--border-strong)',
              overflow: 'hidden',
              marginBottom: 12,
              background: '#0b1118',
            }}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
            {presets.gps.map((g) => (
              <button
                key={g.id}
                type="button"
                className={`pm-btn pm-btn-sm ${form.presetId === g.id ? 'pm-btn-primary' : ''}`}
                onClick={() => pickPreset(g)}
              >
                {g.name}
              </button>
            ))}
          </div>

          <div className="pm-grid-2">
            <div className="pm-field">
              <label className="pm-label">Latitud</label>
              <input
                className="pm-input pm-mono"
                type="number"
                step="0.000001"
                value={form.lat}
                onChange={(e) => setForm({ ...form, lat: Number(e.target.value) })}
              />
            </div>
            <div className="pm-field">
              <label className="pm-label">Longitud</label>
              <input
                className="pm-input pm-mono"
                type="number"
                step="0.000001"
                value={form.lng}
                onChange={(e) => setForm({ ...form, lng: Number(e.target.value) })}
              />
            </div>
            <div className="pm-field">
              <label className="pm-label">Altitud (m)</label>
              <input
                className="pm-input pm-mono"
                type="number"
                value={form.altitude}
                onChange={(e) => setForm({ ...form, altitude: Number(e.target.value) })}
              />
            </div>
            <div className="pm-field">
              <label className="pm-label">Precisión (m)</label>
              <input
                className="pm-input pm-mono"
                type="number"
                step="0.5"
                value={form.accuracy}
                onChange={(e) => setForm({ ...form, accuracy: Number(e.target.value) })}
              />
            </div>
          </div>
        </div>

        {/* Target Devices */}
        <div className="pm-card">
          <div className="pm-card-title">
            <span>Instancias Destino ({selectedIds.length}/{phones.length})</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="pm-btn pm-btn-sm" onClick={() => setSelectedIds(phones.map((p) => p.id))}>
                Todos
              </button>
              <button type="button" className="pm-btn pm-btn-sm" onClick={() => setSelectedIds([])}>
                Ninguno
              </button>
            </div>
          </div>
          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th style={{ width: 32 }}></th>
                  <th>CloudPhone</th>
                  <th>Ubicación Actual</th>
                  <th>Coordenadas</th>
                </tr>
              </thead>
              <tbody>
                {phones.map((p) => (
                  <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => toggleId(p.id)}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={() => {}}
                      />
                    </td>
                    <td className="pm-mono" style={{ fontWeight: 600 }}>{p.name}</td>
                    <td>{p.gps?.locationName}</td>
                    <td className="pm-mono" style={{ color: '#94a3b8', fontSize: 11 }}>
                      {p.gps?.lat?.toFixed(4)}, {p.gps?.lng?.toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export function BackupsView({ phones, backups, apks, onRefresh, notify }) {
  const [phoneId, setPhoneId] = useState(phones[0]?.id || '');
  const [note, setNote] = useState('');
  const [creating, setCreating] = useState(false);
  const [apkTargets, setApkTargets] = useState(() => phones.map((p) => p.id));

  const createBackup = async (e) => {
    e.preventDefault();
    if (!phoneId) return;
    setCreating(true);
    try {
      await api.createBackup(phoneId, note);
      setNote('');
      notify(`Copia de seguridad creada para ${phoneId}.`);
      onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setCreating(false);
    }
  };

  const handleUploadApk = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await api.uploadApk(file, apkTargets);
      notify(`APK "${file.name}" instalado en ${apkTargets.length} instancia(s).`);
      onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
    e.target.value = '';
  };

  return (
    <div className="pm-page">
      <div className="pm-page-header">
        <div>
          <div className="pm-page-title">
            <FolderArchive size={18} color="#22d3ee" /> Copias de Seguridad & Biblioteca de APKs
          </div>
          <div className="pm-page-subtitle">
            Crea snapshots completos del volumen /data + huella de cada teléfono, restaura en un clic o instala APKs en lote.
          </div>
        </div>
        <button
          type="button"
          className="pm-btn"
          onClick={async () => {
            await api.batchAction(
              phones.filter((p) => p.status === 'online').map((p) => p.id),
              'backup',
              { note: 'Backup masivo de flota' },
            );
            notify('Copias de seguridad creadas para todos los teléfonos online.');
            onRefresh();
          }}
        >
          <FolderArchive size={13} /> Respaldar todos los online
        </button>
      </div>

      {/* Create Backup Bar */}
      <div className="pm-card">
        <div className="pm-card-title">Nueva Copia de Seguridad</div>
        <form onSubmit={createBackup} style={{ display: 'grid', gridTemplateColumns: '200px 1fr auto', gap: 10 }}>
          <select className="pm-select" value={phoneId} onChange={(e) => setPhoneId(e.target.value)}>
            {phones.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.identity.model})</option>
            ))}
          </select>
          <input
            className="pm-input"
            placeholder="Nota opcional (ej. Antes de actualizar Facebook / Estado limpio)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <button type="submit" className="pm-btn pm-btn-primary" disabled={creating || !phoneId}>
            <Plus size={13} /> {creating ? 'Creando...' : 'Crear Backup'}
          </button>
        </form>
      </div>

      {/* Backups List */}
      <div className="pm-card">
        <div className="pm-card-title">
          <span>Copias Guardadas en Disco ({backups.length})</span>
        </div>
        {backups.length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>
            Todavía no hay copias de seguridad. Crea una arriba o desde el icono de carpeta de cualquier CloudPhone.
          </div>
        ) : (
          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>Instancia</th>
                  <th>Nota / Identidad</th>
                  <th>Fecha</th>
                  <th>Tamaño</th>
                  <th style={{ textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {backups.map((b) => (
                  <tr key={b.id}>
                    <td className="pm-mono" style={{ fontWeight: 600 }}>{b.phoneName}</td>
                    <td>
                      <div>{b.note}</div>
                      <div className="pm-mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                        {b.identitySummary}
                      </div>
                    </td>
                    <td className="pm-mono" style={{ fontSize: 11 }}>
                      {new Date(b.createdAt).toLocaleString()}
                    </td>
                    <td className="pm-mono">{fmtBytes(b.sizeBytes)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="pm-btn pm-btn-primary pm-btn-sm"
                          onClick={async () => {
                            await api.restoreBackup(b.id);
                            notify(`Backup ${b.filename} restaurado.`);
                            onRefresh();
                          }}
                        >
                          <RotateCcw size={12} /> Restaurar
                        </button>
                        <a
                          className="pm-btn pm-btn-sm"
                          style={{ textDecoration: 'none' }}
                          href={`/api/backups/${encodeURIComponent(b.id)}/download`}
                        >
                          <Download size={12} />
                        </a>
                        <button
                          type="button"
                          className="pm-btn pm-btn-danger pm-btn-sm"
                          onClick={async () => {
                            await api.deleteBackup(b.id);
                            notify('Backup eliminado.');
                            onRefresh();
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* APK Repository */}
      <div className="pm-card">
        <div className="pm-card-title">
          <span><Box size={14} style={{ verticalAlign: -2, marginRight: 6 }} />Biblioteca de APKs ({apks.length})</span>
          <label className="pm-btn pm-btn-primary pm-btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={12} /> Subir e instalar .APK
            <input type="file" accept=".apk" hidden onChange={handleUploadApk} />
          </label>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Instalar en:</span>
          {phones.map((p) => {
            const active = apkTargets.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                className={`pm-btn pm-btn-sm ${active ? 'pm-btn-primary' : ''}`}
                onClick={() =>
                  setApkTargets((prev) => (prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]))
                }
              >
                {p.name}
              </button>
            );
          })}
        </div>

        <div className="pm-table-wrap">
          <table className="pm-table">
            <thead>
              <tr>
                <th>Archivo APK</th>
                <th>Paquete</th>
                <th>Tamaño</th>
                <th style={{ textAlign: 'right' }}>Instalar</th>
              </tr>
            </thead>
            <tbody>
              {apks.map((a) => (
                <tr key={a.id}>
                  <td style={{ fontWeight: 500 }}>{a.name}</td>
                  <td className="pm-mono" style={{ color: 'var(--text-secondary)', fontSize: 11 }}>{a.packageName}</td>
                  <td className="pm-mono">{fmtBytes(a.sizeBytes)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className="pm-btn pm-btn-sm"
                      disabled={apkTargets.length === 0}
                      onClick={async () => {
                        await api.installApk(a.id, apkTargets);
                        notify(`${a.appLabel} instalado en ${apkTargets.length} teléfono(s).`);
                        onRefresh();
                      }}
                    >
                      Instalar en ({apkTargets.length})
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function IdentityView({ phones, presets, onRefresh, notify }) {
  const [activeId, setActiveId] = useState(phones[0]?.id || '');
  const phone = phones.find((p) => p.id === activeId) || phones[0];
  const [draft, setDraft] = useState(phone ? { ...phone.identity } : null);

  const selectPhone = (p) => {
    setActiveId(p.id);
    setDraft({ ...p.identity });
  };

  const applyPreset = (presetId) => {
    const pr = presets.devices.find((d) => d.id === presetId);
    if (!pr || !draft) return;
    setDraft({
      ...draft,
      presetId: pr.id,
      label: pr.label,
      brand: pr.brand,
      manufacturer: pr.manufacturer,
      model: pr.model,
      device: pr.device,
      board: pr.board,
      hardware: pr.hardware,
      androidVersion: pr.androidVersion,
      sdk: pr.sdk,
      fingerprint: pr.fingerprint,
    });
  };

  const applyCarrier = (carrierId) => {
    const c = presets.carriers.find((x) => x.id === carrierId);
    if (!c || !draft) return;
    setDraft({
      ...draft,
      carrierId: c.id,
      carrierName: c.name,
      mcc: c.mcc,
      mnc: c.mnc,
      countryIso: c.countryIso,
      timezone: c.timezone,
      locale: c.locale,
    });
  };

  const handleSave = async () => {
    if (!phone || !draft) return;
    try {
      await api.updateIdentity(phone.id, draft);
      notify(`Identidad guardada en ${phone.name}.`);
      onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleRandomize = async () => {
    if (!phone) return;
    try {
      const res = await api.randomizeIdentity(phone.id, {
        presetId: draft?.presetId,
        carrierId: draft?.carrierId,
      });
      setDraft({ ...res.phone.identity });
      notify(`Huella única regenerada (IMEI ${res.phone.identity.imei}).`);
      onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  if (!phone || !draft) return null;

  return (
    <div className="pm-page">
      <div className="pm-page-header">
        <div>
          <div className="pm-page-title">
            <ShieldCheck size={18} color="#22d3ee" /> Huella Única, IMEI, Operadora & Integridad
          </div>
          <div className="pm-page-subtitle">
            Personaliza el perfil de hardware, IMEI con checksum Luhn, operadora (MCC/MNC), MAC, Serial y módulos Magisk/LSPosed por contenedor.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="pm-btn" onClick={handleRandomize}>
            <Shuffle size={13} /> Regenerar huella única
          </button>
          <button type="button" className="pm-btn pm-btn-primary" onClick={handleSave}>
            <CheckCircle2 size={13} /> Guardar perfil
          </button>
        </div>
      </div>

      {/* Selector Strip */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {phones.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`pm-btn ${p.id === phone.id ? 'pm-btn-primary' : ''}`}
            onClick={() => selectPhone(p)}
          >
            <span className="pm-mono">{p.name}</span>
            <span style={{ opacity: 0.8, fontSize: 11 }}>· {p.identity.model}</span>
          </button>
        ))}
      </div>

      <div className="pm-grid-2">
        <div className="pm-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="pm-card-title">
            <span><Cpu size={14} style={{ verticalAlign: -2, marginRight: 6 }} />Identidad de Hardware & Build Props</span>
          </div>

          <div className="pm-field">
            <label className="pm-label">Plantilla de Dispositivo Real</label>
            <select className="pm-select" value={draft.presetId} onChange={(e) => applyPreset(e.target.value)}>
              {presets.devices.map((d) => (
                <option key={d.id} value={d.id}>{d.label} ({d.model})</option>
              ))}
            </select>
          </div>

          <div className="pm-grid-2">
            <div className="pm-field">
              <label className="pm-label">Marca (ro.product.brand)</label>
              <input className="pm-input pm-mono" value={draft.brand} onChange={(e) => setDraft({ ...draft, brand: e.target.value })} />
            </div>
            <div className="pm-field">
              <label className="pm-label">Modelo (ro.product.model)</label>
              <input className="pm-input pm-mono" value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} />
            </div>
            <div className="pm-field">
              <label className="pm-label">IMEI (15 dígitos Luhn)</label>
              <input className="pm-input pm-mono" value={draft.imei} onChange={(e) => setDraft({ ...draft, imei: e.target.value })} />
            </div>
            <div className="pm-field">
              <label className="pm-label">Número de Serie (ro.serialno)</label>
              <input className="pm-input pm-mono" value={draft.serial} onChange={(e) => setDraft({ ...draft, serial: e.target.value })} />
            </div>
            <div className="pm-field">
              <label className="pm-label">Android ID</label>
              <input className="pm-input pm-mono" value={draft.androidId} onChange={(e) => setDraft({ ...draft, androidId: e.target.value })} />
            </div>
            <div className="pm-field">
              <label className="pm-label">Dirección MAC Wi-Fi</label>
              <input className="pm-input pm-mono" value={draft.macAddress} onChange={(e) => setDraft({ ...draft, macAddress: e.target.value })} />
            </div>
          </div>

          <div className="pm-field">
            <label className="pm-label">Build Fingerprint (ro.build.fingerprint)</label>
            <input className="pm-input pm-mono" value={draft.fingerprint} onChange={(e) => setDraft({ ...draft, fingerprint: e.target.value })} />
          </div>
        </div>

        <div className="pm-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="pm-card-title">
            <span><Wifi size={14} style={{ verticalAlign: -2, marginRight: 6 }} />Operadora, Red & Módulos de Integridad</span>
          </div>

          <div className="pm-field">
            <label className="pm-label">Operadora / SIM (MCC + MNC)</label>
            <select className="pm-select" value={draft.carrierId} onChange={(e) => applyCarrier(e.target.value)}>
              {presets.carriers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.mcc}/{c.mnc} · {c.countryIso.toUpperCase()})</option>
              ))}
            </select>
          </div>

          <div className="pm-grid-2">
            <div className="pm-field">
              <label className="pm-label">Número Telefónico SIM (ej. +51 Perú)</label>
              <input
                className="pm-input pm-mono"
                placeholder="+51 987 654 321"
                value={draft.phoneNumber || ''}
                onChange={(e) => setDraft({ ...draft, phoneNumber: e.target.value })}
              />
            </div>
            <div className="pm-field">
              <label className="pm-label">IMSI</label>
              <input className="pm-input pm-mono" value={draft.imsi} onChange={(e) => setDraft({ ...draft, imsi: e.target.value })} />
            </div>
            <div className="pm-field">
              <label className="pm-label">Wi-Fi SSID (Fake Wifi)</label>
              <input className="pm-input pm-mono" value={draft.wifiSsid} onChange={(e) => setDraft({ ...draft, wifiSsid: e.target.value })} />
            </div>
            <div className="pm-field">
              <label className="pm-label">Zona Horaria</label>
              <input className="pm-input pm-mono" value={draft.timezone} onChange={(e) => setDraft({ ...draft, timezone: e.target.value })} />
            </div>
            <div className="pm-field">
              <label className="pm-label">Idioma / Locale</label>
              <input className="pm-input pm-mono" value={draft.locale} onChange={(e) => setDraft({ ...draft, locale: e.target.value })} />
            </div>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.45 }}>
            Nota: el número SIM configura la propiedad local del perfil (<code>+51</code> Perú / operadoras Claro, Movistar, Entel, Bitel). Para recibir códigos SMS reales (OTP) necesitas una SIM física conectada por USB o un proveedor VoIP/SMS con API (ej. Twilio / Vonage).
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#cbd5e1' }}>Stack de Integridad Redroid</div>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 8px', background: '#0c1117', borderRadius: 6 }}>
              <span>Magisk + Zygisk activo</span>
              <input
                type="checkbox"
                checked={!!draft.magiskEnabled}
                onChange={(e) => setDraft({ ...draft, magiskEnabled: e.target.checked })}
              />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 8px', background: '#0c1117', borderRadius: 6 }}>
              <span>LSPosed Framework activo</span>
              <input
                type="checkbox"
                checked={!!draft.lsposedEnabled}
                onChange={(e) => setDraft({ ...draft, lsposedEnabled: e.target.checked })}
              />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 8px', background: '#0c1117', borderRadius: 6 }}>
              <span>Fake Wifi (emular interfaz wlan0 real)</span>
              <input
                type="checkbox"
                checked={!!draft.fakeWifiEnabled}
                onChange={(e) => setDraft({ ...draft, fakeWifiEnabled: e.target.checked })}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SettingsView({ settings, capabilities, logs, onRefresh, notify }) {
  const [form, setForm] = useState({ ...settings });
  const [composeYaml, setComposeYaml] = useState('');

  const save = async () => {
    try {
      await api.updateSettings(form);
      notify('Configuración guardada.');
      onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const loadCompose = async () => {
    const res = await api.getDockerCompose();
    setComposeYaml(res.yaml);
  };

  return (
    <div className="pm-page">
      <div className="pm-page-header">
        <div>
          <div className="pm-page-title">
            <Settings size={18} color="#22d3ee" /> Configuración de Motor Redroid, WebRTC & Host
          </div>
          <div className="pm-page-subtitle">
            Diagnóstico del host, integración con ScrcpyOverWebRTC y exportación docker-compose.yml para Linux / WSL2.
          </div>
        </div>
        <button type="button" className="pm-btn pm-btn-primary" onClick={save}>
          Guardar configuración
        </button>
      </div>

      <div className="pm-grid-2">
        <div className="pm-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="pm-card-title">Capacidades Detectadas en este Host</div>
          <div className="pm-kv-row"><span className="pm-kv-k">Sistema Operativo</span><span className="pm-kv-v">{capabilities.platform} ({capabilities.arch})</span></div>
          <div className="pm-kv-row"><span className="pm-kv-k">Modo Activo</span><span className="pm-kv-v" style={{ color: '#22d3ee' }}>{capabilities.activeMode?.toUpperCase()}</span></div>
          <div className="pm-kv-row"><span className="pm-kv-k">ADB (Android Debug Bridge)</span><span className="pm-kv-v" style={{ color: capabilities.adbAvailable ? '#4ade80' : '#f87171' }}>{capabilities.adbAvailable ? `OK (${capabilities.adbPath})` : 'No detectado'}</span></div>
          <div className="pm-kv-row"><span className="pm-kv-k">Scrcpy 60 FPS</span><span className="pm-kv-v" style={{ color: capabilities.scrcpyAvailable ? '#4ade80' : '#94a3b8' }}>{capabilities.scrcpyAvailable ? `OK (${capabilities.scrcpyPath})` : 'No detectado'}</span></div>
          <div className="pm-kv-row"><span className="pm-kv-k">Android Emulator AVDs</span><span className="pm-kv-v">{capabilities.avds?.length ? capabilities.avds.join(', ') : 'Ninguno'}</span></div>
          <div className="pm-kv-row"><span className="pm-kv-k">BlueStacks (ADB)</span><span className="pm-kv-v">{capabilities.bluestacksInstances?.length ? capabilities.bluestacksInstances.map((i) => `${i.name} (:${i.adbPort})`).join(', ') : 'No detectado'}</span></div>
          <div className="pm-kv-row"><span className="pm-kv-k">Docker Engine</span><span className="pm-kv-v">{capabilities.dockerAvailable ? `OK (${capabilities.dockerVersion})` : 'No detectado'}</span></div>
          <div className="pm-kv-row"><span className="pm-kv-k">Kernel BinderFS (Redroid)</span><span className="pm-kv-v">{capabilities.binderfsAvailable ? 'Disponible' : 'Requiere Linux / WSL2'}</span></div>
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: 4 }}>
            Redroid ejecuta contenedores Android nativos sobre kernel Linux con <code>binder_linux</code>. En Windows sin Docker/WSL2, ProteoMesh activa automáticamente el <b>Modo Lab Interactivo</b> para diseñar, configurar y probar la flota completa, y genera comandos 100% reales listos para tu servidor Linux.
          </div>
        </div>

        <div className="pm-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="pm-card-title">Parámetros del Runtime & Puente ScrcpyOverWebRTC</div>
          <div className="pm-field">
            <label className="pm-label">Modo de Driver</label>
            <select className="pm-select" value={form.driverMode} onChange={(e) => setForm({ ...form, driverMode: e.target.value })}>
              <option value="auto">Automático (Docker real si hay BinderFS, si no Lab)</option>
              <option value="docker">Forzar Docker + Redroid + ADB</option>
              <option value="lab">Lab Interactivo (sin Docker)</option>
            </select>
          </div>
          <div className="pm-field">
            <label className="pm-label">Imagen Docker Redroid por defecto</label>
            <input className="pm-input pm-mono" value={form.redroidImage} onChange={(e) => setForm({ ...form, redroidImage: e.target.value })} />
          </div>
          <div className="pm-field">
            <label className="pm-label">Servidor ScrcpyOverWebRTC (Opcional para streaming WebRTC)</label>
            <input className="pm-input pm-mono" value={form.webrtcSignalingUrl} onChange={(e) => setForm({ ...form, webrtcSignalingUrl: e.target.value })} />
          </div>
          <div className="pm-field">
            <label className="pm-label">Directorio de Volúmenes /data (Host Linux)</label>
            <input className="pm-input pm-mono" value={form.dataRoot} onChange={(e) => setForm({ ...form, dataRoot: e.target.value })} />
          </div>
        </div>
      </div>

      <div className="pm-card">
        <div className="pm-card-title">
          <span>Exportar docker-compose.yml de toda la flota</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="pm-btn pm-btn-sm" onClick={loadCompose}>
              Generar YAML
            </button>
            {composeYaml && (
              <button
                type="button"
                className="pm-btn pm-btn-primary pm-btn-sm"
                onClick={() => {
                  navigator.clipboard.writeText(composeYaml);
                  notify('docker-compose.yml copiado al portapapeles.');
                }}
              >
                <Copy size={12} /> Copiar YAML
              </button>
            )}
          </div>
        </div>
        {composeYaml ? (
          <pre className="pm-code" style={{ maxHeight: 280 }}>{composeYaml}</pre>
        ) : (
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Pulsa <b>Generar YAML</b> para exportar la definición Docker Compose completa con la huella, IMEI, operadora, memoria (2GiB) y puertos ADB de cada teléfono configurado.
          </div>
        )}
      </div>

      <div className="pm-card">
        <div className="pm-card-title">Registro de Actividad ({logs.length})</div>
        <div className="pm-table-wrap" style={{ maxHeight: 220, overflowY: 'auto' }}>
          <table className="pm-table">
            <thead>
              <tr>
                <th>Hora</th>
                <th>Origen</th>
                <th>Evento</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="pm-mono" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>{new Date(l.ts).toLocaleTimeString()}</td>
                  <td><span className="pm-badge teal">{l.source}</span></td>
                  <td>{l.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
