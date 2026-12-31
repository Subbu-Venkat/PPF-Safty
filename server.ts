import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type AlertSeverity = 'critical' | 'warning' | 'resolved';
type ZoneName = 'Warehouse South' | 'Crane Zone' | 'Loading Bay' | 'Assembly Line';

interface PPECheckItem {
  label: string;
  passed: boolean;
  confidence: number;
}

interface SafetyAlert {
  id: string;
  originalSeverity: 'critical' | 'warning';
  severity: AlertSeverity;
  title: string;
  cameraId: string;
  zone: ZoneName;
  description: string;
  timestamp: string;
  confidence: number;
  iconType: 'helmet' | 'crane' | 'forklift' | 'goggles' | 'vest';
  workerId: string;
  shift: string;
  responseSeconds?: number;
  resolutionNote?: string;
  ppeChecks: PPECheckItem[];
  recommendedAction: string;
  acknowledgedAt?: string;
  regulationCode?: string;
}

interface LiveDevice {
  id: string;
  cameraId: string;
  name: string;
  zone: ZoneName;
  protocol: 'RTSP' | 'ONVIF' | 'USB' | 'WEBRTC';
  endpoint: string;
  status: 'online' | 'pending' | 'offline';
  fps: number;
  lastHeartbeat: string;
  createdAt: string;
}

interface RegulationClause {
  code: string;
  standard: 'OSHA 29 CFR 1910' | 'ISO 45001';
  keywords: string[];
  title: string;
  summary: string;
  remediation: string;
}

const VALID_ZONES: ZoneName[] = [
  'Warehouse South',
  'Crane Zone',
  'Loading Bay',
  'Assembly Line',
];

const VALID_PROTOCOLS: LiveDevice['protocol'][] = ['RTSP', 'ONVIF', 'USB', 'WEBRTC'];

const REGULATION_CORPUS: RegulationClause[] = [
  {
    code: 'OSHA 1910.135(a)(1)',
    standard: 'OSHA 29 CFR 1910',
    keywords: ['hard hat', 'helmet', 'head', 'falling', 'unhelmeted'],
    title: 'Head Protection — General Requirements',
    summary:
      'Employers must ensure each affected employee wears a protective helmet when working in areas where there is a potential for injury to the head from falling objects.',
    remediation:
      'Issue ANSI/ISEA Z89.1 Class E or G protective helmet immediately and log corrective briefing with shift supervisor.',
  },
  {
    code: 'OSHA 1910.133(a)(1)',
    standard: 'OSHA 29 CFR 1910',
    keywords: ['goggles', 'eye', 'face', 'grinding', 'particles'],
    title: 'Eye and Face Protection',
    summary:
      'Each affected employee must use appropriate eye or face protection when exposed to flying particles, molten metal, liquid chemicals, or injurious light radiation.',
    remediation:
      'Verify ANSI Z87.1 rated safety goggles or face shield are equipped and confirm camera angle is unobstructed at the workstation.',
  },
  {
    code: 'OSHA 1910.179(n)(3)(x)',
    standard: 'OSHA 29 CFR 1910',
    keywords: ['crane', 'hoist', 'overhead', 'exclusion', 'load', 'breach'],
    title: 'Overhead and Gantry Cranes — Suspended Loads',
    summary:
      'Operators shall avoid carrying loads over people and enforce active exclusion perimeters beneath suspended loads during lifting operations.',
    remediation:
      'Pause hoist travel, trigger audible bay alarm, clear unauthorized personnel beyond the marked drop zone, and confirm spotter clearance.',
  },
  {
    code: 'OSHA 1910.178(m)(2)',
    standard: 'OSHA 29 CFR 1910',
    keywords: ['forklift', 'proximity', 'pedestrian', 'loading', 'reverse', 'lane'],
    title: 'Powered Industrial Trucks — Pedestrian Clearance',
    summary:
      'No person shall be allowed to stand or pass under the elevated portion of any truck, and marked pedestrian lanes must be maintained with safe buffer distance.',
    remediation:
      'Maintain minimum 2.0m pedestrian buffer behind reversing forklifts, verify amber beacon & audible alarm, and reinforce lane discipline.',
  },
  {
    code: 'OSHA 1910.132(a)',
    standard: 'OSHA 29 CFR 1910',
    keywords: ['vest', 'high-vis', 'reflective', 'ppe', 'visibility'],
    title: 'Personal Protective Equipment — High-Visibility Apparel',
    summary:
      'Protective equipment including high-visibility garments shall be provided, used, and maintained wherever hazards of processes or moving equipment exist.',
    remediation:
      'Supply ANSI/ISEA 107 Class 2 reflective vest before operator re-enters active vehicle or logistics aisles.',
  },
  {
    code: 'ISO 45001:2018 §8.1.2',
    standard: 'ISO 45001',
    keywords: ['hierarchy', 'controls', 'risk', 'audit', 'policy', 'monitoring'],
    title: 'Eliminating Hazards and Reducing OH&S Risks',
    summary:
      'Organizations must maintain continuous monitoring and documented corrective actions following the hierarchy of controls for PPE compliance.',
    remediation:
      'Record root cause, supervisor verification timestamp, and preventive engineering control updates in the shift audit log.',
  },
];

