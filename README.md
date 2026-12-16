# drizzle-push-to-migrate

[![ci](https://github.com/fullstack-school/drizzle-push-to-migrate/actions/workflows/ci.yml/badge.svg)](https://github.com/fullstack-school/drizzle-push-to-migrate/actions/workflows/ci.yml) [![Node 24.7+](https://img.shields.io/badge/node-24.7%2B-2f6f4f)](https://nodejs.org) [![Article](https://img.shields.io/badge/article-fullstack.school-2f6f4f)](https://fullstack.school/drizzle-kit-push-vs-migrate/) [![Open in Codespaces](https://img.shields.io/badge/open_in-Codespaces-24292f?logo=github&logoColor=white)](https://codespaces.new/fullstack-school/drizzle-push-to-migrate)

Renames a column with 1,000 rows in it through every way `drizzle-kit push` can run, on drizzle-kit 0.31.11 and 1.0.0-rc.6, counts the names each keeps, then moves the push-built database onto `generate` and `migrate`.

<!-- run compare -->
```console
$ npm run --silent measure -- push
What push did to a renamed column (users.name to display_name, 1000 rows)
kit         how push ran                                                   exit  SQL that ran                                                     rows  names kept
0.31.11     no terminal (CI, an agent)                                     0     nothing ran                                                      1000  1000 of 1000
0.31.11     no terminal, --force                                           0     nothing ran                                                      1000  1000 of 1000
0.31.11     terminal, Enter at both menus                                  0     nothing ran (aborted)                                            1000  1000 of 1000
0.31.11     terminal, Enter, --force                                       0     truncate table users, ADD COLUMN display_name, DROP COLUMN name  0     0 of 1000
0.31.11     terminal, Enter, --force, nullable column                      0     ADD COLUMN display_name, DROP COLUMN name                        1000  0 of 1000
0.31.11     terminal, picks "rename column"                                0     RENAME COLUMN name TO display_name                               1000  1000 of 1000
1.0.0-rc.6  no terminal (CI, an agent)                                     2     nothing ran                                                      1000  1000 of 1000
1.0.0-rc.6  no terminal, --force                                           2     nothing ran                                                      1000  1000 of 1000
1.0.0-rc.6  no terminal, --output json                                     2     nothing ran                                                      1000  1000 of 1000
1.0.0-rc.6  terminal, Enter, --force                                       1     ADD COLUMN display_name: failed                                  1000  1000 of 1000
1.0.0-rc.6  --hints: create + confirm_data_loss, --force                   1     ADD COLUMN display_name: failed                                  1000  1000 of 1000
1.0.0-rc.6  --hints: create + confirm_data_loss, --force, nullable column  0     ADD COLUMN display_name, DROP COLUMN name                        1000  0 of 1000
1.0.0-rc.6  --hints: rename                                                0     RENAME COLUMN name TO display_name                               1000  1000 of 1000
```

## What it shows

Measured on 16 December 2026 on an AMD EPYC 7B13 (8 cores, 31 GB), Linux 6.12, Node 24.23.0, PGlite 0.6.3, two runs of `npm run measure` with the same output ([`results/2026-12-16/`](results/2026-12-16)). The article is [Drizzle Kit push vs migrate: what push does to a renamed column](https://fullstack.school/drizzle-kit-push-vs-migrate/).

- On drizzle-kit 0.31.11, the rename menu's default answer is "create column". With `--force` that ran `truncate table "users" cascade`, then dropped `name`: 0 of 1,000 rows left. Without `--force`, the data-loss menu defaults to abort. With a nullable new column, "create" plus `--force` kept the 1,000 rows and lost all 1,000 names, on both versions.
- With no terminal, as in CI or a coding agent's shell, 0.31.11 prints "Interactive prompts require a TTY" and exits 0 having changed nothing, `--force` or not. `generate` does the same for the rename and writes no file. 1.0.0-rc.6 exits 2 and prints the `--hints` JSON that would answer it.
- `migrate` on a database push built fails on the first migration's `CREATE TABLE` (0.31.11's CLI exits 1 and prints no error). After a baseline (`pull --init` on 1.0, one row in the migrations table on 0.31) the rename goes through as a reviewed `RENAME COLUMN` file and keeps all 1,000 names. Six Claude Code runs in [`agent-runs/`](agent-runs) did the rename with a hand-run `ALTER TABLE` and wrote no migration.

## Run it

Needs Node 24.7 or later on Linux (the terminal paths use util-linux `script`; Codespaces has it). The database is PGlite, so there is no server to start.

<!-- run -->
```console
$ npm test
…
ℹ pass 13
ℹ fail 0
…
```

`npm run measure` prints the push table above and the move to migrations on both versions, in about a minute.

## Use it in your project

On drizzle-kit 1.0, `pull --init` is the baseline: it writes the first migration from the live database and records it as applied, so `migrate` starts from there:

<!-- include: src/takeover.ts#baseline-1 -->
```ts
// v1: pull --init writes the first migration from the live database and marks it applied.
rmSync(out, { recursive: true, force: true });
const pulled = await drizzleKit(kit, ['pull', '--init'], before);
// pull also writes schema.ts and relations.ts there; the app keeps its own schema files.
rmSync(join(out, 'schema.ts'), { force: true });
rmSync(join(out, 'relations.ts'), { force: true });
```

On 0.31 there is no such command. Generate the first migration from `schema.ts`, then add the row the migrator looks for:

<!-- include: src/takeover.ts#baseline-0 -->
```ts
/**
 * drizzle-kit 0.31 has no baseline command. Its migrator applies every migration whose journal
 * `when` is newer than the last row in drizzle.__drizzle_migrations, so one row with the first
 * migration's hash and `when` marks it as applied without running it.
 */
export async function baseline0(db: string, out: string) {
  const journal = JSON.parse(readFileSync(join(out, 'meta', '_journal.json'), 'utf8'));
  const first = journal.entries[0];
  const sql = readFileSync(join(out, `${first.tag}.sql`), 'utf8');
  const hash = createHash('sha256').update(sql).digest('hex');
  await withDb(db, async (pg) => {
    await pg.exec(`create schema if not exists drizzle;
      create table if not exists drizzle.__drizzle_migrations (
        id serial primary key, hash text not null, created_at bigint)`);
    await pg.query('insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)', [
      hash,
      first.when,
    ]);
  });
}
```

Then run this in CI, so a column pushed with no migration fails the build:

<!-- include: src/drift.ts#drift -->
```ts
/**
 * The CI check: build one empty database from the migrations and another from schema.ts with push,
 * and compare them column by column. Any line in only one of them is a schema change that has no
 * migration (or a migration schema.ts no longer matches).
 */
export async function drift(kit: Kit, migrations: string, schema: Where['schema']) {
  const fromMigrations = join(scratch('from-migrations'), 'db');
  const fromSchema = join(scratch('from-schema'), 'db');
  const migrated = await drizzleKit(kit, ['migrate'], {
    db: fromMigrations,
    schema,
    out: migrations,
  });
  const pushed = await drizzleKit(kit, ['push'], { db: fromSchema, schema, out: migrations });
  if (migrated.code !== 0 || pushed.code !== 0) throw new Error('could not build both databases');
  const a = await columnsOf(fromMigrations);
  const b = await columnsOf(fromSchema);
  return {
    onlyInMigrations: a.filter((l) => !b.includes(l)),
    onlyInSchema: b.filter((l) => !a.includes(l)),
  };
}
```

## How it works

| File | What it does |
|---|---|
| [`kit-0.31/`](kit-0.31), [`kit-1.0/`](kit-1.0) | npm workspaces pinning each drizzle-kit and drizzle-orm, with the schema before and after the rename and a config that points each run at its own database |
| [`src/run.ts`](src/run.ts) | Runs drizzle-kit with no terminal, or inside a pseudo-terminal that types the keys for each menu |
| [`src/db.ts`](src/db.ts) | Builds the database the way push does, adds 1,000 users, copies it for every run and counts what's left |
| [`src/push.ts`](src/push.ts) | The thirteen ways push ran |
| [`src/takeover.ts`](src/takeover.ts) | Generate, the failing migrate, the baseline, the rename as a migration, migrate |
| [`src/drift.ts`](src/drift.ts) | Builds one database from the migrations and one from `schema.ts`, and compares their columns |
| [`agent-runs/`](agent-runs) | The app six Claude Code runs got, the files each left and its reply |

## What the tests prove

- `test/push.test.ts`: on 0.31.11 with no terminal, push exits 0 and changes nothing; the menu defaults to "create column"; with `--force` that truncates the table to 0 rows, and with a nullable column keeps the rows but no names; picking rename keeps all 1,000. On 1.0.0-rc.6 with no terminal it exits 2 with `missing_hints`, even with `--force` or `--output json`; the default answer with `--force` fails on `ADD COLUMN … NOT NULL` and loses nothing, but with a nullable column drops every name; a rename hint keeps all 1,000.
- `test/takeover.test.ts`: on both versions `migrate` fails on a push-built database until it is baselined; then the rename migration is one `RENAME COLUMN`, all 1,000 names survive, and the migrations table has 2 rows; the drift check finds no difference, and finds the column pushed with no migration; `generate` writes no rename with no terminal.

## Limits

- PGlite is Postgres compiled to WebAssembly, run in one process. The SQL drizzle-kit chooses is the same as for a Postgres server; timings would not be, and none are reported.
- The table has one renamed column and no foreign keys or indexes. A rename that touches those gives push more to diff.
- `--force` on 1.0.0-rc.6 lost nothing on the `NOT NULL` column only because `ADD COLUMN` failed on a table with rows; the nullable paths show what it does when the `ADD` succeeds.
- 1.0.0-rc.6 is a release candidate; the flags and messages may change before 1.0.
- The agent runs are six samples from one model on one day, not a survey of what agents do.

MIT licence. Questions and corrections: [open an issue](https://github.com/fullstack-school/drizzle-push-to-migrate/issues).
