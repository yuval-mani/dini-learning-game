import assert from 'node:assert/strict';
import test from 'node:test';
import { sentences, syllables, words } from '../content/bank.ts';
import { mulberry32 } from '../engine/math.ts';
import { buildFromPlan, type BuildCtx, type Question } from './build.ts';

function ctx(seed: number, grade: number): BuildCtx {
  return { words, syllables, rng: mulberry32(seed), avoidId: null, soundOn: true, bias: 'any', grade };
}

function sample(world: 'words' | 'syllables' | 'math', grade: number, rounds = 600): Question[] {
  const out: Question[] = [];
  for (let seed = 1; seed <= rounds; seed += 1) {
    out.push(buildFromPlan(world, { phase: 'mix', bucket: 'current', level: 1 + (seed % 6) }, ctx(seed * 7, grade)));
  }
  return out;
}

const kinds = (questions: Question[]) => new Set(questions.map((question) => question.itemId.split(':')[0]));

test('grade א׳ words mix reading, letters and picture-to-word', () => {
  const seen = kinds(sample('words', 1));
  for (const kind of ['w', 'fl', 'lp', 'wp', 'sn']) assert.ok(seen.has(kind), kind);
});

test('grade א׳ syllables now ask for the last syllable too', () => {
  assert.ok(kinds(sample('syllables', 1)).has('sl'));
});

test('grade א׳ math mixes the classic and the newer kinds', () => {
  const seen = kinds(sample('math', 1));
  assert.ok(seen.has('m') && seen.has('mg'));
});

test('grade ב׳ words include sentences and odd one out', () => {
  const seen = kinds(sample('words', 2));
  for (const kind of ['wr', 'wp', 'op', 'pl', 'sn', 'oo']) assert.ok(seen.has(kind), kind);
});

test('letter questions never offer two letters that sound the same', () => {
  const alike = ['אעה', 'כק', 'תט', 'סש', 'חכ', 'בו'];
  for (const question of sample('words', 1, 1500)) {
    if (!question.itemId.startsWith('fl:')) continue;
    const letters = question.choices.map((choice) => choice.label!);
    for (const group of alike) assert.ok(letters.filter((letter) => group.includes(letter)).length <= 1, `${question.itemId} ${letters.join('')}`);
  }
});

test('every sentence has one blank and a single right answer', () => {
  const ids = new Set<string>();
  for (const item of sentences) {
    assert.equal(item.text.split('___').length, 2, item.text);
    assert.equal(ids.has(item.id), false);
    ids.add(item.id);
    assert.equal(new Set([item.answer, ...item.wrong]).size, 3, item.text);
    assert.ok(item.level >= 1 && item.level <= 6);
  }
  assert.ok(sentences.length >= 56);
  assert.ok(sentences.filter((item) => item.grade === 1).length >= 8);
});

test('a round never asks the same sentence, opposite or plural twice', () => {
  for (const grade of [1, 2, 3]) {
    for (let seed = 1; seed <= 60; seed += 1) {
      const recent: string[] = [];
      const c = ctx(seed * 13, grade);
      for (let index = 0; index < 10; index += 1) {
        const question = buildFromPlan('words', { phase: 'mix', bucket: 'current', level: 1 + (seed % 6) }, { ...c, recent });
        if (['sn', 'op', 'pl'].includes(question.itemId.split(':')[0]!)) {
          const key = question.itemId.split(':').slice(0, 3).join(':').replace(/^op:\d+:/, 'op:').replace(/^pl:\d+:/, 'pl:');
          assert.ok(!recent.some((id) => id.split(':').slice(0, 3).join(':').replace(/^op:\d+:/, 'op:').replace(/^pl:\d+:/, 'pl:') === key), `grade ${grade} repeated ${question.itemId}`);
        }
        recent.push(question.itemId);
      }
    }
  }
  assert.ok(sentences.length > 0);
});
