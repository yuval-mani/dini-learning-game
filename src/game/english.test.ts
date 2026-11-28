import assert from 'node:assert/strict';
import test from 'node:test';
import { syllables, words } from '../content/bank.ts';
import { hasWordArt, wordsConflict } from '../content/pictures.ts';
import { mulberry32 } from '../engine/math.ts';
import { buildFromPlan, type BuildCtx } from './build.ts';
import { englishWords } from './english.ts';

function ctx(seed: number, grade: number): BuildCtx {
  return { words, syllables, rng: mulberry32(seed), avoidId: null, soundOn: true, bias: 'any', grade };
}

test('every English word is plain lower-case and has a picture', () => {
  const ids = new Set<string>();
  for (const word of englishWords) {
    assert.match(word.id, /^[a-z]+$/, word.id);
    assert.equal(ids.has(word.id), false, word.id);
    ids.add(word.id);
    assert.ok(hasWordArt(word.art), word.id);
  }
  assert.ok(englishWords.length >= 90);
  assert.ok(englishWords.filter((word) => word.level <= 3).length >= 45);
});

test('English questions: distinct options, the answer among them, pictures that cannot be confused', () => {
  const kinds = new Set<string>();
  for (const grade of [1, 2]) {
    for (let seed = 1; seed <= 600; seed += 1) {
      const question = buildFromPlan('english', { phase: 'mix', bucket: 'current', level: 1 + (seed % 6) }, ctx(seed, grade));
      kinds.add(question.itemId.slice(0, 3));
      const ids = question.choices.map((choice) => choice.id);
      assert.equal(new Set(ids).size, ids.length, question.itemId);
      assert.ok(ids.includes(question.correctId), question.itemId);
      for (const choice of question.choices) assert.equal(choice.speakLang, 'en', question.itemId);
      if (question.choiceMode === 'image') {
        const arts = question.choices.map((choice) => choice.imageId!);
        for (let i = 0; i < arts.length; i += 1) for (let j = i + 1; j < arts.length; j += 1) assert.equal(wordsConflict(arts[i]!, arts[j]!), false);
      }
      if (grade === 1) {
        const target = englishWords.find((word) => word.id === question.correctId);
        assert.ok((target?.level ?? 9) <= 3, `${question.itemId} is too hard for grade א׳`);
      }
    }
  }
  for (const kind of ['enr', 'enl', 'enp', 'enh']) assert.ok(kinds.has(kind), kind);
});

test('a missed English question comes back the same', () => {
  for (let seed = 1; seed <= 100; seed += 1) {
    const first = buildFromPlan('english', { phase: 'mix', bucket: 'current', level: 1 + (seed % 6) }, ctx(seed, 2));
    const again = buildFromPlan('english', { phase: 'mix', bucket: 'recycle', level: first.level, itemId: first.itemId }, ctx(seed + 500, 2));
    assert.equal(again.itemId, first.itemId);
    assert.equal(again.correctId, first.correctId);
  }
});

test('a round does not repeat a word while fresh ones are left, in any kind of question', () => {
  for (const grade of [1, 2]) {
    for (let level = 1; level <= 6; level += 1) {
      const recent: string[] = [];
      for (let round = 0; round < 10; round += 1) {
        const question = buildFromPlan('english', { phase: 'mix', bucket: 'current', level }, { ...ctx(level * 100 + round + grade, grade), recent, avoidId: recent[recent.length - 1] ?? null });
        const word = question.itemId.split(':').pop()!;
        assert.equal(recent.some((itemId) => itemId.split(':').pop() === word), false, `grade ${grade} step ${level}: ${word} came back`);
        recent.push(question.itemId);
      }
    }
  }
});

test('enough English words for a fresh round at every step', () => {
  assert.ok(englishWords.length >= 170);
  for (let level = 1; level <= 3; level += 1) assert.ok(englishWords.filter((word) => word.level === level).length >= 12, `level ${level}`);
});
