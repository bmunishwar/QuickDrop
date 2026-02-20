const jwt = require("jsonwebtoken");
const config = require("config");

module.exports = function (req, res, next) {
  let token = req.header("x-auth-token");
  const authHeader = req.header("Authorization");

  if (!token && authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.slice(7).trim();
  }

  if (!token) {
    return res.status(401).json({ msg: "Authentication required. Please sign in." });
  }

  try {
    const decoded = jwt.verify(token, config.get("jwtSecret"));
    req.user = decoded.user;
    next();
  } catch {
    return res.status(401).json({ msg: "Session expired. Please sign in again." });
  }
};
