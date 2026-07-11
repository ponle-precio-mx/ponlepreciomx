import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(100),
  phone: z.string().max(20).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const emailVerificationConfirmSchema = z.object({
  token: z.string().min(20).max(500),
});

export const createItemSchema = z.object({
  categoryId: z.string().uuid(),
  title: z.string().min(3).max(150),
  description: z.string().max(5000).optional(),
  price: z.number().min(0),
  priceType: z.enum(["fixed", "negotiable", "free"]).default("fixed"),
  condition: z.enum(["new", "like_new", "good", "fair", "poor"]),
  location: z.string().max(200).optional(),
  imageUrls: z.array(z.string().url()).min(1).max(10),
});

export const updateItemSchema = createItemSchema.partial().omit({ imageUrls: true }).extend({
  status: z.enum(["active", "sold", "draft"]).optional(),
  imageUrls: z.array(z.string().url()).max(10).optional(),
});

export const itemFiltersSchema = z.object({
  categorySlug: z.string().optional(),
  q: z.preprocess(
    (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
    z.string().max(100).optional()
  ),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  condition: z.enum(["new", "like_new", "good", "fair", "poor"]).optional(),
  cursor: z.string().max(500).optional(),
  limit: z.coerce.number().min(1).max(50).default(24),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type EmailVerificationConfirmInput = z.infer<typeof emailVerificationConfirmSchema>;
export type CreateItemInput = z.infer<typeof createItemSchema>;
export type UpdateItemInput = z.infer<typeof updateItemSchema>;
export type ItemFilters = z.infer<typeof itemFiltersSchema>;
