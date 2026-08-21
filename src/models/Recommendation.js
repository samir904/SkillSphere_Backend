// Recommendation model - a stored match between a user profile and an opportunity
// (the similarity score itself comes from Qdrant; this persists the matched pair)
const mongoose = require("mongoose");

const recommendationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    opportunity: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Opportunity",
      required: true,
    },
    // Cosine similarity score returned by Qdrant (0..1)
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    reason: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: ["new", "viewed", "saved", "dismissed"],
      default: "new",
    },
  },
  { timestamps: true }
);

// A user should not have duplicate recommendations for the same opportunity
recommendationSchema.index({ user: 1, opportunity: 1 }, { unique: true });

module.exports = mongoose.model("Recommendation", recommendationSchema);
