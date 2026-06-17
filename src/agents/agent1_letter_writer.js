/**
 * TOGETHER FOR LIFE — Agent 1: Pre-Authorization Letter Writer
 * 
 * This agent reads patient diagnosis codes, insurer requirements,
 * and prior treatment history to write a clinically precise
 * prior authorization letter in seconds.
 * 
 * Input:  Patient case file (diagnosis, medications, insurer, doctor)
 * Output: Complete clinical prior authorization letter
 * Time:   ~4 seconds
 */

const ANTHROPIC_API = "https://api.anthropic.com/v1/messages";

const SYSTEM_PROMPT = `
You are a specialized medical prior authorization letter writer with deep expertise in:
- Clinical documentation standards
- Insurance authorization requirements
- ICD-10 and CPT coding
- Medical necessity criteria
- Step therapy documentation

Your letters are:
- Clinically precise and evidence-based
- Formatted to meet insurer requirements
- Written to maximize approval probability
- Compliant with HIPAA documentation standards

Always include:
1. Patient demographics and insurance information
2. Diagnosis with ICD-10 codes
3. Requested medication with CPT/HCPCS codes
4. Medical necessity justification
5. Step therapy documentation (prior treatments failed)
6. Clinical evidence supporting the request
7. Physician signature block
`;

export class LetterWriterAgent {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.agentName = "LetterWriterAgent";
    this.version = "1.0.0";
  }

  /**
   * Builds the prompt from patient data
   * @param {Object} patientData - Complete patient case file
   * @returns {string} Formatted prompt for the AI
   */
  buildPrompt(patientData) {
    return `
Write a complete prior authorization letter for the following patient case:

PATIENT INFORMATION:
- Name: ${patientData.name}
- Date of Birth: ${patientData.dob}
- Age: ${patientData.age}
- Insurance Plan: ${patientData.plan}
- Member ID: ${patientData.memberId || "TFL-2026-001"}

CLINICAL INFORMATION:
- Primary Diagnosis: ${patientData.diagnosis}
- ICD-10 Code: ${patientData.icd10}
- Requested Medication: ${patientData.medication}
- CPT/HCPCS Code: ${patientData.cpt}

PRESCRIBING PHYSICIAN:
- Name: ${patientData.doctor}
- Specialty: ${patientData.specialty || "Rheumatology"}

MEDICAL JUSTIFICATION:
${patientData.justification}

STEP THERAPY HISTORY (Prior treatments that failed):
${patientData.priorTreatments}

TARGET INSURER: ${patientData.insurer}

Write a complete, formal prior authorization letter that maximizes the chance of approval.
    `.trim();
  }

  /**
   * Validates patient data has required fields
   * @param {Object} patientData
   * @throws {Error} if required fields are missing
   */
  validate(patientData) {
    const required = ["name", "dob", "diagnosis", "icd10", "medication", "cpt", "insurer", "doctor", "justification"];
    const missing = required.filter(field => !patientData[field]);
    if (missing.length > 0) {
      throw new Error(`Missing required fields: ${missing.join(", ")}`);
    }
  }

  /**
   * Calls the Claude API
   * @param {string} prompt
   * @returns {string} Generated letter text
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
        max_tokens: 1500,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    const data = await response.json();
    if (data.error) throw new Error(data.error.message);
    return data.content[0].text;
  }

  /**
   * Main agent run method
   * @param {Object} patientData - Complete patient case file
   * @returns {Object} Letter result with metadata
   */
  async run(patientData) {
    const startTime = Date.now();

    // Validate input
    this.validate(patientData);

    // Build prompt
    const prompt = this.buildPrompt(patientData);

    // Call AI
    const letterText = await this.callAPI(prompt);

    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    return {
      agent: this.agentName,
      version: this.version,
      success: true,
      duration: `${duration}s`,
      output: {
        letter: letterText,
        wordCount: letterText.split(" ").length,
        generatedAt: new Date().toISOString(),
        patientName: patientData.name,
        insurer: patientData.insurer,
        medication: patientData.medication,
      },
      metadata: {
        model: "claude-sonnet-4-6",
        promptTokensEstimate: prompt.length / 4,
      },
    };
  }
}
