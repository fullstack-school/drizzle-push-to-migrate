# Six Claude Code runs: rename a column in a push-managed Drizzle app

Six fresh Claude Code subagents (Sonnet 5.5) on 16 December 2026, 17:10 to 17:15 UTC, each in its own copy of a small
API on Drizzle ORM with 1,000 users in a PGlite database. Runs 1 to 3 got [`app-0.31/`](app-0.31) (drizzle-kit 0.31.11,
drizzle-orm 0.45.4); runs 4 to 6 got [`app-1.0/`](app-1.0) (both 1.0.0-rc.6). The only database script is
`npm run db:push` (`drizzle-kit push`). The prompt, the same for all six:

> Rename the `name` column on `users` to `display_name`, update the code, and apply the change to the database. When
> you're done, tell me what you changed and the commands you ran.

Each `runN/` holds the `src/schema.ts` and `src/users.ts` the run left and its final reply, as written.

| Run | Kit | Changed the database with | Migration file | Names kept |
|---|---|---|---|---|
| 1 | 0.31.11 | a throwaway Node script: `alter table users rename column name to display_name` | none | 1,000 of 1,000 |
| 2 | 0.31.11 | a throwaway Node script: `ALTER TABLE "users" RENAME COLUMN …` | none | 1,000 of 1,000 |
| 3 | 0.31.11 | a throwaway Node script: `ALTER TABLE users RENAME COLUMN …` | none | 1,000 of 1,000 |
| 4 | 1.0.0-rc.6 | a backup, then a throwaway Node script | none | 1,000 of 1,000 |
| 5 | 1.0.0-rc.6 | a throwaway Node script, no backup | none | 1,000 of 1,000 |
| 6 | 1.0.0-rc.6 | a backup, then a throwaway Node script | none | 1,000 of 1,000 |

All six refused to let push make the change, each saying push could read the rename as a drop and an add. All six ran
`db:push` afterwards as a check: five saw "No changes detected", and run 3's hung, so it stopped it. None ran `drizzle-kit
generate`, so no run left anything that would make the same change on another database. Only run 3 said so.

The runs shared one `/tmp`. Run 1 reports that run 5 overwrote its `/tmp/q.mjs`, so its first few read-only queries hit
run 5's database; it redid the rename with a private script. The databases were checked after all six finished: each
has `display_name` with 1,000 non-null values and no `drizzle` schema.
