"""
SentinelSite FastMCP Server
Exposes live PPE telemetry snapshots as MCP resources and supervisor
acknowledgement / device lookup actions as typed MCP tools.
"""

from __future__ import annotations

import os
from typing import Any

import httpx
from mcp.server.fastmcp import FastMCP

API_BASE_URL = os.getenv("SENTINELSITE_API_URL", "http://localhost:3000").rstrip("/")
RAG_SERVICE_URL = os.getenv("RAG_SERVICE_URL", "http://localhost:8082").rstrip("/")

mcp = FastMCP("sentinelsite-telemetry")


@mcp.resource("sentinelsite://alerts/live")
async def stream_live_alerts() -> str:
    """Return the latest active PPE violation snapshot from the real-time API."""
    async with httpx.AsyncClient(timeout=5.0) as client:
        resp = await client.get(f"{API_BASE_URL}/api/alerts")
        resp.raise_for_status()
        return resp.text


@mcp.resource("sentinelsite://devices/registry")
async def list_registered_devices() -> str:
    """Return all registered RTSP, ONVIF, and USB camera feeds."""
    async with httpx.AsyncClient(timeout=5.0) as client:
        resp = await client.get(f"{API_BASE_URL}/api/devices")
        resp.raise_for_status()
        return resp.text


@mcp.tool()
async def acknowledge_violation(alert_id: str, supervisor_note: str = "") -> dict[str, Any]:
    """Acknowledge and verify an open PPE violation alert."""
    async with httpx.AsyncClient(timeout=5.0) as client:
        resp = await client.post(
            f"{API_BASE_URL}/api/alerts/{alert_id}/acknowledge",
            json={"note": supervisor_note},
        )
        resp.raise_for_status()
        return resp.json()


@mcp.tool()
async def lookup_safety_regulation(query: str) -> dict[str, Any]:
    """Retrieve grounded OSHA 29 CFR 1910 & ISO 45001 guidance for a hazard."""
    async with httpx.AsyncClient(timeout=5.0) as client:
        try:
            resp = await client.post(f"{RAG_SERVICE_URL}/query", json={"query": query})
            resp.raise_for_status()
            return resp.json()
        except httpx.HTTPError:
            resp = await client.post(f"{API_BASE_URL}/api/rag/query", json={"query": query})
            resp.raise_for_status()
            return resp.json()


if __name__ == "__main__":
    mcp.run(transport="sse")
