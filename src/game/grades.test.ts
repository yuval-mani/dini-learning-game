import assert from 'node:assert/strict';
import test from 'node:test';
import { opposites, plurals, syllables, words } from '../content/bank.ts';
import { hasWordArt } from '../content/pictures.ts';
import { mulberry32 } from '../engine/math.ts';
import { gradeFor, WORLD_GRADES } from '../engine/grades.ts';
import { freshWorld } from '../engine/adaptive.ts';
import { WORLD_IDS } from '../engine/types.ts';
import { defaultSave, switchGrade, worldIn } from '../storage/save.ts';
import { buildFromPlan, type BuildCtx, type Question } from './build.ts';

const MARKS = /[֑-ׇ]/g;
const strip = (text: string) => text.replace(MARKS, '');

/** כתיב מלא only adds vav and yod to the vowelled spelling, so the bare letters must appear in order. */
function onlyAddsMatres(vowelled: string, full: string): boolean {
  const bare = strip(vowelled).replace(/\s/g, '');
  const target = full.replace(/\s/g, '');
  let index = 0;
  for (const ch of target) {
    if (ch === bare[index]) index += 1;
    else if (ch !== 'ו' && ch !== 'י' && ch !== 'א') return false;
  }
  return index === bare.length;
}

function ctx(seed: number, grade: number): BuildCtx {
  return { words, syllables, rng: mulberry32(seed), avoidId: null, soundOn: true, bias: 'any', grade };
}

function check(question: Question, label: string) {
  const ids = question.choices.map((choice) => choice.id);
  assert.ok(ids.length >= 2, `${label} has ${ids.length} options`);
  assert.equal(new Set(ids).size, ids.length, `${label}: repeated option`);
  assert.ok(ids.includes(question.correctId), `${label}: answer missing`);
  const labels = question.choices.map((choice) => choice.label ?? choice.emoji ?? choice.imageId);
  // "Which letter is different?" shows the same letter three times on purpose.
  if (!question.itemId.startsWith('gl:o:')) assert.equal(new Set(labels).size, labels.length, `${label}: two options look the same ${labels.join(',')}`);
  for (const choice of question.choices) assert.ok(choice.label || choice.emoji || choice.imageId || choice.cluster, `${label}: empty option`);
}

test('every existing word and syllable is catalogued as grade א׳', () => {
  const first = words.filter((word) => word.grade === 1);
  assert.ok(first.length >= 243 + 30, `${first.length} grade א׳ words`);
  assert.ok(syllables.every((item) => item.grade === 1));
});

test('new words are well formed', () => {
  const ids = new Set<string>();
  for (const word of words) {
    assert.equal(ids.has(word.id), false, `duplicate ${word.id}`);
    ids.add(word.id);
    assert.ok(word.full && !MARKS.test(word.full), `${word.id} full spelling`);
    assert.ok(onlyAddsMatres(word.word, word.full!), `${word.id}: ${word.word} vs ${word.full}`);
    if ((word.grade ?? 1) === 1) continue;
    assert.equal(word.syllables.join(''), word.word.replaceAll(' ', ''), word.id);
    for (const part of word.syllables) assert.ok(/[ְ-ֻ]|וּ|וֹ/.test(part), `${word.id}: syllable ${part} has no vowel`);
    assert.ok(word.level >= 1 && word.level <= 6, word.id);
    assert.ok(word.emoji, `${word.id} needs an emoji until its picture arrives`);
  }
  const emoji = words.filter((word) => (word.grade ?? 1) > 1 && !hasWordArt(word.id)).map((word) => word.emoji);
  assert.equal(new Set(emoji).size, emoji.length, 'two new words share an emoji');
});

test('opposites and plurals spell the same with and without nikud', () => {
  for (const pair of opposites) {
    assert.ok(onlyAddsMatres(pair.a, pair.aFull), `${pair.a} ${pair.aFull}`);
    assert.ok(onlyAddsMatres(pair.b, pair.bFull), `${pair.b} ${pair.bFull}`);
  }
  for (const item of plurals) {
    assert.ok(onlyAddsMatres(item.one, item.oneFull), `${item.one} ${item.oneFull}`);
    assert.ok(onlyAddsMatres(item.many, item.manyFull), `${item.many} ${item.manyFull}`);
    assert.equal(item.wrong.length, 2, item.one);
    assert.ok(!item.wrong.includes(item.many), item.one);
    item.wrongFull.forEach((form, index) => {
      if (form) {
        assert.notEqual(form, item.manyFull, item.one);
        assert.ok(onlyAddsMatres(item.wrong[index]!, form), `${item.wrong[index]} ${form}`);
      }
    });
  }
  const families = new Set(opposites.map((pair) => pair.family));
  assert.ok(families.size >= 10);
});

