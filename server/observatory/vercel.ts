import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleObservatory } from './handler.ts';

/** Separate entry point; the existing musical guide endpoint is unchanged. */
export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse) {
  await handleObservatory(req, res);
}
