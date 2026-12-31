export type TabId = 'live' | 'alerts' | 'analytics' | 'architecture';

export type AlertSeverity = 'critical' | 'warning' | 'resolved';

export type AlertFilter = 'all' | 'critical' | 'warning' | 'resolved';

export type TimeframeId = '7d' | '30d' | '90d';

export type ZoneName =
  | 'Warehouse South'
  | 'Crane Zone'
  | 'Loading Bay'
  | 'Assembly Line';

export interface PPECheckItem {
  label: string;
  passed: boolean;
  confidence: number;
}

export interface SafetyAlert {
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

export interface CompliancePoint {
  label: string;
  fullDate: string;
  hardHat: number;
  highVis: number;
  overall: number;
  violations: number;
}

export interface ShiftScoreRow {
  id: string;
  team: string;
  zone: ZoneName;
  safetyScore: number;
  baseOpenOffset: number;
  workersAssigned: number;
  supervisor: string;
  statusOverride?: 'REVIEW' | 'COMPLIANT' | 'EXEMPLARY';
}

export interface CameraFeed {
  id: string;
  name: string;
  zone: ZoneName;
  status: 'online' | 'degraded';
  fps: number;
  resolution: string;
  workersDetected: number;
  compliancePct: number;
  sceneType: 'warehouse' | 'crane' | 'loading' | 'assembly' | 'perimeter' | 'chemical' | 'conveyor' | 'dock';
  isPrimary: boolean;
  latencyMs: number;
  modelName: string;
  lastEventText: string;
}

export interface LiveDevice {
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
