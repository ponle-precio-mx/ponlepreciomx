# Progress Log — Marketplace

_Last updated: 2026-09-06_

---

## 2026-04-01 — Phase 0: Initialization ✅

- [x] Workspace explored
- [x] Research completed: OfferUp + Facebook Marketplace patterns studied
- [x] Stack finalized: Next.js, Express, Drizzle ORM, Neon, JWT, Cloudflare R2
- [x] All 5 `/docs` files created
- [x] Drizzle schema defined (currently 8 tables and 6 enums) — `schema.md` is source of truth

---

## 2026-04-01 — Phase 1+2: Blueprint + Link ✅

- [x] Next.js 15.3.9 project initialized in `frontend/`
- [x] Drizzle schema applied to Neon via `drizzle-kit migrate`
- [x] 10 categories seeded (Spanish names, slugs in English for URLs)
- [x] Cloudflare R2 bucket (`testmercadify`) configured

---

## 2026-04-02 — Phase 3+4: Backend + Frontend ✅

- [x] All API route handlers implemented as Next.js Route Handlers (initial)
- [x] Service layer: item, user, favorite, upload services
- [x] JWT auth middleware (`withAuth` HOC)
- [x] All frontend pages built:
  - `/` Feed (category bar + listing grid)
  - `/listings/new` Create listing with image upload
  - `/listings/[id]` Listing detail + contact gate
  - `/users/[id]` User profile
  - `/favorites` Saved listings
  - `/auth/login` + `/auth/register`
- [x] 404 page (`not-found.tsx`)
- [x] Design system implemented: minimalist OfferUp-style, light theme, current accent tokens
- [x] All UI text translated to Spanish (es-MX)
- [x] Category names updated to Spanish in DB (slugs kept in English)

---

## 2026-04-09 — Architecture Separation: frontend ↔ backend ✅

### What changed
- [x] **Created `backend/` as standalone Express 5 + TypeScript API** (port 4000)
  - `src/index.ts` — Express app with CORS, cookie-parser, JSON body-parser
  - `src/routes/` — 6 route files (auth, items, categories, favorites, uploads, users)
  - `lib/auth.ts` — adapted from Next.js (uses `res.cookie()` instead of `next/headers`)
  - `db/`, `services/`, `lib/` — moved verbatim from frontend (zero logic changes)
  - `drizzle.config.ts` + migrations moved to backend
  - `.env` with all server secrets (DB, JWT, R2, PORT)

- [x] **Cleaned `frontend/` to UI-only**
  - Removed: `app/api/`, `db/`, `services/`, `lib/auth.ts`, `lib/r2.ts`, `lib/validators.ts`, `drizzle.config.ts`
  - Removed 139 npm packages (server-only deps purged)
  - `next.config.ts` — added `/api/*` rewrite proxy → `http://localhost:4000`
  - Server Component pages (`page.tsx`, `listings/[id]/page.tsx`, `users/[id]/page.tsx`) rewritten to use `fetch(BACKEND_URL/api/...)`
  - `lib/utils.ts` — only client-safe file remaining

### Fixes applied during separation
- [x] Removed `lucide-react` icons from Server Components (caused React Client Manifest error)
- [x] Fixed Turbopack cache corruption (`.next` cleared + clean restart)
- [x] Fixed `app/page.tsx` still importing from `@/db` after separation

---

## 2026-04-09 — R2 Credentials Verified ✅

- [x] R2 credentials added to `backend/.env`
- [x] Removed duplicate `NODE_ENV=development` from `.env`
- [x] Smoke-tested `getPresignedUploadUrl()` — generated valid signed URL against `testmercadify` bucket
- [x] Public URL prefix: `https://pub-fa3f5acd510d4ae29fcdeec01cae97f6.r2.dev`

---

## 2026-06-12 — Review Hardening + Smoke Tests ✅

- [x] Restored frontend lint config compatibility with ESLint 9
- [x] Fixed backend/frontend TypeScript blockers
- [x] Added `.editorconfig` to keep source files UTF-8
- [x] Implemented backend search for `/api/items?q=` across title + description
- [x] Added server-verified session recovery through `GET /api/auth/me`
- [x] Hardened favorite toggles with failed-request rollback and UUID validation
- [x] Enforced upload file type + 5 MB size on both client and server
- [x] Reworked feed pagination to use opaque `{ createdAt, id }` cursors
- [x] Added `idx_items_feed_cursor` migration for feed ordering
- [x] Added backend `npm test` smoke/unit suite using `node:test` + `tsx`

---

## 2026-07-07 — UI Theme Refresh ✅

- [x] Updated `frontend/app/globals.css` accent tokens from teal to olive/navy:
  - `--accent: #82ac18`
  - `--accent-hover: #112f4b`
  - `--accent-light: #82ac18`
  - `--accent-border: #112f4b`
