import { Router } from "express";
import rateLimit from "express-rate-limit";
import { createMainAIController } from "./createMainAIController.js";
import { createMainAIService } from "../application/createMainAIService.js";

export function createMainAIRouter({ authenticate, mainAIService = createMainAIService(), chatAIUtilityService = null, progressService = null, chatDataService = null, activityService = null, serverStorageRoot = null, providerManager = null, knowledgeAcquisitionAbility = null, knowledgeDraftService = null, ideaGenerationAbility = null, problemSolvingAbility = null, researchAbility = null, criticalThinkingAbility = null, goalPlanningAbility = null, progressTrackingAbility = null, communicationAbility = null, toolUsageAbility = null, selfImprovementEvolutionAbility = null, liveAudioSessionService = null, repositoryArchiveUnderstandingService = null, githubRepositoryRuntime = null } = {}) {
  if (typeof authenticate !== "function") {
    throw new TypeError("Authentication middleware is required.");
  }

  const router = Router();
  const githubRepositoryLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 5, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, code: "GITHUB_REPOSITORY_RATE_LIMITED", message: "Too many GitHub repository read requests. Please try again later." } });
  const githubRepositoryBrowseLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 30, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, code: "GITHUB_REPOSITORY_BROWSE_RATE_LIMITED", message: "Too many GitHub repository browsing requests. Please try again later." } });
  const chatLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, code: "CHAT_RATE_LIMITED", message: "Too many chat requests. Please try again later." } });
  const knowledgeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 12, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, code: "KNOWLEDGE_RATE_LIMITED", message: "Too many knowledge structuring requests. Please try again later." } });
  const ideaLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, code: "IDEA_GENERATION_RATE_LIMITED", message: "Too many idea generation requests. Please try again later." } });
  const problemLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, code: "PROBLEM_SOLVING_RATE_LIMITED", message: "Too many problem-solving requests. Please try again later." } });
  const researchLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 8, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, code: "RESEARCH_RATE_LIMITED", message: "Too many research requests. Please try again later." } });
  const decisionLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, code: "DECISION_RATE_LIMITED", message: "Too many decision analysis requests. Please try again later." } });
  const goalPlanningLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 8, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, code: "GOAL_PLAN_RATE_LIMITED", message: "Too many goal planning requests. Please try again later." } });
  const progressTrackingLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 8, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, code: "PROGRESS_TRACKING_RATE_LIMITED", message: "Too many progress assessment requests. Please try again later." } });
  const communicationLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, code: "COMMUNICATION_RATE_LIMITED", message: "Too many communication drafting requests. Please try again later." } });
  const toolUsageLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 8, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, code: "TOOL_USAGE_RATE_LIMITED", message: "Too many tool planning requests. Please try again later." } });
  const evolutionLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 5, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, code: "EVOLUTION_RATE_LIMITED", message: "Too many evolution assessment requests. Please try again later." } });
  const controller = createMainAIController({ mainAIService, chatAIUtilityService, progressService, chatDataService, activityService, serverStorageRoot, providerManager, repositoryArchiveUnderstandingService, githubRepositoryRuntime });

  // Keep the profile endpoint available under the primary /ai router as well.
  // This is a defensive fallback when the optional Chat Data router cannot mount.
  router.get("/profiles", authenticate, async (req, res) => {
    if (!chatDataService) {
      return res.status(503).json({
        success: false,
        code: "CHAT_DATA_UNAVAILABLE",
        message: "AI Profiles are temporarily unavailable because Chat Data is not initialized.",
      });
    }
    try {
      const data = await chatDataService.listProfiles(req.auth?.userId);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode);
      return res.status(status >= 400 && status <= 599 ? status : 500).json({
        success: false,
        code: error?.code || "CHAT_PROFILES_REQUEST_FAILED",
        message: error?.message || "AI Profiles could not be loaded.",
      });
    }
  });

  router.post("/live-audio/sessions", authenticate, async (req, res) => {
    if (!liveAudioSessionService) return res.status(503).json({ success: false, code: "LIVE_AUDIO_UNAVAILABLE", message: "Live Audio is temporarily unavailable." });
    try {
      const data = await liveAudioSessionService.create({ userId: req.auth?.userId, mode: req.body?.mode || "conversation" });
      return res.status(201).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode);
      return res.status(status >= 400 && status <= 599 ? status : 502).json({ success: false, code: error?.code || "LIVE_AUDIO_SESSION_CREATE_FAILED", message: error?.message || "Live Audio session could not be created." });
    }
  });

  router.get("/live-audio/sessions/:sessionId/events", authenticate, (req, res) => {
    if (!liveAudioSessionService) return res.status(503).json({ success: false, code: "LIVE_AUDIO_UNAVAILABLE", message: "Live Audio is temporarily unavailable." });
    res.status(200);
    res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    res.flushHeaders?.();
    res.write("retry: 2000\n\n");
    let unsubscribe = () => {};
    let heartbeat = null;
    try {
      unsubscribe = liveAudioSessionService.subscribe({
        userId: req.auth?.userId,
        sessionId: req.params.sessionId,
        after: Number(req.get("Last-Event-ID") || req.query.after || 0),
        listener: (event) => {
          if (res.writableEnded) return;
          res.write(`id: ${event.id}\nevent: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`); res.flush?.();
          if (event.type === "closed") { if (heartbeat) clearInterval(heartbeat); unsubscribe(); res.end(); }
        },
      });
    } catch (error) {
      res.write(`event: error\ndata: ${JSON.stringify({ code: error?.code || "LIVE_AUDIO_EVENTS_FAILED", message: error?.message || "Live Audio events are unavailable." })}\n\n`);
      return res.end();
    }
    heartbeat = setInterval(() => { if (!res.writableEnded) { res.write(": keep-alive\n\n"); res.flush?.(); } }, 15000);
    res.on("close", () => { if (heartbeat) clearInterval(heartbeat); unsubscribe(); });
  });

  router.post("/live-audio/sessions/:sessionId/input", authenticate, async (req, res) => {
    if (!liveAudioSessionService) return res.status(503).json({ success: false, code: "LIVE_AUDIO_UNAVAILABLE", message: "Live Audio is temporarily unavailable." });
    try {
      await liveAudioSessionService.send({
        userId: req.auth?.userId, sessionId: req.params.sessionId,
        type: req.body?.type, data: req.body?.data, mimeType: req.body?.mimeType, text: req.body?.text,
      });
      return res.status(202).json({ success: true });
    } catch (error) {
      const status = Number(error?.statusCode);
      return res.status(status >= 400 && status <= 599 ? status : 502).json({ success: false, code: error?.code || "LIVE_AUDIO_INPUT_FAILED", message: error?.message || "Live Audio input could not be sent." });
    }
  });

  router.delete("/live-audio/sessions/:sessionId", authenticate, async (req, res) => {
    if (!liveAudioSessionService) return res.status(503).json({ success: false, code: "LIVE_AUDIO_UNAVAILABLE", message: "Live Audio is temporarily unavailable." });
    try {
      const data = await liveAudioSessionService.close({ userId: req.auth?.userId, sessionId: req.params.sessionId });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode);
      return res.status(status >= 400 && status <= 599 ? status : 502).json({ success: false, code: error?.code || "LIVE_AUDIO_SESSION_CLOSE_FAILED", message: error?.message || "Live Audio session could not be closed." });
    }
  });

  router.get("/status", authenticate, controller.status);
  router.get("/progress/:progressId", authenticate, controller.progress);
  router.get("/repositories/github", githubRepositoryBrowseLimiter, authenticate, controller.listGitHubRepositories);
  router.get("/repositories/github/branches", githubRepositoryBrowseLimiter, authenticate, controller.listGitHubRepositoryBranches);
  router.post("/repositories/github/read", githubRepositoryLimiter, authenticate, controller.readGitHubRepository);
  router.post("/chat", chatLimiter, authenticate, controller.chat);
  router.post("/transcribe-audio", chatLimiter, authenticate, controller.transcribeAudio);
  router.post("/goals/plan", goalPlanningLimiter, authenticate, async (req, res) => {
    if (!goalPlanningAbility) return res.status(503).json({ success: false, code: "GOAL_PLANNING_UNAVAILABLE", message: "Goal planning is temporarily unavailable." });
    try {
      const data = await goalPlanningAbility.createPlan({
        goal: req.body?.goal, context: req.body?.context, timeHorizon: req.body?.timeHorizon,
        deadline: req.body?.deadline, availableHoursPerWeek: req.body?.availableHoursPerWeek,
        skills: req.body?.skills, constraints: req.body?.constraints,
        responseLanguage: req.body?.responseLanguage || "auto", requestId: req.requestId || null,
      });
      if (activityService?.record) await activityService.record({
        actorUserId: req.auth?.userId, actorType: "AI", module: "AI",
        action: "ai.goal_plan_created", entityType: "goal_plan_preview", outcome: "SUCCESS",
        requestId: req.requestId || null, details: { stepCount: data.plan.steps.length, milestoneCount: data.plan.milestones.length },
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode), safeStatus = status >= 400 && status <= 599 ? status : 502;
      return res.status(safeStatus).json({ success: false, code: error?.code || "GOAL_PLANNING_FAILED", message: safeStatus >= 500 ? "Aether could not create this goal plan." : error.message });
    }
  });
  router.post("/evolution/assess", evolutionLimiter, authenticate, async (req, res) => {
    if (!selfImprovementEvolutionAbility) return res.status(503).json({ success: false, code: "EVOLUTION_UNAVAILABLE", message: "Evolution assessment is temporarily unavailable." });
    try {
      const data = await selfImprovementEvolutionAbility.assess({
        objective: req.body?.objective, abilities: req.body?.abilities, observations: req.body?.observations,
        constraints: req.body?.constraints, responseLanguage: req.body?.responseLanguage || "auto",
        requestId: req.requestId || null,
      });
      if (activityService?.record) await activityService.record({
        actorUserId: req.auth?.userId, actorType: "AI", module: "AI",
        action: "ai.evolution_assessed", entityType: "evolution_assessment", outcome: "SUCCESS",
        requestId: req.requestId || null,
        details: { proposalCount: data.result.improvementProposals.length, deployed: false },
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode), safeStatus = status >= 400 && status <= 599 ? status : 502;
      return res.status(safeStatus).json({ success: false, code: error?.code || "EVOLUTION_FAILED", message: safeStatus >= 500 ? "Aether could not prepare an evolution assessment." : error.message });
    }
  });
  router.post("/tools/plan", toolUsageLimiter, authenticate, async (req, res) => {
    if (!toolUsageAbility) return res.status(503).json({ success: false, code: "TOOL_USAGE_UNAVAILABLE", message: "Tool planning is temporarily unavailable." });
    try {
      const data = await toolUsageAbility.plan({
        task: req.body?.task, tools: req.body?.tools, constraints: req.body?.constraints,
        responseLanguage: req.body?.responseLanguage || "auto", requestId: req.requestId || null,
      });
      if (activityService?.record) await activityService.record({
        actorUserId: req.auth?.userId, actorType: "AI", module: "AI",
        action: "ai.tools_planned", entityType: "tool_usage_plan", outcome: "SUCCESS",
        requestId: req.requestId || null,
        details: { selectedToolCount: data.result.steps.length, executed: false },
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode), safeStatus = status >= 400 && status <= 599 ? status : 502;
      return res.status(safeStatus).json({ success: false, code: error?.code || "TOOL_USAGE_FAILED", message: safeStatus >= 500 ? "Aether could not prepare this tool plan." : error.message });
    }
  });
  router.post("/communication/compose", communicationLimiter, authenticate, async (req, res) => {
    if (!communicationAbility) return res.status(503).json({ success: false, code: "COMMUNICATION_UNAVAILABLE", message: "Communication drafting is temporarily unavailable." });
    try {
      const data = await communicationAbility.compose({
        purpose: req.body?.purpose, recipient: req.body?.recipient, audience: req.body?.audience,
        channel: req.body?.channel, tone: req.body?.tone, language: req.body?.language,
        keyPoints: req.body?.keyPoints, context: req.body?.context, sourceText: req.body?.sourceText,
        responseLanguage: req.body?.responseLanguage || "auto", requestId: req.requestId || null,
      });
      if (activityService?.record) await activityService.record({
        actorUserId: req.auth?.userId, actorType: "AI", module: "AI",
        action: "ai.communication_drafted", entityType: "communication_draft", outcome: "SUCCESS",
        requestId: req.requestId || null,
        details: { channel: req.body?.channel || "GENERAL", tone: req.body?.tone || "PROFESSIONAL" },
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode), safeStatus = status >= 400 && status <= 599 ? status : 502;
      return res.status(safeStatus).json({ success: false, code: error?.code || "COMMUNICATION_FAILED", message: safeStatus >= 500 ? "Aether could not create this communication draft." : error.message });
    }
  });
  router.post("/progress/assess", progressTrackingLimiter, authenticate, async (req, res) => {
    if (!progressTrackingAbility) return res.status(503).json({ success: false, code: "PROGRESS_TRACKING_UNAVAILABLE", message: "Progress tracking is temporarily unavailable." });
    try {
      const data = await progressTrackingAbility.assessProgress({
        plan: req.body?.plan, progress: req.body?.progress, context: req.body?.context,
        responseLanguage: req.body?.responseLanguage || "auto", requestId: req.requestId || null,
      });
      if (activityService?.record) await activityService.record({
        actorUserId: req.auth?.userId, actorType: "AI", module: "AI",
        action: "ai.progress_assessed", entityType: "progress_assessment", outcome: "SUCCESS",
        requestId: req.requestId || null,
        details: { overallStatus: data.result.overallStatus, revisionProposalCount: data.result.revisionProposals.length },
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode), safeStatus = status >= 400 && status <= 599 ? status : 502;
      return res.status(safeStatus).json({ success: false, code: error?.code || "PROGRESS_TRACKING_FAILED", message: safeStatus >= 500 ? "Aether could not assess this progress report." : error.message });
    }
  });
  router.post("/decisions/evaluate", decisionLimiter, authenticate, async (req, res) => {
    if (!criticalThinkingAbility) return res.status(503).json({ success: false, code: "DECISION_UNAVAILABLE", message: "Decision analysis is temporarily unavailable." });
    try {
      const data = await criticalThinkingAbility.evaluateDecision({
        question: req.body?.question, context: req.body?.context, facts: req.body?.facts,
        assumptions: req.body?.assumptions, options: req.body?.options, criteria: req.body?.criteria,
        responseLanguage: req.body?.responseLanguage || "auto", requestId: req.requestId || null,
      });
      if (activityService?.record) await activityService.record({
        actorUserId: req.auth?.userId, actorType: "AI", module: "AI",
        action: "ai.decision_evaluated", entityType: "decision_analysis", outcome: "SUCCESS",
        requestId: req.requestId || null, details: { optionCount: data.result.options.length, recommendationMade: Boolean(data.result.recommendation) },
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode), safeStatus = status >= 400 && status <= 599 ? status : 502;
      return res.status(safeStatus).json({ success: false, code: error?.code || "DECISION_ANALYSIS_FAILED", message: safeStatus >= 500 ? "Aether could not evaluate this decision." : error.message });
    }
  });
  router.post("/research/investigate", researchLimiter, authenticate, async (req, res) => {
    if (!researchAbility) return res.status(503).json({ success: false, code: "RESEARCH_UNAVAILABLE", message: "Research is temporarily unavailable." });
    try {
      const data = await researchAbility.investigate({
        question: req.body?.question,
        sources: req.body?.sources,
        responseLanguage: req.body?.responseLanguage || "auto",
        requestId: req.requestId || null,
      });
      if (activityService?.record) await activityService.record({
        actorUserId: req.auth?.userId, actorType: "AI", module: "AI",
        action: "ai.research.investigated", entityType: "research_report", outcome: "SUCCESS",
        requestId: req.requestId || null,
        details: { sourceCount: data.sources.length, findingCount: data.result.findings.length },
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode);
      const safeStatus = status >= 400 && status <= 599 ? status : 502;
      return res.status(safeStatus).json({ success: false, code: error?.code || "RESEARCH_FAILED", message: safeStatus >= 500 ? "Aether could not complete this research analysis." : error.message });
    }
  });
  router.post("/problems/solve", problemLimiter, authenticate, async (req, res) => {
    if (!problemSolvingAbility) return res.status(503).json({ success: false, code: "PROBLEM_SOLVING_UNAVAILABLE", message: "Problem solving is temporarily unavailable." });
    try {
      const data = await problemSolvingAbility.solveProblem({
        problem: req.body?.problem,
        goal: req.body?.goal,
        context: req.body?.context,
        constraints: req.body?.constraints,
        maxSolutions: req.body?.maxSolutions,
        responseLanguage: req.body?.responseLanguage || "auto",
        requestId: req.requestId || null,
      });
      if (activityService?.record) await activityService.record({
        actorUserId: req.auth?.userId, actorType: "AI", module: "AI",
        action: "ai.problem_solved", entityType: "problem_analysis", outcome: "SUCCESS",
        requestId: req.requestId || null,
        details: { solutionCount: data.result.solutions.length, rootCauseCount: data.result.rootCauses.length },
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode);
      const safeStatus = status >= 400 && status <= 599 ? status : 502;
      return res.status(safeStatus).json({
        success: false,
        code: error?.code || "PROBLEM_SOLVING_FAILED",
        message: safeStatus >= 500 ? "Aether could not analyze this problem. Please try again." : error.message,
      });
    }
  });
  router.post("/ideas/generate", ideaLimiter, authenticate, async (req, res) => {
    if (!ideaGenerationAbility) return res.status(503).json({ success: false, code: "IDEA_GENERATION_UNAVAILABLE", message: "Idea generation is temporarily unavailable." });
    try {
      const data = await ideaGenerationAbility.generateIdeas({
        prompt: req.body?.prompt,
        goal: req.body?.goal,
        context: req.body?.context,
        constraints: req.body?.constraints,
        maxIdeas: req.body?.maxIdeas,
        responseLanguage: req.body?.responseLanguage || "auto",
        requestId: req.requestId || null,
      });
      if (activityService?.record) {
        await activityService.record({
          actorUserId: req.auth?.userId,
          actorType: "AI",
          module: "AI",
          action: "ai.ideas.generated",
          entityType: "idea_generation",
          outcome: "SUCCESS",
          requestId: req.requestId || null,
          details: { ideaCount: data.result.ideas.length, responseLanguage: req.body?.responseLanguage || "auto" },
        });
      }
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode);
      const safeStatus = status >= 400 && status <= 599 ? status : 502;
      return res.status(safeStatus).json({
        success: false,
        code: error?.code || "IDEA_GENERATION_FAILED",
        message: safeStatus >= 500 ? "Aether could not generate ideas. Please try again." : error.message,
      });
    }
  });
  router.post("/knowledge/drafts", knowledgeLimiter, authenticate, async (req, res) => {
    if (!knowledgeDraftService) return res.status(503).json({ success: false, code: "KNOWLEDGE_DRAFTS_UNAVAILABLE", message: "Knowledge draft review is temporarily unavailable." });
    try {
      const data = await knowledgeDraftService.saveForReview({ structuredResult: req.body?.structuredResult, sourceText: req.body?.sourceText, actor: req.auth });
      return res.status(201).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode);
      return res.status(status >= 400 && status <= 599 ? status : 500).json({ success: false, code: error?.code || "KNOWLEDGE_DRAFT_SAVE_FAILED", message: status >= 500 ? "Knowledge draft could not be submitted." : error.message });
    }
  });
  router.get("/knowledge/drafts", knowledgeLimiter, authenticate, async (req, res) => {
    if (!knowledgeDraftService) return res.status(503).json({ success: false, code: "KNOWLEDGE_DRAFTS_UNAVAILABLE", message: "Knowledge draft review is temporarily unavailable." });
    try {
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
      const data = await knowledgeDraftService.listMine({ actor: req.auth, page, limit, status: req.query.status || undefined });
      return res.status(200).json({ success: true, data: data.data, pagination: data.pagination });
    } catch (error) {
      const status = Number(error?.statusCode);
      return res.status(status >= 400 && status <= 599 ? status : 500).json({ success: false, code: error?.code || "KNOWLEDGE_DRAFT_LIST_FAILED", message: status >= 500 ? "Knowledge drafts could not be loaded." : error.message });
    }
  });
  router.post("/knowledge/structure", knowledgeLimiter, authenticate, async (req, res) => {
    if (!knowledgeAcquisitionAbility) {
      return res.status(503).json({ success: false, code: "KNOWLEDGE_STRUCTURING_UNAVAILABLE", message: "Knowledge structuring is temporarily unavailable." });
    }
    try {
      const data = await knowledgeAcquisitionAbility.structure({
        title: req.body?.title,
        sourceType: req.body?.sourceType,
        sourceText: req.body?.sourceText,
        responseLanguage: req.body?.responseLanguage || "auto",
        requestId: req.requestId || null,
      });
      if (activityService?.record) {
        await activityService.record({
          actorUserId: req.auth?.userId,
          actorType: "AI",
          module: "KNOWLEDGE",
          action: "knowledge.source.structured",
          entityType: "knowledge_preview",
          outcome: "SUCCESS",
          requestId: req.requestId || null,
          details: {
            sourceType: data.source.sourceType,
            sourceLength: data.source.sourceLength,
            facts: data.facts.length,
            concepts: data.concepts.length,
            entities: data.entities.length,
            relationships: data.relationships.length,
            actionItems: data.actionItems.length,
          },
        });
      }
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode);
      const safeStatus = status >= 400 && status <= 599 ? status : 502;
      return res.status(safeStatus).json({
        success: false,
        code: error?.code || "KNOWLEDGE_STRUCTURING_FAILED",
        message: safeStatus >= 500 ? "Aether could not structure this source. Please try again." : error.message,
      });
    }
  });
  return router;
}
