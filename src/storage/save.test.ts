import assert from 'node:assert/strict';
import test from 'node:test';
import { freshWorld, RULES } from '../engine/adaptive.ts';
import {
  DEFAULT_PROFILE_ID,
  exportBackup,
  importBackup,
  loadFromStore,
  memoryStore,
  mergeImport,
  parseSave,
  writeToStore,
} from './save.ts';

function v1Save() {
  const world = { ...freshWorld(), placed: true, level: 3, placementCount: RULES.placementCount, totalAnswered: 10, totalCorrect: 8 };
  return {
    version: 1,
    settings: { childName: 'מִיכָאֵל', sound: true, rate: 'gentle', showLevels: false },
    totalStars: 12,
    stickers: ['whistle'],
    finishedAny: true,
    worlds: { words: world, syllables: freshWorld(), math: freshWorld() },
    sessions: [{ world: 'words', stars: 8, asked: 10, level: 3, at: 1_700_000_000_000 }],
  };
}

test('an existing save migrates into a default profile', () => {
  const save = parseSave(v1Save(), 1_700_000_100_000);
  assert.equal(save.profiles.length, 1);
  assert.equal(save.activeProfileId, DEFAULT_PROFILE_ID);
  const profile = save.profiles[0]!;
  assert.equal(profile.name, 'מִיכָאֵל');
  assert.equal(profile.totalStars, 12);
  assert.equal(profile.worlds.words.level, 3);
  assert.equal(profile.stickers[0]?.id, 'whistle');
  assert.match(profile.stickers[0]?.reason ?? '', /כּוֹכָבִים|סִבּוּב/);
  assert.equal(profile.sessions[0]?.levelStart, 3);
  assert.equal(profile.sessions[0]?.levelEnd, 3);
  assert.equal(profile.sessions[0]?.asked, 10);
});

test('a memory store reads the migrated profile back', () => {
  const store = memoryStore(JSON.stringify(v1Save()));
  const loaded = loadFromStore(store, 1_700_000_100_000);
  assert.equal(loaded.profiles[0]?.name, 'מִיכָאֵל');
  writeToStore(store, loaded);
  const again = loadFromStore(store, 1_700_000_100_000);
  assert.equal(again.profiles[0]?.totalStars, 12);
  assert.equal(again.version, 2);
});

test('a backup code round-trips and can merge', () => {
  const save = parseSave(v1Save());
  const code = exportBackup(save);
  const incoming = importBackup(code);
  assert.equal(incoming.profiles[0]?.totalStars, 12);
  const merged = mergeImport({ ...save, activeProfileId: DEFAULT_PROFILE_ID, profiles: save.profiles }, incoming);
  assert.equal(merged.profiles.length, 1);
  assert.equal(merged.profiles[0]?.stickers[0]?.id, 'whistle');
  assert.throws(() => importBackup('DINI1.not-a-code.00000000'));
});
