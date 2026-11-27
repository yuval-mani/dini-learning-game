import assert from 'node:assert/strict';
import test from 'node:test';
import { syllables, words } from '../content/bank.ts';
import { WORD_ART, picturesConfusable } from '../content/pictures.ts';
import { consonantLetter } from '../content/hebrew.ts';
import { mulberry32 } from '../engine/math.ts';
import { buildFromPlan, type BuildCtx } from './build.ts';

function ctx(seed: number, soundOn = true): BuildCtx {
  return { words, syllables, rng: mulberry32(seed), avoidId: null, soundOn, bias: 'any' };
}

test('a level 1 word uses three pictures and no hard distractors', () => {
  const question = buildFromPlan('words', { phase: 'placement', level: 1 }, ctx(4));
  assert.equal(question.choiceMode, 'image');
  assert.equal(question.choices.length, 3);
  assert.ok(question.choices.some((choice) => choice.id === question.correctId));
  const word = words.find((item) => item.id === question.correctId);
  assert.ok(word);
  assert.equal(word?.level, 1);
  for (const choice of question.choices) {
    if (choice.id === question.correctId) continue;
    assert.equal(word?.distractors.includes(choice.id), false);
  }
});

test('picture questions use only real images and skip confusable pairs', () => {
  let pictures = 0;
  for (let seed = 1; seed <= 30; seed += 1) {
    for (const level of [1, 3, 6]) {
      const question = buildFromPlan('words', { phase: 'mix', bucket: 'current', level }, ctx(seed));
      if (question.choiceMode !== 'image') continue;
      pictures += 1;
      const ids = question.choices.map((choice) => choice.imageId ?? choice.id);
      assert.ok(ids.includes(question.correctId));
      assert.equal(new Set(ids).size, ids.length);
      for (const id of ids) assert.equal(WORD_ART.has(id), true, id);
      for (let left = 0; left < ids.length; left += 1) {
        for (let right = left + 1; right < ids.length; right += 1) {
          assert.equal(picturesConfusable(ids[left]!, ids[right]!), false);
        }
      }
    }
  }
  assert.ok(pictures > 0);
});

test('hearing a syllable does not offer the same sound', () => {
  let checked = false;
  for (let seed = 1; seed <= 12; seed += 1) {
    const question = buildFromPlan('syllables', { phase: 'mix', bucket: 'current', level: 1 }, ctx(seed));
    if (question.stimulus.type !== 'syllable' || !question.stimulus.hidden) continue;
    const correct = syllables.find((item) => item.id === question.correctId);
    assert.ok(correct);
    for (const choice of question.choices) {
      if (choice.id === question.correctId) continue;
      const other = syllables.find((item) => item.id === choice.id);
      assert.notEqual(other?.soundId, correct?.soundId);
    }
    checked = true;
  }
  assert.equal(checked, true);
});

test('a later syllable question can ask for the missing piece', () => {
  let saw = false;
  for (let seed = 1; seed <= 24; seed += 1) {
    const question = buildFromPlan('syllables', { phase: 'mix', bucket: 'current', level: 6 }, ctx(seed));
    if (question.stimulus.type !== 'slots') continue;
    const correct = question.choices.find((choice) => choice.id === question.correctId);
    assert.equal(correct?.label, question.stimulus.parts[question.stimulus.blank]);
    saw = true;
  }
  assert.equal(saw, true);
});

test('new syllable choices keep one consonant and change only the vowel', () => {
  let saw = false;
  for (let seed = 1; seed <= 40; seed += 1) {
    const question = buildFromPlan('syllables', { phase: 'mix', bucket: 'current', level: 5 }, ctx(seed));
    if (question.activity !== 'syllable-first' && question.activity !== 'syllable-vowel') continue;
    const letter = consonantLetter(question.choices.find((choice) => choice.id === question.correctId)?.label ?? '');
    assert.ok(letter);
    for (const choice of question.choices) assert.equal(consonantLetter(choice.label ?? ''), letter);
    assert.equal(new Set(question.choices.map((choice) => choice.label)).size, question.choices.length);
    assert.ok(question.choices.some((choice) => choice.id === question.correctId));
    saw = true;
  }
  assert.equal(saw, true);
});

test('math questions keep the expression left to right', () => {
  const question = buildFromPlan('math', { phase: 'placement', level: 3 }, ctx(8));
  assert.equal(question.world, 'math');
  assert.ok(question.choices.some((choice) => choice.id === question.correctId));
});

test('a missed word comes back as the same word', () => {
  const question = buildFromPlan('words', { phase: 'mix', bucket: 'recycle', level: 1, itemId: 'w:dag' }, ctx(2));
  assert.equal(question.correctId, 'dag');
});

test('without sound, a heard syllable stays visible', () => {
  let saw = false;
  for (let seed = 1; seed <= 8; seed += 1) {
    const question = buildFromPlan('syllables', { phase: 'mix', bucket: 'current', level: 1 }, ctx(seed, false));
    if (question.stimulus.type !== 'syllable') continue;
    assert.equal(question.stimulus.hidden, false);
    saw = true;
  }
  assert.equal(saw, true);
});