test('every grade and step of every world builds sound questions', () => {
  let seed = 1;
  for (const world of WORLD_IDS) {
    for (const grade of WORLD_GRADES[world]) {
      for (let level = 1; level <= 6; level += 1) {
        for (let round = 0; round < 60; round += 1) {
          const question = buildFromPlan(world, { phase: 'mix', bucket: 'current', level }, ctx((seed += 1), grade));
          check(question, `${world} grade ${grade} step ${level} ${question.itemId}`);
        }
      }
    }
  }
});

test('grade א׳ never shows a word from a higher grade', () => {
  const higher = new Set(words.filter((word) => (word.grade ?? 1) > 1).map((word) => word.id));
  for (let seed = 1; seed < 400; seed += 1) {
    for (const world of ['words', 'syllables'] as const) {
      const question = buildFromPlan(world, { phase: 'mix', bucket: 'current', level: 1 + (seed % 6) }, ctx(seed, 1));
      for (const choice of question.choices) assert.equal(higher.has(choice.id), false, question.itemId);
      assert.equal(higher.has(question.itemId.split(':').pop()!), false, question.itemId);
    }
  }
});

test('grade ג׳ reads without nikud', () => {
  for (let seed = 1; seed < 300; seed += 1) {
    const question = buildFromPlan('words', { phase: 'mix', bucket: 'current', level: 1 + (seed % 6) }, ctx(seed, 3));
    if (question.stimulus.type === 'word') assert.equal(MARKS.test(question.stimulus.text), false, question.itemId);
    if (question.choiceMode === 'text' && !question.itemId.startsWith('pl:')) {
      for (const choice of question.choices) assert.equal(MARKS.test(choice.label ?? ''), false, `${question.itemId} ${choice.label}`);
    }
  }
});

test('a missed grade question comes back as the same question', () => {
  for (let seed = 1; seed < 200; seed += 1) {
    for (const world of WORLD_IDS) {
      const grade = WORLD_GRADES[world][seed % WORLD_GRADES[world].length]!;
      const first = buildFromPlan(world, { phase: 'mix', bucket: 'current', level: 1 + (seed % 6) }, ctx(seed, grade));
      // A missing-syllable question picks a new gap, and a single syllable a new task, each time: that is by design.
      if (first.itemId.startsWith('sc:') || first.itemId.startsWith('sy:')) continue;
      const again = buildFromPlan(world, { phase: 'mix', bucket: 'recycle', level: first.level, itemId: first.itemId }, ctx(seed + 1000, grade));
      assert.equal(again.itemId, first.itemId);
      assert.equal(again.prompt, first.prompt);
      const answer = (question: Question) => question.choices.find((choice) => choice.id === question.correctId)?.label ?? question.correctId;
      assert.equal(answer(again), answer(first), first.itemId);
    }
  }
});

test('grades keep separate progress and old saves land in grade א׳', () => {
  const save = defaultSave();
  assert.equal(save.grades.math, 1);
  const played = { ...save, worlds: { ...save.worlds, math: { ...freshWorld(), level: 5, placed: true } } };
  const second = switchGrade(played, 'math', 2);
  assert.equal(second.grades.math, 2);
  assert.equal(second.worlds.math.placed, false);
  assert.equal(worldIn(second, 'math', 1).level, 5);
  const back = switchGrade(second, 'math', 1);
  assert.equal(back.worlds.math.level, 5);
  assert.equal(gradeFor('syllables', 4), 2);
  assert.equal(gradeFor('words', 9), 1);
});

test('stickers: unique ids, a known set, a picture for each, and a single rule', async () => {
  const { stickers, stickerSets } = await import('../content/bank.ts');
  const { existsSync } = await import('node:fs');
  const sets = new Set(stickerSets.map((set) => set.id));
  const ids = new Set<string>();
  for (const sticker of stickers) {
    assert.equal(ids.has(sticker.id), false, sticker.id);
    ids.add(sticker.id);
    assert.ok(sets.has(sticker.set ?? ''), `${sticker.id} set`);
    const file = sticker.art ? `public/assets/words/${sticker.art}.png` : `public/assets/stickers/${sticker.id}.png`;
    if (sticker.art) assert.ok(existsSync(file) && hasWordArt(sticker.art), `${sticker.id} picture`);
    const rules = [sticker.courage, sticker.needStars != null, sticker.needDays != null, sticker.world != null].filter(Boolean).length;
    assert.equal(rules, 1, `${sticker.id} needs exactly one rule`);
  }
});

