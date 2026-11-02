# Flow: answering a question (`ask`)

## What it does
Takes a user question, finds the chunks closest in meaning, and asks the LLM to answer using only those chunks.

## Steps
1. Embed the question with the same model as the chunks: `gemini-embedding-001`, 768 numbers. The task type is `RETRIEVAL_QUERY` (for stored chunks it is `RETRIEVAL_DOCUMENT`).
2. Search `knowledge_base` for the 5 closest chunks that are within a distance of 0.678 (`MAX_DISTANCE`). Closeness is the cosine distance (`<=>` in pgvector). A smaller distance means a closer meaning.
3. If no chunk is close enough, return "I do not know..." with no sources. The LLM is not called.
4. Otherwise build a prompt: the 5 chunks as context (with their source), then the question. The prompt tells the LLM to use only the context and to say "I do not know" if the answer is not there.
5. Send the prompt to `gemini-3.5-flash-lite` and get its text.
6. Build the list of sources: the `source` and `source_id` of each used chunk. Each document is listed once.
7. Return `{ answer, sources }`. The API route `POST /api/ask` sends both to the page.

## Choices
- **Same model for question and chunks (by the project owner):** vectors from different models cannot be compared.
- **Closest by vector distance (by the project owner):** no keyword search, no extra ranking.
- **Distance limit 0.678 (by the project owner):** cosine distance runs from 0 (same meaning) to 2. Chunks farther than the limit are not used. Change `MAX_DISTANCE` in `ragService.ts`.
- **Top 5 (default chosen by the assistant):** enough context without a long prompt. Change `TOP_K` in `ragService.ts`.
- **Paragraphs:** the prompt asks for plain text in short paragraphs separated by a blank line, with no bullets or markdown. The page splits the answer at blank lines and shows each paragraph on its own.
- **Sources:** shown under the answer as `PDF: file name`, `Article: name` or `Slack: channel_thread`.
- **"Use only the context":** this lowers the chance that the LLM invents facts.

## Files
- `server/services/ragService.ts`: `ask`, `findClosestChunks`, `buildPrompt`, `askLlm`
- `server/services/embeddingService.ts`: `embedText`
- `public/src/components/Home.tsx`: shows paragraphs and sources
- `server/controllers/ragController.ts`: `POST /api/ask` calls `ask`

## How to test
Load the data first (`POST /api/load_data`). Then call `ask('How long can the LV-1 prototype levitate before the battery drops?')`.
First test result: the answer said 4.5 minutes at first, and 5.1 to 5.5 minutes after refinements. This matches the Slack lab notes.

## Not done yet
- The limit 0.678 is loose. In a test, an off-topic question ("What is the capital of France?") had distances of about 0.49, so it passed the limit. The LLM then said "I do not know", but the page still listed 5 sources. On-topic questions had distances of 0.23 to 0.39. A limit near 0.45 would separate them in this test.
- (Done) Tested through the web page: "How do levboots work?" gave a full answer from the PDFs and articles.
