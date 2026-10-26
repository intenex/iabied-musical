import test from 'node:test';
import assert from 'node:assert/strict';
import { TOKEN_WORKSHOP_CORPUS, TOKEN_WORKSHOP_HELD_OUT, DEFAULT_TOY_TOKENIZER, trainToyTokenizer, encodeToyText, decodeToyIds, toyCharacters, visibleToyText } from './token-workshop-model.ts';

test('weighted corpus counts determine the merge; tied pairs follow the disclosed lexical rule', () => {
  const initial = trainToyTokenizer(TOKEN_WORKSHOP_CORPUS, 0);
  assert.deepEqual(initial.candidates.slice(0, 3).map(pair => [visibleToyText(pair.left), visibleToyText(pair.right), pair.count]), [['e', 's', 9], ['s', 't', 9], ['t', '·', 9]]);
  assert.deepEqual(DEFAULT_TOY_TOKENIZER.rules.map(rule => [visibleToyText(rule.left), visibleToyText(rule.right), rule.count]), [
    ['e', 's', 9], ['es', 't', 9], ['est', '·', 9], ['l', 'o', 7], ['lo', 'w', 7], ['e', 'w', 6], ['ew', 'est·', 6], ['n', 'ewest·', 6], ['low', '·', 5], ['d', 'est·', 3],
  ]);
  const reversed = trainToyTokenizer([...TOKEN_WORKSHOP_CORPUS].reverse());
  assert.deepEqual(reversed.rules, DEFAULT_TOY_TOKENIZER.rules, 'corpus row order does not decide ties');
  const changed = trainToyTokenizer(TOKEN_WORKSHOP_CORPUS.map(item => ({ ...item, count: item.word === 'lower' ? 12 : item.count })), 1);
  assert.equal(visibleToyText(changed.rules[0].result), 'we');
  assert.equal(changed.rules[0].count, 18, 'lower contributes 12 and newest contributes 6');
});

test('unseen words use frozen rules and exact stable IDs, without teaching the tokenizer', () => {
  const rules = DEFAULT_TOY_TOKENIZER.rules, before = JSON.stringify(rules);
  assert.ok(TOKEN_WORKSHOP_HELD_OUT.split(' ').every(word => !TOKEN_WORKSHOP_CORPUS.some(item => item.word === word)));
  const pieces = encodeToyText(TOKEN_WORKSHOP_HELD_OUT, rules);
  assert.deepEqual(pieces.map(visibleToyText), ['low', 'est·', '␠', 'n', 'ew', 'e', 'r', '·']);
  assert.deepEqual(pieces.map(piece => piece.id), [5, 3, 64, 142, 6, 133, 146, 0]);
  assert.equal(decodeToyIds(pieces.map(piece => piece.id), rules), TOKEN_WORKSHOP_HELD_OUT);
  assert.equal(JSON.stringify(rules), before);
  assert.deepEqual(encodeToyText('newer', rules).map(piece => piece.id), encodeToyText('newer newer', rules).slice(0, 5).map(piece => piece.id));
});

test('IDs alone round-trip exact whitespace, punctuation, Unicode and empty input at every learning stage', () => {
  const samples = ['', ' ', '  lowest  newer\n', '\tlow\r\nnewer\t', 'LOW, lower!', 'lowest\u00a0newer', '🪡 café e\u0301 🇯🇵', '\u0000a\u001f', 'literal · marker', '\ud800'];
  for (let count = 0; count <= 10; count++) {
    const { rules } = trainToyTokenizer(TOKEN_WORKSHOP_CORPUS, count);
    for (const text of samples) {
      const pieces = encodeToyText(text, rules);
      assert.equal(pieces.map(piece => piece.text).join(''), text);
      assert.equal(decodeToyIds(pieces.map(piece => piece.id), rules), text);
      for (const piece of pieces) assert.equal(text.slice(piece.sourceStart, piece.sourceEnd), piece.text);
      for (const whitespace of pieces.filter(piece => /\s/u.test(piece.text))) assert.equal(Array.from(whitespace.text).length, 1, 'merges never absorb whitespace');
    }
  }
});

test('overlapping positions count, but a replacement consumes each symbol once', () => {
  const frame = trainToyTokenizer([{ word: 'aaaa', count: 2 }], 1);
  assert.equal(frame.rules[0].count, 6);
  assert.equal(frame.rules[0].result.text, 'aa');
  assert.deepEqual(encodeToyText('aaaa', frame.rules).map(visibleToyText), ['aa', 'aa', '·']);
  assert.deepEqual(encodeToyText('a a', frame.rules).map(visibleToyText), ['a', '·', '␠', 'a', '·']);
});

test('boundaries are separate from literal punctuation and empty corpora stop safely', () => {
  assert.deepEqual(toyCharacters('·').map(piece => piece.id), [215, 0]);
  assert.equal(decodeToyIds([215, 0], []), '·');
  assert.deepEqual(trainToyTokenizer([]).rules, []);
  assert.equal(trainToyTokenizer([{ word: 'a', count: 1 }]).rules.length, 1);
  assert.throws(() => decodeToyIds([11], []), RangeError);
  assert.throws(() => decodeToyIds([NaN], []), RangeError);
  assert.throws(() => trainToyTokenizer([{ word: 'two words', count: 1 }]), RangeError);
  assert.throws(() => trainToyTokenizer([{ word: 'a', count: 0 }]), RangeError);
  assert.throws(() => trainToyTokenizer(TOKEN_WORKSHOP_CORPUS, 11), RangeError);
  assert.throws(() => encodeToyText('low', [], 1), RangeError);
});
