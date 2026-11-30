import { hasWordArt, wordsConflict } from '../content/pictures.ts';
import { generateMathQuestion, rebuildMath, type MathQuestion } from '../engine/math.ts';
import { generateGradeMath, rebuildGradeMath } from '../engine/mathGrades.ts';
import { generateGan, rebuildGan } from '../engine/gan.ts';
import { generateClock, rebuildClock, type ClockQuestion } from '../engine/clock.ts';
import { englishActivity, rebuildEnglish } from './english.ts';
import { pickWeighted } from '../engine/select.ts';
import type { Plan } from '../engine/select.ts';
import type { QuestionKind, WorldId } from '../engine/types.ts';
import { ganLetterActivity, gradeOneWordActivity, gradeSyllableActivity, gradeWordActivity, lastQuestion, rebuildGradeQuestion, cleanEnding, simpleSyllable } from './gradeQuestions.ts';
import { signFamily, syllableOptions } from './hebrew.ts';

export type Word = {
  id: string;
  word: string;
  plain: string;
  syllables: string[];
  syllableCount?: number;
  emoji: string;
  category: string;
  level: number;
  difficulty: number;
  art: string;
  distractors: string[];
  hardDistractors?: { id: string; type: string }[];
  vowelsUsed?: string[];
  /** School grade the word is taught in. Missing means grade א׳. */
  grade?: number;
  /** Full spelling without vowel marks (כתיב מלא), for grades that read without nikud. */
  full?: string;
};

export type Syllable = {
  id: string;
  text: string;
  level: number;
  consonant: string;
  vowel: string;
  vowelSound: string;
  onset: string;
  homophoneGroup: string;
  difficulty: number;
  stage?: number;
  soundId?: string;
  homophones?: string[];
  letter?: string;
};

export type Choice = {
  id: string;
  label?: string;
  emoji?: string;
  imageId?: string;
  sample?: string;
  cluster?: string;
  clusterIcon?: string;
  speakText?: string;
  audioId?: string;
  speakLang?: 'he' | 'en';
};

export type Stimulus =
  | { type: 'word'; text: string; imageId?: string; emoji?: string; plain?: boolean; lang?: 'en' }
  | { type: 'picture'; imageId?: string; emoji?: string }
  | { type: 'clock'; hour: number; minute: number }
  | { type: 'syllable'; text: string; hidden: boolean }
  | { type: 'count'; emoji: string; count: number; icon?: string }
  | { type: 'expression'; text: string }
  | { type: 'sequence'; values: number[] }
  | { type: 'story'; text: string; expression: string | null; sentence?: boolean }
  | { type: 'slots'; parts: string[]; blank: number; imageId?: string };

export type Question = {
  id: string;
  world: WorldId;
  level: number;
  itemId: string;
  prompt: string;
  speak: { text: string; audioId?: string; lang?: 'he' | 'en' }[];
  stimulus: Stimulus;
  choices: Choice[];
  correctId: string;
  choiceMode: 'image' | 'text' | 'number' | 'cluster' | 'vowel' | 'latin';
  kind?: QuestionKind;
};

export type BuildCtx = {
  words: readonly Word[];
  syllables: readonly Syllable[];
  rng: () => number;
  avoidId: string | null;
  soundOn: boolean;
  bias: 'easy' | 'hard' | 'any';
  grade?: number;
  /** Item ids already asked in this round. Their words are not picked again while others are left. */
  recent?: readonly string[];
};

export const VOWEL_META: Record<string, { name: string; sample: string }> = {
  kamatz: { name: 'קָמָץ', sample: 'אָ' },
  patach: { name: 'פַּתָּח', sample: 'אַ' },
  segol: { name: 'סֶגּוֹל', sample: 'אֶ' },
  tsere: { name: 'צֵירֵי', sample: 'אֵ' },
  kubutz: { name: 'קֻבּוּץ', sample: 'אֻ' },
  shuruk: { name: 'שׁוּרוּק', sample: 'וּ' },
  chatafPatach: { name: 'חֲטַף פַּתָּח', sample: 'אֲ' },
  chatafSegol: { name: 'חֲטַף סֶגּוֹל', sample: 'אֱ' },
  chatafKamatz: { name: 'חֲטַף קָמָץ', sample: 'אֳ' },
  shva: { name: 'שְׁוָא', sample: 'אְ' },
  hiriq: { name: 'חִירִיק', sample: 'אִ' },
  hiriq_male: { name: 'חִירִיק מָלֵא', sample: 'אִי' },
  holam: { name: 'חוֹלָם', sample: 'אֹ' },
  holam_male: { name: 'חוֹלָם מָלֵא', sample: 'וֹ' },
};

