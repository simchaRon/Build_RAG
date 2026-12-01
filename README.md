# Lev-Boots RAG

A Retrieval-Augmented Generation (RAG) system that answers questions about "Lev-Boots", a fictional levitation technology, using **only** its knowledge base: 3 PDFs, 5 web articles and 3 Slack channels. Every answer shows the sources it came from, and the system says "I do not know" instead of guessing.

Built as the RAG project of the *AI for Developers* course (ELEVACTION). The course gave the UI and the database model; I designed and built the backend pipeline, working with an AI coding agent (Claude Code): I made the design decisions, reviewed the code and tested the results. The original assignment is in [docs/assignment.md](docs/assignment.md).

## How it works

```
PDFs ─┐
Articles ─┼─> chunk ─> embed (Gemini, 768 dims) ─> Postgres + pgvector
Slack API ┘                                              │
                                                         ▼
Question ─> embed ─> 5 closest chunks (cosine, distance limit) ─> Gemini answer + sources
```

## Design decisions

- **Chunking by source type** ([details](docs/chunking-decisions.md)):
  - PDFs and articles: 400 words with 50 words overlap, so an idea cut at a chunk edge still appears whole in the next one.
  - Slack: one chunk per thread, with a header line (channel, date, people). A short reply like "Need that fix, fast" means nothing alone; the header gives search the context.
- **Slack loader** handles the API's pagination and rate limiting.
- **Embeddings** ([details](docs/flow-embeddings.md)): `gemini-embedding-001` at 768 dimensions, normalized; paced under the free-tier limit with exponential backoff, and resumable the next day if the daily quota runs out.
- **Grounded answers** ([details](docs/flow-ask.md)): a cosine distance limit filters out unrelated chunks. If nothing is close enough, the LLM is not called at all. The prompt tells the model to answer only from the context.
- **Idempotent loading:** running the loaders twice adds no duplicates.

## Results

- 75 chunks (15 from PDFs, 16 from articles, 44 from Slack), all embedded.
- On-topic questions matched chunks at a distance of 0.23–0.39; an off-topic question ("What is the capital of France?") came in at about 0.49, and the model answered "I do not know".
- Next step: tighten the distance limit (currently 0.678) to about 0.45, so off-topic questions show no sources either.

## Tech stack

TypeScript, Node.js, Express, React (Vite), PostgreSQL + pgvector (Supabase), Sequelize, Google Gemini API.

## Running the project

1. `npm i` in the root directory.
2. Create `server/.env` with `DATABASE_URL` (Postgres with pgvector, local or Supabase) and `GEMINI_API_KEY`. Migrations run automatically on start.
3. `npm run dev` in the root directory (runs front end and back end together).
4. Open [http://localhost:5173/](http://localhost:5173/).

More in [docs/setup.md](docs/setup.md). All docs: [docs/DOCS.md](docs/DOCS.md).
