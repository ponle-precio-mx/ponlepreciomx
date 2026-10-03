# Task Plan — Marketplace

_Last updated: 2026-10-02_

---

## Phase 0 — Initialization ✅
- [x] Explore workspace structure
- [x] Create `/docs` directory and all 5 docs files
- [x] Define schema (source of truth in `schema.md`)
- [x] Finalize stack decisions

---

## Phase 1 — Blueprint ✅
- [x] North Star defined: local flea-market style buy/sell platform
- [x] MVP feature set locked (no chat, no payments, no notifications)
- [x] Listing limit rules defined per category
- [x] Contact gating rules defined
- [x] `schema.md` finalized
- [x] `architecture.md` finalized

---

## Phase 2 — Link (Connectivity) ✅
- [x] Next.js 15.3.9 project initialized in `frontend/`
- [x] Express 5 backend initialized in `backend/`
- [x] Neon PostgreSQL connection configured (Drizzle + `@neondatabase/serverless`)
- [x] `drizzle.config.ts` configured in `backend/`
- [x] Initial migration applied (`drizzle-kit migrate`)
- [x] 10 categories seeded (Spanish names, slug-stable)
- [x] Cloudflare R2 bucket configured and credentials verified ✅

---

## Phase 3 — Architect (Backend) ✅
- [x] Service layer implemented:
  - `item.service.ts` — createItem, getItems, getItemById, updateItem, deleteItem
  - `user.service.ts` — registerUser, loginUser, getUserById
  - `favorite.service.ts` — addFavorite, removeFavorite, getFavorites
  - `upload.service.ts` — image validation and server-mediated R2 upload
  - `service.service.ts` — public service queries and owner updates
- [x] Express route handlers (translated from Next.js Route Handlers):
  - `auth.ts` — register, login, logout, me
  - `items.ts` — CRUD
  - `categories.ts` — list
  - `favorites.ts` — get/add/remove
  - `uploads.ts` — authenticated image upload
  - `users.ts` — profile
  - `services.ts` — public service routes and assigned-owner editor
- [x] `requireAuth` Express middleware (JWT cookie validation)
- [x] Listing-limit guard in `checkListingLimit()`
- [x] Contact-gating in `getItemById()` (hides phone/email for unauthenticated viewers)
- [x] CORS configured (allows `http://localhost:3000` + credentials)
- [x] `/api/*` proxy in `next.config.ts` (frontend → backend, zero URL changes)

---

## Phase 4 — Stylize (Frontend) ✅
- [x] Design system: minimalist OfferUp-inspired, light theme, olive accent `#82AC18` with navy hover/border `#112F4B`
- [x] Global CSS tokens in `globals.css` (Inter font, CSS variables)
- [x] Layout components:
  - `Navbar.tsx` — logo, search, auth buttons
  - `CategoryBar.tsx` — underline-tab navigation
  - `AuthProvider.tsx` — React context
- [x] Feature components:
  - `ListingCard.tsx` — image, price, title, meta, favorite toggle
  - `ListingActions.tsx` — contact gate / save / edit
  - `ImageUploader.tsx` — drag-drop → backend → R2
- [x] Pages:
  - `/` Feed — categories from API, listing grid
  - `/listings/new` — full create form with image upload
  - `/listings/[id]` — detail, seller card, contact gate
  - `/users/[id]` — user profile + active listings
  - `/favorites` — saved items (client-side)
  - `/auth/login` + `/auth/register`
  - `/auth/forgot-password` + `/auth/reset-password`
  - `not-found.tsx` — 404
- [x] Mobile-first responsive layout
- [x] Full Spanish localization (es-MX) — all UI text, alerts, placeholders
- [x] Category names in Spanish in DB (Electrónica, Muebles, Ropa, etc.)
- [x] Email verification trust badge on user profiles and listing seller cards
- [x] User follow button plus `Seguidores` / `Siguiendo` counts on profiles
- [x] Resend-backed password recovery with hashed, expiring, single-use tokens
- [x] Services section:
  - `/services` public list/detail page
  - `/services/manage` assigned-owner editor
  - public profile card for users with an active service profile
  - provider-managed logo plus project images
  - owner-only `Editar` action from the public profile
  - `Llamame` and `WhatsApp` contact actions
  - one service profile per account

---

## Architecture Refactor ✅ (2026-04-09)
- [x] Separated frontend and backend into independent projects
- [x] `frontend/` — pure Next.js UI, zero DB/server imports
- [x] `backend/` — standalone Express API, zero Next.js imports
- [x] Server Component pages updated to use `fetch()` instead of Drizzle directly
- [x] R2 credentials verified end-to-end

---

## Review Hardening ✅ (2026-06-12)
- [x] Restored lint/typecheck baseline
- [x] Verified project files are valid UTF-8 and added `.editorconfig`
- [x] Implemented `?q=` search against item title + description
- [x] Added server-backed session recovery with `GET /api/auth/me`
- [x] Hardened favorite mutation rollback and request validation
- [x] Enforced image type + 5 MB upload limit on client and server
- [x] Replaced UUID-only feed cursor with opaque `{ createdAt, id }` cursor
- [x] Added feed cursor index migration
- [x] Added backend `npm test` smoke/unit suite

---

## Security Fixes — 2026-10-02 ✅
- [x] Revoke all existing sessions after password reset using a DB session version
- [x] Enforce active-account validation on every protected/optional authenticated request
- [x] Enforce listing limits on reactivation and category changes, including concurrent requests
- [x] Apply session-version and listing-limit guard migrations to the configured database
- [x] Add opt-in integration regressions with fixture cleanup
- [x] Verify backend build, 13 unit tests, and 3 integration tests
- [x] Record the ordered fixes, migrations, evidence, and remaining findings in `progress.md`
- [ ] Deploy the updated API and repeat production smoke checks

Detailed change history: [October 2 security fixes](progress.md#2026-10-02--security-and-listing-limit-fixes).

---

## Phase 5 — Deployment (In Progress)

- [x] Deploy `backend/` to Render
- [x] Deploy `frontend/` to Vercel
- [x] Set core environment variables in both platforms
- [x] Replace direct browser-to-R2 PUT uploads with backend-mediated uploads
- [ ] Redeploy the latest `main` commit on Render and Vercel
- [ ] Run the final services and image-upload smoke test in production

---

## Backlog (post-MVP)
- [ ] Admin/internal screen or script to assign service profiles to approved providers
- [ ] Automate monthly service fees when payment flow is ready
- [ ] Listing edit page (`/listings/[id]/edit`)
- [ ] Cursor-based pagination UI on feed (backend returns `nextCursor`)
- [x] Confirm profile avatar uses `next/image` (already implemented)
- [ ] Return empty feed results for unknown category slugs
- [ ] Exclude deleted listings from favorites and remove unsaved cards immediately
- [ ] Initialize feed/detail favorite hearts from persisted saved state
- [ ] Add listing photo-thumbnail selection
- [ ] ~~Chat / WebSockets~~ — not in MVP
- [ ] ~~Notifications~~ — not in MVP
- [ ] ~~Payments / Stripe~~ — not in MVP
- [ ] ~~React Native app~~ — not in MVP
