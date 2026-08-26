// Joi validation schemas for incoming request bodies
const Joi = require("joi");

const registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(80).required(),
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().min(8).max(128).required(),
});

const loginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().required(),
});

const profileSchema = Joi.object({
  headline: Joi.string().trim().max(160).allow(""),
  bio: Joi.string().trim().max(1000).allow(""),
  skills: Joi.array().items(Joi.string().trim().max(50)).default([]),
  interests: Joi.array().items(Joi.string().trim().max(50)).default([]),
  goals: Joi.string().trim().max(600).allow(""),
  education: Joi.array()
    .items(
      Joi.object({
        institution: Joi.string().trim().allow(""),
        degree: Joi.string().trim().allow(""),
        field: Joi.string().trim().allow(""),
        startYear: Joi.number().integer().allow(null),
        endYear: Joi.number().integer().allow(null),
      })
    )
    .default([]),
  preferredTypes: Joi.array().items(Joi.string()).default([]),
  location: Joi.string().trim().max(120).allow(""),
});

const opportunitySchema = Joi.object({
  title: Joi.string().trim().max(200).required(),
  description: Joi.string().trim().max(5000).required(),
  type: Joi.string()
    .valid(
      "internship",
      "job",
      "course",
      "fellowship",
      "scholarship",
      "hackathon",
      "research",
      "volunteer"
    )
    .required(),
  organization: Joi.string().trim().max(160).allow(""),
  url: Joi.string().uri().allow(""),
  skills: Joi.array().items(Joi.string().trim().max(50)).default([]),
  domain: Joi.string().trim().max(80).allow(""),
  location: Joi.string().trim().max(120).allow(""),
  remote: Joi.boolean().default(false),
  deadline: Joi.date().allow(null),
  tags: Joi.array().items(Joi.string().trim().max(50)).default([]),
  status: Joi.string().valid("active", "expired", "draft").default("active"),
});

const searchSchema = Joi.object({
  query: Joi.string().trim().min(3).max(300).required(),
});

module.exports = {
  registerSchema,
  loginSchema,
  profileSchema,
  opportunitySchema,
  searchSchema,
};
