import { CameraFeed, SafetyAlert } from '../types';

interface CameraFeedCanvasProps {
  feed: CameraFeed;
  activeAlert?: SafetyAlert | null;
  showBoxes?: boolean;
  showZones?: boolean;
  showConfidence?: boolean;
  paused?: boolean;
  compact?: boolean;
  clockText: string;
}

export function CameraFeedCanvas({
  feed,
  activeAlert,
  showBoxes = true,
  showZones = true,
  showConfidence = true,
  paused = false,
  compact = false,
  clockText,
}: CameraFeedCanvasProps) {
  const hasCritical = activeAlert?.severity === 'critical';
  const hasWarning = activeAlert?.severity === 'warning';
  const strokeAccent = hasCritical ? '#f43f5e' : hasWarning ? '#f3b1ba' : '#78dfd0';

  const renderScene = () => {
    switch (feed.sceneType) {
      case 'warehouse':
        return (
          <g>
            {/* Perspective warehouse aisle floor & racks */}
            <polygon points="0,300 220,130 420,130 640,300" fill="#14171a" />
            <polygon points="0,0 185,120 185,205 0,340" fill="#191c20" stroke="#282d34" strokeWidth="1" />
            <polygon points="640,0 455,120 455,205 640,340" fill="#191c20" stroke="#282d34" strokeWidth="1" />
            {/* Left rack shelves */}
            {[45, 95, 145].map((y, idx) => (
              <g key={`lr-${idx}`}>
                <line x1="0" y1={y * 1.45} x2="185" y2={115 + idx * 24} stroke="#313740" strokeWidth="2.5" />
                <rect x={28 + idx * 24} y={y * 1.1} width="54" height="32" rx="2" fill="#232830" stroke="#343b46" />
              </g>
            ))}
            {/* Right rack shelves */}
            {[45, 95, 145].map((y, idx) => (
              <g key={`rr-${idx}`}>
                <line x1="640" y1={y * 1.45} x2="455" y2={115 + idx * 24} stroke="#313740" strokeWidth="2.5" />
                <rect x={558 - idx * 24} y={y * 1.1} width="54" height="32" rx="2" fill="#232830" stroke="#343b46" />
              </g>
            ))}
            {/* Aisle safety stripes */}
            {showZones && (
              <>
                <line x1="150" y1="360" x2="265" y2="145" stroke="#c89e3c" strokeWidth="2" strokeDasharray="8 6" opacity="0.7" />
                <line x1="490" y1="360" x2="375" y2="145" stroke="#c89e3c" strokeWidth="2" strokeDasharray="8 6" opacity="0.7" />
              </>
            )}
            {/* Worker #1 (compliant) */}
            <g transform="translate(382,168)">
              <circle cx="0" cy="0" r="8" fill="#4b5563" />
              <path d="M-8,-2 C-8,-12 8,-12 8,-2 Z" fill="#e5b842" />
              <rect x="-11" y="10" width="22" height="36" rx="4" fill="#3a6a66" />
              <rect x="-9" y="16" width="18" height="4" fill="#78dfd0" opacity="0.85" />
              <rect x="-9" y="46" width="7" height="28" rx="2" fill="#2c323b" />
              <rect x="2" y="46" width="7" height="28" rx="2" fill="#2c323b" />
            </g>
            {showBoxes && (
              <g>
                <rect x="358" y="152" width="48" height="96" rx="2" fill="rgba(120,223,208,0.06)" stroke="#78dfd0" strokeWidth="1.6" />
                {showConfidence && (
                  <g>
                    <rect x="358" y="134" width="84" height="17" rx="2" fill="#0a7f6f" />
                    <text x="363" y="146" fill="#ffffff" className="font-mono text-[9.5px] font-medium">
                      OP-201 OK 98%
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* Worker #2 (target of Missing Hard Hat alert) */}
            <g transform="translate(262,188)">
              <circle cx="0" cy="0" r="10.5" fill="#7f6f6a" />
              {!hasCritical && <path d="M-11,-3 C-11,-15 11,-15 11,-3 Z" fill="#e5b842" />}
              <rect x="-14" y="12" width="28" height="44" rx="5" fill="#3a6a66" />
              <rect x="-12" y="20" width="24" height="5" fill="#78dfd0" opacity="0.85" />
              <rect x="-12" y="56" width="9" height="36" rx="2" fill="#2c323b" />
              <rect x="3" y="56" width="9" height="36" rx="2" fill="#2c323b" />
            </g>
            {showBoxes && (
              <g>
                <rect
                  x="232"
                  y="168"
                  width="60"
                  height="122"
                  rx="2"
                  fill={hasCritical ? 'rgba(214,40,77,0.12)' : 'rgba(120,223,208,0.06)'}
                  stroke={hasCritical ? '#f43f5e' : '#78dfd0'}
                  strokeWidth={hasCritical ? '2.2' : '1.6'}
                />
                {showConfidence && (
                  <g>
                    <rect
                      x="232"
                      y="149"
                      width={hasCritical ? '132' : '92'}
                      height="18"
                      rx="2"
                      fill={hasCritical ? '#c92246' : '#0a7f6f'}
                    />
                    <text x="237" y="161.5" fill="#ffffff" className="font-mono text-[9.5px] font-semibold">
                      {hasCritical ? 'NO HARD HAT · 96.0%' : 'OP-204 VERIFIED'}
                    </text>
                  </g>
                )}
              </g>
            )}
          </g>
        );

      case 'crane':
        return (
          <g>
            {/* Concrete bay floor */}
            <rect x="0" y="125" width="640" height="235" fill="#131619" />
            {/* Overhead gantry beam */}
            <rect x="0" y="28" width="640" height="18" fill="#272c34" stroke="#3a414c" />
            <line x1="320" y1="46" x2="320" y2="112" stroke="#858c96" strokeWidth="2.5" />
            {/* Suspended steel load */}
            <rect x="240" y="112" width="160" height="44" rx="3" fill="#2a2f38" stroke="#535c6b" strokeWidth="1.5" />
            <line x1="255" y1="112" x2="320" y2="86" stroke="#9aa2ad" strokeWidth="1.8" />
            <line x1="385" y1="112" x2="320" y2="86" stroke="#9aa2ad" strokeWidth="1.8" />
            {/* Exclusion Zone Floor Perimeter */}
            {showZones && (
              <g>
                <polygon
                  points="130,305 215,180 425,180 510,305"
                  fill={hasCritical ? 'rgba(214,40,77,0.14)' : 'rgba(120,223,208,0.06)'}
                  stroke={hasCritical ? '#f43f5e' : '#78dfd0'}
                  strokeWidth="2"
                  strokeDasharray="10 6"
                />
                <text
                  x="320"
                  y="292"
                  textAnchor="middle"
                  fill={hasCritical ? '#f9c3ca' : '#78dfd0'}
                  className="font-mono text-[10px] tracking-widest"
                >
                  ACTIVE HOIST EXCLUSION ZONE
                </text>
              </g>
            )}
            {/* Breaching rigger inside perimeter */}
            <g transform={hasCritical ? 'translate(285,205)' : 'translate(120,205)'}>
              <circle cx="0" cy="0" r="8.5" fill="#706866" />
              <path d="M-9,-2 C-9,-12 9,-12 9,-2 Z" fill="#e5b842" />
              <rect x="-11" y="10" width="22" height="36" rx="4" fill="#3a6a66" />
              <rect x="-9" y="46" width="7" height="28" rx="2" fill="#2c323b" />
              <rect x="2" y="46" width="7" height="28" rx="2" fill="#2c323b" />
            </g>
            {showBoxes && (
              <g>
                <rect
                  x={hasCritical ? '262' : '97'}
                  y="186"
                  width="46"
                  height="98"
                  rx="2"
                  fill={hasCritical ? 'rgba(214,40,77,0.12)' : 'rgba(120,223,208,0.06)'}
                  stroke={hasCritical ? '#f43f5e' : '#78dfd0'}
                  strokeWidth="2"
                />
                {showConfidence && (
                  <g>
                    <rect
                      x={hasCritical ? '262' : '97'}
                      y="167"
                      width={hasCritical ? '138' : '92'}
                      height="18"
                      rx="2"
                      fill={hasCritical ? '#c92246' : '#0a7f6f'}
                    />
                    <text
                      x={hasCritical ? '267' : '102'}
                      y="179.5"
                      fill="#ffffff"
                      className="font-mono text-[9.5px] font-semibold"
                    >
                      {hasCritical ? 'ZONE BREACH · 98.4%' : 'SAFE PERIMETER'}
                    </text>
                  </g>
                )}
              </g>
            )}
          </g>
        );

      case 'loading':
        return (
          <g>
            <rect x="0" y="120" width="640" height="240" fill="#131618" />
            {/* Loading dock doors */}
            {[80, 260, 440].map((x) => (
              <rect key={x} x={x} y="30" width="120" height="90" fill="#1d2126" stroke="#30363f" />
            ))}
            {/* Yellow pedestrian safety lane */}
            {showZones && (
              <g>
                <polygon points="0,248 640,220 640,256 0,290" fill="rgba(200,158,60,0.11)" stroke="#c89e3c" strokeWidth="1.5" strokeDasharray="8 6" />
                <text x="16" y="274" fill="#d9b456" className="font-mono text-[9.5px] tracking-wider">
                  PEDESTRIAN LANE
                </text>
              </g>
            )}
            {/* Forklift #03 silhouette */}
            <g transform="translate(365,160)">
              <rect x="0" y="18" width="96" height="58" rx="6" fill="#3a3326" stroke="#786843" strokeWidth="1.5" />
              <rect x="18" y="-12" width="52" height="32" rx="3" fill="none" stroke="#85744a" strokeWidth="3" />
              <rect x="-12" y="-8" width="7" height="90" fill="#525a66" />
              <rect x="-56" y="72" width="44" height="5" fill="#707884" />
              <circle cx="16" cy="80" r="14" fill="#181b1f" stroke="#454c57" strokeWidth="3" />
              <circle cx="80" cy="80" r="14" fill="#181b1f" stroke="#454c57" strokeWidth="3" />
              <circle cx="44" cy="-16" r="4" fill="#f3b1ba" />
            </g>
            {/* Proximity buffer arc */}
            {showZones && (
              <ellipse
                cx="315"
                cy="242"
                rx="98"
                ry="32"
                fill={hasWarning ? 'rgba(243,177,186,0.08)' : 'rgba(120,223,208,0.05)'}
                stroke={hasWarning ? '#f3b1ba' : '#78dfd0'}
                strokeWidth="1.6"
                strokeDasharray="6 5"
              />
            )}
            {/* Pedestrian */}
            <g transform="translate(232,190)">
              <circle cx="0" cy="0" r="8" fill="#6f6664" />
              <path d="M-8,-2 C-8,-11 8,-11 8,-2 Z" fill="#e5b842" />
              <rect x="-10" y="10" width="20" height="34" rx="4" fill="#3a6a66" />
              <rect x="-8" y="44" width="6" height="24" rx="2" fill="#2c323b" />
              <rect x="2" y="44" width="6" height="24" rx="2" fill="#2c323b" />
            </g>
            {showBoxes && (
              <g>
                <rect
                  x="208"
                  y="174"
                  width="48"
                  height="92"
                  rx="2"
                  fill={hasWarning ? 'rgba(243,177,186,0.08)' : 'rgba(120,223,208,0.05)'}
                  stroke={hasWarning ? '#f3b1ba' : '#78dfd0'}
                  strokeWidth="1.8"
                />
                {showConfidence && (
                  <g>
                    <rect
                      x="188"
                      y="155"
                      width={hasWarning ? '138' : '90'}
                      height="17"
                      rx="2"
                      fill={hasWarning ? '#4b3b3e' : '#0a7f6f'}
                    />
                    <text x="194" y="167" fill="#ffffff" className="font-mono text-[9.5px] font-medium">
                      {hasWarning ? 'PROXIMITY <2.0m · 92%' : 'LANE CLEAR'}
                    </text>
                  </g>
                )}
              </g>
            )}
          </g>
        );

      case 'assembly':
      default:
        return (
          <g>
            <rect x="0" y="135" width="640" height="225" fill="#131618" />
            {/* Grinding Station B bench */}
            <rect x="110" y="178" width="420" height="72" rx="4" fill="#1d2228" stroke="#303844" strokeWidth="1.5" />
            <rect x="160" y="148" width="76" height="30" rx="2" fill="#2a303a" stroke="#424c5c" />
            <rect x="380" y="144" width="90" height="34" rx="2" fill="#2a303a" stroke="#424c5c" />
            {/* Operators */}
            <g transform="translate(200,126)">
              <circle cx="0" cy="0" r="8.5" fill="#706866" />
              <path d="M-9,-2 C-9,-12 9,-12 9,-2 Z" fill="#e5b842" />
              <rect x="-11" y="10" width="22" height="42" rx="4" fill="#3a6a66" />
            </g>
            <g transform="translate(422,126)">
              <circle cx="0" cy="0" r="8.5" fill="#706866" />
              <path d="M-9,-2 C-9,-12 9,-12 9,-2 Z" fill="#e5b842" />
              <rect x="-11" y="10" width="22" height="42" rx="4" fill="#3a6a66" />
            </g>
            {showBoxes && (
              <>
                <rect x="176" y="110" width="48" height="74" rx="2" fill="rgba(120,223,208,0.06)" stroke="#78dfd0" strokeWidth="1.6" />
                {showConfidence && (
                  <g>
                    <rect x="176" y="92" width="84" height="17" rx="2" fill="#0a7f6f" />
                    <text x="181" y="104" fill="#ffffff" className="font-mono text-[9.5px] font-medium">
                      OP-405 OK 97%
                    </text>
                  </g>
                )}
                <rect
                  x="398"
                  y="110"
                  width="48"
                  height="74"
                  rx="2"
                  fill={hasWarning ? 'rgba(243,177,186,0.09)' : 'rgba(120,223,208,0.06)'}
                  stroke={hasWarning ? '#f3b1ba' : '#78dfd0'}
                  strokeWidth="1.8"
                />
                {showConfidence && (
                  <g>
                    <rect
                      x="370"
                      y="92"
                      width={hasWarning ? '128' : '90'}
                      height="17"
                      rx="2"
                      fill={hasWarning ? '#4b3b3e' : '#0a7f6f'}
                    />
                    <text x="376" y="104" fill="#ffffff" className="font-mono text-[9.5px] font-medium">
                      {hasWarning ? 'GOGGLES LOW · 62%' : 'OP-412 OK 95%'}
                    </text>
                  </g>
                )}
              </>
            )}
          </g>
        );
    }
  };

  return (
    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg border border-[#24272c] bg-[#0b0d0f]">
      <svg
        viewBox="0 0 640 360"
        className="h-full w-full"
        role="img"
        aria-label={`${feed.id} ${feed.zone} computer vision feed`}
      >
        <defs>
          <pattern id={`grid-${feed.id.replace(/\s+/g, '')}`} width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#181b20" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="640" height="360" fill={`url(#grid-${feed.id.replace(/\s+/g, '')})`} />
        {renderScene()}

        {/* Subtle corner reticle frame */}
        <g stroke={strokeAccent} strokeWidth="2" fill="none" opacity="0.55">
          <path d="M 14 34 L 14 14 L 34 14" />
          <path d="M 606 14 L 626 14 L 626 34" />
          <path d="M 14 326 L 14 346 L 34 346" />
          <path d="M 606 346 L 626 346 L 626 326" />
        </g>
      </svg>

      {/* Subtle animated scan line when live */}
      {!paused && !compact && (
        <div
          className="animate-scan pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-[#78dfd0]/10 to-transparent"
          aria-hidden="true"
        />
      )}

      {/* Top HUD Overlay */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/80 via-black/40 to-transparent px-3 py-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              paused ? 'bg-[#9a9fa8]' : hasCritical ? 'bg-[#f43f5e]' : 'bg-[#78dfd0]'
            }`}
          />
          <span className="font-mono text-[11px] font-semibold tracking-wide text-white">
            {feed.id}
          </span>
          {!compact && (
            <span className="hidden font-mono text-[10px] text-[#c7cbd3] sm:inline">
              • {feed.name}
            </span>
          )}
        </div>
        <span className="tabular-nums font-mono text-[10px] text-[#d5d8de]">
          {paused ? 'PAUSED' : `${feed.fps} FPS`} · {clockText}
        </span>
      </div>

      {/* Bottom HUD Overlay */}
      {!compact && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 via-black/35 to-transparent px-3 py-2">
          <span className="font-mono text-[10px] text-[#cfd2d8]">
            {feed.resolution} · {feed.modelName} · {feed.latencyMs}ms
          </span>
          <span
            className={`font-mono text-[10px] font-semibold ${
              hasCritical ? 'text-[#f9c3ca]' : hasWarning ? 'text-[#f3b1ba]' : 'text-[#78dfd0]'
            }`}
          >
            {hasCritical ? 'VIOLATION ACTIVE' : hasWarning ? 'WARNING ACTIVE' : 'COMPLIANT'}
          </span>
        </div>
      )}
    </div>
  );
}
