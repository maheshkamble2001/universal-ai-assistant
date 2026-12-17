const MIN_TERMINAL_SAMPLES = 5;
const MAX_RECOMMENDATIONS = 30;

function pct(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 10000) / 100 : null;
}
function recommendation({ id, ability, priority, issue, evidence, proposedChange, validationPlan, risk = "LOW", confidence = "MEDIUM" }) {
  return Object.freeze({
    id,
    abilityId: ability.abilityId,
    abilityName: ability.abilityName,
    priority,
    issue,
    evidence: Object.freeze(evidence),
    proposedChange,
    validationPlan: Object.freeze(validationPlan),
    risk,
    confidence,
    requiresHumanApproval: true,
    automaticChangeAllowed: false,
  });
}

export function createAetherAbilityImprovementRecommendationService({ performanceEvaluationService } = {}) {
  if (!performanceEvaluationService || typeof performanceEvaluationService.evaluate !== "function") {
    throw new TypeError("Aether improvement recommendations require the performance evaluation service.");
  }
  return Object.freeze({
    async generate({ days = 30 } = {}) {
      const performance = await performanceEvaluationService.evaluate({ days });
      const recommendations = [];
      for (const ability of performance.abilities || []) {
        const terminal = Number(ability.completed || 0) + Number(ability.failed || 0);
        const failureRate = pct(Number(ability.failed || 0), terminal);
        const retryRate = pct(Number(ability.retries || 0), Number(ability.started || 0));
        const qualityRate = pct(Number(ability.qualityRejected || 0), terminal);

        if (terminal >= MIN_TERMINAL_SAMPLES && failureRate >= 20) {
          recommendations.push(recommendation({
            id: `ability-${ability.abilityId}-failure-rate`,
            ability,
            priority: failureRate >= 40 ? "HIGH" : "MEDIUM",
            issue: "Ability failure rate is elevated.",
            evidence: [
              { metric: "terminalExecutions", value: terminal },
              { metric: "failedExecutions", value: ability.failed },
              { metric: "failureRatePercent", value: failureRate },
              { metric: "windowDays", value: performance.windowDays },
            ],
            proposedChange: "Review the most frequent error codes and the affected provider, input contract, and dependency path. Make one narrowly scoped correction after confirming the failure cause.",
            validationPlan: [
              "Reproduce the dominant failure with a sanitized test fixture.",
              "Add a regression test for the confirmed cause.",
              "Run the affected ability and Aether integration suites.",
              "Compare failure rate over an equivalent observation window after manual release.",
            ],
            risk: "MEDIUM",
            confidence: terminal >= 15 ? "HIGH" : "MEDIUM",
          }));
        }

        if (terminal >= MIN_TERMINAL_SAMPLES && Number(ability.qualityRejected || 0) >= 2 && qualityRate >= 10) {
          recommendations.push(recommendation({
            id: `ability-${ability.abilityId}-quality-rejections`,
            ability,
            priority: qualityRate >= 30 ? "HIGH" : "MEDIUM",
            issue: "Structured output quality checks are rejecting a notable share of results.",
            evidence: [
              { metric: "terminalExecutions", value: terminal },
              { metric: "qualityRejected", value: ability.qualityRejected },
              { metric: "qualityRejectionRatePercent", value: qualityRate },
              { metric: "topErrors", value: ability.topErrors || [] },
            ],
            proposedChange: "Inspect rejected output shapes and align the ability prompt/schema contract or validation rules only where test evidence shows a genuine mismatch. Do not weaken required safety or citation checks to improve this metric.",
            validationPlan: [
              "Collect representative sanitized rejected and accepted fixtures.",
              "Add positive and negative contract tests.",
              "Verify invalid outputs remain blocked from chaining.",
              "Run the ability-specific and quality-gate test suites.",
            ],
            risk: "HIGH",
            confidence: terminal >= 15 ? "HIGH" : "MEDIUM",
          }));
        }

        if (Number(ability.started || 0) >= MIN_TERMINAL_SAMPLES && Number(ability.retries || 0) >= 3 && retryRate >= 15) {
          recommendations.push(recommendation({
            id: `ability-${ability.abilityId}-retry-rate`,
            ability,
            priority: retryRate >= 35 ? "HIGH" : "MEDIUM",
            issue: "Transient retry frequency is elevated.",
            evidence: [
              { metric: "startedExecutions", value: ability.started },
              { metric: "retryEvents", value: ability.retries },
              { metric: "retryEventsPerStartPercent", value: retryRate },
              { metric: "topErrors", value: ability.topErrors || [] },
            ],
            proposedChange: "Investigate provider/network reliability and timeout configuration before changing retry policy. Keep the existing bounded attempts and side-effect guard; do not broaden retryable error classes without idempotency evidence.",
            validationPlan: [
              "Group retry events by error code and provider context where available.",
              "Add deterministic tests for the identified transient failure.",
              "Confirm non-retryable and side-effecting errors still never retry.",
              "Compare retry rate and terminal success rate after a manually approved change.",
            ],
            risk: "MEDIUM",
            confidence: ability.started >= 15 ? "HIGH" : "MEDIUM",
          }));
        }

        if (Number(ability.blocked || 0) >= 3) {
          recommendations.push(recommendation({
            id: `ability-${ability.abilityId}-dependency-blocks`,
            ability,
            priority: "MEDIUM",
            issue: "Ability execution is frequently blocked by dependencies.",
            evidence: [
              { metric: "dependencyBlocks", value: ability.blocked },
              { metric: "windowDays", value: performance.windowDays },
            ],
            proposedChange: "Review whether the dependency is truly required or should remain optional, and ensure upstream ability availability and input requirements are clear. Do not weaken a required dependency without an explicit product decision.",
            validationPlan: [
              "Review dependency graph and blockedBy identifiers.",
              "Add tests for upstream success, failure, and missing-service cases.",
              "Verify required dependencies still block safely.",
              "Verify optional dependencies can continue without failed output chaining.",
            ],
            risk: "MEDIUM",
            confidence: "MEDIUM",
          }));
        }

        if (Number(ability.needsInput || 0) >= 3) {
          recommendations.push(recommendation({
            id: `ability-${ability.abilityId}-input-clarity`,
            ability,
            priority: "LOW",
            issue: "The ability often cannot proceed because required input is missing.",
            evidence: [
              { metric: "needsInputEvents", value: ability.needsInput },
              { metric: "windowDays", value: performance.windowDays },
            ],
            proposedChange: "Improve the input resolver's single consolidated clarification prompt and the UI labels for the required fields. Do not infer or fabricate missing user inputs.",
            validationPlan: [
              "Test the clarification prompt with missing and partially supplied inputs.",
              "Verify prior ability context cannot replace required explicit inputs.",
              "Confirm no fabricated sources, options, progress updates, or tool assignments are accepted.",
            ],
            risk: "LOW",
            confidence: "MEDIUM",
          }));
        }
      }

      const ordered = recommendations.sort((a, b) => {
        const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
        return rank[a.priority] - rank[b.priority] || a.abilityId - b.abilityId || a.id.localeCompare(b.id);
      }).slice(0, MAX_RECOMMENDATIONS);

      return Object.freeze({
        windowDays: performance.windowDays,
        from: performance.from,
        to: performance.to,
        source: performance.source,
        sourceRecordsRead: performance.sourceRecordsRead,
        sourceMayBeTruncated: performance.sourceMayBeTruncated,
        generatedAt: new Date().toISOString(),
        method: "DETERMINISTIC_METRIC_RULES",
        recommendations: Object.freeze(ordered),
        summary: Object.freeze({
          total: ordered.length,
          high: ordered.filter(item => item.priority === "HIGH").length,
          medium: ordered.filter(item => item.priority === "MEDIUM").length,
          low: ordered.filter(item => item.priority === "LOW").length,
          humanApprovalRequired: ordered.length,
        }),
        notes: Object.freeze([
          "Recommendations are generated only from retained execution metrics and explicit thresholds.",
          "No recommendation is proof of root cause; evidence must be reviewed before implementation.",
          "Small sample sizes are not used for failure-rate or quality-rate recommendations.",
          "No prompt, code, configuration, resource assignment, permission, or production change is made.",
          "Every proposed change requires explicit human approval and a separate implementation workflow.",
        ]),
      });
    },
  });
}
