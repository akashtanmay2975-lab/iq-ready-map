"""
Q-READY MAP - Pydantic Models
Shared data models used across the application
"""

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


def utcnow() -> datetime:
    """Return a timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class Partner(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    role: str  # supplier, carrier, customs, manufacturer
    cryptography_type: str  # rsa, ecc, hybrid, pqc
    key_size: str
    confidence_score: float = 0.0
    readiness_score: float = 0.0
    evidence_type: str = "questionnaire"
    evidence_freshness: str = "unknown"
    status: str = "pending"
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)


class Evidence(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    partner_id: str
    questionnaire_data: Dict[str, Any]
    certificate_data: Optional[Dict[str, Any]] = None
    signal_data: Optional[Dict[str, Any]] = None
    uploaded_files: List[str] = Field(default_factory=list)
    submitted_at: datetime = Field(default_factory=utcnow)
    confidence: float = 0.0
    quality: str = "medium"


class RiskAssessment(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    partner_id: str
    readiness_gap: float
    record_lifetime: str
    flow_criticality: str
    migration_difficulty: float
    risk_score: float
    confidence: float
    recommendations: List[str] = Field(default_factory=list)
    assessment_date: datetime = Field(default_factory=utcnow)


class PartnerCreate(BaseModel):
    name: str
    role: str
    cryptography_type: str
    key_size: str
    evidence_type: str = "questionnaire"
    evidence_freshness: str = "unknown"
    confidence_score: float = 0.0


class EvidenceCreate(BaseModel):
    partner_id: str
    questionnaire_data: Dict[str, Any]
    certificate_data: Optional[Dict[str, Any]] = None
    signal_data: Optional[Dict[str, Any]] = None


class AssessmentCreate(BaseModel):
    partner_id: str
    record_lifetime: str
    flow_criticality: str
    migration_difficulty: float = 50.0
