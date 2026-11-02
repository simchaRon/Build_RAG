# Flow: loading articles into the knowledge base

## What it does
Downloads 5 markdown articles from a public gist, splits them into chunks, and saves each chunk in `knowledge_base`.

## Steps
1. For each of the 5 article IDs, build the name `article-<n>_<id>`.
2. Skip it if rows with `source = 'article'` and that `source_id` already exist (no duplicates).
3. Fetch `<gist base URL>/<name>.md`. Throw an error if the download fails.
4. Split the text with `chunkText` (400 words, 50 overlap). See [PDF flow](flow-pdf-loading.md).
5. Save rows with `bulkCreate`.

## Columns filled
- `source`: `article`
- `source_id`: for example `article-3_hover-polo`
- `chunk_index`, `chunk_content`
- Embedding columns stay empty.

## Files
- `server/services/articleService.ts`: `loadArticles`
- `server/services/pdfService.ts`: shared `chunkText`

## Result of the first run
Article chunks: 3, 3, 4, 3, 3 (total 16 rows).

## How to test
Run `loadAllData()` and count rows per `source_id`. Run it again: no new rows.

# Flow: loadAllData

`loadAllData` in `server/services/ragService.ts` calls `loadPdfs`, `loadArticles` and `loadSlack`, in that order.
The route `POST /api/load_data` calls it.
It also calls `loadSlack`, and then `embedAllChunks`. See [Slack flow](flow-slack-loading.md) and [embeddings flow](flow-embeddings.md).
