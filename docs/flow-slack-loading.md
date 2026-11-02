# Flow: loading Slack messages into the knowledge base

## What it does
Reads all messages from 3 Slack channels (`lab-notes`, `engineering`, `offtopic`) through a simulated API, groups them by thread, and saves each thread as a chunk.

## Steps
1. For each channel, skip it if rows with `source = 'slack'` and a `source_id` starting with `<channel>_` exist (no duplicates).
2. Fetch page 1, 2, 3, ... until a page returns no items. The API gives 10 items per page.
3. If the API answers "429" (too many requests), wait and try again. It waits for the `retry-after` time, or 1, 2, 4, 8 seconds. It gives up after 5 tries.
4. Group messages by `thread_ts`. A thread is the first message plus its replies. Sort them by time.
5. Build a header line: `[channel: ... | date: ... | people: Name (role), ...]`.
6. Write the chunk as the header, then one line per message: `user (role): text`.
7. If a thread is longer than 400 words, split it with `chunkText`. Each piece keeps the header.
8. Save with `bulkCreate`.

## Columns filled
- `source`: `slack`
- `source_id`: `<channel>_<thread id>`, for example `lab-notes_m0005`
- `chunk_index`: 0 for most threads; more only for very long threads
- `chunk_content`: header + messages
- Embedding columns stay empty.

## Why this design
- Messages are hours apart, so a time window would put almost every message alone. Threads are the natural unit.
- The header puts the channel, date, people and roles into the text that will be embedded. This helps search find the right chunk.
- Full reasoning: see [Chunking decisions](chunking-decisions.md).

## Files
- `server/services/slackService.ts`: `loadSlack`
- `server/services/pdfService.ts`: shared `chunkText`
- `server/services/ragService.ts`: `loadAllData` calls it

## Result of the first run
- engineering: 18 rows
- lab-notes: 15 rows
- offtopic: 11 rows
- Total: 44 rows. A second run added none.

## How to test
Run `loadAllData()` (or `POST /api/load_data`). Count Slack rows. Run it again: the count must stay the same.
