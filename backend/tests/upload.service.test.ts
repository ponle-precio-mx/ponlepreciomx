import assert from "node:assert/strict";
import test from "node:test";
import { getUploadUrl, validateUpload } from "../services/upload.service.js";

test("upload service rejects unsupported file types", async () => {
  await assert.rejects(
    () => getUploadUrl("application/pdf", 1024),
    /File type not allowed/
  );
});

test("upload service rejects missing or oversized files before signing", async () => {
  await assert.rejects(
    () => getUploadUrl("image/jpeg", 0),
    /File size is required/
  );

  await assert.rejects(
    () => getUploadUrl("image/jpeg", 5 * 1024 * 1024 + 1),
    /File is too large/
  );
});

test("upload validation accepts supported files inside the size limit", () => {
  assert.doesNotThrow(() => validateUpload("image/png", 1024));
});
