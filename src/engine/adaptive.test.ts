import assert from 'node:assert/strict';
import test from 'node:test';
import { applyAnswer, beginSession, fastLimitMs, freshSession, freshWorld, median, RULES, setStartingLevel } from './adaptive.ts';
import type { AnswerInput, SessionState, WorldState } from './types.ts';

function placed(level = 3): WorldState {
  return { ...freshWorld(), placed: true, level, placementCount: RULES.placementCount, maxLevelReached: level };
}

function answer(over: Partial<AnswerInput> & { correct?: boolean } = {}): AnswerInput {
  const correct = over.correct !== false && !over.secondTry;
  return {
    firstTry: over.firstTry ?? correct,
    secondTry: over.secondTry ?? false,
    assisted: over.assisted ?? false,
    rtMs: over.rtMs ?? 2000,
    itemId: over.itemId ?? `item-${Math.random()}`,
    level: over.level ?? 3,
    kind: over.kind ?? 'current',
    worldId: over.worldId ?? 'words',
    backgrounded: over.backgrounded ?? false,
  };
}

function step(world: WorldState, session: SessionState, over: Partial<AnswerInput> & { correct?: boolean } = {}) {
  return applyAnswer(world, session, answer({ ...over, level: over.level ?? world.level }));
}

function repeat(world: WorldState, session: SessionState, count: number, over: Partial<AnswerInput> & { correct?: boolean } = {}) {
  let nextWorld = world;
  let nextSession = session;
  for (let index = 0; index < count; index += 1) {
    const result = step(nextWorld, nextSession, { ...over, itemId: `q-${nextWorld.totalAnswered}-${index}` });
    nextWorld = result.world;
    nextSession = result.session;
  }
  return { world: nextWorld, session: nextSession };
}

test('median and the fast table follow the design', () => {
  assert.equal(median([1, 3, 2]), 2);
  assert.equal(median([]), Number.POSITIVE_INFINITY);
  assert.equal(fastLimitMs('words', 1), 4000);
  assert.equal(fastLimitMs('syllables', 6), 10_000);
  assert.equal(fastLimitMs('math', 5), 9000);
});

test('placement starts at level 4 and moves only on a fast correct or a miss', () => {
  let world = freshWorld();
  let session = freshSession();
  assert.equal(world.level, 4);
  let result = step(world, session, { correct: true, rtMs: 1500 });
  assert.equal(result.outcome.type, 'placement');
  assert.equal(result.world.level, 5);
  world = result.world;
  session = result.session;
  result = step(world, session, { correct: true, rtMs: 9000 });
  assert.equal(result.world.level, 5);
  world = result.world;
  session = result.session;
  result = step(world, session, { correct: false, rtMs: 2000 });
  assert.equal(result.world.level, 4);
  const done = repeat(result.world, result.session, 2, { correct: true, rtMs: 9000 });
  assert.equal(done.world.placed, true);
  assert.equal(done.world.window.length, 0);
});

test('a correct tap under 0.7s counts, but not as fast', () => {
  const start = beginSession(freshWorld());
  const result = step(start.world, start.session, { correct: true, rtMs: 400 });
  assert.equal(result.outcome.type, 'placement');
  assert.equal(result.world.level, RULES.placementStart);
  assert.equal(result.world.placementCount, 1);
});

test('a wrong tap under 0.7s is ignored', () => {
  const start = beginSession(placed(4));
  const result = step(start.world, start.session, { correct: false, rtMs: 200 });
  assert.equal(result.outcome.type, 'misfire');
  assert.equal(result.world.level, 4);
  assert.equal(result.session.asked, 0);
});

test('six fast correct answers raise the level once', () => {
  const start = beginSession(placed(2));
  const after = repeat(start.world, start.session, 6, { correct: true, rtMs: 2000 });
  assert.equal(after.world.level, 3);
  assert.equal(after.session.levelUps, 1);
  assert.equal(after.world.window.length, 2);
});

test('slow correct answers do not raise the level', () => {
  const start = beginSession(placed(2));
  const after = repeat(start.world, start.session, 8, { correct: true, rtMs: 12_000 });
  assert.equal(after.world.level, 2);
  assert.equal(after.session.levelUps, 0);
});

test('three total misses in a row lower the level immediately', () => {
  const start = beginSession(placed(4));
  const after = repeat(start.world, start.session, 3, { correct: false, rtMs: 2500 });
  assert.equal(after.world.level, 3);
});

