-- SentinelSite Production PostgreSQL + pgvector Schema
-- Apply with: psql "$POSTGRES_CONN" -f backend/db/schema.sql

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

CREATE TABLE IF NOT EXISTS devices (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    camera_id       TEXT NOT NULL UNIQUE,
    name            TEXT NOT NULL,
    zone            TEXT NOT NULL,
    protocol        TEXT NOT NULL CHECK (protocol IN ('RTSP', 'ONVIF', 'USB', 'WEBRTC')),
    endpoint        TEXT NOT NULL,
    status          TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('online', 'pending', 'offline')),
    fps             INTEGER NOT NULL DEFAULT 30 CHECK (fps BETWEEN 0 AND 120),
    last_heartbeat  TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS safety_alerts (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_id         TEXT UNIQUE,
    camera_id           TEXT NOT NULL REFERENCES devices(camera_id) ON DELETE RESTRICT,
    zone                TEXT NOT NULL,
    original_severity   TEXT NOT NULL CHECK (original_severity IN ('critical', 'warning')),
    severity            TEXT NOT NULL CHECK (severity IN ('critical', 'warning', 'resolved')),
    title               TEXT NOT NULL,
    description         TEXT NOT NULL,
    confidence          NUMERIC(5,2) NOT NULL CHECK (confidence BETWEEN 0 AND 100),
    worker_id           TEXT,
    shift_name          TEXT,
    regulation_code     TEXT,
    response_seconds    INTEGER,
    resolution_note     TEXT,
    detected_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    acknowledged_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_safety_alerts_severity_detected
    ON safety_alerts (severity, detected_at DESC);

CREATE INDEX IF NOT EXISTS idx_safety_alerts_zone
    ON safety_alerts (zone, detected_at DESC);

CREATE TABLE IF NOT EXISTS compliance_snapshots (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    snapshot_date   DATE NOT NULL,
    zone            TEXT NOT NULL,
    hard_hat_pct    NUMERIC(5,2) NOT NULL,
    high_vis_pct    NUMERIC(5,2) NOT NULL,
    overall_pct     NUMERIC(5,2) NOT NULL,
    violation_count INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (snapshot_date, zone)
);

CREATE TABLE IF NOT EXISTS shift_scores (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shift_name        TEXT NOT NULL,
    zone              TEXT NOT NULL,
    supervisor        TEXT NOT NULL,
    workers_assigned  INTEGER NOT NULL DEFAULT 0,
    safety_score      NUMERIC(5,2) NOT NULL,
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (shift_name, zone)
);

CREATE TABLE IF NOT EXISTS regulation_clauses (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code            TEXT NOT NULL UNIQUE,
    standard        TEXT NOT NULL,
    title           TEXT NOT NULL,
    body            TEXT NOT NULL,
    remediation     TEXT NOT NULL,
    embedding       vector(1536),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_regulation_clauses_embedding
    ON regulation_clauses USING hnsw (embedding vector_cosine_ops);

CREATE TABLE IF NOT EXISTS audit_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id        TEXT NOT NULL,
    action          TEXT NOT NULL,
    target_type     TEXT NOT NULL,
    target_id       TEXT NOT NULL,
    metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