- [x] Documentation refreshed to match the current design tokens.

---

## 2026-07-07 — Email Verification Trust Badge ✅

- [x] Added email verification fields to `users` and a future-ready `user_verification_tokens` table.
- [x] Added Resend-backed email verification start/confirm endpoints.
- [x] Added owner-only profile verification controls and public trust badges.
- [x] Kept verification as a trust badge only; posting/login flows are not blocked.

---

## 2026-07-10 — User Follow Counts ✅

- [x] Added `user_follows` join table for directed follows.
- [x] Added follow, unfollow, and follow-status API endpoints.
- [x] Added `Seguidores` and `Siguiendo` counts to user profiles.
- [x] Added a profile follow button for authenticated viewers.

---

## 2026-08-31 - Services Section

- [x] Added `service_profiles` table with one service per user enforced by a unique index.
- [x] Added public service list/detail API and owner-only `/api/services/me` editor API.
- [x] Added `/services` page with desktop two-column list/detail layout similar to the provided reference.
- [x] Replaced quote action with `Llamame` and `WhatsApp` contact buttons.
- [x] Added `/services/manage` page for assigned service owners to edit service info and upload project images.
- [x] Added a provider-managed service logo/image with the account avatar as fallback.
- [x] Added a public profile service card with an owner-only edit button when a user has an active service profile.
- [x] Added navbar `En venta` / `Servicios` tabs and route-aware search.
- [x] Added and applied migrations `0004` (service profiles) and `0005` (service logo URL).
- [x] Profile pages now reserve `notFound()` for real backend 404 responses instead of masking server errors.

---

## 2026-09-03 - Password Recovery

- [x] Added `¿Olvidaste tu contraseña?` to the login form.
- [x] Added `/auth/forgot-password` and `/auth/reset-password` pages.
- [x] Added privacy-preserving password recovery endpoints backed by Resend.
- [x] Added hashed, single-use `password_reset` tokens with a 30-minute expiry and five-minute resend cooldown.
- [x] Added and applied migration `0006` for the new token purpose.
- [x] Added validator coverage and verified backend build/tests plus frontend lint/build.

---

## 2026-09-06 - Neon HTTP Token Fix

- [x] Removed unsupported `db.transaction()` calls from password reset and email verification.
- [x] Preserved single-use tokens through conditional claim updates before account changes.
- [x] Verified no incompatible transaction calls remain and backend build/tests pass.

---

## Current System Status

| Component         | Status           | URL                        |
|-------------------|------------------|----------------------------|
| Frontend (Next.js 15.3.9) | ✅ Deployed | https://pronser.vercel.app |
| Backend (Express) | ✅ Deployed on Render | Production API service |
| Database (Neon)   | ✅ Connected     | Neon PostgreSQL (us-west-2) |
| Storage (R2)      | ✅ Credentials verified | `testmercadify` bucket |
| API Proxy         | ✅ Environment-aware | `/api/*` → `BACKEND_URL` |
| Backend tests     | ✅ Passing       | `npm test` in `backend/`    |

---

## Next Steps

### Phase 5 — Deployment
- [x] Deploy `backend/` to Render
- [x] Deploy `frontend/` to Vercel
- [x] Set core environment variables in deployment platforms
  - Backend: `DATABASE_URL`, `JWT_SECRET`, `R2_*`, `FRONTEND_URL`
  - Frontend: `BACKEND_URL` (production backend URL), `NEXT_PUBLIC_APP_URL`
- [x] Route image uploads through the backend to avoid browser-to-R2 CORS failures
- [ ] Final end-to-end smoke test after the services redeploy

### Open Items
- [ ] Listing edit page (`/listings/[id]/edit`) — route exists in `ListingActions.tsx` but page not built
- [ ] Cursor-based pagination UI controls/load-more experience on feed
- [ ] Replace profile avatar `<img>` with `next/image` to clear remaining lint warning
- [ ] Admin/internal flow to create or activate a user's initial `service_profiles` row
- [ ] Future monthly service billing automation

---

## Risk Log — Updated

| Risk | Mitigation | Status |
|------|-----------|--------|
| Listing limit bypass | Server-side guard in `checkListingLimit()` | ✅ Implemented |
| Image upload abuse | Max 10 images, 5MB each (validated client-side and server-side) | ✅ Implemented |
| Phone number scraping | Auth gate: `getItemById` hides phone/email for guests | ✅ Implemented |
| Schema drift | `drizzle-kit generate + migrate` only — no `db.push` in prod | ✅ Policy set |
| Server/Client coupling | Frontend has zero DB/server imports | ✅ Enforced after separation |
| JWT in localStorage | JWT stored in httpOnly cookie (XSS safe) | ✅ Implemented |
| Stale client auth state | `AuthProvider` verifies `/api/auth/me` on load | ✅ Implemented |
