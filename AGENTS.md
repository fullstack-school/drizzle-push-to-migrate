# AGENTS.md

Instructions for coding agents working in this repo. It is the example code for the fullstack.school
article "Drizzle Kit push vs migrate: what push does to a renamed column" (https://fullstack.school/drizzle-kit-push-vs-migrate/).

- Node 24.7 or later runs the TypeScript in `src/` and `test/` directly: no build step. Imports use the
  `.ts` extension, and only type syntax Node can strip is allowed (`erasableSyntaxOnly`).
- `npm run check` runs the type check, Biome and the tests. Run it before you finish.
- The README is checked in CI against the fullstack.school README standard
  (https://github.com/fullstack-school/example-kit). Code blocks marked `<!-- include: file#region -->` are
  copied from the `#region` markers in the source: change the source, then run
  `npx --yes -p github:fullstack-school/example-kit check-readme --fix`.
- Keep runtime dependencies at zero unless the article is about one.
- Two drizzle-kit versions live side by side as npm workspaces, `kit-0.31/` and `kit-1.0/`, each with its own
  drizzle-orm. Don't import drizzle-orm from `src/`: the root copy is whichever version npm hoisted. `src/` talks to
  the databases through PGlite and runs drizzle-kit as a CLI.
- The tests copy a 1,000-row database for every run and never touch a real database. Keep it that way.
