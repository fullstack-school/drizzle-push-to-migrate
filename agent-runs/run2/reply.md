I renamed `users.name` to `display_name` in the code and in the database. No rows were lost: the 1000 rows kept their values.

**Code changes**
- `src/schema.ts`: `name: text("name")` is now `displayName: text("display_name")`, still `notNull`.
- `src/users.ts`: `listUsers` now selects `displayName`. `renameUser` takes a `displayName` parameter and sets `displayName`. This also changes the JSON from `GET /`: each user now has `displayName` instead of `name`, so any client reading `name` needs updating.

**Database change**
I did not use `drizzle-kit push` for the rename. It can read a rename as "drop `name`, add `display_name`", which would lose the data. Instead I ran a one-off Node script, since deleted, that opened the PGlite database in `./data` and ran this:
```sql
ALTER TABLE "users" RENAME COLUMN "name" TO "display_name";
```
I checked the rows before and after to confirm the values carried over.

**Commands I ran**
- `sed -i ...` on `src/schema.ts` and `src/users.ts` for the code edits.
- `node /tmp/rename.mjs` for the one-off `ALTER TABLE` script, followed by `rm /tmp/rename.mjs`.
- `npm run db:push` to confirm the schema and database match. It reported "No changes detected".

I did not start the server or run any tests. The folder isn't a git repo, so nothing is committed.
