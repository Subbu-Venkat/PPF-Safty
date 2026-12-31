import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  HardHat,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Timer,
  Truck,
  Construction,
} from 'lucide-react';
import { AlertFilter, SafetyAlert } from '../types';
import { BASE_RESOLVED_PRIOR_TODAY } from '../data/telemetryData';

interface InstantAlertsViewProps {
  alerts: SafetyAlert[];
  activeFilter: AlertFilter;
  onFilterChange: (filter: AlertFilter) => void;
  onAcknowledgeAlert: (id: string) => void;
  onInspectAlert: (alert: SafetyAlert) => void;
  onResetDemoAlerts: () => void;
}

function renderAlertIcon(alert: SafetyAlert) {
  const iconClass = 'h-5 w-5';
  if (alert.severity === 'resolved') {
    return <CheckCircle2 className={iconClass} strokeWidth={2.2} />;
  }
  switch (alert.iconType) {
    case 'helmet':
      return <HardHat className={iconClass} strokeWidth={2.1} />;
    case 'crane':
      return <Construction className={iconClass} strokeWidth={2.1} />;
    case 'forklift':
      return <Truck className={iconClass} strokeWidth={2.1} />;
    case 'goggles':
      return <EyeOff className={iconClass} strokeWidth={2.1} />;
    case 'vest':
    default:
      return <CheckCircle2 className={iconClass} strokeWidth={2.1} />;
  }
}

