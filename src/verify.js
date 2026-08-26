// Self-contained end-to-end verification: boots the app, seeds into the SAME
// in-memory DB, then hits every endpoint over HTTP. Run: node src/verify.js
require("dotenv").config();
const http = require("http");
const connectDB = require("./config/db");
const Opportunity = require("./models/Opportunity");
const Profile = require("./models/Profile");
const ensureAdmin = require("./utils/ensureAdmin");
const app = require("./app");

const PORT = 5099;
const SEED = require("./seedData");

function req(method, path, { token, body } = {}) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const r = http.request(
      { host: "localhost", port: PORT, path, method, headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      } },
      (res) => {
        let raw = "";
        res.on("data", (c) => (raw += c));
        res.on("end", () => {
          let json;
          try { json = JSON.parse(raw); } catch { json = raw; }
          resolve({ status: res.statusCode, body: json });
        });
      }
    );
    r.on("error", reject);
    if (data) r.write(data);
    r.end();
  });
}

async function main() {
  await connectDB();
  await ensureAdmin();
  if ((await Opportunity.estimatedDocumentCount()) === 0) {
    await Opportunity.insertMany(SEED.opportunities);
  }
  const server = http.createServer(app);
  await new Promise((r) => server.listen(PORT, r));

  const out = {};
  out.health = await req("GET", "/api/health");

  const reg = await req("POST", "/api/auth/register", {
    body: { name: "Test User", email: "test@example.com", password: "password123" },
  });
  out.register = { status: reg.status, hasToken: !!reg.body.token };
  const token = reg.body.token;

  out.me = (await req("GET", "/api/auth/me", { token })).status;

  out.opps = await req("GET", "/api/opportunities?limit=3");
  out.oppsCount = out.opps.body.count;

  // upsert profile
  out.profile = (await req("PUT", "/api/profile", {
    token,
    body: {
      headline: "Aspiring ML engineer",
      skills: ["Python", "Machine Learning", "PyTorch"],
      interests: ["research", "llm"],
      goals: "Work on large language models and NLP",
      preferredTypes: ["fellowship", "internship"],
    },
  })).status;

  out.recs = await req("GET", "/api/recommendations?limit=3", { token });
  out.recsCount = out.recs.body.count;
  const firstId = out.recs.body.recommendations?.[0]?._id;

  out.save = firstId ? (await req("POST", `/api/saved/${firstId}`, { token })).status : "no-id";
  out.listSaved = (await req("GET", "/api/saved", { token })).body.saved?.length;

  // Hierarchical retrieval search (works with zero API keys via fallbacks)
  const SEARCH_QUERY = "beginner friendly react hackathon";
  const search1 = await req("POST", "/api/search", { token, body: { query: SEARCH_QUERY } });
  out.search = {
    status: search1.status,
    success: search1.body?.success === true,
    resultCount: Array.isArray(search1.body?.data?.results) ? search1.body.data.results.length : 0,
    internal: search1.body?.data?.sources?.internal,
  };
  out.searchOk =
    search1.status === 200 &&
    search1.body.success === true &&
    Array.isArray(search1.body.data.results) &&
    search1.body.data.results.length > 0;

  // Repeat query -> served from the semantic cache (only possible when the
  // Gemini embedding key is configured; offline this check is skipped)
  const search2 = await req("POST", "/api/search", { token, body: { query: SEARCH_QUERY } });
  if (process.env.GEMINI_API_KEY) {
    out.searchCached = search2.body?.data?.cached === true;
  } else {
    out.searchCached = "skipped (no GEMINI_API_KEY - cache needs embeddings)";
  }

  // Admin endpoints: regular user is rejected, bootstrap admin manages roles
  const smokeUserId = reg.body.user?.id;
  out.adminForbidden = (await req("GET", "/api/admin/users", { token })).status;

  const adminLogin = await req("POST", "/api/auth/login", {
    body: { email: "dev@admin.com", password: "Admin@1234" },
  });
  out.adminLogin = {
    status: adminLogin.status,
    role: adminLogin.body?.user?.role,
  };
  const adminToken = adminLogin.body?.token;
  const adminId = adminLogin.body?.user?.id;

  const usersList = await req("GET", "/api/admin/users", { token: adminToken });
  out.adminUsers = {
    status: usersList.status,
    hasDevAdmin: Array.isArray(usersList.body?.data?.users)
      ? usersList.body.data.users.some((u) => u.email === "dev@admin.com")
      : false,
  };

  out.selfDemote = (await req("PUT", `/api/admin/users/${adminId}/role`, {
    token: adminToken,
    body: { role: "user" },
  })).status;

  const promote = await req("PUT", `/api/admin/users/${smokeUserId}/role`, {
    token: adminToken,
    body: { role: "admin" },
  });
  const demote = await req("PUT", `/api/admin/users/${smokeUserId}/role`, {
    token: adminToken,
    body: { role: "user" },
  });
  out.roleToggle = { promoteRole: promote.body?.data?.role, demoteStatus: demote.status, demoteRole: demote.body?.data?.role };

  const stats = await req("GET", "/api/admin/stats", { token: adminToken });
  const sd = stats.body?.data || {};
  out.adminStats = {
    status: stats.status,
    numeric: ["users", "opportunities", "opportunitiesActive", "recommendations", "cachedSearches"]
      .every((k) => typeof sd[k] === "number"),
  };

  server.close();

  const failures = [];
  if (out.health.status !== 200) failures.push("health");
  if (!out.register.hasToken) failures.push("register");
  if (out.me !== 200) failures.push("me");
  if (!(out.oppsCount > 0)) failures.push("oppsCount");
  if (out.profile !== 200) failures.push("profile");
  if (!(out.recsCount > 0)) failures.push("recsCount");
  if (![200, 201].includes(out.save)) failures.push("save");
  if (!(out.listSaved >= 1)) failures.push("listSaved");
  if (!out.searchOk) failures.push("search");
  if (out.adminForbidden !== 403) failures.push("adminForbidden");
  if (out.adminLogin.status !== 200 || out.adminLogin.role !== "admin") failures.push("adminLogin");
  if (out.adminUsers.status !== 200 || !out.adminUsers.hasDevAdmin) failures.push("adminUsers");
  if (out.selfDemote !== 400) failures.push("selfDemote");
  if (promote.status !== 200 || out.roleToggle.promoteRole !== "admin") failures.push("promoteUser");
  if (out.roleToggle.demoteStatus !== 200 || out.roleToggle.demoteRole !== "user") failures.push("demoteUser");
  if (out.adminStats.status !== 200 || !out.adminStats.numeric) failures.push("adminStats");

  console.log(JSON.stringify(out, null, 2));
  if (failures.length || out.searchCached === false) {
    console.error(`❌ VERIFY FAILED at: ${[...failures, ...(out.searchCached === false ? ["searchCached"] : [])].join(", ")}`);
    process.exit(1);
  }
  console.log("✅ ALL CHECKS PASSED");
  process.exit(0);
}

main().catch((e) => { console.error("VERIFY FAILED:", e); process.exit(1); });
