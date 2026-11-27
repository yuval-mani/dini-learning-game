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

test('the first visit is placement from the higher start level', () => {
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

test('a challenge is due every four to six questions and lifts one or two levels', () => {
  const world = { ...freshWorld(), placed: true, level: 4, placementCount: 5 };
  const ready = { ...freshSession(), asked: 6, sinceStretch: 4, sinceWrong: 2 };
  const plan = planQuestion(world, ready, () => 0);
  assert.equal(plan.phase, 'mix');
  if (plan.phase === 'mix') {
    assert.equal(plan.bucket, 'challenge');
    assert.equal(plan.level, 5);
  }
  const early = planQuestion(world, { ...ready, sinceStretch: 3 }, () => 0);
  if (early.phase === 'mix') assert.notEqual(early.bucket, 'challenge');
  const justWrong = planQuestion(world, { ...ready, sinceWrong: 0 }, () => 0.95);
  if (justWrong.phase === 'mix') assert.notEqual(justWrong.bucket, 'challenge');

  let since = 0;
  const rng = mulberry32(11);
  const gaps: number[] = [];
  for (let index = 0; index < 80; index += 1) {
    const next = planQuestion(world, { ...freshSession(), asked: 4, sinceStretch: since, sinceWrong: 2 }, rng);
    if (next.phase === 'mix' && next.bucket === 'challenge') {
      gaps.push(since);
      assert.ok(next.level === 5 || next.level === 6);
      since = 0;
    } else since += 1;
  }
  assert.ok(gaps.length >= 8);
  for (const gap of gaps) assert.ok(gap >= 4 && gap <= 6, String(gap));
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
