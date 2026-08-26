// Environment configuration for SkillSphere backend
module.exports = {
  port: process.env.PORT || 5000,
  mongoURI: process.env.MONGO_URI || "mongodb://localhost:27017/skillsphere",
  qdrantURI: process.env.QDRANT_URI || "http://localhost:6333",
  qdrantApiKey: process.env.QDRANT_API_KEY || "",
  jwtSecret: process.env.JWT_SECRET || "dev-jwt-secret-change-in-prod",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  openaiKey: process.env.OPENAI_API_KEY || "",
  nodeEnv: process.env.NODE_ENV || "development",

  // LLM-assisted hierarchical retrieval (RAG) stack - all optional at runtime
  geminiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-3.1-flash-lite",
  embeddingModel: process.env.EMBEDDING_MODEL || "gemini-embedding-2",
  embeddingDim: parseInt(process.env.EMBEDDING_DIM, 10) || 768,
  tavilyKey: process.env.TAVILY_API_KEY || "",
  qdrantCollection: process.env.QDRANT_COLLECTION || "opportunities",
  searchCacheTtlDays: parseInt(process.env.SEARCH_CACHE_TTL_DAYS, 10) || 14,
  adminEmail: process.env.ADMIN_EMAIL || "",
};