/** Syllable counts a grade-1 child can reasonably clap either way. */
const AMBIGUOUS_COUNT = new Set([
  'dlaat',
  'gdi',
  'zvuv',
  'zeev',
  'snai',
  'tmanun',
  'traktor',
  'smicha',
  'luach',
  'shatiach',
  'yareach',
  'tapuach',
  'mafteach',
  'efroach',
  'avatiach',
  'tsfardea',
  'ofanoa',
]);

export function shuffle<T>(rng: () => number, items: readonly T[]): T[] {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1));
    const current = next[index]!;
    next[index] = next[swap]!;
    next[swap] = current;
  }
  return next;
}

export function sample<T>(rng: () => number, items: readonly T[], count: number): T[] {
  return shuffle(rng, items).slice(0, count);
}

function allowed<T extends { id: string }>(items: readonly T[], avoidId: string | null, prefixes: string[], recent: readonly string[] = []): T[] {
  const notLast = avoidId ? items.filter((item) => !prefixes.some((prefix) => avoidId === `${prefix}${item.id}` || avoidId === item.id)) : [...items];
  const base = notLast.length ? notLast : [...items];
  // The same word in another kind of question still counts: chair to read, then chair to hear, is a repeat.
  const used = new Set(recent.map((itemId) => itemId.split(':').pop()));
  const fresh = base.filter((item) => !used.has(item.id));
  return fresh.length ? fresh : base;
}

export function pickFrom<T extends { id: string; difficulty: number }>(
  items: readonly T[],
  ctx: BuildCtx,
  prefixes: string[],
): T {
  const pool = allowed(items, ctx.avoidId, prefixes, ctx.recent);
  if (pool.length === 0) throw new Error('empty pool');
  return pickWeighted(pool, ctx.rng, ctx.bias);
}

export function nearby<T extends { level: number }>(items: readonly T[], level: number): T[] {
  for (const delta of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5]) {
    const found = items.filter((item) => item.level === level + delta);
    if (found.length > 0) return found;
  }
  return [...items];
}

export function questionId(itemId: string, choices: Choice[]): string {
  return `${itemId}:${choices.map((choice) => choice.id).join('~')}`;
}

function canShowWith(candidate: Word, target: Word, chosen: readonly Word[]): boolean {
  if (!hasWordArt(candidate.id) || candidate.id === target.id) return false;
  if (wordsConflict(candidate.id, target.id)) return false;
  return chosen.every((item) => item.id !== candidate.id && !wordsConflict(item.id, candidate.id));
}

