import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import "dotenv/config";

import { authRouter } from "./routes/auth.js";
import { itemsRouter } from "./routes/items.js";
import { categoriesRouter } from "./routes/categories.js";
import { favoritesRouter } from "./routes/favorites.js";
import { uploadsRouter } from "./routes/uploads.js";
import { usersRouter } from "./routes/users.js";
import { servicesRouter } from "./routes/services.js";

const app = express();
const PORT = process.env.PORT ?? 4000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL ?? "http://localhost:3000",
  credentials: true,        // allow cookies
}));
app.use(express.json());
app.use(cookieParser());

// ── Request logger ─────────────────────────────────────────────────────────────
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    const cookie = req.cookies?.marketplace_token ? "🍪 cookie✓" : "no-cookie";
    console.log(`${req.method} ${req.path} → ${res.statusCode} (${ms}ms) [${cookie}]`);
  });
  next();
});

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/api/auth",       authRouter);
app.use("/api/items",      itemsRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/favorites",  favoritesRouter);
app.use("/api/uploads",    uploadsRouter);
app.use("/api/users",      usersRouter);
app.use("/api/services",   servicesRouter);

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => res.json({ status: "ok" }));

// ── 404 ───────────────────────────────────────────────────────────────────────
app.use((_req, res) => res.status(404).json({ error: "Not found" }));

app.listen(PORT, () => {
  console.log(`🚀 Backend running on http://localhost:${PORT}`);
});
