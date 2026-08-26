// Hybrid recommender (Eq. 6 of the synopsis): blends semantic cosine with
// skills Jaccard, interest/tag overlap, type preference and deadline recency.
// Works fully offline - when a component is unavailable its weight is dropped
// and the remaining weights renormalized (cold-start by design).

const WEIGHTS = { semantic: 0.45, skills: 0.25, interests: 0.15, type: 0.05, recency: 0.1 };
const RECENCY_GRACE_DAYS = 7;
const RECENCY_LAMBDA = 1 / 30;

function jaccard(a, b) {
  if (!a.length && !b.length) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let inter = 0;
  setB.forEach((x) => {
    if (setA.has(x)) inter += 1;
  });
  const union = new Set([...a, ...b]).size;
  return union ? inter / union : 0;
}

// Cosine similarity between two equal-dimension vectors (0 for degenerate input)
function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || !a.length || a.length !== b.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  if (!magA || !magB) return 0;
  return Math.max(-1, Math.min(1, dot / (Math.sqrt(magA) * Math.sqrt(magB))));
}

// Recency component: exp(-lambda * max(0, daysToDeadline - grace)), 0 when expired,
// undefined when no deadline is known (component treated as unavailable).
function recencyScore(opportunity) {
  if (!opportunity.deadline) return undefined;
  const daysToDeadline = (new Date(opportunity.deadline).getTime() - Date.now()) / 86400000;
  if (daysToDeadline < 0) return 0;
  const lateDays = Math.max(0, daysToDeadline - RECENCY_GRACE_DAYS);
  return Math.exp(-lateDays * RECENCY_LAMBDA);
}

// Returns a score in 0..1 and a short human reason.
// semanticSim: precomputed cosine between profile & opportunity embeddings
// (pass null/undefined when either embedding is missing).
exports.scoreOpportunity = function scoreOpportunity(profile, opportunity, semanticSim = null) {
  const profileSkills = (profile.skills || []).map((s) => String(s).toLowerCase());
  const oppSkills = (opportunity.skills || []).map((s) => String(s).toLowerCase());
  const skillsScore = jaccard(profileSkills, oppSkills);

  const profileInterests = (profile.interests || []).map((s) => String(s).toLowerCase());
  const oppTags = (opportunity.tags || []).map((s) => String(s).toLowerCase());
  const interestsScore = jaccard(profileInterests, oppTags);

  const preferredTypes = profile.preferredTypes || [];
  const typeScore = preferredTypes.includes(opportunity.type) || !preferredTypes.length ? 1 : 0;

  const recency = recencyScore(opportunity);

  // Gather only the components we can actually compute
  const parts = [{ key: "skills", weight: WEIGHTS.skills, value: skillsScore }];
  parts.push({ key: "interests", weight: WEIGHTS.interests, value: interestsScore });
  parts.push({ key: "type", weight: WEIGHTS.type, value: typeScore });
  if (typeof semanticSim === "number" && Number.isFinite(semanticSim)) {
    parts.unshift({ key: "semantic", weight: WEIGHTS.semantic, value: Math.max(0, semanticSim) });
  }
  if (recency !== undefined) {
    parts.push({ key: "recency", weight: WEIGHTS.recency, value: Math.max(0, recency) });
  }

  const totalWeight = parts.reduce((sum, p) => sum + p.weight, 0);
  const rawScore = parts.reduce((sum, p) => sum + p.weight * p.value, 0);
  const score = totalWeight ? rawScore / totalWeight : 0;

  const reasons = [];
  if (typeof semanticSim === "number" && semanticSim > 0.5)
    reasons.push("semantically similar to your goals");
  if (skillsScore > 0) reasons.push(`matches your skills (${Math.round(skillsScore * 100)}%)`);
  if (interestsScore > 0) reasons.push(`aligns with your interests`);
  if (typeScore && preferredTypes.length) reasons.push(`is a ${opportunity.type} you prefer`);
  if (recency !== undefined && recency > 0.7)
    reasons.push(
      opportunity.deadline &&
        new Date(opportunity.deadline).getTime() - Date.now() <
          (RECENCY_GRACE_DAYS + 21) * 86400000
        ? "closing soon"
        : "still accepting applications"
    );

  return {
    score: Math.round(score * 100) / 100,
    reason: reasons.length ? reasons.join(", ") : "popular opportunity you might like",
  };
};

exports.cosineSimilarity = cosineSimilarity;
