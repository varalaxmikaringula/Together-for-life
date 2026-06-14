/* eslint-disable no-unused-vars */
import { useState, useRef, useEffect } from "react";

const ANTHROPIC_KEY = process.env.REACT_APP_ANTHROPIC_KEY || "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";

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

const PATIENT = {
  name: "Maria Santos", dob: "1966-03-12", age: 58,
  condition: "Rheumatoid Arthritis",
  diagnosis: "Rheumatoid Arthritis — moderate to severe, inadequate response to DMARDs",
  icd10: "M05.79", medication: "Humira (adalimumab) 40mg biweekly injection",
  cpt: "J0135", insurer: "UnitedHealthcare",
  doctor: "Dr. James Park, MD — Rheumatology",
  pharmacy: "Rite Aid — Forbes Ave, Pittsburgh PA",
  justification: "Patient has failed methotrexate and sulfasalazine over 6 months with persistent DAS28 score >5.1",
  priorTreatments: "Methotrexate 20mg/week x6mo, Sulfasalazine 2g/day x4mo — both inadequate response",
  plan: "UnitedHealthcare Gold PPO", deductibleMet: false, copayTier: "Tier 4 specialty"
};

const INSURANCES = [
  { name: "Blue Cross Blue Shield", score: 96, premium: "$320/mo", covers: "Humira — Tier 2, $45 copay", noAuth: true, note: "Best match for your condition" },
  { name: "Aetna CVS Health", score: 91, premium: "$290/mo", covers: "Humira — Tier 3, $60 copay", noAuth: true, note: "Lowest premium option" },
  { name: "Cigna Healthcare", score: 87, premium: "$275/mo", covers: "Humira — Tier 3, $65 copay", noAuth: true, note: "Strong network coverage" },
  { name: "Humana", score: 78, premium: "$310/mo", covers: "Humira — Tier 4, $90 copay", noAuth: false, note: "Prior auth still required" }
];

const STAGES = [
  { id: "submitted", label: "Case submitted", detail: "Patient file created" },
  { id: "letter", label: "Pre-auth letter generated", detail: "AI wrote clinical letter" },
  { id: "sent", label: "Sent to insurance", detail: "UnitedHealthcare notified" },
  { id: "reviewing", label: "Insurance reviewing", detail: "Est. 3–4 hours" },
  { id: "decision", label: "Decision received", detail: "" },
  { id: "pharmacy", label: "Pharmacy notified", detail: "Ready for pickup" }
];

const DOCTOR_CASES = [
  { id: "C001", patient: "Maria Santos", medication: "Humira 40mg", status: "reviewing", score: 34, urgent: true },
  { id: "C002", patient: "John Williams", medication: "Keytruda 200mg", status: "approved", score: 91, urgent: false },
  { id: "C003", patient: "Priya Patel", medication: "Ozempic 1mg", status: "letter", score: 78, urgent: false },
  { id: "C004", patient: "Robert Chen", medication: "Jardiance 25mg", status: "submitted", score: 85, urgent: false },
];

