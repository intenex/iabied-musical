import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleTalk } from './talk.ts';

/** Vercel Node function entry for POST /api/talk (streams text). */
export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end('POST only');
    return;
  }
  await handleTalk(req, res);
}
