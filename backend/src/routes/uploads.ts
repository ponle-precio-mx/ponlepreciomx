import express, { Router } from "express";
import { ALLOWED_TYPES, getUploadUrl, uploadFile } from "../../services/upload.service.js";
import { requireAuth } from "../../lib/auth.js";

export const uploadsRouter = Router();

// POST /api/uploads
uploadsRouter.post("/", requireAuth, express.raw({ type: ALLOWED_TYPES, limit: "5mb" }), async (req, res) => {
  try {
    if (Buffer.isBuffer(req.body)) {
      const contentType = req.headers["content-type"];
      if (typeof contentType !== "string") {
        res.status(400).json({ error: "content-type required" });
        return;
      }
      const result = await uploadFile(contentType, req.body);
      res.json(result);
      return;
    }

    const { contentType, size } = req.body;
    if (!contentType) { res.status(400).json({ error: "contentType required" }); return; }
    const result = await getUploadUrl(contentType, Number(size));
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upload failed";
    res.status(400).json({ error: msg });
  }
});