test('a finished round counts a new day only once', async () => {
  const { recordSession } = await import('../storage/save.ts');
  const save = defaultSave();
  const summary = { world: 'math' as const, worldState: freshWorld(), stars: 7, asked: 10, level: 2 };
  const one = recordSession(save, summary, '2026-11-28').save;
  const two = recordSession(one, summary, '2026-11-28').save;
  const three = recordSession(two, summary, '2026-11-29').save;
  assert.equal(one.daysPlayed, 1);
  assert.equal(two.daysPlayed, 1);
  assert.equal(three.daysPlayed, 2);
});

test('nothing a child sees carries a marker or a placeholder', () => {
  let seed = 1;
  for (const world of WORLD_IDS) {
    for (const grade of WORLD_GRADES[world]) {
      for (let level = 1; level <= 6; level += 1) {
        for (let round = 0; round < 40; round += 1) {
          const question = buildFromPlan(world, { phase: 'mix', bucket: 'current', level }, ctx((seed += 1), grade));
          const texts = [question.prompt, ...question.choices.map((choice) => choice.label ?? ''), 'text' in question.stimulus ? String(question.stimulus.text) : ''];
          for (const text of texts) assert.equal(/[*]|undefined|NaN/.test(text), false, `${question.itemId}: ${text}`);
        }
      }
    }
  }
});

test('the activity summary counts stars per world, rounds, days and accuracy across grades', async () => {
  const { activitySummary, recordAnswer, recordSession } = await import('../storage/save.ts');
  let save = defaultSave();
  const state = { ...freshWorld(), totalAnswered: 10, totalCorrect: 8 };
  for (let index = 0; index < 7; index += 1) save = recordAnswer(save, 'math', state, true);
  save = recordAnswer(save, 'math', state, false);
  save = recordSession(save, { world: 'math', worldState: state, stars: 7, asked: 10, level: 2 }, '2026-11-28').save;
  save = { ...save, shelf: { 'math:2': { ...freshWorld(), totalAnswered: 10, totalCorrect: 4 } } };
  const summary = activitySummary(save);
  const math = summary.worlds.find((item) => item.world === 'math')!;
  assert.equal(summary.totalStars, 7);
  assert.equal(math.stars, 7);
  assert.equal(math.answered, 20);
  assert.equal(math.accuracy, 60);
  assert.equal(math.rounds, 1);
  assert.equal(summary.daysPlayed, 1);
  assert.equal(summary.recent[0]?.world, 'math');
});

test('a wrong plural never sounds the same as the right one (צִפּוֹרִים is just צִפֳּרִים spelled out)', () => {
  // A rough reading aloud: letters as sounds, vowels by how they sound, quiet letters dropped.
  const say = (text: string) =>
    text
      // Put a dagesh right after its letter, whatever order the marks were typed in.
      .replace(/([\u05D0-\u05EA])([\u05B0-\u05BB\u05C1\u05C2]+)\u05BC/g, '$1\u05BC$2')
      .replace(/וּ/g, 'u')
      .replace(/וֹ/g, 'o')
      .replace(/[\u05B8\u05B7\u05B2]/g, 'a')
      .replace(/[\u05B6\u05B5\u05B1]/g, 'e')
      .replace(/\u05B4י?/g, 'i')
      .replace(/[\u05B9\u05B3]/g, 'o')
      .replace(/\u05BB/g, 'u')
      .replace(/בּ/g, 'b').replace(/ב/g, 'v')
      .replace(/כּ/g, 'k').replace(/[כך]/g, 'x').replace(/ח/g, 'x')
      .replace(/פּ/g, 'p').replace(/[פף]/g, 'f')
      .replace(/[\u0591-\u05C7]/g, '')
      .replace(/[םן]/g, (ch) => (ch === 'ם' ? 'מ' : 'נ'))
      .replace(/[אעה]$/g, '');
  for (const item of plurals) {
    for (const wrong of item.wrong) assert.notEqual(say(wrong), say(item.many), `${item.one}: ${wrong} sounds like ${item.many}`);
  }
  assert.equal(say('צִפּוֹרִים'), say('צִפֳּרִים'), 'the check itself hears these two as one word');
});

test('new stickers stay new until the album is opened; old saves see their stickers as seen', async () => {
  const { markStickersSeen, unseenStickers, loadSave } = await import('../storage/save.ts');
  const save = { ...defaultSave(), stickers: ['chatul', 'kelev'], seenStickers: ['chatul'] };
  assert.deepEqual(unseenStickers(save), ['kelev']);
  assert.deepEqual(unseenStickers(markStickersSeen(save)), []);
  // A save written before seenStickers existed: nothing collected earlier is shown as new.
  const store = new Map<string, string>([['old', JSON.stringify({ version: 1, stickers: ['chatul', 'medal'] })]]);
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (key: string) => store.get(key) ?? null };
  assert.deepEqual(unseenStickers(loadSave('old')), []);
  delete (globalThis as { localStorage?: unknown }).localStorage;
});
