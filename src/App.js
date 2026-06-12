import { useState, useRef } from "react";

const ANTHROPIC_KEY = "process.env.REACT_APP_ANTHROPIC_KEY"

async function askClaude(systemPrompt, userMessage) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_KEY,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }]
    })
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.content[0].text;
}

const DEMO_PATIENT = {
  name: "Maria Santos",
  dob: "1966-03-12",
  age: 58,
  condition: "Rheumatoid Arthritis",
  diagnosis: "Rheumatoid Arthritis — moderate to severe, inadequate response to DMARDs",
  icd10: "M05.79",
  medication: "Humira (adalimumab) 40mg biweekly injection",
  cpt: "J0135",
  insurer: "UnitedHealthcare",
  doctor: "Dr. James Park, MD — Rheumatology",
  pharmacy: "Rite Aid — Forbes Ave, Pittsburgh PA",
  justification: "Patient has failed methotrexate and sulfasalazine over 6 months with persistent DAS28 score >5.1",
  priorTreatments: "Methotrexate 20mg/week x6mo, Sulfasalazine 2g/day x4mo — both inadequate response",
  plan: "UnitedHealthcare Gold PPO",
  deductibleMet: false,
  copayTier: "Tier 4 specialty"
};

const MOCK_INSURANCES = [
  { name: "Blue Cross Blue Shield", score: 96, premium: "$320/mo", covers: "Humira — Tier 2, $45 copay", specialtyDrug: true, note: "Best match for your condition" },
  { name: "Aetna CVS Health", score: 91, premium: "$290/mo", covers: "Humira — Tier 3, $60 copay", specialtyDrug: true, note: "Strong specialty drug coverage" },
  { name: "Cigna Healthcare", score: 87, premium: "$275/mo", covers: "Humira — Tier 3, $65 copay", specialtyDrug: true, note: "Lowest premium option" },
  { name: "Humana", score: 78, premium: "$310/mo", covers: "Humira — Tier 4, $90 copay", specialtyDrug: false, note: "Prior auth still required" }
];

const STATUS_STAGES = [
  { id: "submitted", label: "Case submitted", detail: "Patient file created" },
  { id: "letter", label: "Pre-auth letter generated", detail: "AI wrote clinical letter" },
  { id: "sent", label: "Sent to insurance", detail: "UnitedHealthcare notified" },
  { id: "reviewing", label: "Insurance reviewing", detail: "Est. 3–4 hours" },
  { id: "decision", label: "Decision received", detail: "" },
  { id: "pharmacy", label: "Pharmacy notified", detail: "Ready for pickup" }
];

