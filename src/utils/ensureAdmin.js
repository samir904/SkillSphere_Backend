// Idempotent admin bootstrap: guarantees an admin account exists for the
// configured email. Creates it when missing (the User model's pre-save hook
// hashes the plain password), otherwise forces the existing account into an
// active admin state. Never throws - callers just log the result.
const env = require("../config/env");
const User = require("../models/User");

const ensureAdmin = async () => {
  try {
    const usesPersistentDB = env.mongoURI && env.mongoURI !== "mongodb://localhost:27017/skillsphere";
    const requiresExplicitAdmin = env.nodeEnv === "production" || usesPersistentDB;
    if (requiresExplicitAdmin && (!env.adminEmail || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD === "Admin@1234")) {
      console.warn("Admin bootstrap skipped: set ADMIN_EMAIL and a non-default ADMIN_PASSWORD for persistent or production databases.");
      return null;
    }

    const email = (env.adminEmail || "dev@admin.com").toLowerCase();
    const password = process.env.ADMIN_PASSWORD || "Admin@1234";

    const existing = await User.findOne({ email });
    if (!existing) {
      await User.create({ name: "Dev Admin", email, passwordHash: password, role: "admin" });
    } else {
      await User.updateOne({ _id: existing._id }, { $set: { role: "admin", isActive: true } });
    }
    console.log(`👑 Admin ready: ${email}`);
    return { email, created: !existing };
  } catch (err) {
    console.warn("⚠️  Admin bootstrap skipped:", err.message);
    return null;
  }
};

module.exports = ensureAdmin;
