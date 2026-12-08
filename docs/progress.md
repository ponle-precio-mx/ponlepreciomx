# Progress Log — Marketplace

_Last updated: 2026-12-08_

## 2026-12-08 — Auth page branding

- Updated the login and registration page copy to use the Ponle Precio name consistently instead of the older Mercado wording.

## 2026-11-03 — Documentation alignment

- Updated architecture, findings, task plan, admin operations and the frontend README to describe the current shared carousel, 32-entry service directory, filtered provider flow and code-defined advertising content. The database schema reference did not need a change: these updates added no tables or columns.

## 2026-11-03 — Shared carousel on services

- Reused the home promotional carousel directly below the navbar on `/services`, before the category directory or filtered provider list. Both pages now share the same banners and carousel controls.

## 2026-11-03 — Service catalog from the supplied document

- Replaced the starter directory with every entry in `Los 30 servicios más solicitados en Sonora y México.docx`: 31 named specialties and `Otros` (32 cards in total). The title says “30”, but omitting an entry would contradict the supplied list. Existing custom provider categories appear under `Otros`; category names remain available as suggestions in the provider editor.

## 2026-11-03 — Service category directory

- Reworked `/services` into a text-only category directory based on the desktop/mobile `designguidelines/servicesmainpage` references. Selecting a category opens the existing provider list filtered to that specialty; search and selected-provider links still open the list/detail view. Empty specialties show an explicit no-providers message. Category matching ignores case and surrounding whitespace. Frontend production build and eight isolated PostgreSQL regressions passed; local HTTP checks confirmed directory/category routes and the empty state. The initial placeholder catalog was replaced by the supplied document in the entry above.

## 2026-11-03 — Promotional banner carousel

- Added a responsive promotional carousel immediately below the category bar on the home feed. Three editable in-house banners link to posting, services and vehicles; arrows and dots navigate manually, and automatic rotation pauses on hover/focus or reduced-motion preference. No advertising backend or external image service was added.

## 2026-11-03 — Category bar alignment

- Centered the category buttons within `.category-list` when they fit, while retaining horizontal scrolling on narrower screens.

---

## 2026-04-01 — Phase 0: Initialization ✅

- [x] Workspace explored
- [x] Research completed: OfferUp + Facebook Marketplace patterns studied
- [x] Stack finalized: Next.js, Express, Drizzle ORM, Neon, JWT, Cloudflare R2
- [x] All 5 `/docs` files created
- [x] Drizzle schema defined (11 tables and 6 enums; administrative migrations applied) — `backend/db/schema.ts` plus committed SQL are the implementation source of truth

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

## 2026-10-02 — New Workspace Verification

- Confirmed Node.js installation and installed both projects' locked dependencies.
- User restored `backend/.env` and `frontend/.env.local`; no secret values were recorded in documentation.
- Backend build/tests and frontend build, lint, and TypeScript checks passed.
- Confirmed Neon connectivity, expected columns across all eight tables, the frontend API proxy, and public page responses.
- Verified temporary R2 image upload, public access, and deletion. A bucket-level HEAD request returned 403, but the application's object upload/read path succeeded.
- Initial behavior audit: **47 HTTP/API checks passed and seven issues were reproduced**. Temporary accounts, dependent records, and images were removed.
- Browser interaction and responsive/visual behavior remain unverified because no browser was connected. Resend delivery remains unverified; token-consumption checks used database fixtures rather than inbox links.

---

## 2026-10-02 — Security and Listing-Limit Fixes

The fixes were implemented and verified in the requested order:

