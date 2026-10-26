/** A bounded, character-level BPE lesson. No neural model or learner store is used. */
export const TOKEN_WORKSHOP_MERGES = 10;
export const TOKEN_WORKSHOP_CORPUS = [
  { word: 'low', count: 5 },
  { word: 'lower', count: 2 },
  { word: 'newest', count: 6 },
  { word: 'widest', count: 3 },
] as const;
export const TOKEN_WORKSHOP_HELD_OUT = 'lowest newer';

export interface CorpusWord { readonly word: string; readonly count: number }
export interface ToySymbol { readonly text: string; readonly wordEnd: boolean; readonly id: number }
export interface ToyPiece extends ToySymbol { readonly sourceStart: number; readonly sourceEnd: number }
export interface ToyPair { readonly left: ToySymbol; readonly right: ToySymbol; readonly count: number }
export interface ToyMerge extends ToyPair { readonly result: ToySymbol; readonly rank: number }
export interface ToyTokenizer {
  readonly rules: readonly ToyMerge[];
  readonly words: readonly { readonly word: string; readonly count: number; readonly pieces: readonly ToyPiece[] }[];
  readonly candidates: readonly ToyPair[];
}

// IDs are labels: 0 is the boundary, 1..10 are learned pieces, and every raw Unicode
// code point has the fixed ID 32 + code point. This deliberate toy fallback keeps
// unseen characters reversible without silently expanding the learned rule set.
const CHARACTER_ID_OFFSET = 32;
const boundary: ToySymbol = { text: '', wordEnd: true, id: 0 };
const symbolKey = (symbol: ToySymbol) => JSON.stringify([symbol.text, symbol.wordEnd]);
const pairKey = (left: ToySymbol, right: ToySymbol) => JSON.stringify([symbolKey(left), symbolKey(right)]);
const isWhitespace = (character: string) => /\s/u.test(character);

function compareText(a: string, b: string): number {
  const left = Array.from(a, character => character.codePointAt(0)!);
  const right = Array.from(b, character => character.codePointAt(0)!);
  for (let i = 0; i < Math.min(left.length, right.length); i++) if (left[i] !== right[i]) return left[i] - right[i];
  return left.length - right.length;
}
function compareSymbols(a: ToySymbol, b: ToySymbol): number {
  return compareText(a.text, b.text) || Number(a.wordEnd) - Number(b.wordEnd);
}

/** No trimming, case folding, Unicode normalization, or whitespace collapsing. */
export function toyCharacters(text: string, includeBoundaries = true): ToyPiece[] {
  const pieces: ToyPiece[] = [];
  let offset = 0, insideWord = false;
  for (const character of text) {
    if (isWhitespace(character) && insideWord && includeBoundaries) pieces.push({ ...boundary, sourceStart: offset, sourceEnd: offset });
    pieces.push({ text: character, wordEnd: false, id: character.codePointAt(0)! + CHARACTER_ID_OFFSET, sourceStart: offset, sourceEnd: offset + character.length });
    insideWord = !isWhitespace(character);
    offset += character.length;
  }
  if (insideWord && includeBoundaries) pieces.push({ ...boundary, sourceStart: offset, sourceEnd: offset });
  return pieces;
}

/** Count overlapping adjacent positions; replace matching pairs left to right without overlap. */
export function applyToyMerge(pieces: readonly ToyPiece[], rule: ToyMerge): ToyPiece[] {
  const result: ToyPiece[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const left = pieces[i], right = pieces[i + 1];
    if (right && left.id === rule.left.id && right.id === rule.right.id) {
      result.push({ ...rule.result, sourceStart: left.sourceStart, sourceEnd: right.sourceEnd });
      i++;
    } else result.push(left);
  }
  return result;
}

function countPairs(words: ToyTokenizer['words']): ToyPair[] {
  const pairs = new Map<string, ToyPair>();
  for (const { pieces, count } of words) for (let i = 0; i < pieces.length - 1; i++) {
    const left = pieces[i], right = pieces[i + 1], key = pairKey(left, right);
    const existing = pairs.get(key);
    pairs.set(key, { left, right, count: (existing?.count ?? 0) + count });
  }
  return [...pairs.values()].sort((a, b) => b.count - a.count || compareSymbols(a.left, b.left) || compareSymbols(a.right, b.right));
}

export function trainToyTokenizer(corpus: readonly CorpusWord[], mergeCount = TOKEN_WORKSHOP_MERGES): ToyTokenizer {
  if (!Number.isInteger(mergeCount) || mergeCount < 0 || mergeCount > TOKEN_WORKSHOP_MERGES) throw new RangeError('Choose 0 to 10 merges.');
  for (const item of corpus) {
    if (!item.word || /\s/u.test(item.word) || !Number.isSafeInteger(item.count) || item.count <= 0) throw new RangeError('Corpus entries need one nonempty word and a positive integer count.');
  }
  let words = corpus.map(item => ({ ...item, pieces: toyCharacters(item.word) }));
  const rules: ToyMerge[] = [], symbols = new Map<string, ToySymbol>();
  for (let index = 0; index < mergeCount; index++) {
    const best = countPairs(words)[0];
    if (!best) break;
    const shape = { text: best.left.text + best.right.text, wordEnd: best.right.wordEnd };
    const key = symbolKey({ ...shape, id: -1 });
    const result = symbols.get(key) ?? { ...shape, id: symbols.size + 1 };
    symbols.set(key, result);
    const rule = { ...best, result, rank: index + 1 };
    rules.push(rule);
    words = words.map(item => ({ ...item, pieces: applyToyMerge(item.pieces, rule) }));
  }
  return { rules, words, candidates: countPairs(words) };
}

/** Apply the frozen ranked rules, never re-counting the text being encoded. */
export function encodeToyText(text: string, rules: readonly ToyMerge[], ruleCount = rules.length): ToyPiece[] {
  if (!Number.isInteger(ruleCount) || ruleCount < 0 || ruleCount > rules.length) throw new RangeError('Invalid rule count.');
  return rules.slice(0, ruleCount).reduce((pieces, rule) => applyToyMerge(pieces, rule), toyCharacters(text));
}

/** Reconstruct from IDs alone. Boundary markers emit nothing; whitespace IDs emit their exact character. */
export function decodeToyIds(ids: readonly number[], rules: readonly ToyMerge[]): string {
  const learned = new Map(rules.map(rule => [rule.result.id, rule.result.text]));
  return ids.map(id => {
    if (!Number.isInteger(id)) throw new RangeError('Invalid token ID.');
    if (id === 0) return '';
    const text = learned.get(id);
    if (text !== undefined) return text;
    if (id >= CHARACTER_ID_OFFSET && id <= CHARACTER_ID_OFFSET + 0x10ffff) return String.fromCodePoint(id - CHARACTER_ID_OFFSET);
    throw new RangeError('Unknown token ID.');
  }).join('');
}

export function visibleToyText(symbol: Pick<ToySymbol, 'text' | 'wordEnd'>): string {
  return Array.from(symbol.text, character => {
    if (character === ' ') return '␠';
    if (character === '\t') return '⇥';
    if (character === '\n') return '↵';
    if (character === '\r') return '␍';
    if (/\s/u.test(character) || /[\u0000-\u001f\u007f-\u009f]/u.test(character)) return `U+${character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`;
    return character;
  }).join('') + (symbol.wordEnd ? '·' : '');
}

export const DEFAULT_TOY_TOKENIZER = trainToyTokenizer(TOKEN_WORKSHOP_CORPUS);