export function InstantAlertsView({
  alerts,
  activeFilter,
  onFilterChange,
  onAcknowledgeAlert,
  onInspectAlert,
  onResetDemoAlerts,
}: InstantAlertsViewProps) {
  const criticalCount = alerts.filter((a) => a.severity === 'critical').length;
  const warningCount = alerts.filter((a) => a.severity === 'warning').length;
  const resolvedVisibleCount = alerts.filter((a) => a.severity === 'resolved').length;
  const totalResolvedToday = BASE_RESOLVED_PRIOR_TODAY + resolvedVisibleCount;

  const avgResponseSec = (() => {
    const resolvedWithTime = alerts.filter((a) => a.severity === 'resolved' && a.responseSeconds);
    if (resolvedWithTime.length === 0) return 38;
    const baseTotal = 38 * 18;
    const added = resolvedWithTime.reduce((sum, a) => sum + (a.responseSeconds ?? 38), 0);
    return Math.round((baseTotal + added) / (18 + resolvedWithTime.length));
  })();

  const filteredAlerts = alerts.filter((alert) => {
    if (activeFilter === 'all') return true;
    return alert.severity === activeFilter;
  });

  const filterButtons: { id: AlertFilter; label: string }[] = [
    { id: 'all', label: `All Alerts (${alerts.length})` },
    { id: 'critical', label: criticalCount > 0 ? `Critical (${criticalCount})` : 'Critical' },
    { id: 'warning', label: warningCount > 0 ? `Warning (${warningCount})` : 'Warning' },
    { id: 'resolved', label: 'Resolved' },
  ];

  return (
    <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-6 sm:px-6">
      {/* 4-column KPI summary strip */}
      <section aria-label="Alert telemetry summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Critical Violations */}
        <article
          className={`rounded-xl border p-5 transition-colors ${
            criticalCount > 0
              ? 'border-[#6b4147] bg-[#181517]'
              : 'border-[#2a2c30] bg-[#18191c]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-medium text-[#e2e4e9]">Critical Violations</p>
            <ShieldAlert
              className={`h-4 w-4 shrink-0 ${criticalCount > 0 ? 'text-[#f3a6b0]' : 'text-[#78dfd0]'}`}
              strokeWidth={2}
            />
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
            <span
              className={`tabular-nums text-[26px] font-semibold leading-none tracking-tight ${
                criticalCount > 0 ? 'text-[#f3a6b0]' : 'text-[#78dfd0]'
              }`}
            >
              {criticalCount} Active
            </span>
            <span className="font-mono text-[12px] text-[#c5c7cd]">
              {criticalCount > 0 ? 'Immediate action' : 'Clear'}
            </span>
          </div>
        </article>

        {/* Zone Warnings */}
        <article className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-medium text-[#e2e4e9]">Zone Warnings</p>
            <AlertTriangle
              className={`h-4 w-4 shrink-0 ${warningCount > 0 ? 'text-[#f3a6b0]' : 'text-[#78dfd0]'}`}
              strokeWidth={2}
            />
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
            <span className="tabular-nums text-[26px] font-semibold leading-none tracking-tight text-[#f3f4f6]">
              {warningCount} Open
            </span>
            <span className="font-mono text-[12px] text-[#c5c7cd]">
              {warningCount > 0 ? 'Forklift & Crane' : 'All zones clear'}
            </span>
          </div>
        </article>

        {/* Avg Response Time */}
        <article className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-medium text-[#e2e4e9]">Avg Response Time</p>
            <Timer className="h-4 w-4 shrink-0 text-[#78dfd0]" strokeWidth={2} />
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
            <span className="tabular-nums text-[26px] font-semibold leading-none tracking-tight text-[#f3f4f6]">
              {avgResponseSec} sec
            </span>
            <span className="font-mono text-[12px] font-medium text-[#78dfd0]">
              -12% vs Shift B
            </span>
          </div>
        </article>

        {/* Resolved Today */}
        <article className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-medium text-[#e2e4e9]">Resolved Today</p>
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#78dfd0]" strokeWidth={2} />
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
            <span className="tabular-nums text-[26px] font-semibold leading-none tracking-tight text-[#f3f4f6]">
              {totalResolvedToday} Events
            </span>
            <span className="font-mono text-[12px] font-medium text-[#78dfd0]">
              100% Verified
            </span>
          </div>
        </article>
      </section>

      {/* Filter toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter alerts by severity">
          {filterButtons.map((btn) => {
            const isActive = activeFilter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onFilterChange(btn.id)}
                className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  isActive
                    ? 'bg-[#0a8775] text-white'
                    : 'border border-[#2e3136] bg-[#222428] text-[#d5d7dc] hover:bg-[#2b2e33] hover:text-white'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
          {criticalCount === 0 && warningCount === 0 && (
            <button
              type="button"
              onClick={onResetDemoAlerts}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#34373e] bg-[#1a1c20] px-3 py-2 text-[12px] font-medium text-[#78dfd0] transition-colors hover:bg-[#23262c]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restore Feed Events</span>
            </button>
          )}
        </div>

        <p className="font-mono text-[11px] font-medium tracking-wider text-[#b5b8c0]">
          STREAM: KAFKA TOPIC ppe-violations-v2
        </p>
      </div>

      {/* Alert feed cards */}
      <section aria-label="Safety violation alerts" className="space-y-3.5">
        {filteredAlerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-[#2a2c30] bg-[#18191c] px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0a7f6f]/20 text-[#78dfd0]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-[16px] font-semibold text-[#f3f4f6]">
              No {activeFilter === 'all' ? '' : `${activeFilter} `}alerts in queue
            </h3>
            <p className="mt-1.5 max-w-md text-[13px] text-[#9fa3ab]">
              All Plant B camera zones are currently clear for this severity filter. Switch filters or inspect live camera feeds.
            </p>
            <button
              type="button"
              onClick={() => onFilterChange('all')}
              className="mt-5 rounded-lg bg-[#0a8775] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#0c9c87]"
            >
              Show All Alerts
            </button>
          </div>
        ) : (
          filteredAlerts.map((alert) => {
            const isCritical = alert.severity === 'critical';
            const isWarning = alert.severity === 'warning';
            const isResolved = alert.severity === 'resolved';

            return (
              <article
                key={alert.id}
                onClick={() => onInspectAlert(alert)}
                className={`group flex cursor-pointer flex-col justify-between gap-4 rounded-xl border p-4 transition-colors duration-150 sm:flex-row sm:items-center sm:p-5 ${
                  isCritical
                    ? 'border-[#613b41] bg-[#1d1719] hover:border-[#854c54] hover:bg-[#221a1d]'
                    : isWarning
                      ? 'border-[#34363b] bg-[#18191c] hover:border-[#4b4e56] hover:bg-[#1d1f23]'
                      : 'border-[#283231] bg-[#141717] hover:border-[#374a48] hover:bg-[#181c1c]'
                }`}
              >
                <div className="flex min-w-0 items-start gap-4 sm:items-center">
                  {/* Severity icon square */}
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white ${
                      isCritical
                        ? 'bg-[#d6284d]'
                        : isWarning
                          ? 'bg-[#302b2d] text-[#f0dde0]'
                          : 'bg-[#0a7f6f]'
                    }`}
                  >
                    {renderAlertIcon(alert)}
                  </div>

                  {/* Alert copy */}
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span
                        className={`inline-flex items-center whitespace-nowrap rounded px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase ${
                          isCritical
                            ? 'bg-[#c92246] text-white'
                            : isWarning
                              ? 'bg-[#3c3336] text-[#ebd5d8]'
                              : 'bg-[#0a7f6f] text-white'
                        }`}
                      >
                        {alert.severity}
                      </span>
                      <h3 className="text-[15px] font-semibold text-[#f3f4f6] transition-colors group-hover:text-white">
                        {alert.title}
                      </h3>
                      <span className="font-mono text-[12px] text-[#b4b7be]">
                        {alert.cameraId} • {alert.zone}
                      </span>
                    </div>
                    <p className="text-[13px] leading-relaxed text-[#c6c8ce]">
                      {alert.description}
                    </p>
                  </div>
                </div>

                {/* Right timestamp + acknowledge CTA */}
                <div className="flex shrink-0 items-center justify-between gap-4 pl-[60px] sm:justify-end sm:pl-0">
                  <time className="tabular-nums font-mono text-[12px] text-[#d2d4da]">
                    {alert.timestamp}
                  </time>
                  {isResolved ? (
                    <span className="min-w-[84px] text-right text-[13px] font-medium text-[#78dfd0]">
                      Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAcknowledgeAlert(alert.id);
                      }}
                      className="whitespace-nowrap rounded-lg bg-[#f9c3ca] px-4 py-2 text-[13px] font-semibold text-[#2a0f14] transition-colors duration-150 hover:bg-[#ffd6db] focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      Acknowledge
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
