import "dotenv/config";
import crypto from "node:crypto";

const { env } = process;
const production = env.NODE_ENV === "production";

export const PORT = env.PORT || 5000;

export const DEMO = env.EXAM_DEMO === "1";
if (DEMO && production) {
  throw new Error("EXAM_DEMO creates accounts with a public password. Turn it off in production");
}

// Websites that may call this API from a browser. Behind the bundled nginx none are needed.
export const CORS_ORIGINS = (env.CORS_ORIGINS ?? (production ? "" : "http://localhost:8080,http://127.0.0.1:8080"))
  .split(",").map((origin) => origin.trim()).filter(Boolean);

// How many reverse proxies stand in front, so rate limits see the real visitor
export const TRUST_PROXY = Number(env.TRUST_PROXY || 0);

// Let an admin check each student before they can sign in
export const STUDENT_APPROVAL = env.STUDENT_APPROVAL === "1";

if (production && (env.JWT_SECRET || "").length < 32) {
  throw new Error("JWT_SECRET must be set to at least 32 characters in production");
}

// Without a configured secret, use a random one: safe, but every restart signs users out.
export const JWT_SECRET =
  env.JWT_SECRET || crypto.randomBytes(32).toString("hex");
