import { ROWS } from './db.ts';
import { drift } from './drift.ts';
import { KITS } from './kits.ts';
import { PATHS, type PushResult, runPath } from './push.ts';
import { generateWithoutTerminal, takeover } from './takeover.ts';

const pad = (rows: string[][]) => {
  const widths = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length)));
  return rows
    .map((r) =>
      r
        .map((c, i) => c.padEnd(widths[i]))
        .join('  ')
        .trimEnd(),
    )
    .join('\n');
};

const short = (sql: string) =>
  sql
    .replace(/^ALTER TABLE "users" /, '')
    .replace(/ cascade;$| text( NOT NULL)?;$|;$/g, '')
    .replace(/"/g, '');

function what(r: PushResult): string {
  const changed = r.after.columns.includes('display_name');
  if (r.sql.length === 0) return 'nothing ran';
  if (!changed) return r.exit === 0 ? 'nothing ran (aborted)' : `${short(r.sql[0])}: failed`;
  return r.sql.map(short).join(', ');
}

// `npm run measure -- push` prints only the push table; `-- takeover` only the move to migrations.
const only = process.argv[2];

if (only !== 'takeover') {
  console.log(`What push did to a renamed column (users.name to display_name, ${ROWS} rows)`);
  const rows = [['kit', 'how push ran', 'exit', 'SQL that ran', 'rows', 'names kept']];
  for (const path of PATHS) {
    const r = await runPath(path);
    rows.push([
      path.kit.version,
      path.how,
      String(r.exit),
      what(r),
      String(r.after.rows),
      `${r.after.names} of ${ROWS}`,
    ]);
  }
  console.log(pad(rows));
}

for (const kit of only === 'push' ? [] : KITS) {
  const g = await generateWithoutTerminal(kit);
  console.log(
    `\n${kit.version}: generate for the rename with no terminal: exit ${g.exit}, ${g.files - 1 || 'no'} migration written`,
  );
  console.log(`Moving a push-built database onto migrations (drizzle-kit ${kit.version})`);
  const t = await takeover(kit);
  const steps = [['step', 'exit', 'migrations table', 'names kept']];
  for (const s of t.steps) {
    steps.push([
      s.step,
      String(s.exit),
      s.after.migrations === null
        ? 'none'
        : `${s.after.migrations} row${s.after.migrations === 1 ? '' : 's'}`,
      `${s.after.names} of ${ROWS}`,
    ]);
  }
  console.log(pad(steps));
  const failed = t.steps.find((s) => s.step === 'migrate, no baseline');
  console.log(
    `migrate with no baseline said: ${failed?.said || 'nothing (exit 1, no error printed)'}`,
  );
  const rename = t.steps.find((s) => s.step === 'generate the rename');
  console.log(`the rename migration: ${rename?.sql.join(' ')}`);
  const clean = await drift(kit, t.out, 'after');
  const drifted = await drift(kit, t.out, 'drifted');
  console.log(
    `drift check: ${clean.onlyInSchema.length + clean.onlyInMigrations.length} differences; ` +
      `after a push with no migration: ${drifted.onlyInSchema.join(', ')}`,
  );
}