export default function App() {
  const [view, setView] = useState("home");
  const [activeTab, setActiveTab] = useState("status");
  const [caseStatus, setCaseStatus] = useState("submitted");
  const [letter, setLetter] = useState("");
  const [prediction, setPrediction] = useState(null);
  const [denied, setDenied] = useState(false);
  const [denialReason, setDenialReason] = useState("");
  const [altMed, setAltMed] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [chatMessages, setChatMessages] = useState([
    { from: "system", text: "Welcome to Together For Life. All parties are connected. How can we help?" },
    { from: "insurance", text: "UnitedHealthcare: We have received the prior authorization request for Humira 40mg. Case ID: TFL-2026-001." },
    { from: "pharmacy", text: "Rite Aid Forbes Ave: We are holding the prescription and will notify when ready for pickup." },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceText, setVoiceText] = useState("");
  const [voiceResponse, setVoiceResponse] = useState("");
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [brokerSelected, setBrokerSelected] = useState(null);
  const notifId = useRef(0);
  const chatEndRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  function addNotif(msg, type = "info") {
    const id = ++notifId.current;
    setNotifications(n => [...n, { id, msg, type }]);
    setTimeout(() => setNotifications(n => n.filter(x => x.id !== id)), 5000);
  }

  async function runAgents() {
    setLoading(true);
    setView("patient");
    try {
      setLoadingMsg("Agent 1: Writing pre-authorization letter...");
      const letterResult = await askClaude(
        `You are a medical prior authorization specialist. Write formal, clinically precise prior authorization letters. Use correct ICD-10 and CPT codes. Be concise and persuasive.`,
        `Write a prior authorization letter for:
Patient: ${PATIENT.name}, DOB: ${PATIENT.dob}
Diagnosis: ${PATIENT.diagnosis} (ICD-10: ${PATIENT.icd10})
Medication: ${PATIENT.medication} (CPT: ${PATIENT.cpt})
Insurance: ${PATIENT.insurer}
Doctor: ${PATIENT.doctor}
Justification: ${PATIENT.justification}
Prior treatments: ${PATIENT.priorTreatments}`
      );
      setLetter(letterResult);
      setCaseStatus("letter");
      addNotif("Pre-auth letter generated by AI", "success");
      await new Promise(r => setTimeout(r, 600));
      setCaseStatus("sent");
      addNotif("Submitted to UnitedHealthcare", "success");
      setLoadingMsg("Agent 2: Predicting approval...");
      await new Promise(r => setTimeout(r, 500));
      const predRaw = await askClaude(
        `You are an insurance denial prediction expert. Respond ONLY in valid JSON: probability (0-100), verdict ("likely_approved" or "likely_denied"), reasoning (1-2 sentences), improvements (array of 2-3 strings), denial_reason (string if denied). No markdown.`,
        `Predict approval for: Insurer: ${PATIENT.insurer}, Medication: ${PATIENT.medication}, Diagnosis: ${PATIENT.diagnosis}, Age: ${PATIENT.age}, Prior treatments: ${PATIENT.priorTreatments}, Copay tier: ${PATIENT.copayTier}, Deductible met: ${PATIENT.deductibleMet}`
      );
      let pred;
      try { pred = JSON.parse(predRaw.replace(/```json|```/g, "").trim()); }
      catch { pred = { probability: 72, verdict: "likely_approved", reasoning: "Patient meets step therapy.", improvements: ["Add DAS28 lab results", "Include letter of necessity"], denial_reason: "" }; }
      setPrediction(pred);
      setCaseStatus("reviewing");
      await new Promise(r => setTimeout(r, 800));
      if (pred.verdict === "likely_denied") {
        setDenied(true);
        setDenialReason(pred.denial_reason || "Missing documentation flagged.");
        setCaseStatus("decision");
        addNotif("⚠️ Denial predicted — doctor alerted instantly", "danger");
        setLoadingMsg("Agent 3: Finding alternative medication...");
        const alt = await askClaude(`You are a clinical pharmacist. Suggest best alternative in 2 sentences.`, `Patient denied for ${PATIENT.medication} due to: ${pred.denial_reason}. Condition: ${PATIENT.diagnosis}. Best covered alternative?`);
        setAltMed(alt);
        addNotif("Alternative medication found for doctor", "info");
      } else {
        setCaseStatus("decision");
        addNotif("Approval predicted — processing", "success");
        await new Promise(r => setTimeout(r, 500));
        setCaseStatus("pharmacy");
        addNotif("✓ Pharmacy notified — ready soon", "success");
      }
      setLoadingMsg("");
      setLoading(false);
    } catch (err) {
      setLoadingMsg("Error: " + err.message);
      setLoading(false);
    }
  }

  async function sendChat(msg) {
    if (!msg.trim()) return;
    setChatMessages(m => [...m, { from: "patient", text: msg }]);
    setChatInput("");
    setChatLoading(true);
    try {
      const reply = await askClaude(
        `You are a healthcare coordination assistant for Together For Life. You help patients, doctors, pharmacies, and insurance companies communicate. You have access to this case: Patient: ${PATIENT.name}, Medication: ${PATIENT.medication}, Insurer: ${PATIENT.insurer}, Status: ${caseStatus}. Reply helpfully and concisely as the system coordinator.`,
        msg
      );
      setChatMessages(m => [...m, { from: "system", text: reply }]);
    } catch { setChatMessages(m => [...m, { from: "system", text: "Sorry, I couldn't process that. Please try again." }]); }
    setChatLoading(false);
  }

  async function handleVoice() {
    if (!voiceText.trim()) return;
    setVoiceLoading(true);
    setVoiceResponse("");
    try {
      const reply = await askClaude(
        `You are a friendly voice assistant for Together For Life healthcare app. The patient is ${PATIENT.name}, 58 years old with Rheumatoid Arthritis. Her pre-auth case for Humira is in status: ${caseStatus}. Answer in 2-3 short sentences, like you are speaking to her directly. Be warm and reassuring.`,
        voiceText
      );
      setVoiceResponse(reply);
    } catch { setVoiceResponse("I'm sorry, I couldn't process that. Please try again."); }
    setVoiceLoading(false);
  }

  function startVoiceRecognition() {
    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      setVoiceText("Voice not supported in this browser. Please type your question below.");
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SR();
    recognition.lang = 'en-US';
    recognition.onresult = (e) => { setVoiceText(e.results[0][0].transcript); setVoiceActive(false); };
    recognition.onerror = () => { setVoiceActive(false); };
    recognition.onend = () => setVoiceActive(false);
    recognitionRef.current = recognition;
    recognition.start();
    setVoiceActive(true);
  }

  const stageIdx = STAGES.findIndex(s => s.id === caseStatus);

  const C = {
    bg: "#0F1117", surface: "#1A1D27", card: "#20232F", border: "#2A2D3A",
    teal: "#00C896", danger: "#FF4757", blue: "#4A9EFF", amber: "#FFB300",
    text: "#E8EAF0", muted: "#7A7F96", white: "#FFFFFF"
  };

  const css = `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
    *{box-sizing:border-box;margin:0;padding:0}
    body{background:${C.bg};color:${C.text};font-family:'Inter',sans-serif;min-height:100vh}
    .btn{border:none;cursor:pointer;font-family:'Inter',sans-serif;transition:all .2s;border-radius:8px;font-weight:500}
    .btn-teal{background:${C.teal};color:#000;padding:10px 20px;font-size:13px}
    .btn-teal:hover{opacity:.85}
    .btn-outline{background:transparent;border:1px solid ${C.teal};color:${C.teal};padding:8px 16px;font-size:12px}
    .btn-outline:hover{background:${C.teal}20}
    .btn-danger{background:${C.danger};color:#fff;padding:8px 16px;font-size:12px}
    .btn-sm{padding:6px 12px;font-size:12px}
    .card{background:${C.card};border:.5px solid ${C.border};border-radius:10px;padding:14px}
    .tag{display:inline-block;font-size:11px;font-weight:500;padding:2px 9px;border-radius:20px}
    .tag-teal{background:${C.teal}20;color:${C.teal}}
    .tag-red{background:${C.danger}20;color:${C.danger}}
    .tag-blue{background:${C.blue}20;color:${C.blue}}
    .tag-amber{background:${C.amber}20;color:${C.amber}}
    .row{display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-top:.5px solid ${C.border}}
    input,textarea{background:${C.surface};border:.5px solid ${C.border};color:${C.text};border-radius:8px;padding:9px 13px;font-size:13px;font-family:'Inter',sans-serif;outline:none;width:100%}
    input:focus,textarea:focus{border-color:${C.teal}}
    @keyframes spin{to{transform:rotate(360deg)}}
    @keyframes fadeIn{from{opacity:0;transform:translateX(20px)}to{opacity:1;transform:translateX(0)}}
    @keyframes pulse{0%,100%{opacity:1}50%{opacity:.5}}
    @keyframes wave{0%,100%{transform:scaleY(1)}50%{transform:scaleY(2)}}
    ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:${C.border};border-radius:2px}
  `;

  // HOME SCREEN
  if (view === "home") return (
    <>
      <style>{css}</style>
      <div style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <div style={{ width: "100%", maxWidth: 520 }}>
          <div style={{ textAlign: "center", marginBottom: 40 }}>
            <div style={{ width: 56, height: 56, background: C.teal, borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="2.5" strokeLinecap="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>
            </div>
            <h1 style={{ fontSize: 32, fontWeight: 700, color: C.white, marginBottom: 8 }}>Together For Life</h1>
            <p style={{ fontSize: 14, color: C.muted, lineHeight: 1.6 }}>AI-powered pre-authorization platform</p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 24 }}>
            {[
              { icon: "👤", label: "Patient View", desc: "Track your case in real time", action: () => runAgents(), color: C.teal },
              { icon: "🩺", label: "Doctor Dashboard", desc: "Manage all patient cases", action: () => setView("doctor"), color: C.blue },
              { icon: "💬", label: "3-Way Chat", desc: "Connect with all parties", action: () => setView("chat"), color: C.amber },
              { icon: "🎤", label: "Voice Assistant", desc: "Ask questions by voice", action: () => setView("voice"), color: "#B87AFF" },
            ].map((item, i) => (
              <div key={i} onClick={item.action} style={{ background: C.card, border: `.5px solid ${C.border}`, borderRadius: 12, padding: 18, cursor: "pointer", transition: "all .2s" }}
                onMouseEnter={e => e.currentTarget.style.borderColor = item.color}
                onMouseLeave={e => e.currentTarget.style.borderColor = C.border}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>{item.icon}</div>
                <div style={{ fontSize: 14, fontWeight: 600, color: C.white, marginBottom: 4 }}>{item.label}</div>
                <div style={{ fontSize: 12, color: C.muted }}>{item.desc}</div>
              </div>
            ))}
          </div>

          <div style={{ background: C.card, border: `.5px solid ${C.border}`, borderRadius: 12, padding: 16, marginBottom: 16 }}>
            <div style={{ fontSize: 12, color: C.muted, marginBottom: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1 }}>Demo Patient</div>
            {[["Name", PATIENT.name], ["Condition", PATIENT.condition], ["Medication", PATIENT.medication], ["Insurer", PATIENT.insurer], ["Doctor", PATIENT.doctor], ["Pharmacy", PATIENT.pharmacy]].map(([k, v]) => (
              <div className="row" key={k}><span style={{ fontSize: 12, color: C.muted }}>{k}</span><span style={{ fontSize: 12, color: C.text }}>{v}</span></div>
            ))}
          </div>

          <div style={{ background: `${C.amber}15`, border: `.5px solid ${C.amber}30`, borderRadius: 10, padding: "10px 14px", marginBottom: 20 }}>
            <p style={{ fontSize: 12, color: C.amber, lineHeight: 1.6 }}>⚡ Without this app: 14-day avg wait, 25% abandon treatment. With Together For Life: resolved in hours.</p>
          </div>

          <button className="btn btn-teal" style={{ width: "100%", padding: 14, fontSize: 15 }} onClick={() => runAgents()}>
            Launch Patient Demo →
          </button>
        </div>
      </div>
    </>
  );

  // DOCTOR DASHBOARD
  if (view === "doctor") return (
    <>
      <style>{css}</style>
      <div style={{ minHeight: "100vh", background: C.bg }}>
        <div style={{ background: C.surface, borderBottom: `.5px solid ${C.border}`, padding: "12px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button className="btn btn-outline btn-sm" onClick={() => setView("home")}>← Back</button>
            <span style={{ fontSize: 15, fontWeight: 600, color: C.white }}>Doctor Dashboard</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12, color: C.muted }}>Dr. James Park, MD</span>
            <span className="tag tag-blue">Rheumatology</span>
          </div>
        </div>

        <div style={{ maxWidth: 1100, margin: "0 auto", padding: 24 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 24 }}>
            {[
              { label: "Active Cases", val: "4", col: C.blue },
              { label: "Urgent Alerts", val: "1", col: C.danger },
              { label: "Approved Today", val: "2", col: C.teal },
              { label: "Avg Resolution", val: "4 hrs", col: C.amber },
            ].map((s, i) => (
              <div key={i} className="card" style={{ textAlign: "center" }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: s.col, marginBottom: 4 }}>{s.val}</div>
                <div style={{ fontSize: 12, color: C.muted }}>{s.label}</div>
              </div>
            ))}
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 12, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 14 }}>Active Patient Cases</div>
            {DOCTOR_CASES.map((c) => (
              <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 0", borderTop: `.5px solid ${C.border}` }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: c.urgent ? `${C.danger}20` : `${C.teal}20`, border: `1.5px solid ${c.urgent ? C.danger : C.teal}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 }}>
                  {c.urgent ? "⚠️" : "✓"}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 500, color: C.white }}>{c.patient}</div>
                  <div style={{ fontSize: 12, color: C.muted }}>{c.medication}</div>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 18, fontWeight: 700, color: c.score >= 70 ? C.teal : c.score >= 50 ? C.amber : C.danger }}>{c.score}%</div>
                  <div style={{ fontSize: 10, color: C.muted }}>approval</div>
                </div>
                <span className={`tag ${c.status === "approved" ? "tag-teal" : c.status === "reviewing" ? "tag-blue" : "tag-amber"}`}>{c.status}</span>
                {c.urgent && <span className="tag tag-red">Urgent</span>}
                <button className="btn btn-outline btn-sm" onClick={() => { runAgents(); setView("patient"); }}>View Case</button>
              </div>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div className="card">
              <div style={{ fontSize: 12, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>⚠️ Urgent — Maria Santos</div>
              <div style={{ background: `${C.danger}15`, border: `.5px solid ${C.danger}30`, borderRadius: 8, padding: 12, marginBottom: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 500, color: C.danger, marginBottom: 6 }}>Denial Risk: 34% approval predicted</div>
                <p style={{ fontSize: 12, color: C.muted, lineHeight: 1.6 }}>Missing DAS28 lab results and incomplete step therapy documentation. UnitedHealthcare likely to deny Humira 40mg.</p>
              </div>
              <div style={{ fontSize: 12, color: C.muted, marginBottom: 6, fontWeight: 500 }}>AI Recommended Actions:</div>
              {["Attach DAS28 lab results (last 90 days)", "Add letter of medical necessity with exact DMARD failure dates", "Reference ACR 2022 biologic guidelines"].map((a, i) => (
                <div key={i} style={{ display: "flex", gap: 8, padding: "6px 0", borderTop: `.5px solid ${C.border}` }}>
                  <span style={{ color: C.amber, fontSize: 12 }}>!</span>
                  <span style={{ fontSize: 12, color: C.text }}>{a}</span>
                </div>
              ))}
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button className="btn btn-teal btn-sm" onClick={() => { runAgents(); }}>Generate Updated Letter</button>
                <button className="btn btn-outline btn-sm" onClick={() => setView("chat")}>Message Patient</button>
              </div>
            </div>

            <div className="card">
              <div style={{ fontSize: 12, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Today's Activity</div>
              {[
                { time: "9:02am", msg: "Pre-auth letter generated for Maria Santos", col: C.teal },
                { time: "9:03am", msg: "Submitted to UnitedHealthcare", col: C.blue },
                { time: "9:04am", msg: "⚠️ Denial risk detected — 34% approval", col: C.danger },
                { time: "9:05am", msg: "John Williams — Keytruda APPROVED ✓", col: C.teal },
                { time: "9:10am", msg: "Priya Patel letter generated — 78% approval", col: C.amber },
              ].map((a, i) => (
                <div key={i} style={{ display: "flex", gap: 10, padding: "8px 0", borderTop: `.5px solid ${C.border}` }}>
                  <span style={{ fontSize: 11, color: C.muted, flexShrink: 0, width: 42 }}>{a.time}</span>
                  <span style={{ fontSize: 12, color: a.col }}>{a.msg}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );

  // CHAT VIEW
  if (view === "chat") return (
    <>
      <style>{css}</style>
      <div style={{ minHeight: "100vh", background: C.bg, display: "flex", flexDirection: "column" }}>
        <div style={{ background: C.surface, borderBottom: `.5px solid ${C.border}`, padding: "12px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button className="btn btn-outline btn-sm" onClick={() => setView("home")}>← Back</button>
            <span style={{ fontSize: 15, fontWeight: 600, color: C.white }}>3-Way Communication Hub</span>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            {[["👤 Patient", C.teal], ["🩺 Doctor", C.blue], ["🏦 Insurance", C.amber], ["💊 Pharmacy", "#B87AFF"]].map(([l, c]) => (
              <span key={l} style={{ fontSize: 11, padding: "3px 8px", borderRadius: 20, background: c + "20", color: c }}>{l}</span>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: 20, maxWidth: 800, width: "100%", margin: "0 auto" }}>
          {chatMessages.map((msg, i) => {
            const isPatient = msg.from === "patient";
            const colors = { system: C.teal, insurance: C.amber, pharmacy: "#B87AFF", doctor: C.blue, patient: C.text };
            const labels = { system: "🤖 TFL System", insurance: "🏦 UnitedHealthcare", pharmacy: "💊 Rite Aid", doctor: "🩺 Dr. Park", patient: "👤 You" };
            return (
              <div key={i} style={{ marginBottom: 14, display: "flex", flexDirection: "column", alignItems: isPatient ? "flex-end" : "flex-start" }}>
                <div style={{ fontSize: 10, color: C.muted, marginBottom: 4, fontWeight: 500 }}>{labels[msg.from] || msg.from}</div>
                <div style={{ maxWidth: "75%", background: isPatient ? C.teal : C.card, border: `.5px solid ${isPatient ? C.teal : C.border}`, borderRadius: 10, padding: "10px 14px" }}>
                  <p style={{ fontSize: 13, color: isPatient ? "#000" : C.text, lineHeight: 1.6 }}>{msg.text}</p>
                </div>
              </div>
            );
          })}
          {chatLoading && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 0" }}>
              <div style={{ width: 14, height: 14, border: `2px solid ${C.teal}`, borderTopColor: "transparent", borderRadius: "50%", animation: "spin .8s linear infinite" }} />
              <span style={{ fontSize: 12, color: C.muted }}>AI coordinator is typing...</span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div style={{ background: C.surface, borderTop: `.5px solid ${C.border}`, padding: 16 }}>
          <div style={{ maxWidth: 800, margin: "0 auto", display: "flex", gap: 10 }}>
            <input value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => e.key === "Enter" && sendChat(chatInput)} placeholder="Type a message to all parties..." style={{ flex: 1 }} />
            <button className="btn btn-teal" onClick={() => sendChat(chatInput)} disabled={chatLoading}>Send</button>
            <button className="btn btn-outline" onClick={() => sendChat("What is the current status of my pre-authorization?")} style={{ whiteSpace: "nowrap" }}>Quick: Status?</button>
          </div>
          <div style={{ maxWidth: 800, margin: "8px auto 0", display: "flex", gap: 6, flexWrap: "wrap" }}>
            {["When will my medication be ready?", "Why was it flagged for denial?", "What is my out-of-pocket cost?", "Can you suggest an alternative?"].map(q => (
              <button key={q} className="btn btn-outline btn-sm" onClick={() => sendChat(q)}>{q}</button>
            ))}
          </div>
        </div>
      </div>
    </>
  );

  // VOICE VIEW
  if (view === "voice") return (
    <>
      <style>{css}</style>
      <div style={{ minHeight: "100vh", background: C.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <button className="btn btn-outline btn-sm" style={{ alignSelf: "flex-start", marginBottom: 40 }} onClick={() => setView("home")}>← Back</button>
        <div style={{ width: "100%", maxWidth: 500, textAlign: "center" }}>
          <div style={{ fontSize: 12, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 2, marginBottom: 16 }}>Voice Assistant</div>
          <h2 style={{ fontSize: 28, fontWeight: 700, color: C.white, marginBottom: 8 }}>Hi Maria, how can I help?</h2>
          <p style={{ fontSize: 14, color: C.muted, marginBottom: 40 }}>Ask about your medication status, costs, or anything about your case.</p>

          <div onClick={startVoiceRecognition} style={{ width: 120, height: 120, borderRadius: "50%", background: voiceActive ? `${C.teal}30` : C.card, border: `3px solid ${voiceActive ? C.teal : C.border}`, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px", cursor: "pointer", transition: "all .3s" }}>
            {voiceActive ? (
              <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                {[1, 2, 3, 4, 5].map(i => (
                  <div key={i} style={{ width: 4, height: 20, background: C.teal, borderRadius: 2, animation: `wave .8s ease-in-out ${i * 0.1}s infinite` }} />
                ))}
              </div>
            ) : (
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={C.teal} strokeWidth="2" strokeLinecap="round">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8" />
              </svg>
            )}
          </div>

          <p style={{ fontSize: 13, color: voiceActive ? C.teal : C.muted, marginBottom: 24, minHeight: 20 }}>
            {voiceActive ? "Listening... speak now" : "Tap to speak"}
          </p>

          {voiceText && (
            <div className="card" style={{ marginBottom: 16, textAlign: "left" }}>
              <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>You said:</div>
              <p style={{ fontSize: 14, color: C.text }}>{voiceText}</p>
            </div>
          )}

          <div style={{ marginBottom: 16 }}>
            <input value={voiceText} onChange={e => setVoiceText(e.target.value)} placeholder="Or type your question here..." style={{ marginBottom: 8 }} />
            <button className="btn btn-teal" style={{ width: "100%" }} onClick={handleVoice} disabled={voiceLoading || !voiceText}>
              {voiceLoading ? "Getting answer..." : "Get Answer"}
            </button>
          </div>

          {voiceResponse && (
            <div style={{ background: `${C.teal}15`, border: `.5px solid ${C.teal}30`, borderRadius: 10, padding: 16, textAlign: "left" }}>
              <div style={{ fontSize: 11, color: C.teal, marginBottom: 6, fontWeight: 600 }}>🤖 TFL Assistant</div>
              <p style={{ fontSize: 14, color: C.text, lineHeight: 1.7 }}>{voiceResponse}</p>
            </div>
          )}

          <div style={{ marginTop: 24, display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
            {["What is my case status?", "When will my medication be ready?", "How much will I pay?", "Was my request denied?"].map(q => (
              <button key={q} className="btn btn-outline btn-sm" onClick={() => { setVoiceText(q); }}>{q}</button>
            ))}
          </div>
        </div>
      </div>
    </>
  );

  // PATIENT DASHBOARD
  return (
    <>
      <style>{css}</style>
      <div style={{ minHeight: "100vh", background: C.bg }}>
        {/* Notifications */}
        <div style={{ position: "fixed", top: 16, right: 16, zIndex: 1000, display: "flex", flexDirection: "column", gap: 8, maxWidth: 300 }}>
          {notifications.map(n => (
            <div key={n.id} style={{ background: n.type === "success" ? `${C.teal}20` : n.type === "danger" ? `${C.danger}20` : `${C.blue}20`, border: `.5px solid ${n.type === "success" ? C.teal : n.type === "danger" ? C.danger : C.blue}40`, borderRadius: 8, padding: "10px 14px", fontSize: 12, color: n.type === "success" ? C.teal : n.type === "danger" ? C.danger : C.blue, animation: "fadeIn .3s ease" }}>
              {n.msg}
            </div>
          ))}
        </div>

        {/* Header */}
        <div style={{ background: C.surface, borderBottom: `.5px solid ${C.border}`, padding: "12px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button className="btn btn-outline btn-sm" onClick={() => setView("home")}>← Home</button>
            <div style={{ width: 24, height: 24, background: C.teal, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="2.5" strokeLinecap="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>
            </div>
            <span style={{ fontWeight: 600, fontSize: 14, color: C.white }}>Together For Life</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 12, color: C.muted }}>{PATIENT.name}</span>
            <span className={`tag ${loading ? "tag-blue" : denied ? "tag-red" : caseStatus === "pharmacy" ? "tag-teal" : "tag-blue"}`}>
              {loading ? "AI Working..." : denied ? "Action Needed" : caseStatus === "pharmacy" ? "Approved" : "Processing"}
            </span>
            <button className="btn btn-outline btn-sm" onClick={() => setView("chat")}>💬 Chat</button>
            <button className="btn btn-outline btn-sm" onClick={() => setView("voice")}>🎤 Voice</button>
          </div>
        </div>

        {loading && (
          <div style={{ background: `${C.blue}15`, borderBottom: `.5px solid ${C.blue}30`, padding: "10px 24px", display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 14, height: 14, border: `2px solid ${C.blue}`, borderTopColor: "transparent", borderRadius: "50%", animation: "spin .8s linear infinite" }} />
            <span style={{ fontSize: 12, color: C.blue }}>{loadingMsg}</span>
          </div>
        )}

        <div style={{ maxWidth: 1100, margin: "0 auto", padding: 20 }}>
          <div style={{ display: "flex", gap: 4, marginBottom: 20, background: C.surface, padding: 4, borderRadius: 10, width: "fit-content" }}>
            {[
              { id: "status", label: "Live Status" },
              { id: "letter", label: "Pre-Auth Letter" },
              { id: "prediction", label: "Prediction" },
              { id: "insurance", label: "Insurance Match" },
            ].map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)} className="btn" style={{ padding: "7px 14px", borderRadius: 7, background: activeTab === tab.id ? C.card : "transparent", color: activeTab === tab.id ? C.white : C.muted, fontSize: 12, fontWeight: activeTab === tab.id ? 600 : 400 }}>
                {tab.label}
              </button>
            ))}
          </div>

          {/* STATUS TAB */}
          {activeTab === "status" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div className="card">
                <div style={{ fontSize: 10, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 14 }}>Case Timeline</div>
                {STAGES.map((stage, i) => {
                  const isDone = i <= stageIdx;
                  const isCurrent = i === stageIdx;
                  return (
                    <div key={stage.id} style={{ display: "flex", gap: 12, marginBottom: 2 }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                        <div style={{ width: 24, height: 24, borderRadius: "50%", background: isDone ? `${denied && i >= 4 ? C.danger : C.teal}20` : C.surface, border: `1.5px solid ${isDone ? (denied && i >= 4 ? C.danger : C.teal) : C.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: isDone ? (denied && i >= 4 ? C.danger : C.teal) : C.muted, flexShrink: 0, animation: isCurrent && !isDone ? "pulse 1.5s infinite" : "none" }}>
                          {isDone ? "✓" : "·"}
                        </div>
                        {i < STAGES.length - 1 && <div style={{ width: 1.5, height: 18, background: isDone ? `${C.teal}40` : C.border, margin: "2px 0" }} />}
                      </div>
                      <div style={{ paddingBottom: 14, flex: 1 }}>
                        <div style={{ fontSize: 12, fontWeight: isCurrent ? 600 : 400, color: isDone ? C.white : C.muted }}>{stage.label}</div>
                        <div style={{ fontSize: 11, color: C.muted }}>{stage.detail}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div className="card">
                  <div style={{ fontSize: 10, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Patient Summary</div>
                  {[["Medication", PATIENT.medication], ["ICD-10", PATIENT.icd10], ["Insurer", PATIENT.insurer], ["Pharmacy", PATIENT.pharmacy], ["Est. cost", "$12.00"]].map(([k, v]) => (
                    <div className="row" key={k}>
                      <span style={{ fontSize: 12, color: C.muted }}>{k}</span>
                      <span style={{ fontSize: 12, color: k === "Est. cost" ? C.teal : C.text }}>{v}</span>
                    </div>
                  ))}
                </div>

                {denied && (
                  <div style={{ background: `${C.danger}10`, border: `.5px solid ${C.danger}30`, borderRadius: 10, padding: 14 }}>
                    <div style={{ fontWeight: 600, color: C.danger, fontSize: 13, marginBottom: 6 }}>⚠️ Denial Risk Detected</div>
                    <p style={{ fontSize: 12, color: C.muted, lineHeight: 1.6, marginBottom: 10 }}>{denialReason}</p>
                    {altMed && <div style={{ background: C.surface, borderRadius: 8, padding: 10, fontSize: 12, color: C.text, marginBottom: 10, lineHeight: 1.6 }}><span style={{ color: C.blue, fontWeight: 500 }}>Alternative: </span>{altMed}</div>}
                    <div style={{ display: "flex", gap: 8 }}>
                      <button className="btn btn-danger btn-sm" onClick={() => setActiveTab("prediction")}>View Analysis</button>
                      <button className="btn btn-outline btn-sm" onClick={() => setActiveTab("insurance")}>Better Plans</button>
                    </div>
                  </div>
                )}

                {!denied && caseStatus === "pharmacy" && (
                  <div style={{ background: `${C.teal}10`, border: `.5px solid ${C.teal}30`, borderRadius: 10, padding: 14 }}>
                    <div style={{ fontWeight: 600, color: C.teal, fontSize: 13, marginBottom: 6 }}>✓ Approved — Ready for Pickup</div>
                    <p style={{ fontSize: 12, color: C.muted, marginBottom: 10 }}>Rite Aid on Forbes Ave has your medication. Cost: $12.00</p>
                    <button className="btn btn-outline btn-sm" onClick={() => setActiveTab("insurance")}>See better plans for next year →</button>
                  </div>
                )}

                <div className="card">
                  <div style={{ fontSize: 10, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Quick Actions</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <button className="btn btn-outline btn-sm" style={{ textAlign: "left" }} onClick={() => setView("chat")}>💬 Message doctor, insurer, or pharmacy</button>
                    <button className="btn btn-outline btn-sm" style={{ textAlign: "left" }} onClick={() => setView("voice")}>🎤 Ask a question by voice</button>
                    <button className="btn btn-outline btn-sm" style={{ textAlign: "left" }} onClick={() => setView("doctor")}>🩺 View doctor dashboard</button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* LETTER TAB */}
          {activeTab === "letter" && (
            <div className="card" style={{ maxWidth: 760 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: C.white, marginBottom: 4 }}>Prior Authorization Letter</div>
                  <div style={{ fontSize: 12, color: C.muted }}>Generated by AI Agent 1 — ready to submit</div>
                </div>
                {letter && <span className="tag tag-teal">AI Generated</span>}
              </div>
              {letter ? (
                <div style={{ background: C.surface, borderRadius: 10, padding: 20, fontFamily: "Georgia, serif", fontSize: 13, lineHeight: 1.85, color: C.text, whiteSpace: "pre-wrap", border: `.5px solid ${C.border}` }}>
                  {letter}
                </div>
              ) : (
                <div style={{ textAlign: "center", padding: 60, color: C.muted }}>
                  <div style={{ fontSize: 32, marginBottom: 12 }}>📄</div>
                  <div>Launch AI Agents from the home screen to generate the letter</div>
                </div>
              )}
            </div>
          )}

          {/* PREDICTION TAB */}
          {activeTab === "prediction" && (
            <div style={{ display: "grid", gridTemplateColumns: "280px 1fr", gap: 16, maxWidth: 900 }}>
              <div className="card" style={{ textAlign: "center" }}>
                <div style={{ fontSize: 10, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 16 }}>Approval Probability</div>
                {prediction ? (
                  <>
                    <div style={{ position: "relative", width: 130, height: 130, margin: "0 auto 16px" }}>
                      <svg viewBox="0 0 140 140" width="130" height="130" style={{ transform: "rotate(-90deg)" }}>
                        <circle cx="70" cy="70" r="58" fill="none" stroke={C.border} strokeWidth="12" />
                        <circle cx="70" cy="70" r="58" fill="none" stroke={prediction.probability >= 70 ? C.teal : prediction.probability >= 50 ? C.amber : C.danger} strokeWidth="12" strokeDasharray={`${(prediction.probability / 100) * 364} 364`} strokeLinecap="round" />
                      </svg>
                      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                        <div style={{ fontSize: 30, fontWeight: 700, color: prediction.probability >= 70 ? C.teal : prediction.probability >= 50 ? C.amber : C.danger }}>{prediction.probability}%</div>
                        <div style={{ fontSize: 10, color: C.muted }}>approval</div>
                      </div>
                    </div>
                    <span className={`tag ${prediction.verdict === "likely_approved" ? "tag-teal" : "tag-red"}`} style={{ fontSize: 12, padding: "4px 12px" }}>
                      {prediction.verdict === "likely_approved" ? "Likely Approved" : "Likely Denied"}
                    </span>
                    <p style={{ fontSize: 12, color: C.muted, marginTop: 12, lineHeight: 1.6 }}>{prediction.reasoning}</p>
                  </>
                ) : <div style={{ padding: 40, color: C.muted, fontSize: 12 }}>Launch AI Agents to run prediction</div>}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {prediction && (
                  <>
                    <div className="card">
                      <div style={{ fontSize: 12, fontWeight: 600, color: C.white, marginBottom: 12 }}>What to fix before submitting</div>
                      {prediction.improvements?.map((imp, i) => (
                        <div key={i} style={{ display: "flex", gap: 10, padding: "9px 0", borderTop: `.5px solid ${C.border}` }}>
                          <div style={{ width: 18, height: 18, borderRadius: "50%", background: `${C.amber}20`, border: `.5px solid ${C.amber}40`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, color: C.amber, flexShrink: 0 }}>{i + 1}</div>
                          <span style={{ fontSize: 12, color: C.text, lineHeight: 1.5 }}>{imp}</span>
                        </div>
                      ))}
                    </div>
                    {denied && (
                      <div className="card" style={{ border: `.5px solid ${C.danger}30` }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: C.danger, marginBottom: 8 }}>Denial Reason (notified to doctor)</div>
                        <p style={{ fontSize: 12, color: C.muted, lineHeight: 1.6, marginBottom: 12 }}>{denialReason}</p>
                        {altMed && <>
                          <div style={{ fontSize: 12, fontWeight: 600, color: C.blue, marginBottom: 6 }}>AI Alternative Medication</div>
                          <p style={{ fontSize: 12, color: C.muted, lineHeight: 1.6 }}>{altMed}</p>
                        </>}
                      </div>
                    )}
                    <div className="card" style={{ background: `${C.teal}10`, border: `.5px solid ${C.teal}20` }}>
                      <div style={{ fontSize: 12, color: C.teal, fontWeight: 600, marginBottom: 4 }}>Doctor Notified Instantly</div>
                      <p style={{ fontSize: 12, color: C.muted, lineHeight: 1.5 }}>Dr. James Park received the full analysis, denial reason, and alternative medication suggestion in real time — no phone call needed.</p>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* INSURANCE TAB */}
          {activeTab === "insurance" && (
            <div style={{ maxWidth: 900 }}>
              <div style={{ background: `${C.blue}12`, border: `.5px solid ${C.blue}30`, borderRadius: 10, padding: "10px 14px", marginBottom: 16, fontSize: 12, color: C.blue }}>
                🔍 4 plans matched to your complete case file — Humira covered, no prior auth delays
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 16 }}>
                {INSURANCES.map((ins, i) => (
                  <div key={ins.name} style={{ background: C.card, border: `.5px solid ${i === 0 ? C.teal : C.border}`, borderRadius: 10, padding: 14, position: "relative" }}>
                    {i === 0 && <div style={{ position: "absolute", top: -10, left: 14, background: C.teal, color: "#000", fontSize: 10, fontWeight: 700, padding: "2px 10px", borderRadius: 20 }}>Best match</div>}
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10, marginTop: i === 0 ? 6 : 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 600, color: C.white }}>{ins.name}</div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: 20, fontWeight: 700, color: ins.score >= 90 ? C.teal : C.amber }}>{ins.score}</div>
                        <div style={{ fontSize: 10, color: C.muted }}>match</div>
                      </div>
                    </div>
                    {[["Monthly", ins.premium], ["Your copay", ins.covers.split(",")[1]?.trim() || "-"], ["Prior auth", ins.noAuth ? "None needed" : "Required"]].map(([k, v]) => (
                      <div className="row" key={k}>
                        <span style={{ fontSize: 11, color: C.muted }}>{k}</span>
                        <span style={{ fontSize: 11, color: k === "Prior auth" && ins.noAuth ? C.teal : C.text }}>{v}</span>
                      </div>
                    ))}
                    <div style={{ fontSize: 11, color: C.muted, marginTop: 8, fontStyle: "italic" }}>{ins.note}</div>
                    <button className="btn btn-outline btn-sm" style={{ width: "100%", marginTop: 10 }} onClick={() => setBrokerSelected(ins.name)}>
                      Switch through us — free →
                    </button>
                  </div>
                ))}
              </div>
              {brokerSelected && (
                <div style={{ background: `${C.teal}10`, border: `.5px solid ${C.teal}30`, borderRadius: 10, padding: 16 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: C.teal, marginBottom: 8 }}>✓ Selected: {brokerSelected}</div>
                  <p style={{ fontSize: 12, color: C.muted, lineHeight: 1.7, marginBottom: 12 }}>You pay the same premium. We earn a broker commission (3–8%) from the insurer. Your complete case file transfers automatically — your new insurer already knows your history.</p>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 12 }}>
                    {[["$0", "Cost to you"], ["No pre-auth", "For Humira"], ["~$1,300", "Saved/year"]].map(([v, l]) => (
                      <div key={l} style={{ background: C.surface, borderRadius: 8, padding: 10, textAlign: "center" }}>
                        <div style={{ fontSize: 16, fontWeight: 700, color: C.teal }}>{v}</div>
                        <div style={{ fontSize: 11, color: C.muted }}>{l}</div>
                      </div>
                    ))}
                  </div>
                  <button className="btn btn-teal" style={{ width: "100%" }}>Confirm — start my plan switch</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
