import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config/env.js";
import User from "../models/User.js";

export const signToken = (user) =>
  jwt.sign({}, JWT_SECRET, { subject: user._id.toString(), expiresIn: "8h" });

// Authentication middleware
export const authMiddleware = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || "").split(" ");

  let payload;
  try {
    if (scheme !== "Bearer") throw new Error("Missing token");
    payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).json({ error: "Please sign in again" });
  }

  // The role comes from the database, so deleted or changed accounts lose access at once
  const user = await User.findById(payload.sub);
  if (!user || (user.role === "trainer" && !user.approved)) {
    return res.status(401).json({ error: "Please sign in again" });
  }

  req.user = { id: user._id.toString(), role: user.role };
  next();
};

// Role guard middleware (use after authMiddleware)
export const roleGuard = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    next();
  };
};
