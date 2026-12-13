"""
Q-READY MAP API Routes - Version 1
"""

from datetime import datetime, timezone
from typing import Any, Dict, List
from uuid import uuid4

import networkx as nx
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field

from app.main import assessments_db, evidence_db, network_graph, partners_db
from app.models import (
    AssessmentCreate,
    Evidence,
    EvidenceCreate,
    Partner,
    PartnerCreate,
    RiskAssessment,
)

EVIDENCE_TYPES = {"questionnaire", "certificate", "signal", "upload"}
FRESHNESS_LEVELS = {"recent", "moderate", "old", "unknown"}
LIFETIME_WEIGHTS = {
    "10-20 years": 20,
    "10-30 years": 20,
    "20-30 years": 25,
    "30+ years": 30,
}
CRITICALITY_WEIGHTS = {"Critical": 10, "High": 8, "Medium": 5, "Low": 2}


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def clamp(value: float, minimum: float = 0, maximum: float = 100) -> float:
    return min(maximum, max(minimum, value))


def normalize_crypto_type(value: str) -> str:
    normalized = (value or "").lower()
    if "hybrid" in normalized:
        return "hybrid"
    if "pqc" in normalized or "ml-kem" in normalized or "ml-dsa" in normalized:
        return "pqc"
    if "ecc" in normalized or "p-256" in normalized or "p-384" in normalized:
        return "ecc"
    return "rsa"


def calculate_readiness(
    crypto_type: str, key_size: str, evidence_type: str, freshness: str
) -> float:
    """Deterministic readiness estimate aligned with the frontend model."""
    base = {"rsa": 30, "ecc": 46, "hybrid": 74, "pqc": 91}
    score = base[normalize_crypto_type(crypto_type)]

    if normalize_crypto_type(crypto_type) == "rsa":
        if key_size == "1024":
            score -= 12
        elif key_size == "3072":
            score += 3
        elif key_size == "4096":
            score += 5

    score += {"questionnaire": 0, "certificate": 5, "signal": 3, "upload": 2}.get(evidence_type, 0)
    score += {"recent": 4, "moderate": 2, "old": -2, "unknown": -4}.get(freshness, -4)

    return clamp(round(score), 5, 98)


def calculate_confidence(evidence_type: str, freshness: str) -> float:
    """Evidence confidence in the same 0–98 range used by the frontend."""
    base = {"questionnaire": 48, "certificate": 78, "signal": 68, "upload": 60}
    bonus = {"recent": 20, "moderate": 12, "old": 4, "unknown": 0}
    return clamp(base.get(evidence_type, 48) + bonus.get(freshness, 0), 0, 98)


def infer_evidence_type(questionnaire_data: Dict[str, Any]) -> str:
    declared = str(questionnaire_data.get("evidence_type", "")).lower()
    if declared in EVIDENCE_TYPES:
        return declared
    if questionnaire_data.get("certificate_uploaded"):
        return "certificate"
    if questionnaire_data.get("public_signal_detected"):
        return "signal"
    if questionnaire_data.get("questionnaire_submitted"):
        return "questionnaire"
    return "upload"


def normalize_freshness(value: str) -> str:
    return value if value in FRESHNESS_LEVELS else "unknown"


def status_for_readiness(readiness: float) -> str:
    if readiness < 50:
        return "at-risk"
    if readiness >= 85:
        return "verified"
    return "pending"


def register_partner_in_graph(partner: Partner) -> None:
    network_graph.add_node(
        partner.id,
        name=partner.name,
        role=partner.role,
        cryptography=partner.cryptography_type,
        readiness=partner.readiness_score,
        confidence=partner.confidence_score,
    )


def normalize_criticality(value: str) -> str:
    if value in CRITICALITY_WEIGHTS:
        return value
    return "Medium"


