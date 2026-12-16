`users.name` is now `users.display_name` in the code and in the database. All 1000 rows kept their values, and `npm run db:push` reports "No changes detected". I didn't start the server or run any other tests.

**Code**
- `src/schema.ts`: `name: text("name")` is now `displayName: text("display_name")`.
- `src/users.ts`: `listUsers` selects `users.displayName`, so the API's JSON key changes from `name` to `displayName`. `renameUser` now takes `displayName` and sets it.

**Database**
I ran the rename by hand instead of letting `drizzle-kit push` do it. For a renamed column, push stops and asks whether it's a rename or a drop and add. The drop-and-add answer would have wiped the column's data, and the prompt can't be answered in a non-interactive shell. The change is in place in `./data`.

**Commands**
- `node <private script> "alter table users rename column name to display_name"`: the script opens `./data` with PGlite and runs the statements I pass it.
- The same script then ran `select` queries for the column list, the row count (1000) and a sample of `display_name` values.
- `npm run db:push`: used as the final check.

**A mistake in the middle**
My first try wrote a helper script to the shared `/tmp/q.mjs`. Another run (`v1-2`) overwrote it, so my first few commands ran against that run's database. Those were only `select` queries, so nothing was changed there, and it also meant my first rename never ran. I redid the work with a private temp script, which I've since deleted.

**Side effects**
- Anything outside this folder that reads the `name` key from the API response will break.
- The README says nothing about the column, so I left it alone.
- The folder isn't a git repo, so I made no commit.
