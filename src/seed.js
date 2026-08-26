// Seed script: populates the DB with sample opportunities.
// Run with:  node src/seed.js   (works with in-memory Mongo too)
require("dotenv").config();
const connectDB = require("./config/db");
const Opportunity = require("./models/Opportunity");
const vectorService = require("./services/vectorService");
const ensureAdmin = require("./utils/ensureAdmin");
const { opportunities } = require("./seedData");

async function seed() {
  await connectDB();
  await ensureAdmin();
  const count = await Opportunity.estimatedDocumentCount();
  if (count > 0) {
    console.log(`ℹ️  ${count} opportunities already exist, skipping seed.`);
  } else {
    const docs = await Opportunity.insertMany(opportunities);
    console.log(`✅ Seeded ${opportunities.length} opportunities.`);
    // Best-effort embeddings + vector upserts before exiting
    const results = await Promise.allSettled(docs.map((d) => vectorService.embedOpportunity(d)));
    const indexed = results.filter((r) => r.status === "fulfilled" && r.value).length;
    console.log(`🧠 Embedded ${indexed}/${docs.length} opportunities.`);
  }
  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err.message);
  process.exit(1);
});
