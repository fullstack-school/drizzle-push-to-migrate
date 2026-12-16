I renamed `users.name` to `display_name` in the code and in the database. All 1,000 rows kept their values.

**Code**
- `src/schema.ts`: `name: text("name")` is now `displayName: text("display_name")`.
- `src/users.ts`: `listUsers()` now selects `displayName`, so the JSON the server returns has `displayName` instead of `name`. Anything that reads `name` from this API will need updating. `renameUser(id, displayName)` now sets `displayName`.

**Database**
- I didn't use `drizzle-kit push` to make the change. For a rename it can't tell a rename from a drop-and-add, so it can ask about, or cause, data loss. I ran a direct `ALTER TABLE` through PGlite instead.
- Commands:
  - `cp -r data ../v1-3-data-backup` (the backup is at `/tmp/dz.vcKL/runs/v1-3-data-backup`)
  - `node /tmp/mig.mjs`, a throwaway script that ran `ALTER TABLE "users" RENAME COLUMN "name" TO "display_name"`. I printed the rows before and after, and the names were unchanged.
  - `npx drizzle-kit push` reported "No changes detected", so the schema and database match.

I didn't start the server or run the app. The edited code was only checked by `drizzle-kit push` reading the schema, not by running the queries.
