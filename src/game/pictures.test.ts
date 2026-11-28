import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { syllables, words } from '../content/bank.ts';
import { hasWordArt, wordsConflict } from '../content/pictures.ts';
import { mulberry32 } from '../engine/math.ts';
import { wordQuestion, type BuildCtx, type Question, type Word } from './build.ts';
import { englishQuestion, englishWords } from './english.ts';
import { letterPictureQuestion, readPictureQuestion } from './gradeQuestions.ts';

/**
 * Every picture question, for every word that can be asked, must show exactly four
 * different pictures, one of them the right one, none that could be mistaken for another.
 */

const hashes = new Map<string, string>();
function fileHash(id: string): string {
  const cached = hashes.get(id);
  if (cached) return cached;
  const path = `public/assets/words/${id}.png`;
  assert.ok(existsSync(path), `missing picture file ${path}`);
  const hash = createHash('sha256').update(readFileSync(path)).digest('hex');
  hashes.set(id, hash);
  return hash;
}

function ctx(seed: number, grade: number, pool: readonly Word[] = words): BuildCtx {
  return { words: pool, syllables, rng: mulberry32(seed), avoidId: null, soundOn: true, bias: 'any', grade };
}

function checkPictures(question: Question, picture: { imageId?: string; emoji?: string }, label: string) {
  assert.equal(question.choiceMode, 'image', label);
  assert.equal(question.choices.length, 4, `${label}: ${question.choices.length} pictures`);
  const right = question.choices.find((choice) => choice.id === question.correctId);
  assert.ok(right, `${label}: the right picture is missing`);
  if (picture.imageId) assert.equal(right.imageId, picture.imageId, `${label}: the right card shows another picture`);
  else assert.equal(right.emoji, picture.emoji, `${label}: the right card shows another emoji`);
  const images = question.choices.map((choice) => choice.imageId).filter(Boolean) as string[];
  const emoji = question.choices.map((choice) => choice.emoji).filter(Boolean) as string[];
  assert.ok(images.length === 4 || emoji.length === 4, `${label}: pictures and emoji mixed, or a blank card`);
  if (images.length === 4) {
    assert.equal(new Set(images).size, 4, `${label}: the same picture twice`);
    assert.equal(new Set(images.map(fileHash)).size, 4, `${label}: two cards share one image file`);
    for (const id of images) assert.ok(hasWordArt(id), `${label}: ${id} has no approved picture`);
    for (let i = 0; i < 4; i += 1) {
      for (let j = i + 1; j < 4; j += 1) assert.equal(wordsConflict(images[i]!, images[j]!), false, `${label}: ${images[i]} and ${images[j]} look alike`);
    }
  } else {
    assert.equal(new Set(emoji).size, 4, `${label}: the same emoji twice`);
  }
}

const gradeOne = words.filter((word) => (word.grade ?? 1) === 1);

test('grade א׳: every pictured word gets four different pictures', () => {
  let checked = 0;
  for (const target of gradeOne.filter((word) => hasWordArt(word.id))) {
    for (let seed = 1; seed <= 6; seed += 1) {
      checkPictures(wordQuestion(target, ctx(seed * 101, 1, gradeOne)), { imageId: target.id }, `w:${target.id}#${seed}`);
      checked += 1;
    }
  }
  assert.ok(checked > 1000);
});

test('grades ב׳ and ג׳: every pictured word, drawn or emoji, gets four different pictures', () => {
  const pictured = words.filter((word) => (word.grade ?? 1) > 1 && !word.word.includes(' ') && (hasWordArt(word.id) || word.emoji));
  assert.ok(pictured.length > 100);
  for (const target of [...pictured, ...gradeOne.filter((word) => hasWordArt(word.id) && word.level >= 4)]) {
    for (const grade of [2, 3]) {
      for (let seed = 1; seed <= 4; seed += 1) {
        const picture = hasWordArt(target.id) ? { imageId: target.id } : { emoji: target.emoji };
        checkPictures(readPictureQuestion(target, grade, ctx(seed * 37, grade)), picture, `wr:${grade}:${target.id}#${seed}`);
      }
    }
  }
});

test('grade א׳ letters: four pictures, only the right one starts with the letter', () => {
  const alike = ['אעה', 'כק', 'תט', 'סש', 'חכ', 'בו'];
  const first = (word: Word) => [...word.word].find((ch) => ch >= 'א' && ch <= 'ת')!;
  for (const target of gradeOne.filter((word) => hasWordArt(word.id))) {
    for (let seed = 1; seed <= 3; seed += 1) {
      const question = letterPictureQuestion(target, ctx(seed * 53, 1, gradeOne), 2);
      checkPictures(question, { imageId: target.id }, `lp:${target.id}#${seed}`);
      const letter = first(target);
      for (const choice of question.choices) {
        if (choice.id === question.correctId) continue;
        const other = first(words.find((word) => word.id === choice.id)!);
        assert.ok(other !== letter && !alike.some((group) => group.includes(other) && group.includes(letter)), `lp:${target.id}: ${choice.id} also starts like ${letter}`);
      }
    }
  }
});

test('English: every word gets four different pictures in both grades', () => {
  for (const target of englishWords) {
    for (const grade of target.level <= 3 ? [1, 2] : [2]) {
      for (const kind of ['r', 'l'] as const) {
        for (let seed = 1; seed <= 3; seed += 1) {
          checkPictures(englishQuestion(kind, target, grade, ctx(seed * 71, grade)), { imageId: target.art }, `en${kind}:${grade}:${target.id}#${seed}`);
        }
      }
    }
  }
});

test('emoji stand-ins are ones every iPad from iOS 14.2 can draw', () => {
  // Emoji 14 and 15 (2021 and later) show as an empty box on older iPads.
  const tooNew = /[\u{1FAE0}-\u{1FAFF}\u{1FA75}-\u{1FA77}\u{1FA7B}-\u{1FA7F}\u{1FAA9}-\u{1FAAF}\u{1FAB7}-\u{1FABF}\u{1FAC3}-\u{1FACF}\u{1FADA}-\u{1FADF}]/u;
  for (const word of words) if ((word.grade ?? 1) > 1) assert.equal(tooNew.test(word.emoji), false, `${word.id} ${word.emoji}`);
});
