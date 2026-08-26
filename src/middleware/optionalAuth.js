// Optional auth: attaches req.user when a valid Bearer token is present but
// never rejects - anonymous requests continue through with no req.user.
const jwt = require("jsonwebtoken");
const env = require("../config/env");

module.exports = function optionalAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");
    if (scheme === "Bearer" && token) {
      const decoded = jwt.verify(token, env.jwtSecret);
      req.user = { id: decoded.id, role: decoded.role };
    }
  } catch {
    // Invalid/expired token -> proceed anonymously
  }
  next();
};
