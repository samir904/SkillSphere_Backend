// Qdrant vector-store REST client with a brute-force in-Mongo fallback.
// Vector operations must never break the request flow: everything is wrapped
// in try/catch and Qdrant outages are logged once then bypassed.
const crypto = require("crypto");
const env = require("../config/env");
const geminiService = require("./geminiService");
const { cosineSimilarity } = require("./recommender");
const OpportunityModel = require("../models/Opportunity");
const ProfileModel = require("../models/Profile");

const TIMEOUT_MS = 10000;
let qdrantUp = null; // null = unknown, true/false = last known state
let collectionEnsured = false;

function markDown() {
  if (qdrantUp !== false) {
    console.error("⚠️  Qdrant unavailable - using in-Mongo brute-force vector search");
  }
  qdrantUp = false;
}

function isReachable() {
  return qdrantUp !== false && !!env.qdrantURI;
}

async function qdrant(method, path, body) {
  if (!isReachable()) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${env.qdrantURI.replace(/\/$/, "")}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(env.qdrantApiKey ? { "api-key": env.qdrantApiKey } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
    qdrantUp = true;
    return { ok: res.ok, status: res.status, json: await res.json().catch(() => null) };
  } catch {
    markDown();
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Create the collection when missing; safe to call repeatedly
exports.ensureCollection = async () => {
  if (collectionEnsured) return true;
  const name = env.qdrantCollection;
  const existing = await qdrant("GET", `/collections/${name}`);
  if (!existing) return false;
  if (existing.ok) {
    collectionEnsured = true;
    return true;
  }
  const created = await qdrant("PUT", `/collections/${name}`, {
    vectors: { size: env.embeddingDim, distance: "Cosine" },
  });
  if (created && created.ok) {
    collectionEnsured = true;
    console.log(`✅ Created Qdrant collection "${name}"`);
    return true;
  }
  return false;
};

// Mongo ObjectIds are not valid Qdrant point ids -> derive a stable UUID
function toPointId(mongoId) {
  const h = crypto.createHash("md5").update(String(mongoId)).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

exports.upsertPoint = async (id, vector, payload) => {
  try {
    if (!(await exports.ensureCollection())) return false;
    const res = await qdrant("PUT", `/collections/${env.qdrantCollection}/points?wait=true`, {
      points: [{ id: toPointId(id), vector, payload }],
    });
    return !!(res && res.ok);
  } catch {
    return false;
  }
};

// KNN search -> [{id, score, payload}] ([] on any failure)
exports.search = async (queryVector, limit = 10, filterObj = {}) => {
  try {
    if (!(await exports.ensureCollection())) return [];
    const must = Object.entries(filterObj).map(([key, value]) => ({
      key,
      match: { value },
    }));
    const res = await qdrant(
      "POST",
      `/collections/${env.qdrantCollection}/points/search`,
      {
        vector: queryVector,
        limit,
        with_payload: true,
        ...(must.length ? { filter: { must } } : {}),
      }
    );
    if (!res || !res.ok || !Array.isArray(res.json?.result)) return [];
    return res.json.result.map((hit) => ({
      id: hit.id,
      score: hit.score || 0,
      payload: hit.payload || {},
    }));
  } catch {
    return [];
  }
};

// Fallback: brute-force cosine over docs that carry an `embedding` array.
// Returns the same shape as search() so callers can treat them identically.
exports.localSearch = (queryVector, candidateDocs, limit = 10) => {
  if (!Array.isArray(queryVector) || !queryVector.length) return [];
  return (candidateDocs || [])
    .filter((doc) => Array.isArray(doc.embedding) && doc.embedding.length)
    .map((doc) => ({
      id: toPointId(doc._id),
      score: cosineSimilarity(queryVector, doc.embedding),
      payload: { mongoId: String(doc._id), title: doc.title },
    }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
};

// Embed + cache on the document + upsert into Qdrant. Non-fatal by design.
exports.embedOpportunity = async (opportunity, { force = false } = {}) => {
  try {
    if (!force && Array.isArray(opportunity.embedding) && opportunity.embedding.length) {
      return opportunity.embedding;
    }
    const vector = await geminiService.embedText(opportunity.embeddingText());
    if (!vector) return null;
    opportunity.set("embedding", vector);
    await OpportunityModel.updateOne({ _id: opportunity._id }, { $set: { embedding: vector } });
    await exports.upsertPoint(opportunity._id.toString(), vector, {
      mongoId: opportunity._id.toString(),
      title: opportunity.title,
      type: opportunity.type,
    });
    return vector;
  } catch (err) {
    console.error(`Embedding failed for opportunity ${opportunity._id}: ${err.message}`);
    return null;
  }
};

// Refresh the cached profile embedding (Mongo only - profiles stay out of Qdrant)
exports.embedProfile = async (profile) => {
  try {
    const vector = await geminiService.embedText(profile.embeddingText());
    if (!vector) return null;
    profile.set("embedding", vector);
    await ProfileModel.updateOne({ _id: profile._id }, { $set: { embedding: vector } });
    return vector;
  } catch (err) {
    console.error(`Embedding failed for profile ${profile._id}: ${err.message}`);
    return null;
  }
};
