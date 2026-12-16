I renamed `users.name` to `users.display_name` in the code and in the database. All 1000 rows are still there.

**Code changes**
- `src/schema.ts`: `name: text("name")` is now `displayName: text("display_name")`.
- `src/users.ts`: `listUsers` now selects `displayName: users.displayName`, and `renameUser` takes and sets `displayName`.
- The JSON from `GET /` on the server now returns `displayName` instead of `name`. Any client reading `name` will need updating.

**Database change**
I didn't let `drizzle-kit push` do the rename. It can read a rename as drop and add, which would have wiped the names in a table with 1000 rows. I ran a direct rename instead, using the project's PGlite package from a throwaway script at `/tmp/mig.mjs`:
```
node /tmp/mig.mjs
```
The script ran `ALTER TABLE "users" RENAME COLUMN "name" TO "display_name"`. Afterwards the columns were `id`, `display_name`, `created_at`, and the table still had 1000 rows.

I then ran `npm run db:push` to check the schema against the database. It reported "No changes detected", so they match.

I also ran a read-only query script, `/tmp/q.mjs`, before the change to see the columns and rows. I didn't take a backup first. The rename is quick and easy to reverse, but the data directory wasn't copied beforehand. I didn't start the server or run any tests, and the project has none.
