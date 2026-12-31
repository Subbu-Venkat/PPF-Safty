import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { TabId } from '../types';

interface ArchitectureViewProps {
  onNavigateTab: (tab: TabId) => void;
}

const INDEX_ITEMS = [
  { id: 'sec-architecture', label: '1. System Architecture' },
  { id: 'sec-telemetry', label: '2. Python Telemetry Pipeline' },
  { id: 'sec-mcp', label: '3. MCP Streaming Server' },
  { id: 'sec-rag', label: '4. Safety Regulation RAG' },
  { id: 'sec-sequence', label: '5. Sequence & Rollout Steps' },
  { id: 'sec-deploy', label: '6. DB, CI/CD & Live Device' },
] as const;

const PYTHON_TELEMETRY_CODE = `async def process_camera_stream(cam_id: str, rtsp_url: str, producer):
    cap = cv2.VideoCapture(rtsp_url)
    while cap.isOpened():
        ok, frame = cap.read()
        if not ok:
            break
        detections = ppe_model.predict(frame, conf=0.75)
        event = build_telemetry_event(cam_id, detections)
        await producer.send_and_wait("ppe-violations-v2", event.model_dump_json().encode())`;

const MCP_SERVER_CODE = `from mcp.server.fastmcp import FastMCP

mcp = FastMCP("sentinelsite-telemetry")

@mcp.resource("sentinelsite://alerts/live")
async def stream_live_alerts() -> str:
    return await kafka_consumer.latest_snapshot(topic="ppe-violations-v2")

@mcp.tool()
async def acknowledge_violation(alert_id: str, supervisor_id: str) -> dict:
    return await audit_store.mark_resolved(alert_id, supervisor_id)`;

const RAG_STAGES = [
  {
    title: '1. Ingest & Chunk',
    description:
      'Split OSHA/ISO PDFs into 512-token semantic clauses with section metadata.',
  },
  {
    title: '2. Hybrid Retrieval',
    description:
      'Dense vector + BM25 keyword search in Qdrant filtered by equipment & zone.',
  },
  {
    title: '3. Grounded Citation',
    description:
      'Synthesize concise supervisor action steps with exact regulation code citations.',
  },
];

const SEQUENCE_STEPS = [
  {
    id: 1,
    label: '1. Publish NO_HARD_HAT',
    latency: '18 ms',
    detail: 'CV Worker publishes JSON detection payload with bbox, zone ID, and 0.96 confidence to Kafka topic ppe-violations-v2.',
  },
  {
    id: 2,
    label: '2. Query OSHA 1910.135',
    latency: '64 ms',
    detail: 'MCP Server invokes hybrid vector/BM25 retrieval over Qdrant for OSHA 29 CFR 1910.135 head-protection remediation guidance.',
  },
  {
    id: 3,
    label: '3. Stream Enriched Alert via SSE',
    latency: '24 ms',
    detail: 'SentinelSite UI receives the enriched alert over SSE within 106 ms E2E (under the 120 ms target SLA).',
  },
];

