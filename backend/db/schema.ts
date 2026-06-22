import {
  pgTable, uuid, varchar, text, boolean, integer,
  numeric, timestamp, pgEnum, uniqueIndex, index,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const userRoleEnum = pgEnum('user_role', ['user', 'admin']);
export const itemStatusEnum = pgEnum('item_status', ['active', 'sold', 'deleted', 'draft']);
export const itemConditionEnum = pgEnum('item_condition', ['new', 'like_new', 'good', 'fair', 'poor']);
export const priceTypeEnum = pgEnum('price_type', ['fixed', 'negotiable', 'free']);

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  phone: varchar('phone', { length: 20 }),
  avatarUrl: text('avatar_url'),
  role: userRoleEnum('role').notNull().default('user'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const categories = pgTable('categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  icon: varchar('icon', { length: 50 }),
  hasLimit: boolean('has_limit').notNull().default(false),
  freeLimit: integer('free_limit'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const items = pgTable('items', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  categoryId: uuid('category_id').notNull().references(() => categories.id),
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

export const usersRelations = relations(users, ({ many }) => ({ items: many(items), favorites: many(favorites) }));
export const categoriesRelations = relations(categories, ({ many }) => ({ items: many(items) }));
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
export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Item = typeof items.$inferSelect;
export type NewItem = typeof items.$inferInsert;
export type ItemImage = typeof itemImages.$inferSelect;
export type NewItemImage = typeof itemImages.$inferInsert;
export type Favorite = typeof favorites.$inferSelect;
export type NewFavorite = typeof favorites.$inferInsert;
