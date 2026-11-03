import { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import { requireAdmin } from "../../lib/admin.js";
import type { AuthRequest } from "../../lib/auth.js";
import { adminCreateUserSchema, adminUserIdSchema, adminUserQuerySchema, adminItemApprovalSchema, adminCategoryAccessSchema, adminPauseSchema, adminServiceProfileSchema } from "../../lib/adminValidators.js";
import { createAdminUser, listAdminUsers, sendAdminSetupLink, getAdminUserDetail, approveAdminItem, pauseAdminItem, grantAdminCategory, pauseAdminCategory, createAdminServiceProfile, approveAdminService, pauseAdminService } from "../../services/admin.service.js";
import { db } from "../../db/index.js";
import { items, categories, servicePublications } from "../../db/schema.js";
import { and, eq, inArray, isNull } from "drizzle-orm";

export const adminRouter = Router();
adminRouter.use(requireAdmin);
adminRouter.get("/overview", async (_req, res) => {
  const [users, paidCategories, pendingItems, pendingServices] = await Promise.all([
    listAdminUsers(""),
    db.query.categories.findMany({ where: inArray(categories.slug, ["vehicles", "real-estate"]) }),
    db.query.items.findMany({ where: eq(items.status, "pending"), with: { user: { columns: { id: true, name: true } }, category: true }, limit: 50, orderBy: (i, { asc }) => asc(i.createdAt) }),
    db.query.servicePublications.findMany({ where: and(eq(servicePublications.status, "draft"), isNull(servicePublications.expiresAt)), with: { profile: { columns: { userId: true, businessName: true } } }, limit: 50 }),
  ]);
  res.json({ users, categories: paidCategories, pending: [...pendingItems.map(item => ({ userId: item.userId, label: `${item.title} — ${item.user.name}` })), ...pendingServices.map(pub => ({ userId: pub.profile.userId, label: `${pub.profile.businessName} — servicio` }))] });
});
adminRouter.get("/users/:id", async (req, res) => {
  const parsed = adminUserIdSchema.safeParse(req.params.id);
  if (!parsed.success) { res.status(400).json({ error: "Usuario inválido." }); return; }
  try { res.json(await getAdminUserDetail(parsed.data)); }
  catch { res.status(404).json({ error: "Usuario no encontrado." }); }
});
adminRouter.get("/users", async (req, res) => {
  const parsed = adminUserQuerySchema.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: "Búsqueda inválida." }); return; }
  res.json({ users: await listAdminUsers(parsed.data.q) });
});

function action<T>(path: string, schema: z.ZodType<T>, run: (actor: string, id: string, input: T) => Promise<unknown>) {
  adminRouter.post(path, async (req, res) => {
    const id = adminUserIdSchema.safeParse(req.params.id);
    const input = schema.safeParse(req.body);
    if (!id.success || !input.success) { res.status(400).json({ error: "Revisa los datos: vencimiento futuro, cantidad válida y motivo de al menos tres caracteres." }); return; }
    try {
      const result = await run((req as unknown as AuthRequest).user.id, id.data, input.data);
      res.json({ success: true, result });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      res.status(400).json({ error: message && !message.startsWith("Failed query:") ? message : "No se pudo guardar la operación. Revisa los datos y la disponibilidad del acceso." });
    }
  });
}
action("/items/:id/authorize", adminItemApprovalSchema, approveAdminItem);
action("/items/:id/pause", adminPauseSchema, (actor, id, input) => pauseAdminItem(actor, id, input.paused, input.note));
action("/users/:id/category-access", adminCategoryAccessSchema, grantAdminCategory);
action("/users/:id/category-access/pause", adminPauseSchema.extend({ categoryId: z.string().uuid() }), (actor, id, input) => pauseAdminCategory(actor, id, input.categoryId, input.paused, input.note));
action("/users/:id/service-profile", adminServiceProfileSchema, createAdminServiceProfile);
action("/users/:id/service/authorize", adminItemApprovalSchema, approveAdminService);
action("/users/:id/service/pause", adminPauseSchema, (actor, id, input) => pauseAdminService(actor, id, input.paused, input.note));
adminRouter.post("/users", async (req, res) => {
  const parsed = adminCreateUserSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Ingresa nombre, correo y teléfono válidos." }); return; }
  try {
    const user = await createAdminUser((req as AuthRequest).user.id, parsed.data);
    res.status(201).json({ user });
  } catch (error) { res.status(400).json({ error: error instanceof Error && !error.message.startsWith("Failed query:") ? error.message : "No se pudo crear la cuenta." }); }
});
adminRouter.post("/users/:id/setup-link", async (req, res) => {
  const parsed = adminUserIdSchema.safeParse(req.params.id);
  if (!parsed.success) { res.status(400).json({ error: "Usuario inválido." }); return; }
  try {
    await sendAdminSetupLink((req as unknown as AuthRequest).user.id, parsed.data);
    res.json({ message: "Solicitud de enlace enviada. Si había uno reciente, sigue vigente. El enlace dura 30 minutos." });
  } catch (error) { res.status(400).json({ error: error instanceof Error && !error.message.startsWith("Failed query:") ? error.message : "No se pudo enviar el enlace." }); }
});
adminRouter.use((_error: unknown, _req: Request, res: Response, _next: NextFunction) => { res.status(500).json({ error: "No se pudo completar la operación administrativa." }); });
