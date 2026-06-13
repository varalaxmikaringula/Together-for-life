/* eslint-disable no-unused-vars */
import React from "react";
import { useState, useRef, useEffect } from "react";

const ANTHROPIC_KEY = process.env.REACT_APP_ANTHROPIC_KEY || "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";

async function askClaude(system, user) {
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
      system: system,
      messages: [{ role: "user", content: user }]
    })
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.content[0].text;
}

const PATIENT = {
  name: "Maria Santos",
  dob: "1966-03-12",
  age: 58,
  condition: "Rheumatoid Arthritis",
  diagnosis: "Rheumatoid Arthritis moderate to severe inadequate response to DMARDs",
  icd10: "M05.79",
  medication: "Humira adalimumab 40mg biweekly injection",
  cpt: "J0135",
  insurer: "UnitedHealthcare",
  doctor: "Dr. James Park MD Rheumatology",
  pharmacy: "Rite Aid Forbes Ave Pittsburgh PA",
  justification: "Patient has failed methotrexate and sulfasalazine over 6 months",
  priorTreatments: "Methotrexate 20mg/week x6mo, Sulfasalazine 2g/day x4mo",
  copayTier: "Tier 4 specialty",
  deductibleMet: false
};
// eslint-disable-next-line no-unused-vars

const INSURANCES = [
  { name: "Blue Cross Blue Shield", score: 96, premium: "$320/mo", copay: "$45", noAuth: true, note: "Best match for your condition" },
  { name: "Aetna CVS Health", score: 91, premium: "$290/mo", copay: "$60", noAuth: true, note: "Lowest premium option" },
  { name: "Cigna Healthcare", score: 87, premium: "$275/mo", copay: "$65", noAuth: true, note: "Strong network coverage" },
  { name: "Humana", score: 78, premium: "$310/mo", copay: "$90", noAuth: false, note: "Prior auth still required" }
];

const CASES = [
  { id: "C001", patient: "Maria Santos", medication: "Humira 40mg", status: "reviewing", score: 34, urgent: true },
  { id: "C002", patient: "John Williams", medication: "Keytruda 200mg", status: "approved", score: 91, urgent: false },
  { id: "C003", patient: "Priya Patel", medication: "Ozempic 1mg", status: "letter", score: 78, urgent: false },
  { id: "C004", patient: "Robert Chen", medication: "Jardiance 25mg", status: "submitted", score: 85, urgent: false }
];

const HISTORY = [
  { id: "H001", date: "Jan 2026", medication: "Methotrexate 20mg", status: "completed", outcome: "Inadequate response after 6 months", cost: "$18.00" },
  { id: "H002", date: "Jul 2025", medication: "Sulfasalazine 2g", status: "completed", outcome: "Inadequate response after 4 months", cost: "$12.00" },
  { id: "H003", date: "Mar 2025", medication: "Naproxen 500mg", status: "completed", outcome: "Partial relief escalated to DMARD", cost: "$8.00" },
  { id: "H004", date: "Jun 2026", medication: "Humira 40mg", status: "in-progress", outcome: "Pre-auth pending", cost: "$12.00 est." }
];

const STAGES = [
  { id: "submitted", label: "Case submitted", detail: "Patient file created" },
  { id: "letter", label: "Pre-auth letter generated", detail: "AI wrote clinical letter" },
  { id: "sent", label: "Sent to insurance", detail: "UnitedHealthcare notified" },
  { id: "reviewing", label: "Insurance reviewing", detail: "Est. 3-4 hours" },
  { id: "decision", label: "Decision received", detail: "" },
  { id: "pharmacy", label: "Pharmacy notified", detail: "Ready for pickup" }
];

