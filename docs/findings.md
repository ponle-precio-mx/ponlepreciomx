# Findings — Competitive Research + Technical Decisions

_Last updated: 2026-11-03_

---

## Reference Platforms Studied
- **OfferUp** — local buy/sell app, mobile-first, minimalist UI
- **Facebook Marketplace** — social-graph powered discovery, category filters

---

## UI / UX Patterns Adopted

### Feed Design (from OfferUp)
- Image-dominant card grid (square images, no aspect ratio distortion)
- Each card: photo → bold price → single-line title → muted location + time
- Centered category filter bar at top with underline-tab active state; it keeps horizontal scrolling on narrow screens
- No card borders — white space creates separation
- "Post a listing" prominent CTA in header

### Listing Detail (from OfferUp mobile)
- Full-width hero image at top
- Bold price below image
- Seller card with avatar, name, member-since year
- Contact info gated behind authentication
- Save (favorite) button always visible

### Design System Applied
| Token | Value |
|-------|-------|
| Background | `#f7f7f7` |
| Surface | `#ffffff` |
| Accent | `#82AC18` (olive green) |
| Accent hover / border | `#112F4B` (deep navy) |
| Text primary | `#1a1a1a` |
| Text muted | `#9ca3af` |
| Font | Inter (Google Fonts) |
| Border radius | 8px cards, 24px pills |

---

## Contact Gating Rule (MVP decision)
- Seller phone/email visible **only to authenticated users**
- Guests see: "Inicia sesión para ver los datos de contacto del vendedor"
- Enforced at API level in `getItemById(id, viewerId?)` — server never sends contact for `viewerId = null`
- No in-app messaging in MVP

---

## Trust and Social Signals
- Email verification is a **trust badge only**; it does not gate registration, login, listing creation, or contact access.
- Email verification uses Resend and stores only hashed one-time tokens in `user_verification_tokens`.
- `phone_verified_at` and `verification_type = phone` are reserved so phone verification can be added later without changing the overall model.
- User follows are directed rows in `user_follows`; profile pages show `Seguidores` and `Siguiendo`.
- Following is a profile/social signal only for now and does not affect feed ranking.

### Password Recovery
- Recovery only accepts the email already registered to the account.
- The request endpoint uses the same response for existing and unknown emails to reduce account enumeration.
- Reset links expire after 30 minutes, are stored as SHA-256 hashes, and become unusable after a successful reset.
- A successful reset consumes all outstanding reset tokens, clears the current browser cookie, and increments `users.session_version` atomically with the password hash to revoke every previous session.
- Protected APIs and optional authentication load the current account, require `is_active`, and compare the JWT session version with the database. Missing legacy versions mean zero, so old cookies are revoked on the first reset.
- Resend configuration is required for delivery, but missing email variables do not affect ordinary login or registration.
- The project uses Drizzle's `neon-http` driver, so one-time token flows use conditional claim updates rather than the unsupported `db.transaction()` API.

### Services Marketplace
- The `/services` entry page uses a responsive text-only specialty grid based on the supplied `designguidelines/servicesmainpage` desktop/mobile references. Its catalog follows `Los 30 servicios más solicitados en Sonora y México.docx`: 31 named entries plus `Otros`. The source title says “30”; all listed entries were retained. A click opens the category-filtered provider list/detail view; free-text search opens results directly. Unlisted provider specialties are grouped under `Otros`.
- The same locally defined three-banner carousel appears below the home category bar and below the services navbar. It has manual controls, automatic rotation, and reduced-motion support. Paid advertising inventory and management are not implemented.
- Services are modeled separately from item listings because providers have profile-style information, service categories, project photos, and direct contact actions.
- Administrators assign permanent business profiles through `/admin`. A separate `service_publications` row holds the paid announcement and its expiration; deleting an expired announcement preserves the profile and account.
- Unique indexes enforce one business profile per account and one retained publication per profile. Payments are recorded manually; collection is not automated.
- Public service details use `Llamame` and `WhatsApp` actions instead of quote requests.
- Providers manage a service-specific logo and project images; the account avatar is the logo fallback.
- Owners can open `/services/manage` from the service card on their own public profile.

