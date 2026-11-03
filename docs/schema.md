# Schema — Database Reference

> Implementation source of truth: `backend/db/schema.ts` and committed SQL migrations. Current code defines 11 tables and 6 enums. Migrations `0009` and `0010` were applied to the configured database on 2026-10-03 after explicit authorization.

---

## Entity Relationship Diagram

```
users
  ├── items (one user → many items)
  │     ├── item_images (one item → many images)
  │     └── favorites (many users ↔ many items)
  ├── user_verification_tokens (one user → many verification attempts)
  ├── user_follows.follower_id (users this account follows)
  ├── user_follows.following_id (users following this account)
  ├── category_accesses (one grant per user/category)
  ├── service_profiles (zero or one permanent business profile)
  │     └── service_publications (zero or one retained paid announcement)
  ├── admin_audit_logs (actor / target references)
  └── favorites
categories
  └── items (one category → many items)
```

---

## Table Definitions

### `users`

| Column       | Type         | Constraints                      | Notes                         |
|-------------|-------------|----------------------------------|-------------------------------|
| id           | uuid         | PRIMARY KEY, DEFAULT gen_random  | Internal identifier           |
| name         | varchar(100) | NOT NULL                         | Display name                  |
| email        | varchar(255) | NOT NULL, UNIQUE                 | Login identifier              |
| password_hash| text         | NOT NULL                         | bcrypt hash (12 rounds)       |
| session_version | integer   | NOT NULL, DEFAULT 0              | JWT version; incremented atomically on password reset |
| phone        | varchar(20)  | NULLABLE                         | Hidden from guests (gated)    |
| email_verified_at | timestamp | NULLABLE                       | Trust badge; does not gate posting |
| phone_verified_at | timestamp | NULLABLE                       | Reserved for future phone verification |
| avatar_url   | text         | NULLABLE                         | Profile picture (R2 URL)      |
| role         | enum         | NOT NULL, DEFAULT 'user'         | 'user' | 'admin'               |
| is_active    | boolean      | NOT NULL, DEFAULT true           | Soft-disable account          |
| created_at   | timestamp    | NOT NULL, DEFAULT now()          |                               |
| updated_at   | timestamp    | NOT NULL, DEFAULT now()          |                               |

---

### `user_verification_tokens`

Generic one-time challenges used for email verification and password recovery; `type = phone` remains reserved for future phone verification.

| Column       | Type         | Constraints                        | Notes                         |
|-------------|--------------|------------------------------------|-------------------------------|
| id          | uuid         | PRIMARY KEY, DEFAULT gen_random    |                               |
| user_id     | uuid         | NOT NULL, FK → users.id ON DELETE CASCADE |                       |
| type        | enum         | `email` \| `phone` \| `password_reset` | Token purpose             |
| target      | varchar(255) | NOT NULL                           | Registered email or future phone target |
| token_hash  | text         | NOT NULL                           | SHA-256 hash; raw token is never stored |
| expires_at  | timestamp    | NOT NULL                           | Verification: 1 hour; reset: 30 minutes |
| consumed_at | timestamp    | NULLABLE                           | Set after successful confirmation |
| attempts    | integer      | NOT NULL, DEFAULT 0                | Reserved for code-based verification |
| created_at  | timestamp    | NOT NULL, DEFAULT now()            |                               |

**Indexes:**
- `idx_user_verification_tokens_user_type` on `(user_id, type)`
- `idx_user_verification_tokens_expires_at` on `(expires_at)`

---

### `categories`

| Column       | Type         | Constraints                      | Notes                         |
|-------------|-------------|----------------------------------|-------------------------------|
| id           | uuid         | PRIMARY KEY, DEFAULT gen_random  |                               |
| name         | varchar(100) | NOT NULL, UNIQUE                 | e.g., "Vehículos", "Electrónica" |
| slug         | varchar(100) | NOT NULL, UNIQUE                 | URL-safe: "vehicles"          |
| icon         | varchar(50)  | NULLABLE                         | Emoji or icon name            |
| has_limit    | boolean      | NOT NULL, DEFAULT false          | Whether this cat has a limit  |
| free_limit   | integer      | NULLABLE                         | Max free listings (if limited)|
| created_at   | timestamp    | NOT NULL, DEFAULT now()          |                               |

