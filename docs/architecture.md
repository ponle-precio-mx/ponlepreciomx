# Architecture — Marketplace Platform

_Last updated: 2026-11-03_

---

## System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                        Client (Browser)                      │
│            Next.js 15.3.9 App Router  (frontend/)            │
│         React pages · components · CSS · hooks               │
└────────────────────────┬────────────────────────────────────┘
                         │  /api/*  (proxied by next.config.ts rewrites)
┌────────────────────────▼────────────────────────────────────┐
│              Express 5 API Server  (backend/)                │
│           src/index.ts  →  port 4000                         │
│      Auth middleware │ CORS │ cookie-parser │ Zod validation  │
└──────┬─────────────────────────────────────┬────────────────┘
       │ Drizzle ORM                          │ AWS S3 client
┌──────▼──────────────┐              ┌────────▼──────────┐
│   Neon PostgreSQL    │              │  Cloudflare R2    │
│   (production DB)    │              │  (image storage)  │
└─────────────────────┘              └───────────────────┘
```

> **API Proxy**: The Next.js frontend rewrites `/api/*` to `${BACKEND_URL}/api/*`, falling back to `http://localhost:4000/api/*` locally.
> This means all `fetch('/api/...')` calls in pages/hooks work unchanged — no absolute URLs needed.

---

## Repository Structure

```
Marketplace/
├── backend/                     ← Express 5 + TypeScript API
│   ├── src/
│   │   ├── index.ts             ← App entry (port 4000), CORS, body-parser, routes
│   │   └── routes/
│   │       ├── auth.ts          ← POST /api/auth/{register,login,logout}, GET /api/auth/me
│   │       ├── items.ts         ← GET/POST /api/items, GET/PATCH/DELETE /api/items/:id
│   │       ├── categories.ts    ← GET /api/categories
│   │       ├── favorites.ts     ← GET/POST/DELETE /api/favorites
│   │       ├── uploads.ts       ← authenticated image upload to R2
│   │       ├── users.ts         ← profiles, verification, follow/unfollow
│   │       └── services.ts      ← public services + owner editor
│   ├── lib/
│   │   ├── auth.ts              ← JWT sign/verify, Express cookie helpers, requireAuth middleware
│   │   ├── feedCursor.ts        ← Opaque feed cursor encode/decode helpers
│   │   ├── r2.ts                ← S3Client (R2 endpoint), getPresignedUploadUrl()
│   │   └── validators.ts        ← Zod schemas (shared source of truth)
│   ├── services/
│   │   ├── item.service.ts      ← createItem, getItems, getItemById, updateItem, deleteItem
│   │   ├── user.service.ts      ← registerUser, loginUser, getUserById
│   │   ├── favorite.service.ts  ← addFavorite, removeFavorite, getFavorites
│   │   ├── upload.service.ts    ← validates and uploads images to R2
│   │   └── service.service.ts   ← service listing, detail, and owner updates
│   ├── db/
│   │   ├── index.ts             ← Drizzle client (Neon serverless)
│   │   ├── schema.ts            ← Source of truth for all tables
│   │   └── seed.ts              ← Seeds 10 Spanish categories
│   ├── db/migrations/           ← SQL migrations + Drizzle snapshots
│   ├── drizzle.config.ts
│   ├── tests/                   ← node:test smoke/unit tests
│   ├── package.json
│   ├── tsconfig.json
│   └── .env                     ← Server secrets (DATABASE_URL, JWT_SECRET, R2_*, PORT)
│
├── frontend/                    ← Next.js 15.3.9 UI — zero DB/server deps
│   ├── app/
│   │   ├── layout.tsx           ← Root layout, lang="es", AuthProvider
│   │   ├── page.tsx             ← Feed, centered category bar and promotional carousel
│   │   ├── not-found.tsx        ← 404 page
│   │   ├── globals.css          ← Design system tokens, minimalist light theme
│   │   ├── auth/
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   ├── listings/
│   │   │   ├── new/page.tsx     ← Create listing form + ImageUploader
│   │   │   ├── manage/page.tsx  ← Owner's active/sold/draft listings
│   │   │   ├── [id]/page.tsx    ← Public listing detail (active only)
│   │   │   └── [id]/edit/page.tsx ← Private owner editor
│   │   ├── users/
│   │   │   └── [id]/page.tsx   ← User profile (fetches /api/users/:id)
│   │   ├── services/
│   │   │   ├── page.tsx         ← Service category directory; filtered provider list/detail
│   │   │   └── manage/page.tsx  ← Assigned provider editor
│   │   └── favorites/page.tsx   ← Saved listings (client-side, /api/favorites)
│   ├── components/
│   │   ├── Navbar.tsx           ← Logo, search, auth buttons
│   │   ├── CategoryBar.tsx      ← Underline-tab category navigation
│   │   ├── PromoCarousel.tsx    ← Shared home/services promotional banners
│   │   ├── ListingCard.tsx      ← Card with image, price, title, favorite toggle
│   │   ├── ListingActions.tsx   ← Contact gate / favorite / edit buttons
│   │   ├── EditListingForm.tsx  ← Prefilled owner edit/status/delete controls
│   │   ├── ImageUploader.tsx    ← Drag-drop uploader through backend → R2
│   │   ├── EditServiceButton.tsx ← Owner-only service edit action
│   │   └── AuthProvider.tsx     ← React context for auth state
│   ├── hooks/
│   │   └── useAuth.ts           ← AuthContext consumer + provider logic
│   ├── lib/
│   │   ├── ownerApi.ts          ← Server-only session forwarding; no DB dependencies
│   │   ├── listings.ts          ← Client-safe owner listing types/status labels
│   │   ├── serviceCategories.ts ← Public specialty catalog from supplied document
│   │   └── utils.ts             ← formatPrice(), timeAgo() — client-safe only
│   ├── next.config.ts           ← /api/* rewrite → http://localhost:4000
│   ├── package.json             ← UI deps only (next, react, lucide-react, etc.)
│   └── .env.local               ← NEXT_PUBLIC_* + BACKEND_URL
│
└── docs/
    ├── architecture.md          ← This file
    ├── progress.md
    ├── schema.md
    ├── findings.md
    └── task_plan.md
```

---

## Layered Architecture (per request lifecycle)

```
Browser fetch('/api/items')
    → Next.js rewrite → Express POST http://localhost:4000/api/items
    → CORS + cookieParser middleware
    → requireAuth (reads httpOnly cookie, verifies JWT)
    → Zod parse(req.body)
    → service layer (item.service.ts)
        → paid authorization / available category capacity
        → db.insert(items)
        → db.insert(item_images)
    → res.status(201).json(item)
```

### Layer 1 — Routes (`backend/src/routes/`)
- Parse HTTP request
- Validate body with Zod
- Call service, return JSON
- Never contain business logic

### Layer 2 — Auth Middleware (`backend/lib/auth.ts`)
- `requireAuth` — reads `marketplace_token` httpOnly cookie, verifies JWT
- Loads the current DB account and rejects inactive, deleted, or revoked sessions
- Attaches `req.user = { id, email, role, sessionVersion }` to request
- Returns `401` if missing or expired

### Layer 3 — Services (`backend/services/`)
All business logic lives here. Never in routes.

```typescript
createItem(userId, data)         → limit check → insert item + images
getItemById(id, viewerId)        → conditional phone/email exposure
updateItem(userId, itemId, data) → ownership guard → update
deleteItem(userId, itemId)        → ownership guard → soft-delete
paid activation                → current authorization / category capacity check
```

### Layer 4 — Data Layer (`backend/db/`)
Drizzle ORM queries against Neon PostgreSQL. Custom SQL migrations provide the database listing-limit guard; ordinary request queries remain in the service layer.

---

## API Endpoint Map

| Method | Path                    | Auth | Description                          |
|--------|-------------------------|------|--------------------------------------|
| POST   | /api/auth/register      | No   | Register, sets JWT cookie            |
| POST   | /api/auth/login         | No   | Login, sets JWT cookie               |
| POST   | /api/auth/forgot-password | No | Request a password reset email       |
| POST   | /api/auth/reset-password | No  | Consume reset token and set password |
| POST   | /api/auth/logout        | No   | Clears JWT cookie                    |
| GET    | /api/auth/me            | No   | Verifies cookie + active DB user     |
| GET    | /api/categories         | No   | All categories (1h cache)            |
| GET    | /api/items              | No   | List/search items (q, filters, cursor) |
| POST   | /api/items              | Yes  | Create listing (limit enforced)      |
| GET    | /api/items/mine         | Yes  | Current owner's active/sold/draft listings; excludes deleted; no-store |
| GET    | /api/items/:id/manage   | Yes (owner) | Private editable fields and ordered photos, without incrementing views |
| GET    | /api/items/:id          | No   | Item detail (phone hidden if guest)  |
| PATCH  | /api/items/:id          | Yes (owner) | Update listing              |
| DELETE | /api/items/:id          | Yes (owner) | Soft-delete listing         |
| GET    | /api/favorites          | Yes  | User's saved listings                |
| POST   | /api/favorites          | Yes  | Save listing                         |
| DELETE | /api/favorites          | Yes  | Unsave listing                       |
| POST   | /api/uploads            | Yes  | Validate and upload image to R2      |
| GET    | /api/services           | No   | List current authorized service publications (q/category filters) |
| GET    | /api/services/:id       | No   | Current authorized service detail   |
| GET    | /api/services/me        | Yes  | Current user's assigned service profile |
| PATCH  | /api/services/me        | Yes  | Edit current user's assigned service profile |
| POST   | /api/users/me/email-verification/start | Yes | Send Resend email verification link |
| POST   | /api/users/email-verification/confirm | No | Confirm email verification token |
| GET    | /api/users/:id/follow-status | Yes | Whether current user follows profile |
| POST   | /api/users/:id/follow  | Yes  | Follow a user                       |
| DELETE | /api/users/:id/follow  | Yes  | Unfollow a user                     |
| GET    | /api/users/:id          | No   | User profile + active listings + trust badges + follow counts |

---

## Business Rules

### Contact Gating
```
GET /api/items/:id
  user = getCurrentUser(req)        // optional - no 401 on failure
  IF user IS NULL THEN
    return item WITHOUT phone/email
  ELSE
    return item WITH phone/email
  END
```

### Email Verification Trust Badge
```
POST /api/users/me/email-verification/start
  requireAuth
  IF users.email_verified_at IS NULL THEN
    create user_verification_tokens row with type = 'email'
    send Resend email containing /auth/verify-email?token=...
  END

POST /api/users/email-verification/confirm
  hash submitted token
  find unconsumed, unexpired email token
  set users.email_verified_at = now()
  set token.consumed_at = now()
```

Email verification is currently a trust badge only. It does not block login, posting listings, or contacting sellers. Public profile and listing seller payloads expose `emailVerified` / `phoneVerified` booleans, not raw contact values.

### Password Recovery
```
POST /api/auth/forgot-password
  validate email
  always return the same success message when the request is accepted
  IF an active account exists and no token was created in the last 5 minutes THEN
    create a password_reset token with a SHA-256 hash and 30-minute expiry
    send /auth/reset-password?token=... through Resend
  END

POST /api/auth/reset-password
  validate token and password (8-100 characters)
  find an unconsumed, unexpired password_reset token
  conditionally claim the token before changing credentials
  replace the bcrypt password hash
  increment users.session_version in the same update, revoking every existing session
  consume every outstanding password_reset token for that user
  clear the browser auth cookie
```

Raw recovery tokens are never stored. Token consumption uses conditional updates instead of `db.transaction()` because the configured Drizzle `neon-http` driver does not support the transaction API. Recovery depends on `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and the production `FRONTEND_URL`. Delivery failures are written to backend logs while the public response remains generic, and missing email configuration does not affect normal login or registration.

### User Follows
```
POST /api/users/:id/follow
  requireAuth
  reject self-follow
  insert (follower_id = req.user.id, following_id = :id)
  ignore duplicate follows via unique index

DELETE /api/users/:id/follow
  requireAuth
  delete matching follow row

GET /api/users/:id
  include followersCount and followingCount
```

Following is a profile trust/social feature only. It does not affect feed ranking yet.

### Services
```
GET /api/services
  require active owner + active service_publications + expires_at > database NOW()
  merge publication content with permanent profile; search publication content

PATCH /api/services/me
  requireAuth
  find service_profiles row assigned to req.user.id
  update profile and retained publication content atomically; never recreate an expired publication
```

Administrators assign one permanent service profile per user through `/admin`. Its separate paid publication requires explicit approval and expiration. After grace deletion, the provider submits a new announcement through `POST /api/services/me/publication`; the assigned profile remains. `POST /api/services/me/publication/withdraw` hides a retained announcement voluntarily. Manual payment references and amounts are audit metadata; payment collection is not automated. `/services` shows the shared promotional carousel immediately below the navbar, followed by 32 text-only specialty cards from the supplied Sonora/México document (31 named services and `Otros`). `?category=...` opens the filtered provider list and its existing detail pane; `Otros` includes providers whose specialty is outside the named catalog. Search with `?q=...` opens provider results directly. Public cards show `Llamame` and `WhatsApp` links.

The home feed displays the same `PromoCarousel.tsx` below its category bar. Its three current banners are in-house promotions with local links; arrows, dots and seven-second rotation are handled by the component, with hover/focus and reduced-motion pauses. Banner content is currently code-defined; there is no ad inventory API, campaign editor or third-party ad network.

Public profiles include only currently authorized service publications. Owners reach `/services/manage` through the navbar even while their announcement is hidden or deleted.

### Paid authorization (all vehicles and real estate sale/rental)
```
General articles: active, free and unlimited.
Paid creation: use an available category grant, otherwise create pending.
Paid activation: require current individual approval or category access with capacity.
Public read: active + current expiry + unpaused approval + active owner.
Expired: hidden immediately; retained seven days; then hard-delete announcement only.
```

### Ownership Guard

Migration `0010` replaces the `0008` guard: a user-row lock and database trigger serialize category capacity checks, including direct writes. Category changes invalidate the previous authorization. Individual approvals are independent of category capacity. Reducing capacity below retained active usage is rejected. Sold/draft/deleted publications do not occupy active capacity. Renewal within grace preserves sold/withdrawn status while restoring retained active announcements.

### Administrative Operations

`/admin` loads a protected overview and uses `/api/admin` routes for user search/detail/creation, explicit password setup links, individual paid listing authorization/pause, category capacity/expiry/pause, and service profile assignment/publication approval/pause. Every route checks the current active account and database role; mutation requests require JSON and a permitted origin. The UI records expiry, notes, optional manual payment amount/reference and per-customer audit history. It cannot elevate roles. The internal bootstrap command elevates an existing active account and revokes its old sessions.

`publication-maintenance.service.ts` calls the SQL cleanup function at startup and every 60 seconds while the API runs. The separate `publications:expire` command supports an external scheduler. The server performs a read-only schema check before listening; migrations `0009`/`0010` are now active in the configured database. See [operations and deployment status](admin_operations.md).

### Owner Listing Management

- `/listings/manage` lists retained active, sold, draft and pending listings. Visibility uses a server-calculated `isPublic` flag, not status alone; expired announcements disappear from owner queries after grace. The navbar exposes `Mis anuncios` even when listings are hidden.
- `/listings/[id]/edit` is a Server Component that forwards only the session cookie to the owner API with `cache: 'no-store'`. Guests/expired sessions redirect to login; missing/deleted/non-owned listings render 404 without exposing editable data.
- The editor prefills fields and ordered photos, allows photo removal/upload, updates category/price/condition/location, and saves `active`, `sold`, or `draft` status. Saving is blocked until pending uploads finish. Deletion requires explicit confirmation and returns to `Mis anuncios`.
- `getItemForManagement()` does not increment view counts. Public detail remains active-only. Deleted listings cannot be loaded or reactivated through PATCH.
- When replacing photos, PATCH requires 1–10 URLs. Fields and image replacement run together in Drizzle's supported `db.batch()` transaction for `neon-http`; a failed photo write rolls back the field update and photo deletion. Interactive `db.transaction()` remains unsupported.
- Removing a photo changes the listing's references; automatic deletion of unreferenced R2 objects is not part of this flow.
- Public feed listing queries use `cache: 'no-store'` so changes appear on the next request; category queries remain cached for 1h.
```
BEFORE updateItem / deleteItem:
  item = db.findOne(itemId)
  IF item.userId !== req.user.id THEN
    THROW 403 Forbidden
  END
```

### Feed Search + Pagination
```
GET /api/items?q=iphone&categorySlug=electronics&cursor=<opaque>
  q searches title + description with PostgreSQL ILIKE
  results order by created_at DESC, id DESC
  nextCursor encodes { createdAt, id } as base64url JSON
```

The cursor is intentionally opaque to the frontend. It matches the backend sort order and avoids unstable pagination caused by UUID-only cursors.

The server feed page preserves `{ items, nextCursor }` and passes the first page to `ListingFeed.tsx`. Its `Cargar más` button requests `/api/items` through the existing Next proxy with the same `q`/`categorySlug` and the returned cursor. `frontend/lib/feed.ts` builds queries, validates page responses, and merges cards by ID without changing their order. Changing filters or refreshing the server snapshot remounts the feed and aborts old requests; concurrent clicks are guarded. Search in the navbar preserves the current feed category, and category changes preserve the search.

Loading disables the button and announces progress. Failures preserve cards and the cursor for retry, including first-page failures. Requests time out after 20 seconds. A null cursor hides the button and shows exhaustion for populated feeds; an empty final batch also confirms exhaustion. The backend may return a cursor for a full final batch, requiring one last empty request. No API or database contract changed.

---

## Data Flow: Image Upload (R2)

```
1. User selects a file in `ImageUploader.tsx`.
2. Frontend validates type and size (JPEG/PNG/WebP/HEIC, max 5 MB).
3. Frontend sends the raw file to `POST /api/uploads` with its image content type.
4. Express authenticates the user and parses the request with a 5 MB raw-body limit.
5. `upload.service.ts` validates the file again and uploads it server-side to R2.
6. Backend returns `{ publicUrl, key }`; the frontend stores `publicUrl` in form state.
7. Listing forms save URLs in `item_images`; service forms save a logo URL and newline-separated project image URLs in `service_profiles`.
```

The backend-mediated upload avoids browser-to-R2 CORS and signed-URL inconsistencies. R2 credentials remain server-only.

---

## Auth Flow (JWT + httpOnly cookie)

```
Register / Login:
  POST body → bcrypt.hash / bcrypt.compare
  → SignJWT({ id, email, role, sessionVersion }, HS256, 7d)
  → res.cookie('marketplace_token', token, { httpOnly, sameSite:lax })

Protected request:
  cookie → requireAuth middleware
  → jwtVerify(token, JWT_SECRET)
  → load account, require is_active and matching session_version
  → req.user = { id, email, role, sessionVersion }

Session recovery:
  AuthProvider calls GET /api/auth/me on app load
  backend verifies JWT and fetches active user from DB
  sessionStorage is updated only after server verification

Logout:
  res.clearCookie('marketplace_token')
```

---

## UI Design System

- **Theme**: Minimalist light (OfferUp-inspired)
- **Background**: `#f7f7f7` base, `#ffffff` surfaces
- **Accent**: `#82AC18` (olive green) for CTAs, active states, logo
- **Accent hover/border**: `#112F4B` (deep navy)
- **Typography**: Inter (Google Fonts)
- **Language**: All UI text in Spanish (es-MX locale)
- **Category bar**: Underline tab navigation
- **Cards**: Square image, bold price, single-line title, no borders

---

## Environment Variables

### `backend/.env`
```
DATABASE_URL=postgresql://...@neon.tech/...
JWT_SECRET=...                    # 32+ chars
JWT_EXPIRES_IN=7d
R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=...
R2_PUBLIC_URL=https://pub-xxx.r2.dev
RESEND_API_KEY=re_xxxxxxxxx
RESEND_FROM_EMAIL=ProNSer <verify@yourdomain.com>
FRONTEND_URL=http://localhost:3000
PORT=4000
NODE_ENV=development
```

### `frontend/.env.local`
```
NEXT_PUBLIC_APP_URL=http://localhost:3000
BACKEND_URL=http://localhost:4000    # used by Server Components for direct fetch
NODE_ENV=development
```

---

## Running Locally

```bash
# Terminal 1 — API server
cd backend && npm run dev       # http://localhost:4000

# Backend checks
cd backend && npm test
cd backend && npx tsc --noEmit

# Integration regressions (local API + UI must both be running; API uses backend/.env DB)
cd backend && npm run test:integration

# Terminal 2 — UI
cd frontend && npm run dev      # http://localhost:3000

# Frontend checks
cd frontend && npm run lint
cd frontend && npx tsc --noEmit
```

All `/api/*` requests from the browser are proxied by Next.js to port 4000.
Server Components (SSR) call `BACKEND_URL/api/...` directly (server-to-server, no proxy needed).