def build_recommendations(
    partner: Partner,
    flow_criticality: str,
    migration_difficulty: float,
) -> List[str]:
    recommendations: List[str] = []
    crypto_type = normalize_crypto_type(partner.cryptography_type)
    readiness = partner.readiness_score

    if crypto_type in {"rsa", "ecc"}:
        recommendations.append(
            "Migrate to NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA) or FIPS 205 (SLH-DSA)."
        )
        recommendations.append(
            "Run hybrid classical + PQC cryptography during the transition period."
        )

    if readiness < 50:
        recommendations.append(
            "CRITICAL: start an immediate cryptographic discovery and upgrade plan."
        )
    elif readiness < 70:
        recommendations.append("Schedule the PQC upgrade within the next 6 months.")
    elif readiness < 85:
        recommendations.append("Close remaining evidence gaps and validate PQC deployment.")
    else:
        recommendations.append("Maintain evidence freshness and monitor NIST algorithm guidance.")

    if "1024" in partner.key_size:
        recommendations.append("1024-bit keys are deprecated — replace them immediately.")
    elif "2048" in partner.key_size and readiness < 70:
        recommendations.append("Use 3072/4096-bit keys or PQC while migration is underway.")

    if flow_criticality in {"Critical", "High"}:
        recommendations.append(
            "Prioritize this partner because high-criticality data flows through it."
        )

    if migration_difficulty >= 75:
        recommendations.append(
            "High migration difficulty: phase the rollout and protect long-lived records first."
        )

    return recommendations[:5]


# ============================================================
# PARTNERS
# ============================================================

partner_router = APIRouter(prefix="/api/v1/partners", tags=["Partners"])


@partner_router.post("/", response_model=Partner, status_code=status.HTTP_201_CREATED)
async def create_partner_endpoint(partner: PartnerCreate):
    """Register a partner or update the existing record with the same name."""
    evidence_type = (
        partner.evidence_type if partner.evidence_type in EVIDENCE_TYPES else "questionnaire"
    )
    freshness = normalize_freshness(partner.evidence_freshness)
    readiness = calculate_readiness(
        partner.cryptography_type,
        partner.key_size,
        evidence_type,
        freshness,
    )
    confidence = partner.confidence_score
    if confidence <= 0:
        confidence = calculate_confidence(evidence_type, freshness)

    existing = next(
        (
            record
            for record in partners_db.values()
            if record.name.strip().casefold() == partner.name.strip().casefold()
        ),
        None,
    )

    if existing is not None:
        existing.name = partner.name.strip()
        existing.role = partner.role
        existing.cryptography_type = partner.cryptography_type
        existing.key_size = partner.key_size
        existing.evidence_type = evidence_type
        existing.evidence_freshness = freshness
        existing.confidence_score = confidence
        existing.readiness_score = readiness
        existing.status = status_for_readiness(readiness)
        existing.updated_at = utcnow()
        created = existing
    else:
        created = Partner(
            id=str(uuid4()),
            name=partner.name.strip(),
            role=partner.role,
            cryptography_type=partner.cryptography_type,
            key_size=partner.key_size,
            evidence_type=evidence_type,
            evidence_freshness=freshness,
            confidence_score=confidence,
            readiness_score=readiness,
            status=status_for_readiness(readiness),
        )
        partners_db[created.id] = created

    register_partner_in_graph(created)
    return created


@partner_router.get("/", response_model=List[Partner])
async def list_partners():
    """List all partners in the network."""
    return list(partners_db.values())


@partner_router.get("/{partner_id}", response_model=Partner)
async def get_partner(partner_id: str):
    """Get partner details by ID."""
    partner = partners_db.get(partner_id)
    if not partner:
        raise HTTPException(status_code=404, detail="Partner not found")
    return partner


# ============================================================
# EVIDENCE
# ============================================================

evidence_router = APIRouter(prefix="/api/v1/evidence", tags=["Evidence"])