**Seed Data (MVP):**
| name          | slug         | icon | has_limit | free_limit |
|---------------|--------------|------|-----------|------------|
| Electrónica   | electronics  | 📱   | false     | null       |
| Muebles       | furniture    | 🛋️   | false     | null       |
| Ropa          | clothing     | 👗   | false     | null       |
| Vehículos     | vehicles     | 🚗   | true      | 0          |
| Bienes Raíces | real-estate  | 🏠   | true      | 0          |
| Deportes      | sports       | ⚽   | false     | null       |
| Juguetes      | toys         | 🧸   | false     | null       |
| Libros        | books        | 📚   | false     | null       |
| Herramientas  | tools        | 🔧   | false     | null       |
| Otros         | other        | 📦   | false     | null       |

---

### `items`

| Column       | Type           | Constraints                        | Notes                              |
|-------------|---------------|------------------------------------|------------------------------------|
| id           | uuid           | PRIMARY KEY, DEFAULT gen_random    |                                    |
| user_id      | uuid           | NOT NULL, FK → users.id ON DELETE CASCADE |                             |
| category_id  | uuid           | NOT NULL, FK → categories.id       |                                    |
| title        | varchar(150)   | NOT NULL                           | Listing title                      |
| description  | text           | NULLABLE                           | Full description                   |
| price        | numeric(10,2)  | NOT NULL                           | In MXN; 0 = "Make Offer" or "Free" |
| price_type   | enum           | NOT NULL, DEFAULT 'fixed'          | 'fixed' | 'negotiable' | 'free'  |
| condition    | enum           | NOT NULL                           | 'new' | 'like_new' | 'good' | 'fair' | 'poor' |
| status       | enum           | NOT NULL, DEFAULT 'active'         | 'active' / 'sold' / 'deleted' / 'draft' / 'pending' |
| publication_expires_at | timestamptz | NULLABLE | Paid publication deadline; NULL means unapproved |
| approval_paused | boolean | NOT NULL, DEFAULT false | Administrative pause, independent of owner status |
| category_access_id | uuid | NULLABLE, FK → category_accesses.id | NULL for individual authorization |
| location     | varchar(200)   | NULLABLE                           | City, State (not exact address)    |
| latitude     | numeric(9,6)   | NULLABLE                           | For future geo-search              |
| longitude    | numeric(9,6)   | NULLABLE                           | For future geo-search              |
| views        | integer        | NOT NULL, DEFAULT 0                | View counter (denormalized)        |
| created_at   | timestamp      | NOT NULL, DEFAULT now()            |                                    |
| updated_at   | timestamp      | NOT NULL, DEFAULT now()            |                                    |

**Indexes:**
- `idx_items_user_id` on (user_id)
- `idx_items_category_id` on (category_id)
- `idx_items_status` on (status)
- `idx_items_created_at` on (created_at DESC) — feed ordering
- `idx_items_feed_cursor` on (status, created_at, id) — active feed cursor pagination
- `idx_items_user_category` on (user_id, category_id) — for limit checks

---

### `item_images`

| Column       | Type         | Constraints                        | Notes                          |
|-------------|-------------|------------------------------------|---------------------------------|
| id           | uuid         | PRIMARY KEY, DEFAULT gen_random    |                                |
| item_id      | uuid         | NOT NULL, FK → items.id ON DELETE CASCADE |                         |
| url          | text         | NOT NULL                           | Full R2/CDN URL                |
| order        | integer      | NOT NULL, DEFAULT 0                | Display order (0 = primary)    |
| created_at   | timestamp    | NOT NULL, DEFAULT now()            |                                |

**Constraints:**
- Max 10 images per item (enforced in service, NOT db constraint)
- First image (order = 0) is the cover image shown in feed cards

**Indexes:**
- `idx_item_images_item_id` on (item_id)

---

### `favorites`

| Column       | Type         | Constraints                        | Notes                          |
|-------------|-------------|------------------------------------|---------------------------------|
| id           | uuid         | PRIMARY KEY, DEFAULT gen_random    |                                |
| user_id      | uuid         | NOT NULL, FK → users.id ON DELETE CASCADE |                         |
| item_id      | uuid         | NOT NULL, FK → items.id ON DELETE CASCADE |                         |
| created_at   | timestamp    | NOT NULL, DEFAULT now()            |                                |

**Constraints:**
- UNIQUE (user_id, item_id) — can't favorite same item twice

**Indexes:**
- `idx_favorites_user_id` on (user_id)
- `idx_favorites_item_id` on (item_id)
- `idx_favorites_user_item` UNIQUE on (user_id, item_id)

---

### `user_follows`

