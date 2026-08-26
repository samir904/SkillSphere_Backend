// Opportunity model - a job, internship, course, fellowship, etc. that users can discover
const mongoose = require("mongoose");

const opportunitySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      maxlength: 5000,
    },
    type: {
      type: String,
      enum: [
        "internship",
        "job",
        "course",
        "fellowship",
        "scholarship",
        "hackathon",
        "research",
        "volunteer",
      ],
      required: true,
    },
    organization: {
      type: String,
      trim: true,
      default: "",
    },
    url: {
      type: String,
      trim: true,
      default: "",
    },
    skills: {
      type: [String],
      default: [],
    },
    domain: {
      type: String,
      trim: true,
      default: "",
    },
    location: {
      type: String,
      trim: true,
      default: "",
    },
    remote: {
      type: Boolean,
      default: false,
    },
    // ISO date or free text ("Rolling", "Summer 2026")
    deadline: {
      type: Date,
      default: null,
    },
    tags: {
      type: [String],
      default: [],
    },
    source: {
      type: String,
      trim: true,
      default: "manual", // e.g. "manual", "linkedin", "scraper"
    },
    status: {
      type: String,
      enum: ["active", "expired", "draft"],
      default: "active",
    },
    // Vector id in Qdrant that represents this opportunity's embedding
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

// Full-text index for keyword search
opportunitySchema.index({
  title: "text",
  description: "text",
  organization: "text",
  skills: "text",
  tags: "text",
});

// Convenience text that will be embedded for semantic search
opportunitySchema.methods.embeddingText = function () {
  return [
    this.title,
    this.description,
    this.organization,
    this.skills.join(", "),
    this.tags.join(", "),
  ]
    .filter(Boolean)
    .join(". ");
};

module.exports = mongoose.model("Opportunity", opportunitySchema);
