// SearchCache model - semantic cache of recent search results, keyed by query
// embedding similarity. Freshness is enforced manually via SEARCH_CACHE_TTL_DAYS.
const mongoose = require("mongoose");

const searchCacheSchema = new mongoose.Schema(
  {
    query: {
      type: String,
      required: true,
      trim: true,
    },
    // sha256 of the normalized query, for cheap exact-match upserts
    queryHash: {
      type: String,
      index: true,
    },
    variations: {
      type: [String],
      default: [],
    },
    embedding: {
      type: [Number],
      select: false,
      default: [],
    },
    opportunityIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Opportunity",
      },
    ],
    hits: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("SearchCache", searchCacheSchema);