Directed user-to-user follow graph for profile follower/following counts.

| Column       | Type      | Constraints                        | Notes                         |
|-------------|-----------|------------------------------------|-------------------------------|
| id          | uuid      | PRIMARY KEY, DEFAULT gen_random    |                               |
| follower_id | uuid      | NOT NULL, FK → users.id ON DELETE CASCADE | User who follows       |
| following_id| uuid      | NOT NULL, FK → users.id ON DELETE CASCADE | User being followed    |
| created_at  | timestamp | NOT NULL, DEFAULT now()            |                               |

**Constraints / Indexes:**
- `idx_user_follows_follower_following` UNIQUE on `(follower_id, following_id)`
- `idx_user_follows_follower_id` on `(follower_id)`
- `idx_user_follows_following_id` on `(following_id)`
- Self-follow is rejected in the service layer.

---

### `service_profiles`

Permanent business profile assigned by administrators. One account has zero or one profile. The separate `service_publications` table controls public visibility and expiration; the legacy profile status and monthly fee fields no longer authorize an announcement.

| Column       | Type      | Constraints                        | Notes                         |
|-------------|-----------|------------------------------------|-------------------------------|
| id          | uuid      | PRIMARY KEY, DEFAULT gen_random    |                               |
| user_id     | uuid      | NOT NULL, FK -> users.id ON DELETE CASCADE | Service owner          |
| status      | enum      | NOT NULL, DEFAULT 'draft'          | 'draft' \| 'active' \| 'paused' |
| business_name | varchar(140) | NOT NULL                      | Public service name           |
| category    | varchar(120) | NOT NULL                         | Service specialty/category    |
| logo_url    | text      | NULLABLE                           | Provider-managed R2 logo/image URL |
| headline    | varchar(180) | NULLABLE                         | Short summary                 |
| description | text      | NULLABLE                           | Full service introduction     |
| skills      | text      | NULLABLE                           | Newline-separated skills      |
| project_image_urls | text | NULLABLE                         | Newline-separated R2 image URLs |
| starting_price | numeric(10,2) | NULLABLE                    | Public starting price         |
| pricing_unit | varchar(40) | NOT NULL, DEFAULT 'servicio'     | Example: call, hour, service  |
| phone       | varchar(20) | NULLABLE                         | Used by `Llamame` button      |
| whatsapp    | varchar(20) | NULLABLE                         | Used by WhatsApp button       |
| location    | varchar(200) | NULLABLE                        | Public city/state text        |
| years_in_business | integer | NULLABLE                       | Optional credibility detail   |
| response_time | varchar(120) | NULLABLE                      | Optional response detail      |
| rating_average | numeric(3,2) | NULLABLE                    | Manually maintained for now   |
| review_count | integer  | NOT NULL, DEFAULT 0                | Manually maintained for now   |
| top_review  | text      | NULLABLE                           | Featured review text          |
| is_top_pro  | boolean   | NOT NULL, DEFAULT false            | Public badge                  |
| in_high_demand | boolean | NOT NULL, DEFAULT false           | Public badge/list ranking     |
| monthly_fee_cents | integer | NULLABLE                       | Future billing metadata       |
| created_at  | timestamp | NOT NULL, DEFAULT now()            |                               |
| updated_at  | timestamp | NOT NULL, DEFAULT now()            |                               |

**Constraints / Indexes:**
- `idx_service_profiles_user_id` UNIQUE on `(user_id)`
- `idx_service_profiles_status` on `(status)`
- `idx_service_profiles_category` on `(category)`

---

## Administrative Publication Tables (2026-10-03)

| Table | Fields | Constraints / lifecycle |
|-------|--------|-------------------------|
| `category_accesses` | UUID id, user_id, category_id, integer quantity, timestamptz expires_at/updated_at, boolean paused | Unique user/category; positive quantity; FK user cascade, category restrict; capacity reduction below retained active usage rejected by SQL trigger |
| `service_publications` | UUID id/profile_id, service_status status, JSONB content, nullable timestamptz expires_at, timestamptz updated_at | Unique profile; profile FK cascade; publication expiry index; content snapshot is the current announcement |
| `admin_audit_logs` | UUID id/actor_id/target_user_id, varchar(80) action, JSONB details, timestamptz created_at | Actor FK SET NULL; target has no FK so deletion history survives; index target/created_at |

