// Self-contained end-to-end verification: boots the app, seeds into the SAME
// in-memory DB, then hits every endpoint over HTTP. Run: node src/verify.js
require("dotenv").config();
const http = require("http");
const connectDB = require("./config/db");
const Opportunity = require("./models/Opportunity");
const Profile = require("./models/Profile");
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

  server.close();
  console.log(JSON.stringify(out, null, 2));
  process.exit(0);
}

main().catch((e) => { console.error("VERIFY FAILED:", e); process.exit(1); });
