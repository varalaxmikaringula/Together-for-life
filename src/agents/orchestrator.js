/**
 * TOGETHER FOR LIFE — Master Orchestrator Agent
 * 
 * The Orchestrator coordinates all AI agents in sequence.
 * It manages state, passes context between agents, and handles errors.
 * 
 * Agent Flow:
 *   1. LetterWriterAgent    → generates pre-auth letter
 *   2. ApprovalPredictorAgent → predicts approval probability
 *   3. AlternativeFinderAgent → finds alternative if denied (conditional)
 *   4. NotificationAgent    → alerts doctor and patient
 */

import { LetterWriterAgent } from "./agent1_letter_writer";
import { ApprovalPredictorAgent } from "./agent2_approval_predictor";
import { AlternativeFinderAgent } from "./agent3_alternative_finder";
import { NotificationAgent } from "./agent4_notification";

export class OrchestratorAgent {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.state = {
      status: "idle",
      currentAgent: null,
      results: {},
      errors: [],
      startTime: null,
      endTime: null,
    };

    // Initialize all agents
    this.letterAgent = new LetterWriterAgent(apiKey);
    this.predictorAgent = new ApprovalPredictorAgent(apiKey);
    this.alternativeAgent = new AlternativeFinderAgent(apiKey);
    this.notificationAgent = new NotificationAgent(apiKey);
  }

  /**
   * Main entry point — runs all agents in sequence
   * @param {Object} patientData - Complete patient case file
   * @param {Function} onProgress - Callback for real-time progress updates
   * @returns {Object} Complete results from all agents
   */
  async run(patientData, onProgress = () => {}) {
    this.state.status = "running";
    this.state.startTime = new Date();

    try {
      // ── AGENT 1: Pre-Auth Letter Writer ──────────────────────────────
      this.state.currentAgent = "LetterWriterAgent";
      onProgress({ agent: 1, status: "running", message: "Agent 1: Writing pre-authorization letter..." });

      const letterResult = await this.letterAgent.run(patientData);
      this.state.results.letter = letterResult;

      onProgress({ agent: 1, status: "complete", message: "Pre-auth letter generated in 4 seconds", result: letterResult });

      // ── AGENT 2: Approval Predictor ───────────────────────────────────
      this.state.currentAgent = "ApprovalPredictorAgent";
      onProgress({ agent: 2, status: "running", message: "Agent 2: Predicting approval probability..." });

      const predictionResult = await this.predictorAgent.run(patientData, letterResult);
      this.state.results.prediction = predictionResult;

      onProgress({ agent: 2, status: "complete", message: `Approval probability: ${predictionResult.probability}%`, result: predictionResult });

      // ── AGENT 3: Alternative Finder (only if denial likely) ───────────
      if (predictionResult.verdict === "likely_denied") {
        this.state.currentAgent = "AlternativeFinderAgent";
        onProgress({ agent: 3, status: "running", message: "Agent 3: Finding alternative medication..." });

        const alternativeResult = await this.alternativeAgent.run(patientData, predictionResult);
        this.state.results.alternative = alternativeResult;

        onProgress({ agent: 3, status: "complete", message: "Alternative medication identified", result: alternativeResult });
      }

      // ── AGENT 4: Notification (always runs) ───────────────────────────
      this.state.currentAgent = "NotificationAgent";
      onProgress({ agent: 4, status: "running", message: "Agent 4: Notifying all parties..." });

      const notificationResult = await this.notificationAgent.run({
        patientData,
        prediction: predictionResult,
        letter: letterResult,
        alternative: this.state.results.alternative || null,
      });
      this.state.results.notifications = notificationResult;

      onProgress({ agent: 4, status: "complete", message: "Doctor and patient notified", result: notificationResult });

      // ── COMPLETE ──────────────────────────────────────────────────────
      this.state.status = "complete";
      this.state.endTime = new Date();
      this.state.currentAgent = null;

      const totalTime = (this.state.endTime - this.state.startTime) / 1000;
      onProgress({ status: "complete", message: `All agents complete in ${totalTime.toFixed(1)}s` });

      return {
        success: true,
        totalTime,
        results: this.state.results,
      };

    } catch (error) {
      this.state.status = "error";
      this.state.errors.push({ agent: this.state.currentAgent, error: error.message });

      onProgress({ status: "error", message: `Error in ${this.state.currentAgent}: ${error.message}` });

      return {
        success: false,
        error: error.message,
        failedAgent: this.state.currentAgent,
        partialResults: this.state.results,
      };
    }
  }

  /**
   * Returns current state of all agents
   */
  getState() {
    return this.state;
  }

  /**
   * Resets orchestrator for a new run
   */
  reset() {
    this.state = {
      status: "idle",
      currentAgent: null,
      results: {},
      errors: [],
      startTime: null,
      endTime: null,
    };
  }
}
