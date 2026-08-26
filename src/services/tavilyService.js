// Tavily web-search REST client used by the external discovery tier.
// Returns [] when no key is configured or on any failure - never throws.
const env = require("../config/env");

const SEARCH_URL = "https://api.tavily.com/search";
const TIMEOUT_MS = 20000;

async function searchOne(query, maxResults) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(SEARCH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: env.tavilyKey,
        query,
        max_results: maxResults,
        search_depth: "advanced",
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error(`Tavily search failed: HTTP ${res.status}`);
      return [];
    }
    const json = await res.json();
    return Array.isArray(json.results) ? json.results : [];
  } catch (err) {
    console.error(`Tavily search failed: ${err.message}`);
    return [];
  } finally {
    clearTimeout(timer);
  }
}

// Run several queries and merge into a deduped [{title,url,content,score}] list
exports.searchWeb = async (queries, maxPerQuery = 6) => {
  if (!env.tavilyKey || !Array.isArray(queries) || !queries.length) return [];

  const merged = [];
  const seen = new Set();
  for (const query of queries.slice(0, 3)) {
    if (!query) continue;
    const results = await searchOne(query, maxPerQuery);
    for (const r of results) {
      if (!r || !r.url || seen.has(r.url)) continue;
      seen.add(r.url);
      merged.push({
        title: r.title || "",
        url: r.url,
        content: r.content || "",
        score: typeof r.score === "number" ? r.score : 0,
      });
    }
  }
  return merged;
};
