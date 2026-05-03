const jwt = require("jsonwebtoken");
const User = require("../models/User");

function readToken(req) {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }
  if (typeof req.query.token === "string") {
    return req.query.token;
  }
  return null;
}

async function auth(req, res, next) {
  try {
    const token = readToken(req);
    if (!token) return res.status(401).json({ message: "Token gerekli." });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("-password");
    if (!user) return res.status(401).json({ message: "Geçersiz kullanıcı." });

    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ message: "Yetkisiz erişim." });
  }
}

async function optionalAuth(req, res, next) {
  const token = readToken(req);
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("-password");
    if (user) req.user = user;
  } catch (error) {
    // Intentionally ignored for public endpoints.
  }
  next();
}

module.exports = { auth, optionalAuth };