test('after a drop, the next rise waits for eight counted answers', () => {
  const start = beginSession(placed(4));
  const dropped = repeat(start.world, start.session, 3, { correct: false, rtMs: 2500 });
  const early = repeat(dropped.world, dropped.session, 6, { correct: true, rtMs: 1500 });
  assert.equal(early.world.level, 3);
  const later = repeat(early.world, early.session, 2, { correct: true, rtMs: 1500 });
  assert.equal(later.world.level, 4);
});

test('half the window lowers the level when mistakes are not in a row', () => {
  const start = beginSession(placed(4));
  const pattern = [true, false, true, false, true, false, true, false];
  let world = start.world;
  let session = start.session;
  for (const correct of pattern) {
    const result = step(world, session, { correct, rtMs: 2000 });
    world = result.world;
    session = result.session;
  }
  assert.equal(world.level, 3);
});

test('a session rises at most twice', () => {
  const start = beginSession(placed(1));
  const first = repeat(start.world, start.session, 6, { correct: true, rtMs: 1500 });
  const second = repeat(first.world, first.session, 6, { correct: true, rtMs: 1500 });
  const third = repeat(second.world, second.session, 6, { correct: true, rtMs: 1500 });
  assert.equal(first.world.level, 2);
  assert.equal(second.world.level, 3);
  assert.equal(third.world.level, 3);
  assert.equal(third.session.levelUps, 2);
});

test('a drop and a rise in one session lock the level', () => {
  let { world, session } = beginSession(placed(4));
  ({ world, session } = repeat(world, session, 3, { correct: false, rtMs: 2200 }));
  assert.equal(world.level, 3);
  ({ world, session } = repeat(world, session, 8, { correct: true, rtMs: 1500 }));
  assert.equal(world.level, 4);
  assert.equal(session.lockedThisSession, true);
  ({ world, session } = repeat(world, session, 3, { correct: false, rtMs: 2200 }));
  assert.equal(world.level, 4);
});

test('a new session clears the lock', () => {
  const started = beginSession({ ...placed(3), lastDirection: 'down' });
  assert.equal(started.session.lockedThisSession, false);
});

test('review and a wrong stretch do not move the level', () => {
  const start = beginSession(placed(4));
  const review = repeat(start.world, start.session, 3, { correct: false, rtMs: 2000, kind: 'review' });
  assert.equal(review.world.level, 4);
  const stretch = step(start.world, start.session, { correct: false, rtMs: 2000, kind: 'stretch' });
  assert.equal(stretch.world.level, 4);
  assert.equal(stretch.world.wrongStreak, 0);
});

test('a slow answer still counts, with less weight', () => {
  const start = beginSession(placed(3));
  const slow = step(start.world, start.session, { correct: true, rtMs: 35_000 });
  assert.equal(slow.outcome.type, 'scored');
  assert.equal(slow.world.window[0]?.weight, 0.5);
  assert.equal(slow.world.window[0]?.rtValid, false);
  assert.equal(slow.session.stars, 1);
});

test('a missed item is queued and two first-try successes clear it', () => {
  const start = beginSession(placed(3));
  const wrong = step(start.world, start.session, { correct: false, rtMs: 2000, itemId: 'w:dag' });
  assert.equal(wrong.world.mistakeQueue.length, 1);
  const once = step(wrong.world, wrong.session, { correct: true, rtMs: 2000, itemId: 'w:dag' });
  assert.equal(once.world.mistakeQueue[0]?.successes, 1);
  const twice = step(once.world, once.session, { correct: true, rtMs: 2000, itemId: 'w:dag' });
  assert.equal(twice.world.mistakeQueue.length, 0);
});

test('a long break steps back one level at the next session', () => {
  const world = { ...placed(4), lastPlayed: Date.now() - 12 * 86_400_000 };
  const started = beginSession(world);
  assert.equal(started.world.level, 3);
  assert.equal(started.world.returningAfterBreak, true);
});

test('a challenge miss counts less and does not drop the level by itself', () => {
  const start = beginSession(placed(4));
  const after = repeat(start.world, start.session, 3, { correct: false, rtMs: 2500, kind: 'challenge' });
  assert.equal(after.world.level, 4);
  assert.equal(after.world.wrongStreak, 0);
  assert.equal(after.world.window.at(-1)?.weight, 0.35);
});

test('a parent can set the starting level without freezing adaptation', () => {
  const world = setStartingLevel(freshWorld(), 5);
  assert.equal(world.level, 5);
  assert.equal(world.placed, true);
  const after = repeat(world, freshSession(), 3, { correct: false, rtMs: 2000 });
  assert.equal(after.world.level, 4);
});
