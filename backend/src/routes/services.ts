import { Router } from "express";
import { requireAuth, type AuthRequest } from "../../lib/auth.js";
import { serviceFiltersSchema, updateServiceProfileSchema } from "../../lib/validators.js";
import { getMyServiceProfile, getServiceById, getServices, updateMyServiceProfile } from "../../services/service.service.js";

export const servicesRouter = Router();

function routeParam(value: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

// GET /api/services
servicesRouter.get("/", async (req, res) => {
  const filters = serviceFiltersSchema.parse(req.query);
  const services = await getServices(filters);
  res.json({ services });
});

// GET /api/services/me
servicesRouter.get("/me", requireAuth, async (req, res) => {
  const service = await getMyServiceProfile((req as AuthRequest).user.id);
  if (!service) {
    res.status(404).json({ error: "No tienes una seccion de servicios asignada." });
    return;
  }
  res.json(service);
});

// PATCH /api/services/me
servicesRouter.patch("/me", requireAuth, async (req, res) => {
  try {
    const input = updateServiceProfileSchema.parse(req.body);
    const service = await updateMyServiceProfile((req as AuthRequest).user.id, input);
    res.json(service);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "No se pudo actualizar el servicio";
    res.status(400).json({ error: msg });
  }
});

// GET /api/services/:id
servicesRouter.get("/:id", async (req, res) => {
  const service = await getServiceById(routeParam(req.params.id));
  if (!service) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(service);
});
