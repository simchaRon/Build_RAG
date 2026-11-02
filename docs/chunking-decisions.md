# Chunking decisions

This page explains how we split each source into chunks, and why.

## What is a chunk?
A chunk is one piece of text saved as one row in `knowledge_base`. Each chunk later gets its own embedding (a vector). Search finds the chunks closest in meaning to a question.

## The trade-off
- Small chunks: search hits are exact, but each chunk has little context.
- Big chunks: more context, but one chunk may mix many topics, so search is less exact.
- We want chunks that are about one idea.

## Rule for PDFs and articles: 400 words, 50 words overlap
- **400 words** is about 500–600 tokens. This is big enough to hold a full idea and small enough to stay focused. It is far below any embedding model's input limit.
- **50 words overlap**: each chunk starts 350 words after the last one, so neighbours share 50 words. If an idea is cut at the edge of one chunk, it still appears whole in the next one.
- The same rule is used for PDFs and articles, so one function (`chunkText`) does both.
- Result: PDFs gave 15 chunks, articles gave 16.
- Not chosen: splitting articles by markdown heading. It may be tried later if search results are weak.

## Rule for Slack: one chunk per thread, plus a header
- **Thread = chunk.** Replies only make sense next to the message they answer. Keeping a thread together keeps the question and the answer in one chunk.
- **No time window.** We checked the data: messages are hours apart (for example 09:05, 09:45, 10:11, 11:32). A 15-minute window would put almost every message alone. The `thread_ts` field already tells us what belongs together.
- **Header line first.** Example: `[channel: lab-notes | date: 2025-10-01 | people: Sinai (scientist), Alvarez (safety)]`. It is part of the text that gets embedded. A short message like "Need that fix, fast" has no meaning alone. The header adds the channel, the date and who is speaking, so search can match it.
- **Long threads** (over 400 words) are split with the same `chunkText`. Every piece keeps the header.
- Result: 44 chunks (engineering 18, lab-notes 15, offtopic 11).

## Row identity
- `source`: `pdf`, `article` or `slack`.
- `source_id`: PDF file name, article name, or `<channel>_<thread id>`.
- `chunk_index`: order of the chunk inside its `source_id`.
- Each loader skips a source that is already saved, so running it twice adds no duplicates.

## How to change these numbers
- PDFs and articles: `CHUNK_WORDS` and `OVERLAP_WORDS` at the top of `server/services/pdfService.ts`.
- Slack header: `buildHeader` in `server/services/slackService.ts`.
- After a change, delete the old rows for that source and load again. The loaders skip sources that already exist.

## Related
- [PDF flow](flow-pdf-loading.md)
- [Article flow](flow-article-loading.md)
- [Slack flow](flow-slack-loading.md)
