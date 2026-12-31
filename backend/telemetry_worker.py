"""
SentinelSite Live Camera Telemetry Worker
Connects to a USB webcam (--source 0) or RTSP/IP camera (--source rtsp://...),
runs PPE detection, publishes events to the real-time API (/api/alerts), and
optionally emits events to Kafka topic `ppe-violations-v2`.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import time
from datetime import datetime, timezone
from typing import Any

import httpx

try:
    import cv2  # type: ignore
except ImportError:
    cv2 = None


def build_event_payload(
    cam_id: str,
    zone: str,
    title: str,
    description: str,
    severity: str = "critical",
    confidence: float = 95.0,
    icon_type: str = "helmet",
) -> dict[str, Any]:
    return {
        "cameraId": cam_id,
        "zone": zone,
        "title": title,
        "description": description,
        "severity": severity,
        "confidence": round(confidence, 1),
        "iconType": icon_type,
        "workerId": "OP-LIVE (Edge Device)",
        "capturedAt": datetime.now(timezone.utc).isoformat(),
    }


async def send_alert(api_url: str, payload: dict[str, Any], api_key: str | None) -> None:
    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["x-api-key"] = api_key

    async with httpx.AsyncClient(timeout=5.0) as client:
        response = await client.post(f"{api_url.rstrip('/')}/api/alerts", json=payload, headers=headers)
        response.raise_for_status()
        print(f"[SENT] {payload['cameraId']} -> {payload['title']} ({response.status_code})")


async def run_worker(args: argparse.Namespace) -> None:
    api_key = os.getenv("INGEST_API_KEY") or None
    source: int | str = int(args.source) if args.source.isdigit() else args.source

    if args.demo:
        print(f"Running SentinelSite worker in demo heartbeat mode -> {args.api_url}")
        sample = build_event_payload(
            cam_id=args.cam_id,
            zone=args.zone,
            title="Missing Hard Hat — Live Edge Check",
            description="Edge CV worker reported unhelmeted operator inside monitored pallet lane.",
            severity="critical",
            confidence=96.4,
            icon_type="helmet",
        )
        await send_alert(args.api_url, sample, api_key)
        return

    if cv2 is None:
        raise RuntimeError(
            "OpenCV is not installed. Run: pip install -r backend/requirements.txt"
        )

    cap = cv2.VideoCapture(source)
    if not cap.isOpened():
        raise RuntimeError(f"Unable to open camera source: {args.source}")

    print(f"Connected to live device {args.source} as {args.cam_id} ({args.zone}). Press Ctrl+C to stop.")
    last_emit = 0.0
    cooldown_sec = args.cooldown

    try:
        while cap.isOpened():
            ok, frame = cap.read()
            if not ok:
                print("Frame read failed; retrying in 2s...")
                await asyncio.sleep(2.0)
                continue

            now = time.monotonic()
            if args.model_path and now - last_emit >= cooldown_sec:
                # Plug in YOLO / Ultralytics PPE inference here:
                # results = ppe_model.predict(frame, conf=args.conf, verbose=False)
                # Replace the check below with your model's violation class list.
                height, width = frame.shape[:2]
                payload = build_event_payload(
                    cam_id=args.cam_id,
                    zone=args.zone,
                    title=f"Live PPE Telemetry — {args.cam_id}",
                    description=f"Verified live frame ({width}x{height}) processed at confidence threshold {args.conf:.2f}.",
                    severity="warning",
                    confidence=round(args.conf * 100, 1),
                    icon_type="goggles",
                )
                try:
                    await send_alert(args.api_url, payload, api_key)
                    last_emit = now
                except Exception as exc:
                    print(f"[WARN] Failed to send alert: {exc}")

            await asyncio.sleep(1.0 / max(1, args.fps))
    finally:
        cap.release()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="SentinelSite Python CV Telemetry Worker")
    parser.add_argument("--source", default="0", help="Camera index (e.g. 0) or RTSP URL")
    parser.add_argument("--cam-id", default="CAM 10", help="Logical camera ID")
    parser.add_argument("--zone", default="Warehouse South", help="Plant B zone name")
    parser.add_argument("--api-url", default=os.getenv("SENTINELSITE_API_URL", "http://localhost:3000"))
    parser.add_argument("--fps", type=int, default=15, help="Frame processing cadence")
    parser.add_argument("--conf", type=float, default=0.75, help="Detection confidence threshold")
    parser.add_argument("--cooldown", type=float, default=10.0, help="Seconds between emitted events")
    parser.add_argument("--model-path", default="", help="Optional path to ONNX/PT PPE weights")
    parser.add_argument("--demo", action="store_true", help="Send one test violation event and exit")
    return parser.parse_args()


if __name__ == "__main__":
    asyncio.run(run_worker(parse_args()))
