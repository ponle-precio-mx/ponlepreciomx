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

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(255),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(500),
  password: z.string().min(8).max(100),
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
  status: z.enum(["active", "sold", "draft", "pending"]).optional(),
  imageUrls: z.array(z.string().url()).min(1).max(10).optional(),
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

export const serviceFiltersSchema = z.object({
  q: z.preprocess(
    (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined),
    z.string().max(100).optional()
  ),
  category: z.string().max(120).optional(),
});

export const updateServiceProfileSchema = z.object({
  businessName: z.string().min(2).max(140).optional(),
  category: z.string().min(2).max(120).optional(),
  logoUrl: z.string().url().optional().nullable(),
  headline: z.string().max(180).optional().nullable(),
  description: z.string().max(5000).optional().nullable(),
  skills: z.string().max(1000).optional().nullable(),
  projectImageUrls: z.string().max(4000).optional().nullable(),
  startingPrice: z.number().min(0).optional().nullable(),
  pricingUnit: z.string().min(1).max(40).optional(),
  phone: z.string().max(20).optional().nullable(),
  whatsapp: z.string().max(20).optional().nullable(),
  location: z.string().max(200).optional().nullable(),
  yearsInBusiness: z.number().int().min(0).max(150).optional().nullable(),
  responseTime: z.string().max(120).optional().nullable(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type EmailVerificationConfirmInput = z.infer<typeof emailVerificationConfirmSchema>;
export type CreateItemInput = z.infer<typeof createItemSchema>;
export type UpdateItemInput = z.infer<typeof updateItemSchema>;
export type ItemFilters = z.infer<typeof itemFiltersSchema>;
export type ServiceFilters = z.infer<typeof serviceFiltersSchema>;
export type UpdateServiceProfileInput = z.infer<typeof updateServiceProfileSchema>;
