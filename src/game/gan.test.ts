import assert from 'node:assert/strict';
import test from 'node:test';
import { syllables, words } from '../content/bank.ts';
import { generateGan, rebuildGan } from '../engine/gan.ts';
import { WORLD_GRADES } from '../engine/grades.ts';
import { mulberry32 } from '../engine/math.ts';
import { buildFromPlan, type BuildCtx, type Question } from './build.ts';

function ctx(seed: number, soundOn = true): BuildCtx {
  return { words, syllables, rng: mulberry32(seed), avoidId: null, soundOn, bias: 'any', grade: 0 };
}

function sample(world: 'words' | 'math', level: number, rounds = 300): Question[] {
  return Array.from({ length: rounds }, (_, seed) => buildFromPlan(world, { phase: 'mix', bucket: 'current', level }, ctx(seed * 13 + level)));
}

test('kindergarten is offered for letters and numbers only', () => {
  assert.ok(WORLD_GRADES.words.includes(0));
  assert.ok(WORLD_GRADES.math.includes(0));
  for (const world of ['syllables', 'clock', 'english'] as const) assert.equal(WORLD_GRADES[world].includes(0), false);
});

test('kindergarten numbers stay small: up to 5 for most steps', () => {
  for (let level = 1; level <= 6; level += 1) {
    for (let index = 0; index < 300; index += 1) {
      const question = generateGan(level, mulberry32(level * 1000 + index));
      const answer = question.choices.find((choice) => choice.id === question.correctId);
      assert.ok(answer, question.itemId);
      const value = Number(answer.label);
      assert.ok(value >= 1, question.itemId);
      if (level <= 4) assert.ok(value <= 5, `${question.itemId} → ${value}`);
      assert.ok(value <= 10, question.itemId);
      if (question.kind === 'count') assert.equal(value, question.count);
      if (question.itemId.includes(':add:')) {
        const [, , , a, b] = question.itemId.split(':').map(Number);
        assert.equal(value, a! + b!);
        assert.ok(value <= 5);
      }
      const again = rebuildGan(question.itemId, mulberry32(7));
      assert.equal(again?.correctId, question.correctId);
    }
  }
});

test('more and fewer point at the right group', () => {
  for (const question of [2, 4].flatMap((level) => sample('math', level))) {
    if (question.choiceMode !== 'cluster') continue;
    const counts = question.choices.map((choice) => Number(choice.label));
    const right = Number(question.choices.find((choice) => choice.id === question.correctId)!.label);
    if (question.prompt.includes('יוֹתֵר')) assert.equal(right, Math.max(...counts));
    if (question.prompt.includes('פָּחוֹת')) assert.equal(right, Math.min(...counts));
  }
});

test('kindergarten letters: every kind appears, and each has one right answer', () => {
  const kinds = new Set<string>();
  for (let level = 1; level <= 6; level += 1) {
    for (const question of sample('words', level)) {
      const kind = question.itemId.startsWith('gl:') ? question.itemId.slice(0, 4) : question.itemId.split(':')[0]!;
      kinds.add(kind);
      const right = question.choices.filter((choice) => choice.id === question.correctId);
      assert.equal(right.length, 1, question.itemId);
      if (question.itemId.startsWith('gl:o:')) {
        const labels = question.choices.map((choice) => choice.label);
        const odd = right[0]!.label;
        assert.equal(labels.filter((label) => label === odd).length, 1, question.itemId);
        assert.equal(new Set(labels).size, 2, question.itemId);
      }
      if (level <= 2) assert.ok(['gl:s', 'gl:o'].includes(kind), `${question.itemId} too hard for step ${level}`);
    }
  }
  for (const kind of ['gl:s', 'gl:o', 'gl:h', 'gl:q', 'lp', 'fl']) assert.ok(kinds.has(kind), kind);
});

test('what letter comes next follows the alphabet', () => {
  const order = 'אבגדהוזחטיכלמנסעפצקרשת';
  for (const question of sample('words', 6)) {
    if (!question.itemId.startsWith('gl:q:')) continue;
    const first = question.itemId.split(':')[2]!;
    const answer = question.choices.find((choice) => choice.id === question.correctId)!.label!;
    assert.equal(order.indexOf(answer), order.indexOf(first) + 3, question.itemId);
  }
});

test('kindergarten also asks what comes before and how many are left', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed < 400; seed += 1) {
    for (const level of [4, 5, 6]) {
      const question = generateGan(level, mulberry32(seed * 17 + level));
      const kind = question.itemId.split(':')[2]!;
      seen.add(kind);
      if (kind === 'before' || kind === 'take') {
        const answer = Number(question.correctId.slice(2));
        assert.ok(answer >= 1 && answer <= 9, question.itemId);
        assert.ok(question.choices.some((choice) => choice.id === question.correctId), question.itemId);
        assert.equal(new Set(question.choices.map((choice) => choice.label)).size, question.choices.length);
      }
    }
  }
  assert.ok(seen.has('before') && seen.has('take'));
});