| Step | Previous behavior | Fix and resulting behavior | Main files |
|------|-------------------|----------------------------|------------|
| 1 — Session revocation | Password reset cleared only the requesting browser's cookie; older JWTs still worked. | Added `users.session_version`, included it in new JWTs, and incremented it atomically with the password hash on reset. Every authenticated request compares the JWT version to the database. Legacy cookies default to version zero and are revoked on the first reset. | `backend/lib/auth.ts`, `backend/services/session.service.ts`, `backend/services/password-reset.service.ts`, `backend/services/user.service.ts`, `backend/src/routes/auth.ts` |
| 2 — Inactive-account enforcement | `/api/auth/me` rejected inactive accounts, but their cookies still worked on protected routes and could reveal seller contacts. | Centralized account checks reject inactive/deleted accounts on protected routes and treat their optional authentication as a guest. Rejected protected-session cookies are cleared. | `backend/services/session.service.ts`, `backend/lib/auth.ts`, `backend/src/routes/auth.ts` |
| 3 — Listing-limit enforcement | Limits applied only before creation. Reactivation could exceed the limit, category edits were accepted but ignored, and simultaneous writes could compete for the same slot. | Check limits before reactivation and active category changes, persist category edits, exclude the edited listing from the count, and enforce zero-slot limits. A database trigger serializes slot acquisition and rejects concurrent over-limit writes. | `backend/services/item.service.ts`, `backend/lib/listingErrors.ts`, `backend/db/migrations/0008_listing_limit_guard.sql` |

### Database changes

- `0007_fair_triathlon.sql`: adds `users.session_version` with default zero.
- `0008_listing_limit_guard.sql`: adds the active listing-limit trigger/function, using a user-row lock under PostgreSQL `READ COMMITTED` isolation.
- Both migrations were applied to the database configured in `backend/.env` through `npm run db:migrate`. Existing user/listing rows were not deleted or rewritten.
- The updated backend must be deployed to enforce version/activity checks in the production API; the database migrations alone do not update that API.

### Validation and cleanup

- `npm run build`: passed in `backend/`.
- `npm test`: **13 unit tests passed**, including legacy/malformed JWT versions and wrapped database-limit errors.
- `npm run test:integration`: **3 integration tests passed**, covering old-session rejection/fresh login, inactive/deleted account access and contact gating, and listing limits under concurrent API/database writes.
- Integration tests live in `backend/tests/integration/security.test.ts`. Run them with a local API already running against the same configured database; `TEST_API_URL` defaults to `http://localhost:4000` and rejects remote targets.
- Temporary accounts, categories, listings, and token fixtures were removed in cleanup. No test email was sent.
- Final frontend proxy checks passed: `/api/categories` and `/` returned 200; guest `/api/auth/me` returned the expected 401. Git whitespace validation passed.
- Architecture, schema, findings, and task-plan documentation were updated with the resulting behavior.

### Remaining audit findings

- [ ] Unknown category slugs still return unrelated feed listings instead of an empty result.
- [ ] Deleted listings still appear in saved favorites.
- [x] Missing `/listings/[id]/edit` route — resolved in the owner-management work logged below.
- [x] Feed pagination UI implemented on 2026-10-03; see the entry below.
- [ ] Photo-thumbnail selection and persisted favorite-heart initialization remain unfinished.
- [ ] Deploy the updated backend to Render and verify production behavior.

---

## 2026-10-02 — Owner Listing Management

