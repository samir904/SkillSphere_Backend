// Google Gemini REST client (no SDK). Powers intent analysis, query expansion,
// external-result mapping and text embeddings. Every helper degrades to
// null / [] when no key is configured or on any error - never throws.
const env = require("../config/env");

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const TIMEOUT_MS = 20000;

async function request(path, body) {
  if (!env.geminiKey) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE}/${path}?key=${encodeURIComponent(env.geminiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error(`Gemini ${path.split(":")[0]} failed: HTTP ${res.status}`);
      return null;
    }
    return await res.json();
  } catch (err) {
    console.error(`Gemini ${path.split(":")[0]} failed: ${err.message}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts.map((p) => p.text || "").join("");
}

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// Classify the query into {domain, skills[], level, type}
exports.analyzeIntent = async (query) => {
  const prompt =
    `Analyze this opportunity-search query and reply with ONLY a JSON object ` +
    `{"domain": string, "skills": string[], "level": "beginner"|"intermediate"|"advanced", ` +
    `"type": "internship"|"job"|"course"|"fellowship"|"scholarship"|"hackathon"|"research"|"volunteer"|""}. ` +
    `Query: "${query}"`;
  const data = await request(`${env.geminiModel}:generateContent`, {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
  });
  const intent = safeParse(extractText(data));
  if (!intent || typeof intent !== "object") return null;
  return {
    domain: typeof intent.domain === "string" ? intent.domain : "",
    skills: Array.isArray(intent.skills) ? intent.skills.filter((s) => typeof s === "string") : [],
    level: typeof intent.level === "string" ? intent.level : "",
    type: typeof intent.type === "string" ? intent.type : "",
  };
};

// Produce up to n semantically rephrased variations; original always first.
exports.expandQueries = async (query, n = 5) => {
  const prompt =
    `Rewrite this opportunity-search query in ${n} different ways keeping the same intent. ` +
    `Reply with ONLY a JSON array of strings. Query: "${query}"`;
  const data = await request(`${env.geminiModel}:generateContent`, {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.7, responseMimeType: "application/json" },
  });
  const parsed = safeParse(extractText(data));
  if (!Array.isArray(parsed)) return [query];
  const variations = parsed
    .filter((v) => typeof v === "string" && v.trim())
    .map((v) => v.trim())
    .filter((v) => v.toLowerCase() !== query.toLowerCase())
    .slice(0, Math.max(0, n - 1));
  return [query, ...variations];
};

// Map raw web search results onto Opportunity-schema-shaped objects.
const VALID_TYPES = [
  "internship",
  "job",
  "course",
  "fellowship",
  "scholarship",
  "hackathon",
  "research",
  "volunteer",
];

function coerceStringArray(value, max = 12) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((s) => typeof s === "string" && s.trim())
    .map((s) => s.trim().slice(0, 60))
    .slice(0, max);
}

exports.mapExternalOpportunities = async (rawItems, originalQuery) => {
  if (!Array.isArray(rawItems) || !rawItems.length) return [];
  const prompt =
    `The user is looking for: "${originalQuery}".\n` +
    `Below are raw web search results. Extract REAL opportunities (internships, jobs, courses,\n` +
    `fellowships, scholarships, hackathons, research programs, volunteering) relevant to the query.\n` +
    `Drop ads, listicles, dead links and junk. Reply with ONLY a JSON array where each item is:\n` +
    `{"title": string, "description": string, "type": one of ${JSON.stringify(VALID_TYPES)},\n` +
    `"organization": string, "url": string, "skills": string[], "domain": string,\n` +
    `"location": string, "remote": boolean, "tags": string[]}\n\n` +
    `Raw results:\n${JSON.stringify(rawItems).slice(0, 24000)}`;
  const data = await request(`${env.geminiModel}:generateContent`, {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
  });
  const mapped = safeParse(extractText(data));
  if (!Array.isArray(mapped)) return [];

  return mapped
    .filter(
      (item) =>
        item &&
        typeof item.title === "string" &&
        item.title.trim() &&
        typeof item.description === "string" &&
        item.description.trim()
    )
    .map((item) => ({
      title: item.title.trim().slice(0, 200),
      description: item.description.trim().slice(0, 5000),
      type: VALID_TYPES.includes(item.type) ? item.type : null,
      organization: typeof item.organization === "string" ? item.organization.trim().slice(0, 160) : "",
      url: typeof item.url === "string" ? item.url.trim() : "",
      skills: coerceStringArray(item.skills),
      domain: typeof item.domain === "string" ? item.domain.trim().slice(0, 80) : "",
      location: typeof item.location === "string" ? item.location.trim().slice(0, 120) : "",
      remote: item.remote === true,
      tags: coerceStringArray(item.tags),
    }))
    .filter((item) => item.type);
};

// Embed text with the configured embedding model -> number[] | null
exports.embedText = async (text) => {
  if (!env.geminiKey || !text) return null;
  const data = await request(`${env.embeddingModel}:embedContent`, {
    content: { parts: [{ text: String(text).slice(0, 8000) }] },
  });
  const values = data?.embedding?.values;
  return Array.isArray(values) && values.length ? values : null;
};