export function wordQuestion(word: Word, ctx: BuildCtx): Question {
  const pictured = ctx.words.filter((item) => hasWordArt(item.id));
  const target = hasWordArt(word.id) ? word : pictured[Math.floor(ctx.rng() * pictured.length)]!;
  // Always four pictures: one right, three that cannot be mistaken for it.
  const choiceCount = 4;
  const hardBudget = target.level === 1 ? 0 : target.level === 2 ? (ctx.rng() < 0.5 ? 1 : 0) : target.level === 3 ? 1 : target.level === 4 ? 2 : 3;
  const ranked = [...(target.hardDistractors ?? target.distractors.map((id) => ({ id, type: 'same_category' })))];
  if (target.level >= 6) ranked.sort((a, b) => Number(b.type === 'one_letter_diff') - Number(a.type === 'one_letter_diff'));
  const chosen: Word[] = [];
  for (const item of ranked) {
    if (chosen.length >= hardBudget) break;
    const found = pictured.find((candidate) => candidate.id === item.id);
    if (found && canShowWith(found, target, chosen)) chosen.push(found);
  }
  // Fillers stay easy: not the same category and not one of the hard look-alikes (the budget above decides those).
  const easy = pictured.filter((candidate) => candidate.category !== target.category && !target.distractors.includes(candidate.id) && canShowWith(candidate, target, chosen));
  const filler = easy.length ? easy : pictured.filter((candidate) => canShowWith(candidate, target, chosen));
  for (const extra of shuffle(ctx.rng, filler)) {
    if (chosen.length >= choiceCount - 1) break;
    if (!canShowWith(extra, target, chosen)) continue;
    chosen.push(extra);
  }
  const choices = shuffle(ctx.rng, [target, ...chosen.slice(0, choiceCount - 1)]).map((item) => ({
    id: item.id,
    imageId: item.id,
    speakText: item.word,
    audioId: item.id,
  }));
  const itemId = `w:${target.id}`;
  return {
    id: questionId(itemId, choices),
    world: 'words',
    level: target.level,
    itemId,
    prompt: 'אֵיזוֹ תְּמוּנָה מַתְאִימָה לַמִּלָּה?',
    speak: [{ text: 'אֵיזוֹ תְּמוּנָה מַתְאִימָה לַמִּלָּה?', audioId: 'prompt-word' }],
    stimulus: { type: 'word', text: target.word },
    choices,
    correctId: target.id,
    choiceMode: 'image',
  };
}

function hearQuestion(target: Syllable, ctx: BuildCtx, mode: 'easy' | 'hard'): Question {
  const others = ctx.syllables.filter((item) => item.id !== target.id && item.homophoneGroup !== target.homophoneGroup);
  const preferred = mode === 'easy'
    ? others.filter((item) => item.vowelSound === target.vowelSound && item.consonant !== target.consonant)
    : others.filter((item) => item.consonant === target.consonant && item.vowelSound !== target.vowelSound);
  const pool = preferred.length >= 3 ? preferred : others;
  const picked = [target, ...sample(ctx.rng, pool, 3)];
  const choices = shuffle(ctx.rng, picked.slice(0, 4)).map((item) => ({ id: item.id, label: item.text, speakText: item.text, audioId: item.id }));
  const itemId = `sy:${target.id}`;
  const hidden = ctx.soundOn;
  return {
    id: questionId(itemId, choices),
    world: 'syllables',
    level: target.level,
    itemId,
    prompt: hidden ? 'אֵיזוֹ הֲבָרָה שָׁמַעְתָּ?' : 'אֵיזוֹ הֲבָרָה זֶה?',
    speak: [
      { text: hidden ? 'אֵיזוֹ הֲבָרָה שָׁמַעְתָּ?' : 'אֵיזוֹ הֲבָרָה זֶה?', audioId: 'prompt-syllable' },
      { text: target.text, audioId: target.id },
    ],
    stimulus: { type: 'syllable', text: target.text, hidden },
    choices,
    correctId: target.id,
    choiceMode: 'text',
  };
}

export function vowelQuestion(target: Syllable, ctx: BuildCtx): Question {
  const meta = VOWEL_META[target.vowel] ?? VOWEL_META.kamatz!;
  const family = signFamily(target.vowel);
  const present = [...new Set(ctx.syllables.map((item) => item.vowel))].filter((vowel) => VOWEL_META[vowel] && signFamily(vowel) !== family);
  const distractors = sample(ctx.rng, present, 3);
  const choices = shuffle(ctx.rng, [target.vowel, ...distractors]).map((id) => {
    const vowel = VOWEL_META[id] ?? meta;
    return { id, label: vowel.name, sample: vowel.sample, speakText: vowel.name, audioId: `vowel-${id}` };
  });
  const itemId = `sy:${target.id}`;
  return {
    id: questionId(itemId, choices),
    world: 'syllables',
    level: target.level,
    itemId,
    prompt: 'אֵיזֶה נִיקּוּד יֵשׁ כָּאן?',
    speak: [
      { text: 'אֵיזֶה נִיקּוּד יֵשׁ כָּאן?', audioId: 'prompt-vowel' },
      { text: target.text, audioId: target.id },
    ],
    stimulus: { type: 'syllable', text: target.text, hidden: false },
    choices,
    correctId: target.vowel,
    choiceMode: 'vowel',
  };
}