- Implemented `/listings/[id]/edit` with owner-only server loading, prefilled fields/photos, save notices/errors, and `Activo`, `Vendido`, and `Borrador` states.
- Added `/listings/manage` and navbar `Mis anuncios` access so sold/draft listings remain reachable for edits/reactivation.
- Added `GET /api/items/mine` and owner-only `GET /api/items/:id/manage`, both no-store. Owner loading does not increment listing views. Guests redirect to login; other accounts cannot access edit data.
- Category persistence and reactivation limits reuse the previously verified fixes. Failed category/activation saves preserve existing fields/photos.
- Public feed listing queries now bypass the previous 60-second data cache so sold/reactivated/deleted records are reflected on the next request; category caching remains unchanged.
- Added explicit deletion confirmation; soft-deleted listings disappear from owner management and cannot be edited/reactivated through PATCH.
- Extended `ImageUploader` with disabled/upload-state controls, keyboard activation, and numbered photo-removal labels. Editor saves wait for uploads to finish.
- Multi-file uploads wait for every request even if one fails and retain successful photos, preventing a partial failure from prematurely enabling save or losing uploaded references.
- Replacement photo validation now requires 1–10 photos. Fields/photo replacement use supported `db.batch()` transactions; a deliberate image storage failure verifies complete rollback.
- Validation: backend/frontend builds and frontend lint/type checks passed; **14 unit tests and 4 integration tests passed**. The integration suite also passed against the local production frontend (`next start`). New coverage in `backend/tests/integration/listing-management.test.ts` verifies API behavior and owner/guest/non-owner server-rendered pages. Temporary accounts, records, and uploaded image were removed.
- No new database migration was needed. Browser clicks/visual responsiveness remain unverified because no browser is connected. Uploads removed from a listing are not automatically garbage-collected from R2.
- The owner-management changes are local; publishing them to GitHub and verifying Render/Vercel deployments remain pending.

---

## 2026-10-03 — Feed “Cargar más”

- Preserved the first-page `nextCursor` and implemented `ListingFeed.tsx` to append subsequent API pages without duplicate listing IDs.
- Subsequent requests retain search/category filters. Category navigation preserves search; navbar search now preserves the selected feed category.
- Added disabled loading state, accessible progress/error messages, retry without losing existing cards/cursor, and explicit exhaustion. Initial request failures show retry rather than a false empty result.
- Filter changes/server refreshes reset pagination and abort older requests. Concurrent requests are guarded and requests have a 20-second timeout. Repeated non-advancing cursors are treated as retryable errors.
- Validation: frontend/backend builds and frontend lint/type checks passed; **5 frontend tests, 14 backend unit tests, and the new feed integration regression passed**. The integration test used the local production frontend (`next start`) and verified 27 tied-timestamp records, both filters, the Next API proxy, SSR cards/button, empty results, replay, and terminal empty-page handling. Its temporary account and all 30 fixture listings were removed.
- No migration or API contract change was required. Changes remain local; GitHub publishing and Render/Vercel deployment are pending. Browser clicks/visual layout remain unverified because no browser is connected.

---

## 2026-10-03 — Administrative panel and publication lifecycle (database activated; deployment pending)

