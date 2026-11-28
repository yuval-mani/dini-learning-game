import assert from 'node:assert/strict';
import test from 'node:test';
import { newlyUnlocked, roundScore, starsUntilNextWing, wingStage, type StickerDef } from './rewards.ts';

const stickers: StickerDef[] = [
  { id: 'courage', emoji: '🌱', name: 'אומץ', hint: 'סיום', courage: true },
  { id: 'sun', emoji: '☀️', name: 'שמש', hint: '5', needStars: 5 },
  { id: 'book', emoji: '📖', name: 'קריאה', hint: 'מילים', world: 'words' },
  { id: 'book-star', emoji: '🌟', name: 'כוכב', hint: '8', world: 'words', minStars: 8 },
];

test('wings grow at 10 and 30 stars', () => {
  assert.equal(wingStage(0), 'small');
  assert.equal(wingStage(9), 'small');
  assert.equal(wingStage(10), 'medium');
  assert.equal(wingStage(29), 'medium');
  assert.equal(wingStage(30), 'large');
  assert.equal(starsUntilNextWing(4), 6);
  assert.equal(starsUntilNextWing(30), null);
});

test('stickers unlock from stars and from a finished session', () => {
  assert.deepEqual(
    newlyUnlocked(stickers, { totalStars: 5, owned: [], finishedAny: false }),
    ['sun'],
  );
  assert.deepEqual(
    newlyUnlocked(stickers, {
      totalStars: 8,
      owned: ['sun'],
      finishedAny: true,
      session: { world: 'words', stars: 8 },
    }).sort(),
    ['book', 'book-star', 'courage'],
  );
  assert.deepEqual(
    newlyUnlocked(stickers, {
      totalStars: 3,
      owned: [],
      finishedAny: true,
      session: { world: 'math', stars: 3 },
    }),
    ['courage'],
  );
});

test('new rules: days played, grade rounds and round score', () => {
  const defs: StickerDef[] = [
    { id: 'cat', emoji: '🐱', name: 'חתול', hint: '2', needDays: 2 },
    { id: 'fly', emoji: '🦋', name: 'פרפר', hint: 'ב', world: 'words', grade: 2, minStars: 6 },
  ];
  assert.deepEqual(newlyUnlocked(defs, { totalStars: 0, owned: [], finishedAny: true, daysPlayed: 1 }), []);
  assert.deepEqual(newlyUnlocked(defs, { totalStars: 0, owned: [], finishedAny: true, daysPlayed: 2 }), ['cat']);
  assert.deepEqual(newlyUnlocked(defs, { totalStars: 0, owned: ['cat'], finishedAny: true, session: { world: 'words', stars: 9, grade: 1 } }), []);
  assert.deepEqual(newlyUnlocked(defs, { totalStars: 0, owned: ['cat'], finishedAny: true, session: { world: 'words', stars: 9, grade: 2 } }), ['fly']);
  assert.equal(roundScore(10), 3);
  assert.equal(roundScore(9), 3);
  assert.equal(roundScore(6), 2);
  assert.equal(roundScore(0), 1);
});