function createInitialAlerts(): SafetyAlert[] {
  return [
    {
      id: 'alt-1042',
      originalSeverity: 'critical',
      severity: 'critical',
      title: 'Missing Hard Hat — Worker #2',
      cameraId: 'CAM 04',
      zone: 'Warehouse South',
      description: 'PPE detector flagged unhelmeted operator in active pallet aisle (96.0% confidence).',
      timestamp: '14:32:18',
      confidence: 96.0,
      iconType: 'helmet',
      workerId: 'OP-204 (Worker #2)',
      shift: 'Shift A — Logistics Crew',
      regulationCode: 'OSHA 1910.135(a)(1)',
      ppeChecks: [
        { label: 'Hard Hat', passed: false, confidence: 96.0 },
        { label: 'High-Vis Vest', passed: true, confidence: 94.2 },
        { label: 'Safety Goggles', passed: true, confidence: 88.5 },
        { label: 'Steel-Toe Boots', passed: true, confidence: 91.0 },
      ],
      recommendedAction:
        'Dispatch Shift A floor lead to Pallet Aisle 4B to issue Class E safety helmet and confirm compliance.',
    },
    {
      id: 'alt-1041',
      originalSeverity: 'critical',
      severity: 'critical',
      title: 'Exclusion Zone Breach — Overhead Crane',
      cameraId: 'CAM 09',
      zone: 'Crane Zone',
      description: 'Unauthorized entry inside active hoist perimeter while load lift was in progress.',
      timestamp: '14:30:51',
      confidence: 98.4,
      iconType: 'crane',
      workerId: 'OP-118 (Rigger Assist)',
      shift: 'Shift B — Rigging & Hoist',
      regulationCode: 'OSHA 1910.179(n)(3)(x)',
      ppeChecks: [
        { label: 'Hard Hat', passed: true, confidence: 97.1 },
        { label: 'High-Vis Vest', passed: true, confidence: 95.8 },
        { label: 'Zone Clearance', passed: false, confidence: 98.4 },
        { label: 'Lanyard Harness', passed: true, confidence: 89.2 },
      ],
      recommendedAction:
        'Trigger audible perimeter warning on Hoist Bay 2 and verify operator exits the hatched drop zone immediately.',
    },
    {
      id: 'alt-1040',
      originalSeverity: 'warning',
      severity: 'warning',
      title: 'Forklift Proximity Buffer (< 2.0m)',
      cameraId: 'CAM 01',
      zone: 'Loading Bay',
      description: 'Pedestrian crossed yellow safety lane ahead of Forklift #03 during reverse maneuver.',
      timestamp: '14:29:04',
      confidence: 91.6,
      iconType: 'forklift',
      workerId: 'OP-309 (Dock Checker)',
      shift: 'Shift A — Dock Operations',
      regulationCode: 'OSHA 1910.178(m)(2)',
      ppeChecks: [
        { label: 'Hard Hat', passed: true, confidence: 93.4 },
        { label: 'High-Vis Vest', passed: true, confidence: 96.7 },
        { label: '2.0m Buffer Margin', passed: false, confidence: 91.6 },
        { label: 'Walkway Lane', passed: false, confidence: 87.9 },
      ],
      recommendedAction:
        'Confirm Forklift #03 beacon & reverse alarm functionality; review pedestrian lane crossing with Dock Lead.',
    },
    {
      id: 'alt-1039',
      originalSeverity: 'warning',
      severity: 'warning',
      title: 'Safety Goggles Unverified',
      cameraId: 'CAM 07',
      zone: 'Assembly Line',
      description: 'Eye protection confidence dropped below 0.65 threshold at Grinding Station B.',
      timestamp: '14:24:19',
      confidence: 62.3,
      iconType: 'goggles',
      workerId: 'OP-412 (Machinist)',
      shift: 'Shift C — Fabrication',
      regulationCode: 'OSHA 1910.133(a)(1)',
      ppeChecks: [
        { label: 'Hard Hat', passed: true, confidence: 95.0 },
        { label: 'High-Vis Vest', passed: true, confidence: 92.8 },
        { label: 'Safety Goggles', passed: false, confidence: 62.3 },
        { label: 'Hearing Protection', passed: true, confidence: 84.1 },
      ],
      recommendedAction:
        'Check camera angle occlusion at Grinding Station B and visually confirm operator ANSI Z87.1 eye protection.',
    },
    {
      id: 'alt-1038',
      originalSeverity: 'warning',
      severity: 'resolved',
      title: 'High-Vis Vest Missing',
      cameraId: 'CAM 07',
      zone: 'Assembly Line',
      description: 'Operator equipped reflective vest; compliance restored and verified in 45 seconds.',
      timestamp: '14:15:42',
      confidence: 97.2,
      iconType: 'vest',
      workerId: 'OP-405 (Line Tech)',
      shift: 'Shift C — Fabrication',
      regulationCode: 'OSHA 1910.132(a)',
      responseSeconds: 45,
      acknowledgedAt: '14:16:27',
      resolutionNote: 'Operator retrieved ANSI Class 2 reflective vest from Station B locker.',
      ppeChecks: [
        { label: 'Hard Hat', passed: true, confidence: 96.4 },
        { label: 'High-Vis Vest', passed: true, confidence: 97.2 },
        { label: 'Safety Goggles', passed: true, confidence: 91.5 },
        { label: 'Steel-Toe Boots', passed: true, confidence: 90.8 },
      ],
      recommendedAction: 'Resolved — no further escalation required.',
    },
  ];
}

