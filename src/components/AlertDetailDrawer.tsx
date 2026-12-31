import { useEffect, useState } from 'react';
import { CheckCircle2, ShieldAlert, X, XCircle } from 'lucide-react';
import { CAMERA_FEEDS } from '../data/telemetryData';
import { SafetyAlert } from '../types';
import { CameraFeedCanvas } from './CameraFeedCanvas';

interface AlertDetailDrawerProps {
  alert: SafetyAlert | null;
  onClose: () => void;
  onAcknowledge: (id: string, note?: string) => void;
}

export function AlertDetailDrawer({
  alert,
  onClose,
  onAcknowledge,
}: AlertDetailDrawerProps) {
  const [note, setNote] = useState('');

  useEffect(() => {
    setNote(alert?.resolutionNote ?? '');
  }, [alert]);

  useEffect(() => {
    if (!alert) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [alert, onClose]);

  if (!alert) return null;

  const feed =
    CAMERA_FEEDS.find((f) => f.id === alert.cameraId) ?? CAMERA_FEEDS[0];
  const isResolved = alert.severity === 'resolved';
  const isCritical = alert.severity === 'critical';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Alert details: ${alert.title}`}
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col border-l border-[#2c2f36] bg-[#151619] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#25272d] px-6 py-5">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <span
                className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase ${
                  isCritical
                    ? 'bg-[#c92246] text-white'
                    : isResolved
                      ? 'bg-[#0a7f6f] text-white'
                      : 'bg-[#3c3336] text-[#ebd5d8]'
                }`}
              >
                {alert.severity}
              </span>
              <span className="font-mono text-[11px] text-[#a6aab2]">
                {alert.id.toUpperCase()} · {alert.timestamp}
              </span>
            </div>
            <h2 className="text-[18px] font-semibold leading-snug text-[#f3f4f6]">
              {alert.title}
            </h2>
            <p className="font-mono text-[12px] text-[#9fa3ab]">
              {alert.cameraId} • {alert.zone}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#2f3239] bg-[#1f2126] p-2 text-[#b9bcc4] transition-colors hover:bg-[#2a2d35] hover:text-white"
            aria-label="Close inspection drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Snapshot frame */}
          <div>
            <p className="mb-2 text-[12px] font-medium text-[#b9bcc4]">
              Camera Detection Frame
            </p>
            <CameraFeedCanvas
              feed={feed}
              activeAlert={isResolved ? null : alert}
              showBoxes
              showZones
              showConfidence
              paused
              clockText={alert.timestamp}
            />
          </div>

          {/* Event summary */}
          <div className="space-y-2 rounded-xl border border-[#272a30] bg-[#1a1c20] p-4">
            <p className="text-[13px] leading-relaxed text-[#e2e4e9]">
              {alert.description}
            </p>
            <div className="grid grid-cols-2 gap-3 border-t border-[#272a30] pt-3 text-[12px]">
              <div>
                <p className="text-[#8e929b]">Operator</p>
                <p className="mt-0.5 font-mono text-[#e2e4e9]">{alert.workerId}</p>
              </div>
              <div>
                <p className="text-[#8e929b]">Detector Confidence</p>
                <p className="mt-0.5 tabular-nums font-mono font-semibold text-[#78dfd0]">
                  {alert.confidence.toFixed(1)}%
                </p>
              </div>
              <div className="col-span-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[#8e929b]">Assigned Shift</p>
                  <p className="mt-0.5 text-[#e2e4e9]">{alert.shift}</p>
                </div>
                {alert.regulationCode && (
                  <div className="text-right">
                    <p className="text-[#8e929b]">RAG Regulation Match</p>
                    <p className="mt-0.5 font-mono text-[12px] font-medium text-[#f3a6b0]">
                      {alert.regulationCode}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* PPE checklist */}
          <div>
            <p className="mb-2.5 text-[12px] font-medium text-[#b9bcc4]">
              PPE Compliance Checklist
            </p>
            <div className="divide-y divide-[#25282e] rounded-xl border border-[#272a30] bg-[#1a1c20]">
              {alert.ppeChecks.map((check) => {
                const effectivePassed = isResolved ? true : check.passed;
                return (
                  <div
                    key={check.label}
                    className="flex items-center justify-between px-4 py-3 text-[13px]"
                  >
                    <div className="flex items-center gap-2.5">
                      {effectivePassed ? (
                        <CheckCircle2 className="h-4 w-4 text-[#78dfd0]" />
                      ) : (
                        <XCircle className="h-4 w-4 text-[#f3a6b0]" />
                      )}
                      <span className="text-[#e6e8ec]">{check.label}</span>
                    </div>
                    <span
                      className={`tabular-nums font-mono text-[12px] ${
                        effectivePassed ? 'text-[#78dfd0]' : 'text-[#f3a6b0]'
                      }`}
                    >
                      {effectivePassed ? 'PASS' : 'FAIL'} · {check.confidence.toFixed(1)}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recommended Action */}
          <div className="rounded-xl border border-[#272a30] bg-[#1a1c20] p-4">
            <div className="flex items-center gap-2 text-[12px] font-medium text-[#f3a6b0]">
              <ShieldAlert className="h-4 w-4" />
              <span>Recommended Floor Action</span>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-[#cfd2d8]">
              {alert.recommendedAction}
            </p>
          </div>

          {/* Operator Resolution Note */}
          <div>
            <label
              htmlFor="resolution-note"
              className="mb-2 block text-[12px] font-medium text-[#b9bcc4]"
            >
              Safety Supervisor Note
            </label>
            <textarea
              id="resolution-note"
              rows={3}
              value={note}
              readOnly={isResolved}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Document corrective action taken on floor..."
              className="w-full rounded-xl border border-[#2e3138] bg-[#101215] px-3.5 py-2.5 text-[13px] text-[#f3f4f6] placeholder-[#686d78] focus:border-[#0a8775] focus:outline-none disabled:opacity-70"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-[#25272d] bg-[#141518] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#30333b] bg-[#202227] px-4 py-2 text-[13px] font-medium text-[#d5d7dc] hover:bg-[#2a2d35] hover:text-white"
          >
            Close
          </button>
          {isResolved ? (
            <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#78dfd0]">
              <CheckCircle2 className="h-4 w-4" />
              Verified {alert.acknowledgedAt ? `at ${alert.acknowledgedAt}` : ''}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                onAcknowledge(alert.id, note.trim() || undefined);
                onClose();
              }}
              className="rounded-lg bg-[#f9c3ca] px-5 py-2 text-[13px] font-semibold text-[#2a0f14] transition-colors hover:bg-[#ffd6db]"
            >
              Acknowledge &amp; Verify
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
