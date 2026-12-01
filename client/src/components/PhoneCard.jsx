import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Power,
  RotateCw,
  Volume2,
  Volume1,
  ArrowLeft,
  Circle,
  Layers,
  Camera,
  Monitor,
  Link2,
  Network,
  Bell,
  Maximize2,
  Box,
  FolderOpen,
  Terminal,
  Pencil,
  Trash2,
  Search,
  Check,
  Wifi,
  Settings,
  Clock,
  Shield,
  Package,
  UserSquare2,
  Flame,
  Play,
  ShoppingBag,
  Cpu,
  Globe,
  MapPin,
  Smartphone,
  ExternalLink,
} from 'lucide-react';

function renderAppIcon(app) {
  switch (app.icon) {
    case 'folder':
      return (
        <div className="pm-app-icon-tile" style={{ background: 'linear-gradient(135deg,#3b82f6,#1d4ed8)', color: '#fff' }}>
          <FolderOpen size={18} />
        </div>
      );
    case 'shopping-bag':
      return (
        <div className="pm-app-icon-tile" style={{ background: 'linear-gradient(135deg,#8b5cf6,#6d28d9)', color: '#fff' }}>
          <ShoppingBag size={18} />
        </div>
      );
    case 'camera':
      return (
        <div className="pm-app-icon-tile" style={{ background: 'linear-gradient(135deg,#3b82f6,#1e40af)', color: '#fff' }}>
          <Camera size={18} />
        </div>
      );
    case 'settings':
      return (
        <div className="pm-app-icon-tile" style={{ background: 'linear-gradient(135deg,#64748b,#334155)', color: '#fff' }}>
          <Settings size={18} />
        </div>
      );
    case 'user-square':
      return (
        <div className="pm-app-icon-tile" style={{ background: 'linear-gradient(135deg,#38bdf8,#0284c7)', color: '#fff' }}>
          <UserSquare2 size={18} />
        </div>
      );
    case 'facebook':
      return (
        <div className="pm-app-icon-tile" style={{ background: '#1877f2', color: '#fff', fontSize: '20px', fontWeight: 900 }}>
          f
        </div>
      );
    case 'wifi':
      return (
        <div className="pm-app-icon-tile" style={{ background: '#f8fafc', color: '#1e293b' }}>
          <Wifi size={18} />
        </div>
      );
    case 'flame':
      return (
        <div className="pm-app-icon-tile" style={{ background: 'linear-gradient(135deg,#fb923c,#ea580c,#7c3aed)', color: '#fff' }}>
          <Flame size={18} />
        </div>
      );
    case 'android-store':
      return (
        <div className="pm-app-icon-tile" style={{ background: 'linear-gradient(135deg,#6366f1,#475569)', color: '#fff' }}>
          <Smartphone size={18} />
        </div>
      );
    case 'facebook-lite':
      return (
        <div className="pm-app-icon-tile" style={{ background: '#f8fafc', color: '#1877f2', fontSize: '20px', fontWeight: 900 }}>
          f
        </div>
      );
    case 'lsposed':
      return (
        <div className="pm-app-icon-tile" style={{ background: 'linear-gradient(135deg,#818cf8,#6366f1)', color: '#fff' }}>
          <Cpu size={18} />
        </div>
      );
    case 'magisk':
      return (
        <div className="pm-app-icon-tile" style={{ background: 'linear-gradient(135deg,#10b981,#047857)', color: '#fff' }}>
          <Shield size={18} />
        </div>
      );
    case 'play-store':
      return (
        <div className="pm-app-icon-tile" style={{ background: '#ffffff', color: '#10b981' }}>
          <Play size={18} fill="#22c55e" stroke="#0284c7" />
        </div>
      );
    case 'clock':
      return (
        <div className="pm-app-icon-tile" style={{ background: '#f8fafc', color: '#1e293b' }}>
          <Clock size={18} />
        </div>
      );
    case 'globe-android':
      return (
        <div className="pm-app-icon-tile" style={{ background: 'linear-gradient(135deg,#a3e635,#4d7c0f)', color: '#052e16' }}>
          <Globe size={18} />
        </div>
      );
    default:
      return (
        <div className="pm-app-icon-tile" style={{ background: app.color || '#0ea5e9', color: '#fff' }}>
          <Package size={17} />
        </div>
      );
  }
}

