"""
Q-READY MAP - LLM Service Module
Optional LLM explanations for quantum readiness assessments
"""

import os
from typing import Optional, Dict, Any

# OpenAI client (optional - graceful fallback if not available)
try:
    from openai import OpenAI

    _OPENAI_AVAILABLE = True
except ImportError:
    _OPENAI_AVAILABLE = False
    OpenAI = None


class QReadyLLMService:
    """
    Optional LLM service for generating plain-language explanations
    of quantum readiness assessments and recommendations.
    """

    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("OPENAI_API_KEY")
        self._client = None

        if self.api_key and _OPENAI_AVAILABLE:
            self._client = OpenAI(api_key=self.api_key)

    def _is_available(self) -> bool:
        """Check if LLM service is properly configured."""
        return self._client is not None

    def generate_explanation(
        self, assessment: Dict[str, Any], partner_name: str, partner_role: str = "partner"
    ) -> str:
        """
        Generate a plain-language explanation of the assessment results.

        Args:
            assessment: Dict with assessment data (risk_score, confidence, etc.)
            partner_name: Name of the partner organization
            partner_role: Role of the partner in supply chain

        Returns:
            Plain-language explanation string
        """
        if not self._is_available():
            return self._fallback_explanation(assessment, partner_name)

        try:
            risk_score = assessment.get("risk_score", 0)
            confidence = assessment.get("confidence", 0)
            readiness = assessment.get("readiness_score", 0)
            crypto_type = assessment.get("cryptography_type", "unknown")
            key_size = assessment.get("key_size", "unknown")
            criticality = assessment.get("flow_criticality", "Medium")
            lifetime = assessment.get("record_lifetime", "10-30 years")

            prompt = f"""
            You are a quantum cybersecurity expert explaining risk assessment results to
            non-technical supply chain professionals. Generate a concise, plain-language
            explanation for a {partner_role} named {partner_name}.

            Assessment Details:
            - Partner: {partner_name} ({partner_role})
            - Cryptography: {crypto_type}, {key_size}-bit
            - Readiness Score: {readiness}% (0% = not ready, 100% = fully PQC-compliant)
            - Confidence Level: {confidence}%
            - Risk Score: {risk_score} (higher = greater business risk)
            - Record Lifetime: {lifetime} (how long signed records must remain trustworthy)
            - Flow Criticality: {criticality} (what passes through this partner)

            Generate a 2-3 paragraph explanation that covers:
            1. What the scores mean in plain language
            2. The specific quantum risk for this partner
            3. Recommended immediate actions
            4. Plain-language reasoning (not technical details)

            Keep it under 200 words, use non-technical terminology, and focus on
            business impact rather than cryptographic details. Be urgent but not fear-mongering.
            """

            response = self._client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[{"role": "user", "content": prompt}],
                temperature=0.3,
                max_tokens=500,
            )

            return response.choices[0].message.content

        except Exception:
            # Fallback on any error
            return self._fallback_explanation(assessment, partner_name)

    def _fallback_explanation(self, assessment: Dict[str, Any], partner_name: str) -> str:
        """
        Generate explanation without LLM, using predefined templates.
        """
        risk_score = assessment.get("risk_score", 0)
        confidence = assessment.get("confidence", 0)
        readiness = assessment.get("readiness_score", 0)
        crypto_type = assessment.get("cryptography_type", "unknown")
        recommendations = assessment.get("recommendations", [])

        # Determine risk level
        if risk_score >= 80:
            risk_level = "CRITICAL"
            risk_color = "🔴"
        elif risk_score >= 50:
            risk_level = "HIGH"
            risk_color = "🟠"
        elif risk_score >= 25:
            risk_level = "MEDIUM"
            risk_color = "🟡"
        else:
            risk_level = "LOW"
            risk_color = "🟢"

        # Determine readiness status
        if readiness < 50:
            readiness_status = "Not Quantum-Ready"
        elif readiness < 70:
            readiness_status = "Partially Ready"
        else:
            readiness_status = "Well-Positioned"

        explanation = f"""
        🔍 Quantum Readiness Assessment for {partner_name}

        {risk_color} {risk_level} QUANTUM RISK DETECTED

        Your partner's current cryptography setup shows a {readiness_status} with
        {readiness}% quantum readiness.
        This means {partner_name} is using {crypto_type} encryption that could be vulnerable to
        decryption by quantum computers within the next 10-30 years.

        📊 Assessment Confidence: {confidence}%
        Our assessment is based on {confidence}% confidence with evidence submitted, providing
        reasonable reliability for decision-making.

        🎯 Recommended Actions:
        """

        for rec in recommendations[:3]:
            explanation += f"\n• {rec}"

        explanation += f"""

        ⏱️ Timeline: With a record lifetime of 10-30 years, {partner_name} should prioritize
        transitioning to post-quantum cryptography (PQC) per NIST FIPS 203/204/205 standards
        as soon as possible to ensure ongoing data trustworthiness.

        💡 Next Steps: Consider scheduling a cryptography audit and developing a phased
        migration plan to minimize disruption to your supply chain operations.
        """

        return explanation

    def generate_partner_feedback(
        self, assessment_data: Dict[str, Any], network_context: Optional[Dict[str, Any]] = None
    ) -> str:
        """
        Generate feedback report for a partner organization.
        """
        if not self._is_available():
            return self._fallback_partner_feedback(assessment_data, network_context)

        try:
            risk_score = assessment_data.get("risk_score", 0)
            confidence = assessment_data.get("confidence", 0)
            readiness = assessment_data.get("readiness_score", 0)
            crypto_type = assessment_data.get("cryptography_type", "unknown")
            partner_name = assessment_data.get("partner_name", "Organization")

            prompt = f"""
            Generate a professional partner feedback report for a quantum readiness assessment.

            Organization: {partner_name}
            Current Cryptography: {crypto_type}
            Readiness Score: {readiness}%
            Confidence: {confidence}%
            Risk Score: {risk_score}

            Generate a formal but accessible partner feedback report that:
            1. Acknowledges their current state
            2. Explains the quantum risk in business terms
            3. Provides clear next steps
            4. Maintains a collaborative, supportive tone
            5. Is suitable for sharing with partner organizations

            Keep it under 300 words. Focus on partnership and improvement, not criticism.
            """

            response = self._client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[{"role": "user", "content": prompt}],
                temperature=0.3,
                max_tokens=600,
            )

            return response.choices[0].message.content

        except Exception:
            return self._fallback_partner_feedback(assessment_data, network_context)

    def _fallback_partner_feedback(
        self, assessment_data: Dict[str, Any], network_context: Optional[Dict[str, Any]] = None
    ) -> str:
        """Fallback partner feedback without LLM."""
        risk_score = assessment_data.get("risk_score", 0)
        confidence = assessment_data.get("confidence", 0)
        readiness = assessment_data.get("readiness_score", 0)
        crypto_type = assessment_data.get("cryptography_type", "unknown")
        partner_name = assessment_data.get("partner_name", "Organization")

        # Determine risk level
        if risk_score >= 80:
            risk_level = "CRITICAL"
        elif risk_score >= 50:
            risk_level = "HIGH"
        elif risk_score >= 25:
            risk_level = "MEDIUM"
        else:
            risk_level = "LOW"

        feedback = f"""
        📋 Quantum Readiness Partner Feedback Report
        ============================================

        Organization: {partner_name}

        Current Cryptography Status: {crypto_type}
        Quantum Readiness: {readiness}%
        Assessment Confidence: {confidence}%

        Overall Risk Level: {risk_level}

        Key Findings:
        • Your organization's current cryptography setup requires attention for long-term
          data trustworthiness (10-30 year record lifetime)
        • Transition to post-quantum cryptography (PQC) is recommended per NIST standards
        • Confidence in this assessment: {confidence}%

        Recommended Next Steps:
        1. Schedule a cryptography audit to document current state
        2. Develop a phased migration plan to post-quantum algorithms
        3. Prioritize based on flow criticality and business impact
        4. Consider hybrid approach during transition period
        5. Engage with Q-READY MAP for ongoing monitoring

        This report is part of a network-wide initiative to ensure supply chain
        cryptography resilience against future quantum computing threats.
        """

        return feedback


# Singleton instance for easy import
_llm_service: Optional[QReadyLLMService] = None


def get_llm_service() -> Optional[QReadyLLMService]:
    """Get or create the LLM service instance."""
    global _llm_service
    if _llm_service is None:
        api_key = os.getenv("OPENAI_API_KEY")
        if api_key and _OPENAI_AVAILABLE:
            _llm_service = QReadyLLMService(api_key=api_key)
    return _llm_service


def is_llm_available() -> bool:
    """Check if LLM service is available (with or without API key)."""
    service = get_llm_service()
    return service is not None and service._is_available()
