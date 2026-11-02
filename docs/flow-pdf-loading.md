# Flow: loading PDFs into the knowledge base

## What it does
Reads the 3 PDFs in `server/knowledge_pdfs`, splits the text into chunks, and saves each chunk as a row in the `knowledge_base` table.

## Steps
1. List the `.pdf` files in `server/knowledge_pdfs`.
2. Skip a file if rows with `source = 'pdf'` and its file name already exist. This stops duplicates.
3. Read the text with `pdf-parse` (v2, `PDFParse` class).
4. Split the text into chunks of 400 words. Each chunk starts 350 words after the last one, so chunks share 50 words (overlap).
5. Save rows with `bulkCreate`.

## Columns filled
- `source`: `pdf`
- `source_id`: the file name
- `chunk_index`: 0, 1, 2, ... for each file
- `chunk_content`: the chunk text
- Embedding columns stay empty. A later step fills them.

## Rules
- Chunk size: 400 words. Overlap: 50 words. Both are constants in the service file.
- Why these numbers: see [Chunking decisions](chunking-decisions.md).
- Why overlap: an idea cut at a chunk edge still appears whole in the next chunk.

## Files
- `server/services/pdfService.ts`: `chunkText` and `loadPdfs`
- `server/models/KnowledgeBase.ts`: the table model

## Result of the first run
- OpEd: 4 chunks
- Research Paper: 6 chunks
- White Paper: 5 chunks
- Total: 15 rows

## How to test
Call `loadPdfs()` once and count rows per `source_id` in `knowledge_base`. Call it again: it should save 0 new rows.

## Not done yet
- `loadPdfs` is not called from `loadAllData` in `ragService.ts`.
- Embeddings are not created.