export function renderPhoneScreenshotPng(phone) {
  const canvas = document.createElement('canvas');
  const w = 360;
  const h = 760;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#c6d6f0');
  grad.addColorStop(0.28, '#3b4f70');
  grad.addColorStop(0.5, '#11151d');
  grad.addColorStop(1, '#07090d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Header
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px Inter, sans-serif';
  ctx.fillText(new Date().toTimeString().slice(0, 5), 14, 24);
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(w - 102, 10, 90, 20);
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(phone.name, w - 92, 24);

  // Info card
  ctx.fillStyle = 'rgba(15, 22, 31, 0.9)';
  ctx.fillRect(18, 66, w - 36, 360);
  ctx.strokeStyle = '#14b8a6';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(18, 66, w - 36, 360);

  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 16px Inter, sans-serif';
  ctx.fillText(`ProteoMesh — ${phone.name}`, 32, 98);

  const lines = [
    `Estado: ${phone.status.toUpperCase()}`,
    `Modelo: ${phone.identity.label} (${phone.identity.model})`,
    `Android: ${phone.identity.androidVersion} (SDK ${phone.identity.sdk})`,
    `IMEI: ${phone.identity.imei}`,
    `Operadora: ${phone.identity.carrierName} (${phone.identity.mcc}/${phone.identity.mnc})`,
    `Serial: ${phone.identity.serial}`,
    `MAC: ${phone.identity.macAddress}`,
    `IP Pública: ${phone.network.publicIp} (${phone.network.mode})`,
    `GPS: ${phone.gps.locationName}`,
    `Coords: ${phone.gps.lat.toFixed(5)}, ${phone.gps.lng.toFixed(5)}`,
    `Apps: ${phone.apps.length} instaladas`,
    `Captura: ${new Date().toLocaleString()}`,
  ];

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '12px monospace';
  lines.forEach((line, i) => {
    ctx.fillText(line, 32, 132 + i * 24);
  });

  // Nav bar
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, h - 42, w, 42);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '16px sans-serif';
  ctx.fillText('◀', 76, h - 16);
  ctx.fillText('●', w / 2 - 5, h - 16);
  ctx.fillText('■', w - 90, h - 16);

  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${phone.name}_screenshot_${Date.now()}.png`;
  a.click();
}

export default function PhoneCard({
  phone,
  selected,
  syncMode,
  isSynced,
  scale = 1,
  large = false,
  registerFrameCanvas,
  onSelect,
  onToggleSyncSelect,
  onPower,
  onInput,
  onOpenModal,
  onScreenshot,
  onOpenScrcpy,
  onDelete,
}) {
  const [drawerFilter, setDrawerFilter] = useState('');
  const [homeSearch, setHomeSearch] = useState('');
  const [hasLiveFrame, setHasLiveFrame] = useState(false);
  const canvasRef = useRef(null);
  const dragStartRef = useRef(null);

  useEffect(() => {
    if (!phone.isReal || phone.status !== 'online' || !registerFrameCanvas) {
      setHasLiveFrame(false);
      return;
    }
    return registerFrameCanvas(phone.id, (blob) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      createImageBitmap(blob)
        .then((bmp) => {
          if (canvas.width !== bmp.width || canvas.height !== bmp.height) {
            canvas.width = bmp.width;
            canvas.height = bmp.height;
          }
          const ctx = canvas.getContext('2d');
          ctx.drawImage(bmp, 0, 0);
          bmp.close();
          setHasLiveFrame(true);
        })
        .catch(() => {});
    });
  }, [phone.id, phone.isReal, phone.status, registerFrameCanvas]);

  const timeStr = useMemo(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }, []);

  const isLandscape = phone.display?.orientation === 'landscape';
  const baseW = large ? (isLandscape ? 540 : 340) : isLandscape ? 370 : 254;
  const baseH = large ? (isLandscape ? 330 : 660) : isLandscape ? 250 : 540;
  const screenW = Math.round(baseW * scale);
  const screenH = Math.round(baseH * scale);

  const activeApp = phone.apps?.find((a) => a.id === phone.display?.activeAppId);
  const filteredApps = (phone.apps || []).filter((a) =>
    a.name.toLowerCase().includes(drawerFilter.trim().toLowerCase()),
  );

  const fireInput = (payload) => {
    if (phone.status !== 'online') return;
    onInput(phone.id, payload);
  };

  const getNormalizedCanvasPos = (e) => {
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    let contentX = 0;
    let contentY = 0;
    let contentW = rect.width;
    let contentH = rect.height;

    if (canvas.width > 0 && canvas.height > 0 && rect.width > 0 && rect.height > 0) {
      const videoAspect = canvas.width / canvas.height;
      const boxAspect = rect.width / rect.height;
      if (videoAspect > boxAspect) {
        contentH = rect.width / videoAspect;
        contentY = (rect.height - contentH) / 2;
      } else {
        contentW = rect.height * videoAspect;
        contentX = (rect.width - contentW) / 2;
      }
    }

    const x = Math.max(0, Math.min(1, (e.clientX - rect.left - contentX) / contentW));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top - contentY) / contentH));
    return { x, y };
  };

  const handleCanvasPointerDown = (e) => {
    e.stopPropagation();
    onSelect(phone.id);
    const { x, y } = getNormalizedCanvasPos(e);
    dragStartRef.current = {
      x,
      y,
      px: e.clientX,
      py: e.clientY,
      t: Date.now(),
    };
  };

  const handleCanvasPointerUp = (e) => {
    e.stopPropagation();
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start) return;
    const { x: x2, y: y2 } = getNormalizedCanvasPos(e);
    const dist = Math.hypot(e.clientX - start.px, e.clientY - start.py);
    if (dist < 10) {
      fireInput({ type: 'tap', x: x2, y: y2, norm: true });
    } else {
      fireInput({
        type: 'swipe',
        x1: start.x,
        y1: start.y,
        x2,
        y2,
        norm: true,
        duration: Math.min(600, Math.max(150, Date.now() - start.t)),
      });
    }
  };

  return (
    <div
      className={`pm-phone-card ${selected ? 'selected' : ''} ${isSynced ? 'synced' : ''}`}
      onClick={() => onSelect(phone.id)}
      data-phone-id={phone.id}
    >
      {/* Interactive Android Screen */}
      <div className="pm-screen-frame" style={{ width: screenW, height: screenH }}>
        {!phone.isReal && <div className="pm-screen-wallpaper" />}

        {/* Status Bar inside screen */}
        <div className="pm-phone-statusbar">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            {phone.isReal ? (
              <span
                style={{
                  background: 'rgba(16, 185, 129, 0.92)',
                  color: '#022c22',
                  fontSize: 9,
                  fontWeight: 800,
                  padding: '1px 5px',
                  borderRadius: 3,
                  textShadow: 'none',
                }}
              >
                LIVE
              </span>
            ) : (
              timeStr
            )}
            {phone.isReal && onOpenScrcpy && (
              <button
                type="button"
                title="Abrir ventana Scrcpy nativa a 60 FPS"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenScrcpy(phone);
                }}
                style={{
                  border: '1px solid rgba(34,211,238,0.55)',
                  background: 'rgba(8,14,20,0.82)',
                  color: '#22d3ee',
                  fontSize: 9,
                  fontWeight: 700,
                  padding: '1px 5px',
                  borderRadius: 3,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                }}
              >
                <ExternalLink size={9} /> 60FPS
              </button>
            )}
          </span>
          <span className="pm-phone-name-pill">
            {phone.network?.mode === 'usb-modem' && (
              <span style={{ color: '#22d3ee' }}>USB</span>
            )}
            {phone.name}
          </span>
        </div>

        {/* LIVE REAL ANDROID SCREEN CANVAS (top: 24px below header, bottom: 0 so real Android navbar is the only navbar) */}
        {phone.isReal && phone.status === 'online' && (
          <div
            style={{
              position: 'absolute',
              top: 24,
              left: 0,
              right: 0,
              bottom: 0,
              background: '#05070a',
              zIndex: 5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerUp={handleCanvasPointerUp}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                display: hasLiveFrame ? 'block' : 'none',
                cursor: 'pointer',
                touchAction: 'none',
              }}
            />
            {!hasLiveFrame && (
              <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: 11.5, padding: 14 }}>
                <div style={{ color: '#22d3ee', fontWeight: 600, marginBottom: 4 }}>Conectando video ADB...</div>
                <div className="pm-mono" style={{ fontSize: 10 }}>{phone.adbSerial}</div>
              </div>
            )}
          </div>
        )}

        {/* Sync Mode Checkbox Badge */}
        {syncMode && (
          <button
            type="button"
            className={`pm-sync-check-badge ${isSynced ? 'checked' : ''}`}
            title={isSynced ? 'Quitar de sincronización' : 'Agregar a sincronización'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSyncSelect(phone.id);
            }}
          >
            {isSynced && <Check size={13} strokeWidth={3} />}
          </button>
        )}

        {/* Offline overlay */}
        {phone.status !== 'online' && (
          <div className="pm-offline-screen">
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                background: 'rgba(148,163,184,0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#64748b',
              }}
            >
              <Power size={22} />
            </div>
            <div style={{ fontWeight: 600, color: '#cbd5e1', fontSize: 13 }}>{phone.name}</div>
            <div style={{ fontSize: 11, color: '#64748b', fontFamily: 'var(--font-mono)' }}>
              {phone.containerId} · Offline
            </div>
            <button
              type="button"
              className="pm-btn pm-btn-primary pm-btn-sm"
              onClick={(e) => {
                e.stopPropagation();
                onPower(phone.id, 'start');
              }}
            >
              <Power size={12} /> Encender
            </button>
          </div>
        )}

        {/* HOME VIEW (Lab only) */}
        {!phone.isReal && phone.status === 'online' && phone.display?.activeView === 'home' && (
          <div className="pm-screen-body">
            <form
              className="pm-home-search"
              onSubmit={(e) => {
                e.preventDefault();
                if (homeSearch.trim()) {
                  fireInput({ type: 'text', text: homeSearch.trim() });
                }
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <input
                value={homeSearch}
                onChange={(e) => setHomeSearch(e.target.value)}
                placeholder="Buscar"
              />
            </form>

            <div className="pm-home-spacer">
              <button
                type="button"
                className="pm-drawer-hint"
                onClick={(e) => {
                  e.stopPropagation();
                  fireInput({ type: 'open_drawer' });
                }}
              >
                ▲ Abrir apps ({phone.apps?.length || 0})
              </button>
            </div>

            <div className="pm-home-dock">
              {[
                phone.apps?.find((a) => a.id === 'com.android.contacts'),
                phone.apps?.find((a) => a.id === 'org.chromium.webview_shell'),
                phone.apps?.find((a) => a.id === 'com.android.camera2'),
              ]
                .filter(Boolean)
                .map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    className="pm-app-item"
                    title={app.name}
                    onClick={(e) => {
                      e.stopPropagation();
                      fireInput({ type: 'open_app', appId: app.id });
                    }}
                  >
                    {renderAppIcon(app)}
                  </button>
                ))}
            </div>
          </div>
        )}

        {/* APP DRAWER VIEW (Lab only) */}
        {!phone.isReal && phone.status === 'online' && phone.display?.activeView === 'drawer' && (
          <div className="pm-drawer-overlay" onClick={(e) => e.stopPropagation()}>
            <div className="pm-drawer-search">
              <Search size={12} />
              <input
                value={drawerFilter}
                onChange={(e) => setDrawerFilter(e.target.value)}
                placeholder="Buscar apps"
              />
            </div>

            <div className="pm-app-grid">
              {filteredApps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  className="pm-app-item"
                  onClick={() => fireInput({ type: 'open_app', appId: app.id })}
                  title={app.name}
                >
                  {renderAppIcon(app)}
                  <span className="pm-app-label">{app.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* OPEN APP VIEW (Lab only) */}
        {!phone.isReal && phone.status === 'online' && phone.display?.activeView === 'app' && activeApp && (
          <div className="pm-app-screen" onClick={(e) => e.stopPropagation()}>
            <div className="pm-app-screen-header">
              <span>{activeApp.name}</span>
              <span style={{ fontSize: 10, color: '#64748b', fontFamily: 'var(--font-mono)' }}>
                {phone.name}
              </span>
            </div>
            <div className="pm-app-screen-body">
              {activeApp.id === 'com.android.settings' ? (
                <>
                  <div style={{ color: '#22d3ee', fontWeight: 600, marginBottom: 2 }}>
                    Acerca del dispositivo
                  </div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Modelo</span><span className="pm-kv-v">{phone.identity.model}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Marca</span><span className="pm-kv-v">{phone.identity.brand}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Android</span><span className="pm-kv-v">{phone.identity.androidVersion} (SDK {phone.identity.sdk})</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">IMEI</span><span className="pm-kv-v">{phone.identity.imei}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Operadora</span><span className="pm-kv-v">{phone.identity.carrierName}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Serial</span><span className="pm-kv-v">{phone.identity.serial}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">MAC Wi-Fi</span><span className="pm-kv-v">{phone.identity.macAddress}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">IP Pública</span><span className="pm-kv-v">{phone.network.publicIp}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">GPS</span><span className="pm-kv-v">{phone.gps.locationName}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">RAM</span><span className="pm-kv-v">{phone.resources.memoryMb} MB</span></div>
                </>
              ) : activeApp.id === 'com.topjohnwu.magisk' ? (
                <>
                  <div style={{ color: '#34d399', fontWeight: 700, fontSize: 12 }}>Magisk v27.0</div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Estado</span><span className="pm-kv-v" style={{ color: '#4ade80' }}>{phone.identity.magiskEnabled ? 'Instalado' : 'Desactivado'}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Zygisk</span><span className="pm-kv-v">Sí</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Ramdisk</span><span className="pm-kv-v">Sí</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Integridad</span><span className="pm-kv-v">{phone.identity.playIntegrityMode?.toUpperCase()}</span></div>
                  <div style={{ marginTop: 4, color: '#94a3b8' }}>Módulos activos:</div>
                  <div className="pm-kv-row"><span className="pm-kv-k">LSPosed (Zygisk)</span><span className="pm-kv-v" style={{ color: '#4ade80' }}>ON</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">PlayIntegrityFix</span><span className="pm-kv-v" style={{ color: '#4ade80' }}>ON</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Shamiko</span><span className="pm-kv-v" style={{ color: '#4ade80' }}>ON</span></div>
                </>
              ) : activeApp.id === 'org.lsposed.manager' ? (
                <>
                  <div style={{ color: '#818cf8', fontWeight: 700, fontSize: 12 }}>LSPosed v1.9.2</div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Daemon</span><span className="pm-kv-v" style={{ color: '#4ade80' }}>{phone.identity.lsposedEnabled ? 'Activo' : 'Inactivo'}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Perfil Huella</span><span className="pm-kv-v">{phone.identity.model}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Fake Wifi Hook</span><span className="pm-kv-v">{phone.identity.fakeWifiEnabled ? 'Activo' : 'Off'}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">GPS Mock Hook</span><span className="pm-kv-v">{phone.gps.enabled ? 'Activo' : 'Off'}</span></div>
                </>
              ) : activeApp.id === 'com.fakewifi.app' ? (
                <>
                  <div style={{ color: '#38bdf8', fontWeight: 700 }}>Fake Wifi Bridge</div>
                  <div className="pm-kv-row"><span className="pm-kv-k">SSID Simulado</span><span className="pm-kv-v">{phone.identity.wifiSsid}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">MAC</span><span className="pm-kv-v">{phone.identity.macAddress}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">IP Salida</span><span className="pm-kv-v">{phone.network.publicIp}</span></div>
                  <div className="pm-kv-row"><span className="pm-kv-k">Modo</span><span className="pm-kv-v">{phone.network.mode}</span></div>
                </>
              ) : activeApp.id === 'com.android.documentsui' ? (
                <>
                  <div style={{ color: '#60a5fa', fontWeight: 600 }}>/sdcard</div>
                  {(phone.files || []).map((f) => (
                    <div key={f.path} className="pm-kv-row">
                      <span className="pm-kv-k">{f.path.replace('/sdcard/', '')}</span>
                      <span className="pm-kv-v">{f.type === 'dir' ? 'DIR' : `${Math.max(1, Math.round(f.size / 1024))} KB`}</span>
                    </div>
                  ))}
                </>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, gap: 8, textAlign: 'center', padding: 12 }}>
                  {renderAppIcon(activeApp)}
                  <div style={{ fontWeight: 600, fontSize: 12.5 }}>{activeApp.name}</div>
                  <div style={{ fontSize: 10.5, color: '#7c8b9b', fontFamily: 'var(--font-mono)' }}>{activeApp.id}</div>
                  <div style={{ fontSize: 10.5, color: '#94a3b8' }}>
                    Ejecutándose en {phone.identity.label} · {phone.network.publicIp}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* RECENTS VIEW (Lab only) */}
        {!phone.isReal && phone.status === 'online' && phone.display?.activeView === 'recents' && (
          <div className="pm-drawer-overlay" onClick={(e) => e.stopPropagation()}>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: '#94a3b8', marginBottom: 10 }}>
              Aplicaciones recientes
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {phone.apps.slice(0, 4).map((app) => (
                <button
                  key={app.id}
                  type="button"
                  className="pm-kv-row"
                  style={{ cursor: 'pointer', alignItems: 'center', padding: 8 }}
                  onClick={() => fireInput({ type: 'open_app', appId: app.id })}
                >
                  <span style={{ color: '#e2e8f0', fontWeight: 500 }}>{app.name}</span>
                  <span className="pm-kv-v">Abrir →</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* NOTIFICATIONS SHADE (Lab only) */}
        {!phone.isReal && phone.status === 'online' && phone.display?.notificationsOpen && (
          <div className="pm-notif-shade" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94a3b8' }}>
              <span>{phone.identity.carrierName} 4G</span>
              <button
                type="button"
                style={{ border: 'none', background: 'none', color: '#22d3ee', cursor: 'pointer', fontSize: 11 }}
                onClick={() => fireInput({ type: 'notifications' })}
              >
                Cerrar ✕
              </button>
            </div>
            <div className="pm-qs-grid">
              <div className="pm-qs-tile on">
                <span style={{ fontWeight: 600 }}>Wi-Fi</span>
                <span style={{ fontSize: 9.5, color: '#99f6e4' }}>{phone.identity.wifiSsid}</span>
              </div>
              <div className="pm-qs-tile on">
                <span style={{ fontWeight: 600 }}>GPS Mock</span>
                <span style={{ fontSize: 9.5, color: '#99f6e4' }}>{phone.gps.locationName}</span>
              </div>
              <div className="pm-qs-tile">
                <span style={{ fontWeight: 600 }}>Volumen</span>
                <span style={{ fontSize: 9.5, color: '#94a3b8' }}>{phone.display.volume}%</span>
              </div>
              <div className="pm-qs-tile">
                <span style={{ fontWeight: 600 }}>Red / IP</span>
                <span style={{ fontSize: 9.5, color: '#94a3b8' }}>{phone.network.publicIp}</span>
              </div>
            </div>
            <div className="pm-kv-row" style={{ marginTop: 4 }}>
              <span className="pm-kv-k">ProteoMesh Agent</span>
              <span className="pm-kv-v" style={{ color: '#4ade80' }}>ADB :{phone.adbPort}</span>
            </div>
            <div className="pm-kv-row">
              <span className="pm-kv-k">Magisk / LSPosed</span>
              <span className="pm-kv-v">Activos</span>
            </div>
          </div>
        )}

        {/* In-Phone Toast (Lab mode only so real Android screens stay 100% unobstructed) */}
        {!phone.isReal && phone.status === 'online' && phone.display?.lastToast && (
          <div className="pm-phone-toast">{phone.display.lastToast}</div>
        )}

        {/* Android Bottom Navigation Bar (Lab mode only; real Android already renders its own interactive nav bar) */}
        {(!phone.isReal || phone.status !== 'online') && (
          <div className="pm-android-navbar" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="pm-android-navbtn"
              title="Atrás"
              onClick={() => fireInput({ type: 'keyevent', keycode: 'KEYCODE_BACK' })}
            >
              <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor">
                <polygon points="9,1.5 2.5,6 9,10.5" />
              </svg>
            </button>
            <button
              type="button"
              className="pm-android-navbtn"
              title="Inicio"
              onClick={() => fireInput({ type: 'keyevent', keycode: 'KEYCODE_HOME' })}
            >
              <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor">
                <circle cx="6" cy="6" r="4.2" />
              </svg>
            </button>
            <button
              type="button"
              className="pm-android-navbtn"
              title="Recientes"
              onClick={() => fireInput({ type: 'keyevent', keycode: 'KEYCODE_APP_SWITCH' })}
            >
              <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor">
                <rect x="2" y="2" width="8" height="8" rx="1.2" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* 18-Icon Vertical Action Rail (exact match to Screenshot 2; 2-col in landscape) */}
      <div
        className={`pm-phone-actions ${screenH < 430 ? 'compact-grid' : ''}`}
        style={{ height: screenH }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className={`pm-act-btn ${phone.status === 'online' ? 'power-on' : 'power-off'}`}
          title={phone.status === 'online' ? 'Apagar contenedor' : 'Encender contenedor'}
          onClick={() => onPower(phone.id, 'toggle')}
        >
          <Power size={13} />
        </button>

        <button
          type="button"
          className="pm-act-btn"
          title="Reiniciar contenedor / Reconectar"
          onClick={() => onPower(phone.id, 'restart')}
        >
          <RotateCw size={13} />
        </button>

        <button
          type="button"
          className="pm-act-btn"
          title="Subir volumen"
          onClick={() => fireInput({ type: 'keyevent', keycode: 'KEYCODE_VOLUME_UP' })}
        >
          <Volume2 size={13} />
        </button>

        <button
          type="button"
          className="pm-act-btn"
          title="Bajar volumen"
          onClick={() => fireInput({ type: 'keyevent', keycode: 'KEYCODE_VOLUME_DOWN' })}
        >
          <Volume1 size={13} />
        </button>

        <button
          type="button"
          className="pm-act-btn"
          title="Atrás (Back)"
          onClick={() => fireInput({ type: 'keyevent', keycode: 'KEYCODE_BACK' })}
        >
          <ArrowLeft size={13} />
        </button>

        <button
          type="button"
          className="pm-act-btn"
          title="Inicio (Home)"
          onClick={() => fireInput({ type: 'keyevent', keycode: 'KEYCODE_HOME' })}
        >
          <Circle size={12} />
        </button>

        <button
          type="button"
          className="pm-act-btn"
          title="Aplicaciones recientes"
          onClick={() => fireInput({ type: 'keyevent', keycode: 'KEYCODE_APP_SWITCH' })}
        >
          <Layers size={13} />
        </button>

        <button
          type="button"
          className="pm-act-btn"
          title="Captura de pantalla (PNG)"
          onClick={() => onScreenshot(phone)}
        >
          <Camera size={13} />
        </button>

        <button
          type="button"
          className="pm-act-btn"
          title="Rotar pantalla (Vertical / Horizontal)"
          onClick={() => fireInput({ type: 'rotate' })}
        >
          <Monitor size={13} />
        </button>

        <button
          type="button"
          className="pm-act-btn"
          title="Conexión ADB / Scrcpy / WebRTC & Comando Docker"
          onClick={() => onOpenModal('connect', phone)}
        >
          <Link2 size={13} />
        </button>

        <button
          type="button"
          className={`pm-act-btn ${phone.network?.mode !== 'direct' ? 'accent' : ''}`}
          title={`Red, Proxy y Rotar IP (${phone.network?.publicIp})`}
          onClick={() => onOpenModal('network', phone)}
        >
          <Network size={13} />
        </button>

        <button
          type="button"
          className={`pm-act-btn ${phone.display?.notificationsOpen ? 'accent' : ''}`}
          title="Abrir / cerrar notificaciones"
          onClick={() => fireInput({ type: 'notifications' })}
        >
          <Bell size={13} />
        </button>

        <button
          type="button"
          className="pm-act-btn"
          title="Maximizar / Vista enfocada"
          onClick={() => onOpenModal('focus', phone)}
        >
          <Maximize2 size={13} />
        </button>

        <button
          type="button"
          className="pm-act-btn"
          title="Instalar APK"
          onClick={() => onOpenModal('apk', phone)}
        >
          <Box size={13} />
        </button>

        <button
          type="button"
          className="pm-act-btn"
          title="Archivos & Copia de seguridad rápida"
          onClick={() => onOpenModal('files', phone)}
        >
          <FolderOpen size={13} />
        </button>

        <button
          type="button"
          className="pm-act-btn"
          title="Consola ADB Shell & Portapapeles"
          onClick={() => onOpenModal('shell', phone)}
        >
          <Terminal size={13} />
        </button>

        <button
          type="button"
          className="pm-act-btn"
          title="Editar instancia, grupo y huella digital"
          onClick={() => onOpenModal('edit', phone)}
        >
          <Pencil size={13} />
        </button>

        <button
          type="button"
          className="pm-act-btn danger"
          title="Eliminar CloudPhone"
          onClick={() => onDelete(phone)}
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}
