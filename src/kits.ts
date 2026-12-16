import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');

export type Kit = {
  /** The drizzle-kit version, as npm installed it. */
  version: string;
  /** The workspace that pins it, with its own drizzle-orm, schemas and config. */
  dir: string;
  /** The drizzle-kit CLI entry point. */
  bin: string;
};

function load(workspace: string): Kit {
  const dir = join(root, workspace);
  // npm hoists one version to the root and nests the other in its workspace: look there first.
  const nested = join(dir, 'node_modules', 'drizzle-kit');
  const pkgDir = existsSync(nested) ? nested : join(root, 'node_modules', 'drizzle-kit');
  const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
  return { version: pkg.version, dir, bin: join(pkgDir, pkg.bin['drizzle-kit']) };
}

/** drizzle-kit 0.31.11 is npm's `latest`; 1.0.0-rc.6 is its `rc` (read 16 Dec 2026). */
export const KIT_0 = load('kit-0.31');
export const KIT_1 = load('kit-1.0');
export const KITS = [KIT_0, KIT_1];
