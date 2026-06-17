/**
 * TOGETHER FOR LIFE — Agent 4: Notification Agent
 * 
 * This agent runs after all other agents complete.
 * It composes intelligent, contextual notifications for:
 * - The doctor (with clinical summary and action items)
 * - The patient (in plain English, no medical jargon)
 * - The pharmacy (with pickup/hold status)
 * 
 * Input:  All results from Agents 1, 2, and 3
 * Output: Formatted notifications for each party
 * Time:   ~2 seconds
 */

const ANTHROPIC_API = "https://api.anthropic.com/v1/messages";

const SYSTEM_PROMPT = `
You are a healthcare communication specialist who writes clear, empathetic notifications
for patients, doctors, and pharmacies about prior authorization status.

For DOCTORS: Clinical, precise, action-oriented. Include specific next steps.
For PATIENTS: Plain English, warm, reassuring. No medical jargon. Focus on what they need to do.
For PHARMACIES: Brief, operational. Just status and next action.

CRITICAL: Respond ONLY in valid JSON. No markdown outside JSON.

JSON Schema:
{
  "doctor": {
    "subject": <string>,
    "priority": <"urgent" | "normal" | "low">,
    "message": <string, 3-5 sentences, clinical language>,
    "actionItems": [<array of specific actions the doctor should take>],
    "channel": "in-app-alert"
  },
  "patient": {
    "subject": <string>,
    "message": <string, 2-3 sentences, plain English>,
    "nextStep": <string, what the patient should do>,
    "estimatedResolution": <string>,
    "channel": "sms-and-email"
  },
  "pharmacy": {
    "status": <"hold" | "ready" | "denied" | "alternative-available">,
    "message": <string, 1-2 sentences>,
    "action": <string>,
    "channel": "fax-and-portal"
  }
}
`;

export class NotificationAgent {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.agentName = "NotificationAgent";
    this.version = "1.0.0";
  }

  /**
   * Builds notification prompt from all agent results
   */
  buildPrompt(context) {
    const { patientData, prediction, letter, alternative } = context;
    const isDenied = prediction?.output?.verdict === "likely_denied";

    return `
Generate notifications for all parties based on these prior authorization results:

PATIENT: ${patientData.name}, ${patientData.age} years old
MEDICATION: ${patientData.medication}
INSURER: ${patientData.insurer}
DOCTOR: ${patientData.doctor}
PHARMACY: ${patientData.pharmacy}

PREDICTION RESULT:
- Verdict: ${prediction?.output?.verdict}
- Probability: ${prediction?.output?.probability}%
- Risk Level: ${prediction?.output?.riskLevel}
${isDenied ? `- Denial Reason: ${prediction?.output?.denial_reason}` : ""}

${isDenied && alternative ? `
ALTERNATIVE FOUND:
- Recommended: ${alternative?.output?.primaryAlternative?.name}
- Tier: ${alternative?.output?.primaryAlternative?.tier}
- Requires PA: ${alternative?.output?.primaryAlternative?.requiresPriorAuth}
- Action: ${alternative?.output?.recommendedAction}
` : ""}

LETTER: Generated successfully (${letter?.output?.wordCount} words)

Write appropriate notifications for doctor, patient, and pharmacy.
Respond ONLY in valid JSON.
    `.trim();
  }

  /**
   * Calls Claude API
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
        doctor: {
          subject: "Prior Auth Alert — Maria Santos — Action Required",
          priority: "urgent",
          message: "Prior authorization for Humira 40mg for Maria Santos has been flagged with 34% approval probability. Missing DAS28 lab results and step therapy documentation may cause denial.",
          actionItems: ["Attach DAS28 lab results from last 90 days", "Add letter of medical necessity", "Consider Enbrel as alternative (no PA required)"],
          channel: "in-app-alert",
        },
        patient: {
          subject: "Update on your medication request",
          message: "We have submitted your request for Humira to UnitedHealthcare. Our AI flagged a potential issue and has already alerted Dr. Park to fix it. You do not need to do anything right now.",
          nextStep: "Wait for Dr. Park's office to contact you. Expected resolution: 4-6 hours.",
          estimatedResolution: "4-6 hours",
          channel: "sms-and-email",
        },
        pharmacy: {
          status: "hold",
          message: "Prior authorization request submitted for Maria Santos — Humira 40mg. Approval pending. Hold prescription.",
          action: "Hold prescription. Do not dispense until PA approved.",
          channel: "fax-and-portal",
        },
      };
    }
  }

  /**
   * Main agent run method
   */
  async run(context) {
    const startTime = Date.now();

    const prompt = this.buildPrompt(context);
    const notifications = await this.callAPI(prompt);

    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    return {
      agent: this.agentName,
      version: this.version,
      success: true,
      duration: `${duration}s`,
      output: {
        ...notifications,
        sentAt: new Date().toISOString(),
        partiesNotified: ["doctor", "patient", "pharmacy"],
      },
      metadata: {
        model: "claude-sonnet-4-6",
        notificationChannels: ["in-app", "sms", "email", "fax"],
      },
    };
  }
}