function partnerFor(target: Syllable, ctx: BuildCtx): Syllable | null {
  const group = ctx.syllables.filter((item) => item.homophoneGroup === target.homophoneGroup && item.id !== target.id);
  const near = group.filter((item) => item.consonant !== target.consonant && Math.abs(item.level - target.level) <= 2);
  const cross = group.filter((item) => item.consonant !== target.consonant);
  const pool = near.length > 0 ? near : cross.length > 0 ? cross : group;
  if (pool.length === 0) return null;
  return pool[Math.floor(ctx.rng() * pool.length)] ?? null;
}

function homoQuestion(target: Syllable, ctx: BuildCtx): Question | null {
  const partner = partnerFor(target, ctx);
  if (!partner) return null;
  const fillers = sample(
    ctx.rng,
    ctx.syllables.filter((item) => item.id !== target.id && item.id !== partner.id && item.homophoneGroup !== target.homophoneGroup),
    2,
  );
  if (fillers.length < 2) return null;
  const choices = shuffle(ctx.rng, [target, partner, ...fillers]).map((item) => ({ id: item.id, label: item.text, speakText: item.text, audioId: item.id }));
  const itemId = `sy:${target.id}`;
  return {
    id: questionId(itemId, choices),
    world: 'syllables',
    level: target.level,
    itemId,
    prompt: 'אֵיזוֹ הֲבָרָה זֶה?',
    speak: [
      { text: 'אֵיזוֹ הֲבָרָה זֶה?', audioId: 'prompt-homo' },
      { text: target.text, audioId: target.id },
    ],
    stimulus: { type: 'syllable', text: target.text, hidden: false },
    choices,
    correctId: target.id,
    choiceMode: 'text',
  };
}

export function textChoices(correct: string, ctx: BuildCtx, avoid: readonly string[]): Choice[] {
  const options = syllableOptions(correct, avoid);
  return shuffle(ctx.rng, options).map((part) => ({ id: part, label: part, speakText: part }));
}

export function picturedStimulus(word: Word): { imageId?: string; emoji?: string } {
  if (hasWordArt(word.id)) return { imageId: word.id };
  return (word.grade ?? 1) > 1 && word.emoji ? { emoji: word.emoji } : {};
}

export function firstQuestion(word: Word, ctx: BuildCtx): Question {
  const correct = word.syllables[0] ?? word.word;
  const choices = textChoices(correct, ctx, word.syllables);
  const itemId = `sf:${word.id}`;
  return {
    id: questionId(itemId, choices),
    world: 'syllables',
    level: word.level,
    itemId,
    prompt: 'מַה הַהֲבָרָה הָרִאשׁוֹנָה?',
    speak: [
      { text: 'מַה הַהֲבָרָה הָרִאשׁוֹנָה?', audioId: 'prompt-first' },
      { text: word.word, audioId: word.id },
    ],
    stimulus: { type: 'word', text: word.word, ...picturedStimulus(word) },
    choices,
    correctId: correct,
    choiceMode: 'text',
  };
}

export function completeQuestion(word: Word, ctx: BuildCtx): Question {
  const blank = Math.floor(ctx.rng() * word.syllables.length);
  const correct = word.syllables[blank] ?? word.word;
  const choices = textChoices(correct, ctx, word.syllables);
  const itemId = `sc:${word.id}`;
  return {
    id: questionId(itemId, choices),
    world: 'syllables',
    level: Math.max(word.level, 6),
    itemId,
    prompt: 'אֵיזוֹ הֲבָרָה חֲסֵרָה?',
    speak: [
      { text: 'אֵיזוֹ הֲבָרָה חֲסֵרָה?', audioId: 'prompt-complete' },
      { text: word.word, audioId: word.id },
    ],
    stimulus: { type: 'slots', parts: word.syllables, blank, ...picturedStimulus(word) },
    choices,
    correctId: correct,
    choiceMode: 'text',
  };
}

