import { loadPdfs } from './pdfService';
import { loadArticles } from './articleService';
import { loadSlack } from './slackService';
import { embedAllChunks, embedText } from './embeddingService';
import sequelize from '../config/database';

const LLM_MODEL = 'gemini-3.5-flash-lite';
const LLM_URL = `https://generativelanguage.googleapis.com/v1beta/models/${LLM_MODEL}:generateContent`;
const TOP_K = 5;
// Cosine distance goes from 0 (same meaning) up to 2. Chunks farther than this are ignored.
const MAX_DISTANCE = 0.678;
const NO_ANSWER = 'I do not know. I could not find anything related in the knowledge base.';

interface Match {
  source: string;
  source_id: string;
  chunk_content: string;
}

// Make sure you've reviewd the README.md file to understand the task and the RAG flow

export const loadAllData = async () => {
  await loadPdfs();
  await loadArticles();
  await loadSlack();
  await embedAllChunks();
};

// "<=>" is pgvector's cosine distance: a smaller number means closer in meaning
const findClosestChunks = async (questionVector: number[]): Promise<Match[]> => {
  const [rows] = await sequelize.query(
    `SELECT source, source_id, chunk_content
     FROM knowledge_base
     WHERE embeddings_768 IS NOT NULL
       AND embeddings_768 <=> $1::vector <= $2
     ORDER BY embeddings_768 <=> $1::vector
     LIMIT ${TOP_K}`,
    { bind: [JSON.stringify(questionVector), MAX_DISTANCE] }
  );
  return rows as Match[];
};

const buildPrompt = (question: string, matches: Match[]): string => {
  const context = matches
    .map((m, i) => `[${i + 1}] (${m.source}: ${m.source_id})\n${m.chunk_content}`)
    .join('\n\n');

  return (
    'Answer the question using only the context below. ' +
    'If the context does not contain the answer, say you do not know. ' +
    'Write plain text in short paragraphs separated by a blank line. ' +
    'Do not use bullet points, headings or markdown.\n\n' +
    `Context:\n${context}\n\nQuestion: ${question}`
  );
};

const askLlm = async (prompt: string): Promise<string> => {
  const response = await fetch(LLM_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': process.env.GEMINI_API_KEY ?? '',
    },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
  });
  if (!response.ok) {
    throw new Error(
      `LLM request failed: ${response.status} ${await response.text()}`
    );
  }

  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
};

export interface Source {
  source: string;
  source_id: string;
}

export const ask = async (
  userQuestion: string
): Promise<{ answer: string; sources: Source[] }> => {
  const questionVector = await embedText(userQuestion, 'RETRIEVAL_QUERY');
  const matches = await findClosestChunks(questionVector);
  // Nothing close enough: do not ask the LLM, it would only guess
  if (matches.length === 0) return { answer: NO_ANSWER, sources: [] };

  const answer = await askLlm(buildPrompt(userQuestion, matches));

  // Several chunks can come from the same document, so list each document once
  const seen = new Set<string>();
  const sources = matches
    .map(({ source, source_id }) => ({ source, source_id }))
    .filter(({ source, source_id }) => {
      const key = `${source}:${source_id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  return { answer, sources };
};
