import { defineConfig } from 'drizzle-kit'

/** Writes SQL migrations to `drizzle/`; `pnpm db:migrate:local` applies them. */
export default defineConfig({
  schema: './src/db/auth-schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
})
