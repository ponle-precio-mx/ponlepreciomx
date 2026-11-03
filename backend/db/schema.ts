import {
  pgTable, uuid, varchar, text, boolean, integer,
  numeric, timestamp, pgEnum, uniqueIndex, index, jsonb,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const userRoleEnum = pgEnum('user_role', ['user', 'admin']);
export const itemStatusEnum = pgEnum('item_status', ['active', 'sold', 'deleted', 'draft', 'pending']);
export const itemConditionEnum = pgEnum('item_condition', ['new', 'like_new', 'good', 'fair', 'poor']);
export const priceTypeEnum = pgEnum('price_type', ['fixed', 'negotiable', 'free']);
export const verificationTypeEnum = pgEnum('verification_type', ['email', 'phone', 'password_reset']);
export const serviceStatusEnum = pgEnum('service_status', ['draft', 'active', 'paused']);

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

export const serviceProfiles = pgTable('service_profiles', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  status: serviceStatusEnum('status').notNull().default('draft'),
  businessName: varchar('business_name', { length: 140 }).notNull(),
  category: varchar('category', { length: 120 }).notNull(),
  logoUrl: text('logo_url'),
  headline: varchar('headline', { length: 180 }),
  description: text('description'),
  skills: text('skills'),
  projectImageUrls: text('project_image_urls'),
  startingPrice: numeric('starting_price', { precision: 10, scale: 2 }),
  pricingUnit: varchar('pricing_unit', { length: 40 }).notNull().default('servicio'),
  phone: varchar('phone', { length: 20 }),
  whatsapp: varchar('whatsapp', { length: 20 }),
  location: varchar('location', { length: 200 }),
  yearsInBusiness: integer('years_in_business'),
  responseTime: varchar('response_time', { length: 120 }),
  ratingAverage: numeric('rating_average', { precision: 3, scale: 2 }),
  reviewCount: integer('review_count').notNull().default(0),
  topReview: text('top_review'),
  isTopPro: boolean('is_top_pro').notNull().default(false),
  inHighDemand: boolean('in_high_demand').notNull().default(false),
  monthlyFeeCents: integer('monthly_fee_cents'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (t) => ({
  userIdIdx: uniqueIndex('idx_service_profiles_user_id').on(t.userId),
  statusIdx: index('idx_service_profiles_status').on(t.status),
  categoryIdx: index('idx_service_profiles_category').on(t.category),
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

export const adminAuditLogs = pgTable('admin_audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
  targetUserId: uuid('target_user_id'),
  action: varchar('action', { length: 80 }).notNull(),
  details: jsonb('details').$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  targetIdx: index('idx_admin_audit_target').on(t.targetUserId, t.createdAt),
}));

export const categoryAccesses = pgTable('category_accesses', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  categoryId: uuid('category_id').notNull().references(() => categories.id),
  quantity: integer('quantity').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  paused: boolean('paused').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({ userCategoryIdx: uniqueIndex('idx_category_access_user_category').on(t.userId, t.categoryId) }));

// A paid publication is disposable; its business profile survives expiration.
export const servicePublications = pgTable('service_publications', {
  id: uuid('id').defaultRandom().primaryKey(),
  profileId: uuid('profile_id').notNull().references(() => serviceProfiles.id, { onDelete: 'cascade' }),
  status: serviceStatusEnum('status').notNull().default('draft'),
  content: jsonb('content').$type<Record<string, unknown>>().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({ profileIdx: uniqueIndex('idx_service_publication_profile').on(t.profileId), expiryIdx: index('idx_service_publication_expiry').on(t.expiresAt) }));

export const items = pgTable('items', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  categoryId: uuid('category_id').notNull().references(() => categories.id),
  publicationExpiresAt: timestamp('publication_expires_at', { withTimezone: true }),
  approvalPaused: boolean('approval_paused').notNull().default(false),
  categoryAccessId: uuid('category_access_id').references(() => categoryAccesses.id),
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
}, (t) => ({
  userIdIdx: index('idx_items_user_id').on(t.userId),
  categoryIdIdx: index('idx_items_category_id').on(t.categoryId),
  statusIdx: index('idx_items_status').on(t.status),
  createdAtIdx: index('idx_items_created_at').on(t.createdAt),
  feedCursorIdx: index('idx_items_feed_cursor').on(t.status, t.createdAt, t.id),
  userCategoryIdx: index('idx_items_user_category').on(t.userId, t.categoryId),
  expiryIdx: index('idx_items_publication_expiry').on(t.publicationExpiresAt),
}));

export const itemImages = pgTable('item_images', {
  id: uuid('id').defaultRandom().primaryKey(),
  itemId: uuid('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  order: integer('order').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => ({
  itemIdIdx: index('idx_item_images_item_id').on(t.itemId),
}));

export const favorites = pgTable('favorites', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  itemId: uuid('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (t) => ({
  userItemIdx: uniqueIndex('idx_favorites_user_item').on(t.userId, t.itemId),
  userIdIdx: index('idx_favorites_user_id').on(t.userId),
  itemIdIdx: index('idx_favorites_item_id').on(t.itemId),
}));

export const usersRelations = relations(users, ({ many }) => ({
  items: many(items),
  favorites: many(favorites),
  verificationTokens: many(userVerificationTokens),
  following: many(userFollows, { relationName: 'following' }),
  followers: many(userFollows, { relationName: 'followers' }),
  serviceProfiles: many(serviceProfiles),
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
export const categoriesRelations = relations(categories, ({ many }) => ({ items: many(items) }));
export const serviceProfilesRelations = relations(serviceProfiles, ({ one }) => ({
  user: one(users, { fields: [serviceProfiles.userId], references: [users.id] }),
  publication: one(servicePublications),
}));
export const servicePublicationsRelations = relations(servicePublications, ({ one }) => ({
  profile: one(serviceProfiles, { fields: [servicePublications.profileId], references: [serviceProfiles.id] }),
}));
export const itemsRelations = relations(items, ({ one, many }) => ({
  user: one(users, { fields: [items.userId], references: [users.id] }),
  category: one(categories, { fields: [items.categoryId], references: [categories.id] }),
  images: many(itemImages),
  favorites: many(favorites),
}));
export const itemImagesRelations = relations(itemImages, ({ one }) => ({ item: one(items, { fields: [itemImages.itemId], references: [items.id] }) }));
export const favoritesRelations = relations(favorites, ({ one }) => ({
  user: one(users, { fields: [favorites.userId], references: [users.id] }),
  item: one(items, { fields: [favorites.itemId], references: [items.id] }),
}));

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type UserVerificationToken = typeof userVerificationTokens.$inferSelect;
export type NewUserVerificationToken = typeof userVerificationTokens.$inferInsert;
export type UserFollow = typeof userFollows.$inferSelect;
export type NewUserFollow = typeof userFollows.$inferInsert;
export type ServiceProfile = typeof serviceProfiles.$inferSelect;
export type NewServiceProfile = typeof serviceProfiles.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Item = typeof items.$inferSelect;
export type NewItem = typeof items.$inferInsert;
export type ItemImage = typeof itemImages.$inferSelect;
export type NewItemImage = typeof itemImages.$inferInsert;
export type Favorite = typeof favorites.$inferSelect;
export type NewFavorite = typeof favorites.$inferInsert;
