// Search controller - LLM-assisted hierarchical retrieval (Algorithm 3):
// semantic cache -> intent analysis + query expansion -> internal vector
// retrieval (Qdrant / in-Mongo fallback) -> external web tier (Tavily +
// Gemini mapping) -> hybrid personalization. Degrades gracefully offline.
const crypto = require("crypto");
const env = require("../config/env");
const Opportunity = require("../models/Opportunity");
const Profile = require("../models/Profile");
const SearchCache = require("../models/searchCache.model");
const geminiService = require("../services/geminiService");
const tavilyService = require("../services/tavilyService");
const vectorService = require("../services/vectorService");
const { scoreOpportunity, cosineSimilarity } = require("../services/recommender");

const POOL_CAP = 40;
const RESULT_CAP = 24;
const CACHE_SIMILARITY_THRESHOLD = 0.93;
const EXTERNAL_MIN_RESULTS = 3;
const EXTERNAL_TOP_SCORE_FLOOR = 0.35;
const MAX_EXTERNAL_INSERTS = 6;

const normalizeKey = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const hashQuery = (q) => crypto.createHash("sha256").update(normalizeKey(q)).digest("hex");

async function findFreshCache(queryEmbedding) {
  const cutoff = new Date(Date.now() - env.searchCacheTtlDays * 86400000);
  const caches = await SearchCache.find({ createdAt: { $gte: cutoff } })
    .select("+embedding")
    .lean();
  let best = null;
  for (const cache of caches) {
    if (!Array.isArray(cache.embedding) || !cache.embedding.length) continue;
    const sim = cosineSimilarity(queryEmbedding, cache.embedding);
    if (sim >= CACHE_SIMILARITY_THRESHOLD && (!best || sim > best.sim)) {
      best = { cache, sim };
    }
  }
  return best;
}

function mergeIntoPool(pool, docs, scoreOf) {
  for (const doc of docs) {
    const key = String(doc._id);
    const score = scoreOf(doc);
    if (!pool.has(key) || score > pool.get(key).score) {
      pool.set(key, { doc, score });
    }
  }
}

// Internal retrieval across all variations; returns Map(id -> {doc, score})
async function retrieveInternal(variations, queryEmbedding) {
  const pool = new Map();
  let topScore = 0;

  if (queryEmbedding) {
    // Load candidates that carry cached embeddings (used by the local fallback)
    const embeddedDocs = await Opportunity.find({
      status: "active",
      embedding: { $exists: true, $ne: [] },
    })
      .select("+embedding")
      .lean();

    for (let i = 0; i < variations.length; i += 1) {
      const vector = i === 0 ? queryEmbedding : await geminiService.embedText(variations[i]);
      if (!vector) continue;
      let hits = await vectorService.search(vector, 20, { status: "active" });
      if (!hits.length) hits = vectorService.localSearch(vector, embeddedDocs, 20);
      const byId = new Map(embeddedDocs.map((d) => [String(d._id), d]));
      for (const hit of hits) {
        const mongoId = hit.payload?.mongoId;
        const doc = mongoId ? byId.get(String(mongoId)) : null;
        if (doc) {
          topScore = Math.max(topScore, hit.score);
          mergeIntoPool(pool, [doc], () => hit.score);
        }
      }
    }
  }

  // Offline / cold-store fallback: Mongo full-text search per variation
  if (!pool.size) {
    for (const variation of variations.slice(0, 3)) {
      const docs = await Opportunity.find({ status: "active", $text: { $search: variation } })
        .limit(15)
        .lean();
      mergeIntoPool(pool, docs, () => 0);
    }
  }

  // Keep the strongest ~POOL_CAP candidates before personalization
  const capped = new Map(
    [...pool.entries()].sort((a, b) => b[1].score - a[1].score).slice(0, POOL_CAP)
  );
  return { pool: capped, topScore };
}

// Discover fresh opportunities from the web and catalogue them
async function runExternalTier(variations, originalQuery, existingKeys) {
  const rawItems = await tavilyService.searchWeb(variations.slice(0, 3));
  if (!rawItems.length) return [];
  const mapped = await geminiService.mapExternalOpportunities(rawItems, originalQuery);

  const created = [];
  for (const item of mapped) {
    if (created.length >= MAX_EXTERNAL_INSERTS) break;
    const titleKey = normalizeKey(item.title);
    const urlKey = normalizeKey(item.url);
    if ((titleKey && existingKeys.titles.has(titleKey)) || (urlKey && existingKeys.urls.has(urlKey))) {
      continue;
    }
    try {
      const doc = await Opportunity.create({
        ...item,
        deadline: null,
        source: "web",
        status: "active",
      });
      existingKeys.titles.add(titleKey);
      if (urlKey) existingKeys.urls.add(urlKey);
      created.push(doc);
      // Fire-and-forget embedding so the new item is searchable next time
      vectorService.embedOpportunity(doc).catch(() => {});
    } catch {
      // Skip malformed items
    }
  }
  return created;
}

