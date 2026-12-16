import { pgTable, serial, text } from 'drizzle-orm/pg-core';

// The schema push built the database from.
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
});