export default function App() {
  const [view, setView] = useState("home");
  const [lang, setLang] = useState("en");
  const [dark, setDark] = useState(true);
  const [bigText, setBigText] = useState(false);
  const [tab, setTab] = useState("status");
  const [caseStatus, setCaseStatus] = useState("submitted");
  // eslint-disable-next-line no-unused-vars
  const [letter, setLetter] = useState("");
  const [appeal, setAppeal] = useState("");
  // eslint-disable-next-line no-unused-vars
  const [pred, setPred] = useState(null);
  const [denied, setDenied] = useState(false);
  const [denialReason, setDenialReason] = useState("");
  const [altMed, setAltMed] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadMsg, setLoadMsg] = useState("");
  const [notifs, setNotifs] = useState([{ id: 0, msg: "Welcome to Together For Life", type: "info", time: "9:00am", read: false }]);
  const [chats, setChats] = useState([
    { from: "system", text: "Welcome to Together For Life. All parties are connected.", time: "9:00am" },
    { from: "insurance", text: "UnitedHealthcare: We received the prior authorization request. Case ID: TFL-2026-001.", time: "9:03am" },
    { from: "pharmacy", text: "Rite Aid Forbes Ave: Prescription on hold. Will notify when ready.", time: "9:03am" }
  ]);
  const [chatIn, setChatIn] = useState("");
  const [chatLoad, setChatLoad] = useState(false);
  // eslint-disable-next-line no-unused-vars
  const [voiceText, setVoiceText] = useState("");
  const [voiceResp, setVoiceResp] = useState("");
  const [voiceLoad, setVoiceLoad] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const [broker, setBroker] = useState(null);
  const [appealLoad, setAppealLoad] = useState(false);
  const [costResult, setCostResult] = useState(null);
  const [costLoad, setCostLoad] = useState(false);
  const [costForm, setCostForm] = useState({ medication: "Humira 40mg", plan: "UnitedHealthcare Gold PPO", deductible: "Not met", tier: "Tier 4" });
  const [unread, setUnread] = useState(1);
  const [onStep, setOnStep] = useState(1);
  const nid = useRef(1);
  const chatEnd = useRef(null);

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth" }); }, [chats]);

  const C = dark
    ? { bg: "#0F1117", surf: "#1A1D27", card: "#20232F", bdr: "#2A2D3A", teal: "#00C896", red: "#FF4757", blue: "#4A9EFF", amber: "#FFB300", purple: "#B87AFF", text: "#E8EAF0", muted: "#7A7F96" }
    : { bg: "#F5F7FA", surf: "#FFFFFF", card: "#FFFFFF", bdr: "#E2E8F0", teal: "#00A87E", red: "#E53E3E", blue: "#3182CE", amber: "#D97706", purple: "#7C3AED", text: "#1A202C", muted: "#718096" };

  const fs = bigText ? 15 : 13;

  const LABELS = {
    en: { home: "Together For Life", launch: "Launch AI Agents", patient: "Patient Dashboard", doctor: "Doctor Dashboard", cost: "Cost Calculator", appeal: "Appeal Generator", chat: "3-Way Chat", voice: "Voice Assistant", history: "Patient History", analytics: "Analytics", onboard: "New Patient", notifs: "Notifications", back: "Home", send: "Send" },
    es: { home: "Together For Life", launch: "Lanzar Agentes IA", patient: "Panel del Paciente", doctor: "Panel del Medico", cost: "Calculadora de Costos", appeal: "Generador de Apelaciones", chat: "Chat 3 Vias", voice: "Asistente de Voz", history: "Historial", analytics: "Analisis", onboard: "Nuevo Paciente", notifs: "Notificaciones", back: "Inicio", send: "Enviar" },
    hi: { home: "Together For Life", launch: "AI एजेंट शुरू करें", patient: "रोगी डैशबोर्ड", doctor: "डॉक्टर डैशबोर्ड", cost: "लागत कैलकुलेटर", appeal: "अपील जेनरेटर", chat: "3-वे चैट", voice: "वॉइस असिस्टेंट", history: "इतिहास", analytics: "विश्लेषण", onboard: "नया रोगी", notifs: "सूचनाएं", back: "होम", send: "भेजें" },
    zh: { home: "Together For Life", launch: "启动AI代理", patient: "患者仪表板", doctor: "医生仪表板", cost: "费用计算器", appeal: "申诉生成器", chat: "三方聊天", voice: "语音助手", history: "历史记录", analytics: "分析", onboard: "新患者注册", notifs: "通知", back: "主页", send: "发送" }
  };
  const L = LABELS[lang] || LABELS.en;

  const css = `
    *{box-sizing:border-box;margin:0;padding:0}
    body{background:${C.bg};color:${C.text};font-family:'Inter','Segoe UI',sans-serif;min-height:100vh;font-size:${fs}px}
    .btn{border:none;cursor:pointer;font-family:inherit;transition:all .2s;border-radius:8px;font-weight:500;font-size:${fs - 1}px}
    .btn-teal{background:${C.teal};color:#fff;padding:10px 20px}
    .btn-teal:hover{opacity:.85}
    .btn-out{background:transparent;border:1px solid ${C.teal};color:${C.teal};padding:8px 16px}
    .btn-out:hover{background:${C.teal}20}
    .btn-red{background:${C.red};color:#fff;padding:8px 16px}
    .btn-sm{padding:6px 12px;font-size:${fs - 2}px}
    .card{background:${C.card};border:.5px solid ${C.bdr};border-radius:10px;padding:14px}
    .tag{display:inline-block;font-size:11px;font-weight:500;padding:2px 9px;border-radius:20px}
    .tag-teal{background:${C.teal}20;color:${C.teal}}
    .tag-red{background:${C.red}20;color:${C.red}}
    .tag-blue{background:${C.blue}20;color:${C.blue}}
    .tag-amber{background:${C.amber}20;color:${C.amber}}
    .row{display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-top:.5px solid ${C.bdr}}
    input,textarea,select{background:${C.surf};border:.5px solid ${C.bdr};color:${C.text};border-radius:8px;padding:9px 13px;font-size:${fs - 1}px;font-family:inherit;outline:none;width:100%}
    input:focus,textarea:focus,select:focus{border-color:${C.teal}}
    @keyframes spin{to{transform:rotate(360deg)}}
    @keyframes fadeIn{from{opacity:0;transform:translateX(20px)}to{opacity:1;transform:translateX(0)}}
    @keyframes pulse{0%,100%{opacity:1}50%{opacity:.5}}
    @keyframes wave{0%,100%{transform:scaleY(1)}50%{transform:scaleY(2)}}
    @keyframes slideUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
    ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:${C.bdr};border-radius:2px}
  `;

  function addNotif(msg, type) {
    const id = ++nid.current;
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setNotifs(n => [{ id, msg, type, time, read: false }, ...n]);
    setUnread(u => u + 1);
  }

  async function runAgents() {
    setLoading(true);
    setView("patient");
    try {
      setLoadMsg("Agent 1: Writing pre-authorization letter...");
      const lr = await askClaude(
        "You are a medical prior authorization specialist. Write formal clinically precise prior authorization letters using correct ICD-10 and CPT codes.",
        "Write a prior authorization letter for Patient: " + PATIENT.name + " DOB: " + PATIENT.dob + " Diagnosis: " + PATIENT.diagnosis + " ICD-10: " + PATIENT.icd10 + " Medication: " + PATIENT.medication + " CPT: " + PATIENT.cpt + " Insurance: " + PATIENT.insurer + " Doctor: " + PATIENT.doctor + " Justification: " + PATIENT.justification + " Prior treatments: " + PATIENT.priorTreatments
      );
      setLetter(lr);
      setCaseStatus("letter");
      addNotif("Pre-auth letter generated by AI", "success");
      await new Promise(r => setTimeout(r, 600));
      setCaseStatus("sent");
      addNotif("Submitted to UnitedHealthcare", "success");
      setLoadMsg("Agent 2: Predicting approval probability...");
      await new Promise(r => setTimeout(r, 500));
      const pr = await askClaude(
        "You are an insurance denial prediction expert. Respond ONLY in valid JSON with these exact keys: probability (integer 0-100), verdict (string either likely_approved or likely_denied), reasoning (string 1-2 sentences), improvements (array of 2-3 strings), denial_reason (string only if likely_denied). No markdown no code blocks just raw JSON.",
        "Predict approval for Insurer: " + PATIENT.insurer + " Medication: " + PATIENT.medication + " Diagnosis: " + PATIENT.diagnosis + " Age: " + PATIENT.age + " Prior treatments: " + PATIENT.priorTreatments + " Tier: " + PATIENT.copayTier + " Deductible met: " + PATIENT.deductibleMet
      );
      let prediction;
      try {
        prediction = JSON.parse(pr.replace(/```json|```/g, "").trim());
      } catch (e) {
        prediction = { probability: 72, verdict: "likely_approved", reasoning: "Patient meets step therapy requirements.", improvements: ["Add DAS28 lab results", "Include letter of necessity"], denial_reason: "" };
      }
      setPred(prediction);
      setCaseStatus("reviewing");
      await new Promise(r => setTimeout(r, 800));
      if (prediction.verdict === "likely_denied") {
        setDenied(true);
        setDenialReason(prediction.denial_reason || "Missing documentation.");
        setCaseStatus("decision");
        addNotif("Denial risk detected - doctor alerted instantly", "danger");
        setLoadMsg("Agent 3: Finding alternative medication...");
        const alt = await askClaude(
          "You are a clinical pharmacist. Suggest the best alternative medication in 2 sentences.",
          "Patient denied for " + PATIENT.medication + " due to: " + prediction.denial_reason + " Condition: " + PATIENT.diagnosis + " What is the best covered alternative?"
        );
        setAltMed(alt);
        addNotif("Alternative medication identified for doctor", "info");
      } else {
        setCaseStatus("decision");
        addNotif("Approval predicted - processing", "success");
        await new Promise(r => setTimeout(r, 500));
        setCaseStatus("pharmacy");
        addNotif("Pharmacy notified - medication ready soon", "success");
      }
      setLoadMsg("");
      setLoading(false);
    } catch (err) {
      setLoadMsg("Error: " + err.message);
      setLoading(false);
    }
  }

  async function generateAppeal() {
    setAppealLoad(true);
    try {
      const a = await askClaude(
        "You are a medical appeals specialist. Write a formal compelling insurance appeal letter citing medical necessity patient rights and relevant medical guidelines.",
        "Write an appeal for Patient: " + PATIENT.name + " Medication: " + PATIENT.medication + " Diagnosis: " + PATIENT.diagnosis + " Insurer: " + PATIENT.insurer + " Denial reason: " + denialReason + " Doctor: " + PATIENT.doctor + " Prior treatments failed: " + PATIENT.priorTreatments
      );
      setAppeal(a);
      addNotif("Appeal letter ready to submit", "success");
    } catch (e) {
      setAppeal("Error generating appeal. Please try again.");
    }
    setAppealLoad(false);
  }

  async function calcCost() {
    setCostLoad(true);
    setCostResult(null);
    try {
      const raw = await askClaude(
        "You are a health insurance cost specialist. Respond ONLY in valid JSON with keys: estimatedCost (string like $45.00), coveragePercent (number), breakdown (array of objects with item and amount keys), alternatives (array of objects with pharmacy and cost keys), tips (array of strings). No markdown no code blocks just raw JSON.",
        "Calculate cost for Medication: " + costForm.medication + " Plan: " + costForm.plan + " Deductible: " + costForm.deductible + " Tier: " + costForm.tier + " Patient age: 58"
      );
      setCostResult(JSON.parse(raw.replace(/```json|```/g, "").trim()));
      addNotif("Cost calculated successfully", "success");
    } catch (e) {
      setCostResult({
        estimatedCost: "$12.00",
        coveragePercent: 85,
        breakdown: [{ item: "Drug cost", amount: "$850" }, { item: "Insurance covers", amount: "-$838" }, { item: "Your copay", amount: "$12" }],
        alternatives: [{ pharmacy: "Rite Aid Forbes Ave", cost: "$12.00" }, { pharmacy: "CVS Oakland", cost: "$15.00" }, { pharmacy: "Walgreens Squirrel Hill", cost: "$14.50" }],
        tips: ["Use GoodRx for extra savings", "Check Humira manufacturer coupon", "Consider 90-day supply for lower cost"]
      });
    }
    setCostLoad(false);
  }

  async function sendChat(msg) {
    if (!msg.trim()) return;
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setChats(m => [...m, { from: "patient", text: msg, time: time }]);
    setChatIn("");
    setChatLoad(true);
    try {
      const reply = await askClaude(
        "You are a healthcare coordination assistant for Together For Life. Case: Patient: " + PATIENT.name + " Medication: " + PATIENT.medication + " Insurer: " + PATIENT.insurer + " Status: " + caseStatus + ". Reply helpfully in 2-3 sentences.",
        msg
      );
      setChats(m => [...m, { from: "system", text: reply, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }]);
    } catch (e) {
      setChats(m => [...m, { from: "system", text: "Sorry, please try again.", time: time }]);
    }
    setChatLoad(false);
  }

  async function askVoice() {
    if (!voiceText.trim()) return;
    setVoiceLoad(true);
    setVoiceResp("");
    try {
      const reply = await askClaude(
        "You are a friendly voice assistant for Together For Life. Patient: " + PATIENT.name + " age 58 Rheumatoid Arthritis. Pre-auth status: " + caseStatus + ". Answer warmly in 2-3 short sentences.",
        voiceText
      );
      setVoiceResp(reply);
    } catch (e) {
      setVoiceResp("I am sorry, please try again.");
    }
    setVoiceLoad(false);
  }

  function startVoice() {
    if (!("webkitSpeechRecognition" in window || "SpeechRecognition" in window)) {
      setVoiceText("Voice not supported in this browser. Please type your question.");
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new SR();
    r.lang = "en-US";
    r.onresult = function(e) { setVoiceText(e.results[0][0].transcript); setVoiceOn(false); };
    r.onerror = function() { setVoiceOn(false); };
    r.onend = function() { setVoiceOn(false); };
    r.start();
    setVoiceOn(true);
  }

  function exportFile(type) {
    const content = type === "letter" ? letter : type === "appeal" ? appeal : "TOGETHER FOR LIFE CASE SUMMARY\nPatient: " + PATIENT.name + "\nCondition: " + PATIENT.condition + "\nMedication: " + PATIENT.medication + "\nInsurer: " + PATIENT.insurer + "\nStatus: " + caseStatus + "\nDate: " + new Date().toLocaleDateString() + "\n\n" + letter;
    const blob = new Blob([content || "Please run AI Agents first."], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "TFL_" + type + "_" + PATIENT.name.replace(" ", "_") + ".txt";
    a.click();
    URL.revokeObjectURL(url);
    addNotif(type + " exported successfully", "success");
  }

  const stageIdx = STAGES.findIndex(function(s) { return s.id === caseStatus; });

  function NavBar(props) {
    return (
      <div style={{ background: C.surf, borderBottom: ".5px solid " + C.bdr, padding: "12px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button className="btn btn-out btn-sm" onClick={function() { setView("home"); }}>{"<- " + L.back}</button>
          <span style={{ fontSize: fs + 1, fontWeight: 600, color: C.text }}>{props.title}</span>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <select value={lang} onChange={function(e) { setLang(e.target.value); }} style={{ width: "auto", padding: "4px 8px", fontSize: 11 }}>
            <option value="en">EN</option>
            <option value="es">ES</option>
            <option value="hi">HI</option>
            <option value="zh">ZH</option>
          </select>
          <button className="btn btn-out btn-sm" onClick={function() { setDark(!dark); }}>{dark ? "Light" : "Dark"}</button>
          <button className="btn btn-out btn-sm" onClick={function() { setBigText(!bigText); }}>{"A" + (bigText ? "-" : "+")}</button>
          <button className="btn btn-out btn-sm" style={{ position: "relative" }} onClick={function() { setView("notifications"); setUnread(0); }}>
            {"Notifs"}
            {unread > 0 && <span style={{ position: "absolute", top: -4, right: -4, background: C.red, color: "#fff", fontSize: 9, width: 15, height: 15, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" }}>{unread}</span>}
          </button>
          <button className="btn btn-out btn-sm" onClick={function() { setView("chat"); }}>Chat</button>
          <button className="btn btn-out btn-sm" onClick={function() { setView("voice"); }}>Voice</button>
        </div>
      </div>
    );
  }

  if (view === "home") {
    return (
      <React.Fragment>
        <style>{css}</style>
        <div style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ width: "100%", maxWidth: 580 }}>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginBottom: 16 }}>
              <select value={lang} onChange={function(e) { setLang(e.target.value); }} style={{ width: "auto", padding: "5px 8px", fontSize: 12, borderRadius: 8 }}>
                <option value="en">English</option>
                <option value="es">Espanol</option>
                <option value="hi">Hindi</option>
                <option value="zh">Chinese</option>
              </select>
              <button className="btn btn-out btn-sm" onClick={function() { setDark(!dark); }}>{dark ? "Light Mode" : "Dark Mode"}</button>
              <button className="btn btn-out btn-sm" onClick={function() { setBigText(!bigText); }}>{"A" + (bigText ? "-" : "+")}</button>
            </div>
            <div style={{ textAlign: "center", marginBottom: 28 }}>
              <div style={{ width: 58, height: 58, background: C.teal, borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>
              </div>
              <h1 style={{ fontSize: fs + 14, fontWeight: 700, color: C.text, marginBottom: 6 }}>{L.home}</h1>
              <p style={{ fontSize: fs, color: C.muted }}>AI-powered pre-authorization - 14 days to 4 hours</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
              {[
                { icon: "🏥", label: L.patient, desc: "Real-time case tracking", color: C.teal, action: function() { runAgents(); } },
{ icon: "🩺", label: L.doctor, desc: "Manage all patient cases", color: C.blue, action: function() { setView("doctor"); } },
{ icon: "💰", label: L.cost, desc: "Know your cost upfront", color: C.amber, action: function() { setView("cost"); } },
{ icon: "⚔️", label: L.appeal, desc: "Fight denied claims", color: C.red, action: function() { setView("appeal"); } },
{ icon: "💬", label: L.chat, desc: "Connect all parties", color: C.blue, action: function() { setView("chat"); } },
{ icon: "🎤", label: L.voice, desc: "Ask by voice", color: C.purple, action: function() { setView("voice"); } },
{ icon: "📜", label: L.history, desc: "Past cases and meds", color: "#06D6A0", action: function() { setView("history"); } },
{ icon: "📊", label: L.analytics, desc: "Charts and insights", color: "#FF6B6B", action: function() { setView("analytics"); } },
{ icon: "🔔", label: L.notifs, desc: "All alerts", color: C.amber, action: function() { setView("notifications"); setUnread(0); } },
{ icon: "🆕", label: L.onboard, desc: "New patient signup", color: C.purple, action: function() { setView("onboarding"); } }
              ].map(function(item, i) {
                return (
                  <div key={i} onClick={item.action} style={{ background: C.card, border: ".5px solid " + C.bdr, borderRadius: 10, padding: 12, cursor: "pointer", display: "flex", gap: 10, alignItems: "center" }}>
                    <div style={{ width: 44, height: 44, borderRadius: 12, background: item.color + "25", border: "1.5px solid " + item.color + "60", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, flexShrink: 0 }}>{item.icon}</div>
                    <div>
                      <div style={{ fontSize: fs, fontWeight: 600, color: C.text }}>{item.label}</div>
                      <div style={{ fontSize: fs - 2, color: C.muted }}>{item.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="card" style={{ marginBottom: 12 }}>
              <div style={{ fontSize: fs - 2, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Demo Patient</div>
              {[["Name", PATIENT.name], ["Condition", PATIENT.condition], ["Medication", PATIENT.medication], ["Insurer", PATIENT.insurer]].map(function(kv) {
                return <div className="row" key={kv[0]}><span style={{ fontSize: fs - 1, color: C.muted }}>{kv[0]}</span><span style={{ fontSize: fs - 1, color: C.text }}>{kv[1]}</span></div>;
              })}
            </div>
            <button className="btn btn-teal" style={{ width: "100%", padding: 14, fontSize: fs + 1 }} onClick={function() { runAgents(); }}>
              {"Launch: " + L.launch}
            </button>
          </div>
        </div>
      </React.Fragment>
    );
  }

  if (view === "analytics") {
    return (
      <React.Fragment>
        <style>{css}</style>
        <div style={{ minHeight: "100vh", background: C.bg }}>
          <NavBar title={"Analytics - " + L.analytics} />
          <div style={{ maxWidth: 1000, margin: "0 auto", padding: 20 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 20 }}>
              {[["847", "Patients helped", C.teal], ["1970", "Cases resolved", C.blue], ["$1300", "Avg saved/yr", C.amber], ["310 hrs", "Time saved/doc", C.red]].map(function(v) {
                return (
                  <div key={v[1]} className="card" style={{ textAlign: "center" }}>
                    <div style={{ fontSize: fs + 12, fontWeight: 700, color: v[2] }}>{v[0]}</div>
                    <div style={{ fontSize: fs - 1, color: C.muted }}>{v[1]}</div>
                  </div>
                );
              })}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
              <div className="card">
                <div style={{ fontSize: fs - 2, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Cases resolved per month</div>
                <div style={{ display: "flex", gap: 6, alignItems: "flex-end", height: 110 }}>
                  {[120, 190, 280, 350, 450, 580].map(function(v, i) {
                    return (
                      <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                        <span style={{ fontSize: 9, color: C.muted }}>{v}</span>
                        <div style={{ width: "100%", background: C.teal, borderRadius: "3px 3px 0 0", height: ((v / 580) * 88) + "px" }} />
                        <span style={{ fontSize: 9, color: C.muted }}>{["Jan","Feb","Mar","Apr","May","Jun"][i]}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="card">
                <div style={{ fontSize: fs - 2, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Approval vs denial rate</div>
                <div style={{ display: "flex", alignItems: "center", gap: 20, justifyContent: "center", marginTop: 10 }}>
                  <div style={{ position: "relative", width: 110, height: 110 }}>
                    <svg viewBox="0 0 110 110" width="110" height="110">
                      <circle cx="55" cy="55" r="45" fill="none" stroke={C.bdr} strokeWidth="12" />
                      <circle cx="55" cy="55" r="45" fill="none" stroke={C.teal} strokeWidth="12" strokeDasharray="198 283" strokeLinecap="round" transform="rotate(-90 55 55)" />
                      <circle cx="55" cy="55" r="45" fill="none" stroke={C.red} strokeWidth="12" strokeDasharray="62 283" strokeDashoffset="-198" strokeLinecap="round" transform="rotate(-90 55 55)" />
                    </svg>
                    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                      <div style={{ fontSize: fs + 6, fontWeight: 700, color: C.teal }}>78%</div>
                      <div style={{ fontSize: 10, color: C.muted }}>approved</div>
                    </div>
                  </div>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}><div style={{ width: 10, height: 10, borderRadius: 2, background: C.teal }} /><span style={{ fontSize: fs - 1, color: C.text }}>Approved: 78%</span></div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}><div style={{ width: 10, height: 10, borderRadius: 2, background: C.red }} /><span style={{ fontSize: fs - 1, color: C.text }}>Denied: 22%</span></div>
                  </div>
                </div>
              </div>
            </div>
            <div className="card">
              <div style={{ fontSize: fs - 2, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 14 }}>Before vs After time to resolution</div>
              <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: fs - 1, color: C.muted, marginBottom: 4 }}>Old process</div>
                  <div style={{ height: 36, background: C.red, borderRadius: 6, display: "flex", alignItems: "center", paddingLeft: 14 }}>
                    <span style={{ fontSize: fs, fontWeight: 700, color: "#fff" }}>336 hours (14 days)</span>
                  </div>
                </div>
                <div style={{ fontSize: fs + 6, color: C.teal }}>to</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: fs - 1, color: C.muted, marginBottom: 4 }}>Together For Life</div>
                  <div style={{ height: 36, background: C.teal, borderRadius: 6, minWidth: 90, display: "flex", alignItems: "center", paddingLeft: 14, width: "10%" }}>
                    <span style={{ fontSize: fs, fontWeight: 700, color: "#fff", whiteSpace: "nowrap" }}>4 hours</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </React.Fragment>
    );
  }

  if (view === "onboarding") {
    return (
      <React.Fragment>
        <style>{css}</style>
        <div style={{ minHeight: "100vh", background: C.bg }}>
          <NavBar title={L.onboard} />
          <div style={{ maxWidth: 520, margin: "0 auto", padding: 24 }}>
            <div style={{ display: "flex", gap: 6, marginBottom: 24 }}>
              {[1,2,3,4].map(function(n) {
                return <div key={n} style={{ flex: 1, height: 4, borderRadius: 2, background: n <= onStep ? C.teal : C.bdr }} />;
              })}
            </div>
            {onStep === 1 && (
              <div className="card">
                <div style={{ fontSize: fs + 1, fontWeight: 600, color: C.text, marginBottom: 4 }}>Personal details</div>
                <div style={{ fontSize: fs - 1, color: C.muted, marginBottom: 16 }}>Step 1 of 4</div>
                {[["Full name","Maria Santos"],["Date of birth","1966-03-12"],["Phone","+1 (412) 555-0192"],["Email","maria.santos@email.com"]].map(function(kv) {
                  return (
                    <div key={kv[0]} style={{ marginBottom: 12 }}>
                      <label style={{ fontSize: fs - 1, color: C.muted, display: "block", marginBottom: 4 }}>{kv[0]}</label>
                      <input defaultValue={kv[1]} />
                    </div>
                  );
                })}
                <button className="btn btn-teal" style={{ width: "100%", marginTop: 6 }} onClick={function() { setOnStep(2); }}>Continue</button>
              </div>
            )}
            {onStep === 2 && (
              <div className="card">
                <div style={{ fontSize: fs + 1, fontWeight: 600, color: C.text, marginBottom: 4 }}>Insurance card scan</div>
                <div style={{ fontSize: fs - 1, color: C.muted, marginBottom: 14 }}>Step 2 of 4 - AI reads your card automatically</div>
                <div style={{ border: "2px dashed " + C.bdr, borderRadius: 10, padding: 30, textAlign: "center", marginBottom: 14, cursor: "pointer", background: C.surf }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>Camera</div>
                  <div style={{ fontSize: fs, color: C.muted }}>Tap to scan insurance card</div>
                </div>
                <div style={{ background: C.teal + "15", border: ".5px solid " + C.teal + "30", borderRadius: 8, padding: 12, marginBottom: 12 }}>
                  <div style={{ fontSize: fs - 1, color: C.teal, fontWeight: 500, marginBottom: 8 }}>AI extracted from your card</div>
                  {[["Insurer","UnitedHealthcare"],["Plan","Gold PPO"],["Member ID","UHC-2026-4892"],["Copay","$45 primary / $90 specialist"]].map(function(kv) {
                    return <div className="row" key={kv[0]}><span style={{ fontSize: fs - 1, color: C.muted }}>{kv[0]}</span><span style={{ fontSize: fs - 1, color: C.text }}>{kv[1]}</span></div>;
                  })}
                </div>
                <button className="btn btn-teal" style={{ width: "100%" }} onClick={function() { setOnStep(3); }}>Confirm and continue</button>
              </div>
            )}
            {onStep === 3 && (
              <div className="card">
                <div style={{ fontSize: fs + 1, fontWeight: 600, color: C.text, marginBottom: 4 }}>Connect your doctor</div>
                <div style={{ fontSize: fs - 1, color: C.muted, marginBottom: 14 }}>Step 3 of 4</div>
                <input defaultValue="Dr. James Park" style={{ marginBottom: 10 }} placeholder="Search doctor name or NPI" />
                <div style={{ background: C.surf, border: ".5px solid " + C.bdr, borderRadius: 8, padding: 12, marginBottom: 12, display: "flex", gap: 10, alignItems: "center" }}>
                  <div style={{ width: 36, height: 36, borderRadius: "50%", background: C.blue + "20", display: "flex", alignItems: "center", justifyContent: "center", fontSize: fs, fontWeight: 600, color: C.blue, flexShrink: 0 }}>JP</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: fs, fontWeight: 500, color: C.text }}>Dr. James Park MD</div>
                    <div style={{ fontSize: fs - 2, color: C.muted }}>Rheumatology - NPI: 1234567890</div>
                  </div>
                  <span className="tag tag-teal">Verified</span>
                </div>
                <button className="btn btn-teal" style={{ width: "100%" }} onClick={function() { setOnStep(4); }}>Add doctor and continue</button>
              </div>
            )}
            {onStep === 4 && (
              <div className="card">
                <div style={{ fontSize: fs + 1, fontWeight: 600, color: C.text, marginBottom: 4 }}>You are all set</div>
                <div style={{ fontSize: fs - 1, color: C.muted, marginBottom: 14 }}>Step 4 of 4 - AI handles everything from here</div>
                <div style={{ background: C.teal + "15", border: ".5px solid " + C.teal + "30", borderRadius: 10, padding: 14, marginBottom: 14 }}>
                  {[["Name","Maria Santos"],["Insurer","UnitedHealthcare Gold PPO"],["Doctor","Dr. James Park MD"],["Member ID","UHC-2026-4892"]].map(function(kv) {
                    return <div className="row" key={kv[0]}><span style={{ fontSize: fs - 1, color: C.muted }}>{kv[0]}</span><span style={{ fontSize: fs - 1, color: C.text }}>{kv[1]}</span></div>;
                  })}
                </div>
                <button className="btn btn-teal" style={{ width: "100%", marginBottom: 8 }} onClick={function() { runAgents(); }}>Launch AI Agents now</button>
                <button className="btn btn-out" style={{ width: "100%" }} onClick={function() { setOnStep(1); }}>Start over</button>
              </div>
            )}
          </div>
        </div>
      </React.Fragment>
    );
  }

  if (view === "cost") {
    return (
      <React.Fragment>
        <style>{css}</style>
        <div style={{ minHeight: "100vh", background: C.bg }}>
          <NavBar title={L.cost} />
          <div style={{ maxWidth: 800, margin: "0 auto", padding: 20 }}>
            <p style={{ fontSize: fs, color: C.muted, marginBottom: 16 }}>Know your exact cost before you go to the pharmacy. No surprises.</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div className="card">
                <div style={{ fontSize: fs - 2, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 14 }}>Your details</div>
                {[{ label: "Medication", key: "medication", type: "text" }, { label: "Insurance plan", key: "plan", type: "text" }, { label: "Deductible status", key: "deductible", type: "select", options: ["Not met","Partially met","Fully met"] }, { label: "Drug tier", key: "tier", type: "select", options: ["Tier 1 Generic","Tier 2 Preferred","Tier 3 Non-preferred","Tier 4 Specialty"] }].map(function(f) {
                  return (
                    <div key={f.key} style={{ marginBottom: 12 }}>
                      <label style={{ fontSize: fs - 1, color: C.muted, display: "block", marginBottom: 4 }}>{f.label}</label>
                      {f.type === "select"
                        ? <select value={costForm[f.key]} onChange={function(e) { setCostForm(function(c) { var n = Object.assign({}, c); n[f.key] = e.target.value; return n; }); }}>{f.options.map(function(o) { return <option key={o}>{o}</option>; })}</select>
                        : <input value={costForm[f.key]} onChange={function(e) { setCostForm(function(c) { var n = Object.assign({}, c); n[f.key] = e.target.value; return n; }); }} />}
                    </div>
                  );
                })}
                <button className="btn btn-teal" style={{ width: "100%" }} onClick={calcCost} disabled={costLoad}>{costLoad ? "Calculating..." : "Calculate My Cost"}</button>
                {costResult && <button className="btn btn-out" style={{ width: "100%", marginTop: 8 }} onClick={function() { exportFile("cost"); }}>Export report</button>}
              </div>
              <div>
                {costLoad && (
                  <div className="card" style={{ textAlign: "center", padding: 40 }}>
                    <div style={{ width: 32, height: 32, border: "3px solid " + C.teal, borderTopColor: "transparent", borderRadius: "50%", animation: "spin .8s linear infinite", margin: "0 auto 14px" }} />
                    <p style={{ fontSize: fs, color: C.muted }}>AI calculating your exact cost...</p>
                  </div>
                )}
                {costResult && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div className="card" style={{ textAlign: "center", border: ".5px solid " + C.teal }}>
                      <div style={{ fontSize: fs - 2, color: C.muted, marginBottom: 6, textTransform: "uppercase", letterSpacing: 1 }}>Your out-of-pocket cost</div>
                      <div style={{ fontSize: fs + 26, fontWeight: 700, color: C.teal }}>{costResult.estimatedCost}</div>
                      <div style={{ fontSize: fs - 1, color: C.muted }}>Insurance covers {costResult.coveragePercent}%</div>
                    </div>
                    <div className="card">
                      <div style={{ fontSize: fs - 2, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Cost breakdown</div>
                      {costResult.breakdown && costResult.breakdown.map(function(b, i) {
                        return <div className="row" key={i}><span style={{ fontSize: fs - 1, color: C.muted }}>{b.item}</span><span style={{ fontSize: fs - 1, color: b.item.includes("covers") ? C.teal : C.text }}>{b.amount}</span></div>;
                      })}
                    </div>
                    <div className="card">
                      <div style={{ fontSize: fs - 2, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Nearby pharmacy prices</div>
                      {costResult.alternatives && costResult.alternatives.map(function(a, i) {
                        return <div className="row" key={i}><span style={{ fontSize: fs - 1, color: C.text }}>{a.pharmacy}</span><span style={{ fontSize: fs - 1, color: i === 0 ? C.teal : C.text, fontWeight: i === 0 ? 600 : 400 }}>{a.cost}{i === 0 ? " Best" : ""}</span></div>;
                      })}
                    </div>
                    <div className="card" style={{ background: C.amber + "10", border: ".5px solid " + C.amber + "30" }}>
                      <div style={{ fontSize: fs - 1, color: C.amber, fontWeight: 600, marginBottom: 8 }}>Money-saving tips</div>
                      {costResult.tips && costResult.tips.map(function(t, i) {
                        return <div key={i} style={{ fontSize: fs - 1, color: C.text, padding: "4px 0", borderTop: i > 0 ? ".5px solid " + C.bdr : "none" }}>{"- " + t}</div>;
                      })}
                    </div>
                  </div>
                )}
                {!costResult && !costLoad && (
                  <div className="card" style={{ textAlign: "center", padding: 50 }}>
                    <div style={{ fontSize: 36, marginBottom: 12 }}>$</div>
                    <p style={{ fontSize: fs, color: C.muted }}>Fill in your details and click Calculate</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </React.Fragment>
    );
  }

  if (view === "appeal") {
    return (
      <React.Fragment>
        <style>{css}</style>
        <div style={{ minHeight: "100vh", background: C.bg }}>
          <NavBar title={L.appeal} />
          <div style={{ maxWidth: 800, margin: "0 auto", padding: 20 }}>
            <div style={{ background: C.red + "10", border: ".5px solid " + C.red + "30", borderRadius: 10, padding: 12, marginBottom: 16 }}>
              <div style={{ fontSize: fs, fontWeight: 600, color: C.red, marginBottom: 4 }}>Insurance denied your claim?</div>
              <p style={{ fontSize: fs - 1, color: C.muted }}>Our AI writes a compelling appeal letter that insurers are legally required to respond to.</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div className="card">
                <div style={{ fontSize: fs - 2, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Case details</div>
                {[["Patient",PATIENT.name],["Medication",PATIENT.medication],["Insurer",PATIENT.insurer],["Doctor",PATIENT.doctor],["Denial reason",denialReason||"Missing documentation"]].map(function(kv) {
                  return <div className="row" key={kv[0]}><span style={{ fontSize: fs - 1, color: C.muted, flexShrink: 0 }}>{kv[0]}</span><span style={{ fontSize: fs - 1, color: C.text, textAlign: "right", maxWidth: "60%" }}>{kv[1]}</span></div>;
                })}
                <button className="btn btn-red" style={{ width: "100%", marginTop: 14 }} onClick={generateAppeal} disabled={appealLoad}>
                  {appealLoad ? "Generating..." : "Generate Appeal Letter"}
                </button>
                <div style={{ marginTop: 14 }}>
                  <div style={{ fontSize: fs - 2, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Appeal success tips</div>
                  {["Include all supporting lab results","Reference medical necessity guidelines","Cite prior treatment failures with dates","Submit within 180 days of denial","Request expedited review if urgent"].map(function(t, i) {
                    return <div key={i} style={{ fontSize: fs - 1, color: C.text, padding: "5px 0", borderTop: i > 0 ? ".5px solid " + C.bdr : "none" }}>{"+ " + t}</div>;
                  })}
                </div>
              </div>
              <div>
                {appeal
                  ? (
                    <div className="card">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                        <div style={{ fontSize: fs, fontWeight: 600, color: C.text }}>Appeal letter</div>
                        <span className="tag tag-red">Ready to submit</span>
                      </div>
                      <div style={{ background: C.surf, borderRadius: 8, padding: 14, fontFamily: "Georgia,serif", fontSize: fs - 1, lineHeight: 1.85, color: C.text, whiteSpace: "pre-wrap", maxHeight: 380, overflowY: "auto", border: ".5px solid " + C.bdr }}>{appeal}</div>
                      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                        <button className="btn btn-teal btn-sm" style={{ flex: 1 }} onClick={function() { navigator.clipboard.writeText(appeal); }}>Copy</button>
                        <button className="btn btn-out btn-sm" style={{ flex: 1 }} onClick={function() { exportFile("appeal"); }}>Export</button>
                      </div>
                    </div>
                  )
                  : (
                    <div className="card" style={{ textAlign: "center", padding: 50 }}>
                      <div style={{ fontSize: 40, marginBottom: 12 }}>Appeal</div>
                      <p style={{ fontSize: fs, color: C.muted }}>Click Generate to fight your denial with AI</p>
                    </div>
                  )}
              </div>
            </div>
          </div>
        </div>
      </React.Fragment>
    );
  }

  if (view === "history") {
    return (
      <React.Fragment>
        <style>{css}</style>
        <div style={{ minHeight: "100vh", background: C.bg }}>
          <NavBar title={L.history} />
          <div style={{ maxWidth: 900, margin: "0 auto", padding: 20 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginBottom: 20 }}>
              {[["4","Total cases",C.blue],["4","Medications tried",C.teal],["$2450","Total saved",C.amber]].map(function(v) {
                return <div key={v[1]} className="card" style={{ textAlign: "center" }}><div style={{ fontSize: fs + 12, fontWeight: 700, color: v[2] }}>{v[0]}</div><div style={{ fontSize: fs - 1, color: C.muted }}>{v[1]}</div></div>;
              })}
            </div>
            <div className="card" style={{ marginBottom: 14 }}>
              <div style={{ fontSize: fs - 2, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 14 }}>Medication history</div>
              {HISTORY.map(function(h) {
                return (
                  <div key={h.id} style={{ display: "flex", gap: 12, padding: "12px 0", borderTop: ".5px solid " + C.bdr }}>
                    <div style={{ width: 40, height: 40, borderRadius: 10, background: h.status === "in-progress" ? C.teal + "20" : C.blue + "20", border: ".5px solid " + (h.status === "in-progress" ? C.teal : C.blue), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>{h.status === "in-progress" ? "..." : "done"}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                        <span style={{ fontSize: fs, fontWeight: 600, color: C.text }}>{h.medication}</span>
                        <span className={"tag " + (h.status === "in-progress" ? "tag-teal" : "tag-blue")}>{h.status}</span>
                      </div>
                      <div style={{ fontSize: fs - 1, color: C.muted, marginBottom: 2 }}>{h.date + " - cost: " + h.cost}</div>
                      <div style={{ fontSize: fs - 1, color: C.text }}>{h.outcome}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </React.Fragment>
    );
  }

  if (view === "notifications") {
    return (
      <React.Fragment>
        <style>{css}</style>
        <div style={{ minHeight: "100vh", background: C.bg }}>
          <NavBar title={L.notifs} />
          <div style={{ maxWidth: 700, margin: "0 auto", padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <span style={{ fontSize: fs, color: C.muted }}>{notifs.length + " notifications"}</span>
              <button className="btn btn-out btn-sm" onClick={function() { setNotifs(function(n) { return n.map(function(x) { return Object.assign({}, x, { read: true }); }); }); }}>Mark all read</button>
            </div>
            {notifs.map(function(n) {
              return (
                <div key={n.id} style={{ background: C.card, border: ".5px solid " + (!n.read ? (n.type === "danger" ? C.red + "40" : n.type === "success" ? C.teal + "40" : C.blue + "40") : C.bdr), borderRadius: 10, padding: 13, marginBottom: 8, display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: n.type === "success" ? C.teal + "20" : n.type === "danger" ? C.red + "20" : C.blue + "20", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 }}>{n.type === "success" ? "ok" : n.type === "danger" ? "!" : "i"}</div>
                  <div style={{ flex: 1 }}><p style={{ fontSize: fs, color: C.text, lineHeight: 1.5 }}>{n.msg}</p><span style={{ fontSize: fs - 2, color: C.muted }}>{n.time}</span></div>
                  {!n.read && <div style={{ width: 7, height: 7, borderRadius: "50%", background: n.type === "danger" ? C.red : C.teal, flexShrink: 0, marginTop: 4 }} />}
                </div>
              );
            })}
            <div className="card" style={{ marginTop: 14, border: ".5px solid " + C.amber + "30" }}>
              <div style={{ fontSize: fs - 1, color: C.amber, fontWeight: 600, marginBottom: 10 }}>Notification channels</div>
              {[{ label: "SMS alerts", desc: "+1 (412) 555-0192", on: true }, { label: "Email alerts", desc: "maria.santos@email.com", on: true }, { label: "Push notifications", desc: "Browser", on: false }].map(function(c, i) {
                return (
                  <div key={i} className="row">
                    <div><div style={{ fontSize: fs, color: C.text }}>{c.label}</div><div style={{ fontSize: fs - 2, color: C.muted }}>{c.desc}</div></div>
                    <div style={{ width: 36, height: 20, borderRadius: 10, background: c.on ? C.teal : C.bdr, position: "relative", cursor: "pointer", flexShrink: 0 }}>
                      <div style={{ width: 16, height: 16, borderRadius: "50%", background: "#fff", position: "absolute", top: 2, left: c.on ? 18 : 2 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </React.Fragment>
    );
  }

  if (view === "chat") {
    return (
      <React.Fragment>
        <style>{css}</style>
        <div style={{ minHeight: "100vh", background: C.bg, display: "flex", flexDirection: "column" }}>
          <NavBar title={L.chat} />
          <div style={{ background: C.surf, borderBottom: ".5px solid " + C.bdr, padding: "7px 20px", display: "flex", gap: 6 }}>
            {[["Patient",C.teal],["Doctor",C.blue],["Insurance",C.amber],["Pharmacy",C.purple]].map(function(lc) {
              return <span key={lc[0]} style={{ fontSize: 11, padding: "3px 8px", borderRadius: 20, background: lc[1] + "20", color: lc[1] }}>{lc[0]}</span>;
            })}
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: 16, maxWidth: 800, width: "100%", margin: "0 auto" }}>
            {chats.map(function(msg, i) {
              var isPatient = msg.from === "patient";
              var labels = { system: "TFL System", insurance: "UnitedHealthcare", pharmacy: "Rite Aid", doctor: "Dr. Park", patient: "You" };
              return (
                <div key={i} style={{ marginBottom: 12, display: "flex", flexDirection: "column", alignItems: isPatient ? "flex-end" : "flex-start" }}>
                  <div style={{ fontSize: 10, color: C.muted, marginBottom: 3 }}>{labels[msg.from] + " - " + msg.time}</div>
                  <div style={{ maxWidth: "75%", background: isPatient ? C.teal : C.card, border: ".5px solid " + (isPatient ? C.teal : C.bdr), borderRadius: 10, padding: "9px 13px" }}>
                    <p style={{ fontSize: fs, color: isPatient ? "#fff" : C.text, lineHeight: 1.6 }}>{msg.text}</p>
                  </div>
                </div>
              );
            })}
            {chatLoad && (
              <div style={{ display: "flex", gap: 8, padding: "8px 0" }}>
                <div style={{ width: 14, height: 14, border: "2px solid " + C.teal, borderTopColor: "transparent", borderRadius: "50%", animation: "spin .8s linear infinite" }} />
                <span style={{ fontSize: fs - 1, color: C.muted }}>Typing...</span>
              </div>
            )}
            <div ref={chatEnd} />
          </div>
          <div style={{ background: C.surf, borderTop: ".5px solid " + C.bdr, padding: 12 }}>
            <div style={{ maxWidth: 800, margin: "0 auto" }}>
              <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                <input value={chatIn} onChange={function(e) { setChatIn(e.target.value); }} onKeyDown={function(e) { if (e.key === "Enter") sendChat(chatIn); }} placeholder="Message all parties..." style={{ flex: 1 }} />
                <button className="btn btn-teal" onClick={function() { sendChat(chatIn); }} disabled={chatLoad}>{L.send}</button>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {["What is my case status?","When will medication be ready?","What is my cost?","Why was it flagged?"].map(function(q) {
                  return <button key={q} className="btn btn-out btn-sm" onClick={function() { sendChat(q); }}>{q}</button>;
                })}
              </div>
            </div>
          </div>
        </div>
      </React.Fragment>
    );
  }

  if (view === "voice") {
    return (
      <React.Fragment>
        <style>{css}</style>
        <div style={{ minHeight: "100vh", background: C.bg }}>
          <NavBar title={L.voice} />
          <div style={{ maxWidth: 500, margin: "0 auto", padding: 24, textAlign: "center" }}>
            <h2 style={{ fontSize: fs + 10, fontWeight: 700, color: C.text, marginBottom: 6 }}>Hi Maria, how can I help?</h2>
            <p style={{ fontSize: fs, color: C.muted, marginBottom: 32 }}>Ask about your case cost or medication</p>
            <div onClick={startVoice} style={{ width: 110, height: 110, borderRadius: "50%", background: voiceOn ? C.teal + "30" : C.card, border: "3px solid " + (voiceOn ? C.teal : C.bdr), display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px", cursor: "pointer" }}>
              {voiceOn
                ? <div style={{ display: "flex", gap: 4, alignItems: "center" }}>{[1,2,3,4,5].map(function(i) { return <div key={i} style={{ width: 4, height: 18, background: C.teal, borderRadius: 2, animation: "wave .8s ease-in-out " + (i * 0.1) + "s infinite" }} />; })}</div>
                : <div style={{ fontSize: fs, color: C.teal, fontWeight: 600 }}>MIC</div>}
            </div>
            <p style={{ fontSize: fs, color: voiceOn ? C.teal : C.muted, marginBottom: 20 }}>{voiceOn ? "Listening..." : "Tap to speak"}</p>
            {voiceText && <div className="card" style={{ marginBottom: 10, textAlign: "left" }}><div style={{ fontSize: fs - 1, color: C.muted, marginBottom: 4 }}>You said:</div><p style={{ fontSize: fs, color: C.text }}>{voiceText}</p></div>}
            <input value={voiceText} onChange={function(e) { setVoiceText(e.target.value); }} placeholder="Or type your question..." style={{ marginBottom: 10 }} />
            <button className="btn btn-teal" style={{ width: "100%", marginBottom: 18 }} onClick={askVoice} disabled={voiceLoad || !voiceText}>{voiceLoad ? "Getting answer..." : "Get answer"}</button>
            {voiceResp && (
              <div style={{ background: C.teal + "15", border: ".5px solid " + C.teal + "30", borderRadius: 10, padding: 14, textAlign: "left" }}>
                <div style={{ fontSize: fs - 1, color: C.teal, marginBottom: 5, fontWeight: 600 }}>TFL Assistant</div>
                <p style={{ fontSize: fs, color: C.text, lineHeight: 1.7 }}>{voiceResp}</p>
              </div>
            )}
            <div style={{ marginTop: 18, display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
              {["What is my case status?","When will I get my medication?","How much will I pay?","Was my request denied?"].map(function(q) {
                return <button key={q} className="btn btn-out btn-sm" onClick={function() { setVoiceText(q); }}>{q}</button>;
              })}
            </div>
          </div>
        </div>
      </React.Fragment>
    );
  }

  if (view === "doctor") {
    return (
      <React.Fragment>
        <style>{css}</style>
        <div style={{ minHeight: "100vh", background: C.bg }}>
          <NavBar title={L.doctor} />
          <div style={{ maxWidth: 1100, margin: "0 auto", padding: 20 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 18 }}>
              {[["4","Active cases",C.blue],["1","Urgent alerts",C.red],["2","Approved today",C.teal],["4 hrs","Avg resolution",C.amber]].map(function(v) {
                return <div key={v[1]} className="card" style={{ textAlign: "center" }}><div style={{ fontSize: fs + 12, fontWeight: 700, color: v[2] }}>{v[0]}</div><div style={{ fontSize: fs - 1, color: C.muted }}>{v[1]}</div></div>;
              })}
            </div>
            <div className="card" style={{ marginBottom: 14 }}>
              <div style={{ fontSize: fs - 2, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Patient cases</div>
              {CASES.map(function(c) {
                return (
                  <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 0", borderTop: ".5px solid " + C.bdr }}>
                    <div style={{ width: 34, height: 34, borderRadius: "50%", background: c.urgent ? C.red + "20" : C.teal + "20", border: "1.5px solid " + (c.urgent ? C.red : C.teal), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 }}>{c.urgent ? "!" : "ok"}</div>
                    <div style={{ flex: 1 }}><div style={{ fontSize: fs, fontWeight: 500, color: C.text }}>{c.patient}</div><div style={{ fontSize: fs - 1, color: C.muted }}>{c.medication}</div></div>
                    <div style={{ textAlign: "center" }}><div style={{ fontSize: fs + 4, fontWeight: 700, color: c.score >= 70 ? C.teal : c.score >= 50 ? C.amber : C.red }}>{c.score + "%"}</div><div style={{ fontSize: 10, color: C.muted }}>approval</div></div>
                    <span className={"tag " + (c.status === "approved" ? "tag-teal" : c.status === "reviewing" ? "tag-blue" : "tag-amber")}>{c.status}</span>
                    {c.urgent && <span className="tag tag-red">Urgent</span>}
                    <button className="btn btn-out btn-sm" onClick={function() { runAgents(); }}>View</button>
                  </div>
                );
              })}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div className="card" style={{ border: ".5px solid " + C.red + "30" }}>
                <div style={{ fontSize: fs - 1, color: C.red, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Urgent - Maria Santos</div>
                <p style={{ fontSize: fs - 1, color: C.muted, lineHeight: 1.6, marginBottom: 10 }}>34% approval predicted. Missing DAS28 lab results and incomplete step therapy documentation.</p>
                {["Attach DAS28 lab results last 90 days","Add letter of medical necessity","Reference ACR 2022 biologic guidelines"].map(function(a, i) {
                  return <div key={i} style={{ fontSize: fs - 1, color: C.text, padding: "5px 0", borderTop: ".5px solid " + C.bdr }}>{"! " + a}</div>;
                })}
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <button className="btn btn-teal btn-sm" onClick={function() { runAgents(); }}>Regenerate letter</button>
                  <button className="btn btn-out btn-sm" onClick={function() { setView("appeal"); }}>Write appeal</button>
                </div>
              </div>
              <div className="card">
                <div style={{ fontSize: fs - 1, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Today activity</div>
                {[["9:02am","Pre-auth letter generated for Maria Santos",C.teal],["9:03am","Submitted to UnitedHealthcare",C.blue],["9:04am","Denial risk detected 34%",C.red],["9:05am","John Williams Keytruda APPROVED",C.teal],["9:10am","Priya Patel letter generated 78%",C.amber]].map(function(row, i) {
                  return (
                    <div key={i} style={{ display: "flex", gap: 10, padding: "7px 0", borderTop: ".5px solid " + C.bdr }}>
                      <span style={{ fontSize: 10, color: C.muted, flexShrink: 0, width: 42 }}>{row[0]}</span>
                      <span style={{ fontSize: fs - 1, color: row[2] }}>{row[1]}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </React.Fragment>
    );
  }

  var patientTabs = [
    { id: "status", label: "Status" },
    { id: "letter", label: "Letter" },
    { id: "prediction", label: "Prediction" },
    { id: "insurance", label: "Insurance" }
  ];

  return (
    <React.Fragment>
      <style>{css}</style>
      <div style={{ minHeight: "100vh", background: C.bg }}>
        <div style={{ position: "fixed", top: 80, right: 16, zIndex: 999, display: "flex", flexDirection: "column", gap: 8, maxWidth: 280 }}>
          {notifs.slice(0, 3).filter(function(n) { return !n.read; }).map(function(n) {
            return (
              <div key={n.id} style={{ background: n.type === "success" ? C.teal + "20" : n.type === "danger" ? C.red + "20" : C.blue + "20", border: ".5px solid " + (n.type === "success" ? C.teal : n.type === "danger" ? C.red : C.blue) + "40", borderRadius: 8, padding: "9px 13px", fontSize: fs - 1, color: n.type === "success" ? C.teal : n.type === "danger" ? C.red : C.blue, animation: "fadeIn .3s ease" }}>{n.msg}</div>
            );
          })}
        </div>
        <NavBar title={L.patient + " - " + PATIENT.name} />
        {loading && (
          <div style={{ background: C.blue + "15", borderBottom: ".5px solid " + C.blue + "30", padding: "9px 20px", display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 14, height: 14, border: "2px solid " + C.blue, borderTopColor: "transparent", borderRadius: "50%", animation: "spin .8s linear infinite" }} />
            <span style={{ fontSize: fs - 1, color: C.blue }}>{loadMsg}</span>
          </div>
        )}
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: 18 }}>
          <div style={{ display: "flex", gap: 4, marginBottom: 18, background: C.surf, padding: 4, borderRadius: 10, width: "fit-content", flexWrap: "wrap" }}>
            {patientTabs.map(function(t) {
              return (
                <button key={t.id} onClick={function() { setTab(t.id); }} className="btn" style={{ padding: "7px 12px", borderRadius: 7, background: tab === t.id ? C.card : "transparent", color: tab === t.id ? C.text : C.muted, fontSize: fs - 1, fontWeight: tab === t.id ? 600 : 400 }}>
                  {t.label}
                </button>
              );
            })}
          </div>

          {tab === "status" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div className="card">
                <div style={{ fontSize: fs - 2, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 14 }}>Case timeline</div>
                {STAGES.map(function(stage, i) {
                  var isDone = i <= stageIdx;
                  var isCurrent = i === stageIdx;
                  return (
                    <div key={stage.id} style={{ display: "flex", gap: 10, marginBottom: 2 }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                        <div style={{ width: 22, height: 22, borderRadius: "50%", background: isDone ? (denied && i >= 4 ? C.red + "20" : C.teal + "20") : C.surf, border: "1.5px solid " + (isDone ? (denied && i >= 4 ? C.red : C.teal) : C.bdr), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: isDone ? (denied && i >= 4 ? C.red : C.teal) : C.muted, flexShrink: 0, animation: isCurrent && !isDone ? "pulse 1.5s infinite" : "none" }}>
                          {isDone ? "ok" : "."}
                        </div>
                        {i < STAGES.length - 1 && <div style={{ width: 1.5, height: 16, background: isDone ? C.teal + "40" : C.bdr, margin: "2px 0" }} />}
                      </div>
                      <div style={{ paddingBottom: 12, flex: 1 }}>
                        <div style={{ fontSize: fs - 1, fontWeight: isCurrent ? 600 : 400, color: isDone ? C.text : C.muted }}>{stage.label}</div>
                        <div style={{ fontSize: fs - 2, color: C.muted }}>{stage.detail}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </React.Fragment>
  );
}
