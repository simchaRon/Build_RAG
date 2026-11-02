import KnowledgeBase from '../models/KnowledgeBase';
import { chunkText } from './pdfService';

const BASE_URL =
  'https://gist.githubusercontent.com/JonaCodes/394d01021d1be03c9fe98cd9696f5cf3/raw';
const ARTICLE_IDS = [
  'military-deployment-report',
  'urban-commuting',
  'hover-polo',
  'warehousing',
  'consumer-safety',
];

export const loadArticles = async (): Promise<number> => {
  let saved = 0;

  for (const [i, id] of ARTICLE_IDS.entries()) {
    const sourceId = `article-${i + 1}_${id}`;

    // Skip articles already loaded, so running twice does not create duplicates
    const existing = await KnowledgeBase.count({
      where: { source: 'article', source_id: sourceId },
    });
    if (existing > 0) continue;

    const response = await fetch(`${BASE_URL}/${sourceId}.md`);
    if (!response.ok) {
      throw new Error(`Failed to fetch ${sourceId}: ${response.status}`);
    }

    const chunks = chunkText(await response.text());
    await KnowledgeBase.bulkCreate(
      chunks.map((chunk_content, chunk_index) => ({
        source: 'article',
        source_id: sourceId,
        chunk_index,
        chunk_content,
      }))
    );
    saved += chunks.length;
  }

  return saved;
};
