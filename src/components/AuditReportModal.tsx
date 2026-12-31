import { useEffect, useState } from 'react';
import { Check, Copy, Download, FileBarChart2, X } from 'lucide-react';
import { BASE_RESOLVED_PRIOR_TODAY, COMPLIANCE_TRENDS, SHIFT_SCORES } from '../data/telemetryData';
import { SafetyAlert, TimeframeId } from '../types';

interface AuditReportModalProps {
  open: boolean;
  onClose: () => void;
  alerts: SafetyAlert[];
  timeframe: TimeframeId;
}

export function AuditReportModal({
  open,
  onClose,
  alerts,
  timeframe,
}: AuditReportModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const openAlerts = alerts.filter((a) => a.severity !== 'resolved').length;
  const resolvedToday =
    BASE_RESOLVED_PRIOR_TODAY + alerts.filter((a) => a.severity === 'resolved').length;
  const trendRows = COMPLIANCE_TRENDS[timeframe];
  const avgOverall = (
    trendRows.reduce((s, r) => s + r.overall, 0) / trendRows.length
  ).toFixed(1);

  const reportTimestamp = new Date().toISOString().slice(0, 16).replace('T', ' ');

  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsv = () => {
    const headers = ['Team / Shift', 'Zone', 'Safety Score (%)', 'Open Alerts', 'Supervisor'];
    const lines = SHIFT_SCORES.map((row) => {
      const liveOpen =
        row.baseOpenOffset +
        alerts.filter((a) => a.zone === row.zone && a.severity !== 'resolved').length;
      return `"${row.team}","${row.zone}",${row.safetyScore.toFixed(1)},${liveOpen},"${row.supervisor}"`;
    });
    const csv = [headers.join(','), ...lines].join('\n');
    triggerDownload(csv, `sentinelsite-plant-b-audit-${timeframe}.csv`, 'text/csv;charset=utf-8;');
  };

  const handleDownloadJson = () => {
    const payload = {
      facility: 'Plant B',
      generatedAt: reportTimestamp,
      timeframe,
      auditGrade: openAlerts === 0 ? 'A' : 'A-',
      overallCompliancePct: Number(avgOverall),
      zeroIncidentStreakDays: 14,
      resolvedToday,
      openAlerts,
      shiftScores: SHIFT_SCORES.map((row) => ({
        team: row.team,
        zone: row.zone,
        safetyScore: row.safetyScore,
        openAlerts:
          row.baseOpenOffset +
          alerts.filter((a) => a.zone === row.zone && a.severity !== 'resolved').length,
      })),
    };
    triggerDownload(
      JSON.stringify(payload, null, 2),
      `sentinelsite-plant-b-audit-${timeframe}.json`,
      'application/json'
    );
  };

  const handleCopySummary = async () => {
    const text = `SentinelSite Plant B OSHA Audit (${timeframe.toUpperCase()}) — Avg Compliance: ${avgOverall}% | Grade: ${
      openAlerts === 0 ? 'A' : 'A-'
    } | Resolved Today: ${resolvedToday} | Open Alerts: ${openAlerts}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="OSHA Compliance Audit Report"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-[#2f323a] bg-[#16181b] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#25282e] px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0a8775] text-white">
              <FileBarChart2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-[17px] font-semibold text-[#f3f4f6]">
                Plant B Compliance Audit Package
              </h2>
              <p className="font-mono text-[11px] text-[#9fa3ab]">
                OSHA READY · WINDOW: {timeframe.toUpperCase()} · {reportTimestamp} UTC
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#2f3239] bg-[#202227] p-1.5 text-[#b9bcc4] hover:bg-[#2a2d35] hover:text-white"
            aria-label="Close audit modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-[#272a30] bg-[#111316] p-3">
              <p className="text-[11px] text-[#9a9fa8]">Avg Score</p>
              <p className="mt-1 tabular-nums font-mono text-[18px] font-semibold text-[#78dfd0]">
                {avgOverall}%
              </p>
            </div>
            <div className="rounded-lg border border-[#272a30] bg-[#111316] p-3">
              <p className="text-[11px] text-[#9a9fa8]">Audit Grade</p>
              <p className="mt-1 font-mono text-[18px] font-semibold text-[#78dfd0]">
                {openAlerts === 0 ? 'A' : 'A-'}
              </p>
            </div>
            <div className="rounded-lg border border-[#272a30] bg-[#111316] p-3">
              <p className="text-[11px] text-[#9a9fa8]">Resolved</p>
              <p className="mt-1 tabular-nums font-mono text-[18px] font-semibold text-[#f3f4f6]">
                {resolvedToday}
              </p>
            </div>
            <div className="rounded-lg border border-[#272a30] bg-[#111316] p-3">
              <p className="text-[11px] text-[#9a9fa8]">Open Queue</p>
              <p
                className={`mt-1 tabular-nums font-mono text-[18px] font-semibold ${
                  openAlerts > 0 ? 'text-[#f3a6b0]' : 'text-[#78dfd0]'
                }`}
              >
                {openAlerts}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-[#272a30] bg-[#111316] p-4">
            <p className="mb-2.5 text-[12px] font-medium text-[#d5d7dc]">
              Included Sections
            </p>
            <ul className="space-y-1.5 font-mono text-[12px] text-[#b4b8c1]">
              <li>• Daily adherence series (Hard Hats, High-Vis Vests, Overall Score)</li>
              <li>• Per-shift safety scorecards and supervisor assignments</li>
              <li>• Timestamped violation resolution &amp; verification log</li>
            </ul>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#25282e] bg-[#131417] px-6 py-4">
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#30333b] bg-[#202227] px-3.5 py-2 text-[12px] font-medium text-[#d5d7dc] hover:bg-[#2a2d35] hover:text-white"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#78dfd0]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Summary'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#30333b] bg-[#202227] px-3.5 py-2 text-[12px] font-medium text-[#e2e4e9] hover:bg-[#2a2d35]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a8775] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#0d9c87]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download CSV</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
