import assert from 'node:assert/strict';
import test from 'node:test';
import { freshSession, freshWorld, RULES } from './adaptive.ts';
import { mulberry32 } from './math.ts';
import { levelForBucket, pickWeighted, planQuestion, rollBucket } from './select.ts';

test('question mix is about 70 percent current, 20 review, 10 stretch', () => {
  const rng = mulberry32(7);
  const counts = { current: 0, review: 0, stretch: 0, recycle: 0 };
  for (let index = 0; index < 10_000; index += 1) counts[rollBucket(rng(), false)] += 1;
  assert.ok(Math.abs(counts.current / 10_000 - 0.7) < 0.03);
  assert.ok(Math.abs(counts.review / 10_000 - 0.2) < 0.03);
  assert.ok(Math.abs(counts.stretch / 10_000 - 0.1) < 0.03);
  assert.equal(counts.recycle, 0);
});

test('review is the low band and stretch is only above 0.9', () => {
  assert.equal(rollBucket(0, false), 'review');
  assert.equal(rollBucket(0.19, true), 'recycle');
  assert.equal(rollBucket(0.2, false), 'current');
  assert.equal(rollBucket(0.9, true), 'current');
  assert.equal(rollBucket(0.91, false), 'stretch');
});

test('review and stretch stay inside levels 1 to 6', () => {
  assert.equal(levelForBucket('review', 1), 1);
  assert.equal(levelForBucket('review', 4), 3);
  assert.equal(levelForBucket('stretch', 6), 6);
  assert.equal(levelForBucket('current', 2), 2);
});

test('the first visit is placement from level 2', () => {
  const plan = planQuestion(freshWorld(), freshSession(), () => 0.95);
  assert.equal(plan.phase, 'placement');
  assert.equal(plan.level, RULES.placementStart);
});

test('a new session warms up below the saved level', () => {
  const world = { ...freshWorld(), placed: true, level: 4, placementCount: 5 };
  const plan = planQuestion(world, freshSession(), () => 0.5);
  assert.equal(plan.phase, 'warmup');
  assert.equal(plan.level, 3);
});

test('the review roll recycles a due mistake', () => {
  const world = {
    ...freshWorld(),
    placed: true,
    level: 4,
    placementCount: 5,
    totalAnswered: 10,
    mistakeQueue: [{ itemId: 'w:kelev', level: 4, readyAfter: 10, successes: 0 }],
  };
  const session = { ...freshSession(), asked: 4 };
  const plan = planQuestion(world, session, () => 0.1);
  assert.equal(plan.phase, 'mix');
  if (plan.phase === 'mix') {
    assert.equal(plan.bucket, 'recycle');
    assert.equal(plan.itemId, 'w:kelev');
  }
});

test('a high roll stretches only after a gap', () => {
  const world = { ...freshWorld(), placed: true, level: 4, placementCount: 5 };
  const ready = { ...freshSession(), asked: 5, sinceStretch: 5, sinceWrong: 2 };
  const plan = planQuestion(world, ready, () => 0.95);
  assert.equal(plan.phase, 'mix');
  if (plan.phase === 'mix') assert.equal(plan.bucket, 'stretch');
  const justWrong = { ...ready, sinceWrong: 0 };
  const held = planQuestion(world, justWrong, () => 0.95);
  if (held.phase === 'mix') assert.equal(held.bucket, 'current');
});

test('easy items are chosen more often when the bias says so', () => {
  const items = [
    { id: 'easy', difficulty: 0.1 },
    { id: 'hard', difficulty: 0.9 },
  ];
  const rng = mulberry32(3);
  let easy = 0;
  for (let index = 0; index < 400; index += 1) {
    if (pickWeighted(items, rng, 'easy').id === 'easy') easy += 1;
  }
  assert.ok(easy > 280);
});
