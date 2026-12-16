import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ROWS } from '../src/db.ts';
import { columnsOf, drift } from '../src/drift.ts';
import { KIT_0, KITS } from '../src/kits.ts';
import { generateWithoutTerminal, takeover } from '../src/takeover.ts';

for (const kit of KITS) {
  describe(`drizzle-kit ${kit.version}: a push-built database moved onto generate + migrate`, () => {
    it('migrate fails on the first migration until the database is baselined, then keeps every row', async () => {
      const { steps, db, out } = await takeover(kit);
      const step = (name: string) => {
        const s = steps.find((x) => x.step === name);
        assert.ok(s, name);
        return s;
      };
      const failed = step('migrate, no baseline');
      assert.equal(failed.exit, 1);
      if (kit === KIT_0) assert.equal(failed.said, '', '0.31 prints no error');
      else assert.match(failed.said, /relation "users" already exists/);
      assert.equal(failed.after.names, ROWS);

      assert.equal(step('migrate, after the baseline').exit, 0);
      assert.equal(step('migrate, after the baseline').after.migrations, 1);

      assert.deepEqual(step('generate the rename').sql, [
        'ALTER TABLE "users" RENAME COLUMN "name" TO "display_name";',
      ]);
      const last = step('migrate the rename');
      assert.equal(last.exit, 0);
      assert.deepEqual(last.after.columns, ['id', 'display_name']);
      assert.equal(last.after.names, ROWS);
      assert.equal(last.after.migrations, 2);

      // The database push built and the one the migrations build are the same, column by column.
      const clean = await drift(kit, out, 'after');
      assert.deepEqual(clean, { onlyInMigrations: [], onlyInSchema: [] });
      const fromMigrations = await columnsOf(db);
      assert.deepEqual(fromMigrations, [
        'users.display_name text not null',
        "users.id integer not null default nextval('users_id_seq'::regclass)",
      ]);

      // A column pushed after the switch, with no migration, is caught.
      const drifted = await drift(kit, out, 'drifted');
      assert.deepEqual(drifted.onlyInSchema, ['users.email text']);
    });

    it('generate cannot write the rename with no terminal', async () => {
      const g = await generateWithoutTerminal(kit);
      assert.equal(g.files, 1, 'only the first migration exists');
      if (kit === KIT_0) {
        assert.equal(g.exit, 0);
        assert.match(g.said, /Interactive prompts require a TTY/);
      } else {
        assert.equal(g.exit, 2);
        assert.match(g.said, /missing_hints/);
      }
    });
  });
}