Migration `0010` implements `purge_expired_publications(uuid DEFAULT NULL)`: at `expiry + interval '7 days' <= NOW()`, delete paid item rows (photos/favorites cascade) and service publication rows, and record cleanup metadata. User accounts, service profiles and free items survive. Locks serialize renewal and cleanup. Public queries hide expired announcements immediately; owner queries exclude them after grace even before the next cleanup tick. Never-approved rows with NULL expiry are retained.

## Historical Drizzle Schema Excerpt (TypeScript)

This older excerpt is incomplete and is retained as background only. Use `backend/db/schema.ts` for current fields, tables, enum values and relations; use SQL migrations for triggers and cleanup functions.

```typescript
// /db/schema.ts

import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  numeric,
  timestamp,
  pgEnum,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// ─── Enums ───────────────────────────────────────────────────────────────────

export const userRoleEnum = pgEnum('user_role', ['user', 'admin']);

export const itemStatusEnum = pgEnum('item_status', [
  'active',
  'sold',
  'deleted',
  'draft',
]);

export const itemConditionEnum = pgEnum('item_condition', [
  'new',
  'like_new',
  'good',
  'fair',
  'poor',
]);

export const priceTypeEnum = pgEnum('price_type', [
  'fixed',
  'negotiable',
  'free',
]);

// ─── Tables ──────────────────────────────────────────────────────────────────

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  sessionVersion: integer('session_version').notNull().default(0),
  phone: varchar('phone', { length: 20 }),
  emailVerifiedAt: timestamp('email_verified_at'),
  phoneVerifiedAt: timestamp('phone_verified_at'),
  avatarUrl: text('avatar_url'),
  role: userRoleEnum('role').notNull().default('user'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const userVerificationTokens = pgTable('user_verification_tokens', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: verificationTypeEnum('type').notNull(),
  target: varchar('target', { length: 255 }).notNull(),
  tokenHash: text('token_hash').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  consumedAt: timestamp('consumed_at'),
  attempts: integer('attempts').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => ({
  userTypeIdx: index('idx_user_verification_tokens_user_type').on(t.userId, t.type),
  expiresAtIdx: index('idx_user_verification_tokens_expires_at').on(t.expiresAt),
}));

export const userFollows = pgTable('user_follows', {
  id: uuid('id').defaultRandom().primaryKey(),
  followerId: uuid('follower_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  followingId: uuid('following_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => ({
  followerFollowingIdx: uniqueIndex('idx_user_follows_follower_following').on(t.followerId, t.followingId),
  followerIdIdx: index('idx_user_follows_follower_id').on(t.followerId),
  followingIdIdx: index('idx_user_follows_following_id').on(t.followingId),
}));

export const categories = pgTable('categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  icon: varchar('icon', { length: 50 }),
  hasLimit: boolean('has_limit').notNull().default(false),
  freeLimit: integer('free_limit'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const items = pgTable(
  'items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id),
    title: varchar('title', { length: 150 }).notNull(),
    description: text('description'),
    price: numeric('price', { precision: 10, scale: 2 }).notNull(),
    priceType: priceTypeEnum('price_type').notNull().default('fixed'),
    condition: itemConditionEnum('condition').notNull(),
    status: itemStatusEnum('status').notNull().default('active'),
    location: varchar('location', { length: 200 }),
    latitude: numeric('latitude', { precision: 9, scale: 6 }),
    longitude: numeric('longitude', { precision: 9, scale: 6 }),
    views: integer('views').notNull().default(0),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index('idx_items_user_id').on(table.userId),
    categoryIdIdx: index('idx_items_category_id').on(table.categoryId),
    statusIdx: index('idx_items_status').on(table.status),
    createdAtIdx: index('idx_items_created_at').on(table.createdAt),
    feedCursorIdx: index('idx_items_feed_cursor').on(
      table.status,
      table.createdAt,
      table.id
    ),
    userCategoryIdx: index('idx_items_user_category').on(
      table.userId,
      table.categoryId
    ),
  })
);

export const itemImages = pgTable(
  'item_images',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    itemId: uuid('item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    order: integer('order').notNull().default(0),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => ({
    itemIdIdx: index('idx_item_images_item_id').on(table.itemId),
  })
);

export const favorites = pgTable(
  'favorites',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    itemId: uuid('item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => ({
    userItemIdx: uniqueIndex('idx_favorites_user_item').on(
      table.userId,
      table.itemId
    ),
    userIdIdx: index('idx_favorites_user_id').on(table.userId),
    itemIdIdx: index('idx_favorites_item_id').on(table.itemId),
  })
);

// ─── Relations ────────────────────────────────────────────────────────────────

export const usersRelations = relations(users, ({ many }) => ({
  items: many(items),
  favorites: many(favorites),
  verificationTokens: many(userVerificationTokens),
  following: many(userFollows, { relationName: 'following' }),
  followers: many(userFollows, { relationName: 'followers' }),
}));

export const userVerificationTokensRelations = relations(userVerificationTokens, ({ one }) => ({
  user: one(users, { fields: [userVerificationTokens.userId], references: [users.id] }),
}));

export const userFollowsRelations = relations(userFollows, ({ one }) => ({
  follower: one(users, {
    fields: [userFollows.followerId],
    references: [users.id],
    relationName: 'following',
  }),
  following: one(users, {
    fields: [userFollows.followingId],
    references: [users.id],
    relationName: 'followers',
  }),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  items: many(items),
}));

export const itemsRelations = relations(items, ({ one, many }) => ({
  user: one(users, { fields: [items.userId], references: [users.id] }),
  category: one(categories, {
    fields: [items.categoryId],
    references: [categories.id],
  }),
  images: many(itemImages),
  favorites: many(favorites),
}));

export const itemImagesRelations = relations(itemImages, ({ one }) => ({
  item: one(items, { fields: [itemImages.itemId], references: [items.id] }),
}));

export const favoritesRelations = relations(favorites, ({ one }) => ({
  user: one(users, { fields: [favorites.userId], references: [users.id] }),
  item: one(items, { fields: [favorites.itemId], references: [items.id] }),
}));

// ─── Type Exports ─────────────────────────────────────────────────────────────

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type UserVerificationToken = typeof userVerificationTokens.$inferSelect;
export type NewUserVerificationToken = typeof userVerificationTokens.$inferInsert;
export type UserFollow = typeof userFollows.$inferSelect;
export type NewUserFollow = typeof userFollows.$inferInsert;

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

export type Item = typeof items.$inferSelect;
export type NewItem = typeof items.$inferInsert;

export type ItemImage = typeof itemImages.$inferSelect;
export type NewItemImage = typeof itemImages.$inferInsert;

export type Favorite = typeof favorites.$inferSelect;
export type NewFavorite = typeof favorites.$inferInsert;
```

