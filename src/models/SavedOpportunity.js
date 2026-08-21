// SavedOpportunity model - bookmarks / saved items in a user's personal list
const mongoose = require("mongoose");

const savedOpportunitySchema = new mongoose.Schema(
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
    note: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
  },
  { timestamps: true }
);

// A user can save a given opportunity only once
savedOpportunitySchema.index({ user: 1, opportunity: 1 }, { unique: true });

module.exports = mongoose.model("SavedOpportunity", savedOpportunitySchema);