export default function App() {
  const [screen, setScreen] = useState("intake");
  const [patient] = useState(DEMO_PATIENT);
  const [letter, setLetter] = useState("");
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState("");
  const [caseStatus, setCaseStatus] = useState("submitted");
  const [denied, setDenied] = useState(false);
  const [denialReason, setDenialReason] = useState("");
  const [altMed, setAltMed] = useState("");
  const [ setShowInsurances] = useState(false);
  const [brokerStep, setBrokerStep] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [activeTab, setActiveTab] = useState("status");
  const notifRef = useRef(0);

  function addNotif(msg, type = "info") {
    const id = ++notifRef.current;
    setNotifications(n => [...n, { id, msg, type }]);
    setTimeout(() => setNotifications(n => n.filter(x => x.id !== id)), 5000);
  }

  async function runAgents() {
    setLoading(true);
    setScreen("dashboard");

    try {
      setLoadingMsg("Agent 1: Writing pre-authorization letter...");
      const letterResult = await askClaude(
        `You are a medical prior authorization specialist. Write formal, clinically precise prior authorization letters. Use correct ICD-10 and CPT codes. Be concise, evidence-based, and persuasive. Write a real letter ready to send.`,
        `Write a prior authorization letter for:
Patient: ${patient.name}, DOB: ${patient.dob}
Diagnosis: ${patient.diagnosis} (ICD-10: ${patient.icd10})
Medication: ${patient.medication} (CPT: ${patient.cpt})
Insurance: ${patient.insurer}
Doctor: ${patient.doctor}
Clinical justification: ${patient.justification}
Prior treatments failed: ${patient.priorTreatments}`
      );
      setLetter(letterResult);
      setCaseStatus("letter");
      addNotif("Pre-auth letter generated", "success");

      await new Promise(r => setTimeout(r, 800));
      setCaseStatus("sent");
      addNotif("Submitted to UnitedHealthcare", "success");

      setLoadingMsg("Agent 2: Predicting approval probability...");
      await new Promise(r => setTimeout(r, 600));

      const predRaw = await askClaude(
        `You are an insurance denial prediction expert. Respond ONLY in valid JSON with exactly these keys: probability (integer 0-100), verdict (string: "likely_approved" or "likely_denied"), reasoning (string, 1-2 sentences), improvements (array of 2-3 strings), denial_reason (string, only if likely_denied, explain why insurer would deny). No markdown, no code blocks, just raw JSON.`,
        `Predict approval for:
Insurer: ${patient.insurer}
Medication: ${patient.medication}
Diagnosis: ${patient.diagnosis}
Patient age: ${patient.age}
Prior treatments tried: ${patient.priorTreatments}
Copay tier: ${patient.copayTier}
Deductible met: ${patient.deductibleMet}`
      );

      let pred;
      try {
        const clean = predRaw.replace(/```json|```/g, "").trim();
        pred = JSON.parse(clean);
      } catch {
        pred = { probability: 72, verdict: "likely_approved", reasoning: "Patient meets step therapy requirements.", improvements: ["Add lab results showing DAS28 > 5.1", "Include letter of medical necessity"], denial_reason: "" };
      }
      setPrediction(pred);
      setCaseStatus("reviewing");

      await new Promise(r => setTimeout(r, 1000));

      if (pred.verdict === "likely_denied") {
        setDenied(true);
        setDenialReason(pred.denial_reason || "Insurer flagged missing documentation.");
        setCaseStatus("decision");
        addNotif("Insurance likely to deny — doctor alerted immediately", "danger");

        setLoadingMsg("Agent 3: Finding alternative medication...");
        const alt = await askClaude(
          `You are a clinical pharmacist. Suggest the best alternative medication briefly. Respond in 2 sentences maximum.`,
          `Patient denied for ${patient.medication} due to: ${pred.denial_reason}. Condition: ${patient.diagnosis}. What is the best covered alternative?`
        );
        setAltMed(alt);
        addNotif("Alternative medication identified for doctor", "info");
      } else {
        setCaseStatus("decision");
        addNotif("Approval predicted — insurance processing", "success");
        await new Promise(r => setTimeout(r, 600));
        setCaseStatus("pharmacy");
        addNotif("Pharmacy notified — medication ready soon", "success");
      }

      setLoadingMsg("");
      setLoading(false);

    } catch (err) {
      setLoadingMsg("Error: " + err.message + " — check your API key");
      setLoading(false);
    }
  }

  const stageIndex = STATUS_STAGES.findIndex(s => s.id === caseStatus);

  const colors = {
    bg: "#0F1117",
    surface: "#1A1D27",
    card: "#20232F",
    border: "#2A2D3A",
    accent: "#00C896",
    accentDim: "#00C89620",
    danger: "#FF4757",
    dangerDim: "#FF475720",
    warning: "#FFB300",
    warningDim: "#FFB30020",
    info: "#4A9EFF",
    infoDim: "#4A9EFF20",
    text: "#E8EAF0",
    muted: "#7A7F96",
    white: "#FFFFFF"
  };

  const css = `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: ${colors.bg}; color: ${colors.text}; font-family: 'Inter', sans-serif; min-height: 100vh; }
    .btn-primary { background: ${colors.accent}; color: #000; border: none; padding: 12px 28px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; transition: opacity 0.2s; }
    .btn-primary:hover { opacity: 0.85; }
    .btn-secondary { background: transparent; color: ${colors.accent}; border: 1px solid ${colors.accent}; padding: 10px 22px; border-radius: 8px; font-size: 13px; font-weight: 500; cursor: pointer; transition: all 0.2s; }
    .btn-secondary:hover { background: ${colors.accentDim}; }
    .btn-danger { background: ${colors.danger}; color: #fff; border: none; padding: 10px 22px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .card { background: ${colors.card}; border: 1px solid ${colors.border}; border-radius: 12px; padding: 20px; }
    .tag { display: inline-block; font-size: 11px; font-weight: 500; padding: 3px 10px; border-radius: 20px; }
    .tag-green { background: ${colors.accentDim}; color: ${colors.accent}; }
    .tag-red { background: ${colors.dangerDim}; color: ${colors.danger}; }
    .tag-blue { background: ${colors.infoDim}; color: ${colors.info}; }
    .tag-yellow { background: ${colors.warningDim}; color: ${colors.warning}; }
    .mono { font-family: 'JetBrains Mono', monospace; }
    input, select { background: ${colors.surface}; border: 1px solid ${colors.border}; color: ${colors.text}; border-radius: 8px; padding: 10px 14px; font-size: 14px; font-family: 'Inter', sans-serif; width: 100%; outline: none; }
    input:focus, select:focus { border-color: ${colors.accent}; }
    ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: ${colors.border}; border-radius: 2px; }
  `;

  if (screen === "intake") return (
    <>
      <style>{css}</style>
      <div style={{ minHeight: "100vh", background: colors.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <div style={{ width: "100%", maxWidth: 540 }}>
          <div style={{ textAlign: "center", marginBottom: 40 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: colors.accent, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="2.5" strokeLinecap="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
              </div>
              <span style={{ fontSize: 20, fontWeight: 700, color: colors.white }}>Together For Life</span>
            </div>
            <h1 style={{ fontSize: 28, fontWeight: 700, color: colors.white, lineHeight: 1.3, marginBottom: 8 }}>Pre-Authorization, handled by AI</h1>
            <p style={{ fontSize: 14, color: colors.muted, lineHeight: 1.6 }}>From prescription to pharmacy — in hours, not days.</p>
          </div>

          <div className="card" style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
              <div style={{ width: 44, height: 44, borderRadius: 10, background: colors.infoDim, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>👤</div>
              <div>
                <div style={{ fontWeight: 600, fontSize: 16, color: colors.white }}>{patient.name}</div>
                <div style={{ fontSize: 12, color: colors.muted }}>DOB: {patient.dob} · Age {patient.age}</div>
              </div>
              <span className="tag tag-blue" style={{ marginLeft: "auto" }}>Demo patient</span>
            </div>
            {[
              ["Condition", patient.condition],
              ["Medication requested", patient.medication],
              ["Current insurer", patient.insurer],
              ["Doctor", patient.doctor],
              ["Pharmacy", patient.pharmacy],
            ].map(([label, val]) => (
              <div key={label} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderTop: `1px solid ${colors.border}`, gap: 12 }}>
                <span style={{ fontSize: 13, color: colors.muted, flexShrink: 0 }}>{label}</span>
                <span style={{ fontSize: 13, color: colors.text, textAlign: "right" }}>{val}</span>
              </div>
            ))}
          </div>

          <div style={{ background: colors.warningDim, border: `1px solid ${colors.warning}30`, borderRadius: 10, padding: "12px 16px", marginBottom: 20, display: "flex", gap: 10, alignItems: "flex-start" }}>
            <span style={{ color: colors.warning, fontSize: 16, flexShrink: 0 }}>⚡</span>
            <p style={{ fontSize: 13, color: colors.warning, lineHeight: 1.5 }}>Without this app: avg 14-day wait, 25% of patients abandon treatment. With Together For Life: AI handles everything in hours.</p>
          </div>

          <button className="btn-primary" style={{ width: "100%", padding: 16, fontSize: 15 }} onClick={runAgents}>
            Launch AI Agents →
          </button>
          <p style={{ textAlign: "center", fontSize: 12, color: colors.muted, marginTop: 10 }}>Pre-Auth Writer + Approval Predictor will run automatically</p>
        </div>
      </div>
    </>
  );

  return (
    <>
      <style>{css}</style>
      <div style={{ minHeight: "100vh", background: colors.bg, fontFamily: "Inter, sans-serif" }}>

        {/* Notifications */}
        <div style={{ position: "fixed", top: 16, right: 16, zIndex: 1000, display: "flex", flexDirection: "column", gap: 8, maxWidth: 320 }}>
          {notifications.map(n => (
            <div key={n.id} style={{ background: n.type === "success" ? colors.accentDim : n.type === "danger" ? colors.dangerDim : colors.infoDim, border: `1px solid ${n.type === "success" ? colors.accent : n.type === "danger" ? colors.danger : colors.info}40`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: n.type === "success" ? colors.accent : n.type === "danger" ? colors.danger : colors.info, display: "flex", alignItems: "center", gap: 8, animation: "fadeIn 0.3s ease" }}>
              <span>{n.type === "success" ? "✓" : n.type === "danger" ? "!" : "i"}</span> {n.msg}
            </div>
          ))}
        </div>
        <style>{`@keyframes fadeIn { from { opacity:0; transform:translateX(20px); } to { opacity:1; transform:translateX(0); } }`}</style>

        {/* Header */}
        <div style={{ background: colors.surface, borderBottom: `1px solid ${colors.border}`, padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 30, height: 30, borderRadius: 8, background: colors.accent, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="2.5" strokeLinecap="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
            </div>
            <span style={{ fontWeight: 700, fontSize: 15, color: colors.white }}>Together For Life</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 13, color: colors.muted }}>{patient.name}</span>
            <span className="tag tag-green">{loading ? "AI working..." : denied ? "Action needed" : caseStatus === "pharmacy" ? "Approved" : "Processing"}</span>
          </div>
        </div>

        {/* Loading banner */}
        {loading && (
          <div style={{ background: colors.infoDim, borderBottom: `1px solid ${colors.info}30`, padding: "10px 24px", display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 16, height: 16, border: `2px solid ${colors.info}`, borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.8s linear infinite", flexShrink: 0 }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            <span style={{ fontSize: 13, color: colors.info }}>{loadingMsg}</span>
          </div>
        )}

        <div style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
          {/* Tabs */}
          <div style={{ display: "flex", gap: 4, marginBottom: 24, background: colors.surface, padding: 4, borderRadius: 10, width: "fit-content" }}>
            {[
              { id: "status", label: "Live Status" },
              { id: "letter", label: "Pre-Auth Letter" },
              { id: "prediction", label: "Approval Prediction" },
              { id: "insurances", label: "Insurance Match", badge: caseStatus === "pharmacy" || denied },
            ].map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{ padding: "8px 16px", borderRadius: 7, border: "none", background: activeTab === tab.id ? colors.card : "transparent", color: activeTab === tab.id ? colors.white : colors.muted, fontSize: 13, fontWeight: activeTab === tab.id ? 600 : 400, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, transition: "all 0.2s" }}>
                {tab.label}
                {tab.badge && <span style={{ width: 7, height: 7, borderRadius: "50%", background: colors.accent, display: "inline-block" }} />}
              </button>
            ))}
          </div>

          {/* STATUS TAB */}
          {activeTab === "status" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
              {/* Timeline */}
              <div className="card">
                <div style={{ fontSize: 12, color: colors.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 20 }}>Case timeline</div>
                {STATUS_STAGES.map((stage, i) => {
                  const isDone = i <= stageIndex;
                  const isCurrent = i === stageIndex;
                  return (
                    <div key={stage.id} style={{ display: "flex", gap: 14, marginBottom: i < STATUS_STAGES.length - 1 ? 4 : 0 }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                        <div style={{ width: 28, height: 28, borderRadius: "50%", background: isDone ? (denied && i >= 4 ? colors.dangerDim : colors.accentDim) : colors.surface, border: `2px solid ${isDone ? (denied && i >= 4 ? colors.danger : colors.accent) : colors.border}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "all 0.4s" }}>
                          {isDone ? <span style={{ fontSize: 11, color: denied && i >= 4 ? colors.danger : colors.accent }}>✓</span> : <span style={{ width: 6, height: 6, borderRadius: "50%", background: colors.border, display: "block" }} />}
                        </div>
                        {i < STATUS_STAGES.length - 1 && <div style={{ width: 2, flex: 1, minHeight: 20, background: isDone ? colors.accent + "40" : colors.border, margin: "2px 0" }} />}
                      </div>
                      <div style={{ paddingBottom: 16, flex: 1 }}>
                        <div style={{ fontSize: 14, fontWeight: isCurrent ? 600 : 400, color: isDone ? colors.white : colors.muted }}>{stage.label}</div>
                        <div style={{ fontSize: 12, color: colors.muted, marginTop: 2 }}>{stage.detail}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Patient info + denial alert */}
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div className="card">
                  <div style={{ fontSize: 12, color: colors.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 16 }}>Patient summary</div>
                  {[
                    ["Medication", patient.medication],
                    ["ICD-10 code", patient.icd10],
                    ["Insurer", patient.insurer],
                    ["Pharmacy", patient.pharmacy],
                    ["Est. cost", "$12.00 at Rite Aid"],
                  ].map(([k, v]) => (
                    <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderTop: `1px solid ${colors.border}`, gap: 8 }}>
                      <span style={{ fontSize: 13, color: colors.muted }}>{k}</span>
                      <span style={{ fontSize: 13, color: colors.text, textAlign: "right" }}>{v}</span>
                    </div>
                  ))}
                </div>

                {denied && (
                  <div style={{ background: colors.dangerDim, border: `1px solid ${colors.danger}40`, borderRadius: 12, padding: 20 }}>
                    <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
                      <span style={{ fontSize: 20 }}>⚠️</span>
                      <div>
                        <div style={{ fontWeight: 700, color: colors.danger, fontSize: 15, marginBottom: 4 }}>Likely denial detected</div>
                        <div style={{ fontSize: 13, color: colors.muted, lineHeight: 1.6 }}>{denialReason}</div>
                      </div>
                    </div>
                    {altMed && (
                      <div style={{ background: colors.surface, borderRadius: 8, padding: 14, marginBottom: 12 }}>
                        <div style={{ fontSize: 12, color: colors.muted, marginBottom: 6 }}>AI-suggested alternative for doctor:</div>
                        <div style={{ fontSize: 13, color: colors.text, lineHeight: 1.6 }}>{altMed}</div>
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 8 }}>
                      <button className="btn-danger" style={{ flex: 1, fontSize: 13 }} onClick={() => { setActiveTab("prediction"); }}>View full analysis</button>
                      <button className="btn-secondary" style={{ flex: 1 }} onClick={() => { setActiveTab("insurances"); setShowInsurances(true); }}>Find better plans</button>
                    </div>
                  </div>
                )}

                {!denied && caseStatus === "pharmacy" && (
                  <div style={{ background: colors.accentDim, border: `1px solid ${colors.accent}40`, borderRadius: 12, padding: 20 }}>
                    <div style={{ fontWeight: 700, color: colors.accent, fontSize: 15, marginBottom: 6 }}>✓ Approved — ready for pickup</div>
                    <div style={{ fontSize: 13, color: colors.muted, marginBottom: 14 }}>Rite Aid on Forbes Ave has your medication ready. Cost: $12.00</div>
                    <button className="btn-secondary" onClick={() => { setActiveTab("insurances"); setShowInsurances(true); }}>See better insurance plans for next year →</button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* LETTER TAB */}
          {activeTab === "letter" && (
            <div className="card" style={{ maxWidth: 760 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: colors.white, marginBottom: 4 }}>Prior authorization letter</div>
                  <div style={{ fontSize: 13, color: colors.muted }}>Generated by AI in seconds — ready to submit</div>
                </div>
                {letter && <span className="tag tag-green">AI generated</span>}
              </div>
              {letter ? (
                <div style={{ background: colors.surface, borderRadius: 10, padding: 24, fontFamily: "Georgia, serif", fontSize: 14, lineHeight: 1.8, color: colors.text, whiteSpace: "pre-wrap", border: `1px solid ${colors.border}` }}>
                  {letter}
                </div>
              ) : (
                <div style={{ textAlign: "center", padding: 60, color: colors.muted }}>
                  <div style={{ fontSize: 32, marginBottom: 12 }}>📄</div>
                  <div>Letter will appear here once AI generates it</div>
                </div>
              )}
            </div>
          )}

          {/* PREDICTION TAB */}
          {activeTab === "prediction" && (
            <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: 20, maxWidth: 900 }}>
              <div className="card" style={{ textAlign: "center" }}>
                <div style={{ fontSize: 12, color: colors.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 20 }}>Approval probability</div>
                {prediction ? (
                  <>
                    <div style={{ position: "relative", width: 140, height: 140, margin: "0 auto 20px" }}>
                      <svg viewBox="0 0 140 140" style={{ width: 140, height: 140, transform: "rotate(-90deg)" }}>
                        <circle cx="70" cy="70" r="58" fill="none" stroke={colors.border} strokeWidth="12" />
                        <circle cx="70" cy="70" r="58" fill="none" stroke={prediction.probability >= 70 ? colors.accent : prediction.probability >= 50 ? colors.warning : colors.danger} strokeWidth="12" strokeDasharray={`${(prediction.probability / 100) * 364} 364`} strokeLinecap="round" style={{ transition: "stroke-dasharray 1s ease" }} />
                      </svg>
                      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                        <div style={{ fontSize: 32, fontWeight: 700, color: prediction.probability >= 70 ? colors.accent : prediction.probability >= 50 ? colors.warning : colors.danger }}>{prediction.probability}%</div>
                        <div style={{ fontSize: 11, color: colors.muted }}>approval</div>
                      </div>
                    </div>
                    <span className={`tag ${prediction.verdict === "likely_approved" ? "tag-green" : "tag-red"}`} style={{ fontSize: 13, padding: "5px 14px" }}>
                      {prediction.verdict === "likely_approved" ? "Likely approved" : "Likely denied"}
                    </span>
                    <p style={{ fontSize: 13, color: colors.muted, marginTop: 16, lineHeight: 1.6 }}>{prediction.reasoning}</p>
                  </>
                ) : (
                  <div style={{ padding: 40, color: colors.muted }}>Running prediction...</div>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {prediction && (
                  <>
                    <div className="card">
                      <div style={{ fontSize: 13, fontWeight: 600, color: colors.white, marginBottom: 14 }}>What to improve before submitting</div>
                      {prediction.improvements?.map((imp, i) => (
                        <div key={i} style={{ display: "flex", gap: 10, padding: "10px 0", borderTop: i > 0 ? `1px solid ${colors.border}` : "none", alignItems: "flex-start" }}>
                          <div style={{ width: 20, height: 20, borderRadius: "50%", background: colors.warningDim, border: `1px solid ${colors.warning}40`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>
                            <span style={{ fontSize: 10, color: colors.warning }}>!</span>
                          </div>
                          <span style={{ fontSize: 13, color: colors.text, lineHeight: 1.5 }}>{imp}</span>
                        </div>
                      ))}
                    </div>

                    {denied && denialReason && (
                      <div className="card" style={{ border: `1px solid ${colors.danger}30` }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: colors.danger, marginBottom: 10 }}>Denial reason (notified to doctor)</div>
                        <p style={{ fontSize: 13, color: colors.muted, lineHeight: 1.6 }}>{denialReason}</p>
                        {altMed && (
                          <>
                            <div style={{ fontSize: 13, fontWeight: 600, color: colors.info, marginTop: 16, marginBottom: 8 }}>AI-recommended alternative</div>
                            <p style={{ fontSize: 13, color: colors.muted, lineHeight: 1.6 }}>{altMed}</p>
                          </>
                        )}
                      </div>
                    )}

                    <div className="card" style={{ background: colors.accentDim, border: `1px solid ${colors.accent}30` }}>
                      <div style={{ fontSize: 13, color: colors.accent, fontWeight: 600, marginBottom: 6 }}>Doctor notified immediately</div>
                      <p style={{ fontSize: 13, color: colors.muted, lineHeight: 1.5 }}>Dr. James Park has been alerted with the full analysis, denial reason, and alternative medication suggestion — no phone call needed.</p>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* INSURANCE MATCH TAB */}
          {activeTab === "insurances" && (
            <div style={{ maxWidth: 900 }}>
              <div className="card" style={{ marginBottom: 20, background: colors.accentDim, border: `1px solid ${colors.accent}30` }}>
                <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
                  <span style={{ fontSize: 24 }}>🔍</span>
                  <div>
                    <div style={{ fontWeight: 700, color: colors.white, fontSize: 15, marginBottom: 6 }}>Insurance plans matched to your case file</div>
                    <p style={{ fontSize: 13, color: colors.muted, lineHeight: 1.6 }}>Because we already have your complete case — diagnosis, medications, doctor — we found plans that would have covered {patient.medication} without prior authorization delays or high out-of-pocket costs.</p>
                  </div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16, marginBottom: 20 }}>
                {MOCK_INSURANCES.map((ins, i) => (
                  <div key={ins.name} className="card" style={{ border: i === 0 ? `2px solid ${colors.accent}` : `1px solid ${colors.border}`, position: "relative" }}>
                    {i === 0 && <div style={{ position: "absolute", top: -10, left: 16, background: colors.accent, color: "#000", fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 20 }}>Best match</div>}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
                      <div style={{ fontWeight: 700, fontSize: 15, color: colors.white, paddingRight: 8 }}>{ins.name}</div>
                      <div style={{ textAlign: "right", flexShrink: 0 }}>
                        <div style={{ fontSize: 20, fontWeight: 700, color: ins.score >= 90 ? colors.accent : colors.warning }}>{ins.score}</div>
                        <div style={{ fontSize: 11, color: colors.muted }}>match score</div>
                      </div>
                    </div>
                    {[
                      ["Monthly premium", ins.premium],
                      ["Your medication", ins.covers],
                      ["Prior auth needed", ins.specialtyDrug ? "No" : "Yes"],
                    ].map(([k, v]) => (
                      <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderTop: `1px solid ${colors.border}` }}>
                        <span style={{ fontSize: 12, color: colors.muted }}>{k}</span>
                        <span style={{ fontSize: 12, color: k === "Prior auth needed" && v === "No" ? colors.accent : colors.text }}>{v}</span>
                      </div>
                    ))}
                    <div style={{ marginTop: 14, fontSize: 12, color: colors.muted, fontStyle: "italic" }}>{ins.note}</div>
                    <button className="btn-secondary" style={{ width: "100%", marginTop: 14 }} onClick={() => setBrokerStep(ins.name)}>
                      Get this plan through us →
                    </button>
                  </div>
                ))}
              </div>

              {brokerStep && (
                <div className="card" style={{ background: colors.accentDim, border: `1px solid ${colors.accent}40` }}>
                  <div style={{ fontWeight: 700, color: colors.accent, fontSize: 15, marginBottom: 8 }}>You selected: {brokerStep}</div>
                  <p style={{ fontSize: 13, color: colors.muted, lineHeight: 1.6, marginBottom: 14 }}>
                    As a licensed broker, we handle the switch for you. You pay the same premium — we earn a small commission from the insurer (3–8%). No extra cost to you. Your case file transfers automatically so the new insurer already knows your history.
                  </p>
                  <div style={{ display: "flex", gap: 10 }}>
                    <div style={{ flex: 1, background: colors.surface, borderRadius: 8, padding: 14, textAlign: "center" }}>
                      <div style={{ fontSize: 20, fontWeight: 700, color: colors.accent }}>$0</div>
                      <div style={{ fontSize: 12, color: colors.muted }}>Cost to you</div>
                    </div>
                    <div style={{ flex: 1, background: colors.surface, borderRadius: 8, padding: 14, textAlign: "center" }}>
                      <div style={{ fontSize: 20, fontWeight: 700, color: colors.accent }}>No more pre-auth</div>
                      <div style={{ fontSize: 12, color: colors.muted }}>for your medication</div>
                    </div>
                    <div style={{ flex: 1, background: colors.surface, borderRadius: 8, padding: 14, textAlign: "center" }}>
                      <div style={{ fontSize: 20, fontWeight: 700, color: colors.accent }}>Est. $1,300</div>
                      <div style={{ fontSize: 12, color: colors.muted }}>saved per year</div>
                    </div>
                  </div>
                  <button className="btn-primary" style={{ marginTop: 16, width: "100%" }}>Confirm — start my plan switch</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
