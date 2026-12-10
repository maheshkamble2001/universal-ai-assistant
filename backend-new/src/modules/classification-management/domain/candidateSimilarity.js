const CONCEPT_GROUPS = [
  ["profession", "occupation", "vocation", "career"],
  ["role", "position", "job_title", "designation"],
  ["skill", "ability", "capability"],
  ["knowledge", "knowledge_domain", "subject_area"],
  ["competency", "competence"],
  ["task", "activity", "work_item"],
  ["industry", "sector"],
  ["goal", "objective", "target"],
  ["outcome", "result"],
  ["client", "customer"],
  ["team", "group", "department"],
  ["tool", "software", "platform", "application"],
  ["duration", "time_taken", "time_period"],
  ["recurrence", "frequency", "repeat_pattern", "schedule_pattern"],
];

const STOP_WORDS = new Set(["a", "an", "the", "of", "for", "and", "to", "type", "kind", "level"]);

function normalize(value = "") {
  return String(value).toLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

function tokens(value) {
  return normalize(value).split(/\s+/).filter((token) => token && !STOP_WORDS.has(token));
}

function expandConcepts(values) {
  const expanded = new Set(values);
  for (const group of CONCEPT_GROUPS) {
    if (group.some((term) => expanded.has(term))) {
      for (const term of group) expanded.add(term);
    }
  }
  return expanded;
}

function jaccard(left, right) {
  if (!left.size || !right.size) return 0;
  let intersection = 0;
  for (const item of left) if (right.has(item)) intersection += 1;
  return intersection / (left.size + right.size - intersection);
}

function levenshteinSimilarity(left, right) {
  if (!left || !right) return 0;
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let diagonal = previous[0];
    previous[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const above = previous[j];
      previous[j] = Math.min(previous[j] + 1, previous[j - 1] + 1, diagonal + (left[i - 1] === right[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return 1 - previous[right.length] / Math.max(left.length, right.length);
}

export function compareClassificationCandidates(candidate, other) {
  const leftName = normalize(candidate.candidate_name);
  const rightName = normalize(other.candidate_name);
  const leftKey = normalize(candidate.candidate_key);
  const rightKey = normalize(other.candidate_key);
  const leftTerms = expandConcepts([...tokens(candidate.candidate_name), ...tokens(candidate.description)]);
  const rightTerms = expandConcepts([...tokens(other.candidate_name), ...tokens(other.description)]);
  const nameSimilarity = Math.max(
    jaccard(new Set(tokens(leftName)), new Set(tokens(rightName))),
    levenshteinSimilarity(leftName, rightName),
    levenshteinSimilarity(leftKey, rightKey),
  );
  const conceptSimilarity = jaccard(leftTerms, rightTerms);
  const sameKind = candidate.candidate_kind === other.candidate_kind;
  const sameDimension = Boolean(candidate.proposed_dimension_key && candidate.proposed_dimension_key === other.proposed_dimension_key);
  const score = Math.round(Math.min(1, Math.max(nameSimilarity, conceptSimilarity * 0.85) + (sameKind ? 0.08 : 0) + (sameDimension ? 0.05 : 0)) * 100);
  if (score < 25) return null;
  const relation = score >= 85 ? "POSSIBLE_DUPLICATE" : score >= 55 ? "POSSIBLE_OVERLAP" : "RELATED";
  const reasons = [];
  if (leftName === rightName || leftKey === rightKey) reasons.push("Normalized names or keys match.");
  else if (nameSimilarity >= 0.7) reasons.push("Names or keys are textually similar.");
  if (conceptSimilarity >= 0.25) reasons.push("Names/descriptions share related concepts.");
  if (sameKind) reasons.push("Both candidates have the same classification kind.");
  if (sameDimension) reasons.push("Both candidates belong to the same proposed dimension.");
  return { candidate_id: other.id, candidate_name: other.candidate_name, candidate_key: other.candidate_key, candidate_kind: other.candidate_kind, proposed_dimension_key: other.proposed_dimension_key, score, relation, reasons };
}

export function findClassificationCandidateOverlaps(candidate, candidates, { limit = 20 } = {}) {
  return candidates
    .filter((item) => String(item.id) !== String(candidate.id))
    .map((item) => compareClassificationCandidates(candidate, item))
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || String(a.candidate_name).localeCompare(String(b.candidate_name)))
    .slice(0, Math.max(1, Math.min(50, Number(limit) || 20)));
}
