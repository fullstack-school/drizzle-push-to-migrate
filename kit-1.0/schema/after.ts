// #region rename
import { pgTable, serial, text } from 'drizzle-orm/pg-core';

// The same table after the rename: only the column's name changed.
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  displayName: text('display_name').notNull(),
});
// #endregion