async function loadCatalogueKeys() {
  const docs = await Opportunity.find({}, { title: 1, url: 1 }).lean();
  const titles = new Set();
  const urls = new Set();
  for (const d of docs) {
    const t = normalizeKey(d.title);
    const u = normalizeKey(d.url);
    if (t) titles.add(t);
    if (u) urls.add(u);
  }
  return { titles, urls };
}

// Score every pooled result against the viewer's profile (if any)
function personalize(pool, profile) {
  const emptyProfile = { skills: [], interests: [], preferredTypes: [] };
  return [...pool.values()]
    .map(({ doc }) => {
      const semanticSim =
        profile?.embedding?.length && doc.embedding?.length
          ? cosineSimilarity(profile.embedding, doc.embedding)
          : null;
      const { score, reason } = scoreOpportunity(profile || emptyProfile, doc, semanticSim);
      const missingSkills = profile
        ? (doc.skills || []).filter(
            (s) => !profile.skills.some((p) => String(p).toLowerCase() === String(s).toLowerCase())
          )
        : [];
      return { doc, score, reason, missingSkills };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, RESULT_CAP);
}

function shapeResults(items) {
  return items.map(({ doc, score, reason, missingSkills }) => ({
    _id: doc._id,
    title: doc.title,
    description: doc.description,
    type: doc.type,
    organization: doc.organization,
    url: doc.url,
    skills: doc.skills,
    domain: doc.domain,
    location: doc.location,
    remote: doc.remote,
    deadline: doc.deadline,
    tags: doc.tags,
    source: doc.source,
    score,
    reason,
    matchPercent: Math.round(score * 100),
    missingSkills,
  }));
}

exports.search = async (req, res, next) => {
  try {
    const startedAt = Date.now();
    const query = req.body.query.trim();

    // 1) Embed the query (null offline -> semantic cache is bypassed)
    const queryEmbedding = await geminiService.embedText(query);

    // 2) Semantic cache lookup
    if (queryEmbedding) {
      const match = await findFreshCache(queryEmbedding);
      if (match) {
        await SearchCache.updateOne({ _id: match.cache._id }, { $inc: { hits: 1 } });
        const docs = await Opportunity.find({ _id: { $in: match.cache.opportunityIds } })
          .select("+embedding")
          .lean();
        const order = match.cache.opportunityIds.map(String);
        docs.sort((a, b) => order.indexOf(String(a._id)) - order.indexOf(String(b._id)));
        const profile = req.user
          ? await Profile.findOne({ user: req.user.id }).select("+embedding").lean()
          : null;
        const results = shapeResults(personalize(new Map(docs.map((d) => [String(d._id), { doc: d, score: 0 }])), profile));
        return res.json({
          success: true,
          data: {
            query,
            intent: null,
            variations: match.cache.variations.length ? match.cache.variations : [query],
            sources: { internal: results.length, external: 0 },
            usedExternal: false,
            cached: true,
            tookMs: Date.now() - startedAt,
            results,
          },
        });
      }
    }

    // 3) Intent analysis + query expansion (both fall back offline)
    const [intent, variations] = await Promise.all([
      geminiService.analyzeIntent(query),
      geminiService.expandQueries(query),
    ]);

    // 4) Internal retrieval
    const { pool, topScore } = await retrieveInternal(variations, queryEmbedding);
    const internalCount = pool.size;

    // 5) External tier - only when configured and internal coverage looks weak
    let externalCount = 0;
    if (env.geminiKey && env.tavilyKey && (internalCount < EXTERNAL_MIN_RESULTS || topScore < EXTERNAL_TOP_SCORE_FLOOR)) {
      const keys = await loadCatalogueKeys();
      for (const doc of pool.values()) {
        const t = normalizeKey(doc.doc.title);
        const u = normalizeKey(doc.doc.url);
        if (t) keys.titles.add(t);
        if (u) keys.urls.add(u);
      }
      const created = await runExternalTier(variations, query, keys);
      externalCount = created.length;
      mergeIntoPool(pool, created, () => 0.2);
    }

    // 6) Personalization
    const profile = req.user
      ? await Profile.findOne({ user: req.user.id }).select("+embedding").lean()
      : null;
    const items = personalize(pool, profile);

    // 7) Persist to the semantic cache when we have a query embedding
    if (queryEmbedding) {
      try {
        await SearchCache.updateOne(
          { queryHash: hashQuery(query) },
          {
            $set: {
              query,
              variations,
              embedding: queryEmbedding,
              opportunityIds: items.map((i) => i.doc._id),
            },
          },
          { upsert: true }
        );
      } catch {
        // Cache writes are best-effort
      }
    }

    res.json({
      success: true,
      data: {
        query,
        intent,
        variations,
        sources: { internal: internalCount, external: externalCount },
        usedExternal: externalCount > 0,
        cached: false,
        tookMs: Date.now() - startedAt,
        results: shapeResults(items),
      },
    });
  } catch (err) {
    next(err);
  }
};
