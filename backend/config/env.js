import "dotenv/config";
import crypto from "node:crypto";

export const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET && process.env.NODE_ENV === "production") {
  throw new Error("JWT_SECRET must be set in production");
}

// Without a configured secret, use a random one: safe, but every restart signs users out.
export const JWT_SECRET =
  process.env.JWT_SECRET || crypto.randomBytes(32).toString("hex");
