"""
Q-READY MAP LLM API Routes
Optional GPT-4o-mini explanations for quantum readiness assessments.
"""

import os
from typing import Any, Dict, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.services.llm_service import get_llm_service, is_llm_available

llm_router = APIRouter(prefix="/api/v1/llm", tags=["LLM Explanations"])


class GenerateExplanationRequest(BaseModel):
    assessment_id: Optional[str] = None
    partner_name: str
    partner_role: str = "partner"
    assessment_data: Dict[str, Any] = Field(default_factory=dict)


class GeneratePartnerFeedbackRequest(BaseModel):
    partner_name: str
    assessment_data: Dict[str, Any] = Field(default_factory=dict)
    network_context: Optional[str] = None


@llm_router.post("/explanation/", response_model=Dict[str, str])
async def generate_explanation(request: GenerateExplanationRequest):
    """Generate a plain-language explanation of assessment results."""
    try:
        assessment_data = dict(request.assessment_data)

        if request.assessment_id:
            from app.main import assessments_db, partners_db

            assessment = assessments_db.get(request.assessment_id)
            if assessment:
                partner = partners_db.get(assessment.partner_id)
                assessment_data = {
                    "risk_score": assessment.risk_score,
                    "confidence": assessment.confidence,
                    "readiness_score": 100 - assessment.readiness_gap,
                    "cryptography_type": (partner.cryptography_type if partner else "unknown"),
                    "key_size": partner.key_size if partner else "unknown",
                    "flow_criticality": assessment.flow_criticality,
                    "record_lifetime": assessment.record_lifetime,
                    "recommendations": assessment.recommendations,
                }

        service = get_llm_service()
        explanation = service.generate_explanation(
            assessment=assessment_data,
            partner_name=request.partner_name,
            partner_role=request.partner_role,
        )
        return {"explanation": explanation}
    except Exception as error:  # pragma: no cover - defensive API boundary
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate explanation: {error}",
        ) from error


@llm_router.post("/partner-feedback/", response_model=Dict[str, str])
async def generate_partner_feedback(request: GeneratePartnerFeedbackRequest):
    """Generate partner-facing feedback for an assessment."""
    try:
        service = get_llm_service()
        feedback = service.generate_partner_feedback(
            assessment_data=request.assessment_data,
            network_context=request.network_context,
        )
        return {"feedback": feedback}
    except Exception as error:  # pragma: no cover - defensive API boundary
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate partner feedback: {error}",
        ) from error


@llm_router.get("/status/", response_model=Dict[str, bool])
async def llm_status():
    """Report whether optional LLM explanations are configured."""
    return {
        "available": is_llm_available(),
        "has_api_key": os.getenv("OPENAI_API_KEY") is not None,
    }
