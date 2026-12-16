import { defineConfig } from 'drizzle-kit';

// Every run points this at its own copy of the database, schema and migrations folder.
export default defineConfig({
  dialect: 'postgresql',
  driver: 'pglite',
  schema: process.env.SCHEMA ?? './schema/before.ts',
  out: process.env.OUT ?? './drizzle',
  dbCredentials: { url: process.env.DB ?? './data' },
});