function createInitialDevices(): LiveDevice[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'dev-cam04',
      cameraId: 'CAM 04',
      name: 'Pallet Aisle 4B',
      zone: 'Warehouse South',
      protocol: 'RTSP',
      endpoint: 'rtsp://plant-b-edge.local:554/aisle4b',
      status: 'online',
      fps: 30,
      lastHeartbeat: now,
      createdAt: now,
    },
    {
      id: 'dev-cam09',
      cameraId: 'CAM 09',
      name: 'Hoist Bay 2 Perimeter',
      zone: 'Crane Zone',
      protocol: 'ONVIF',
      endpoint: 'rtsp://plant-b-edge.local:554/hoistbay2',
      status: 'online',
      fps: 30,
      lastHeartbeat: now,
      createdAt: now,
    },
    {
      id: 'dev-cam01',
      cameraId: 'CAM 01',
      name: 'Dock Apron & Lane 3',
      zone: 'Loading Bay',
      protocol: 'RTSP',
      endpoint: 'rtsp://plant-b-edge.local:554/dock3',
      status: 'online',
      fps: 30,
      lastHeartbeat: now,
      createdAt: now,
    },
    {
      id: 'dev-cam07',
      cameraId: 'CAM 07',
      name: 'Grinding Station B',
      zone: 'Assembly Line',
      protocol: 'RTSP',
      endpoint: 'rtsp://plant-b-edge.local:554/grindingb',
      status: 'online',
      fps: 30,
      lastHeartbeat: now,
      createdAt: now,
    },
  ];
}

