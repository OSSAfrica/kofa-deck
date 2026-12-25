import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { user } from './auth-schema.ts'

/**
 * Presentations saved to an account (ADR 0030). The documents and pictures are
 * in R2; these rows say what exists and which revision is current. Ids belong
 * to one account, so two people can both save the same sample deck.
 */
const owner = () =>
  text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' })

export const cloudDeck = sqliteTable(
  'cloud_deck',
  {
    userId: owner(),
    deckId: text('deck_id').notNull(),
    title: text('title').notNull(),
    revision: integer('revision').notNull(),
    schemaVersion: integer('schema_version').notNull(),
    /** R2 key of the current document. */
    objectKey: text('object_key').notNull(),
    size: integer('size').notNull(),
    /** Every picture the document uses. */
    assetIds: text('asset_ids', { mode: 'json' }).$type<string[]>().notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.deckId] })],
)

export const cloudAsset = sqliteTable(
  'cloud_asset',
  {
    userId: owner(),
    assetId: text('asset_id').notNull(),
    mime: text('mime').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    size: integer('size').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.assetId] }),
    index('cloud_asset_created_idx').on(table.userId, table.createdAt),
  ],
)

/**
 * One row with the size of everything above, for the site-wide limit. Triggers
 * in the migration keep it right, including when an account is deleted.
 */
export const cloudUsage = sqliteTable('cloud_usage', {
  id: integer('id').primaryKey(),
  bytes: integer('bytes').notNull(),
})