---

## Listing Limit Rules
| Category       | Free Listings | Logic |
|----------------|--------------|-------|
| Most categories | Unlimited | `hasLimit = false` |
| All vehicles    | None without approval | Individual authorization or category capacity with expiry |
| Real estate sale/rental | None without approval | Individual authorization or category capacity with expiry |
| All services | None without approval | Assigned business profile plus approved paid publication |

Migration `0010` replaces the old one-free-listing policy. General articles are unlimited. Paid listings without available category access are created as `pending`. Category capacity counts active publications linked to that grant; individually approved publications do not consume that capacity. Service preflight checks and user-row locks in SQL protect activation, category changes, and concurrent slot acquisition.

Expiration immediately excludes paid announcements from feeds, details, saved listings and public profiles. Renewal within seven 24-hour days restores retained active announcements automatically; sold or voluntarily withdrawn announcements retain their status. At the grace boundary, owner queries stop returning the announcement and maintenance physically deletes its database rows. Accounts, business profiles and free articles remain intact. R2 object garbage collection is not implemented.

Migrations `0009`/`0010` were applied to the configured database on 2026-10-03 after explicit authorization. Five live integration tests passed. The current application code still needs publishing/deployment and the administrative browser flow needs visual review. See [administrative operations](admin_operations.md).

---

## Stack Decisions (Final as of 2026-04-09)

| Concern | Choice | Reason |
|---------|--------|--------|
| Frontend framework | Next.js 15.3.9 (App Router) | SSR + ISR + Server Components |
| Backend framework | Express 5 | Minimal, well-understood, TypeScript-friendly |
| ORM | Drizzle ORM | Type-safe, zero overhead, TS-first, great DX |
| Database | Neon PostgreSQL | Serverless, branching, Vercel-friendly |
| Auth | Custom JWT + bcryptjs | Full control, httpOnly cookie, no vendor lock-in |
| Storage | Cloudflare R2 | S3-compatible object storage with public image URLs |
| Validation | Zod | Runtime + compile-time, used in both backend layers |
| CSS | Vanilla CSS (custom design system) | Maximum control, no Tailwind overhead |
| Monorepo structure | `frontend/` + `backend/` as separate Node projects | Clean separation of concerns |
| Deployment target | Frontend → Vercel, Backend → Render | Current production topology |

---

## Key Technical Findings

### Why we separated frontend and backend
Originally the project was a Next.js monolith with API routes colocated in `app/api/`. This was separated because:
1. Server deps (Drizzle, bcrypt, AWS SDK) bloat the frontend bundle
2. Next.js Server Components querying DB directly tight-couples layers
3. A standalone Express backend is independently deployable and scalable
4. Express gives more control over CORS, cookies, middleware ordering

### The API Proxy technique
`next.config.ts` rewrites `/api/*` → `http://localhost:4000/api/*`, so:
- All `fetch('/api/...')` calls in browser code (hooks, client components) work unchanged
- Server Components use `fetch(process.env.BACKEND_URL + '/api/...')` for direct server-to-server calls
- Zero duplication — one URL pattern for both execution environments

### R2 Image Upload flow (browser-direct)
Images are uploaded through the Express server:
```
Browser validates file type + size
Browser → POST /api/uploads with raw image body
Express authenticates and validates type + 5 MB limit
Express → R2 using server-only credentials
Browser stores returned publicUrl in the listing or service form
```
This removes browser-to-R2 CORS and presigned-request compatibility problems. The tradeoff is that image bytes pass through the backend.

