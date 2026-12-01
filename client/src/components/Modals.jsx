import React, { useEffect, useState } from 'react';
import {
  X,
  Copy,
  RefreshCw,
  Terminal,
  Send,
  FolderArchive,
  Upload,
  Shuffle,
  Trash2,
  Plus,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useI18n } from '../i18n/index.jsx';
import PhoneCard from './PhoneCard.jsx';

export function CreatePhoneModal({ groups, presets, onClose, onCreated, notify }) {
  const { t } = useI18n();
  const [form, setForm] = useState({
    name: '',
    groupId: 'ungrouped',
    presetId: presets.devices[0]?.id || 'samsung-s23-ultra',
    carrierId: presets.carriers[0]?.id || 'movistar-ar',
    gpsPresetId: presets.gps[0]?.id || 'bsas',
    memoryMb: 2048,
    cpus: 2,
    width: 720,
    height: 1280,
    dpi: 320,
    image: 'redroid/redroid:13.0.0_64only-latest',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const gpsObj = presets.gps.find((g) => g.id === form.gpsPresetId) || presets.gps[0];
      const res = await api.createPhone({
        ...form,
        gps: {
          presetId: gpsObj.id,
          locationName: gpsObj.name,
          lat: gpsObj.lat,
          lng: gpsObj.lng,
          altitude: gpsObj.altitude,
          accuracy: gpsObj.accuracy,
        },
      });
      notify(`CloudPhone "${res.phone.name}" creado con IMEI ${res.phone.identity.imei}.`);
      onCreated(res.phone);
      onClose();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pm-modal-backdrop" onClick={onClose}>
      <div className="pm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pm-modal-header">
          <span>{t('createModalTitle')}</span>
          <button type="button" className="pm-act-btn" onClick={onClose}><X size={16} /></button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="pm-modal-body">
            <div className="pm-grid-2">
              <div className="pm-field">
                <label className="pm-label">Nombre (vacío = automático phone-XX)</label>
                <input
                  className="pm-input pm-mono"
                  placeholder="phone-88"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="pm-field">
                <label className="pm-label">Grupo</label>
                <select className="pm-select" value={form.groupId} onChange={(e) => setForm({ ...form, groupId: e.target.value })}>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pm-grid-2">
              <div className="pm-field">
                <label className="pm-label">Perfil de Dispositivo (Huella + IMEI único)</label>
                <select className="pm-select" value={form.presetId} onChange={(e) => setForm({ ...form, presetId: e.target.value })}>
                  {presets.devices.map((d) => (
                    <option key={d.id} value={d.id}>{d.label} ({d.model})</option>
                  ))}
                </select>
              </div>
              <div className="pm-field">
                <label className="pm-label">Operadora / SIM</label>
                <select className="pm-select" value={form.carrierId} onChange={(e) => setForm({ ...form, carrierId: e.target.value })}>
                  {presets.carriers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.mcc}/{c.mnc})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pm-grid-2">
              <div className="pm-field">
                <label className="pm-label">Ubicación GPS Inicial</label>
                <select className="pm-select" value={form.gpsPresetId} onChange={(e) => setForm({ ...form, gpsPresetId: e.target.value })}>
                  {presets.gps.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
              <div className="pm-field">
                <label className="pm-label">Imagen Redroid</label>
                <input className="pm-input pm-mono" value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} />
              </div>
            </div>

            <div className="pm-grid-3">
              <div className="pm-field">
                <label className="pm-label">RAM Límite (MB)</label>
                <input className="pm-input pm-mono" type="number" value={form.memoryMb} onChange={(e) => setForm({ ...form, memoryMb: Number(e.target.value) })} />
              </div>
              <div className="pm-field">
                <label className="pm-label">Resolución</label>
                <select
                  className="pm-select pm-mono"
                  value={`${form.width}x${form.height}`}
                  onChange={(e) => {
                    const [w, h] = e.target.value.split('x').map(Number);
                    setForm({ ...form, width: w, height: h });
                  }}
                >
                  <option value="720x1280">720x1280 (HD)</option>
                  <option value="1080x1920">1080x1920 (FHD)</option>
                  <option value="1080x2340">1080x2340 (Modern)</option>
                </select>
              </div>
              <div className="pm-field">
                <label className="pm-label">vCPUs</label>
                <input className="pm-input pm-mono" type="number" min="1" max="8" value={form.cpus} onChange={(e) => setForm({ ...form, cpus: Number(e.target.value) })} />
              </div>
            </div>
          </div>

          <div className="pm-modal-footer">
            <button type="button" className="pm-btn" onClick={onClose}>{t('cancel')}</button>
            <button type="submit" className="pm-btn pm-btn-primary" disabled={submitting}>
              <Plus size={13} /> {submitting ? t('creating') : t('deployCloudPhone')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function PhoneActionModal({
  modal,
  phone,
  groups,
  usbModems,
  proxies,
  apks,
  registerFrameCanvas,
  onClose,
  onRefresh,
  onPower,
  onInput,
  onScreenshot,
  onOpenScrcpy,
  onDelete,
  notify,
}) {
  const { t } = useI18n();
  const [connectInfo, setConnectInfo] = useState(null);
  const [shellInput, setShellInput] = useState('getprop');
  const [shellHistory, setShellHistory] = useState([
    { cmd: 'whoami', out: 'uid=0(root) gid=0(root) context=u:r:su:s0' },
  ]);
  const [clipText, setClipText] = useState(phone?.clipboard || '');
  const [newFileName, setNewFileName] = useState('');
  const [editForm, setEditForm] = useState(
    phone
      ? {
          name: phone.name,
          groupId: phone.groupId,
          memoryMb: phone.resources?.memoryMb || 2048,
          cpus: phone.resources?.cpus || 2,
          width: phone.display?.width || 720,
          height: phone.display?.height || 1280,
        }
      : {},
  );
  const [netForm, setNetForm] = useState(
    phone
      ? {
          mode: phone.network?.mode || 'direct',
          usbModemId: phone.network?.usbModemId || '',
          proxyUrl: phone.network?.proxyUrl || '',
        }
      : {},
  );

  useEffect(() => {
    if (modal?.type === 'connect' && phone) {
      api.getDockerCommand(phone.id).then(setConnectInfo).catch(() => {});
    }
  }, [modal?.type, phone?.id]);

  if (!modal || !phone) return null;

  const copy = (text, label) => {
    navigator.clipboard.writeText(text);
    notify(`${label} copiado al portapapeles.`);
  };

  return (
    <div className="pm-modal-backdrop" onClick={onClose}>
      <div className={`pm-modal ${modal.type === 'focus' ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="pm-modal-header">
          <span>
            {modal.type === 'connect' && `${t('modalConnect')} — ${phone.name}`}
            {modal.type === 'network' && `${t('modalNetwork')} — ${phone.name}`}
            {modal.type === 'focus' && `${t('modalFocus')} — ${phone.name}`}
            {modal.type === 'apk' && `${t('modalApk')} — ${phone.name}`}
            {modal.type === 'files' && `${t('modalFiles')} — ${phone.name}`}
            {modal.type === 'shell' && `${t('modalShell')} — ${phone.name}`}
            {modal.type === 'edit' && `${t('modalEdit')} — ${phone.name}`}
          </span>
          <button type="button" className="pm-act-btn" onClick={onClose}><X size={16} /></button>
        </div>

        {/* CONNECT MODAL */}
        {modal.type === 'connect' && (
          <div className="pm-modal-body">
            <div className="pm-field">
              <label className="pm-label">Conectar por ADB</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input className="pm-input pm-mono" readOnly value={connectInfo?.adbConnect || `adb connect 127.0.0.1:${phone.adbPort}`} />
                <button type="button" className="pm-btn" onClick={() => copy(connectInfo?.adbConnect || `adb connect 127.0.0.1:${phone.adbPort}`, 'Comando ADB')}>
                  <Copy size={13} />
                </button>
              </div>
            </div>
            <div className="pm-field">
              <label className="pm-label">Abrir con Scrcpy nativo</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input className="pm-input pm-mono" readOnly value={connectInfo?.scrcpyCmd || `scrcpy -s 127.0.0.1:${phone.adbPort}`} />
                <button type="button" className="pm-btn" onClick={() => copy(connectInfo?.scrcpyCmd || '', 'Comando Scrcpy')}>
                  <Copy size={13} />
                </button>
              </div>
            </div>
            <div className="pm-field">
              <label className="pm-label">Enlace puente ScrcpyOverWebRTC</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input className="pm-input pm-mono" readOnly value={connectInfo?.webrtcUrl || ''} />
                <button type="button" className="pm-btn" onClick={() => copy(connectInfo?.webrtcUrl || '', 'URL WebRTC')}>
                  <Copy size={13} />
                </button>
              </div>
            </div>
            <div className="pm-field">
              <label className="pm-label">Comando Docker Redroid (con huella e IMEI del dispositivo)</label>
              <pre className="pm-code">{connectInfo?.command || 'Cargando...'}</pre>
              <button
                type="button"
                className="pm-btn pm-btn-sm"
                style={{ alignSelf: 'flex-end' }}
                onClick={() => copy(connectInfo?.command || '', 'Comando Docker')}
              >
                <Copy size={12} /> Copiar docker run
              </button>
            </div>
          </div>
        )}

        {/* NETWORK / ROTATE IP MODAL */}
        {modal.type === 'network' && (
          <div className="pm-modal-body">
            <div className="pm-kv-row">
              <span className="pm-kv-k">IP Pública actual</span>
              <span className="pm-kv-v" style={{ color: '#22d3ee', fontSize: 12 }}>{phone.network?.publicIp}</span>
            </div>
            <div className="pm-field">
              <label className="pm-label">Modo de salida</label>
              <select className="pm-select" value={netForm.mode} onChange={(e) => setNetForm({ ...netForm, mode: e.target.value })}>
                <option value="direct">Red directa del host</option>
                <option value="usb-modem">Módem / Teléfono 4G por USB</option>
                <option value="proxy">Proxy SOCKS5 / HTTP</option>
              </select>
            </div>
            {netForm.mode === 'usb-modem' && (
              <div className="pm-field">
                <label className="pm-label">Seleccionar Módem USB</label>
                <select className="pm-select" value={netForm.usbModemId} onChange={(e) => setNetForm({ ...netForm, usbModemId: e.target.value })}>
                  <option value="">-- Elegir módem --</option>
                  {usbModems.map((m) => (
                    <option key={m.id} value={m.id}>{m.model} ({m.currentIp})</option>
                  ))}
                </select>
              </div>
            )}
            {netForm.mode === 'proxy' && (
              <div className="pm-field">
                <label className="pm-label">Proxy URL (socks5:// o http://)</label>
                <input
                  className="pm-input pm-mono"
                  placeholder="socks5://190.210.44.12:1080"
                  value={netForm.proxyUrl}
                  onChange={(e) => setNetForm({ ...netForm, proxyUrl: e.target.value })}
                />
                {proxies.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                    {proxies.map((px) => {
                      const url = `${px.protocol}://${px.host}:${px.port}`;
                      return (
                        <button key={px.id} type="button" className="pm-btn pm-btn-sm" onClick={() => setNetForm({ ...netForm, proxyUrl: url })}>
                          {px.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
              <button
                type="button"
                className="pm-btn"
                onClick={async () => {
                  const res = await api.rotatePhoneIp(phone.id);
                  notify(`IP rotada: ${res.previousIp} → ${res.newIp}`);
                  onRefresh();
                }}
              >
                <RefreshCw size={13} /> Rotar IP ahora
              </button>
              <button
                type="button"
                className="pm-btn pm-btn-primary"
                onClick={async () => {
                  await api.updateNetwork(phone.id, netForm);
                  notify(`Configuración de red aplicada a ${phone.name}.`);
                  onRefresh();
                  onClose();
                }}
              >
                Guardar red
              </button>
            </div>
          </div>
        )}

        {/* FOCUS / MAXIMIZED VIEW */}
        {modal.type === 'focus' && (
          <div className="pm-modal-body" style={{ flexDirection: 'row', gap: 18, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <PhoneCard
              phone={phone}
              selected
              large
              syncMode={false}
              isSynced={false}
              registerFrameCanvas={registerFrameCanvas}
              onSelect={() => {}}
              onToggleSyncSelect={() => {}}
              onPower={onPower}
              onInput={onInput}
              onOpenModal={() => {}}
              onScreenshot={onScreenshot}
              onOpenScrcpy={onOpenScrcpy}
              onDelete={onDelete}
            />
            <div style={{ flex: 1, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="pm-card">
                <div className="pm-card-title">Identidad & Telemetría</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div className="pm-kv-row"><span className="pm-kv-k">Contenedor</span><span className="pm-kv-v">{phone.containerId}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Modelo</span><span className="pm-kv-v">{phone.identity.label}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">IMEI</span><span className="pm-kv-v">{phone.identity.imei}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Operadora</span><span className="pm-kv-v">{phone.identity.carrierName}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">IP Pública</span><span className="pm-kv-v" style={{ color: '#22d3ee' }}>{phone.network.publicIp}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">GPS</span><span className="pm-kv-v">{phone.gps.locationName}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Puerto ADB</span><span className="pm-kv-v">127.0.0.1:{phone.adbPort}</span></div>
                </div>
              </div>
              <div className="pm-card">
                <div className="pm-card-title">Escritura Rápida (ADB Input Text)</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="pm-input"
                    placeholder="Escribe texto para enviar al teléfono..."
                    value={clipText}
                    onChange={(e) => setClipText(e.target.value)}
                  />
                  <button
                    type="button"
                    className="pm-btn pm-btn-primary"
                    onClick={() => {
                      if (!clipText.trim()) return;
                      onInput(phone.id, { type: 'text', text: clipText.trim() });
                      notify('Texto enviado al dispositivo.');
                    }}
                  >
                    <Send size={13} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* APK INSTALL MODAL */}
        {modal.type === 'apk' && (
          <div className="pm-modal-body">
            <label className="pm-btn pm-btn-primary" style={{ cursor: 'pointer', alignSelf: 'flex-start' }}>
              <Upload size={13} /> Subir e instalar .APK real desde tu PC
              <input
                type="file"
                accept=".apk"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    await api.uploadApk(file, [phone.id]);
                    notify(`APK "${file.name}" instalado en ${phone.name}.`);
                    onRefresh();
                    onClose();
                  } catch (err) {
                    notify(err.message, true);
                  }
                }}
              />
            </label>

            {phone.isReal && (
              <>
                <div style={{ fontSize: 12, color: '#4ade80', marginTop: 4 }}>
                  Apps reales instaladas en {phone.name} ({phone.apps?.length || 0}) — haz clic en Abrir:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 220, overflowY: 'auto' }}>
                  {(phone.apps || []).length === 0 ? (
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      No hay apps de terceros aún. Sube un .apk arriba o instálalas desde Play Store dentro de la pantalla en vivo.
                    </div>
                  ) : (
                    phone.apps.map((app) => (
                      <div key={app.id} className="pm-kv-row" style={{ alignItems: 'center', padding: '6px 10px' }}>
                        <span className="pm-mono" style={{ fontSize: 11 }}>{app.id}</span>
                        <button
                          type="button"
                          className="pm-btn pm-btn-primary pm-btn-sm"
                          onClick={() => {
                            onInput(phone.id, { type: 'launch_app', packageName: app.id });
                            notify(`Abriendo ${app.id}...`);
                            onClose();
                          }}
                        >
                          Abrir app
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}

            {!phone.isReal && (
              <>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                  O instalar desde la biblioteca local (Modo Lab):
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {apks.map((a) => (
                    <div key={a.id} className="pm-kv-row" style={{ alignItems: 'center', padding: '7px 10px' }}>
                      <div>
                        <div style={{ fontWeight: 500, color: '#e6edf3' }}>{a.appLabel}</div>
                        <div className="pm-mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{a.name}</div>
                      </div>
                      <button
                        type="button"
                        className="pm-btn pm-btn-sm"
                        onClick={async () => {
                          try {
                            await api.installApk(a.id, [phone.id]);
                            notify(`${a.appLabel} instalado en ${phone.name}.`);
                            onRefresh();
                            onClose();
                          } catch (err) {
                            notify(err.message, true);
                          }
                        }}
                      >
                        Instalar
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* FILES & QUICK BACKUP MODAL */}
        {modal.type === 'files' && (
          <div className="pm-modal-body">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Almacenamiento interno (/sdcard)</span>
              <button
                type="button"
                className="pm-btn pm-btn-primary pm-btn-sm"
                onClick={async () => {
                  await api.createBackup(phone.id, `Backup rápido desde ${phone.name}`);
                  notify(`Copia de seguridad creada para ${phone.name}.`);
                  onRefresh();
                }}
              >
                <FolderArchive size={12} /> Crear Backup rápido
              </button>
            </div>

            <form
              style={{ display: 'flex', gap: 6 }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newFileName.trim()) return;
                await api.uploadFileMeta(phone.id, { filename: newFileName.trim(), size: 15420 });
                setNewFileName('');
                notify('Archivo enviado a /sdcard/Download.');
                onRefresh();
              }}
            >
              <input
                className="pm-input pm-mono"
                placeholder="Subir archivo (ej. cookies.json o photo.jpg)"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
              />
              <button type="submit" className="pm-btn">Push ADB</button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {(phone.files || []).map((f) => (
                <div key={f.path} className="pm-kv-row" style={{ alignItems: 'center', padding: '6px 8px' }}>
                  <span className="pm-mono" style={{ fontSize: 11.5 }}>{f.path}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="pm-mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                      {f.type === 'dir' ? 'DIR' : `${Math.max(1, Math.round(f.size / 1024))} KB`}
                    </span>
                    {f.type !== 'dir' && (
                      <button
                        type="button"
                        className="pm-act-btn danger"
                        onClick={async () => {
                          await api.deleteFile(phone.id, f.path);
                          onRefresh();
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ADB SHELL & CLIPBOARD MODAL */}
        {modal.type === 'shell' && (
          <div className="pm-modal-body">
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {['getprop', 'pm list packages', 'dumpsys location', 'ip addr', 'ls /sdcard', 'free -m', 'help'].map((presetCmd) => (
                <button
                  key={presetCmd}
                  type="button"
                  className="pm-btn pm-btn-sm pm-mono"
                  onClick={async () => {
                    const res = await api.runShell(phone.id, presetCmd);
                    setShellHistory((h) => [...h, { cmd: presetCmd, out: res.output }]);
                  }}
                >
                  {presetCmd}
                </button>
              ))}
            </div>

            <div
              className="pm-code"
              style={{ height: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              {shellHistory.map((item, idx) => (
                <div key={idx}>
                  <div style={{ color: '#22d3ee' }}>root@{phone.name}:/# {item.cmd}</div>
                  <div style={{ color: '#cbd5e1', whiteSpace: 'pre-wrap' }}>{item.out}</div>
                </div>
              ))}
            </div>

            <form
              style={{ display: 'flex', gap: 6 }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (!shellInput.trim()) return;
                const cmd = shellInput.trim();
                setShellInput('');
                const res = await api.runShell(phone.id, cmd);
                setShellHistory((h) => [...h, { cmd, out: res.output }]);
              }}
            >
              <input
                className="pm-input pm-mono"
                placeholder="Comando adb shell..."
                value={shellInput}
                onChange={(e) => setShellInput(e.target.value)}
              />
              <button type="submit" className="pm-btn pm-btn-primary">
                <Terminal size={13} /> Ejecutar
              </button>
            </form>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
              <label className="pm-label">Sincronizar Portapapeles hacia {phone.name}</label>
              <div style={{ display: 'flex', gap: 6, marginTop: 5 }}>
                <input
                  className="pm-input"
                  placeholder="Pegar texto o URL..."
                  value={clipText}
                  onChange={(e) => setClipText(e.target.value)}
                />
                <button
                  type="button"
                  className="pm-btn"
                  onClick={() => {
                    onInput(phone.id, { type: 'clipboard', text: clipText });
                    notify('Portapapeles enviado al dispositivo.');
                  }}
                >
                  Enviar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* EDIT INSTANCE MODAL */}
        {modal.type === 'edit' && (
          <div className="pm-modal-body">
            <div className="pm-grid-2">
              <div className="pm-field">
                <label className="pm-label">Nombre de instancia</label>
                <input className="pm-input pm-mono" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
              </div>
              <div className="pm-field">
                <label className="pm-label">Grupo</label>
                <select className="pm-select" value={editForm.groupId} onChange={(e) => setEditForm({ ...editForm, groupId: e.target.value })}>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
              <div className="pm-field">
                <label className="pm-label">Límite RAM (MB)</label>
                <input className="pm-input pm-mono" type="number" value={editForm.memoryMb} onChange={(e) => setEditForm({ ...editForm, memoryMb: Number(e.target.value) })} />
              </div>
              <div className="pm-field">
                <label className="pm-label">vCPUs</label>
                <input className="pm-input pm-mono" type="number" value={editForm.cpus} onChange={(e) => setEditForm({ ...editForm, cpus: Number(e.target.value) })} />
              </div>
            </div>

            <div className="pm-kv-row">
              <span className="pm-kv-k">Identidad actual</span>
              <span className="pm-kv-v">{phone.identity.label} · IMEI {phone.identity.imei}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
              <button
                type="button"
                className="pm-btn"
                onClick={async () => {
                  const res = await api.randomizeIdentity(phone.id);
                  notify(`Nueva huella generada: ${res.phone.identity.label} (${res.phone.identity.imei})`);
                  onRefresh();
                }}
              >
                <Shuffle size={13} /> Regenerar IMEI / Huella
              </button>
              <button
                type="button"
                className="pm-btn pm-btn-primary"
                onClick={async () => {
                  await api.updatePhone(phone.id, {
                    name: editForm.name,
                    groupId: editForm.groupId,
                    resources: { memoryMb: editForm.memoryMb, cpus: editForm.cpus },
                  });
                  notify(`Instancia ${editForm.name} actualizada.`);
                  onRefresh();
                  onClose();
                }}
              >
                Guardar cambios
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
