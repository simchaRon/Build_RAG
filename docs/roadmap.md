# Roadmap

## Done
- Installed `concurrently` so one command runs front end and back end.

## Next
- Review `npm audit` findings.
- Connected to Supabase and ran the first two migrations (pgvector + embeddings table).
- Fixed the migrate command for ESM / Node 26.
- PDF loading: 3 PDFs chunked (400 words, 50 overlap) and saved, 15 rows.

## Next (data)
- ~~Call `loadPdfs` from `loadAllData`.~~ Done.
- ~~Load the 5 articles.~~ Done (16 rows).
- ~~Load the Slack channels (with pagination).~~ Done (44 rows).
- ~~Create embeddings.~~ Done (75 chunks, 768 dims).
- ~~Build `ask`: embed the question, find close chunks, answer with Gemini.~~ Done.
- (Done) Distance limit 0.678. Next: check if it is too loose (see flow-ask.md).
- (Done) Show sources and split the answer into paragraphs.