### Feed search and cursor pagination
- `GET /api/items?q=` searches `items.title` and `items.description` with PostgreSQL `ILIKE`.
- Feed ordering is `created_at DESC, id DESC`.
- `nextCursor` is an opaque base64url JSON payload containing `{ createdAt, id }`.
- The database has `idx_items_feed_cursor` on `(status, created_at, id)` for the active-feed query shape.
- UUID-only cursors were avoided because UUID order does not match feed order.
- **2026-10-03:** The feed now consumes `nextCursor` with `Cargar más`, preserving search/category filters and appending unique IDs in response order. Failed loads retain cards/cursor for retry; filter changes reset pagination and abort pending requests. The navbar also preserves the selected feed category when searching.
- Five frontend tests cover query encoding, overlapping pages, response validation, retries, and exhaustion. A local integration regression verifies 27 tied-timestamp listings across the Next API proxy, both filters, stable ordering, SSR cards/button, empty results, cursor replay, and a full terminal batch followed by an empty page. Fixtures are removed after the test.
- Browser click/visual checks remain pending: no browser is connected. Frontend tests use Node's native TypeScript stripping (`npm test`, Node 22.6+; verified on Node 24.21).

### Lucide-react in Server Components
Lucide icons cannot be imported in React Server Components — they require a Client Manifest.
Rule: icons only in `"use client"` files. Server Components use emoji or `<span>` alternatives.

### JWT cookie strategy
- Stored as `httpOnly; sameSite=lax` cookie → immune to XSS
- `sameSite=lax` allows cookie on top-level navigations (form submits, link clicks)
- `secure` flag enabled in production only
- 7-day expiry, no refresh token in MVP (acceptable for local marketplace)
- Frontend `AuthProvider` verifies `/api/auth/me` on load and only persists the current user after server verification.

### Testing strategy
- Backend uses Node's built-in `node:test` runner through the existing `tsx` dev dependency.
- Current smoke/unit coverage checks auth token roundtrip, Zod validators, upload guardrails, and feed cursor helpers.
- Frontend has TypeScript/ESLint checks plus HTTP checks of private server-rendered pages. Browser click/visual E2E coverage remains a deployment-phase item.
- `npm run test:integration` runs opt-in security regressions against an already running local API and the configured Neon database. It creates disposable accounts/categories/listings/token fixtures and removes them in `finally`. Coverage includes legacy-cookie revocation, inactive/deleted accounts, contact gating, category moves, zero slots, and concurrent API/database writes. Token fixtures test consumption without asserting email delivery.
- Listing management also exercises the local frontend's private server-rendered pages, redirects, field/photo prefilling, category edits, active/sold/draft transitions, owner isolation, deletion, and rollback after a deliberate storage rejection. Run both local servers; `TEST_FRONTEND_URL` defaults to `http://localhost:3000`, while `TEST_API_URL` defaults to port 4000. Temporary R2 uploads are deleted during cleanup. HTTP/SSR coverage does not assert browser clicks or visual layout.

### Owner Listing Editor — 2026-10-02

- Sold and draft listings need private owner queries because public details intentionally return only active items. `GET /api/items/mine` and `GET /api/items/:id/manage` provide that access with current session/ownership enforcement and no caching.
- `Mis anuncios` keeps sold/draft records reachable for edits and reactivation. The existing listing detail edit link now points to an implemented page.
- Drizzle's installed Neon HTTP driver supports `db.batch()` via a non-interactive Neon transaction even though `db.transaction()` is unsupported. The editor uses this for atomic field/photo replacement; an integration test proves rollback when the image insert violates a storage constraint.

---

## Performance Notes
- **Feed listings**: `{ cache: 'no-store' }` so owner edits, sold status, reactivation, and deletion appear on the next feed request. Categories retain their 1h cache.
- **Categories**: `{ next: { revalidate: 3600 } }` — 1h cache (rarely change)
- **Listing detail**: `{ cache: 'no-store' }` — always fresh (view count increments)
- **Images**: `next/image` with R2 CDN as origin, automatic WebP conversion
- **DB**: Neon serverless pool, opaque `{ createdAt, id }` cursor pagination in `getItems()` (no OFFSET)
