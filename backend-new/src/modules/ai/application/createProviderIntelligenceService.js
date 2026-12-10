const REQUIRED_FIELDS = ["providerId", "key", "value", "sourceUrl"];
const ALLOWED_SCHEMES = new Set(["https:"]);

function safeDate(value) {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function normalizeRecord(record, sourceId) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    return { valid: false, errors: ["Record must be an object."] };
  }

  const normalized = {
    providerId: String(record.providerId ?? "").trim().toLowerCase(),
    key: String(record.key ?? "").trim(),
    value: record.value ?? null,
    sourceId,
    sourceUrl: String(record.sourceUrl ?? "").trim(),
    collectedAt: safeDate(record.collectedAt),
    contentHash: record.contentHash ? String(record.contentHash) : null,
  };
  const errors = [];

  for (const field of REQUIRED_FIELDS) {
    if (normalized[field] === "" || normalized[field] === null) errors.push(`Missing required field: ${field}.`);
  }

  try {
    const url = new URL(normalized.sourceUrl);
    if (!ALLOWED_SCHEMES.has(url.protocol)) errors.push("Source URL must use HTTPS.");
  } catch {
    errors.push("Source URL must be a valid absolute URL.");
  }

  if (!normalized.providerId || !/^[a-z0-9][a-z0-9-]*$/.test(normalized.providerId)) {
    errors.push("Provider ID must use lowercase letters, numbers, and hyphens.");
  }
  if (!normalized.key || normalized.key.length > 160) errors.push("Record key must contain 1 to 160 characters.");
  if (!normalized.collectedAt) errors.push("Collection timestamp is invalid.");

  return { valid: errors.length === 0, errors, record: Object.freeze(normalized) };
}

function makeRecordId(record) {
  return `${record.providerId}:${record.key}`;
}

/**
 * Collects provider metadata from registered source adapters and prepares
 * verified, validated change proposals. It deliberately does not persist data.
 * Persistence and privileged configuration changes belong to separate services.
 */
export function createProviderIntelligenceService({
  sources = [],
  verifier = async () => ({ verified: false, reason: "No independent verifier configured." }),
  currentRecords = async () => [],
  clock = () => new Date(),
} = {}) {
  if (!Array.isArray(sources)) throw new TypeError("Provider intelligence sources must be an array.");
  if (typeof verifier !== "function") throw new TypeError("A verification function is required.");
  if (typeof currentRecords !== "function") throw new TypeError("currentRecords must be a function.");
  if (typeof clock !== "function") throw new TypeError("clock must be a function.");

  const ids = new Set();
  const normalizedSources = sources.map((source) => {
    const id = String(source?.id ?? "").trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id) || typeof source.collect !== "function") {
      throw new TypeError("Each source requires a valid id and collect() function.");
    }
    if (ids.has(id)) throw new TypeError(`Duplicate provider intelligence source: ${id}.`);
    ids.add(id);
    return Object.freeze({ id, collect: source.collect });
  });

  return Object.freeze({
    listSources() { return normalizedSources.map((source) => ({ id: source.id, configured: true })); },

    async collectAndVerify({ providerId = null } = {}) {
      const startedAt = clock().toISOString();
      const sourceResults = await Promise.all(normalizedSources.map(async (source) => {
        try {
          const records = await source.collect({ providerId });
          if (!Array.isArray(records)) throw new TypeError("Source collect() must return an array.");
          return { sourceId: source.id, records, error: null };
        } catch (error) {
          return { sourceId: source.id, records: [], error: { code: error?.code ?? "SOURCE_COLLECTION_FAILED", message: error?.message ?? "Source collection failed." } };
        }
      }));

      const existing = await currentRecords({ providerId });
      const existingMap = new Map((Array.isArray(existing) ? existing : []).map((record) => [makeRecordId(record), record]));
      const seen = new Set();
      const findings = [];

      for (const result of sourceResults) {
        for (const rawRecord of result.records) {
          const normalized = normalizeRecord(rawRecord, result.sourceId);
          if (!normalized.valid) {
            findings.push({ status: "REJECTED", errors: normalized.errors, sourceId: result.sourceId });
            continue;
          }

          const record = normalized.record;
          const id = makeRecordId(record);
          if (seen.has(id)) {
            findings.push({ status: "NEEDS_REVIEW", record, errors: ["Duplicate record was collected from multiple sources."] });
            continue;
          }
          seen.add(id);

          let verification;
          try {
            verification = await verifier(record, { sourceId: result.sourceId });
          } catch (error) {
            verification = { verified: false, reason: error?.message ?? "Verification failed." };
          }

          const current = existingMap.get(id) ?? null;
          const changed = !current || JSON.stringify(current.value) !== JSON.stringify(record.value);
          const verified = verification?.verified === true;
          findings.push({
            status: !verified ? "NEEDS_REVIEW" : changed ? "VERIFIED_CHANGE" : "VERIFIED_UNCHANGED",
            record,
            verification: {
              verified,
              verifierId: verification?.verifierId ?? null,
              checkedAt: clock().toISOString(),
              reason: verification?.reason ?? null,
              evidenceUrl: verification?.evidenceUrl ?? null,
            },
            currentValue: current?.value ?? null,
            proposedValue: changed ? record.value : null,
          });
        }
      }

      const counts = findings.reduce((acc, finding) => {
        acc[finding.status] = (acc[finding.status] ?? 0) + 1;
        return acc;
      }, {});
      return Object.freeze({
        startedAt,
        completedAt: clock().toISOString(),
        providerId,
        sources: sourceResults.map(({ sourceId, records, error }) => ({
          sourceId,
          collectedCount: records.length,
          error,
        })),
        counts,
        findings,
        persistence: "NOT_PERFORMED",
      });
    },
  });
}
