import { pgTable, serial, text } from 'drizzle-orm/pg-core';

// The rename again, with the new column nullable: push can add it without emptying the table first.
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  displayName: text('display_name'),
});
