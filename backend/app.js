import adaptive from "./lab/adaptive.js";
import studio from "./lab/studio.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";

import { CORS_ORIGINS, TRUST_PROXY } from "./config/env.js";
import { authMiddleware } from "./middleware/authMiddleware.js";

import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import questionRoutes from "./routes/questionRoutes.js";
import examRoutes from "./routes/examRoutes.js";
import attemptRoutes from "./routes/attemptRoutes.js";
import inviteRoutes from "./routes/inviteRoutes.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";

const app = express();

app.set("trust proxy", TRUST_PROXY);
app.use(helmet());
app.use(cors({ origin: CORS_ORIGINS }));
// Sign-in is checked before a large upload is read
app.use("/api/studio",authMiddleware,express.json({limit:"5mb"}),studio);
app.use(express.json());

app.use("/api/adaptive",adaptive);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/questions", questionRoutes);
app.use("/api/exams", examRoutes);
app.use("/api/attempts", attemptRoutes);
app.use("/api/invites", inviteRoutes);

app.get("/api/health",(_,res)=>{
  const ok = mongoose.connection.readyState === 1;
  res.status(ok ? 200 : 503).json({ ok });
});
app.use(notFound);
app.use(errorHandler);

export default app;
