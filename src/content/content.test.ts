import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test from 'node:test';
import { extraWords } from './extra-words.ts';
import { sentences } from './sentences.ts';
import { isVowelizedPhrase, isVowelizedWord } from './hebrew.ts';
import { WORD_ART } from './pictures.ts';
import { syllables, words } from './bank.ts';

test('the curated word bank is intact', () => {
  assert.ok(words.length > 300);
  assert.equal(new Set(words.map((word) => word.id)).size, words.length);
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

test('new words and sentences are vowelized', () => {
  for (const word of extraWords) assert.equal(isVowelizedWord(word.word), true, word.id);
  for (const sentence of sentences) {
    assert.equal(isVowelizedPhrase(sentence.text), true, sentence.id);
    assert.equal(isVowelizedPhrase(sentence.ask), true, sentence.ask);
    assert.ok(sentence.words.length >= 2);
  }
  assert.ok(sentences.length >= 24);
});

test('the art list matches the word image files', () => {
  const files = readdirSync(new URL('../../public/assets/words/', import.meta.url)).filter((name) => name.endsWith('.png')).map((name) => name.slice(0, -4));
  assert.deepEqual([...WORD_ART].sort(), files.sort());
});