---

## Migration Strategy

Migrations `0007` and `0008` add `users.session_version` and the active listing-limit trigger. The custom trigger/function lives in committed SQL rather than the Drizzle table declaration. It serializes limited-category slot acquisition with a user-row lock and a fresh count under the application's default PostgreSQL `READ COMMITTED` isolation. It covers inserts, reactivation, and category/owner changes, including direct database writes. Existing rows are not deleted or rewritten by this guard.

`0009_flashy_giant_girl.sql` adds the administrative tables, paid item fields and pending enum. `0010_paid_publication_guard.sql` replaces the legacy free allowance with authorization/capacity guards and cleanup. Existing paid announcements remain stored but become hidden until approved; existing accounts and business profiles are preserved. Both migrations are recorded in the configured database's Drizzle history. See [activation runbook](admin_operations.md).

```bash
# Generate migration (loads backend/.env)
npm run db:generate

# Apply committed migrations
npm run db:migrate

# Inspect DB visually
npm run db:studio

# NEVER in production:
# npx drizzle-kit push  ← skips the committed migration workflow
```

---

## Seed Data Plan

```typescript
// /db/seed.ts
// Run once after first migration to populate categories

const seedCategories = [
  { name: 'Electrónica',   slug: 'electronics', icon: '📱', hasLimit: false },
  { name: 'Muebles',       slug: 'furniture',   icon: '🛋️', hasLimit: false },
  { name: 'Ropa',          slug: 'clothing',    icon: '👗', hasLimit: false },
  { name: 'Vehículos',     slug: 'vehicles',    icon: '🚗', hasLimit: true, freeLimit: 0 },
  { name: 'Bienes Raíces', slug: 'real-estate', icon: '🏠', hasLimit: true, freeLimit: 0 },
  { name: 'Deportes',      slug: 'sports',      icon: '⚽', hasLimit: false },
  { name: 'Juguetes',      slug: 'toys',        icon: '🧸', hasLimit: false },
  { name: 'Libros',        slug: 'books',       icon: '📚', hasLimit: false },
  { name: 'Herramientas',  slug: 'tools',       icon: '🔧', hasLimit: false },
  { name: 'Otros',         slug: 'other',       icon: '📦', hasLimit: false },
];
```
