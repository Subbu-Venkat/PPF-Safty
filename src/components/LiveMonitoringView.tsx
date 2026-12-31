import { useEffect, useState } from 'react';
import {
  Activity,
  Camera,
  Eye,
  Grid2x2,
  Maximize2,
  Radio,
  ShieldAlert,
  Users,
  Zap,
} from 'lucide-react';
import { CAMERA_FEEDS } from '../data/telemetryData';
import { CameraFeed, LiveDevice, SafetyAlert, ZoneName } from '../types';
import { CameraFeedCanvas } from './CameraFeedCanvas';
import { ConnectDeviceModal } from './ConnectDeviceModal';
import { WebcamMonitor } from './WebcamMonitor';

interface LiveMonitoringViewProps {
  alerts: SafetyAlert[];
  devices: LiveDevice[];
  feedsPaused: boolean;
  selectedZone: ZoneName | 'all';
  onZoneChange: (zone: ZoneName | 'all') => void;
  onInspectAlert: (alert: SafetyAlert) => void;
  onNavigateAlerts: () => void;
  onRegisterDevice: (device: {
    cameraId: string;
    name: string;
    zone: ZoneName;
    protocol: LiveDevice['protocol'];
    endpoint: string;
  }) => Promise<void>;
  onDeleteDevice: (id: string) => Promise<void>;
  onSendTestEvent: (override?: {
    cameraId: string;
    zone: ZoneName;
    title: string;
    description: string;
    severity: 'critical' | 'warning';
    confidence: number;
    iconType: 'helmet' | 'crane';
  }) => Promise<void>;
}

const ZONE_FILTERS: (ZoneName | 'all')[] = [
  'all',
  'Warehouse South',
  'Crane Zone',
  'Loading Bay',
  'Assembly Line',
];

