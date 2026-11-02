import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { PDFParse } from 'pdf-parse';
import KnowledgeBase from '../models/KnowledgeBase';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PDF_DIR = path.join(__dirname, '../knowledge_pdfs');

const CHUNK_WORDS = 400;
const OVERLAP_WORDS = 50;

export const chunkText = (text: string): string[] => {
  const words = text.split(/\s+/).filter(Boolean);
  const step = CHUNK_WORDS - OVERLAP_WORDS;
  const chunks: string[] = [];

  for (let start = 0; start < words.length; start += step) {
    chunks.push(words.slice(start, start + CHUNK_WORDS).join(' '));
    if (start + CHUNK_WORDS >= words.length) break;
  }

  return chunks;
};

const readPdfText = async (filePath: string): Promise<string> => {
  const parser = new PDFParse({ data: await fs.readFile(filePath) });
  try {
    const result = await parser.getText();
    return result.text;
  } finally {
    await parser.destroy();
  }
};

export const loadPdfs = async (): Promise<number> => {
  const files = (await fs.readdir(PDF_DIR)).filter((f) => f.endsWith('.pdf'));
  let saved = 0;

  for (const file of files) {
    // Skip files already loaded, so running twice does not create duplicates
    const existing = await KnowledgeBase.count({
      where: { source: 'pdf', source_id: file },
    });
    if (existing > 0) continue;

    const chunks = chunkText(await readPdfText(path.join(PDF_DIR, file)));
    await KnowledgeBase.bulkCreate(
      chunks.map((chunk_content, chunk_index) => ({
        source: 'pdf',
        source_id: file,
        chunk_index,
        chunk_content,
      }))
    );
    saved += chunks.length;
  }

  return saved;
};
