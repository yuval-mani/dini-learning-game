import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { PICTURE_BLOCKED, WORD_ART_IDS, hasWordArt } from './pictures.ts';
import { syllables, words as allWords } from './bank.ts';

const words = allWords.filter((word) => (word.grade ?? 1) === 1);

test('the curated word bank is intact', () => {
  assert.ok(words.length >= 243, `${words.length} grade א׳ words`);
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
  assert.equal(words.find((word) => word.id === 'ken')?.word, 'קֵן');
  assert.equal(words.find((word) => word.id === 'agala')?.syllables.join('|'), 'עֲ|גָ|לָה');
  assert.equal(words.find((word) => word.id === 'nemala')?.syllables.join('|'), 'נְ|מָ|לָה');
  assert.equal(words.find((word) => word.id === 'makrer')?.word, 'מְקָרֵר');
  assert.equal(words.find((word) => word.id === 'machded')?.word, 'מְחַדֵּד');
  assert.equal(words.find((word) => word.id === 'machvat')?.word, 'מַחֲבַת');
  assert.equal(words.find((word) => word.id === 'metate')?.word, 'מַטְאֲטֵא');
  assert.equal(words.find((word) => word.id === 'ananas')?.word, 'אָנָנָס');
  assert.deepEqual(words.find((word) => word.id === 'mayim')?.distractors, ['shemesh', 'har', 'ets']);
  assert.deepEqual(words.find((word) => word.id === 'tsipor')?.distractors, ['parpar', 'dvora', 'kipod']);
});

test('every picture-question word has its own image file', () => {
  const files = new Set(readdirSync('public/assets/words').filter((name) => name.endsWith('.png')));
  const eligible = words.filter((word) => hasWordArt(word.id));
  assert.ok(eligible.length > 67);
  const hashes = new Map<string, string>();
  for (const id of WORD_ART_IDS) {
    assert.equal(files.has(`${id}.png`), true, id);
    const hash = createHash('sha256').update(readFileSync(`public/assets/words/${id}.png`)).digest('hex');
    assert.equal(hashes.has(hash), false, `${id} shares a file with ${hashes.get(hash)}`);
    hashes.set(hash, id);
  }
  for (const word of words) {
    if (PICTURE_BLOCKED.has(word.id)) assert.equal(hasWordArt(word.id), false);
    else if (files.has(`${word.id}.png`)) assert.equal(hasWordArt(word.id), true);
  }
  for (const id of ['chevel', 'afarsek', 'iparon', 'gesher']) assert.equal(hasWordArt(id), true);
  for (const id of ['daf', 'ima', 'pita', 'gag', 'yam', 'kapit']) assert.equal(hasWordArt(id), false);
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
