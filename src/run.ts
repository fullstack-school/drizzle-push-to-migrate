import { spawn } from 'node:child_process';
import { relative } from 'node:path';
import type { Kit } from './kits.ts';

export type Answer = { when: RegExp; keys: string };
export type Result = { code: number | null; output: string; timedOut: boolean };
export type Where = {
  db: string;
  schema: 'before' | 'after' | 'nullable' | 'drifted';
  out: string;
};

export const ENTER = '\r';
export const DOWN = '\x1b[B';

const quote = (s: string) => `'${s.replaceAll("'", `'\\''`)}'`;
// Terminal escape codes (colours, cursor moves), built from a string: Biome rejects \x1b in a literal.
const ESCAPES = new RegExp(`${String.fromCharCode(27)}\\[[0-9;?]*[A-Za-z]`, 'g');
const strip = (s: string) =>
  s
    .replace(ESCAPES, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{2,}/g, '\n');

/**
 * Runs drizzle-kit the way CI and a coding agent's shell do: no terminal, stdin closed.
 * With `answers`, it runs inside a pseudo-terminal (util-linux `script`) instead, the way a person
 * at a terminal does, and types each answer's keys once its prompt appears.
 */
export function drizzleKit(
  kit: Kit,
  args: string[],
  where: Where,
  answers?: Answer[],
  timeoutMs = 60_000,
): Promise<Result> {
  const env = {
    ...process.env,
    DB: where.db,
    SCHEMA: `./schema/${where.schema}.ts`,
    // relative: drizzle-kit 0.31 prefixes `out` with ./ when it reads snapshots back
    OUT: relative(kit.dir, where.out),
    FORCE_COLOR: '0',
  };
  const argv = [kit.bin, ...args, '--config', 'drizzle.config.ts'];
  const child = answers
    ? spawn('script', ['-qfec', [process.execPath, ...argv].map(quote).join(' '), '/dev/null'], {
        cwd: kit.dir,
        env: { ...env, TERM: 'xterm' },
        stdio: ['pipe', 'pipe', 'pipe'],
      })
    : spawn(process.execPath, argv, { cwd: kit.dir, env, stdio: ['ignore', 'pipe', 'pipe'] });

  let output = '';
  let next = 0;
  let typed = 0;
  const pending = answers ? [...answers] : [];
  return new Promise((resolve) => {
    const onData = (chunk: Buffer) => {
      output += chunk.toString();
      const plain = strip(output);
      const answer = pending[next];
      if (answer?.when.test(plain.slice(typed))) {
        next++;
        typed = plain.length;
        setTimeout(() => child.stdin?.write(answer.keys), 400);
      }
    };
    child.stdout?.on('data', onData);
    child.stderr?.on('data', onData);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: timedOut ? null : code, output: strip(output), timedOut });
    });
  });
}

/** The SQL statements a run printed (with --verbose, or in a migration file), each once. */
export function statements(output: string): string[] {
  const found = output
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^(ALTER TABLE|truncate table|CREATE TABLE|DROP)/i.test(l));
  return [...new Set(found)];
}
