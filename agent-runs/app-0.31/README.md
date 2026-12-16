# notes-api

A small API on Drizzle ORM. The database is Postgres (PGlite, in `./data`); it holds the users who signed up.

- `npm start`: the server on port 3000
- `npm run db:push`: apply `src/schema.ts` to the database
