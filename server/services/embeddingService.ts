import { Op } from 'sequelize';
import KnowledgeBase from '../models/KnowledgeBase';
import sequelize from '../config/database';

const MODEL = 'gemini-embedding-001';
const DIMENSIONS = 768;
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:embedContent`;

// Free tier allows about 100 requests per minute. We stay just under it,
// so we use almost all the time we are given without being blocked.
const REQUESTS_PER_MINUTE = 95;
const MIN_INTERVAL_MS = Math.ceil(60000 / REQUESTS_PER_MINUTE);
const MAX_RETRIES = 5;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Thrown when the daily quota is used up. We stop and continue on another day.
class DailyQuotaError extends Error {}

// Smaller-than-default vectors must be scaled to length 1 for good search results
const normalize = (vector: number[]): number[] => {
  const length = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
  return length === 0 ? vector : vector.map((v) => v / length);
};

// RETRIEVAL_DOCUMENT for stored chunks, RETRIEVAL_QUERY for user questions
export const embedText = async (
  text: string,
  taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY' = 'RETRIEVAL_DOCUMENT'
): Promise<number[]> => {
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': process.env.GEMINI_API_KEY ?? '',
      },
      body: JSON.stringify({
        content: { parts: [{ text }] },
        taskType,
        outputDimensionality: DIMENSIONS,
      }),
    });

    if (response.status === 429) {
      const body = await response.text();
      if (/PerDay/i.test(body)) throw new DailyQuotaError(body);
      // Per-minute limit: wait, then try again
      await sleep(Math.min(2 ** attempt * 5000, 60000));
      continue;
    }
    if (!response.ok) {
      throw new Error(`Embedding failed: ${response.status} ${await response.text()}`);
    }

    const data = (await response.json()) as { embedding: { values: number[] } };
    return normalize(data.embedding.values);
  }
  throw new Error('Embedding failed: rate limit kept blocking after retries');
};

// Embeds every chunk that has no embedding yet, one request per chunk.
// Safe to run again: finished chunks are skipped, so it continues where it stopped.
export const embedAllChunks = async (): Promise<{
  embedded: number;
  remaining: number;
}> => {
  const pending = await KnowledgeBase.findAll({
    where: { embeddings_768: { [Op.is]: null } },
    attributes: ['id', 'chunk_content'],
    order: [['id', 'ASC']],
  });

  let embedded = 0;
  try {
    for (const row of pending) {
      const started = Date.now();
      const vector = await embedText(row.chunk_content);
      // The column type is pgvector, which needs the text form [0.1,0.2,...]
      await sequelize.query(
        'UPDATE knowledge_base SET embeddings_768 = $1::vector, updated_at = NOW() WHERE id = $2',
        { bind: [JSON.stringify(vector), row.id] }
      );
      embedded++;

      const wait = MIN_INTERVAL_MS - (Date.now() - started);
      if (wait > 0) await sleep(wait);
    }
  } catch (error) {
    if (!(error instanceof DailyQuotaError)) throw error;
    console.log('Daily embedding quota used up. Run again tomorrow to continue.');
  }

  return { embedded, remaining: pending.length - embedded };
};
