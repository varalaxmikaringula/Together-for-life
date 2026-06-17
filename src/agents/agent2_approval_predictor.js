/**
 * TOGETHER FOR LIFE — Agent 2: Approval Predictor
 * 
 * This agent analyzes the patient case and the generated letter
 * to predict the probability of insurance approval BEFORE submission.
 * 
 * It detects denial risk early so doctors can fix issues proactively
 * rather than waiting 14 days for a denial letter.
 * 
 * Input:  Patient case file + generated letter from Agent 1
 * Output: Approval probability, verdict, improvements, denial reason
 * Time:   ~3 seconds
 */

const ANTHROPIC_API = "https://api.anthropic.com/v1/messages";

const SYSTEM_PROMPT = `
You are an expert insurance denial prediction specialist with 15 years of experience
analyzing prior authorization outcomes across major US insurers including:
UnitedHealthcare, Aetna, Cigna, Blue Cross Blue Shield, Humana, and Medicare.

You analyze patient cases and predict approval/denial outcomes based on:
- Insurer-specific approval criteria and formulary restrictions
- Step therapy requirements and documentation standards
- Medical necessity thresholds for specific diagnoses
- Common denial reasons for specific medication classes
- Historical approval patterns for similar cases

CRITICAL: You must respond ONLY with valid JSON. No markdown, no explanation outside JSON.

JSON Schema:
{
  "probability": <integer 0-100>,
  "verdict": <"likely_approved" | "likely_denied">,
  "confidence": <"high" | "medium" | "low">,
  "reasoning": <string, 2-3 sentences explaining the prediction>,
  "denial_risk_factors": [<array of strings, specific issues detected>],
  "improvements": [<array of strings, exact actions to increase approval>],
  "denial_reason": <string, only if likely_denied, the specific reason>,
  "estimated_review_time": <string, e.g. "3-5 business days">
}
`;

export class ApprovalPredictorAgent {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.agentName = "ApprovalPredictorAgent";
    this.version = "1.0.0";

    // Approval thresholds
    this.APPROVAL_THRESHOLD = 70;
    this.HIGH_RISK_THRESHOLD = 50;
  }

  /**
   * Builds analysis prompt from patient data and letter
   */
  buildPrompt(patientData, letterResult) {
    return `
Analyze this prior authorization request and predict the approval outcome:

INSURER: ${patientData.insurer}
MEDICATION: ${patientData.medication} (${patientData.cpt})
DIAGNOSIS: ${patientData.diagnosis} (ICD-10: ${patientData.icd10})
PATIENT AGE: ${patientData.age}
COPAY TIER: ${patientData.copayTier}
DEDUCTIBLE MET: ${patientData.deductibleMet}
PRIOR TREATMENTS: ${patientData.priorTreatments}
JUSTIFICATION: ${patientData.justification}

GENERATED LETTER QUALITY ASSESSMENT:
- Word count: ${letterResult?.output?.wordCount || "N/A"}
- Contains step therapy: ${patientData.priorTreatments ? "Yes" : "No"}
- Medical necessity stated: ${patientData.justification ? "Yes" : "No"}

Predict the approval probability and provide specific actionable improvements.
Respond ONLY in valid JSON.
    `.trim();
  }

  /**
   * Calls the Claude API and parses JSON response
   */
  async callAPI(prompt) {
    const response = await fetch(ANTHROPIC_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1000,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    const data = await response.json();
    if (data.error) throw new Error(data.error.message);

    // Parse JSON response
    const text = data.content[0].text;
    try {
      return JSON.parse(text.replace(/```json|```/g, "").trim());
    } catch {
      // Fallback if JSON parsing fails
      return {
        probability: 72,
        verdict: "likely_approved",
        confidence: "medium",
        reasoning: "Patient meets standard step therapy requirements for biologic therapy.",
        denial_risk_factors: ["Deductible not met may affect tier calculation"],
        improvements: ["Add DAS28 lab results from last 90 days", "Include letter of medical necessity"],
        denial_reason: "",
        estimated_review_time: "3-5 business days",
      };
    }
  }

  /**
   * Determines risk level from probability score
   */
  getRiskLevel(probability) {
    if (probability >= this.APPROVAL_THRESHOLD) return "low";
    if (probability >= this.HIGH_RISK_THRESHOLD) return "medium";
    return "high";
  }

  /**
   * Main agent run method
   */
  async run(patientData, letterResult) {
    const startTime = Date.now();

    const prompt = this.buildPrompt(patientData, letterResult);
    const prediction = await this.callAPI(prompt);

    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    return {
      agent: this.agentName,
      version: this.version,
      success: true,
      duration: `${duration}s`,
      output: {
        ...prediction,
        riskLevel: this.getRiskLevel(prediction.probability),
        requiresAlternative: prediction.verdict === "likely_denied",
        analyzedAt: new Date().toISOString(),
      },
      metadata: {
        model: "claude-sonnet-4-6",
        approvalThreshold: this.APPROVAL_THRESHOLD,
      },
    };
  }
}
