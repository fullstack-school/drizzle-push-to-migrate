import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { inspect, pushBuiltDatabase, type State, withDb } from './db.ts';
import { KIT_0, type Kit } from './kits.ts';
import { RENAME_HINT } from './push.ts';
import { DOWN, drizzleKit, ENTER, type Result, statements } from './run.ts';

export type Step = { step: string; exit: number | null; said: string; sql: string[]; after: State };

// #region baseline-0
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
// #endregion

const firstLine = (r: Result) =>
  r.output
    .split('\n')
    .map((l) => l.trim())
    .find((l) =>
      /^(Error|Failed query|missing_hints)|error|Your SQL migration|migrations applied|No schema changes/i.test(
        l,
      ),
    ) ?? '';

/** The SQL in every migration file under `out`, in order. */
export function migrationSql(out: string): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      if (e.isDirectory() && e.name !== 'meta') walk(join(dir, e.name));
      else if (e.name.endsWith('.sql')) files.push(join(dir, e.name));
    }
  };
  walk(out);
  return files.map((f) => readFileSync(f, 'utf8').trim());
}

/**
 * Moves a database that push built onto generate + migrate, then makes the rename as a migration.
 * Each step records drizzle-kit's exit code, its message and the database afterwards.
 */
export async function takeover(kit: Kit): Promise<{ steps: Step[]; db: string; out: string }> {
  const db = await pushBuiltDatabase(kit);
  const out = join(db, '..', 'migrations');
  const steps: Step[] = [];
  const record = async (step: string, r: Result, sql: string[] = statements(r.output)) => {
    steps.push({ step, exit: r.code, said: firstLine(r), sql, after: await inspect(db) });
  };
  const before = { db, schema: 'before' as const, out };
  const after = { db, schema: 'after' as const, out };

  // 1. The obvious move: generate the first migration from schema.ts and run migrate. It fails.
  await record('generate', await drizzleKit(kit, ['generate', '--name', 'init'], before));
  await record('migrate, no baseline', await drizzleKit(kit, ['migrate'], before));

  // 2. Baseline: tell the migrations table the first migration is already in the database.
  if (kit === KIT_0) {
    await baseline0(db, out);
    steps.push({
      step: 'baseline row (src/takeover.ts)',
      exit: 0,
      said: '',
      sql: [],
      after: await inspect(db),
    });
  } else {
    // #region baseline-1
    // v1: pull --init writes the first migration from the live database and marks it applied.
    rmSync(out, { recursive: true, force: true });
    const pulled = await drizzleKit(kit, ['pull', '--init'], before);
    // pull also writes schema.ts and relations.ts there; the app keeps its own schema files.
    rmSync(join(out, 'schema.ts'), { force: true });
    rmSync(join(out, 'relations.ts'), { force: true });
    // #endregion
    await record('pull --init', pulled, []);
  }
  await record('migrate, after the baseline', await drizzleKit(kit, ['migrate'], before));

  // 3. The rename, as a migration file someone can review, then migrate.
  const generated =
    kit === KIT_0
      ? await drizzleKit(kit, ['generate', '--name', 'rename'], after, [
          { when: /created or renamed from another column\?/, keys: DOWN + ENTER },
        ])
      : await drizzleKit(
          kit,
          ['generate', '--name', 'rename', '--hints', JSON.stringify([RENAME_HINT])],
          after,
        );
  await record('generate the rename', generated, migrationSql(out).slice(-1));
  await record('migrate the rename', await drizzleKit(kit, ['migrate'], after));
  return { steps, db, out };
}

/** What `generate` does with the rename when nobody can answer its menu (CI, an agent). */
export async function generateWithoutTerminal(kit: Kit) {
  const db = await pushBuiltDatabase(kit);
  const out = join(db, '..', 'migrations');
  await drizzleKit(kit, ['generate', '--name', 'init'], { db, schema: 'before', out });
  const r = await drizzleKit(kit, ['generate', '--name', 'rename'], { db, schema: 'after', out });
  return { exit: r.code, said: firstLine(r), files: migrationSql(out).length };
}