@evidence_router.post("/", response_model=Evidence, status_code=status.HTTP_201_CREATED)
async def create_evidence_endpoint(payload: EvidenceCreate):
    """Submit evidence for a partner and refresh its readiness estimate."""
    partner = partners_db.get(payload.partner_id)
    if not partner:
        raise HTTPException(status_code=404, detail="Partner not found")

    evidence_type = infer_evidence_type(payload.questionnaire_data)
    freshness = normalize_freshness(
        str(payload.questionnaire_data.get("evidence_freshness", "unknown"))
    )
    confidence = calculate_confidence(evidence_type, freshness)
    quality = "high" if confidence >= 75 else "medium" if confidence >= 50 else "low"

    evidence = Evidence(
        id=str(uuid4()),
        partner_id=payload.partner_id,
        questionnaire_data=payload.questionnaire_data,
        certificate_data=payload.certificate_data,
        signal_data=payload.signal_data,
        confidence=confidence,
        quality=quality,
        submitted_at=utcnow(),
    )
    evidence_db[evidence.id] = evidence

    partner.confidence_score = confidence
    partner.evidence_type = evidence_type
    partner.evidence_freshness = freshness
    partner.readiness_score = calculate_readiness(
        partner.cryptography_type,
        partner.key_size,
        evidence_type,
        freshness,
    )
    partner.status = status_for_readiness(partner.readiness_score)
    partner.updated_at = utcnow()
    register_partner_in_graph(partner)

    return evidence


@evidence_router.get("/", response_model=List[Evidence])
async def list_evidence():
    """List all evidence records."""
    return list(evidence_db.values())


@evidence_router.get("/{evidence_id}", response_model=Evidence)
async def get_evidence(evidence_id: str):
    """Get evidence by ID."""
    if evidence_id not in evidence_db:
        raise HTTPException(status_code=404, detail="Evidence not found")
    return evidence_db[evidence_id]


# ============================================================
# ASSESSMENTS
# ============================================================

assessment_router = APIRouter(prefix="/api/v1/assessments", tags=["Assessments"])


@assessment_router.post("/", response_model=RiskAssessment, status_code=status.HTTP_201_CREATED)
async def create_assessment_endpoint(payload: AssessmentCreate):
    """Perform a quantum readiness assessment and risk ranking."""
    partner = partners_db.get(payload.partner_id)
    if not partner:
        raise HTTPException(status_code=404, detail="Partner not found")

    readiness_gap = clamp(100 - partner.readiness_score)
    record_lifetime = payload.record_lifetime
    flow_criticality = normalize_criticality(payload.flow_criticality)
    migration_difficulty = clamp(payload.migration_difficulty)

    lifetime_score = LIFETIME_WEIGHTS.get(record_lifetime, 20)
    criticality_score = CRITICALITY_WEIGHTS.get(flow_criticality, 5)
    risk_score = round(
        (readiness_gap / 100)
        * (lifetime_score / 30)
        * (criticality_score / 10)
        * (migration_difficulty / 100)
        * 100
    )

    assessment = RiskAssessment(
        id=str(uuid4()),
        partner_id=payload.partner_id,
        readiness_gap=readiness_gap,
        record_lifetime=record_lifetime,
        flow_criticality=flow_criticality,
        migration_difficulty=migration_difficulty,
        risk_score=risk_score,
        confidence=partner.confidence_score,
        recommendations=build_recommendations(partner, flow_criticality, migration_difficulty),
        assessment_date=utcnow(),
    )
    assessments_db[assessment.id] = assessment
    return assessment


@assessment_router.get("/", response_model=List[RiskAssessment])
async def list_assessments():
    """List all risk assessments."""
    return list(assessments_db.values())


@assessment_router.get("/ranked/", response_model=List[RiskAssessment])
async def get_ranked_assessments():
    """Get assessments ranked by risk score, highest first."""
    return sorted(
        assessments_db.values(), key=lambda assessment: assessment.risk_score, reverse=True
    )


@assessment_router.get("/{assessment_id}", response_model=RiskAssessment)
async def get_assessment(assessment_id: str):
    """Get an assessment by ID."""
    if assessment_id not in assessments_db:
        raise HTTPException(status_code=404, detail="Assessment not found")
    return assessments_db[assessment_id]


# ============================================================
# NETWORKX GRAPH ANALYSIS
# ============================================================

networkx_router = APIRouter(prefix="/api/v1/networkx", tags=["NetworkX Analysis"])


@networkx_router.get("/graph-overview/")
async def graph_overview():
    """Get an overview of the supply-chain network graph."""
    if network_graph.number_of_nodes() == 0:
        raise HTTPException(status_code=404, detail="No network data available")

    return {
        "number_of_nodes": network_graph.number_of_nodes(),
        "number_of_edges": network_graph.number_of_edges(),
        "nodes": [
            {
                "id": node_id,
                "name": data.get("name", node_id),
                "role": data.get("role", "unknown"),
                "readiness": data.get("readiness", 0),
                "confidence": data.get("confidence", 0),
            }
            for node_id, data in network_graph.nodes(data=True)
        ],
        "edges": [{"source": source, "target": target} for source, target in network_graph.edges()],
        "density": round(nx.density(network_graph), 4),
    }


