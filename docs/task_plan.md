# Task Plan — Marketplace

_Last updated: 2026-11-03_

---

## Phase 0 — Initialization ✅
- [x] Explore workspace structure
- [x] Create `/docs` directory and all 5 docs files
- [x] Define schema (`backend/db/schema.ts` and committed migrations are the implementation source of truth; `schema.md` is the reference)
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
  - `/` Feed — centered categories from API, shared promotional carousel, listing grid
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
  - `/services` text-only category directory (31 named specialties and `Otros`) followed by filtered provider list/detail
  - `/services/manage` assigned-owner editor
  - public profile card for users with an active, authorized service publication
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

## Owner Listing Management — 2026-10-02 ✅

- [x] Build owner-only `/listings/[id]/edit` with prefilled fields and photos
- [x] Add `/listings/manage` and navbar access for active/sold/draft listings
- [x] Add authenticated owner-list/detail API routes with no-store responses
- [x] Save fields, category, and photos; mark sold/draft or reactivate subject to limits
- [x] Confirm soft deletion and prevent editing/reactivating deleted records
- [x] Block saves during uploads and require 1–10 replacement photos
- [x] Save fields/photos atomically with the supported Neon HTTP batch transaction
- [x] Verify backend/frontend builds, frontend lint/type checks, 14 unit tests, and 4 integration tests
- [ ] Verify browser clicks/responsive layout and deploy the updated API/UI

---

## Backlog (post-MVP)
- [x] Administrative panel and internal bootstrap command implemented locally; database activated
- [ ] Automate monthly service fees when payment flow is ready
- [x] Listing edit page (`/listings/[id]/edit`) and owner management hub
- [x] Cursor-based pagination UI on feed: `Cargar más`, preserved filters, unique cards, loading/retry/exhaustion (2026-10-03)
- [x] Centered the feed category bar and added a reusable three-banner carousel on home and services (2026-11-03)
- [x] Added responsive `/services` specialty directory from the supplied Sonora/México document, with category links, `Otros`, and provider search (2026-11-03)
- [ ] Add configurable advertiser campaigns only if paid banner placement becomes a product requirement; current banners are in-house code content
- [x] Confirm profile avatar uses `next/image` (already implemented)
- [ ] Return empty feed results for unknown category slugs
- [ ] Exclude deleted listings from favorites and remove unsaved cards immediately
- [ ] Initialize feed/detail favorite hearts from persisted saved state
- [ ] Add listing photo-thumbnail selection
- [ ] ~~Chat / WebSockets~~ — not in MVP
- [ ] ~~Notifications~~ — not in MVP
- [ ] ~~Payments / Stripe~~ — not in MVP
- [ ] ~~React Native app~~ — not in MVP

## Administrative Authorization — 2026-10-03

- [x] Protected `/admin`: customer search/registration, individual approvals, category quantity/expiry, service profile assignment, renewal, pause, manual payment references and audit history
- [x] General articles free/unlimited; all vehicles, real estate sale/rental and services require approval
- [x] Immediate expiry hiding, automatic recovery during seven-day grace, deletion of paid announcement only after grace
- [x] Preserve accounts and business profiles; retain sold/withdrawn status on renewal
- [x] SQL capacity/concurrency guards, scheduled maintenance command and read-only startup schema check
- [x] Backend build, 18 compiled unit tests, 8 isolated PostgreSQL tests; frontend build/type/lint and 5 tests
- [x] Explicit approval received; migrations `0009`/`0010` applied and verified in configured database
- [x] Validated and promoted active `juangarcia@prueba.com`; prior sessions revoked
- [x] Restarted local applications and passed five live integration regressions
- [ ] Log in again as administrator and review admin UI in a connected browser
- [ ] Publish/deploy and configure an external cleanup schedule if the API host sleeps

Instructions and activation impact: [administrative operations](admin_operations.md).
