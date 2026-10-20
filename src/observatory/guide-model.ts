type ConversationMessage = { role: 'user' | 'assistant'; content: string };
function removeLeadingReplies(history: ConversationMessage[]) {
  while (history.at(0)?.role === 'assistant') history.shift();
}
export function prepareGuideRequest(messages: ConversationMessage[], mode: 'explain' | 'challenge' | 'socratic', claimId?: string) {
  const history = messages.slice(-7).map(({ role, content }) => ({ role, content: content.slice(0, 2000) }));
  removeLeadingReplies(history);
  const request = { messages: history, mode, ...(claimId ? { claimId } : {}) };
  // The server's body limit is bytes, not characters. Keep the newest question even
  // for CJK or emoji text, trimming older complete exchanges to leave headroom.
  const bytes = () => new TextEncoder().encode(JSON.stringify(request)).byteLength;
  while (history.length > 1 && bytes() > 22 * 1024) {
    history.shift();
    removeLeadingReplies(history);
  }
  return request;
}
