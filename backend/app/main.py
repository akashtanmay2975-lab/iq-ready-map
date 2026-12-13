"""
Q-READY MAP - Backend FastAPI Application
Quantum Readiness Network Map for Supply Chains
"""

from contextlib import asynccontextmanager

import networkx as nx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.models import Evidence, Partner, RiskAssessment

# In-memory "database" used by the public demo. Production deployments can
# replace these stores with PostgreSQL/Redis without changing the API contract.
partners_db: dict[str, Partner] = {}
evidence_db: dict[str, Evidence] = {}
assessments_db: dict[str, RiskAssessment] = {}

# Directed supply-chain graph: partners are nodes, data flows are edges.
network_graph = nx.DiGraph()


def _seed_demo_partners() -> None:
    """Seed a labelled synthetic network on first startup."""
    if partners_db:
        return

    demo_partners = [
        dict(
            name="GlobalSupply Corp",
            role="supplier",
            cryptography_type="RSA-2048",
            key_size="2048",
            readiness_score=35,
            confidence_score=82,
            evidence_type="questionnaire",
            evidence_freshness="recent",
        ),
        dict(
            name="FastLogistics Inc",
            role="carrier",
            cryptography_type="ECC-P256",
            key_size="256",
            readiness_score=67,
            confidence_score=68,
            evidence_type="signal",
            evidence_freshness="moderate",
        ),
        dict(
            name="Customs Alpha",
            role="customs",
            cryptography_type="RSA-4096",
            key_size="4096",
            readiness_score=78,
            confidence_score=91,
            evidence_type="certificate",
            evidence_freshness="recent",
        ),
        dict(
            name="MegaManufacturing",
            role="manufacturer",
            cryptography_type="Hybrid-RSA/PQC",
            key_size="2048+",
            readiness_score=89,
            confidence_score=94,
            evidence_type="certificate",
            evidence_freshness="recent",
        ),
        dict(
            name="EuroShipping",
            role="carrier",
            cryptography_type="RSA-2048",
            key_size="2048",
            readiness_score=42,
            confidence_score=55,
            evidence_type="questionnaire",
            evidence_freshness="old",
        ),
        dict(
            name="AsiaPharma",
            role="supplier",
            cryptography_type="PQC-ML-KEM",
            key_size="ML-KEM",
            readiness_score=91,
            confidence_score=97,
            evidence_type="certificate",
            evidence_freshness="recent",
        ),
        dict(
            name="TechGlobal",
            role="supplier",
            cryptography_type="RSA-2048",
            key_size="2048",
            readiness_score=55,
            confidence_score=73,
            evidence_type="upload",
            evidence_freshness="moderate",
        ),
        dict(
            name="DataCorp",
            role="carrier",
            cryptography_type="ECC-P256",
            key_size="256",
            readiness_score=30,
            confidence_score=42,
            evidence_type="signal",
            evidence_freshness="unknown",
        ),
    ]

    for attributes in demo_partners:
        partner = Partner(**attributes)
        partners_db[partner.id] = partner


def init_network_graph() -> None:
    """Rebuild the supply-chain graph from the current partner records."""
    network_graph.clear()

    for partner_id, partner in partners_db.items():
        network_graph.add_node(
            partner_id,
            name=partner.name,
            role=partner.role,
            cryptography=partner.cryptography_type,
            readiness=partner.readiness_score,
            confidence=partner.confidence_score,
        )

    # Mirrors the synthetic topology used by the frontend demo network.
    demo_edges = [
        (0, 1),
        (0, 2),
        (1, 3),
        (2, 4),
        (3, 5),
        (4, 5),
        (6, 0),
        (6, 7),
        (7, 1),
        (7, 4),
    ]
    partner_ids = list(partners_db.keys())
    for source_index, target_index in demo_edges:
        if source_index >= len(partner_ids) or target_index >= len(partner_ids):
            continue
        network_graph.add_edge(partner_ids[source_index], partner_ids[target_index])


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _seed_demo_partners()
    init_network_graph()
    yield


app = FastAPI(
    title="Q-READY MAP - Quantum Readiness Network Map",
    description="A network-wide quantum-readiness tool for supply chains",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Router imports intentionally follow the shared stores so the route modules
# can bind to the same in-memory demo database.
from app.api.v1.routes import (  # noqa: E402
    alerts_router,
    assessment_router,
    evidence_router,
    networkx_router,
    partner_router,
)
from app.api.v1.llm.routes import llm_router  # noqa: E402
from app.services.llm_service import (  # noqa: E402
    QReadyLLMService,
    get_llm_service,
)

app.include_router(partner_router)
app.include_router(evidence_router)
app.include_router(assessment_router)
app.include_router(networkx_router)
app.include_router(alerts_router)
app.include_router(llm_router)

llm_service: QReadyLLMService | None = get_llm_service()


@app.get("/")
async def root():
    return {
        "message": "Q-READY MAP API",
        "version": "1.0.0",
        "description": "Quantum Readiness Network Map for Supply Chains",
    }


@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "service": "q-ready-map-backend"}


@app.get("/api/")
async def api_info():
    return {
        "api": "Q-READY MAP",
        "endpoints": {
            "partners": "/api/v1/partners/",
            "evidence": "/api/v1/evidence/",
            "assessments": "/api/v1/assessments/",
            "ranked": "/api/v1/assessments/ranked/",
            "network": "/api/v1/networkx/graph-overview/",
            "alerts": "/api/v1/alerts/send/",
            "llm": "/api/v1/llm/status/",
        },
        "documentation": "/docs",
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
