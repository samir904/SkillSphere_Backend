// MongoDB connection helper
// Uses a real MongoDB when MONGO_URI is provided (local or Atlas).
// When no MONGO_URI is set, it spins up an in-memory MongoDB (mongodb-memory-server)
// so the project runs out of the box with zero external setup.
const mongoose = require("mongoose");
const env = require("./env");

let memoryServer = null;

const connectDB = async () => {
  try {
    let uri = env.mongoURI;

    if (!uri || uri === "mongodb://localhost:27017/skillsphere") {
      // No explicit URI -> use ephemeral in-memory MongoDB
      try {
        const { MongoMemoryServer } = require("mongodb-memory-server");
        memoryServer = await MongoMemoryServer.create();
        uri = memoryServer.getUri("skillsphere");
        console.log("ℹ️  Using in-memory MongoDB (no MONGO_URI configured)");
      } catch (memErr) {
        console.error(
          "❌ Could not start in-memory MongoDB. Install MongoDB locally or set MONGO_URI in .env"
        );
        throw memErr;
      }
    }

    await mongoose.connect(uri);
    console.log("✅ MongoDB connected successfully");
  } catch (err) {
    console.error("❌ MongoDB connection error:", err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
module.exports.stopMemoryServer = async () => {
  if (memoryServer) await memoryServer.stop();
};
