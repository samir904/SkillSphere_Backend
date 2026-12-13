// Entry point for SkillSphere backend
// Load local environment variables before importing modules that read them.
require("dotenv").config({ quiet: true });

const http = require("http");
const app = require("./app");
const connectDB = require("./config/db");
const env = require("./config/env");
const ensureAdmin = require("./utils/ensureAdmin");

// Seed sample opportunities on boot (idempotent: only when none exist).
// This keeps the running app populated even with the in-memory MongoDB,
// whose data is separate from a one-off `node src/seed.js` process.
const Opportunity = require("./models/Opportunity");
const vectorService = require("./services/vectorService");
const { opportunities } = require("./seedData");
async function seedOpportunities() {
  try {
    const count = await Opportunity.estimatedDocumentCount();
    if (count === 0) {
      const docs = await Opportunity.insertMany(opportunities);
      console.log(`✅ Seeded ${opportunities.length} opportunities on boot`);
      // Fire-and-forget embeddings so new docs become semantically searchable
      for (const doc of docs) {
        vectorService.embedOpportunity(doc).catch(() => {});
      }
    }
  } catch (err) {
    // Non-fatal: don't crash the server if seeding fails.
    console.error("⚠️  Boot seeding skipped:", err.message);
  }
}

async function start() {
  // Atlas can take longer than Mongoose's query buffering timeout to connect.
  // Complete database initialization before running queries or accepting requests.
  await connectDB();
  await ensureAdmin();
  await seedOpportunities();

  const server = http.createServer(app);
  server.listen(env.port, () => {
    console.log(`🚀 SkillSphere backend running on http://localhost:${env.port}`);
    console.log(`   Environment: ${env.nodeEnv}`);
  });
}

start().catch((err) => {
  console.error("Backend startup failed:", err.message);
  process.exit(1);
});
