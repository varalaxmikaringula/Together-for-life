# Together For Life — Agentic AI Architecture

This folder contains the **multi-agent AI system** that powers Together For Life.

## Agent Architecture

```
User clicks "Launch AI Agents"
        │
        ▼
┌─────────────────────────────┐
│      OrchestratorAgent      │  ← Coordinates all agents
│   orchestrator.js           │  ← Manages state & errors
└─────────────┬───────────────┘
              │
    ┌─────────▼─────────┐
    │    Agent 1         │
    │  LetterWriterAgent │  ← Reads patient data
    │                    │  ← Writes clinical letter
    │  ⏱ ~4 seconds     │  ← Uses ICD-10 + CPT codes
    └─────────┬──────────┘
              │ letter result
    ┌─────────▼──────────────┐
    │    Agent 2              │
    │  ApprovalPredictorAgent │  ← Analyzes letter + case
    │                         │  ← Predicts approval %
    │  ⏱ ~3 seconds          │  ← Identifies denial risks
    └─────────┬───────────────┘
              │
    ┌─────────▼──────────────┐  ← Only runs if denial likely
    │    Agent 3 (conditional)│
    │  AlternativeFinderAgent │  ← Searches formulary
    │                         │  ← Finds covered alternative
    │  ⏱ ~3 seconds          │  ← No PA required
    └─────────┬───────────────┘
              │
    ┌─────────▼──────────────┐
    │    Agent 4              │
    │  NotificationAgent      │  ← Alerts doctor instantly
    │                         │  ← Updates patient in plain English
    │  ⏱ ~2 seconds          │  ← Notifies pharmacy
    └────────────────────────┘

Total time: ~12 seconds vs 14 days with old process
```

## Agent Files

| File | Agent | Purpose |
|------|-------|---------|
| `orchestrator.js` | OrchestratorAgent | Coordinates all agents, manages state |
| `agent1_letter_writer.js` | LetterWriterAgent | Writes prior authorization letter |
| `agent2_approval_predictor.js` | ApprovalPredictorAgent | Predicts approval probability |
| `agent3_alternative_finder.js` | AlternativeFinderAgent | Finds alternative if denied |
| `agent4_notification.js` | NotificationAgent | Notifies all parties |

## How to Use

```javascript
import { OrchestratorAgent } from "./orchestrator";

const orchestrator = new OrchestratorAgent(process.env.ANTHROPIC_API_KEY);

const result = await orchestrator.run(patientData, (progress) => {
  console.log(`Agent ${progress.agent}: ${progress.message}`);
});

console.log(result.results.letter);      // Pre-auth letter
console.log(result.results.prediction);  // Approval prediction
console.log(result.results.alternative); // Alternative if denied
console.log(result.results.notifications); // All party notifications
```

## Agent Design Principles

### 1. Single Responsibility
Each agent does **one thing** and does it well. No agent knows what other agents do.

### 2. Structured Output
Every agent returns a consistent JSON structure with:
- `agent` — agent name
- `version` — agent version
- `success` — boolean
- `duration` — time taken
- `output` — the actual result
- `metadata` — model info

### 3. Conditional Execution
Agent 3 only runs when Agent 2 predicts a denial. This saves API calls and latency.

### 4. Graceful Degradation
If any agent fails, the Orchestrator catches the error, saves partial results, and reports which agent failed — the UI still shows what it has.

### 5. Observable
Every agent fires `onProgress` callbacks in real-time so the UI can update as each agent completes.

## Agentic Pattern Used

This follows the **Sequential Agent Pipeline** pattern:

```
Input → Agent1 → Agent2 → [Agent3 if condition] → Agent4 → Output
```

With conditional branching based on Agent 2's output — a key characteristic of true agentic AI systems.

## Technology

- **AI Model:** Claude Sonnet 4.6 (Anthropic)
- **Pattern:** Sequential multi-agent pipeline with conditional branching
- **State:** Managed by OrchestratorAgent
- **Error handling:** Per-agent with partial result recovery

## Impact

| Metric | Before | After |
|--------|--------|-------|
| Wait time | 14 days | ~12 seconds |
| Doctor effort | 2+ hours | 0 (automated) |
| Denial detection | After denial | Before submission |
| Patient notification | Phone call | Instant |

---

*Built for AI Healthcare Hackathon 2026 by Varalaxmi Karingula*  
*Live: [together-for-life.vercel.app](https://together-for-life.vercel.app)*
