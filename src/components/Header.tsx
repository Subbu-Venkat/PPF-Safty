import { Check, FileBarChart2, Pause, Play, ShieldAlert } from 'lucide-react';
import { TabId } from '../types';

interface HeaderProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  openAlertsCount: number;
  onAcknowledgeAll: () => void;
  onGenerateAudit: () => void;
  feedsPaused: boolean;
  onTogglePauseFeeds: () => void;
}

const NAV_ITEMS: { id: TabId; label: string }[] = [
  { id: 'live', label: 'Live Monitoring' },
  { id: 'alerts', label: 'Instant Alerts' },
  { id: 'analytics', label: 'Compliance Analytics' },
  { id: 'architecture', label: 'Architecture' },
];

export function Header({
  activeTab,
  onTabChange,
  openAlertsCount,
  onAcknowledgeAll,
  onGenerateAudit,
  feedsPaused,
  onTogglePauseFeeds,
}: HeaderProps) {
  const isArch = activeTab === 'architecture';

  return (
    <header className="sticky top-0 z-30 border-b border-[#25272b] bg-[#141517]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:flex-nowrap lg:gap-6">
        {/* Brand lockup */}
        <div className="flex min-w-0 items-center gap-3 shrink-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#d82b4f] text-white shadow-sm">
            <ShieldAlert className="h-5 w-5" strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight text-[#f3f4f6]">
                SentinelSite
              </span>
              <span
                className={`hidden whitespace-nowrap rounded border px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider sm:inline-block ${
                  isArch
                    ? 'border-[#2f3d3b] bg-[#1c2423] text-[#8fd9ce]'
                    : 'border-[#34363c] bg-[#222327] text-[#d2d4da]'
                }`}
              >
                {isArch ? 'ARCH SPEC v2.4' : 'PLANT B • PPE MONITOR'}
              </span>
            </div>
            <p className="hidden truncate text-[11px] text-[#9a9da3] md:block">
              {isArch
                ? 'Python Telemetry, MCP Streaming & Safety Regulation RAG Guide'
                : 'Real-time Computer Vision PPE Compliance & Hazard Telemetry'}
            </p>
          </div>
        </div>

        {/* Segmented navigation */}
        <nav
          aria-label="Primary navigation"
          className={`order-3 flex w-full items-center justify-center overflow-x-auto rounded-lg border border-[#2c2f34] bg-[#1a1b1f] p-1 lg:order-2 lg:w-auto ${
            isArch ? 'lg:ml-auto' : ''
          }`}
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 sm:flex-none sm:px-3.5 sm:text-[13px] ${
                  isActive
                    ? 'bg-[#0a8775] text-white shadow-sm'
                    : 'text-[#c9ccd1] hover:bg-[#25272d] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right telemetry indicator & contextual action (hidden on Architecture view to match spec layout) */}
        {!isArch && (
          <div className="order-2 flex items-center gap-3 shrink-0 lg:order-3">
            <div
              className="hidden items-center gap-2 whitespace-nowrap rounded-full border border-[#2e3036] bg-[#1a1c20] px-3.5 py-1.5 font-mono text-[11px] font-medium tracking-wide text-[#d4d6dc] xl:flex"
              aria-live="polite"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  feedsPaused ? 'bg-[#f3a6b0]' : 'bg-[#78dfd0]'
                }`}
                aria-hidden="true"
              />
              <span className="tabular-nums">
                {feedsPaused ? '8 FEEDS PAUSED • 0 FPS' : '8 FEEDS LIVE • 30 FPS'}
              </span>
            </div>

            {activeTab === 'alerts' && (
              <button
                type="button"
                onClick={onAcknowledgeAll}
                disabled={openAlertsCount === 0}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#c92246] px-4 py-2 text-[13px] font-semibold text-white transition-colors duration-150 hover:bg-[#de2c52] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Check className="h-4 w-4" strokeWidth={2.5} />
                <span>Acknowledge All</span>
              </button>
            )}

            {activeTab === 'analytics' && (
              <button
                type="button"
                onClick={onGenerateAudit}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#0a8775] px-4 py-2 text-[13px] font-semibold text-white transition-colors duration-150 hover:bg-[#0d9c87] focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <FileBarChart2 className="h-4 w-4" strokeWidth={2} />
                <span>Generate Audit</span>
              </button>
            )}

            {activeTab === 'live' && (
              <button
                type="button"
                onClick={onTogglePauseFeeds}
                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-[13px] font-semibold text-white transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  feedsPaused
                    ? 'bg-[#c92246] hover:bg-[#de2c52]'
                    : 'bg-[#0a8775] hover:bg-[#0d9c87]'
                }`}
              >
                {feedsPaused ? (
                  <>
                    <Play className="h-4 w-4" strokeWidth={2} />
                    <span>Resume Feeds</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-4 w-4" strokeWidth={2} />
                    <span>Pause Feeds</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