function sayExpression(expression: string): string {
  return expression
    .replaceAll('×', ' כָּפוּל ')
    .replaceAll(' : ', ' חֲלַקִּי ')
    .replaceAll('−', ' פָּחוֹת ')
    .replaceAll('__', ' כַּמָּה ')
    .replaceAll(' , ', ', ')
    .replaceAll('½', 'חֲצִי')
    .replace(/\s+/g, ' ')
    .trim();
}

function spokenMath(question: MathQuestion): string {
  // Kindergarten: pictures speak for themselves; say the prompt, and the number for what-comes-next.
  if (question.itemId.startsWith('gm:')) {
    if (question.itemId.includes(':next:')) return `${question.prompt} ${question.expression?.replace(' , __', '')}`;
    if (question.itemId.includes(':before:')) return `${question.prompt} ${question.expression?.replace('__ , ', '')}`;
    return question.prompt;
  }
  if (question.kind === 'sequence' && question.sequence) return `${question.prompt} ${question.sequence.join(', ')}`;
  if (question.itemId.startsWith('mg:') && question.kind === 'story') return question.prompt;
  if (question.itemId.startsWith('mg:') && question.expression?.match(/[⅓¼⅕⅔¾⅖⅗]/)) return question.prompt;
  if (question.expression && question.kind !== 'story') {
    const said = question.itemId.startsWith('mg:') ? sayExpression(question.expression) : question.expression;
    return `${question.prompt} ${said}`;
  }
  return question.prompt;
}

function wrapMath(question: MathQuestion): Question {
  let stimulus: Stimulus;
  if (question.kind === 'count') stimulus = { type: 'count', emoji: question.countEmoji ?? '⚽', count: question.count ?? 0, icon: question.countIcon };
  else if (question.kind === 'sequence') stimulus = { type: 'sequence', values: question.sequence ?? [] };
  else if (question.kind === 'story') stimulus = { type: 'story', text: question.prompt, expression: question.expression };
  else stimulus = { type: 'expression', text: question.expression ?? '' };
  const choices = question.choices.map((choice) => ({
    id: choice.id,
    label: choice.label,
    cluster: choice.cluster,
    clusterIcon: choice.clusterIcon,
    speakText: choice.cluster ? choice.label : choice.label,
  }));
  return {
    id: question.itemId,
    world: 'math',
    level: question.level,
    itemId: question.itemId,
    prompt: question.prompt,
    speak: [{ text: spokenMath(question), audioId: question.itemId.replaceAll(':', '-') }],
    stimulus,
    choices,
    correctId: question.correctId,
    choiceMode: question.kind === 'groups' ? 'cluster' : 'number',
  };
}

export function countQuestion(word: Word): Question {
  const choices = [1, 2, 3, 4].map((count) => ({ id: String(count), label: String(count), speakText: String(count) }));
  const itemId = `sd:${word.id}`;
  return {
    id: questionId(itemId, choices),
    world: 'syllables',
    level: word.level,
    itemId,
    prompt: 'כַּמָּה הֲבָרוֹת יֵשׁ בַּמִּלָּה?',
    speak: [
      { text: 'כַּמָּה הֲבָרוֹת יֵשׁ בַּמִּלָּה?', audioId: 'prompt-count-syllables' },
      { text: word.word, audioId: word.id },
    ],
    stimulus: { type: 'word', text: word.word, ...picturedStimulus(word) },
    choices,
    correctId: String(word.syllableCount ?? word.syllables.length),
    choiceMode: 'number',
  };
}

