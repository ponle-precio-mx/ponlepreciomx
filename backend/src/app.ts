import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { authRouter } from "./routes/auth.js";
import { itemsRouter } from "./routes/items.js";
import { categoriesRouter } from "./routes/categories.js";
import { favoritesRouter } from "./routes/favorites.js";
import { uploadsRouter } from "./routes/uploads.js";
import { usersRouter } from "./routes/users.js";
import { servicesRouter } from "./routes/services.js";
import { adminRouter } from "./routes/admin.js";

export function createApp() {
  const app = express();
  app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:3000", credentials: true }));
  app.use(express.json());
  app.use(cookieParser());
  if (process.env.NODE_ENV !== "test") app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => console.log(`${req.method} ${req.path} → ${res.statusCode} (${Date.now() - start}ms) [${req.cookies?.marketplace_token ? "cookie" : "no-cookie"}]`));
    next();
  });
  app.use("/api/auth", authRouter);
  app.use("/api/items", itemsRouter);
  app.use("/api/categories", categoriesRouter);
  app.use("/api/favorites", favoritesRouter);
  app.use("/api/uploads", uploadsRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/services", servicesRouter);
  app.use("/api/admin", adminRouter);
  app.get("/health", (_req, res) => res.json({ status: "ok" }));
  app.use((_req, res) => res.status(404).json({ error: "Not found" }));
  return app;
}
