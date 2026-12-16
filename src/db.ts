import { cpSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import type { Kit } from './kits.ts';
import { drizzleKit } from './run.ts';

export const ROWS = 1000;

export const scratch = (prefix: string) => mkdtempSync(join(tmpdir(), `${prefix}-`));

const templates = new Map<string, string>();

/**
 * A database the way push builds one: `drizzle-kit push` from the first schema on an empty database,
 * then 1,000 users. Built once per kit and copied for every run.
 */
export async function pushBuiltDatabase(kit: Kit): Promise<string> {
  let template = templates.get(kit.version);
  if (!template) {
    template = join(scratch(`template-${kit.version}`), 'db');
    const built = await drizzleKit(kit, ['push'], {
      db: template,
      schema: 'before',
      out: join(template, '..', 'out'),
    });
    if (built.code !== 0) throw new Error(`push on an empty database failed:\n${built.output}`);
    await withDb(template, (db) =>
      db.query(
        `insert into users (name) select 'user ' || g from generate_series(1, ${ROWS}) as g`,
      ),
    );
    templates.set(kit.version, template);
  }
  const copy = join(scratch(`db-${kit.version}`), 'db');
  cpSync(template, copy, { recursive: true });
  return copy;
}

export async function withDb<T>(dir: string, fn: (db: PGlite) => Promise<T>): Promise<T> {
  const db = new PGlite(dir);
  try {
    return await fn(db);
  } finally {
    await db.close();
  }
}

export type State = {
  columns: string[];
  rows: number;
  /** Users whose name survived, under either column name. */
  names: number;
  /** Rows in drizzle's migrations table, or null when it doesn't exist. */
  migrations: number | null;
};

export function inspect(dir: string): Promise<State> {
  return withDb(dir, async (db) => {
    const cols = await db.query<{ column_name: string }>(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'users' order by ordinal_position`,
    );
    const columns = cols.rows.map((r) => r.column_name);
    const nameColumn = columns.find((c) => c === 'display_name' || c === 'name');
    const counts = await db.query<{ rows: number; names: number }>(
      `select count(*)::int as rows, ${nameColumn ? `count(${nameColumn})::int` : '0'} as names
       from users`,
    );
    const table = await db.query<{ n: number }>(
      `select count(*)::int as n from information_schema.tables
       where table_schema = 'drizzle' and table_name = '__drizzle_migrations'`,
    );
    let migrations: number | null = null;
    if (table.rows[0].n > 0) {
      const m = await db.query<{ n: number }>(
        'select count(*)::int as n from drizzle.__drizzle_migrations',
      );
      migrations = m.rows[0].n;
    }
    return { columns, rows: counts.rows[0].rows, names: counts.rows[0].names, migrations };
  });
}
