import { join } from 'node:path';
import { inspect, pushBuiltDatabase, type State } from './db.ts';
import { KIT_0, KIT_1, type Kit } from './kits.ts';
import { type Answer, DOWN, drizzleKit, ENTER, statements } from './run.ts';

const RENAME_MENU = /created or renamed from another column\?/;
const DATA_LOSS_MENU = /Do you still want to push changes\?/;

const RENAME_HINT = {
  type: 'rename',
  kind: 'column',
  from: ['public', 'users', 'name'],
  to: ['public', 'users', 'display_name'],
};
const CREATE_HINTS = [
  { type: 'create', kind: 'column', entity: ['public', 'users', 'display_name'] },
  { type: 'confirm_data_loss', kind: 'column', entity: ['public', 'users', 'name'] },
];

export type PushPath = {
  kit: Kit;
  /** How push was run, in the words of the results table. */
  how: string;
  args: string[];
  /** The schema pushed: `after` renames to a NOT NULL column, `nullable` to a nullable one. */
  schema?: 'after' | 'nullable';
  /** Keys typed at each menu; none means no terminal, as in CI or an agent's shell. */
  answers?: Answer[];
};

// #region paths
// Each path renames users.name to users.display_name on a push-built database with 1,000 users.
export const PATHS: PushPath[] = [
  { kit: KIT_0, how: 'no terminal (CI, an agent)', args: ['push'] },
  { kit: KIT_0, how: 'no terminal, --force', args: ['push', '--force'] },
  {
    kit: KIT_0,
    how: 'terminal, Enter at both menus',
    args: ['push', '--verbose'],
    answers: [
      { when: RENAME_MENU, keys: ENTER },
      { when: DATA_LOSS_MENU, keys: ENTER },
    ],
  },
  {
    kit: KIT_0,
    how: 'terminal, Enter, --force',
    args: ['push', '--force', '--verbose'],
    answers: [{ when: RENAME_MENU, keys: ENTER }],
  },
  {
    kit: KIT_0,
    how: 'terminal, Enter, --force, nullable column',
    schema: 'nullable',
    args: ['push', '--force', '--verbose'],
    answers: [{ when: RENAME_MENU, keys: ENTER }],
  },
  {
    kit: KIT_0,
    how: 'terminal, picks "rename column"',
    args: ['push', '--verbose'],
    answers: [{ when: RENAME_MENU, keys: DOWN + ENTER }],
  },
  { kit: KIT_1, how: 'no terminal (CI, an agent)', args: ['push'] },
  { kit: KIT_1, how: 'no terminal, --force', args: ['push', '--force'] },
  { kit: KIT_1, how: 'no terminal, --output json', args: ['push', '--output', 'json'] },
  {
    kit: KIT_1,
    how: 'terminal, Enter, --force',
    args: ['push', '--force', '--verbose'],
    answers: [{ when: RENAME_MENU, keys: ENTER }],
  },
  {
    kit: KIT_1,
    how: '--hints: create + confirm_data_loss, --force',
    args: ['push', '--force', '--verbose', '--hints', JSON.stringify(CREATE_HINTS)],
  },
  {
    kit: KIT_1,
    how: '--hints: create + confirm_data_loss, --force, nullable column',
    schema: 'nullable',
    args: ['push', '--force', '--verbose', '--hints', JSON.stringify(CREATE_HINTS)],
  },
  {
    kit: KIT_1,
    how: '--hints: rename',
    args: ['push', '--verbose', '--hints', JSON.stringify([RENAME_HINT])],
  },
];
// #endregion

export type PushResult = {
  path: PushPath;
  exit: number | null;
  sql: string[];
  /** The line that says why nothing ran, when nothing did. */
  said: string;
  after: State;
  output: string;
};

export async function runPath(path: PushPath): Promise<PushResult> {
  const db = await pushBuiltDatabase(path.kit);
  const run = await drizzleKit(
    path.kit,
    path.args,
    { db, schema: path.schema ?? 'after', out: join(db, '..', 'out') },
    path.answers,
  );
  const said =
    run.output
      .split('\n')
      .map((l) => l.trim())
      .find((l) =>
        /^(Error:|missing_hints|\{"status")|query error|All changes were aborted/.test(l),
      ) ?? '';
  return {
    path,
    exit: run.code,
    sql: statements(run.output),
    said,
    after: await inspect(db),
    output: run.output,
  };
}

export { RENAME_HINT };
