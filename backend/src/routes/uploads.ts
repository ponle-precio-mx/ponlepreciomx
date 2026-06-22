import { Router } from "express";
import { getUploadUrl } from "../../services/upload.service.js";
import { requireAuth } from "../../lib/auth.js";

export const uploadsRouter = Router();

// POST /api/uploads
uploadsRouter.post("/", requireAuth, async (req, res) => {
  try {
    const { contentType, size } = req.body;
    if (!contentType) { res.status(400).json({ error: "contentType required" }); return; }
    const result = await getUploadUrl(contentType, Number(size));
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upload failed";
    res.status(400).json({ error: msg });
  }
});