function signQuestion(target: Syllable, ctx: BuildCtx): Question {
  const family = signFamily(target.vowel);
  const same = ctx.syllables.filter((item) => item.id !== target.id && signFamily(item.vowel) === family && item.soundId !== target.soundId);
  const pool = same.length ? same : ctx.syllables.filter((item) => item.id !== target.id && item.soundId !== target.soundId);
  const correct = pool[Math.floor(ctx.rng() * pool.length)] ?? target;
  const usedSounds = new Set([target.soundId, correct.soundId]);
  const distractorPool = ctx.syllables.filter((item) => item.id !== correct.id && item.id !== target.id && signFamily(item.vowel) !== family && item.soundId && !usedSounds.has(item.soundId));
  const distractors: Syllable[] = [];
  for (const item of shuffle(ctx.rng, distractorPool)) {
    if (distractors.length >= 3) break;
    if (usedSounds.has(item.soundId)) continue;
    usedSounds.add(item.soundId);
    distractors.push(item);
  }
  const choices = shuffle(ctx.rng, [correct, ...distractors]).map((item) => ({ id: item.id, label: item.text, speakText: item.text, audioId: item.id }));
  const itemId = `sy:${target.id}`;
  return {
    id: questionId(itemId, choices),
    world: 'syllables',
    level: target.level,
    itemId,
    prompt: 'אֵיפֹה יֵשׁ אֶת אוֹתוֹ סִימָן?',
    speak: [{ text: 'אֵיפֹה יֵשׁ אֶת אוֹתוֹ סִימָן?', audioId: 'prompt-sign' }],
    stimulus: { type: 'syllable', text: target.text, hidden: false },
    choices,
    correctId: correct.id,
    choiceMode: 'text',
  };
}

function syllableActivity(level: number, ctx: BuildCtx): Question {
  const roll = ctx.rng();
  const early = ctx.syllables.filter((item) => (item.stage ?? item.level) <= 2);
  const multi = ctx.words.filter((word) => word.syllables.length >= 2);
  const wordsHere = nearby(ctx.words, Math.min(6, level + 1));
  const countable = ctx.words.filter((word) => !AMBIGUOUS_COUNT.has(word.id));
  const countPool = nearby(countable.length ? countable : ctx.words, Math.min(6, level + 1));
  if (level === 1) {
    const pool = early.length ? early : ctx.syllables;
    return roll < 0.5
      ? hearQuestion(pickFrom(pool, ctx, ['sy:']), ctx, 'easy')
      : signQuestion(pickFrom(pool, ctx, ['sy:']), ctx);
  }
  if (level === 2) {
    const pool = ctx.syllables;
    if (roll < 0.34) return hearQuestion(pickFrom(pool, ctx, ['sy:']), ctx, 'hard');
    if (roll < 0.67) return signQuestion(pickFrom(pool, ctx, ['sy:']), ctx);
    return firstQuestion(pickFrom(wordsHere.filter((word) => word.syllables.length >= 1), ctx, ['sf:', 'w:']), ctx);
  }
  if (level === 3) {
    if (roll < 0.5) return firstQuestion(pickFrom(wordsHere, ctx, ['sf:', 'w:']), ctx);
    return countQuestion(pickFrom(countPool, ctx, ['sd:', 'w:']));
  }
  const endings = multi.filter((word) => cleanEnding(word) && simpleSyllable(word.syllables[word.syllables.length - 1] ?? ''));
  if (level === 4) {
    if (roll < 0.3) return countQuestion(pickFrom(countPool, ctx, ['sd:', 'w:']));
    if (roll < 0.55 && endings.length) return lastQuestion(pickFrom(nearby(endings, 4), ctx, ['sl:', 'w:']), ctx);
    return completeQuestion(pickFrom(multi.length ? multi : ctx.words, ctx, ['sc:', 'w:']), ctx);
  }
  if (roll < 0.3 && endings.length) return lastQuestion(pickFrom(nearby(endings, level), ctx, ['sl:', 'w:']), ctx);
  return completeQuestion(pickFrom(multi.length ? multi : ctx.words, ctx, ['sc:', 'w:']), ctx);
}

