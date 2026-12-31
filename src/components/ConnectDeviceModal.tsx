import { FormEvent, useEffect, useState } from 'react';
import { Check, Copy, Plus, Radio, Trash2, Video, X } from 'lucide-react';
import { LiveDevice, ZoneName } from '../types';

interface ConnectDeviceModalProps {
  open: boolean;
  onClose: () => void;
  devices: LiveDevice[];
  onRegisterDevice: (device: {
    cameraId: string;
    name: string;
    zone: ZoneName;
    protocol: LiveDevice['protocol'];
    endpoint: string;
  }) => Promise<void>;
  onDeleteDevice: (id: string) => Promise<void>;
  onStartWebcam: () => void;
}

const ZONES: ZoneName[] = [
  'Warehouse South',
  'Crane Zone',
  'Loading Bay',
  'Assembly Line',
];

export function ConnectDeviceModal({
  open,
  onClose,
  devices,
  onRegisterDevice,
  onDeleteDevice,
  onStartWebcam,
}: ConnectDeviceModalProps) {
  const [cameraId, setCameraId] = useState('CAM 10');
  const [name, setName] = useState('Bay 4 Overhead IP Camera');
  const [zone, setZone] = useState<ZoneName>('Warehouse South');
  const [protocol, setProtocol] = useState<LiveDevice['protocol']>('RTSP');
  const [endpoint, setEndpoint] = useState('rtsp://10.0.12.40:554/stream1');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const webcamWorkerCmd = `python backend/telemetry_worker.py --source 0 --cam-id "${cameraId}" --zone "${zone}" --api-url "${origin}" --demo`;
  const rtspWorkerCmd = `python backend/telemetry_worker.py --source "${endpoint}" --cam-id "${cameraId}" --zone "${zone}" --api-url "${origin}"`;

  const copyCommand = async (key: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(key);
      window.setTimeout(() => setCopiedCmd(null), 1800);
    } catch {
      setCopiedCmd(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onRegisterDevice({
        cameraId: cameraId.trim(),
        name: name.trim(),
        zone,
        protocol,
        endpoint: endpoint.trim(),
      });
      setCameraId(`CAM ${11 + devices.length}`);
      setName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register device.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Connect live camera device"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#2f333b] bg-[#16181b] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#25282e] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0a8775] text-white">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-[17px] font-semibold text-[#f3f4f6]">
                Connect Live Camera or Edge Device
              </h2>
              <p className="text-[12px] text-[#9fa3ab]">
                Stream a real browser webcam immediately or connect an RTSP/IP camera via the Python CV worker.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#2f3239] bg-[#202227] p-1.5 text-[#b9bcc4] hover:bg-[#2a2d35] hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Quick Option 1: Browser Webcam */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#1f5d54] bg-[#12201e] p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-[13.5px] font-semibold text-[#78dfd0]">
                Option 1 — Use This Device&apos;s Camera (Instant)
              </p>
              <p className="mt-0.5 text-[12px] text-[#c7d7d4]">
                Open your laptop or phone camera directly in Live Monitoring with real-time HUD overlays.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onStartWebcam();
                onClose();
              }}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#0a8775] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[#0d9c87]"
            >
              <Video className="h-4 w-4" />
              <span>Start Live Webcam</span>
            </button>
          </div>

          {/* Option 2: Register RTSP / ONVIF / USB camera */}
          <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-[#272a30] bg-[#121417] p-4">
            <p className="text-[13px] font-semibold text-[#f3f4f6]">
              Option 2 — Register RTSP / IP / USB Camera
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-[12px] text-[#b4b7be]">
                <span>Camera ID</span>
                <input
                  required
                  value={cameraId}
                  onChange={(e) => setCameraId(e.target.value)}
                  className="w-full rounded-lg border border-[#30343c] bg-[#0c0d0f] px-3 py-2 font-mono text-[12.5px] text-white focus:border-[#0a8775] focus:outline-none"
                  placeholder="CAM 10"
                />
              </label>
              <label className="space-y-1 text-[12px] text-[#b4b7be]">
                <span>Device Name</span>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[#30343c] bg-[#0c0d0f] px-3 py-2 text-[12.5px] text-white focus:border-[#0a8775] focus:outline-none"
                  placeholder="Dock Gate North"
                />
              </label>
              <label className="space-y-1 text-[12px] text-[#b4b7be]">
                <span>Plant Zone</span>
                <select
                  value={zone}
                  onChange={(e) => setZone(e.target.value as ZoneName)}
                  className="w-full rounded-lg border border-[#30343c] bg-[#0c0d0f] px-3 py-2 text-[12.5px] text-white focus:border-[#0a8775] focus:outline-none"
                >
                  {ZONES.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-[12px] text-[#b4b7be]">
                <span>Protocol</span>
                <select
                  value={protocol}
                  onChange={(e) => {
                    const next = e.target.value as LiveDevice['protocol'];
                    setProtocol(next);
                    if (next === 'USB') setEndpoint('usb://0');
                  }}
                  className="w-full rounded-lg border border-[#30343c] bg-[#0c0d0f] px-3 py-2 font-mono text-[12.5px] text-white focus:border-[#0a8775] focus:outline-none"
                >
                  <option value="RTSP">RTSP</option>
                  <option value="ONVIF">ONVIF</option>
                  <option value="USB">USB</option>
                  <option value="WEBRTC">WEBRTC</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1 text-[12px] text-[#b4b7be]">
              <span>Stream Endpoint URL</span>
              <input
                required
                value={endpoint}
                onChange={(e) => setEndpoint(e.target.value)}
                className="w-full rounded-lg border border-[#30343c] bg-[#0c0d0f] px-3 py-2 font-mono text-[12.5px] text-white focus:border-[#0a8775] focus:outline-none"
                placeholder="rtsp://10.0.12.40:554/stream1"
              />
            </label>

            {error && (
              <p className="rounded-lg border border-[#6b4147] bg-[#241618] px-3 py-2 text-[12px] text-[#f3a6b0]">
                {error}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a8775] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[#0d9c87] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>{submitting ? 'Registering...' : 'Register Device'}</span>
              </button>
            </div>
          </form>

          {/* Option 3: Python Edge Worker Commands */}
          <div className="space-y-3 rounded-xl border border-[#272a30] bg-[#121417] p-4">
            <p className="text-[13px] font-semibold text-[#f3f4f6]">
              Edge Python CV Worker Quickstart
            </p>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#24272c] bg-[#0c0d0f] px-3 py-2">
                <code className="overflow-x-auto whitespace-nowrap font-mono text-[11px] text-[#8ce5d8]">
                  {webcamWorkerCmd}
                </code>
                <button
                  type="button"
                  onClick={() => copyCommand('demo', webcamWorkerCmd)}
                  className="shrink-0 rounded p-1.5 text-[#b4b7be] hover:bg-[#1e2127] hover:text-white"
                  aria-label="Copy demo command"
                >
                  {copiedCmd === 'demo' ? (
                    <Check className="h-3.5 w-3.5 text-[#78dfd0]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#24272c] bg-[#0c0d0f] px-3 py-2">
                <code className="overflow-x-auto whitespace-nowrap font-mono text-[11px] text-[#cfd2d8]">
                  {rtspWorkerCmd}
                </code>
                <button
                  type="button"
                  onClick={() => copyCommand('rtsp', rtspWorkerCmd)}
                  className="shrink-0 rounded p-1.5 text-[#b4b7be] hover:bg-[#1e2127] hover:text-white"
                  aria-label="Copy RTSP command"
                >
                  {copiedCmd === 'rtsp' ? (
                    <Check className="h-3.5 w-3.5 text-[#78dfd0]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Registered Devices List */}
          <div>
            <p className="mb-2 text-[12px] font-medium text-[#b9bcc4]">
              Registered Devices ({devices.length})
            </p>
            <div className="divide-y divide-[#25282e] rounded-xl border border-[#272a30] bg-[#121417]">
              {devices.map((dev) => (
                <div
                  key={dev.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-[12px]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-[#78dfd0]">
                        {dev.cameraId}
                      </span>
                      <span className="truncate font-medium text-[#e6e8ec]">{dev.name}</span>
                      <span className="rounded bg-[#22252b] px-1.5 py-0.5 font-mono text-[10px] text-[#c5c8d0]">
                        {dev.protocol}
                      </span>
                    </div>
                    <p className="truncate font-mono text-[10.5px] text-[#8d929c]">
                      {dev.zone} · {dev.endpoint}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`font-mono text-[10px] uppercase ${
                        dev.status === 'online' ? 'text-[#78dfd0]' : 'text-[#f3a6b0]'
                      }`}
                    >
                      {dev.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteDevice(dev.id)}
                      className="rounded p-1.5 text-[#8f949e] hover:bg-[#2a1c1f] hover:text-[#f3a6b0]"
                      aria-label={`Remove ${dev.cameraId}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
