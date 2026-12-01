import React from 'react';
import { Terminal, X, RefreshCw } from 'lucide-react';
import { useI18n } from '../i18n/index.jsx';

export default function DockerStatsDrawer({ stats, capabilities, onRefresh, onClose }) {
  const { t } = useI18n();
  const pad = (val, len) => String(val ?? '').padEnd(len, ' ');

  return (
    <div className="pm-stats-drawer">
      <div className="pm-stats-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Terminal size={13} color="#22d3ee" />
          <span style={{ color: '#22d3ee' }}>~/cloudphone-deck</span>
          <span>git:(main)</span>
          <span style={{ color: '#64748b' }}>|</span>
          <span style={{ color: '#e2e8f0' }}>docker stats</span>
          <span className="pm-badge teal" style={{ fontSize: 10 }}>
            {capabilities?.activeMode === 'docker' ? 'DOCKER LIVE' : 'REDROID TELEMETRY'}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button type="button" className="pm-act-btn" title={t('refreshStats')} onClick={onRefresh}>
            <RefreshCw size={12} />
          </button>
          <button type="button" className="pm-act-btn" title={t('closeMonitor')} onClick={onClose}>
            <X size={13} />
          </button>
        </div>
      </div>

      <div className="pm-stats-terminal">
        <div style={{ color: '#22d3ee', marginBottom: 4 }}>$ docker stats</div>
        <div style={{ color: '#94a3b8', fontWeight: 600, whiteSpace: 'pre' }}>
          {`${pad('CONTAINER ID', 15)}${pad('NAME', 13)}${pad('CPU %', 9)}${pad('MEM USAGE / LIMIT', 22)}${pad('MEM %', 10)}${pad('NET I/O', 19)}${pad('BLOCK I/O', 19)}PIDS`}
        </div>
        {stats.map((row) => (
          <div key={row.containerId + row.name} style={{ whiteSpace: 'pre', color: row.status === 'offline' ? '#64748b' : '#e2e8f0' }}>
            {`${pad(row.containerId, 15)}${pad(row.name, 13)}${pad(row.cpuPerc, 9)}${pad(row.memUsage, 22)}${pad(row.memPerc, 10)}${pad(row.netIO, 19)}${pad(row.blockIO, 19)}${row.pids}`}
          </div>
        ))}
      </div>
    </div>
  );
}
