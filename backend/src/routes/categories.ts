import { Router } from "express";
import { db } from "../../db/index.js";
import { asc } from "drizzle-orm";
import { categories } from "../../db/schema.js";

export const categoriesRouter = Router();

// GET /api/categories
categoriesRouter.get("/", async (_req, res) => {
  const cats = await db.query.categories.findMany({
    orderBy: asc(categories.name),
  });
  res.set("Cache-Control", "s-maxage=3600, stale-while-revalidate");
  res.json(cats);
});
