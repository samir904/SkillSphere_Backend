// Content-based recommender (no external ML service required).
// Scores an opportunity against a user profile by overlap of skills, interests,
// domain, preferred types, and text similarity on the goals/headline.

function tokenize(text) {
  if (!text) return [];
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9+\s#]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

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

// Returns a score in 0..1 and a short human reason
exports.scoreOpportunity = function scoreOpportunity(profile, opportunity) {
  const weights = {
    skills: 0.4,
    interests: 0.2,
    type: 0.15,
    domain: 0.15,
    text: 0.1,
  };

  const profileSkills = (profile.skills || []).map((s) => String(s).toLowerCase());
  const oppSkills = (opportunity.skills || []).map((s) => String(s).toLowerCase());
  const skillsScore = jaccard(profileSkills, oppSkills);

  const profileInterests = (profile.interests || []).map((s) => String(s).toLowerCase());
  const oppTags = (opportunity.tags || []).map((s) => String(s).toLowerCase());
  const interestsScore = jaccard(profileInterests, oppTags);

  const typeScore =
    (profile.preferredTypes || []).includes(opportunity.type) ||
    !(profile.preferredTypes || []).length
      ? 1
      : 0;

  const domainScore =
    profile.location && opportunity.location
      ? profile.location.toLowerCase() === opportunity.location.toLowerCase()
        ? 0.5
        : 0
      : 0;

  const profileText = tokenize([profile.goals, profile.headline, profile.bio].join(" "));
  const oppText = tokenize(
    [opportunity.title, opportunity.description, opportunity.organization].join(" ")
  );
  const textScore = jaccard(profileText, oppText);

  const score =
    skillsScore * weights.skills +
    interestsScore * weights.interests +
    typeScore * weights.type +
    domainScore * weights.domain +
    textScore * weights.text;

  const reasons = [];
  if (skillsScore > 0) reasons.push(`matches your skills (${Math.round(skillsScore * 100)}%)`);
  if (interestsScore > 0) reasons.push(`aligns with your interests`);
  if (typeScore && (profile.preferredTypes || []).length)
    reasons.push(`is a ${opportunity.type} you prefer`);
  if (domainScore) reasons.push(`is in ${opportunity.location}`);

  return {
    score: Math.round(score * 100) / 100,
    reason: reasons.length ? reasons.join(", ") : "popular opportunity you might like",
  };
};
