import { loadPdfs } from './pdfService';
import { loadArticles } from './articleService';
import { loadSlack } from './slackService';
import { embedAllChunks } from './embeddingService';

// Make sure you've reviewd the README.md file to understand the task and the RAG flow

export const loadAllData = async () => {
  await loadPdfs();
  await loadArticles();
  await loadSlack();
  await embedAllChunks();
};

export const ask = async (userQuestion: string): Promise<string> => {
  const placeholderAnswer = `Generate the answer based off the ${userQuestion}`;

  return placeholderAnswer;
};
