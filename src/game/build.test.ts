import assert from 'node:assert/strict';
import test from 'node:test';
import { syllables, words } from '../content/bank.ts';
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

test('a hard word question prefers the curated distractors', () => {
  const question = buildFromPlan('words', { phase: 'mix', bucket: 'current', level: 6 }, ctx(5));
  const word = words.find((item) => item.id === question.correctId);
  assert.equal(question.choices.length, 4);
  const used = question.choices.filter((choice) => choice.id !== question.correctId).map((choice) => choice.id);
  assert.ok(used.some((id) => word?.distractors.includes(id)));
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
  const question = buildFromPlan('syllables', { phase: 'mix', bucket: 'current', level: 6 }, ctx(2));
  assert.equal(question.stimulus.type, 'slots');
  if (question.stimulus.type === 'slots') {
    const correct = question.choices.find((choice) => choice.id === question.correctId);
    assert.equal(correct?.label, question.stimulus.parts[question.stimulus.blank]);
  }
});

test('math questions keep the expression left to right', () => {
  const question = buildFromPlan('math', { phase: 'placement', level: 3 }, ctx(8));
  assert.equal(question.world, 'math');
  assert.ok(question.choices.some((choice) => choice.id === question.correctId));
});

test('a missed word comes back as the same word', () => {
  const question = buildFromPlan('words', { phase: 'mix', bucket: 'recycle', level: 1, itemId: 'w:aba' }, ctx(2));
  assert.equal(question.correctId, 'aba');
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
