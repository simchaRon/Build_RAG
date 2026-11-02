# Flow: creating embeddings

## What it does
Turns the text of every chunk in `knowledge_base` into a vector of 768 numbers, and saves it in the `embeddings_768` column. Search uses these vectors later.

## Choices (made by the project owner)
- **Simple approach:** one request to the API per chunk. No batching.
- **768 dimensions:** the model is `gemini-embedding-001`, asked for 768 numbers (`outputDimensionality`). Smaller vectors use less space and are faster to search.
- **Use all the time we are given:** requests are paced at 95 per minute, just under the free limit of about 100. This is the `REQUESTS_PER_MINUTE` constant. Check the current limit on the Google AI page for your key and change it if needed.
- **Continue on another day:** if the daily quota runs out, the loader stops without an error. Run it again the next day. It only handles chunks that have no embedding yet.

## Steps
1. Find all rows where `embeddings_768` is empty.
2. For each row, send `chunk_content` to the Gemini API with task type `RETRIEVAL_DOCUMENT`.
3. Scale the vector to length 1 (normalize). The API does not do this for sizes other than the default, and search is better with it.
4. Save it with a direct SQL query that casts the text to `vector`.
5. Wait so that the pace stays under the limit.

## Errors and limits
- Per-minute limit (HTTP 429): wait 5, 10, 20, 40, then 60 seconds, and retry (5 tries).
- Daily limit (HTTP 429 with "PerDay" in the message): stop and log a message. Run again tomorrow.
- Other errors stop the run and are thrown.

## Why a direct SQL query?
The column is a pgvector `vector` type. The Sequelize model says "array of numbers", so Sequelize sends `{0.1,0.2}`, and the database refuses it. The database needs `[0.1,0.2]`. The query uses `JSON.stringify(vector)` and `::vector`.

## Files
- `server/services/embeddingService.ts`: `embedAllChunks`
- `server/services/ragService.ts`: `loadAllData` calls it last
- Needs `GEMINI_API_KEY` in `server/.env`

## Result of the first run
75 of 75 chunks embedded, all 768 numbers long. It used 75 requests of the daily quota.

## How to test
Run `embedAllChunks()`. In the SQL editor, check:
`select count(*) filter (where embeddings_768 is not null), count(*) from knowledge_base;`
Run again: nothing new should be embedded.

## Not done yet
- The `ask` function (turn a question into a vector, find the closest chunks, ask the LLM).
- `embeddings_1536` is not used.
