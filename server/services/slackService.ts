import { Op } from 'sequelize';
import KnowledgeBase from '../models/KnowledgeBase';
import { chunkText } from './pdfService';

const API_URL = 'https://lev-boots-slack-api.jona-581.workers.dev/';
const CHANNELS = ['lab-notes', 'engineering', 'offtopic'];
const MAX_RETRIES = 5;

interface SlackMessage {
  id: string;
  channel: string;
  user: string;
  role: string;
  ts: string;
  text: string;
  thread_ts: string;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The API is rate limited, so wait and retry when it says "too many requests"
const fetchPage = async (channel: string, page: number) => {
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const response = await fetch(`${API_URL}?channel=${channel}&page=${page}`);

    if (response.status === 429) {
      const wait = Number(response.headers.get('retry-after')) || 2 ** attempt;
      await sleep(wait * 1000);
      continue;
    }
    if (!response.ok) {
      throw new Error(
        `Slack API failed: ${channel} page ${page}: ${response.status}`
      );
    }
    return (await response.json()) as { items: SlackMessage[] };
  }
  throw new Error(`Slack API rate limit: ${channel} page ${page}`);
};

const fetchChannel = async (channel: string): Promise<SlackMessage[]> => {
  const messages: SlackMessage[] = [];

  for (let page = 1; ; page++) {
    const { items } = await fetchPage(channel, page);
    if (items.length === 0) break;
    messages.push(...items);
  }

  return messages;
};

// One thread = the first message plus its replies, in time order
const groupByThread = (messages: SlackMessage[]) => {
  const threads = new Map<string, SlackMessage[]>();

  for (const message of messages) {
    const thread = threads.get(message.thread_ts) ?? [];
    thread.push(message);
    threads.set(message.thread_ts, thread);
  }
  threads.forEach((thread) => thread.sort((a, b) => a.ts.localeCompare(b.ts)));

  return threads;
};

const buildHeader = (channel: string, thread: SlackMessage[]): string => {
  const people = [...new Set(thread.map((m) => `${m.user} (${m.role})`))];
  const date = thread[0].ts.slice(0, 10);
  return `[channel: ${channel} | date: ${date} | people: ${people.join(', ')}]`;
};

export const loadSlack = async (): Promise<number> => {
  let saved = 0;

  for (const channel of CHANNELS) {
    // Skip channels already loaded, so running twice does not create duplicates
    const existing = await KnowledgeBase.count({
      where: {
        source: 'slack',
        source_id: { [Op.like]: `${channel.replace('-', '\\-')}\\_%` },
      },
    });
    if (existing > 0) continue;

    const threads = groupByThread(await fetchChannel(channel));
    const rows: {
      source: string;
      source_id: string;
      chunk_index: number;
      chunk_content: string;
    }[] = [];

    for (const [threadId, thread] of threads) {
      const header = buildHeader(channel, thread);
      const body = thread
        .map((m) => `${m.user} (${m.role}): ${m.text}`)
        .join('\n');

      // Long threads are split, and every piece keeps the header
      chunkText(body).forEach((piece, chunk_index) => {
        rows.push({
          source: 'slack',
          source_id: `${channel}_${threadId}`,
          chunk_index,
          chunk_content: `${header}\n${piece}`,
        });
      });
    }

    await KnowledgeBase.bulkCreate(rows);
    saved += rows.length;
  }

  return saved;
};