let alertsStore: SafetyAlert[] = createInitialAlerts();
let devicesStore: LiveDevice[] = createInitialDevices();
const sseClients = new Set<Response>();

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isValidDeviceEndpoint(endpoint: string): boolean {
  try {
    if (endpoint.startsWith('usb://')) return endpoint.length <= 64;
    const parsed = new URL(endpoint);
    return ['rtsp:', 'rtsps:', 'http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

function verifyIngestKey(req: Request): boolean {
  const configured = process.env.INGEST_API_KEY?.trim();
  if (!configured) return true;
  const provided = req.header('x-api-key')?.trim() ?? '';
  const expectedBuf = Buffer.from(configured, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

function broadcastEvent(eventName: string, payload: unknown): void {
  const message = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(message);
    } catch {
      sseClients.delete(client);
    }
  }
}

function retrieveClauses(query: string): RegulationClause[] {
  const lower = query.toLowerCase();
  const scored = REGULATION_CORPUS.map((clause) => {
    let score = 0;
    for (const kw of clause.keywords) {
      if (lower.includes(kw)) score += 2;
    }
    if (lower.includes(clause.code.toLowerCase())) score += 4;
    if (lower.includes(clause.title.toLowerCase())) score += 2;
    return { clause, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.clause);

  return scored.length > 0 ? scored.slice(0, 3) : REGULATION_CORPUS.slice(0, 2);
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.use(express.json({ limit: '128kb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'sentinelsite-realtime',
      clientsConnected: sseClients.size,
      alertsCount: alertsStore.length,
      devicesCount: devicesStore.length,
      ingestKeyRequired: Boolean(process.env.INGEST_API_KEY?.trim()),
    });
  });

  // Real-time Server-Sent Events stream
  app.get('/api/events/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(
      `event: init\ndata: ${JSON.stringify({ alerts: alertsStore, devices: devicesStore })}\n\n`
    );

    const heartbeat = setInterval(() => {
      try {
        res.write(`event: heartbeat\ndata: ${JSON.stringify({ ts: new Date().toISOString() })}\n\n`);
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  // Get alerts
  app.get('/api/alerts', (_req, res) => {
    res.json({ alerts: alertsStore });
  });

  // Ingest live violation event (from Python CV worker, Kafka bridge, or UI test trigger)
  app.post('/api/alerts', (req, res) => {
    if (!verifyIngestKey(req)) {
      res.status(401).json({ error: 'Invalid or missing x-api-key header.' });
      return;
    }

    const body = req.body ?? {};
    const title = sanitizeString(body.title, 120);
    const cameraId = sanitizeString(body.cameraId, 24) || 'CAM 04';
    const description = sanitizeString(body.description, 320);
    const zoneInput = sanitizeString(body.zone, 40) as ZoneName;
    const zone: ZoneName = VALID_ZONES.includes(zoneInput) ? zoneInput : 'Warehouse South';
    const severityInput = sanitizeString(body.severity, 16);
    const severity: 'critical' | 'warning' = severityInput === 'warning' ? 'warning' : 'critical';
    const confidenceRaw = Number(body.confidence);
    const confidence =
      Number.isFinite(confidenceRaw) && confidenceRaw >= 0 && confidenceRaw <= 100
        ? Number(confidenceRaw.toFixed(1))
        : 94.5;

    if (!title || !description) {
      res.status(400).json({ error: 'Both title and description are required.' });
      return;
    }

    const iconInput = sanitizeString(body.iconType, 16);
    const iconType: SafetyAlert['iconType'] = (
      ['helmet', 'crane', 'forklift', 'goggles', 'vest'] as const
    ).includes(iconInput as SafetyAlert['iconType'])
      ? (iconInput as SafetyAlert['iconType'])
      : 'helmet';

    const matchedClauses = retrieveClauses(`${title} ${description}`);
    const topClause = matchedClauses[0];

    const newAlert: SafetyAlert = {
      id: `alt-${crypto.randomUUID().slice(0, 8)}`,
      originalSeverity: severity,
      severity,
      title,
      cameraId,
      zone,
      description,
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      confidence,
      iconType,
      workerId: sanitizeString(body.workerId, 48) || 'OP-LIVE (CV Stream)',
      shift: sanitizeString(body.shift, 60) || 'Shift A — Logistics Crew',
      regulationCode: topClause?.code,
      ppeChecks: [
        { label: 'Hard Hat', passed: iconType !== 'helmet', confidence },
        { label: 'High-Vis Vest', passed: iconType !== 'vest', confidence: 95.1 },
        { label: 'Safety Goggles', passed: iconType !== 'goggles', confidence: 89.4 },
        { label: 'Zone Clearance', passed: iconType !== 'crane' && iconType !== 'forklift', confidence: 93.2 },
      ],
      recommendedAction:
        topClause?.remediation ??
        'Dispatch zone safety lead to verify operator PPE compliance immediately.',
    };

    alertsStore = [newAlert, ...alertsStore].slice(0, 50);
    broadcastEvent('alert:created', newAlert);
    res.status(201).json({ alert: newAlert });
  });

  // Acknowledge single alert
  app.post('/api/alerts/:id/acknowledge', (req, res) => {
    const id = sanitizeString(req.params.id, 64);
    const note = sanitizeString(req.body?.note, 400);
    const idx = alertsStore.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }

    const existing = alertsStore[idx];
    if (existing.severity !== 'resolved') {
      const updated: SafetyAlert = {
        ...existing,
        severity: 'resolved',
        acknowledgedAt: new Date().toLocaleTimeString('en-GB', { hour12: false }),
        responseSeconds: existing.responseSeconds ?? 32,
        resolutionNote: note || existing.resolutionNote || 'Compliance restored and verified by shift lead.',
      };
      alertsStore = alertsStore.map((item) => (item.id === id ? updated : item));
      broadcastEvent('alert:updated', updated);
      res.json({ alert: updated });
      return;
    }

    res.json({ alert: existing });
  });

  // Acknowledge all alerts
  app.post('/api/alerts/acknowledge-all', (_req, res) => {
    const nowTime = new Date().toLocaleTimeString('en-GB', { hour12: false });
    const changed: SafetyAlert[] = [];
    alertsStore = alertsStore.map((item) => {
      if (item.severity === 'resolved') return item;
      const updated: SafetyAlert = {
        ...item,
        severity: 'resolved',
        acknowledgedAt: nowTime,
        responseSeconds: item.responseSeconds ?? 36,
        resolutionNote: item.resolutionNote ?? 'Bulk-acknowledged and verified via Plant B control console.',
      };
      changed.push(updated);
      return updated;
    });
    broadcastEvent('alerts:sync', { alerts: alertsStore });
    res.json({ updatedCount: changed.length, alerts: alertsStore });
  });

  // Reset alerts to initial demo state
  app.post('/api/alerts/reset', (_req, res) => {
    alertsStore = createInitialAlerts();
    broadcastEvent('alerts:sync', { alerts: alertsStore });
    res.json({ alerts: alertsStore });
  });

  // Registered live devices API
  app.get('/api/devices', (_req, res) => {
    res.json({ devices: devicesStore });
  });

  app.post('/api/devices', (req, res) => {
    const body = req.body ?? {};
    const cameraId = sanitizeString(body.cameraId, 24);
    const name = sanitizeString(body.name, 80);
    const zoneInput = sanitizeString(body.zone, 40) as ZoneName;
    const protocolInput = sanitizeString(body.protocol, 16).toUpperCase() as LiveDevice['protocol'];
    const endpoint = sanitizeString(body.endpoint, 240);

    if (!cameraId || !name || !endpoint) {
      res.status(400).json({ error: 'cameraId, name, and endpoint are required.' });
      return;
    }
    if (!VALID_ZONES.includes(zoneInput)) {
      res.status(400).json({ error: 'Invalid zone selected.' });
      return;
    }
    if (!VALID_PROTOCOLS.includes(protocolInput)) {
      res.status(400).json({ error: 'Unsupported device protocol.' });
      return;
    }
    if (!isValidDeviceEndpoint(endpoint)) {
      res.status(400).json({
        error: 'Endpoint must start with rtsp://, rtsps://, http://, https://, or usb://.',
      });
      return;
    }

    const now = new Date().toISOString();
    const device: LiveDevice = {
      id: `dev-${crypto.randomUUID().slice(0, 8)}`,
      cameraId: cameraId.toUpperCase(),
      name,
      zone: zoneInput,
      protocol: protocolInput,
      endpoint,
      status: 'pending',
      fps: protocolInput === 'USB' ? 30 : 25,
      lastHeartbeat: now,
      createdAt: now,
    };

    devicesStore = [device, ...devicesStore];
    broadcastEvent('device:registered', device);
    res.status(201).json({ device });
  });

  app.delete('/api/devices/:id', (req, res) => {
    const id = sanitizeString(req.params.id, 64);
    const exists = devicesStore.some((d) => d.id === id);
    if (!exists) {
      res.status(404).json({ error: 'Device not found.' });
      return;
    }
    devicesStore = devicesStore.filter((d) => d.id !== id);
    broadcastEvent('device:removed', { id });
    res.json({ deletedId: id });
  });

  // Safety Regulation RAG Lookup endpoint
  app.post('/api/rag/query', (req, res) => {
    const query = sanitizeString(req.body?.query, 300);
    if (!query) {
      res.status(400).json({ error: 'Query text is required.' });
      return;
    }
    const clauses = retrieveClauses(query);
    res.json({
      query,
      clauses,
      source: 'OSHA 29 CFR 1910 & ISO 45001:2018',
    });
  });

  // Mount Vite middleware in dev, static build in prod
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`SentinelSite real-time server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SentinelSite server:', err);
  process.exit(1);
});