function rebuild(itemId: string, ctx: BuildCtx): Question | null {
  const graded = rebuildGradeQuestion(itemId, ctx);
  if (graded) return graded;
  if (itemId.startsWith('w:')) {
    const word = ctx.words.find((item) => item.id === itemId.slice(2));
    return word ? wordQuestion(word, ctx) : null;
  }
  if (itemId.startsWith('sf:')) {
    const word = ctx.words.find((item) => item.id === itemId.slice(3));
    return word ? firstQuestion(word, ctx) : null;
  }
  if (itemId.startsWith('sd:')) {
    const word = ctx.words.find((item) => item.id === itemId.slice(3));
    return word ? countQuestion(word) : null;
  }
  if (itemId.startsWith('sc:')) {
    const word = ctx.words.find((item) => item.id === itemId.slice(3));
    return word ? completeQuestion(word, ctx) : null;
  }
  if (itemId.startsWith('sy:')) {
    const syllable = ctx.syllables.find((item) => item.id === itemId.slice(3));
    if (!syllable) return null;
    if (syllable.vowel === 'shva' || syllable.vowel.startsWith('chataf') || syllable.level === 3) return vowelQuestion(syllable, ctx);
    if (syllable.level === 5) return homoQuestion(syllable, ctx) ?? hearQuestion(syllable, ctx, 'hard');
    return hearQuestion(syllable, ctx, syllable.level >= 2 ? 'hard' : 'easy');
  }
  if (itemId.startsWith('en')) {
    const english = rebuildEnglish(itemId, ctx);
    if (english) return english;
  }
  if (itemId.startsWith('ck:')) {
    const clock = rebuildClock(itemId, ctx.rng);
    return clock ? wrapClock(clock) : null;
  }
  if (itemId.startsWith('gm:')) {
    const gan = rebuildGan(itemId, ctx.rng);
    return gan ? wrapMath(gan) : null;
  }
  if (itemId.startsWith('mg:')) {
    const math = rebuildGradeMath(itemId, ctx.rng);
    return math ? wrapMath(math) : null;
  }
  if (itemId.startsWith('m:')) {
    const math = rebuildMath(itemId, ctx.rng);
    return math ? wrapMath(math) : null;
  }
  return null;
}

function wrapClock(clock: ClockQuestion): Question {
  return {
    id: `${clock.itemId}:${clock.choices.map((choice) => choice.id).join('~')}`,
    world: 'clock',
    level: clock.level,
    itemId: clock.itemId,
    prompt: clock.prompt,
    speak: [{ text: clock.say }],
    stimulus: { type: 'clock', hour: clock.hour, minute: clock.minute },
    choices: clock.choices,
    correctId: clock.correctId,
    choiceMode: 'number',
  };
}

function kindFor(plan: Plan): QuestionKind {
  if (plan.phase === 'placement') return 'placement';
  if (plan.phase === 'warmup') return 'warmup';
  if (plan.bucket === 'stretch') return 'stretch';
  if (plan.bucket === 'review' || plan.bucket === 'recycle') return 'review';
  return 'current';
}

export function buildFromPlan(world: WorldId, plan: Plan, ctx: BuildCtx): Question {
  const level = plan.level;
  const grade = ctx.grade ?? 1;
  const own: BuildCtx = grade <= 1 ? { ...ctx, words: ctx.words.filter((item) => (item.grade ?? 1) === 1) } : ctx;
  let question: Question | null = null;
  if (plan.phase === 'mix' && plan.itemId) question = rebuild(plan.itemId, own);
  if (!question) {
    if (world === 'english') question = englishActivity(grade, level, ctx);
    else if (world === 'clock') question = wrapClock(generateClock(grade, level, ctx.rng));
    else if (world === 'math') {
      // Grade א׳ mixes the classic questions with the newer kinds from mathGrades.ts.
      const newer = grade >= 2 || ctx.rng() < 0.35;
      question = wrapMath(grade === 0 ? generateGan(level, ctx.rng) : newer ? generateGradeMath(grade, level, ctx.rng) : generateMathQuestion(level, ctx.rng));
    } else if (grade >= 2 && world === 'words') question = gradeWordActivity(grade, level, own);
    else if (grade >= 2) question = gradeSyllableActivity(grade, level, own);
    else if (world === 'words' && grade === 0) question = ganLetterActivity(level, own);
    else if (world === 'words') question = gradeOneWordActivity(level, own);
    else question = syllableActivity(level, own);
  }
  return { ...question, kind: kindFor(plan), level: question.level || level };
}
