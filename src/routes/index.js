// API route index for SkillSphere
const express = require("express");
const router = express.Router();

// Health check
router.get("/health", (req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    service: "SkillSphere API",
  });
});

// Feature routers
router.use("/auth", require("./auth"));
router.use("/profile", require("./profile"));
router.use("/opportunities", require("./opportunities"));
router.use("/recommendations", require("./recommendations"));
router.use("/saved", require("./saved"));
router.use("/search", require("./search"));
router.use("/admin", require("./admin"));

module.exports = router;
