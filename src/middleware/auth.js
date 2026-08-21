// Protect routes: verifies the JWT in the Authorization header and attaches req.user
const jwt = require("jsonwebtoken");
const env = require("../config/env");
const ErrorResponse = require("../utils/errorResponse");

const auth = (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");

    if (scheme !== "Bearer" || !token) {
      return next(new ErrorResponse("Not authorized, no valid token", 401));
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    req.user = { id: decoded.id, role: decoded.role };
    next();
  } catch (err) {
    next(new ErrorResponse("Not authorized, token failed", 401));
  }
};

// Restrict a route to a given role (defaults to admin)
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ErrorResponse("Not authorized to access this resource", 403));
  }
  next();
};

module.exports = { auth, authorize };
