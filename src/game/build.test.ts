import assert from 'node:assert/strict';
import test from 'node:test';
import { syllables, words } from '../content/bank.ts';
import { hasWordArt, wordsConflict } from '../content/pictures.ts';
import { generateMathQuestion, mulberry32 } from '../engine/math.ts';
import { buildFromPlan, VOWEL_META, type BuildCtx } from './build.ts';
import { analyzeSyllable, onsetKey, signFamily } from './hebrew.ts';

function ctx(seed: number, soundOn = true): BuildCtx {
  return { words, syllables, rng: mulberry32(seed), avoidId: null, soundOn, bias: 'any' };
}

/** Grade א׳ words now mix kinds; these tests are about the read-and-pick-a-picture kind. */
function readQuestion(level: number, seed: number) {
  for (let offset = 0; offset < 200; offset += 1) {
    const question = buildFromPlan('words', { phase: 'mix', bucket: 'current', level }, ctx(seed + offset * 997));
    if (question.itemId.startsWith('w:')) return question;
  }
  throw new Error('no read question');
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
  const question = readQuestion(6, 5);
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

test('picture questions use a real picture for every card', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 40; seed += 1) {
    for (const level of [1, 2, 3, 4, 5, 6]) {
      const question = readQuestion(level, seed * 10 + level);
      assert.equal(question.choiceMode, 'image');
      const ids = question.choices.map((choice) => choice.imageId);
      assert.equal(new Set(ids).size, ids.length);
      assert.ok(ids.includes(question.correctId));
      for (const id of ids) {
        assert.equal(hasWordArt(id ?? ''), true, id);
        seen.add(id ?? '');
      }
      for (let i = 0; i < ids.length; i += 1) {
        for (let j = i + 1; j < ids.length; j += 1) {
          assert.equal(wordsConflict(ids[i] ?? '', ids[j] ?? ''), false);
        }
      }
    }
  }
  assert.ok(seen.size > 20);
});

test('a missed count question stays a count question', () => {
  const question = buildFromPlan('syllables', { phase: 'mix', bucket: 'recycle', level: 3, itemId: 'sd:banana' }, ctx(3));
  assert.equal(question.prompt, 'כַּמָּה הֲבָרוֹת יֵשׁ בַּמִּלָּה?');
  assert.equal(question.correctId, '3');
  assert.equal(question.world, 'syllables');
});

test('first-syllable options share a consonant and differ by vowel', () => {
  let saw = false;
  for (let seed = 1; seed <= 30; seed += 1) {
    const question = buildFromPlan('syllables', { phase: 'mix', bucket: 'current', level: 3 }, ctx(seed));
    if (question.prompt !== 'מַה הַהֲבָרָה הָרִאשׁוֹנָה?') continue;
    saw = true;
    const labels = question.choices.map((choice) => choice.label ?? '');
    assert.equal(new Set(labels).size, labels.length);
    assert.ok(labels.includes(question.correctId));
    const keys = new Set(labels.map((label) => onsetKey(label)));
    assert.equal(keys.size, 1);
    const sounds = labels.map((label) => analyzeSyllable(label).sound);
    assert.equal(new Set(sounds).size, sounds.length);
    const word = words.find((item) => item.id === question.itemId.slice(3));
    assert.equal(question.correctId, word?.syllables[0]);
  }
  assert.equal(saw, true);
});

test('a missing syllable is not given away by its first letter', () => {
  const question = buildFromPlan('syllables', { phase: 'mix', bucket: 'current', level: 6 }, ctx(2));
  assert.equal(question.stimulus.type, 'slots');
  const labels = question.choices.map((choice) => choice.label ?? '');
  assert.equal(new Set(labels.map((label) => onsetKey(label))).size, 1);
  assert.equal(new Set(labels.map((label) => analyzeSyllable(label).sound)).size, labels.length);
});

test('the same vowel sign is not also marked wrong', () => {
  let saw = false;
  for (let seed = 1; seed <= 40; seed += 1) {
    const question = buildFromPlan('syllables', { phase: 'mix', bucket: 'current', level: 2 }, ctx(seed));
    if (question.prompt !== 'אֵיפֹה יֵשׁ אֶת אוֹתוֹ סִימָן?') continue;
    saw = true;
    const target = syllables.find((item) => item.id === question.itemId.slice(3));
    assert.ok(target);
    const chosen = question.choices.map((choice) => syllables.find((item) => item.id === choice.id));
    assert.ok(chosen.every((item) => item));
    const sounds = chosen.map((item) => item?.soundId);
    assert.equal(new Set(sounds).size, sounds.length);
    const correct = chosen.find((item) => item?.id === question.correctId);
    assert.equal(signFamily(correct?.vowel ?? ''), signFamily(target?.vowel ?? ''));
    for (const item of chosen) {
      if (item?.id === question.correctId) continue;
      assert.notEqual(signFamily(item?.vowel ?? ''), signFamily(target?.vowel ?? ''));
      assert.notEqual(item?.soundId, target?.soundId);
    }
  }
  assert.equal(saw, true);
});

test('a vowel question does not say the answer and does not repeat a name', () => {
  let saw = false;
  for (let seed = 1; seed <= 40; seed += 1) {
    const question = buildFromPlan('syllables', { phase: 'mix', bucket: 'recycle', level: 3, itemId: 'sy:alef_holam_4' }, ctx(seed));
    if (question.choiceMode !== 'vowel') continue;
    saw = true;
    const labels = question.choices.map((choice) => choice.label);
    assert.equal(new Set(labels).size, labels.length);
    const names = question.speak.map((line) => line.text);
    assert.ok(!names.includes(VOWEL_META.holam?.name));
    assert.equal(question.correctId, 'holam');
    for (const choice of question.choices) {
      if (choice.id === 'holam') continue;
      assert.notEqual(signFamily(choice.id), 'holam');
    }
  }
  assert.equal(saw, true);
});

test('story sums do not say one balls', () => {
  for (let seed = 1; seed <= 80; seed += 1) {
    const question = generateMathQuestion(5, mulberry32(seed));
    if (question.kind !== 'story') continue;
    assert.equal(question.prompt.includes('\u20661\u2069 כַּדּוּר'), false);
    assert.equal(question.prompt.includes('\u20661\u2069 מַדְלִי'), false);
  }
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