export function ArchitectureView({ onNavigateTab }: ArchitectureViewProps) {
  const [activeSection, setActiveSection] = useState<string>('sec-architecture');
  const [copiedBlock, setCopiedBlock] = useState<'telemetry' | 'mcp' | null>(null);
  const [selectedSequenceStep, setSelectedSequenceStep] = useState<number | null>(null);

  useEffect(() => {
    const sections = INDEX_ITEMS.map((item) => document.getElementById(item.id)).filter(
      Boolean
    ) as HTMLElement[];

    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0 && visible[0].target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      {
        rootMargin: '-96px 0px -55% 0px',
        threshold: 0.1,
      }
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, []);

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 84;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  const handleCopyCode = async (block: 'telemetry' | 'mcp', code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedBlock(block);
      window.setTimeout(() => setCopiedBlock(null), 1800);
    } catch {
      setCopiedBlock(null);
    }
  };

  const activeSequenceDetail =
    selectedSequenceStep !== null
      ? SEQUENCE_STEPS.find((s) => s.id === selectedSequenceStep) ?? null
      : null;

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-6">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Left Sticky Specification Index */}
        <aside
          aria-label="Specification Index"
          className="rounded-xl border border-[#2a2c30] bg-[#18191c] p-5 lg:sticky lg:top-[84px]"
        >
          <p className="mb-3 px-2 text-[12px] font-semibold tracking-wide text-[#78dfd0]">
            Specification Index
          </p>
          <nav className="space-y-1">
            {INDEX_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className={`block w-full rounded-lg px-3 py-2 text-left text-[13px] transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#25272d] font-medium text-[#f3f4f6]'
                      : 'text-[#c4c7ce] hover:bg-[#1f2126] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="mt-5 space-y-1.5 border-t border-[#2a2c30] pt-4 font-mono text-[11px] leading-relaxed text-[#cfd2d8]">
            <p>Protocol: MCP 2025-03 / SSE</p>
            <p>Vector DB: Qdrant / pgvector</p>
            <p className="text-[#78dfd0]">Target SLA: &lt; 120 ms E2E</p>
          </div>
        </aside>

        {/* Right Documentation Cards */}
        <div className="min-w-0 space-y-6">
          {/* 1. End-to-End System Architecture */}
          <section
            id="sec-architecture"
            className="scroll-mt-24 rounded-xl border border-[#2a2c30] bg-[#18191c] p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[20px] font-semibold tracking-tight text-[#f3f4f6]">
                1. End-to-End System Architecture
              </h2>
              <span className="inline-flex items-center whitespace-nowrap rounded border border-[#196b61] bg-[#0a7f6f]/25 px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider uppercase text-[#78dfd0]">
                MULTI-STAGE
              </span>
            </div>
            <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#c9ccd3]">
              SentinelSite separates high-throughput video inference from real-time agentic streaming (MCP) and regulatory citation retrieval (RAG).
            </p>

            {/* Recessed SVG System Flow Diagram */}
            <div className="mt-5 overflow-x-auto rounded-xl border border-[#24272c] bg-[#0c0d0f] p-4 sm:p-6">
              <svg
                viewBox="0 0 880 230"
                className="mx-auto h-auto w-full min-w-[680px] select-none"
                role="img"
                aria-label="End-to-End SentinelSite System Architecture Flow"
              >
                {/* Connector lines */}
                <line x1="176" y1="115" x2="220" y2="115" stroke="#78dfd0" strokeWidth="2.2" />
                <line x1="388" y1="115" x2="432" y2="115" stroke="#f3a6b0" strokeWidth="2.2" />
                <line x1="598" y1="98" x2="656" y2="54" stroke="#78dfd0" strokeWidth="2.2" />
                <line x1="598" y1="132" x2="656" y2="176" stroke="#f3a6b0" strokeWidth="2.2" />

                {/* Node 1: RTSP / CCTV */}
                <g
                  className="cursor-pointer transition-opacity hover:opacity-90"
                  onClick={() => onNavigateTab('live')}
                >
                  <rect
                    x="18"
                    y="78"
                    width="158"
                    height="74"
                    rx="10"
                    fill="#181b1e"
                    stroke="#78dfd0"
                    strokeWidth="1.6"
                  />
                  <text
                    x="97"
                    y="109"
                    textAnchor="middle"
                    fill="#f3f4f6"
                    className="text-[13px] font-semibold"
                  >
                    RTSP / CCTV
                  </text>
                  <text
                    x="97"
                    y="129"
                    textAnchor="middle"
                    fill="#78dfd0"
                    className="font-mono text-[10.5px]"
                  >
                    8 Feeds @ 30 FPS
                  </text>
                </g>

                {/* Node 2: Python CV Worker */}
                <g
                  className="cursor-pointer transition-opacity hover:opacity-90"
                  onClick={() => scrollToSection('sec-telemetry')}
                >
                  <rect
                    x="220"
                    y="78"
                    width="168"
                    height="74"
                    rx="10"
                    fill="#181b1e"
                    stroke="#78dfd0"
                    strokeWidth="1.6"
                  />
                  <text
                    x="304"
                    y="109"
                    textAnchor="middle"
                    fill="#f3f4f6"
                    className="text-[13px] font-semibold"
                  >
                    Python CV Worker
                  </text>
                  <text
                    x="304"
                    y="129"
                    textAnchor="middle"
                    fill="#78dfd0"
                    className="font-mono text-[10.5px]"
                  >
                    OpenCV + PPE Model
                  </text>
                </g>

                {/* Node 3: MCP Stream Server */}
                <g
                  className="cursor-pointer transition-opacity hover:opacity-90"
                  onClick={() => scrollToSection('sec-mcp')}
                >
                  <rect
                    x="432"
                    y="78"
                    width="166"
                    height="74"
                    rx="10"
                    fill="#21191b"
                    stroke="#f3a6b0"
                    strokeWidth="1.6"
                  />
                  <text
                    x="515"
                    y="109"
                    textAnchor="middle"
                    fill="#f3f4f6"
                    className="text-[13px] font-semibold"
                  >
                    MCP Stream Server
                  </text>
                  <text
                    x="515"
                    y="129"
                    textAnchor="middle"
                    fill="#f3a6b0"
                    className="font-mono text-[10.5px]"
                  >
                    Kafka → SSE / Tools
                  </text>
                </g>

                {/* Node 4a: SentinelSite UI Suite */}
                <g
                  className="cursor-pointer transition-opacity hover:opacity-90"
                  onClick={() => onNavigateTab('alerts')}
                >
                  <rect
                    x="656"
                    y="18"
                    width="206"
                    height="72"
                    rx="10"
                    fill="#181b1e"
                    stroke="#78dfd0"
                    strokeWidth="1.6"
                  />
                  <text
                    x="759"
                    y="49"
                    textAnchor="middle"
                    fill="#f3f4f6"
                    className="text-[13px] font-semibold"
                  >
                    SentinelSite UI Suite
                  </text>
                  <text
                    x="759"
                    y="69"
                    textAnchor="middle"
                    fill="#78dfd0"
                    className="font-mono text-[10px]"
                  >
                    Live HUD • Alerts • Analytics
                  </text>
                </g>

                {/* Node 4b: Safety RAG Pipeline */}
                <g
                  className="cursor-pointer transition-opacity hover:opacity-90"
                  onClick={() => scrollToSection('sec-rag')}
                >
                  <rect
                    x="656"
                    y="140"
                    width="206"
                    height="72"
                    rx="10"
                    fill="#21191b"
                    stroke="#f3a6b0"
                    strokeWidth="1.6"
                  />
                  <text
                    x="759"
                    y="171"
                    textAnchor="middle"
                    fill="#f3f4f6"
                    className="text-[13px] font-semibold"
                  >
                    Safety RAG Pipeline
                  </text>
                  <text
                    x="759"
                    y="191"
                    textAnchor="middle"
                    fill="#f3a6b0"
                    className="font-mono text-[10px]"
                  >
                    OSHA / ISO 45001 Vector DB
                  </text>
                </g>
              </svg>
            </div>
          </section>

          {/* 2. Python Telemetry Pipeline */}
          <section
            id="sec-telemetry"
            className="scroll-mt-24 rounded-xl border border-[#2a2c30] bg-[#18191c] p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[20px] font-semibold tracking-tight text-[#f3f4f6]">
                2. Python Telemetry Pipeline
              </h2>
              <button
                type="button"
                onClick={() => handleCopyCode('telemetry', PYTHON_TELEMETRY_CODE)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2f333a] bg-[#202227] px-2.5 py-1.5 font-mono text-[11px] text-[#cfd2d8] transition-colors hover:bg-[#2a2d34] hover:text-white"
              >
                {copiedBlock === 'telemetry' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#78dfd0]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#c9ccd3]">
              Edge workers decode RTSP frames with OpenCV, run PPE bounding-box inference (hard hats, vests, exclusion zones), and publish structured violation events to Kafka.
            </p>
            <div className="mt-4 overflow-x-auto rounded-xl border border-[#24272c] bg-[#0c0d0f] p-5">
              <pre className="font-mono text-[12.5px] leading-relaxed text-[#8ce5d8]">
                <code>{PYTHON_TELEMETRY_CODE}</code>
              </pre>
            </div>
          </section>

          {/* 3. MCP Server for Real-Time Streaming */}
          <section
            id="sec-mcp"
            className="scroll-mt-24 rounded-xl border border-[#2a2c30] bg-[#18191c] p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[20px] font-semibold tracking-tight text-[#f3f4f6]">
                3. MCP Server for Real-Time Streaming
              </h2>
              <button
                type="button"
                onClick={() => handleCopyCode('mcp', MCP_SERVER_CODE)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2f333a] bg-[#202227] px-2.5 py-1.5 font-mono text-[11px] text-[#cfd2d8] transition-colors hover:bg-[#2a2d34] hover:text-white"
              >
                {copiedBlock === 'mcp' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#78dfd0]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#c9ccd3]">
              The Model Context Protocol server exposes live camera telemetry as subscribable resources and supervisor actions as typed tools over SSE.
            </p>
            <div className="mt-4 overflow-x-auto rounded-xl border border-[#24272c] bg-[#0c0d0f] p-5">
              <pre className="font-mono text-[12.5px] leading-relaxed text-[#e6e8ec]">
                <code>{MCP_SERVER_CODE}</code>
              </pre>
            </div>
          </section>

          {/* 4. RAG Pipeline for Safety Regulations */}
          <section
            id="sec-rag"
            className="scroll-mt-24 rounded-xl border border-[#2a2c30] bg-[#18191c] p-5 sm:p-6"
          >
            <h2 className="text-[20px] font-semibold tracking-tight text-[#f3f4f6]">
              4. RAG Pipeline for Safety Regulations
            </h2>
            <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#c9ccd3]">
              Whenever a PPE violation triggers, the RAG service retrieves exact OSHA 29 CFR 1910 &amp; ISO 45001 clauses to attach remediation guidance to the alert.
            </p>
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
              {RAG_STAGES.map((stage) => (
                <article
                  key={stage.title}
                  className="rounded-xl border border-[#272a30] bg-[#121417] p-4"
                >
                  <h3 className="text-[14px] font-semibold text-[#78dfd0]">
                    {stage.title}
                  </h3>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-[#c5c8d0]">
                    {stage.description}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* 5. Violation-to-Alert Sequence Flow */}
          <section
            id="sec-sequence"
            className="scroll-mt-24 rounded-xl border border-[#2a2c30] bg-[#18191c] p-5 sm:p-6"
          >
            <h2 className="text-[20px] font-semibold tracking-tight text-[#f3f4f6]">
              5. Violation-to-Alert Sequence Flow
            </h2>

            <div className="mt-5 overflow-x-auto rounded-xl border border-[#24272c] bg-[#0c0d0f] p-4 sm:p-6">
              <svg
                viewBox="0 0 880 185"
                className="mx-auto h-auto w-full min-w-[640px] select-none"
                role="img"
                aria-label="Violation to alert sequence diagram"
              >
                {/* Lifeline Labels */}
                <text x="115" y="28" textAnchor="middle" fill="#78dfd0" className="font-mono text-[12px] font-medium">
                  CV Worker
                </text>
                <text x="345" y="28" textAnchor="middle" fill="#78dfd0" className="font-mono text-[12px] font-medium">
                  Kafka / MCP
                </text>
                <text x="565" y="28" textAnchor="middle" fill="#f3a6b0" className="font-mono text-[12px] font-medium">
                  RAG Engine
                </text>
                <text x="790" y="28" textAnchor="middle" fill="#78dfd0" className="font-mono text-[12px] font-medium">
                  SentinelSite UI
                </text>

                {/* Vertical Lifelines */}
                <line x1="115" y1="42" x2="115" y2="168" stroke="#363a42" strokeWidth="1.4" />
                <line x1="345" y1="42" x2="345" y2="168" stroke="#363a42" strokeWidth="1.4" />
                <line x1="565" y1="42" x2="565" y2="168" stroke="#363a42" strokeWidth="1.4" />
                <line x1="790" y1="42" x2="790" y2="168" stroke="#363a42" strokeWidth="1.4" />

                {/* Step 1: CV Worker -> Kafka / MCP */}
                <g
                  className="cursor-pointer"
                  onClick={() =>
                    setSelectedSequenceStep((prev) => (prev === 1 ? null : 1))
                  }
                >
                  <line
                    x1="115"
                    y1="72"
                    x2="345"
                    y2="72"
                    stroke="#78dfd0"
                    strokeWidth={selectedSequenceStep === 1 ? '3.4' : '2.2'}
                  />
                  <text
                    x="230"
                    y="62"
                    textAnchor="middle"
                    fill="#e6e8ec"
                    className="font-mono text-[11px]"
                  >
                    1. Publish NO_HARD_HAT
                  </text>
                </g>

                {/* Step 2: Kafka / MCP -> RAG Engine */}
                <g
                  className="cursor-pointer"
                  onClick={() =>
                    setSelectedSequenceStep((prev) => (prev === 2 ? null : 2))
                  }
                >
                  <line
                    x1="345"
                    y1="108"
                    x2="565"
                    y2="108"
                    stroke="#f3a6b0"
                    strokeWidth={selectedSequenceStep === 2 ? '3.4' : '2.2'}
                  />
                  <text
                    x="455"
                    y="98"
                    textAnchor="middle"
                    fill="#e6e8ec"
                    className="font-mono text-[11px]"
                  >
                    2. Query OSHA 1910.135
                  </text>
                </g>

                {/* Step 3: Kafka / MCP -> SentinelSite UI */}
                <g
                  className="cursor-pointer"
                  onClick={() =>
                    setSelectedSequenceStep((prev) => (prev === 3 ? null : 3))
                  }
                >
                  <line
                    x1="345"
                    y1="144"
                    x2="790"
                    y2="144"
                    stroke="#78dfd0"
                    strokeWidth={selectedSequenceStep === 3 ? '3.4' : '2.2'}
                  />
                  <text
                    x="568"
                    y="134"
                    textAnchor="middle"
                    fill="#e6e8ec"
                    className="font-mono text-[11px]"
                  >
                    3. Stream Enriched Alert via SSE
                  </text>
                </g>
              </svg>
            </div>

            {activeSequenceDetail && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2c3138] bg-[#131518] px-4 py-3 text-[13px]">
                <div className="min-w-0">
                  <span className="font-mono text-[12px] font-semibold text-[#78dfd0]">
                    {activeSequenceDetail.label}
                  </span>
                  <p className="mt-0.5 text-[#c7cbd3]">{activeSequenceDetail.detail}</p>
                </div>
                <span className="tabular-nums shrink-0 font-mono text-[12px] font-semibold text-[#f3f4f6]">
                  {activeSequenceDetail.latency}
                </span>
              </div>
            )}
          </section>

          {/* 6. Database, GitHub Actions & Live Device Setup */}
          <section
            id="sec-deploy"
            className="scroll-mt-24 rounded-xl border border-[#2a2c30] bg-[#18191c] p-5 sm:p-6"
          >
            <h2 className="text-[20px] font-semibold tracking-tight text-[#f3f4f6]">
              6. Database, GitHub Actions &amp; Live Device Setup
            </h2>
            <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#c9ccd3]">
              Production repository artifacts are included for PostgreSQL + pgvector, Vercel frontend deployment via GitHub Actions, Dockerized Python services, and live camera connection.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
              <article className="rounded-xl border border-[#272a30] bg-[#121417] p-4">
                <h3 className="text-[14px] font-semibold text-[#78dfd0]">
                  PostgreSQL + pgvector
                </h3>
                <p className="mt-2 text-[12.5px] leading-relaxed text-[#c5c8d0]">
                  Tables: <span className="font-mono text-[#e6e8ec]">devices</span>, <span className="font-mono text-[#e6e8ec]">safety_alerts</span>, <span className="font-mono text-[#e6e8ec]">compliance_snapshots</span>, <span className="font-mono text-[#e6e8ec]">shift_scores</span>, <span className="font-mono text-[#e6e8ec]">regulation_clauses</span> (HNSW vector index), and <span className="font-mono text-[#e6e8ec]">audit_logs</span>.
                </p>
                <p className="mt-2 font-mono text-[11px] text-[#9fa3ab]">
                  backend/db/schema.sql
                </p>
              </article>

              <article className="rounded-xl border border-[#272a30] bg-[#121417] p-4">
                <h3 className="text-[14px] font-semibold text-[#f3a6b0]">
                  GitHub Actions &amp; Vercel
                </h3>
                <p className="mt-2 text-[12.5px] leading-relaxed text-[#c5c8d0]">
                  Add repo secrets <span className="font-mono text-[#e6e8ec]">VERCEL_TOKEN</span>, <span className="font-mono text-[#e6e8ec]">VERCEL_ORG_ID</span>, <span className="font-mono text-[#e6e8ec]">VERCEL_PROJECT_ID</span>, and Postgres credentials for automated builds, container pushes, and migrations.
                </p>
                <p className="mt-2 font-mono text-[11px] text-[#9fa3ab]">
                  .github/workflows/deploy-*.yml
                </p>
              </article>

              <article className="rounded-xl border border-[#272a30] bg-[#121417] p-4">
                <h3 className="text-[14px] font-semibold text-[#78dfd0]">
                  Connect a Live Device
                </h3>
                <p className="mt-2 text-[12.5px] leading-relaxed text-[#c5c8d0]">
                  Use <span className="font-medium text-white">Connect Local Webcam</span> in Live Monitoring for instant browser camera streaming, or run the OpenCV edge worker against USB (<span className="font-mono text-[#e6e8ec]">--source 0</span>) or RTSP IP cameras.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('live')}
                  className="mt-3 font-mono text-[11.5px] font-medium text-[#78dfd0] underline underline-offset-4 hover:text-white"
                >
                  Open Live Monitoring →
                </button>
              </article>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
