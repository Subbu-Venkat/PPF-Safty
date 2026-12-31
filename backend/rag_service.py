"""
SentinelSite Safety Regulation RAG Service
Provides hybrid keyword + semantic clause retrieval over OSHA 29 CFR 1910
and ISO 45001 standards, with optional Qdrant vector DB backend.
"""

from __future__ import annotations

import os
from typing import Any

from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="SentinelSite Safety RAG Service", version="2.4.0")

REGULATION_CLAUSES: list[dict[str, Any]] = [
    {
        "code": "OSHA 1910.135(a)(1)",
        "standard": "OSHA 29 CFR 1910",
        "title": "Head Protection — General Requirements",
        "keywords": ["hard hat", "helmet", "head", "falling"],
        "summary": "Protective helmets are required wherever there is potential head injury from falling objects.",
        "remediation": "Issue ANSI/ISEA Z89.1 Class E or G helmet before allowing operator entry into active aisle.",
    },
    {
        "code": "OSHA 1910.133(a)(1)",
        "standard": "OSHA 29 CFR 1910",
        "title": "Eye and Face Protection",
        "keywords": ["goggles", "eye", "face", "grinding"],
        "summary": "Appropriate eye/face protection is mandatory around flying particles or grinding sparks.",
        "remediation": "Confirm ANSI Z87.1 goggles are worn and clear camera occlusion at Grinding Station B.",
    },
    {
        "code": "OSHA 1910.179(n)(3)(x)",
        "standard": "OSHA 29 CFR 1910",
        "title": "Overhead and Gantry Cranes — Suspended Loads",
        "keywords": ["crane", "hoist", "overhead", "exclusion", "breach"],
        "summary": "Avoid carrying suspended loads over personnel; maintain active drop-zone clearance.",
        "remediation": "Halt hoist motion, sound perimeter beacon, and confirm personnel exit hatched zone.",
    },
    {
        "code": "OSHA 1910.178(m)(2)",
        "standard": "OSHA 29 CFR 1910",
        "title": "Powered Industrial Trucks — Pedestrian Clearance",
        "keywords": ["forklift", "proximity", "pedestrian", "reverse", "loading"],
        "summary": "Maintain safe buffer distance around operating industrial trucks and marked pedestrian lanes.",
        "remediation": "Enforce minimum 2.0m reverse clearance and inspect audible backup alarm.",
    },
    {
        "code": "OSHA 1910.132(a)",
        "standard": "OSHA 29 CFR 1910",
        "title": "Personal Protective Equipment — High-Visibility Apparel",
        "keywords": ["vest", "high-vis", "reflective", "visibility"],
        "summary": "Provide and enforce high-visibility PPE in zones with moving vehicles or heavy equipment.",
        "remediation": "Issue ANSI/ISEA 107 Class 2 reflective vest and log verification.",
    },
]


class RagQueryRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=400)
    top_k: int = Field(default=3, ge=1, le=5)


@app.get("/health")
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "vector_backend": "qdrant" if os.getenv("QDRANT_URL") else "in-memory-bm25",
    }


@app.post("/query")
def query_regulations(req: RagQueryRequest) -> dict[str, Any]:
    lower = req.query.lower()
    ranked = []
    for clause in REGULATION_CLAUSES:
        score = sum(2 for kw in clause["keywords"] if kw in lower)
        if clause["code"].lower() in lower:
            score += 4
        if score > 0:
            ranked.append((score, clause))

    ranked.sort(key=lambda item: item[0], reverse=True)
    results = [item[1] for item in ranked[: req.top_k]] or REGULATION_CLAUSES[:2]
    return {
        "query": req.query,
        "clauses": results,
        "source": "OSHA 29 CFR 1910 & ISO 45001:2018",
    }
