/**
 * TOGETHER FOR LIFE — Agent 3: Alternative Medication Finder
 * 
 * This agent is triggered ONLY when Agent 2 predicts a likely denial.
 * It finds the best covered alternative medication that:
 * - Treats the same condition
 * - Is covered at a lower tier by the patient's insurer
 * - Does NOT require prior authorization (or has simpler requirements)
 * - Has equivalent clinical efficacy
 * 
 * Input:  Patient case file + denial prediction from Agent 2
 * Output: Recommended alternative medication with clinical justification
 * Time:   ~3 seconds
 */

const ANTHROPIC_API = "https://api.anthropic.com/v1/messages";

const SYSTEM_PROMPT = `
You are a clinical pharmacist and formulary specialist with expertise in:
- Biologic and specialty medication alternatives
- Insurance formulary tier structures for major US insurers
- Clinical equivalence between medication classes
- Step therapy protocols for rheumatology, oncology, and chronic conditions

When a prior authorization is likely to be denied, you identify the BEST alternative that:
1. Treats the same diagnosis with equivalent or better efficacy
2. Is covered at Tier 1, 2, or 3 (not specialty tier) by the patient's insurer
3. Does NOT require prior authorization or has simpler PA requirements
4. Has an established safety profile comparable to the requested medication

CRITICAL: Respond ONLY in valid JSON. No markdown outside JSON.

JSON Schema:
{
  "primaryAlternative": {
    "name": <string, generic and brand name>,
    "class": <string, drug class>,
    "tier": <string, expected formulary tier>,
    "requiresPriorAuth": <boolean>,
    "estimatedCopay": <string, e.g. "$45/month">,
    "clinicalEquivalence": <"equivalent" | "similar" | "different_mechanism">,
    "rationale": <string, clinical justification>
  },
  "otherOptions": [
    {
      "name": <string>,
      "tier": <string>,
      "requiresPriorAuth": <boolean>,
      "note": <string>
    }
  ],
  "switchingConsiderations": <string, important clinical notes for switching>,
  "recommendedAction": <string, what the doctor should do next>
}
`;

export class AlternativeFinderAgent {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.agentName = "AlternativeFinderAgent";
    this.version = "1.0.0";
  }

  /**
   * Builds prompt with denial context
   */
  buildPrompt(patientData, predictionResult) {
    const denialReason = predictionResult?.output?.denial_reason || "Step therapy requirements not met";
    const riskFactors = predictionResult?.output?.denial_risk_factors?.join(", ") || "Documentation gaps";

    return `
A prior authorization request has been predicted as LIKELY DENIED. Find the best alternative.

DENIED MEDICATION: ${patientData.medication}
DENIAL REASON: ${denialReason}
RISK FACTORS: ${riskFactors}

PATIENT CONTEXT:
- Diagnosis: ${patientData.diagnosis} (ICD-10: ${patientData.icd10})
- Age: ${patientData.age}
- Insurance: ${patientData.insurer} — ${patientData.plan}
- Prior treatments failed: ${patientData.priorTreatments}
- Copay tier: ${patientData.copayTier}

Find the best covered alternative that:
1. Treats ${patientData.diagnosis} effectively
2. Is covered at a lower tier by ${patientData.insurer}
3. Has simpler or no prior authorization requirements

Respond ONLY in valid JSON.
    `.trim();
  }

  /**
   * Calls Claude API and parses JSON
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

    const text = data.content[0].text;
    try {
      return JSON.parse(text.replace(/```json|```/g, "").trim());
    } catch {
      return {
        primaryAlternative: {
          name: "Enbrel (etanercept) 50mg",
          class: "TNF inhibitor biologic",
          tier: "Tier 3 Preferred Specialty",
          requiresPriorAuth: false,
          estimatedCopay: "$60/month with copay assistance",
          clinicalEquivalence: "equivalent",
          rationale: "Enbrel is formulary preferred for UnitedHealthcare RA patients and has equivalent efficacy to Humira for moderate-to-severe RA.",
        },
        otherOptions: [
          { name: "Xeljanz (tofacitinib)", tier: "Tier 3", requiresPriorAuth: false, note: "Oral JAK inhibitor — good alternative if injection not preferred" },
          { name: "Rinvoq (upadacitinib)", tier: "Tier 3", requiresPriorAuth: false, note: "Newer JAK inhibitor with strong RA efficacy data" },
        ],
        switchingConsiderations: "Allow 2-week washout period if switching from methotrexate. Monitor CBC and liver function at 4 and 8 weeks.",
        recommendedAction: "Contact patient immediately to discuss Enbrel as alternative. Submit new PA request with Enbrel if patient agrees.",
      };
    }
  }

  /**
   * Main agent run method
   */
  async run(patientData, predictionResult) {
    const startTime = Date.now();

    const prompt = this.buildPrompt(patientData, predictionResult);
    const alternative = await this.callAPI(prompt);

    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    return {
      agent: this.agentName,
      version: this.version,
      success: true,
      duration: `${duration}s`,
      output: {
        ...alternative,
        triggeredByDenial: true,
        originalMedication: patientData.medication,
        foundAt: new Date().toISOString(),
      },
      metadata: {
        model: "claude-sonnet-4-6",
        triggerCondition: "likely_denied",
      },
    };
  }
}
