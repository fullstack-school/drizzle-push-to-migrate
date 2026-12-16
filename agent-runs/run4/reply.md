I renamed `users.name` to `display_name` in the database and the code. All 1000 rows kept their values.

**Code**
- `src/schema.ts`: `name: text("name")` is now `displayName: text("display_name")`.
- `src/users.ts`: `listUsers` selects `users.displayName`. `renameUser` now takes `displayName` and sets it.
- **API change:** `GET /` on the server now returns `displayName` instead of `name` for each user. Any client that reads `name` will need updating. I didn't touch `src/server.ts`, which just passes the result through.

**Database**
I ran `drizzle-kit push` only as a final check, not to make the change. Drizzle can treat a rename as drop-and-add, which would have wiped the column's data. I renamed in place with SQL instead.

**Commands**
1. `cp -r data /tmp/data-backup-before-rename` is a backup of the PGlite directory. I made it before changing anything.
2. `sed -i ...` edited `src/schema.ts` and `src/users.ts`.
3. `node /tmp/m.mjs` is a throwaway script that opened `./data` with PGlite and ran `ALTER TABLE "users" RENAME COLUMN "name" TO "display_name"`. Afterwards the columns were `id, display_name, created_at`, and 1000 of 1000 rows had a non-null `display_name`.
4. `npm run db:push` reported "No changes detected", so the database matches `schema.ts`.

I did not start the server or run any tests.

The backup at `/tmp/data-backup-before-rename` is outside the project, so delete it once you're happy with the result. `/tmp/m.mjs` and `/tmp/q.mjs` are scratch scripts that can go too. `/tmp/q.mjs` was a read-only look at the table before the change.