- User clarified the commercial policy: general articles remain free; all vehicles, real estate sale/rental, and professional services require platform authorization. Expired publications must become hidden, remain recoverable for seven days, then be removed so their information must be entered again.
- Prepared backend administrative session/role checks, protected user search and account creation, explicit password-link requests, audit-log schema, and an internal bootstrap command for an existing active account. Session/login responses now include the current role. New accounts cannot receive a password or administrative role through this API.
- Completed the protected `/admin` UI and navbar entry for administrators: user search/registration, explicit setup-email action, publication approvals, category capacity/expiry, service profile assignment, pause/resume, manual payment metadata and audit history. No invitation email was sent.
- Confirmed hybrid authorization: individual paid publications, optionally category capacity with an expiry; general articles are free/unlimited. SQL guards serialize capacity acquisition and reject reducing capacity below retained active usage. Individually approved announcements do not consume category capacity.
- Added `category_accesses`, `admin_audit_logs`, `service_publications`, paid item fields and pending status. Service profiles and accounts survive expiry; only the separate paid announcement is disposable.
- Public feed/detail/profile/favorites queries hide expired or paused paid announcements immediately. Renewal during seven 24-hour days restores retained active publications, while sold/withdrawn status is preserved. At the grace boundary, owner queries exclude the announcement and database maintenance deletes its rows and dependent photos/favorites; free articles survive.
- Added automatic maintenance at startup/every 60 seconds while the API runs, and `npm run publications:expire` for an external scheduler. No R2 garbage collection or automatic payment collection was added.
- Added a read-only startup schema check: this version does not start against the old schema. Extracted the Express app factory for isolated HTTP tests. Updated the obsolete free-category quota integration regression to the new unlimited policy.
- Verified backend compilation, **18 compiled backend unit tests**, **8 isolated PostgreSQL tests** exercising committed migrations and real Express/Drizzle routes, **5 frontend tests**, and production frontend build including lint/type checks. Isolated fixtures never contact the configured database or send emails. PGlite uses one connection, so full multi-process locking verification remains a live-test requirement.
- Environment limitation: the `tsx` test runner fails at Windows `os.userInfo` (`uv_os_get_passwd` / ENOMEM). The same compiled unit tests pass through `node --test dist/tests/*.test.js`. Browser clicks and layout remain unverified because no browser is connected.
- Automatic approval review initially rejected migrations `0009`/`0010` because they change global rules and visibility without explicit authorization. User then explicitly authorized them. Preflight found the prior 9 migrations, no vehicle/real-estate listings, and an active regular account `juangarcia@prueba.com`. `npm run db:migrate` succeeded; Drizzle now records 11 migrations. Verified the new tables and cleanup function plus `free_limit = 0` for both paid categories.
- `admin:bootstrap` assigned `juangarcia@prueba.com` the `admin` role; a read-only follow-up verified the role and one bootstrap audit entry. Existing sessions were revoked; new login is required. Two legacy business profiles remain stored; their paid announcements need authorization before public display. No publication was manually deleted.
- Started local API/frontend with the new schema. **Five live integration tests passed** against the configured database and local servers: session reset, unlimited free articles/concurrency, inactive accounts, feed pagination and owner editing/upload. Temporary accounts, listings and R2 test image were cleaned. Backend deployment, browser review of `/admin`, and GitHub publishing remain pending.
- Updated architecture, findings, schema, task plan and this log; added the [activation/operations runbook](admin_operations.md).

---

## Current System Status


Deployment entries below record the existing topology. October 2 fixes/owner management and October 3 feed pagination are verified locally; current Render/Vercel behavior has not been reverified.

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
- [x] Listing editor (`/listings/[id]/edit`) and owner hub (`/listings/manage`) implemented and tested locally
- [x] Cursor-based pagination UI with load-more, preserved filters, deduplication, retry, and exhaustion
- [x] Profile avatar already uses `next/image` — confirmed during repository review; no new avatar code was needed
- [ ] Return an empty result for unknown category slugs
- [ ] Exclude deleted listings from favorites and keep the saved-list UI in sync after removal
- [ ] Enable listing photo-thumbnail selection and initialize favorite hearts from persisted state
- [x] Admin/internal flow implemented locally; migrations, selected administrator bootstrap and live regressions completed. UI browser review/deployment pending
- [ ] Future monthly service billing automation

---

## Risk Log — Updated

| Risk | Mitigation | Status |
|------|-----------|--------|
| Listing limit bypass | Service checks plus serialized database trigger for creation/reactivation/category changes | ✅ Implemented |
| Old sessions survive password reset | Atomic session-version increment plus per-request database version check | ✅ Verified locally; API deployment pending |
| Inactive accounts retain API/contact access | Central account activity check for protected and optional authentication | ✅ Verified locally; API deployment pending |
| Image upload abuse | Max 10 images, 5MB each (validated client-side and server-side) | ✅ Implemented |
| Phone number scraping | Auth gate: `getItemById` hides phone/email for guests | ✅ Implemented |
| Schema drift | `drizzle-kit generate + migrate` only — no `db.push` in prod | ✅ Policy set |
| Server/Client coupling | Frontend has zero DB/server imports | ✅ Enforced after separation |
| JWT in localStorage | JWT stored in httpOnly cookie (XSS safe) | ✅ Implemented |
| Stale client auth state | `AuthProvider` verifies `/api/auth/me` on load | ✅ Implemented |