@networkx_router.get("/risk-propagation/{partner_id}/")
async def risk_propagation(partner_id: str):
    """Analyze downstream risk propagation from a partner."""
    if partner_id not in network_graph:
        raise HTTPException(status_code=404, detail="Partner not found in network")

    descendants = list(nx.descendants(network_graph, partner_id))
    affected_risks: Dict[str, Dict[str, Any]] = {}
    for affected_id in [partner_id, *descendants]:
        partner = partners_db.get(affected_id)
        if not partner:
            continue
        affected_risks[affected_id] = {
            "partner_name": partner.name,
            "cryptography": partner.cryptography_type,
            "readiness": partner.readiness_score,
            "confidence": partner.confidence_score,
        }

    source_partner = partners_db.get(partner_id)
    source_name = source_partner.name if source_partner else partner_id
    critical_paths = dict(nx.single_source_shortest_path_length(network_graph, partner_id))

    return {
        "source_partner": partner_id,
        "downstream_partners_affected": len(descendants),
        "affected_partners": affected_risks,
        "critical_paths_info": critical_paths,
        "message": (
            f"{source_name} could expose {len(descendants)} downstream "
            "partners if vulnerable cryptography is used."
        ),
    }


@networkx_router.get("/what-if-upgrade/{partner_id}/")
async def what_if_upgrade(partner_id: str):
    """Simulate the effect of upgrading a partner's cryptography."""
    partner = partners_db.get(partner_id)
    if partner_id not in network_graph or not partner:
        raise HTTPException(status_code=404, detail="Partner not found in network")

    downstream_count = len(list(nx.descendants(network_graph, partner_id)))
    reduction = min(100, downstream_count * 10)
    readiness = partner.readiness_score

    return {
        "partner_upgraded": partner_id,
        "previous_risk_level": (
            "critical" if readiness < 50 else "high" if readiness < 70 else "medium"
        ),
        "downstream_partners_exposed": downstream_count,
        "risk_reduction_percentage": reduction,
        "recommendation": (
            f"Upgrading {partner.name} would reduce its own quantum risk and "
            f"protect {downstream_count} downstream partners."
        ),
    }


@networkx_router.get("/confidence-propagation/{partner_id}/")
async def confidence_propagation(partner_id: str):
    """Analyze confidence propagation through the network."""
    if partner_id not in network_graph:
        raise HTTPException(status_code=404, detail="Partner not found in network")

    confidences = [partner.confidence_score for partner in partners_db.values()]
    average_confidence = sum(confidences) / len(confidences) if confidences else 0
    low_confidence = [
        {
            "id": item_id,
            "name": partner.name,
            "confidence": partner.confidence_score,
        }
        for item_id, partner in partners_db.items()
        if partner.confidence_score < 50
    ]

    return {
        "network_average_confidence": round(average_confidence, 1),
        "low_confidence_partners": low_confidence,
        "total_partners_analyzed": len(partners_db),
        "message": (
            f"Network average confidence: {average_confidence:.1f}%. "
            f"{len(low_confidence)} partners have confidence below 50%."
        ),
    }


# ============================================================
# EMAIL / SLACK ALERTS
# ============================================================

alerts_router = APIRouter(prefix="/api/v1/alerts", tags=["Alerts"])


class AlertRequest(BaseModel):
    partner_id: str
    alert_type: str
    recipient_emails: List[str] = Field(default_factory=list)
    recipient_slack_webhook: str = ""


def send_email_alert(alert_type: str, partner_id: str, recipient_emails: List[str]) -> bool:
    """Simulate an email alert. Production integrations use SES or SendGrid."""
    partner = partners_db.get(partner_id)
    if not partner:
        return False

    print(
        {
            "channel": "email",
            "type": alert_type,
            "partner_id": partner_id,
            "partner_name": partner.name,
            "recipients": recipient_emails,
            "timestamp": utcnow().isoformat(),
        }
    )
    return True


