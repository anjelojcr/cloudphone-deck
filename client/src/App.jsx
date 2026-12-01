import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Smartphone,
  Plug,
  MapPin,
  FolderArchive,
  ShieldCheck,
  Terminal,
  Settings,
  Search,
  CheckSquare,
  Layers,
  ChevronDown,
  Power,
  RotateCw,
  RefreshCw,
  Trash2,
  X,
  Zap,
  Play,
  Globe,
} from 'lucide-react';
import { api, createWsClient } from './api/client.js';
import { LANGUAGES, useI18n } from './i18n/index.jsx';
import PhoneCard, { renderPhoneScreenshotPng } from './components/PhoneCard.jsx';
import { UsbNetworkView, GpsView, BackupsView, IdentityView, SettingsView } from './components/Views.jsx';
import { CreatePhoneModal, PhoneActionModal } from './components/Modals.jsx';
import DockerStatsDrawer from './components/DockerStatsDrawer.jsx';

export default function App() {
  const { lang, setLang, t } = useI18n();
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [navTab, setNavTab] = useState('phones'); // 'phones' | 'usb' | 'gps' | 'backups' | 'identity' | 'settings'
  const [capabilities, setCapabilities] = useState({});
  const [phones, setPhones] = useState([]);
  const [groups, setGroups] = useState([]);
  const [usbModems, setUsbModems] = useState([]);
  const [proxies, setProxies] = useState([]);
  const [backups, setBackups] = useState([]);
  const [apks, setApks] = useState([]);
  const [settings, setSettings] = useState({});
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState([]);
  const [presets, setPresets] = useState({ devices: [], carriers: [], gps: [] });

  // Matrix UI controls
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'online' | 'offline'
  const [activeGroupId, setActiveGroupId] = useState('ungrouped'); // 'all' | 'ungrouped' | group.id
  const [groupMenuOpen, setGroupMenuOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [selectedPhoneId, setSelectedPhoneId] = useState('phone-82');
  const [syncMode, setSyncMode] = useState(false);
  const [syncedIds, setSyncedIds] = useState([]);
  const [scale, setScale] = useState(1.0);
  const [showStatsDrawer, setShowStatsDrawer] = useState(false);

  // Modals & Toasts
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [actionModal, setActionModal] = useState(null); // { type, phoneId }
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [adbAddressInput, setAdbAddressInput] = useState('127.0.0.1:5555');
  const [toasts, setToasts] = useState([]);

  const wsRef = useRef(null);
  const frameListenersRef = useRef(new Map()); // phoneId -> Set<(blob)=>void>

  const registerFrameCanvas = useCallback((phoneId, listener) => {
    const map = frameListenersRef.current;
    if (!map.has(phoneId)) map.set(phoneId, new Set());
    map.get(phoneId).add(listener);
    wsRef.current?.send({ type: 'stream:subscribe', phoneId });

    return () => {
      const set = map.get(phoneId);
      if (set) {
        set.delete(listener);
        if (set.size === 0) {
          map.delete(phoneId);
          wsRef.current?.send({ type: 'stream:unsubscribe', phoneId });
        }
      }
    };
  }, []);

  const notify = useCallback((message, isError = false) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, isError }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const data = await api.bootstrap();
      setCapabilities(data.capabilities || {});
      setPhones(data.phones || []);
      setGroups(data.groups || []);
      setUsbModems(data.usbModems || []);
      setProxies(data.proxies || []);
      setBackups(data.backups || []);
      setApks(data.apks || []);
      setSettings(data.settings || {});
      setLogs(data.logs || []);
      setStats(data.stats || []);
      setPresets(data.presets || { devices: [], carriers: [], gps: [] });
    } catch (err) {
      notify(`No se pudo conectar al servidor: ${err.message}`, true);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    refreshAll();
    const client = createWsClient(
      (msg) => {
        if (msg.type === '__ws_open__') {
          for (const phoneId of frameListenersRef.current.keys()) {
            wsRef.current?.send({ type: 'stream:subscribe', phoneId });
          }
        } else if (msg.type === 'docker:stats') {
          setStats(msg.payload || []);
        } else if (msg.type === 'phones:updated') {
          setPhones(msg.payload || []);
        } else if (msg.type === 'phone:updated' && msg.payload) {
          setPhones((prev) => prev.map((p) => (p.id === msg.payload.id ? msg.payload : p)));
        } else if (msg.type === 'capabilities:updated' && msg.payload) {
          setCapabilities(msg.payload);
        } else if (msg.type === 'groups:updated') {
          setGroups(msg.payload || []);
        } else if (msg.type === 'usb:updated') {
          setUsbModems(msg.payload || []);
        } else if (msg.type === 'proxies:updated') {
          setProxies(msg.payload || []);
        } else if (msg.type === 'backups:updated') {
          setBackups(msg.payload || []);
        } else if (msg.type === 'apks:updated') {
          setApks(msg.payload || []);
        } else if (msg.type === 'settings:updated') {
          setSettings(msg.payload?.settings || {});
          if (msg.payload?.capabilities) setCapabilities(msg.payload.capabilities);
        }
      },
      (phoneId, pngBlob) => {
        const set = frameListenersRef.current.get(phoneId);
        if (!set) return;
        for (const fn of set) fn(pngBlob);
      },
    );
    wsRef.current = client;
    return () => client.close();
  }, [refreshAll]);

  // Derived metrics
  const onlineUsbCount = usbModems.filter((m) => m.status === 'online').length;
  const totalUsbCount = usbModems.length;

  const groupFilteredPhones = useMemo(() => {
    if (activeGroupId === 'all') return phones;
    return phones.filter((p) => (p.groupId || 'ungrouped') === activeGroupId);
  }, [phones, activeGroupId]);

  const activeGroupLabel = useMemo(() => {
    if (activeGroupId === 'all') return t('allGroups');
    if (activeGroupId === 'ungrouped') return t('ungrouped');
    return groups.find((g) => g.id === activeGroupId)?.name || t('ungrouped');
  }, [groups, activeGroupId, t]);

  const activeGroupOnline = groupFilteredPhones.filter((p) => p.status === 'online').length;

  const visiblePhones = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groupFilteredPhones.filter((p) => {
      if (statusFilter === 'online' && p.status !== 'online') return false;
      if (statusFilter === 'offline' && p.status === 'online') return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.identity?.model?.toLowerCase().includes(q) ||
        p.identity?.imei?.includes(q) ||
        p.network?.publicIp?.includes(q)
      );
    });
  }, [groupFilteredPhones, statusFilter, searchQuery]);

  // Handlers
  const handlePower = async (phoneId, action) => {
    try {
      const res = await api.powerPhone(phoneId, action);
      setPhones((prev) => prev.map((p) => (p.id === phoneId ? res.phone : p)));
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleInput = async (phoneId, input) => {
    try {
      if (syncMode && syncedIds.length > 0 && syncedIds.includes(phoneId)) {
        wsRef.current?.send({ type: 'sync:input', phoneIds: syncedIds, input });
        await Promise.all(
          syncedIds.map((id) => api.sendInput(id, input).catch(() => null)),
        );
      } else {
        const res = await api.sendInput(phoneId, input);
        setPhones((prev) => prev.map((p) => (p.id === phoneId ? res.phone : p)));
      }
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleScreenshot = async (phone) => {
    try {
      const res = await fetch(`/api/phones/${encodeURIComponent(phone.id)}/screenshot`);
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('image/png')) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${phone.name}_screenshot.png`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        renderPhoneScreenshotPng(phone);
      }
      notify(`Captura PNG guardada para ${phone.name}.`);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleDeletePhone = async (phone) => {
    if (!window.confirm(t('confirmDelete', { name: phone.name }))) return;
    try {
      await api.deletePhone(phone.id);
      setPhones((prev) => prev.filter((p) => p.id !== phone.id));
      setSyncedIds((prev) => prev.filter((id) => id !== phone.id));
      if (actionModal?.phoneId === phone.id) setActionModal(null);
      notify(`CloudPhone "${phone.name}" eliminado.`);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const toggleSyncMode = () => {
    setSyncMode((prev) => {
      const next = !prev;
      if (next && syncedIds.length === 0) {
        setSyncedIds(visiblePhones.filter((p) => p.status === 'online').map((p) => p.id));
      }
      return next;
    });
  };

  const toggleSyncSelect = (id) => {
    setSyncedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const runBatch = async (action, label, payload = {}) => {
    if (syncedIds.length === 0) return notify('Selecciona al menos un CloudPhone en modo sincronización.', true);
    try {
      await api.batchAction(syncedIds, action, payload);
      notify(`${label} aplicado a ${syncedIds.length} teléfono(s).`);
      refreshAll();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    try {
      const res = await api.createGroup({ name: newGroupName.trim() });
      setGroups(res.groups);
      setActiveGroupId(res.group.id);
      setNewGroupName('');
      notify(`Grupo "${res.group.name}" creado.`);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleOpenScrcpy = async (phone) => {
    try {
      await api.openScrcpy(phone.id);
      notify(`Scrcpy 60 FPS abierto para ${phone.name}.`);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleLaunchEngine = async (engine, name) => {
    setEngineMenuOpen(false);
    try {
      const res = await api.launchEngine({ engine, name, headless: true });
      notify(res.message || `Iniciando ${name}...`);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleDiscoverAdb = async () => {
    setEngineMenuOpen(false);
    try {
      const res = await api.discoverAdb();
      if (res.phones) setPhones(res.phones);
      if (res.capabilities) setCapabilities(res.capabilities);
      notify(`Escaneo ADB: ${res.count || 0} Android real(es) conectado(s).`);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const modalPhone = actionModal ? phones.find((p) => p.id === actionModal.phoneId) : null;

  return (
    <div
      className="pm-shell"
      onClick={() => {
        if (groupMenuOpen) setGroupMenuOpen(false);
        if (engineMenuOpen) setEngineMenuOpen(false);
        if (langMenuOpen) setLangMenuOpen(false);
      }}
    >
      {/* Window Titlebar */}
      <header className="pm-titlebar">
        <div className="pm-titlebar-left">
          <div className="pm-logo-mark" title="CloudPhone Deck">C</div>
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
            v1.1
          </span>
        </div>

        <div className="pm-titlebar-center">{t('appTitle')}</div>

        <div className="pm-titlebar-right">
          {/* Global Live Language Switcher */}
          <div className="pm-group-wrap" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="pm-runtime-pill"
              title="Cambiar idioma / Switch language"
              onClick={() => setLangMenuOpen((o) => !o)}
              data-testid="lang-switcher"
            >
              <Globe size={11} color="#22d3ee" />
              <span className="pm-mono" style={{ fontWeight: 600 }}>
                {LANGUAGES.find((l) => l.code === lang)?.short || 'ES'}
              </span>
              <ChevronDown size={11} />
            </button>

            {langMenuOpen && (
              <div className="pm-dropdown-menu" style={{ width: 160, top: 28 }}>
                {LANGUAGES.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    className={`pm-dropdown-item ${lang === item.code ? 'active' : ''}`}
                    onClick={() => {
                      setLang(item.code);
                      setLangMenuOpen(false);
                    }}
                  >
                    <span>{item.label}</span>
                    <span className="pm-mono" style={{ fontSize: 10.5, opacity: 0.75 }}>{item.short}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className="pm-runtime-pill"
            title={t('railSettings')}
            onClick={() => setNavTab('settings')}
          >
            <span className={`pm-runtime-dot ${capabilities.activeMode === 'lab' ? 'lab' : ''}`} />
            {capabilities.activeMode === 'docker'
              ? t('runtimeDocker')
              : capabilities.realDeviceCount > 0
                ? t('runtimeReal', { count: capabilities.realDeviceCount })
                : t('runtimeLab')}
          </button>
          <div className="pm-win-controls" aria-hidden="true">
            <span>─</span>
            <span>□</span>
            <span>✕</span>
          </div>
        </div>
      </header>

      <div className="pm-body">
        {/* Left Navigation Icon Rail */}
        <aside className="pm-rail">
          <button
            type="button"
            className="pm-rail-btn create"
            title={t('railCreate')}
            onClick={() => setShowCreateModal(true)}
          >
            <Plus size={18} />
          </button>

          <button
            type="button"
            className={`pm-rail-btn ${navTab === 'phones' ? 'active' : ''}`}
            title={t('railPhones')}
            onClick={() => setNavTab('phones')}
          >
            <Smartphone size={17} />
          </button>

          <button
            type="button"
            className={`pm-rail-btn ${navTab === 'usb' ? 'active' : ''}`}
            title={t('railUsb')}
            onClick={() => setNavTab('usb')}
          >
            <Plug size={17} />
            {onlineUsbCount > 0 && <span className="pm-rail-badge">{onlineUsbCount}</span>}
          </button>

          <button
            type="button"
            className={`pm-rail-btn ${navTab === 'gps' ? 'active' : ''}`}
            title={t('railGps')}
            onClick={() => setNavTab('gps')}
          >
            <MapPin size={17} />
          </button>

          <button
            type="button"
            className={`pm-rail-btn ${navTab === 'backups' ? 'active' : ''}`}
            title={t('railBackups')}
            onClick={() => setNavTab('backups')}
          >
            <FolderArchive size={17} />
            {backups.length > 0 && <span className="pm-rail-badge">{backups.length}</span>}
          </button>

          <button
            type="button"
            className={`pm-rail-btn ${navTab === 'identity' ? 'active' : ''}`}
            title={t('railIdentity')}
            onClick={() => setNavTab('identity')}
          >
            <ShieldCheck size={17} />
          </button>

          <div className="pm-rail-spacer" />

          <button
            type="button"
            className={`pm-rail-btn ${showStatsDrawer ? 'active' : ''}`}
            title={t('railStats')}
            onClick={() => setShowStatsDrawer((v) => !v)}
          >
            <Terminal size={16} />
          </button>

          <button
            type="button"
            className={`pm-rail-btn ${navTab === 'settings' ? 'active' : ''}`}
            title={t('railSettings')}
            onClick={() => setNavTab('settings')}
          >
            <Settings size={16} />
          </button>
        </aside>

        {/* Main Content Column */}
        <main className="pm-content">
          {navTab === 'phones' && (
            <>
              {/* Top Toolbar */}
              <div className="pm-toolbar">
                <div className="pm-toolbar-left">
                  <div className="pm-search-box">
                    <Search size={13} />
                    <input
                      className="pm-search-input"
                      placeholder={t('searchPlaceholder')}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>

                  <div className="pm-filter-tabs">
                    {[
                      { id: 'all', label: t('filterAll') },
                      { id: 'online', label: t('filterOnline') },
                      { id: 'offline', label: t('filterOffline') },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        className={`pm-filter-tab ${statusFilter === tab.id ? 'active' : ''}`}
                        onClick={() => setStatusFilter(tab.id)}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    className={`pm-usb-pill ${onlineUsbCount > 0 ? 'has-usb' : ''}`}
                    title={t('railUsb')}
                    onClick={() => setNavTab('usb')}
                  >
                    <Plug size={12} />
                    <span>USB: {onlineUsbCount}/{totalUsbCount}</span>
                  </button>

                  <button
                    type="button"
                    className={`pm-icon-toggle ${syncMode ? 'active' : ''}`}
                    title={t('syncBanner', { count: syncedIds.length })}
                    onClick={toggleSyncMode}
                  >
                    <CheckSquare size={14} />
                  </button>

                  {/* Launch / Connect Real Android Dropdown */}
                  <div className="pm-group-wrap" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className={`pm-usb-pill ${capabilities.realDeviceCount > 0 ? 'has-usb' : ''}`}
                      onClick={() => setEngineMenuOpen((o) => !o)}
                    >
                      <Zap size={12} color={capabilities.realDeviceCount > 0 ? '#4ade80' : '#22d3ee'} />
                      <span>{t('realAndroid')}{capabilities.realDeviceCount > 0 ? `: ${capabilities.realDeviceCount}` : ''}</span>
                      <ChevronDown size={12} />
                    </button>

                    {engineMenuOpen && (
                      <div className="pm-dropdown-menu" style={{ left: 0, right: 'auto', width: 280 }}>
                        <div style={{ padding: '4px 8px', fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                          {t('detectedEnginesTitle')}
                        </div>

                        {(capabilities.avds || []).map((avd) => (
                          <button
                            key={avd}
                            type="button"
                            className="pm-dropdown-item"
                            onClick={() => handleLaunchEngine('avd', avd)}
                          >
                            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <Play size={12} color="#4ade80" /> Emulator: {avd}
                            </span>
                            <span className="pm-badge green" style={{ fontSize: 9.5 }}>Play Store</span>
                          </button>
                        ))}

                        {(capabilities.bluestacksInstances || []).map((bs) => (
                          <button
                            key={bs.name}
                            type="button"
                            className="pm-dropdown-item"
                            onClick={() => handleLaunchEngine('bluestacks', bs.name)}
                          >
                            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <Play size={12} color="#38bdf8" /> BlueStacks: {bs.name}
                            </span>
                            <span className="pm-mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>:{bs.adbPort}</span>
                          </button>
                        ))}

                        <button
                          type="button"
                          className="pm-dropdown-item"
                          onClick={handleDiscoverAdb}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#22d3ee' }}>
                            <RefreshCw size={12} /> {t('scanAdbNow')}
                          </span>
                        </button>

                        <form
                          style={{ borderTop: '1px solid var(--border)', marginTop: 6, paddingTop: 6, display: 'flex', gap: 5 }}
                          onSubmit={async (e) => {
                            e.preventDefault();
                            try {
                              const res = await api.connectAdb(adbAddressInput);
                              if (res.phones) setPhones(res.phones);
                              notify(`ADB: ${res.output || 'OK'}`);
                              setEngineMenuOpen(false);
                            } catch (err) {
                              notify(err.message, true);
                            }
                          }}
                        >
                          <input
                            className="pm-input pm-mono"
                            style={{ height: 26, fontSize: 11 }}
                            placeholder="127.0.0.1:5555"
                            value={adbAddressInput}
                            onChange={(e) => setAdbAddressInput(e.target.value)}
                          />
                          <button type="submit" className="pm-btn pm-btn-primary pm-btn-sm">
                            ADB
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pm-toolbar-right">
                  <div className="pm-zoom-pill">
                    <button type="button" onClick={() => setScale((s) => Math.max(0.75, Number((s - 0.05).toFixed(2))))}>−</button>
                    <span>{scale.toFixed(2)}</span>
                    <button type="button" onClick={() => setScale((s) => Math.min(1.25, Number((s + 0.05).toFixed(2))))}>+</button>
                  </div>

                  {/* Group Selector Dropdown */}
                  <div className="pm-group-wrap" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="pm-group-trigger"
                      onClick={() => setGroupMenuOpen((o) => !o)}
                    >
                      <Layers size={13} color="#22d3ee" />
                      <span>{activeGroupLabel}</span>
                      <span className="pm-group-count">
                        {activeGroupOnline}/{groupFilteredPhones.length}
                      </span>
                      <ChevronDown size={13} color="#8b98a5" />
                    </button>

                    {groupMenuOpen && (
                      <div className="pm-dropdown-menu">
                        <button
                          type="button"
                          className={`pm-dropdown-item ${activeGroupId === 'all' ? 'active' : ''}`}
                          onClick={() => {
                            setActiveGroupId('all');
                            setGroupMenuOpen(false);
                          }}
                        >
                          <span>{t('allGroups')}</span>
                          <span className="pm-mono" style={{ fontSize: 11 }}>{phones.length}</span>
                        </button>

                        {groups.map((g) => {
                          const count = phones.filter((p) => (p.groupId || 'ungrouped') === g.id).length;
                          return (
                            <div key={g.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <button
                                type="button"
                                className={`pm-dropdown-item ${activeGroupId === g.id ? 'active' : ''}`}
                                onClick={() => {
                                  setActiveGroupId(g.id);
                                  setGroupMenuOpen(false);
                                }}
                              >
                                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: g.color }} />
                                  {g.id === 'ungrouped' ? t('ungrouped') : g.name}
                                </span>
                                <span className="pm-mono" style={{ fontSize: 11 }}>{count}</span>
                              </button>
                              {!g.system && (
                                <button
                                  type="button"
                                  className="pm-act-btn danger"
                                  title={t('deleteGroup')}
                                  onClick={async () => {
                                    await api.deleteGroup(g.id);
                                    if (activeGroupId === g.id) setActiveGroupId('ungrouped');
                                    refreshAll();
                                  }}
                                >
                                  <Trash2 size={11} />
                                </button>
                              )}
                            </div>
                          );
                        })}

                        <form
                          onSubmit={handleCreateGroup}
                          style={{ borderTop: '1px solid var(--border)', marginTop: 6, paddingTop: 6, display: 'flex', gap: 5 }}
                        >
                          <input
                            className="pm-input"
                            style={{ height: 26, fontSize: 11.5 }}
                            placeholder={t('newGroupPlaceholder')}
                            value={newGroupName}
                            onChange={(e) => setNewGroupName(e.target.value)}
                          />
                          <button type="submit" className="pm-btn pm-btn-primary pm-btn-sm">
                            <Plus size={12} />
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Multi-Control / Sync Action Strip */}
              {syncMode && (
                <div className="pm-sync-bar">
                  <div className="pm-sync-bar-left">
                    <CheckSquare size={14} />
                    <span>{t('syncBanner', { count: syncedIds.length })}</span>
                  </div>
                  <div className="pm-sync-bar-actions">
                    <button
                      type="button"
                      className="pm-btn pm-btn-sm"
                      onClick={() => setSyncedIds(visiblePhones.map((p) => p.id))}
                    >
                      {t('selectAll')}
                    </button>
                    <button type="button" className="pm-btn pm-btn-sm" onClick={() => runBatch('start', t('powerOn'))}>
                      <Power size={11} /> {t('powerOn')}
                    </button>
                    <button type="button" className="pm-btn pm-btn-sm" onClick={() => runBatch('restart', t('restart'))}>
                      <RotateCw size={11} /> {t('restart')}
                    </button>
                    <button type="button" className="pm-btn pm-btn-sm" onClick={() => runBatch('rotate_ip', t('rotateIp'))}>
                      <RefreshCw size={11} /> {t('rotateIp')}
                    </button>
                    <button type="button" className="pm-btn pm-btn-sm" onClick={() => runBatch('backup', t('backup'))}>
                      <FolderArchive size={11} /> {t('backup')}
                    </button>
                    <button type="button" className="pm-btn pm-btn-sm" onClick={() => setSyncMode(false)}>
                      <X size={11} /> {t('close')}
                    </button>
                  </div>
                </div>
              )}

              {/* CloudPhones Matrix */}
              <div className="pm-grid-scroll">
                {loading ? (
                  <div style={{ margin: 'auto', color: 'var(--text-secondary)' }}>
                    {t('loadingPhones')}
                  </div>
                ) : visiblePhones.length === 0 ? (
                  <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
                    <div>{t('noMatchingPhones')}</div>
                    <button type="button" className="pm-btn pm-btn-primary" onClick={() => setShowCreateModal(true)}>
                      <Plus size={14} /> {t('createCloudPhone')}
                    </button>
                  </div>
                ) : (
                  visiblePhones.map((phone) => (
                    <PhoneCard
                      key={phone.id}
                      phone={phone}
                      scale={scale}
                      selected={selectedPhoneId === phone.id}
                      syncMode={syncMode}
                      isSynced={syncedIds.includes(phone.id)}
                      registerFrameCanvas={registerFrameCanvas}
                      onSelect={setSelectedPhoneId}
                      onToggleSyncSelect={toggleSyncSelect}
                      onPower={handlePower}
                      onInput={handleInput}
                      onOpenModal={(type, targetPhone) => setActionModal({ type, phoneId: targetPhone.id })}
                      onScreenshot={handleScreenshot}
                      onOpenScrcpy={handleOpenScrcpy}
                      onDelete={handleDeletePhone}
                    />
                  ))
                )}
              </div>
            </>
          )}

          {navTab === 'usb' && (
            <UsbNetworkView
              phones={phones}
              usbModems={usbModems}
              proxies={proxies}
              onRefresh={refreshAll}
              notify={notify}
            />
          )}

          {navTab === 'gps' && (
            <GpsView phones={phones} presets={presets} onRefresh={refreshAll} notify={notify} />
          )}

          {navTab === 'backups' && (
            <BackupsView
              phones={phones}
              backups={backups}
              apks={apks}
              onRefresh={refreshAll}
              notify={notify}
            />
          )}

          {navTab === 'identity' && (
            <IdentityView phones={phones} presets={presets} onRefresh={refreshAll} notify={notify} />
          )}

          {navTab === 'settings' && (
            <SettingsView
              settings={settings}
              capabilities={capabilities}
              logs={logs}
              onRefresh={refreshAll}
              notify={notify}
            />
          )}

          {/* Live Docker Stats Bottom Terminal (Screenshot 3) */}
          {showStatsDrawer && (
            <DockerStatsDrawer
              stats={stats}
              capabilities={capabilities}
              onRefresh={async () => {
                const res = await api.getDockerStats();
                setStats(res.stats || []);
              }}
              onClose={() => setShowStatsDrawer(false)}
            />
          )}
        </main>
      </div>

      {/* Create CloudPhone Modal */}
      {showCreateModal && (
        <CreatePhoneModal
          groups={groups}
          presets={presets}
          onClose={() => setShowCreateModal(false)}
          onCreated={(created) => {
            setPhones((prev) => [...prev, created]);
            setSelectedPhoneId(created.id);
            setActiveGroupId(created.groupId || 'ungrouped');
            setNavTab('phones');
          }}
          notify={notify}
        />
      )}

      {/* Per-Phone Action Modals */}
      {actionModal && modalPhone && (
        <PhoneActionModal
          modal={actionModal}
          phone={modalPhone}
          groups={groups}
          usbModems={usbModems}
          proxies={proxies}
          apks={apks}
          registerFrameCanvas={registerFrameCanvas}
          onClose={() => setActionModal(null)}
          onRefresh={refreshAll}
          onPower={handlePower}
          onInput={handleInput}
          onScreenshot={handleScreenshot}
          onOpenScrcpy={handleOpenScrcpy}
          onDelete={handleDeletePhone}
          notify={notify}
        />
      )}

      {/* Global Notifications */}
      <div className="pm-toast-stack">
        {toasts.map((t) => (
          <div key={t.id} className={`pm-toast ${t.isError ? 'error' : ''}`}>
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
