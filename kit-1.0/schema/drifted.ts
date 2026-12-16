import { pgTable, serial, text } from 'drizzle-orm/pg-core';

// After the switch: a column added to schema.ts and pushed, with no migration generated for it.
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  displayName: text('display_name').notNull(),
  email: text('email'),
});
