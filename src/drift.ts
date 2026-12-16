import { join } from 'node:path';
import { scratch, withDb } from './db.ts';
import type { Kit } from './kits.ts';
import { drizzleKit, type Where } from './run.ts';

/** Every column in the public schema, one line each: table, column, type, null, default. */
export function columnsOf(db: string): Promise<string[]> {
  return withDb(db, async (pg) => {
    const r = await pg.query<{ line: string }>(
      `select table_name || '.' || column_name || ' ' || data_type
         || case when is_nullable = 'NO' then ' not null' else '' end
         || coalesce(' default ' || column_default, '') as line
       from information_schema.columns where table_schema = 'public'
       order by table_name, column_name`,
    );
    return r.rows.map((x) => x.line);
  });
}

// #region drift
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
// #endregion
