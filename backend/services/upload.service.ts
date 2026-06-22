import { getPresignedUploadUrl, uploadObjectToR2 } from "../lib/r2.js";

export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic"];
export const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateUpload(contentType: string, size: number) {
  if (!ALLOWED_TYPES.includes(contentType)) {
    throw new Error("File type not allowed. Use JPEG, PNG, WebP, or HEIC.");
  }
  if (!Number.isFinite(size) || size <= 0) {
    throw new Error("File size is required.");
  }
  if (size > MAX_SIZE_BYTES) {
    throw new Error("File is too large. Maximum size is 5 MB.");
  }
}

export async function getUploadUrl(contentType: string, size: number) {
  validateUpload(contentType, size);
  return getPresignedUploadUrl(contentType, "items");
}

export async function uploadFile(contentType: string, body: Buffer) {
  validateUpload(contentType, body.byteLength);
  return uploadObjectToR2(body, contentType, "items");
}
