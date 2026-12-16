The `name` column on `users` is now `display_name` in the code and in the database. The data survived the change: all 1000 rows are still there, with values like `Grace 1` intact. I did not start the server or call the API.

**Code**
- `src/schema.ts`: `name: text("name")` became `displayName: text("display_name")`.
- `src/users.ts`: `listUsers` now selects `displayName: users.displayName`. `renameUser` takes `displayName` and sets it.
- **API output changed:** `GET /` on the server now returns `displayName` instead of `name` in each user object. Any client that reads `name` needs updating.

**Database commands**
I ran a direct rename against PGlite in `./data` with a throwaway script, `/tmp/m.mjs`, which is outside the project:
```
ALTER TABLE users RENAME COLUMN name TO display_name;
```
I also ran `node /tmp/q.mjs`, a second throwaway script. It lists the `users` columns and rows, and it showed `id`, `display_name` and `created_at`.

**`npm run db:push`**
I did not use it for the change itself. Drizzle-kit would stop to ask whether the column was a rename or a drop-and-create, and the drop-and-create answer would delete the existing names.

I did run `npm run db:push` once after the rename, as a check. It hung, probably on that prompt, and I stopped it. I never saw its output, so I can't say whether it changed anything. The column list above was read after the stop and shows the correct schema.

There is no git repo here, so there is no commit. The project also has no migration files, so the rename exists only in this local database. Any other environment needs the same `ALTER TABLE` run by hand.
