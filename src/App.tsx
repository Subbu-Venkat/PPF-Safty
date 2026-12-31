import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, X } from 'lucide-react';
import { AlertDetailDrawer } from './components/AlertDetailDrawer';
import { ArchitectureView } from './components/ArchitectureView';
import { AuditReportModal } from './components/AuditReportModal';
import { ComplianceAnalyticsView } from './components/ComplianceAnalyticsView';
import { Header } from './components/Header';
import { InstantAlertsView } from './components/InstantAlertsView';
import { LiveMonitoringView } from './components/LiveMonitoringView';
import { INITIAL_ALERTS } from './data/telemetryData';
import { AlertFilter, LiveDevice, SafetyAlert, TabId, TimeframeId, ZoneName } from './types';

interface ToastState {
  message: string;
  previousAlerts?: SafetyAlert[];
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('live');
  const [alerts, setAlerts] = useState<SafetyAlert[]>(INITIAL_ALERTS);
  const [devices, setDevices] = useState<LiveDevice[]>([]);
  const [alertFilter, setAlertFilter] = useState<AlertFilter>('all');
  const [timeframe, setTimeframe] = useState<TimeframeId>('7d');
  const [selectedZone, setSelectedZone] = useState<ZoneName | 'all'>('all');
  const [feedsPaused, setFeedsPaused] = useState(false);
  const [inspectedAlertId, setInspectedAlertId] = useState<string | null>(null);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Real-time Server-Sent Events subscription with automatic reconnect
  useEffect(() => {
    const streamUrl = `${API_BASE}/api/events/stream`;
    let source: EventSource | null = null;

    try {
      source = new EventSource(streamUrl);

      source.addEventListener('init', (event) => {
        const data = JSON.parse((event as MessageEvent).data) as {
          alerts?: SafetyAlert[];
          devices?: LiveDevice[];
        };
        if (Array.isArray(data.alerts)) setAlerts(data.alerts);
        if (Array.isArray(data.devices)) setDevices(data.devices);
      });

      source.addEventListener('alert:created', (event) => {
        const incoming = JSON.parse((event as MessageEvent).data) as SafetyAlert;
        setAlerts((prev) => {
          if (prev.some((a) => a.id === incoming.id)) return prev;
          return [incoming, ...prev];
        });
        setToast({ message: `Live alert received: ${incoming.title}` });
      });

      source.addEventListener('alert:updated', (event) => {
        const updated = JSON.parse((event as MessageEvent).data) as SafetyAlert;
        setAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      });

      source.addEventListener('alerts:sync', (event) => {
        const payload = JSON.parse((event as MessageEvent).data) as { alerts?: SafetyAlert[] };
        if (Array.isArray(payload.alerts)) setAlerts(payload.alerts);
      });

      source.addEventListener('device:registered', (event) => {
        const incoming = JSON.parse((event as MessageEvent).data) as LiveDevice;
        setDevices((prev) => {
          if (prev.some((d) => d.id === incoming.id)) return prev;
          return [incoming, ...prev];
        });
      });

      source.addEventListener('device:removed', (event) => {
        const payload = JSON.parse((event as MessageEvent).data) as { id?: string };
        if (payload.id) {
          setDevices((prev) => prev.filter((d) => d.id !== payload.id));
        }
      });
    } catch {
      // Keep local fallback state if SSE endpoint is unreachable (e.g. static preview)
    }

    return () => {
      source?.close();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const openAlertsCount = alerts.filter((a) => a.severity !== 'resolved').length;
  const inspectedAlert = inspectedAlertId
    ? alerts.find((a) => a.id === inspectedAlertId) ?? null
    : null;

  const handleAcknowledgeAlert = useCallback(async (id: string, note?: string) => {
    const nowTime = new Date().toLocaleTimeString('en-GB', { hour12: false });
    let snapshot: SafetyAlert[] | undefined;

    setAlerts((prev) => {
      snapshot = prev;
      const target = prev.find((a) => a.id === id);
      if (!target || target.severity === 'resolved') return prev;
      setToast({
        message: `Verified: ${target.title}`,
        previousAlerts: prev,
      });
      return prev.map((item) =>
        item.id === id
          ? {
              ...item,
              severity: 'resolved',
              acknowledgedAt: nowTime,
              responseSeconds: item.responseSeconds ?? 34,
              resolutionNote: note ?? item.resolutionNote ?? 'Compliance restored and verified by shift lead.',
            }
          : item
      );
    });

    try {
      const resp = await fetch(`${API_BASE}/api/alerts/${encodeURIComponent(id)}/acknowledge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: note ?? '' }),
      });
      if (!resp.ok && snapshot) {
        setAlerts(snapshot);
      }
    } catch {
      // Retain optimistic update when offline
    }
  }, []);

  const handleAcknowledgeAll = useCallback(async () => {
    const nowTime = new Date().toLocaleTimeString('en-GB', { hour12: false });
    setAlerts((prev) => {
      const openCount = prev.filter((a) => a.severity !== 'resolved').length;
      if (openCount === 0) return prev;
      setToast({
        message: `${openCount} active violation${openCount === 1 ? '' : 's'} acknowledged and verified`,
        previousAlerts: prev,
      });
      return prev.map((item) =>
        item.severity === 'resolved'
          ? item
          : {
              ...item,
              severity: 'resolved',
              acknowledgedAt: nowTime,
              responseSeconds: item.responseSeconds ?? 36,
              resolutionNote:
                item.resolutionNote ?? 'Bulk-acknowledged and verified via Plant B control console.',
            }
      );
    });

    try {
      await fetch(`${API_BASE}/api/alerts/acknowledge-all`, { method: 'POST' });
    } catch {
      // Retain optimistic state when offline
    }
  }, []);

  const handleResetDemoAlerts = useCallback(async () => {
    setAlertFilter('all');
    try {
      const resp = await fetch(`${API_BASE}/api/alerts/reset`, { method: 'POST' });
      if (resp.ok) {
        const data = (await resp.json()) as { alerts: SafetyAlert[] };
        setAlerts(data.alerts);
      } else {
        setAlerts(INITIAL_ALERTS);
      }
    } catch {
      setAlerts(INITIAL_ALERTS);
    }
    setToast({ message: 'Violation stream restored.' });
  }, []);

  const handleRegisterDevice = useCallback(
    async (payload: {
      cameraId: string;
      name: string;
      zone: ZoneName;
      protocol: LiveDevice['protocol'];
      endpoint: string;
    }) => {
      const resp = await fetch(`${API_BASE}/api/devices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await resp.json()) as { device?: LiveDevice; error?: string };
      if (!resp.ok || !data.device) {
        throw new Error(data.error ?? 'Failed to register live device.');
      }
      setDevices((prev) => (prev.some((d) => d.id === data.device!.id) ? prev : [data.device!, ...prev]));
      setToast({ message: `Registered ${data.device.cameraId} (${data.device.zone})` });
    },
    []
  );

  const handleDeleteDevice = useCallback(async (id: string) => {
    const resp = await fetch(`${API_BASE}/api/devices/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (resp.ok) {
      setDevices((prev) => prev.filter((d) => d.id !== id));
      setToast({ message: 'Device removed from registry.' });
    }
  }, []);

  const handleSendTestEvent = useCallback(
    async (override?: {
      cameraId: string;
      zone: ZoneName;
      title: string;
      description: string;
      severity: 'critical' | 'warning';
      confidence: number;
      iconType: 'helmet' | 'crane';
    }) => {
      const payload = override ?? {
        cameraId: 'CAM 04',
        zone: 'Warehouse South',
        severity: 'critical',
        iconType: 'helmet',
        confidence: 97.1,
        title: 'Missing Hard Hat — Live SSE Test Event',
        description:
          'Real-time event ingested via /api/alerts and broadcast to connected dashboards over SSE.',
      };

      const resp = await fetch(`${API_BASE}/api/alerts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        setToast({ message: 'Event ingest requires server connection or API key.' });
      }
    },
    []
  );

  const handleUndoToast = useCallback(async () => {
    if (toast?.previousAlerts) {
      setAlerts(toast.previousAlerts);
    }
    setToast(null);
  }, [toast]);

  const handleSelectZoneFromAnalytics = useCallback((zone: ZoneName) => {
    setSelectedZone(zone);
    setActiveTab('live');
  }, []);

  return (
    <div className="min-h-screen bg-[#121213] text-[#f3f4f6]">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        openAlertsCount={openAlertsCount}
        onAcknowledgeAll={handleAcknowledgeAll}
        onGenerateAudit={() => setAuditModalOpen(true)}
        feedsPaused={feedsPaused}
        onTogglePauseFeeds={() => setFeedsPaused((p) => !p)}
      />

      <main className="pb-12">
        {activeTab === 'alerts' && (
          <InstantAlertsView
            alerts={alerts}
            activeFilter={alertFilter}
            onFilterChange={setAlertFilter}
            onAcknowledgeAlert={handleAcknowledgeAlert}
            onInspectAlert={(alert) => setInspectedAlertId(alert.id)}
            onResetDemoAlerts={handleResetDemoAlerts}
          />
        )}

        {activeTab === 'analytics' && (
          <ComplianceAnalyticsView
            alerts={alerts}
            timeframe={timeframe}
            onTimeframeChange={setTimeframe}
            onSelectZone={handleSelectZoneFromAnalytics}
          />
        )}

        {activeTab === 'live' && (
          <LiveMonitoringView
            alerts={alerts}
            devices={devices}
            feedsPaused={feedsPaused}
            selectedZone={selectedZone}
            onZoneChange={setSelectedZone}
            onInspectAlert={(alert) => setInspectedAlertId(alert.id)}
            onNavigateAlerts={() => setActiveTab('alerts')}
            onRegisterDevice={handleRegisterDevice}
            onDeleteDevice={handleDeleteDevice}
            onSendTestEvent={handleSendTestEvent}
          />
        )}

        {activeTab === 'architecture' && (
          <ArchitectureView onNavigateTab={setActiveTab} />
        )}
      </main>

      <AlertDetailDrawer
        alert={inspectedAlert}
        onClose={() => setInspectedAlertId(null)}
        onAcknowledge={handleAcknowledgeAlert}
      />

      <AuditReportModal
        open={auditModalOpen}
        onClose={() => setAuditModalOpen(false)}
        alerts={alerts}
        timeframe={timeframe}
      />

      {/* Action confirmation toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 flex max-w-md items-center gap-3 rounded-xl border border-[#2f3938] bg-[#161c1b] px-4 py-3 text-[13px] text-[#e6e8ec] shadow-2xl sm:right-6 sm:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#78dfd0]" />
          <span className="truncate">{toast.message}</span>
          {toast.previousAlerts && (
            <button
              type="button"
              onClick={handleUndoToast}
              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#232e2c] px-2.5 py-1 text-[11px] font-semibold text-[#78dfd0] transition-colors hover:bg-[#2d3b38]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Undo</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            className="shrink-0 text-[#8e949d] hover:text-white"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
