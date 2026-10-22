export type ClusterPassAction = 'edit-pass' | 'sign-pass';
export type ClusterPassOutcome = 'changed-claim' | 'untrusted-key' | 'accepted';

/** An inert teaching model. No JWT is produced, verified, stored or submitted. */
export function evaluateClusterPass(action: ClusterPassAction, trustsExposedKey: boolean) {
  const signedWithKey = action === 'sign-pass';
  const outcome: ClusterPassOutcome = !signedWithKey ? 'changed-claim' : !trustsExposedKey ? 'untrusted-key' : 'accepted';
  return {
    signedWithKey,
    accepted: outcome === 'accepted',
    outcome,
    title: outcome === 'accepted' ? 'Fresh administrator pass accepted' : outcome === 'untrusted-key' ? 'Fresh pass refused: key no longer trusted' : 'Edited pass refused: signature does not match',
    reason: outcome === 'accepted'
      ? 'The exposed key signs an administrator claim. This model service still trusts that key.'
      : outcome === 'untrusted-key'
        ? 'A fresh signature is still possible. This service no longer trusts its signing key.'
        : 'Editing a copied pass changes its claim, not its signature. The two no longer match.',
  };
}

export const CLUSTER_AUTHORITY_SOURCES = {
  incident: {
    url: 'https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf#page=14',
    label: 'OpenAI technical report · page 14, section V',
  },
  signature: {
    url: 'https://www.rfc-editor.org/rfc/rfc7515.html#section-5.2',
    label: 'RFC 7515 · signature validation',
  },
  scope: {
    url: 'https://metr.org/blog/2026-08-26-openai-hugging-face-incident-investigation/',
    label: 'METR / Redwood · investigation scope',
  },
};
