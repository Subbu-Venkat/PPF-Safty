import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  FlipHorizontal2,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  Square,
  Video,
} from 'lucide-react';
import { ZoneName } from '../types';

interface WebcamMonitorProps {
  active: boolean;
  onActiveChange: (active: boolean) => void;
  showBoxes: boolean;
  showZones: boolean;
  onEmitWebcamAlert: (payload: {
    cameraId: string;
    zone: ZoneName;
    title: string;
    description: string;
    severity: 'critical' | 'warning';
    confidence: number;
    iconType: 'helmet' | 'crane';
  }) => Promise<void>;
}

const ZONES: ZoneName[] = [
  'Warehouse South',
  'Crane Zone',
  'Loading Bay',
  'Assembly Line',
];

export function WebcamMonitor({
  active,
  onActiveChange,
  showBoxes,
  showZones,
  onEmitWebcamAlert,
}: WebcamMonitorProps) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [selectedZone, setSelectedZone] = useState<ZoneName>('Warehouse South');
  const [mirror, setMirror] = useState(true);
  const [frozen, setFrozen] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(true);
  const [autoAlert, setAutoAlert] = useState(false);
  const [sensitivity, setSensitivity] = useState(28);
  const [motionPct, setMotionPct] = useState(0);
  const [measuredFps, setMeasuredFps] = useState(0);
  const [resolutionText, setResolutionText] = useState('—');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [flagging, setFlagging] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastAlertTsRef = useRef<number>(0);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = list.filter((d) => d.kind === 'videoinput');
      setDevices(videoInputs);
      if (!selectedDeviceId && videoInputs.length > 0) {
        setSelectedDeviceId(videoInputs[0].deviceId);
      }
    } catch {
      // Ignore device enumeration errors prior to permission grant
    }
  }, [selectedDeviceId]);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    prevFrameRef.current = null;
    setMotionPct(0);
    setMeasuredFps(0);
    setFrozen(false);
    onActiveChange(false);
  }, [onActiveChange]);

  const startStream = useCallback(
    async (deviceIdOverride?: string) => {
      setError(null);
      setStatusMessage(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          'Your browser does not support webcam capture here. Open in Chrome/Edge over HTTPS or run the Python OpenCV worker below.'
        );
        return;
      }

      // Stop previous tracks before switching camera
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      const targetDeviceId = deviceIdOverride ?? selectedDeviceId;
      const videoConstraints: MediaTrackConstraints = targetDeviceId
        ? {
            deviceId: { exact: targetDeviceId },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          }
        : {
            facingMode: 'user',
            width: { ideal: 1280 },
            height: { ideal: 720 },
          };

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });
        streamRef.current = stream;
        prevFrameRef.current = null;
        setFrozen(false);
        onActiveChange(true);

        const track = stream.getVideoTracks()[0];
        const settings = track.getSettings();
        if (settings.width && settings.height) {
          setResolutionText(`${settings.width}×${settings.height}`);
        }
        await refreshDevices();
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Camera permission was denied.';
        setError(`Could not open webcam: ${message}`);
        onActiveChange(false);
      }
    },
    [onActiveChange, refreshDevices, selectedDeviceId]
  );

  // Attach MediaStream to <video> when mounted
  useEffect(() => {
    if (active && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [active]);

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Real-time frame-diff motion detection + bounding box overlay
  useEffect(() => {
    if (!active || frozen) return;

    let rafId = 0;
    let frameCount = 0;
    let fpsStart = performance.now();

    const sampleW = 160;
    const sampleH = 90;
    if (!sampleCanvasRef.current) {
      sampleCanvasRef.current = document.createElement('canvas');
    }
    const sampleCanvas = sampleCanvasRef.current;
    sampleCanvas.width = sampleW;
    sampleCanvas.height = sampleH;
    const sCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

    const loop = (now: number) => {
      const video = videoRef.current;
      const overlay = overlayCanvasRef.current;

      if (video && overlay && video.readyState >= 2 && sCtx) {
        const oW = overlay.width;
        const oH = overlay.height;
        const oCtx = overlay.getContext('2d');

        frameCount += 1;
        if (now - fpsStart >= 1000) {
          setMeasuredFps(frameCount);
          frameCount = 0;
          fpsStart = now;
        }

        if (oCtx) {
          oCtx.clearRect(0, 0, oW, oH);

          // Draw safety zone guide
          if (showZones) {
            oCtx.save();
            oCtx.strokeStyle = 'rgba(200, 158, 60, 0.72)';
            oCtx.lineWidth = 2;
            oCtx.setLineDash([10, 7]);
            oCtx.strokeRect(oW * 0.14, oH * 0.12, oW * 0.72, oH * 0.76);
            oCtx.setLineDash([]);
            oCtx.fillStyle = 'rgba(12, 13, 15, 0.75)';
            oCtx.fillRect(oW * 0.14, oH * 0.12 - 22, 196, 20);
            oCtx.fillStyle = '#e5b842';
            oCtx.font = '600 11px "JetBrains Mono", monospace';
            oCtx.fillText(`MONITORED ROI · ${selectedZone.toUpperCase()}`, oW * 0.14 + 8, oH * 0.12 - 8);
            oCtx.restore();
          }

          if (motionEnabled) {
            sCtx.save();
            if (mirror) {
              sCtx.translate(sampleW, 0);
              sCtx.scale(-1, 1);
            }
            sCtx.drawImage(video, 0, 0, sampleW, sampleH);
            sCtx.restore();

            const frame = sCtx.getImageData(0, 0, sampleW, sampleH).data;
            const prev = prevFrameRef.current;

            if (prev && prev.length === frame.length) {
              let changed = 0;
              let minX = sampleW;
              let minY = sampleH;
              let maxX = 0;
              let maxY = 0;
              const diffThreshold = Math.max(12, 65 - sensitivity);

              for (let y = 0; y < sampleH; y += 2) {
                for (let x = 0; x < sampleW; x += 2) {
                  const i = (y * sampleW + x) * 4;
                  const delta =
                    Math.abs(frame[i] - prev[i]) +
                    Math.abs(frame[i + 1] - prev[i + 1]) +
                    Math.abs(frame[i + 2] - prev[i + 2]);
                  if (delta > diffThreshold * 3) {
                    changed += 1;
                    if (x < minX) minX = x;
                    if (y < minY) minY = y;
                    if (x > maxX) maxX = x;
                    if (y > maxY) maxY = y;
                  }
                }
              }

              const totalSampled = (sampleW / 2) * (sampleH / 2);
              const pct = Math.min(100, Number(((changed / totalSampled) * 100).toFixed(1)));
              if (frameCount % 4 === 0) {
                setMotionPct(pct);
              }

              if (showBoxes && changed > 14 && maxX > minX && maxY > minY) {
                const bx = (minX / sampleW) * oW;
                const by = (minY / sampleH) * oH;
                const bw = ((maxX - minX) / sampleW) * oW;
                const bh = ((maxY - minY) / sampleH) * oH;
                const isHigh = pct >= 8.0;

                oCtx.save();
                oCtx.strokeStyle = isHigh ? '#f43f5e' : '#78dfd0';
                oCtx.fillStyle = isHigh
                  ? 'rgba(214, 40, 77, 0.14)'
                  : 'rgba(120, 223, 208, 0.08)';
                oCtx.lineWidth = 2.5;
                oCtx.fillRect(bx, by, bw, bh);
                oCtx.strokeRect(bx, by, bw, bh);

                const label = isHigh
                  ? `ZONE MOTION ${pct.toFixed(1)}%`
                  : `TRACKED ${pct.toFixed(1)}%`;
                oCtx.fillStyle = isHigh ? '#c92246' : '#0a7f6f';
                oCtx.fillRect(bx, Math.max(0, by - 22), 152, 20);
                oCtx.fillStyle = '#ffffff';
                oCtx.font = '600 11px "JetBrains Mono", monospace';
                oCtx.fillText(label, bx + 6, Math.max(14, by - 8));
                oCtx.restore();

                // Optional auto-alert emit with 12s cooldown
                if (autoAlert && isHigh && now - lastAlertTsRef.current > 12000) {
                  lastAlertTsRef.current = now;
                  onEmitWebcamAlert({
                    cameraId: 'WEBCAM 01',
                    zone: selectedZone,
                    title: 'Zone Entry Detected — Live Webcam',
                    description: `Webcam ROI motion crossed threshold (${pct.toFixed(1)}% frame delta).`,
                    severity: 'warning',
                    confidence: Math.min(99.0, Number((78 + pct).toFixed(1))),
                    iconType: 'crane',
                  }).catch(() => {});
                }
              }
            }

            prevFrameRef.current = new Uint8ClampedArray(frame);
          }
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [active, frozen, mirror, motionEnabled, autoAlert, sensitivity, showBoxes, showZones, selectedZone, onEmitWebcamAlert]);

  const handleToggleFreeze = () => {
    const video = videoRef.current;
    if (!video) return;
    if (frozen) {
      video.play().catch(() => {});
      setFrozen(false);
    } else {
      video.pause();
      setFrozen(true);
    }
  };

  const handleCaptureSnapshot = () => {
    const video = videoRef.current;
    const overlay = overlayCanvasRef.current;
    if (!video || video.readyState < 2) return;

    const snap = document.createElement('canvas');
    snap.width = video.videoWidth || 1280;
    snap.height = video.videoHeight || 720;
    const ctx = snap.getContext('2d');
    if (!ctx) return;

    ctx.save();
    if (mirror) {
      ctx.translate(snap.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, snap.width, snap.height);
    ctx.restore();

    if (overlay) {
      ctx.drawImage(overlay, 0, 0, snap.width, snap.height);
    }

    const link = document.createElement('a');
    link.href = snap.toDataURL('image/png');
    link.download = `sentinelsite-webcam-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setStatusMessage('Snapshot saved as PNG.');
    window.setTimeout(() => setStatusMessage(null), 2500);
  };

  const handleManualFlag = async (kind: 'helmet' | 'crane') => {
    setFlagging(true);
    try {
      await onEmitWebcamAlert(
        kind === 'helmet'
          ? {
              cameraId: 'WEBCAM 01',
              zone: selectedZone,
              title: 'Missing Hard Hat — Live Webcam Check',
              description: `Supervisor flagged unhelmeted operator directly from live webcam feed (${selectedZone}).`,
              severity: 'critical',
              confidence: 96.5,
              iconType: 'helmet',
            }
          : {
              cameraId: 'WEBCAM 01',
              zone: selectedZone,
              title: 'Zone Breach — Live Webcam Check',
              description: `Supervisor flagged safety perimeter breach from live webcam feed (${selectedZone}).`,
              severity: 'warning',
              confidence: 92.8,
              iconType: 'crane',
            }
      );
      setStatusMessage('Violation emitted to Instant Alerts stream.');
      window.setTimeout(() => setStatusMessage(null), 3000);
    } finally {
      setFlagging(false);
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const pythonCmd = `python backend/telemetry_worker.py --source 0 --cam-id "WEBCAM 01" --zone "${selectedZone}" --api-url "${origin}"`;

  const copyPythonCmd = async () => {
    try {
      await navigator.clipboard.writeText(pythonCmd);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      setCopiedCmd(false);
    }
  };

  return (
    <section
      aria-label="Live webcam studio"
      className={`rounded-xl border p-4 sm:p-5 ${
        active ? 'border-[#1f6a5f] bg-[#121a19]' : 'border-[#2a2c30] bg-[#18191c]'
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              active ? 'bg-[#0a8775] text-white' : 'bg-[#252830] text-[#78dfd0]'
            }`}
          >
            <Video className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold text-[#f3f4f6]">
                Webcam Live Feed Studio
              </h2>
              <span
                className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                  active
                    ? 'bg-[#0a7f6f] text-white'
                    : 'bg-[#262931] text-[#b4b7be]'
                }`}
              >
                {active ? (frozen ? 'frozen' : 'live') : 'ready'}
              </span>
            </div>
            <p className="text-[12px] text-[#9fa3ab]">
              Connect your laptop or USB webcam with real-time ROI motion tracking, PNG snapshots, and instant alert emission.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!active ? (
            <button
              type="button"
              onClick={() => startStream()}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#0a8775] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#0d9c87]"
            >
              <Camera className="h-4 w-4" />
              <span>Start Webcam</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleToggleFreeze}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#303842] bg-[#1e2329] px-3 py-2 text-[12px] font-medium text-[#e6e8ec] hover:bg-[#272d36]"
              >
                {frozen ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                <span>{frozen ? 'Resume' : 'Freeze'}</span>
              </button>
              <button
                type="button"
                onClick={handleCaptureSnapshot}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#303842] bg-[#1e2329] px-3 py-2 text-[12px] font-medium text-[#78dfd0] hover:bg-[#272d36]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Snapshot</span>
              </button>
              <button
                type="button"
                onClick={stopStream}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#c92246] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#de2c52]"
              >
                <Square className="h-3.5 w-3.5" />
                <span>Stop</span>
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#6b4147] bg-[#241518] px-4 py-3 text-[12.5px] text-[#f3a6b0]">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => startStream()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#3c2227] px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[#4e2c32]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {statusMessage && (
        <div className="mt-3 rounded-lg border border-[#245950] bg-[#142623] px-3.5 py-2 font-mono text-[11.5px] text-[#78dfd0]">
          {statusMessage}
        </div>
      )}

      {/* Active Camera Viewport + Controls */}
      {active ? (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_290px]">
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-[#223d39] bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover ${mirror ? 'scale-x-[-1]' : ''}`}
            />
            <canvas
              ref={overlayCanvasRef}
              width={960}
              height={540}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />

            {/* Top HUD */}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/80 via-black/35 to-transparent px-3.5 py-2.5 font-mono text-[11px]">
              <span className="flex items-center gap-2 font-semibold text-white">
                <span className="h-2 w-2 rounded-full bg-[#78dfd0]" />
                WEBCAM 01 · {selectedZone}
              </span>
              <span className="tabular-nums text-[#d5d8de]">
                {resolutionText} · {measuredFps} FPS
              </span>
            </div>

            {/* Bottom Motion HUD */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 via-black/35 to-transparent px-3.5 py-2 font-mono text-[10.5px]">
              <span className="tabular-nums text-[#cfd2d8]">
                FRAME DELTA: <strong className={motionPct >= 8 ? 'text-[#f3a6b0]' : 'text-[#78dfd0]'}>{motionPct.toFixed(1)}%</strong>
              </span>
              <span className={motionPct >= 8 ? 'font-semibold text-[#f9c3ca]' : 'text-[#78dfd0]'}>
                {motionEnabled ? (motionPct >= 8 ? 'ACTIVE MOTION IN ROI' : 'ROI NOMINAL') : 'TRACKING PAUSED'}
              </span>
            </div>
          </div>

          {/* Side Control Panel */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#243230] bg-[#101414] p-4">
            <div className="space-y-3.5">
              {/* Camera Switcher */}
              {devices.length > 0 && (
                <label className="block space-y-1 text-[11.5px] text-[#b4b9c0]">
                  <span>Camera Device</span>
                  <select
                    value={selectedDeviceId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedDeviceId(nextId);
                      startStream(nextId);
                    }}
                    className="w-full rounded-lg border border-[#2d3538] bg-[#0b0e0f] px-2.5 py-1.5 text-[12px] text-white focus:border-[#0a8775] focus:outline-none"
                  >
                    {devices.map((d, idx) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || `Webcam ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {/* Zone Selector */}
              <label className="block space-y-1 text-[11.5px] text-[#b4b9c0]">
                <span>Assign to Plant Zone</span>
                <select
                  value={selectedZone}
                  onChange={(e) => setSelectedZone(e.target.value as ZoneName)}
                  className="w-full rounded-lg border border-[#2d3538] bg-[#0b0e0f] px-2.5 py-1.5 text-[12px] text-white focus:border-[#0a8775] focus:outline-none"
                >
                  {ZONES.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </label>

              {/* Toggles */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMirror((m) => !m)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors ${
                    mirror
                      ? 'border-[#0a8775] bg-[#0a8775]/20 text-[#78dfd0]'
                      : 'border-[#2d3238] bg-[#16191b] text-[#9fa3ab]'
                  }`}
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                  <span>Mirror</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMotionEnabled((v) => !v)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors ${
                    motionEnabled
                      ? 'border-[#0a8775] bg-[#0a8775]/20 text-[#78dfd0]'
                      : 'border-[#2d3238] bg-[#16191b] text-[#9fa3ab]'
                  }`}
                >
                  {motionEnabled ? 'Tracking On' : 'Tracking Off'}
                </button>
              </div>

              {/* Sensitivity Slider */}
              <label className="block space-y-1 text-[11.5px] text-[#b4b9c0]">
                <div className="flex items-center justify-between">
                  <span>Motion Sensitivity</span>
                  <span className="tabular-nums font-mono text-[#78dfd0]">{sensitivity}</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={50}
                  value={sensitivity}
                  onChange={(e) => setSensitivity(Number(e.target.value))}
                  className="w-full accent-[#0a8775]"
                />
              </label>

              {/* Auto Alert Checkbox */}
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#242c2e] bg-[#141819] px-3 py-2 text-[12px] text-[#d5d8de]">
                <input
                  type="checkbox"
                  checked={autoAlert}
                  onChange={(e) => setAutoAlert(e.target.checked)}
                  className="accent-[#0a8775]"
                />
                <span>Auto-send alert on high motion</span>
              </label>
            </div>

            {/* Quick Violation Emit Actions */}
            <div className="space-y-2 border-t border-[#222c2a] pt-3">
              <p className="font-mono text-[10.5px] uppercase tracking-wider text-[#9aa0a8]">
                Flag Event from Webcam
              </p>
              <button
                type="button"
                disabled={flagging}
                onClick={() => handleManualFlag('helmet')}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#c92246] px-3 py-2 text-[12px] font-semibold text-white hover:bg-[#de2c52] disabled:opacity-50"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>Flag Missing Hard Hat</span>
              </button>
              <button
                type="button"
                disabled={flagging}
                onClick={() => handleManualFlag('crane')}
                className="w-full rounded-lg border border-[#5f3b41] bg-[#24171a] px-3 py-2 text-[12px] font-medium text-[#f9c3ca] hover:bg-[#311f23] disabled:opacity-50"
              >
                Flag Zone Breach
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Idle Helper Bar with Python USB Webcam Command */
        <div className="mt-4 flex flex-col justify-between gap-2 rounded-lg border border-[#26292f] bg-[#101215] px-3.5 py-2.5 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <p className="text-[11.5px] text-[#9fa3ab]">
              Or connect via local Python OpenCV worker (USB webcam index 0):
            </p>
            <code className="block overflow-x-auto whitespace-nowrap font-mono text-[11px] text-[#8ce5d8]">
              {pythonCmd}
            </code>
          </div>
          <button
            type="button"
            onClick={copyPythonCmd}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-[#2f333a] bg-[#1e2126] px-2.5 py-1.5 font-mono text-[11px] text-[#d5d8de] hover:bg-[#282c33] sm:self-center"
          >
            {copiedCmd ? <Check className="h-3.5 w-3.5 text-[#78dfd0]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      )}
    </section>
  );
}
