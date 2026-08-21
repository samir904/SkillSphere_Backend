// Environment configuration for SkillSphere backend
module.exports = {
  port: process.env.PORT || 5000,
  mongoURI: process.env.MONGO_URI || "mongodb://localhost:27017/skillsphere",
  qdrantURI: process.env.QDRANT_URI || "http://localhost:6333",
  jwtSecret: process.env.JWT_SECRET || "dev-jwt-secret-change-in-prod",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  openaiKey: process.env.OPENAI_API_KEY || "",
  nodeEnv: process.env.NODE_ENV || "development",
};
