import { z } from "zod";

export const adminUserQuerySchema = z.object({
  q: z.string().trim().max(100).default(""),
});
export const adminCreateUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(255),
  phone: z.string().trim().max(20).optional(),
}).strict();
export const adminUserIdSchema = z.string().uuid();

const receipt = {
  amountCents: z.number().int().min(0).max(100000000).default(0),
  paymentReference: z.string().trim().max(120).default(""),
  note: z.string().trim().min(3).max(500),
};
const expiry = z.string().datetime({ offset: true }).refine(value => new Date(value) > new Date(), "El vencimiento debe ser futuro.");
export const adminItemApprovalSchema = z.object({ ...receipt, expiresAt: expiry }).strict();
export const adminCategoryAccessSchema = z.object({ ...receipt, categoryId: z.string().uuid(), quantity: z.number().int().min(1).max(1000), expiresAt: expiry }).strict();
export const adminPauseSchema = z.object({ paused: z.boolean(), note: receipt.note }).strict();
export const adminServiceProfileSchema = z.object({ businessName: z.string().trim().min(2).max(140), category: z.string().trim().min(2).max(120), note: receipt.note }).strict();
