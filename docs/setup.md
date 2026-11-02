# Setup and dev tooling

## Install
1. Run `npm install` in the root folder.
2. `concurrently` is a dev dependency. It was added with `npm install concurrently --save-dev`.

## Run
- Run `npm run dev` in the root folder.
- `concurrently` starts the front end (`public`) and the back end (`server`) together.

## Notes
- npm blocked install scripts for `@swc/core` and `esbuild`. If the dev server fails, run `npm install-scripts ls` and approve them.
- `npm audit` reports vulnerabilities in dev packages. They are not fixed yet.

## Environment file
- Create `server/.env`. It is ignored by git.
- Put these two lines in it, with your own values:
  - `DATABASE_URL=...` (database connection string)
  - `GEMINI_API_KEY=...` (Gemini API key)
- Never commit this file or share its values.
- Without `DATABASE_URL`, the server stops with "DATABASE_URL environment variable is required".

## Database (Supabase)
- The database is Postgres with pgvector, hosted on Supabase.
- Use the Session pooler connection string as `DATABASE_URL`.
- On start, the server connects and runs `npm run migrate`.
- The migrations enable the `vector` extension and create the `embeddings` table.

## Migration fix (Node 26)
- Problem: `server/package.json` has `"type": "module"`. The old `server/.sequelizerc` used `require`, so it failed with "require is not defined in ES module scope".
- Fix: the file is now `server/sequelizerc.cjs`. The `migrate` and `migrate:create` scripts pass `--options-path sequelizerc.cjs`.