def send_slack_alert(alert_type: str, partner_id: str, webhook_url: str) -> bool:
    """Simulate a Slack webhook alert. No external request is made in the demo."""
    if not webhook_url:
        return False

    partner = partners_db.get(partner_id)
    if not partner:
        return False

    alert_messages = {
        "risk_critical": (
            f":rotating_light: *CRITICAL QUANTUM RISK DETECTED*\n"
            f"Partner: {partner.name}\n"
            f"Cryptography: {partner.cryptography_type}\n"
            "Risk: Immediate upgrade required per NIST FIPS 203/204/205"
        ),
        "confidence_low": (
            f":warning: *LOW CONFIDENCE ASSESSMENT*\n"
            f"Partner: {partner.name}\n"
            f"Confidence: {partner.confidence_score}%\n"
            "Recommendation: Review evidence quality and completeness"
        ),
        "upgrade_recommended": (
            f":information_source: *PQC UPGRADE RECOMMENDED*\n"
            f"Partner: {partner.name}\n"
            f"Current: {partner.cryptography_type}\n"
            f"Readiness: {partner.readiness_score}%\n"
            "Action: Schedule post-quantum cryptography migration"
        ),
    }
    text = alert_messages.get(alert_type, alert_messages["upgrade_recommended"])
    print({"channel": "slack", "webhook": webhook_url, "text": text})
    return True


@alerts_router.post("/send/", response_model=Dict[str, str])
async def send_alert(request: AlertRequest):
    """Send risk or confidence alerts through the configured demo channels."""
    partner = partners_db.get(request.partner_id)
    if not partner:
        raise HTTPException(status_code=404, detail="Partner not found")

    results: Dict[str, str] = {
        "partner": partner.name,
        "alert_type": request.alert_type,
    }

    if request.recipient_emails:
        sent = send_email_alert(request.alert_type, request.partner_id, request.recipient_emails)
        results["email"] = "sent" if sent else "failed"
    else:
        results["email"] = "skipped — no recipients"

    if request.recipient_slack_webhook:
        sent = send_slack_alert(
            request.alert_type, request.partner_id, request.recipient_slack_webhook
        )
        results["slack"] = "sent" if sent else "failed"
    else:
        results["slack"] = "skipped — no webhook"

    results["status"] = (
        "dispatched"
        if results.get("email") == "sent" or results.get("slack") == "sent"
        else "not sent"
    )
    return results


@alerts_router.get("/status/{partner_id}/", response_model=Dict[str, Any])
async def alert_status(partner_id: str):
    """Get the alerts that should be triggered for a partner."""
    partner = partners_db.get(partner_id)
    if not partner:
        raise HTTPException(status_code=404, detail="Partner not found")

    alerts = []
    if partner.readiness_score < 50:
        alerts.append(
            {
                "type": "risk_critical",
                "severity": "high",
                "message": (
                    f"Partner {partner.name} has critical quantum readiness "
                    f"({partner.readiness_score}%)"
                ),
            }
        )
    elif partner.readiness_score < 70:
        alerts.append(
            {
                "type": "upgrade_recommended",
                "severity": "medium",
                "message": (
                    f"Partner {partner.name} should plan a PQC upgrade "
                    f"(readiness: {partner.readiness_score}%)"
                ),
            }
        )

    if partner.confidence_score < 50:
        alerts.append(
            {
                "type": "confidence_low",
                "severity": "medium",
                "message": (
                    f"Partner {partner.name} has low assessment confidence "
                    f"({partner.confidence_score}%)"
                ),
            }
        )

    if partner_id in network_graph:
        downstream = len(list(nx.descendants(network_graph, partner_id)))
        if downstream > 0:
            alerts.append(
                {
                    "type": "network_propagation",
                    "severity": "high" if downstream > 3 else "medium",
                    "message": (
                        f"Partner affects {downstream} downstream partners in " "the supply chain"
                    ),
                }
            )

    return {
        "partner_id": partner_id,
        "partner_name": partner.name,
        "triggered_alerts": alerts,
        "total_alerts": len(alerts),
    }
