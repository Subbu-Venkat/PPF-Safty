import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BadgeCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { COMPLIANCE_TRENDS, SHIFT_SCORES } from '../data/telemetryData';
import { SafetyAlert, ShiftScoreRow, TimeframeId, ZoneName } from '../types';

interface ComplianceAnalyticsViewProps {
  alerts: SafetyAlert[];
  timeframe: TimeframeId;
  onTimeframeChange: (tf: TimeframeId) => void;
  onSelectZone: (zone: ZoneName) => void;
}

type SortKey = 'team' | 'zone' | 'safetyScore' | 'openAlerts';

const TIMEFRAME_OPTIONS: { id: TimeframeId; label: string }[] = [
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: '90d', label: '90 Days' },
];

export function ComplianceAnalyticsView({
  alerts,
  timeframe,
  onTimeframeChange,
  onSelectZone,
}: ComplianceAnalyticsViewProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);
  const [showHardHat, setShowHardHat] = useState(true);
  const [showHighVis, setShowHighVis] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey>('team');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const trendData = COMPLIANCE_TRENDS[timeframe];

  // Dynamic open alerts per zone linked to live alert state
  const rowsWithLiveAlerts = useMemo(() => {
    return SHIFT_SCORES.map((row: ShiftScoreRow) => {
      const liveZoneOpen = alerts.filter(
        (a) => a.zone === row.zone && a.severity !== 'resolved'
      ).length;
      const openAlerts = row.baseOpenOffset + liveZoneOpen;
      const status: 'REVIEW' | 'COMPLIANT' | 'EXEMPLARY' =
        row.safetyScore >= 97.0 && openAlerts === 0
          ? 'EXEMPLARY'
          : openAlerts >= 2 || row.safetyScore < 92.0
            ? 'REVIEW'
            : 'COMPLIANT';
      return { ...row, openAlerts, status };
    });
  }, [alerts]);

  const sortedRows = useMemo(() => {
    const copy = [...rowsWithLiveAlerts];
    copy.sort((a, b) => {
      const factor = sortDir === 'asc' ? 1 : -1;
      if (sortKey === 'safetyScore') return (a.safetyScore - b.safetyScore) * factor;
      if (sortKey === 'openAlerts') return (a.openAlerts - b.openAlerts) * factor;
      return a[sortKey].localeCompare(b[sortKey]) * factor;
    });
    return copy;
  }, [rowsWithLiveAlerts, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'safetyScore' || key === 'openAlerts' ? 'desc' : 'asc');
    }
  };

  // Dynamic 30-day compliance slight bump as open alerts get resolved
  const resolvedCount = alerts.filter((a) => a.severity === 'resolved').length - 1;
  const complianceDisplay = (94.2 + Math.max(0, resolvedCount) * 0.2).toFixed(1);

  // SVG Chart Geometry
  const viewWidth = 1000;
  const viewHeight = 260;
  const padLeft = 108;
  const padRight = 108;
  const padTop = 36;
  const padBottom = 42;
  const plotW = viewWidth - padLeft - padRight;
  const plotH = viewHeight - padTop - padBottom;
  const yMin = 75;
  const yMax = 104;

  const getX = (idx: number) =>
    padLeft + (trendData.length === 1 ? plotW / 2 : (idx / (trendData.length - 1)) * plotW);
  const getY = (val: number) => padTop + ((yMax - val) / (yMax - yMin)) * plotH;

  const buildPolyline = (values: number[]) =>
    values.map((v, i) => `${getX(i).toFixed(1)},${getY(v).toFixed(1)}`).join(' ');

  const hardHatPoints = buildPolyline(trendData.map((d) => d.hardHat));
  const highVisPoints = buildPolyline(trendData.map((d) => d.highVis));
  const hoveredDatum = hoveredIndex !== null ? trendData[hoveredIndex] : null;

  return (
    <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-6 sm:px-6">
      {/* 4-column KPI strip */}
      <section aria-label="Compliance metrics summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-medium text-[#e2e4e9]">30-Day Compliance</p>
            <TrendingUp className="h-4 w-4 shrink-0 text-[#78dfd0]" strokeWidth={2} />
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
            <span className="tabular-nums text-[26px] font-semibold leading-none tracking-tight text-[#f3f4f6]">
              {complianceDisplay}%
            </span>
            <span className="font-mono text-[12px] font-medium text-[#78dfd0]">
              +2.8% MoM
            </span>
          </div>
        </article>

        <article className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-medium text-[#e2e4e9]">Zero-Incident Streak</p>
            <BadgeCheck className="h-4 w-4 shrink-0 text-[#78dfd0]" strokeWidth={2} />
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
            <span className="tabular-nums text-[26px] font-semibold leading-none tracking-tight text-[#f3f4f6]">
              14 Days
            </span>
            <span className="font-mono text-[12px] text-[#c5c7cd]">
              Plant B Record: 21d
            </span>
          </div>
        </article>

        <article className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-medium text-[#e2e4e9]">Workers Monitored</p>
            <Users className="h-4 w-4 shrink-0 text-[#78dfd0]" strokeWidth={2} />
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
            <span className="tabular-nums text-[26px] font-semibold leading-none tracking-tight text-[#f3f4f6]">
              148
            </span>
            <span className="font-mono text-[12px] font-medium text-[#78dfd0]">
              3 Active Shifts
            </span>
          </div>
        </article>

        <article className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-medium text-[#e2e4e9]">PPE Audit Grade</p>
            <Award className="h-4 w-4 shrink-0 text-[#78dfd0]" strokeWidth={2} />
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
            <span className="text-[26px] font-semibold leading-none tracking-tight text-[#78dfd0]">
              Grade A-
            </span>
            <span className="font-mono text-[12px] text-[#c5c7cd]">
              OSHA Ready
            </span>
          </div>
        </article>
      </section>

      {/* PPE Compliance Trend chart card */}
      <section
        aria-label="PPE Compliance Trend"
        className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5 sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h2 className="text-[18px] font-semibold tracking-tight text-[#f3f4f6]">
              PPE Compliance Trend
            </h2>
            <p className="mt-1 text-[13px] text-[#c1c4cb]">
              Daily adherence rates across Hard Hats, High-Vis Vests, and Overall Plant Score.
            </p>
          </div>

          <div
            className="inline-flex shrink-0 items-center rounded-lg border border-[#2c2f34] bg-[#202226] p-1"
            role="tablist"
            aria-label="Compliance trend timeframe"
          >
            {TIMEFRAME_OPTIONS.map((opt) => {
              const active = timeframe === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    onTimeframeChange(opt.id);
                    setHoveredIndex(null);
                  }}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                    active
                      ? 'bg-[#0a8775] text-white'
                      : 'text-[#c9ccd1] hover:bg-[#2a2d33] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Recessed chart canvas */}
        <div className="relative mt-5 rounded-xl border border-[#23252a] bg-[#0c0d0f] px-2 py-4 sm:px-4">
          <svg
            viewBox={`0 0 ${viewWidth} ${viewHeight}`}
            className="h-[220px] w-full select-none sm:h-[260px]"
            role="img"
            aria-label={`Line chart showing Hard Hat and High-Vis Vest PPE compliance over ${timeframe}`}
            onMouseLeave={() => setHoveredIndex(null)}
          >
            {/* Dashed horizontal gridlines */}
            {[100, 90, 80].map((tick) => {
              const y = getY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={viewWidth - padRight}
                    y2={y}
                    stroke="#2b2e33"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={padLeft - 14}
                    y={y + 4}
                    textAnchor="end"
                    fill="#c8cbd1"
                    className="font-mono text-[11px] tabular-nums"
                  >
                    {tick}%
                  </text>
                </g>
              );
            })}

            {/* Hard Hats / Overall line */}
            {showHardHat && (
              <polyline
                fill="none"
                stroke="#78dfd0"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={hardHatPoints}
              />
            )}

            {/* High-Vis Vests line */}
            {showHighVis && (
              <polyline
                fill="none"
                stroke="#f5bac3"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={highVisPoints}
              />
            )}

            {/* Interactive vertical crosshair and active markers */}
            {hoveredIndex !== null && (
              <g>
                <line
                  x1={getX(hoveredIndex)}
                  y1={padTop - 8}
                  x2={getX(hoveredIndex)}
                  y2={viewHeight - padBottom + 4}
                  stroke="#3b3f47"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                {showHardHat && (
                  <circle
                    cx={getX(hoveredIndex)}
                    cy={getY(trendData[hoveredIndex].hardHat)}
                    r="5.5"
                    fill="#78dfd0"
                    stroke="#0c0d0f"
                    strokeWidth="2"
                  />
                )}
                {showHighVis && (
                  <circle
                    cx={getX(hoveredIndex)}
                    cy={getY(trendData[hoveredIndex].highVis)}
                    r="5.5"
                    fill="#f5bac3"
                    stroke="#0c0d0f"
                    strokeWidth="2"
                  />
                )}
              </g>
            )}

            {/* X-axis tick labels */}
            {trendData.map((pt, i) => (
              <text
                key={pt.label}
                x={getX(i)}
                y={viewHeight - 14}
                textAnchor="middle"
                fill={hoveredIndex === i ? '#f3f4f6' : '#858a94'}
                className="font-mono text-[10px] transition-colors"
              >
                {pt.label}
              </text>
            ))}

            {/* Invisible hover capture bands */}
            {trendData.map((pt, i) => {
              const bandW = plotW / Math.max(1, trendData.length - 1);
              return (
                <rect
                  key={`hit-${pt.label}`}
                  x={getX(i) - bandW / 2}
                  y={0}
                  width={bandW}
                  height={viewHeight}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoveredIndex(i)}
                  onFocus={() => setHoveredIndex(i)}
                />
              );
            })}
          </svg>

          {/* Hover Tooltip */}
          {hoveredDatum && hoveredIndex !== null && (
            <div
              className="pointer-events-none absolute top-4 z-10 w-52 rounded-lg border border-[#343840] bg-[#181a1f]/95 p-3 shadow-xl backdrop-blur"
              style={{
                left: hoveredIndex > 4 ? 'auto' : `clamp(16px, ${(hoveredIndex / (trendData.length - 1)) * 70 + 12}%, calc(100% - 224px))`,
                right: hoveredIndex > 4 ? '20px' : 'auto',
              }}
            >
              <p className="font-mono text-[11px] font-medium text-[#b5b8c0]">
                {hoveredDatum.fullDate}
              </p>
              <div className="mt-2 space-y-1 text-[12px]">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[#d4d6dc]">
                    <span className="h-2 w-2 rounded-full bg-[#78dfd0]" />
                    Hard Hats
                  </span>
                  <span className="tabular-nums font-mono font-medium text-[#78dfd0]">
                    {hoveredDatum.hardHat.toFixed(1)}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[#d4d6dc]">
                    <span className="h-2 w-2 rounded-full bg-[#f5bac3]" />
                    High-Vis Vests
                  </span>
                  <span className="tabular-nums font-mono font-medium text-[#f5bac3]">
                    {hoveredDatum.highVis.toFixed(1)}%
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between border-t border-[#2c2f36] pt-1.5 text-[#c8cbd1]">
                  <span>Overall Score</span>
                  <span className="tabular-nums font-mono font-semibold text-white">
                    {hoveredDatum.overall.toFixed(1)}%
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#9fa3ab]">
                  <span>Flagged Events</span>
                  <span className="tabular-nums font-mono">{hoveredDatum.violations}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Interactive series toggles */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setShowHardHat((v) => (v && !showHighVis ? v : !v))}
              className={`inline-flex items-center gap-2 text-[12px] font-medium transition-opacity ${
                showHardHat ? 'text-[#e2e4e9] opacity-100' : 'text-[#8c9099] opacity-50'
              }`}
            >
              <span className="h-2 w-4 rounded-full bg-[#78dfd0]" />
              <span>Hard Hats &amp; Overall</span>
            </button>
            <button
              type="button"
              onClick={() => setShowHighVis((v) => (v && !showHardHat ? v : !v))}
              className={`inline-flex items-center gap-2 text-[12px] font-medium transition-opacity ${
                showHighVis ? 'text-[#e2e4e9] opacity-100' : 'text-[#8c9099] opacity-50'
              }`}
            >
              <span className="h-2 w-4 rounded-full bg-[#f5bac3]" />
              <span>High-Vis Vests &amp; Eye Protection</span>
            </button>
          </div>
          <p className="font-mono text-[11px] text-[#9a9da5]">
            Hover chart to inspect daily breakdown
          </p>
        </div>
      </section>

      {/* Interactive Column Charts Row */}
      <section
        aria-label="Violation and zone compliance column charts"
        className="grid grid-cols-1 gap-6 lg:grid-cols-2"
      >
        {/* Column Chart 1: Flagged vs Resolved Events */}
        <article className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold tracking-tight text-[#f3f4f6]">
                Violations &amp; Resolutions
              </h2>
              <p className="mt-1 text-[12.5px] text-[#b4b7be]">
                Flagged incidents vs verified clearances across {timeframe.toUpperCase()}.
              </p>
            </div>
            <div className="flex items-center gap-3 font-mono text-[10.5px] text-[#cfd2d8]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#f3a6b0]" />
                Flagged
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#78dfd0]" />
                Resolved
              </span>
            </div>
          </div>

          <div className="relative mt-4 rounded-xl border border-[#23252a] bg-[#0c0d0f] px-3 py-4">
            {(() => {
              const maxBarVal = Math.max(
                8,
                ...trendData.map((d) => Math.max(d.violations, Math.round(d.violations * 0.92 + 1)))
              );
              const chartW = 480;
              const chartH = 210;
              const pL = 36;
              const pR = 14;
              const pT = 20;
              const pB = 34;
              const innerW = chartW - pL - pR;
              const innerH = chartH - pT - pB;
              const groupW = innerW / trendData.length;
              const barW = Math.min(18, groupW * 0.3);

              return (
                <>
                  <svg
                    viewBox={`0 0 ${chartW} ${chartH}`}
                    className="h-[200px] w-full select-none"
                    role="img"
                    aria-label="Column chart comparing flagged violations and resolved events"
                    onMouseLeave={() => setHoveredBarIndex(null)}
                  >
                    {[0, 0.5, 1].map((ratio) => {
                      const val = Math.round(maxBarVal * ratio);
                      const y = pT + innerH * (1 - ratio);
                      return (
                        <g key={ratio}>
                          <line
                            x1={pL}
                            y1={y}
                            x2={chartW - pR}
                            y2={y}
                            stroke="#262930"
                            strokeDasharray="3 4"
                          />
                          <text
                            x={pL - 8}
                            y={y + 4}
                            textAnchor="end"
                            fill="#9a9fa8"
                            className="font-mono text-[10px] tabular-nums"
                          >
                            {val}
                          </text>
                        </g>
                      );
                    })}

                    {trendData.map((pt, idx) => {
                      const cx = pL + groupW * idx + groupW / 2;
                      const flagged = pt.violations;
                      const resolved = Math.max(0, Math.round(flagged * 0.92));
                      const hFlag = (flagged / maxBarVal) * innerH;
                      const hRes = (resolved / maxBarVal) * innerH;
                      const isActive = hoveredBarIndex === idx;

                      return (
                        <g
                          key={pt.label}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredBarIndex(idx)}
                        >
                          <rect
                            x={cx - groupW / 2}
                            y={pT}
                            width={groupW}
                            height={innerH + pB}
                            fill={isActive ? 'rgba(255,255,255,0.03)' : 'transparent'}
                          />
                          <rect
                            x={cx - barW - 2}
                            y={pT + innerH - hFlag}
                            width={barW}
                            height={Math.max(4, hFlag)}
                            rx="3"
                            fill="#f3a6b0"
                            opacity={hoveredBarIndex === null || isActive ? 0.95 : 0.45}
                          />
                          <rect
                            x={cx + 2}
                            y={pT + innerH - hRes}
                            width={barW}
                            height={Math.max(4, hRes)}
                            rx="3"
                            fill="#78dfd0"
                            opacity={hoveredBarIndex === null || isActive ? 0.95 : 0.45}
                          />
                          <text
                            x={cx}
                            y={chartH - 12}
                            textAnchor="middle"
                            fill={isActive ? '#ffffff' : '#969ba5'}
                            className="font-mono text-[9.5px]"
                          >
                            {pt.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  {hoveredBarIndex !== null && (
                    <div className="mt-2 flex items-center justify-between border-t border-[#202329] px-2 pt-2 font-mono text-[11px] text-[#cfd2d8]">
                      <span>{trendData[hoveredBarIndex].fullDate}</span>
                      <span>
                        <strong className="text-[#f3a6b0]">
                          {trendData[hoveredBarIndex].violations} flagged
                        </strong>{' '}
                        ·{' '}
                        <strong className="text-[#78dfd0]">
                          {Math.max(0, Math.round(trendData[hoveredBarIndex].violations * 0.92))} resolved
                        </strong>
                      </span>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </article>

        {/* Column Chart 2: Zone Safety Score vs 95% Target */}
        <article className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold tracking-tight text-[#f3f4f6]">
                Zone Compliance Columns
              </h2>
              <p className="mt-1 text-[12.5px] text-[#b4b7be]">
                Click any zone column to inspect its live camera feeds.
              </p>
            </div>
            <span className="font-mono text-[10.5px] text-[#78dfd0]">
              TARGET: 95.0%
            </span>
          </div>

          <div className="mt-4 rounded-xl border border-[#23252a] bg-[#0c0d0f] px-3 py-4">
            <svg
              viewBox="0 0 480 210"
              className="h-[200px] w-full select-none"
              role="img"
              aria-label="Column chart of safety score by plant zone"
            >
              {[85, 90, 95, 100].map((tick) => {
                const y = 20 + ((102 - tick) / (102 - 84)) * 156;
                const isTarget = tick === 95;
                return (
                  <g key={tick}>
                    <line
                      x1="40"
                      y1={y}
                      x2="466"
                      y2={y}
                      stroke={isTarget ? '#78dfd0' : '#262930'}
                      strokeWidth={isTarget ? '1.3' : '1'}
                      strokeDasharray={isTarget ? '5 4' : '3 4'}
                      opacity={isTarget ? 0.75 : 1}
                    />
                    <text
                      x="32"
                      y={y + 4}
                      textAnchor="end"
                      fill={isTarget ? '#78dfd0' : '#9a9fa8'}
                      className="font-mono text-[10px] tabular-nums"
                    >
                      {tick}%
                    </text>
                  </g>
                );
              })}

              {rowsWithLiveAlerts.map((row, idx) => {
                const slotW = 426 / rowsWithLiveAlerts.length;
                const cx = 40 + slotW * idx + slotW / 2;
                const barW = 44;
                const barH = ((row.safetyScore - 84) / (102 - 84)) * 156;
                const y = 176 - barH;
                const isReview = row.status === 'REVIEW';
                const shortZone = row.zone.replace('Warehouse ', 'W. ').replace('Assembly ', 'Assy ');

                return (
                  <g
                    key={row.id}
                    className="cursor-pointer transition-opacity hover:opacity-85"
                    onClick={() => onSelectZone(row.zone)}
                  >
                    <rect
                      x={cx - barW / 2}
                      y={y}
                      width={barW}
                      height={barH}
                      rx="5"
                      fill={isReview ? '#d6284d' : '#0a8775'}
                    />
                    <text
                      x={cx}
                      y={y - 7}
                      textAnchor="middle"
                      fill={isReview ? '#f3a6b0' : '#78dfd0'}
                      className="font-mono text-[10.5px] font-semibold tabular-nums"
                    >
                      {row.safetyScore.toFixed(1)}%
                    </text>
                    <text
                      x={cx}
                      y={196}
                      textAnchor="middle"
                      fill="#c5c8d0"
                      className="font-mono text-[10px]"
                    >
                      {shortZone}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </article>
      </section>

      {/* Shift & Team Safety Scores table */}
      <section
        aria-label="Shift and Team Safety Scores"
        className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
          <h2 className="text-[18px] font-semibold tracking-tight text-[#f3f4f6]">
            Shift &amp; Team Safety Scores
          </h2>
          <span className="font-mono text-[11px] font-medium tracking-wider text-[#78dfd0]">
            UPDATED HOURLY
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#282a2f] text-[12px] font-medium text-[#b9bcc3]">
                <th className="py-3 pr-4">
                  <button
                    type="button"
                    onClick={() => handleSort('team')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    <span>Team / Shift</span>
                    {sortKey === 'team' &&
                      (sortDir === 'asc' ? (
                        <ArrowUp className="h-3 w-3 text-[#78dfd0]" />
                      ) : (
                        <ArrowDown className="h-3 w-3 text-[#78dfd0]" />
                      ))}
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('zone')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    <span>Zone</span>
                    {sortKey === 'zone' &&
                      (sortDir === 'asc' ? (
                        <ArrowUp className="h-3 w-3 text-[#78dfd0]" />
                      ) : (
                        <ArrowDown className="h-3 w-3 text-[#78dfd0]" />
                      ))}
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('safetyScore')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    <span>Safety Score</span>
                    {sortKey === 'safetyScore' &&
                      (sortDir === 'asc' ? (
                        <ArrowUp className="h-3 w-3 text-[#78dfd0]" />
                      ) : (
                        <ArrowDown className="h-3 w-3 text-[#78dfd0]" />
                      ))}
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('openAlerts')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    <span>Open Alerts</span>
                    {sortKey === 'openAlerts' &&
                      (sortDir === 'asc' ? (
                        <ArrowUp className="h-3 w-3 text-[#78dfd0]" />
                      ) : (
                        <ArrowDown className="h-3 w-3 text-[#78dfd0]" />
                      ))}
                  </button>
                </th>
                <th className="py-3 pl-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#25272c]">
              {sortedRows.map((row) => {
                const isReview = row.status === 'REVIEW';
                return (
                  <tr
                    key={row.id}
                    onClick={() => onSelectZone(row.zone)}
                    className="cursor-pointer transition-colors hover:bg-[#202227]"
                    title={`Inspect live feed for ${row.zone}`}
                  >
                    <td className="py-4 pr-4 text-[14px] font-medium text-[#e6e8ec]">
                      {row.team}
                    </td>
                    <td className="py-4 px-4 font-mono text-[13px] text-[#c7c9d0]">
                      {row.zone}
                    </td>
                    <td
                      className={`tabular-nums py-4 px-4 font-mono text-[13px] font-semibold ${
                        isReview ? 'text-[#f3a6b0]' : 'text-[#78dfd0]'
                      }`}
                    >
                      {row.safetyScore.toFixed(1)}%
                    </td>
                    <td className="tabular-nums py-4 px-4 font-mono text-[13px] text-[#e6e8ec]">
                      {row.openAlerts}
                    </td>
                    <td className="py-4 pl-4 text-right">
                      <span
                        className={`inline-flex items-center justify-center rounded px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase ${
                          isReview
                            ? 'bg-[#b31e3f] text-white'
                            : 'bg-[#0a7f6f] text-white'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