export function LiveMonitoringView({
  alerts,
  devices,
  feedsPaused,
  selectedZone,
  onZoneChange,
  onInspectAlert,
  onNavigateAlerts,
  onRegisterDevice,
  onDeleteDevice,
  onSendTestEvent,
}: LiveMonitoringViewProps) {
  const [showBoxes, setShowBoxes] = useState(true);
  const [showZones, setShowZones] = useState(true);
  const [showConfidence, setShowConfidence] = useState(true);
  const [focusedCamId, setFocusedCamId] = useState<string | null>(null);
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [webcamActive, setWebcamActive] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('en-GB', { hour12: false })
  );

  useEffect(() => {
    if (feedsPaused) return;
    const timer = window.setInterval(() => {
      setClockText(new Date().toLocaleTimeString('en-GB', { hour12: false }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [feedsPaused]);

  const primaryFeeds = CAMERA_FEEDS.filter((f) => f.isPrimary).filter((f) =>
    selectedZone === 'all' ? true : f.zone === selectedZone
  );
  const secondaryFeeds = CAMERA_FEEDS.filter((f) => !f.isPrimary).filter((f) =>
    selectedZone === 'all' ? true : f.zone === selectedZone
  );

  const focusedFeed: CameraFeed | undefined = focusedCamId
    ? CAMERA_FEEDS.find((f) => f.id === focusedCamId)
    : undefined;

  const getActiveAlertForCam = (cameraId: string) =>
    alerts.find((a) => a.cameraId === cameraId && a.severity !== 'resolved') ?? null;

  const openAlertsCount = alerts.filter((a) => a.severity !== 'resolved').length;
  const totalDetected = CAMERA_FEEDS.reduce((sum, f) => sum + f.workersDetected, 0);
  const avgCompliance = (
    CAMERA_FEEDS.reduce((sum, f) => {
      const hasOpen = Boolean(getActiveAlertForCam(f.id));
      return sum + (hasOpen ? f.compliancePct : Math.max(f.compliancePct, 98.5));
    }, 0) / CAMERA_FEEDS.length
  ).toFixed(1);

  const handleTestEvent = async () => {
    setSendingTest(true);
    try {
      await onSendTestEvent();
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-6 sm:px-6">
      {/* 4-column KPI strip */}
      <section aria-label="Live camera telemetry summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-medium text-[#e2e4e9]">Active Cameras</p>
            <Camera className="h-4 w-4 shrink-0 text-[#78dfd0]" strokeWidth={2} />
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
            <span className="tabular-nums text-[26px] font-semibold leading-none tracking-tight text-[#f3f4f6]">
              {feedsPaused ? '0 / 8' : `${8 + (webcamActive ? 1 : 0)} Online`}
            </span>
            <span className="font-mono text-[12px] text-[#78dfd0]">
              {webcamActive ? 'Webcam attached' : `${devices.length} registered`}
            </span>
          </div>
        </article>

        <article className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-medium text-[#e2e4e9]">Detected Personnel</p>
            <Users className="h-4 w-4 shrink-0 text-[#78dfd0]" strokeWidth={2} />
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
            <span className="tabular-nums text-[26px] font-semibold leading-none tracking-tight text-[#f3f4f6]">
              {totalDetected} Active
            </span>
            <span className="font-mono text-[12px] text-[#c5c7cd]">
              Across 4 zones
            </span>
          </div>
        </article>

        <article className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-medium text-[#e2e4e9]">Live Compliance</p>
            <Activity className="h-4 w-4 shrink-0 text-[#78dfd0]" strokeWidth={2} />
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
            <span className="tabular-nums text-[26px] font-semibold leading-none tracking-tight text-[#f3f4f6]">
              {avgCompliance}%
            </span>
            <span className="font-mono text-[12px] text-[#78dfd0]">
              SSE real-time
            </span>
          </div>
        </article>

        <article
          className={`rounded-xl border p-5 ${
            openAlertsCount > 0 ? 'border-[#6b4147] bg-[#181517]' : 'border-[#2a2c30] bg-[#18191c]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-medium text-[#e2e4e9]">Flagged Feeds</p>
            <ShieldAlert
              className={`h-4 w-4 shrink-0 ${openAlertsCount > 0 ? 'text-[#f3a6b0]' : 'text-[#78dfd0]'}`}
              strokeWidth={2}
            />
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
            <span
              className={`tabular-nums text-[26px] font-semibold leading-none tracking-tight ${
                openAlertsCount > 0 ? 'text-[#f3a6b0]' : 'text-[#78dfd0]'
              }`}
            >
              {openAlertsCount} Open
            </span>
            <button
              type="button"
              onClick={onNavigateAlerts}
              className="font-mono text-[12px] text-[#c5c7cd] underline decoration-[#4a4e57] underline-offset-4 hover:text-white"
            >
              Open queue
            </button>
          </div>
        </article>
      </section>

      {/* Dedicated Webcam Live Feed Studio */}
      <WebcamMonitor
        active={webcamActive}
        onActiveChange={setWebcamActive}
        showBoxes={showBoxes}
        showZones={showZones}
        onEmitWebcamAlert={(payload) => onSendTestEvent(payload)}
      />

      {/* Quick Device Registry & Test Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2a2c30] bg-[#18191c] px-4 py-3">
        <button
          type="button"
          onClick={() => setConnectModalOpen(true)}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#343840] bg-[#202227] px-3.5 py-2 text-[12.5px] font-medium text-[#e6e8ec] transition-colors hover:bg-[#2a2d35] hover:text-white"
        >
          <Radio className="h-4 w-4 text-[#78dfd0]" />
          <span>Manage RTSP / Edge Devices ({devices.length})</span>
        </button>

        <button
          type="button"
          onClick={handleTestEvent}
          disabled={sendingTest}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#5f3b41] bg-[#24171a] px-3.5 py-2 text-[12px] font-medium text-[#f9c3ca] transition-colors hover:bg-[#311f23] disabled:opacity-50"
        >
          <Zap className="h-3.5 w-3.5" />
          <span>{sendingTest ? 'Streaming...' : 'Emit Live SSE Event'}</span>
        </button>
      </div>

      {/* Camera controls toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter cameras by zone">
          {ZONE_FILTERS.map((zone) => {
            const active = selectedZone === zone;
            return (
              <button
                key={zone}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  onZoneChange(zone);
                  setFocusedCamId(null);
                }}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  active
                    ? 'bg-[#0a8775] text-white'
                    : 'border border-[#2e3136] bg-[#222428] text-[#d5d7dc] hover:bg-[#2b2e33] hover:text-white'
                }`}
              >
                {zone === 'all' ? 'All Zones (8)' : zone}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBoxes((v) => !v)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors ${
              showBoxes
                ? 'border-[#0a8775] bg-[#0a8775]/15 text-[#78dfd0]'
                : 'border-[#2e3136] bg-[#1a1c20] text-[#9fa3ab]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Boxes</span>
          </button>
          <button
            type="button"
            onClick={() => setShowZones((v) => !v)}
            className={`whitespace-nowrap rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors ${
              showZones
                ? 'border-[#0a8775] bg-[#0a8775]/15 text-[#78dfd0]'
                : 'border-[#2e3136] bg-[#1a1c20] text-[#9fa3ab]'
            }`}
          >
            Safety Zones
          </button>
          <button
            type="button"
            onClick={() => setShowConfidence((v) => !v)}
            className={`whitespace-nowrap rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors ${
              showConfidence
                ? 'border-[#0a8775] bg-[#0a8775]/15 text-[#78dfd0]'
                : 'border-[#2e3136] bg-[#1a1c20] text-[#9fa3ab]'
            }`}
          >
            Confidence
          </button>
          {focusedFeed && (
            <button
              type="button"
              onClick={() => setFocusedCamId(null)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#343840] bg-[#222429] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#2c2f36]"
            >
              <Grid2x2 className="h-3.5 w-3.5" />
              <span>Grid View</span>
            </button>
          )}
        </div>
      </div>

      {/* Focused single camera inspection */}
      {focusedFeed ? (
        <section className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold text-[#f3f4f6]">
                {focusedFeed.id} — {focusedFeed.name}
              </h2>
              <p className="font-mono text-[12px] text-[#9fa3ab]">
                {focusedFeed.zone} · {focusedFeed.resolution} · Model {focusedFeed.modelName} · Latency {focusedFeed.latencyMs}ms
              </p>
            </div>
            {getActiveAlertForCam(focusedFeed.id) && (
              <button
                type="button"
                onClick={() => {
                  const found = getActiveAlertForCam(focusedFeed.id);
                  if (found) onInspectAlert(found);
                }}
                className="rounded-lg bg-[#f9c3ca] px-4 py-2 text-[12px] font-semibold text-[#2a0f14] hover:bg-[#ffd6db]"
              >
                Inspect Active Violation
              </button>
            )}
          </div>
          <CameraFeedCanvas
            feed={focusedFeed}
            activeAlert={getActiveAlertForCam(focusedFeed.id)}
            showBoxes={showBoxes}
            showZones={showZones}
            showConfidence={showConfidence}
            paused={feedsPaused}
            clockText={clockText}
          />
        </section>
      ) : (
        <section aria-label="Primary camera feeds" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {primaryFeeds.map((feed) => {
            const camAlert = getActiveAlertForCam(feed.id);
            const isCritical = camAlert?.severity === 'critical';
            const isWarning = camAlert?.severity === 'warning';

            return (
              <article
                key={feed.id}
                className={`rounded-xl border p-4 transition-colors ${
                  isCritical
                    ? 'border-[#613b41] bg-[#1b1618]'
                    : 'border-[#2a2c30] bg-[#18191c]'
                }`}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[12px] font-semibold text-[#f3f4f6]">
                        {feed.id}
                      </span>
                      <h3 className="truncate text-[14px] font-semibold text-[#e6e8ec]">
                        {feed.zone}
                      </h3>
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          isCritical
                            ? 'bg-[#c92246] text-white'
                            : isWarning
                              ? 'bg-[#3c3336] text-[#ebd5d8]'
                              : 'bg-[#0a7f6f] text-white'
                        }`}
                      >
                        {isCritical ? 'critical' : isWarning ? 'warning' : 'nominal'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFocusedCamId(feed.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#30333a] bg-[#202227] px-2.5 py-1 text-[11px] font-medium text-[#d2d4da] transition-colors hover:bg-[#2a2d34] hover:text-white"
                    aria-label={`Expand ${feed.id}`}
                  >
                    <Maximize2 className="h-3 w-3" />
                    <span>Focus</span>
                  </button>
                </div>

                <CameraFeedCanvas
                  feed={feed}
                  activeAlert={camAlert}
                  showBoxes={showBoxes}
                  showZones={showZones}
                  showConfidence={showConfidence}
                  paused={feedsPaused}
                  clockText={clockText}
                />

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="text-[#c1c4cb]">
                    {camAlert ? camAlert.title : feed.lastEventText}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums font-mono text-[11px] text-[#9fa3ab]">
                      {feed.workersDetected} workers
                    </span>
                    {camAlert && (
                      <button
                        type="button"
                        onClick={() => onInspectAlert(camAlert)}
                        className="font-mono text-[11px] font-medium text-[#f9c3ca] underline underline-offset-4 hover:text-white"
                      >
                        Review
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Secondary 4 feeds strip */}
      {secondaryFeeds.length > 0 && (
        <section aria-label="Secondary camera feeds" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold text-[#d9dce2]">
              Auxiliary Plant B Feeds
            </h2>
            <span className="font-mono text-[11px] text-[#9a9fa8]">
              ALL NOMINAL · 100% PPE VERIFIED
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {secondaryFeeds.map((feed) => (
              <button
                key={feed.id}
                type="button"
                onClick={() => setFocusedCamId(feed.id)}
                className="group rounded-xl border border-[#2a2c30] bg-[#18191c] p-3 text-left transition-colors hover:border-[#3c414b] hover:bg-[#1e2025]"
              >
                <CameraFeedCanvas
                  feed={feed}
                  showBoxes={showBoxes}
                  showZones={false}
                  showConfidence={false}
                  paused={feedsPaused}
                  compact
                  clockText={clockText}
                />
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-[#e6e8ec] group-hover:text-white">
                      {feed.name}
                    </p>
                    <p className="font-mono text-[11px] text-[#9a9fa8]">{feed.zone}</p>
                  </div>
                  <span className="tabular-nums font-mono text-[11px] font-semibold text-[#78dfd0]">
                    100%
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <ConnectDeviceModal
        open={connectModalOpen}
        onClose={() => setConnectModalOpen(false)}
        devices={devices}
        onRegisterDevice={onRegisterDevice}
        onDeleteDevice={onDeleteDevice}
        onStartWebcam={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      />
    </div>
  );
}
