import assert from 'node:assert/strict';
import test from 'node:test';
import { freshWorld, RULES } from './adaptive.ts';
import { LEVELS, levelProgress, levelTitle } from './levels.ts';
import { isVowelizedPhrase } from '../content/hebrew.ts';

test('every level has a soccer name', () => {
  assert.equal(LEVELS.length, 6);
  assert.equal(levelTitle(4), 'רָמָה 4 – שַׂחְקָן נִבְחֶרֶת');
  for (const level of LEVELS) assert.equal(isVowelizedPhrase(level.name), true, level.name);
});

test('progress grows with counted answers and resets its scale at the top', () => {
  const fresh = { ...freshWorld(), placed: true, level: 3, placementCount: RULES.placementCount, sinceChange: 0 };
  const later = { ...fresh, sinceChange: RULES.cooldownUp, window: [{ score: 1, weight: 1, rtMs: 1000, rtValid: true, fast: true, assisted: false }] };
  assert.ok(levelProgress(later) > levelProgress(fresh));
  assert.ok(levelProgress({ ...fresh, level: 6 }) >= 0.2);
});
