// Seed script: populates the DB with sample opportunities.
// Run with:  node src/seed.js   (works with in-memory Mongo too)
require("dotenv").config();
const connectDB = require("./config/db");
const Opportunity = require("./models/Opportunity");
const { opportunities } = require("./seedData");

async function seed() {
  await connectDB();
  const count = await Opportunity.estimatedDocumentCount();
  if (count > 0) {
    console.log(`ℹ️  ${count} opportunities already exist, skipping seed.`);
  } else {
    await Opportunity.insertMany(opportunities);
    console.log(`✅ Seeded ${opportunities.length} opportunities.`);
  }
  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err.message);
  process.exit(1);
});
