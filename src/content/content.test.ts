import assert from 'node:assert/strict';
import test from 'node:test';
import { syllables, words } from './bank.ts';

test('the curated word bank is intact', () => {
  assert.equal(words.length, 243);
  const ids = new Set(words.map((word) => word.id));
  for (const level of [1, 2, 3, 4, 5, 6]) {
    assert.ok(words.some((word) => word.level === level));
  }
  for (const word of words) {
    assert.ok(word.word.length > 0);
    assert.equal(word.syllables.join('').replace(/[\u0591-\u05C7]/g, ''), word.plain);
    for (const id of word.distractors) assert.ok(ids.has(id), `${word.id} -> ${id}`);
  }
  const dag = words.find((word) => word.id === 'dag');
  assert.equal(dag?.word, 'דָּג');
  assert.ok(dag?.distractors.includes('gag'));
});

test('the curated syllable bank keeps homophone groups', () => {
  assert.equal(syllables.length, 279);
  for (const stage of [1, 2, 3, 4, 5]) {
    assert.ok(syllables.some((item) => item.stage === stage));
  }
  const alef = syllables.find((item) => item.id === 'alef_kamatz_0');
  assert.equal(alef?.text, 'אָ');
  assert.ok(alef?.homophones?.includes('אַ'));
  assert.equal(alef?.soundId, 'a');
});
