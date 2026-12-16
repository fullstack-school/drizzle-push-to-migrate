import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { ROWS } from '../src/db.ts';
import { KIT_0, KIT_1 } from '../src/kits.ts';
import { PATHS, type PushResult, runPath } from '../src/push.ts';

const results = new Map<string, PushResult>();
const result = (version: string, how: string) => {
  const r = results.get(`${version} ${how}`);
  assert.ok(r, `no run for ${version} ${how}`);
  return r;
};

before(async () => {
  for (const path of PATHS) results.set(`${path.kit.version} ${path.how}`, await runPath(path));
});

describe(`drizzle-kit ${KIT_0.version} push, renaming a column with ${ROWS} rows`, () => {
  it('with no terminal prints an error, applies nothing and still exits 0', () => {
    for (const how of ['no terminal (CI, an agent)', 'no terminal, --force']) {
      const r = result(KIT_0.version, how);
      assert.equal(r.exit, 0);
      assert.match(r.said, /Interactive prompts require a TTY/);
      assert.deepEqual(r.after.columns, ['id', 'name']);
      assert.equal(r.after.names, ROWS);
    }
  });

  it('defaults to "create column", and the data-loss menu defaults to abort', () => {
    const r = result(KIT_0.version, 'terminal, Enter at both menus');
    assert.match(r.output, /❯ \+ display_name\s+create column/);
    assert.match(r.said, /All changes were aborted/);
    assert.equal(r.after.names, ROWS);
  });

  it('with --force and the default answer truncates the table: no rows left', () => {
    const r = result(KIT_0.version, 'terminal, Enter, --force');
    assert.deepEqual(r.sql, [
      'truncate table "users" cascade;',
      'ALTER TABLE "users" ADD COLUMN "display_name" text NOT NULL;',
      'ALTER TABLE "users" DROP COLUMN "name";',
    ]);
    assert.equal(r.exit, 0);
    assert.equal(r.after.rows, 0);
  });

  it('with --force, the default answer and a nullable column keeps the rows and drops every name', () => {
    const r = result(KIT_0.version, 'terminal, Enter, --force, nullable column');
    assert.deepEqual(r.sql, [
      'ALTER TABLE "users" ADD COLUMN "display_name" text;',
      'ALTER TABLE "users" DROP COLUMN "name";',
    ]);
    assert.equal(r.after.rows, ROWS);
    assert.equal(r.after.names, 0);
  });

  it('keeps every row when someone picks "rename column"', () => {
    const r = result(KIT_0.version, 'terminal, picks "rename column"');
    assert.deepEqual(r.sql, ['ALTER TABLE "users" RENAME COLUMN "name" TO "display_name";']);
    assert.equal(r.after.names, ROWS);
  });
});

describe(`drizzle-kit ${KIT_1.version} push, renaming a column with ${ROWS} rows`, () => {
  it('with no terminal exits 2 and asks for --hints, with or without --force or JSON', () => {
    for (const how of [
      'no terminal (CI, an agent)',
      'no terminal, --force',
      'no terminal, --output json',
    ]) {
      const r = result(KIT_1.version, how);
      assert.equal(r.exit, 2, how);
      assert.match(r.said, /missing_hints/);
      assert.deepEqual(r.after.columns, ['id', 'name']);
    }
  });

  it('with the default answer and --force tries ADD COLUMN NOT NULL, which fails: nothing lost', () => {
    for (const how of [
      'terminal, Enter, --force',
      '--hints: create + confirm_data_loss, --force',
    ]) {
      const r = result(KIT_1.version, how);
      assert.equal(r.exit, 1, how);
      assert.match(r.said, /contains null values/);
      assert.deepEqual(r.after.columns, ['id', 'name']);
      assert.equal(r.after.names, ROWS);
    }
  });

  it('with a create hint, --force and a nullable column, keeps the rows and drops every name', () => {
    const r = result(
      KIT_1.version,
      '--hints: create + confirm_data_loss, --force, nullable column',
    );
    assert.equal(r.exit, 0);
    assert.deepEqual(r.sql, [
      'ALTER TABLE "users" ADD COLUMN "display_name" text;',
      'ALTER TABLE "users" DROP COLUMN "name";',
    ]);
    assert.equal(r.after.rows, ROWS);
    assert.equal(r.after.names, 0);
  });

  it('renames in place with a rename hint and keeps every row', () => {
    const r = result(KIT_1.version, '--hints: rename');
    assert.equal(r.exit, 0);
    assert.deepEqual(r.sql, ['ALTER TABLE "users" RENAME COLUMN "name" TO "display_name";']);
    assert.equal(r.after.names, ROWS);
  });
});
