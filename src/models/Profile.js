// Profile model - user skills, interests, education & preferences used for matching
const mongoose = require("mongoose");

const profileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true, // one profile per user
    },
    headline: {
      type: String,
      trim: true,
      maxlength: 160,
      default: "",
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    skills: {
      type: [String],
      default: [],
    },
    interests: {
      type: [String],
      default: [],
    },
    // Short (1-2 sentence) description of goals, used as the embedding text for Qdrant
    goals: {
      type: String,
      trim: true,
      maxlength: 600,
      default: "",
    },
    education: [
      {
        institution: { type: String, trim: true },
        degree: { type: String, trim: true },
        field: { type: String, trim: true },
        startYear: { type: Number },
        endYear: { type: Number },
      },
    ],
    // Preferred opportunity types: e.g. ["internship", "course", "job"]
    preferredTypes: {
      type: [String],
      default: [],
    },
    location: {
      type: String,
      trim: true,
      default: "",
    },
    // Vector id in Qdrant that represents this profile's embedding
    embeddingId: {
      type: String,
      default: null,
    },
    // Cached embedding vector (kept out of default queries - can be large)
    embedding: {
      type: [Number],
      select: false,
      default: [],
    },
  },
  { timestamps: true }
);

// Convenience text that will be embedded for semantic search
profileSchema.methods.embeddingText = function () {
  return [
    this.headline,
    this.goals,
    this.skills.join(", "),
    this.interests.join(", "),
  ]
    .filter(Boolean)
    .join(". ");
};

module.exports = mongoose.model("Profile", profileSchema);
