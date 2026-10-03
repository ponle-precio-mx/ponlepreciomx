# Findings — Competitive Research + Technical Decisions

_Last updated: 2026-10-02_

---

## Reference Platforms Studied
- **OfferUp** — local buy/sell app, mobile-first, minimalist UI
- **Facebook Marketplace** — social-graph powered discovery, category filters

---

## UI / UX Patterns Adopted

### Feed Design (from OfferUp)
- Image-dominant card grid (square images, no aspect ratio distortion)
- Each card: photo → bold price → single-line title → muted location + time
- Category filter bar at top with underline-tab active state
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
- Services are modeled separately from item listings because providers have profile-style information, service categories, project photos, and direct contact actions.
- Service profiles are manually assigned by the platform team for now; this supports the planned monthly services fee without adding payment automation yet.
- A unique `service_profiles.user_id` index enforces one service per account.
- Public service details use `Llamame` and `WhatsApp` actions instead of quote requests.
- Providers manage a service-specific logo and project images; the account avatar is the logo fallback.
- Owners can open `/services/manage` from the service card on their own public profile.

---

## Listing Limit Rules
| Category       | Free Listings | Logic |
|----------------|--------------|-------|
| Most categories | Unlimited | `hasLimit = false` |
| Vehículos       | 1          | `hasLimit = true, freeLimit = 1` |
| Bienes Raíces   | 1          | `hasLimit = true, freeLimit = 1` |

The service preflight checks creation, reactivation, and active category changes. A committed SQL trigger serializes slot acquisition per user and rechecks the active count under `READ COMMITTED`, closing concurrent-write bypasses. Editing an existing active listing does not consume another slot; a zero free limit blocks activation.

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
- Frontend currently relies on TypeScript + ESLint; browser/E2E coverage remains a deployment-phase item.
- `npm run test:integration` runs opt-in security regressions against an already running local API and the configured Neon database. It creates disposable accounts/categories/listings/token fixtures and removes them in `finally`. Coverage includes legacy-cookie revocation, inactive/deleted accounts, contact gating, category moves, zero slots, and concurrent API/database writes. Token fixtures test consumption without asserting email delivery.

---

## Performance Notes
- **Feed**: `fetch()` with `{ next: { revalidate: 60 } }` — ISR on Next.js
- **Categories**: `{ next: { revalidate: 3600 } }` — 1h cache (rarely change)
- **Listing detail**: `{ cache: 'no-store' }` — always fresh (view count increments)
- **Images**: `next/image` with R2 CDN as origin, automatic WebP conversion
- **DB**: Neon serverless pool, opaque `{ createdAt, id }` cursor pagination in `getItems()` (no OFFSET)
