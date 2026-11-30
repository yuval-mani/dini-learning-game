import { opposites, plurals, sentences, type Opposite, type Plural, type Sentence } from '../content/bank.ts';
import { hasWordArt, wordsConflict } from '../content/pictures.ts';
import {
  completeQuestion,
  countQuestion,
  firstQuestion,
  nearby,
  pickFrom,
  picturedStimulus,
  questionId,
  sample,
  shuffle,
  textChoices,
  vowelQuestion,
  wordQuestion,
  type BuildCtx,
  type Choice,
  type Question,
  type Syllable,
  type Word,
} from './build.ts';

/**
 * Hebrew questions for grades ב׳ and ג׳. Grade ב׳ reads with nikud; grade ג׳ reads
 * the full spelling without nikud. Item ids carry the grade so a missed question
 * is rebuilt the same way:
 *   wr: read a word, pick the picture     wp: see a picture, pick the word
 *   op: opposites                         pl: singular to plural
 *   oo: the word that does not belong     sl: last syllable
 */

const CLEAN_CATEGORIES = new Set(['animals', 'food', 'clothes', 'vehicles', 'body', 'music']);

function gradeOf(word: Word): number {
  return word.grade ?? 1;
}

/** Text a child of this grade reads: vowelled up to grade ב׳, full spelling from grade ג׳. */
export function shown(word: Word, grade: number): string {
  return grade >= 3 ? (word.full ?? word.plain) : word.word;
}

function single(word: Word): boolean {
  return !word.word.includes(' ');
}

function hasPicture(word: Word): boolean {
  return hasWordArt(word.id) || (gradeOf(word) > 1 && Boolean(word.emoji));
}

/** Words a grade draws on: mostly its own, with harder words from the grade below. */
export function gradePool(ctx: BuildCtx, grade: number, level: number, filter: (word: Word) => boolean = () => true): Word[] {
  const own = ctx.words.filter((word) => gradeOf(word) === grade && filter(word));
  const below = ctx.words.filter((word) => gradeOf(word) === grade - 1 && word.level >= 4 && filter(word));
  const useBelow = below.length > 0 && (own.length === 0 || ctx.rng() < (grade >= 3 ? 0.4 : 0.3));
  if (useBelow) return nearby(below, Math.min(6, level + 3));
  return nearby(own.length ? own : ctx.words.filter(filter), level);
}

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const keep = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length]!;
}

function picturesFor(target: Word, ctx: BuildCtx): { chosen: Word[]; useArt: boolean } {
  const useArt = hasWordArt(target.id);
  const pool = ctx.words.filter((word) => {
    if (word.id === target.id || wordsConflict(word.id, target.id)) return false;
    if (useArt) return hasWordArt(word.id);
    return !hasWordArt(word.id) && gradeOf(word) > 1 && Boolean(word.emoji) && word.emoji !== target.emoji;
  });
  const chosen: Word[] = [];
  const near = (target.hardDistractors ?? []).map((item) => pool.find((word) => word.id === item.id)).filter((word): word is Word => Boolean(word));
  const others = shuffle(ctx.rng, pool.filter((word) => word.category !== target.category));
  for (const word of [...near.slice(0, 1), ...others, ...shuffle(ctx.rng, pool)]) {
    if (chosen.length >= 3) break;
    if (chosen.some((item) => item.id === word.id || wordsConflict(item.id, word.id) || (!useArt && item.emoji === word.emoji))) continue;
    chosen.push(word);
  }
  return { chosen, useArt };
}

function pictureChoice(word: Word, useArt: boolean): Choice {
  return useArt
    ? { id: word.id, imageId: word.id, speakText: word.word, audioId: word.id }
    : { id: word.id, emoji: word.emoji, speakText: word.word, audioId: word.id };
}

export function readPictureQuestion(target: Word, grade: number, ctx: BuildCtx): Question {
  const { chosen, useArt } = picturesFor(target, ctx);
  const choices = shuffle(ctx.rng, [target, ...chosen]).map((word) => pictureChoice(word, useArt));
  const itemId = `wr:${grade}:${target.id}`;
  const prompt = 'אֵיזוֹ תְּמוּנָה מַתְאִימָה לַמִּלָּה?';
  return {
    id: questionId(itemId, choices),
    world: 'words',
    level: target.level,
    itemId,
    prompt,
    speak: [{ text: prompt, audioId: 'prompt-word' }],
    stimulus: { type: 'word', text: shown(target, grade), plain: grade >= 3 },
    choices,
    correctId: target.id,
    choiceMode: 'image',
  };
}

/** Look-alike words: one or two letters apart, so the child has to read to the end, but never a word that also fits the picture. */
function lookAlikes(target: Word, grade: number, ctx: BuildCtx): Word[] {
  const text = shown(target, 3);
  const ranked = ctx.words
    .filter((word) => word.id !== target.id && single(word) && shown(word, 3) !== text && gradeOf(word) <= grade && !wordsConflict(word.id, target.id))
    // Same-category words could also fit the picture (a taxi for a car), so they rank last.
    .map((word) => ({ word, gap: distance(shown(word, 3), text) + (word.category === target.category ? 3 : 0) + ctx.rng() * 0.5 }))
    .sort((a, b) => a.gap - b.gap);
  const picked: Word[] = [];
  for (const { word } of ranked) {
    if (picked.length >= 3) break;
    if (picked.some((item) => shown(item, grade) === shown(word, grade))) continue;
    picked.push(word);
  }
  return picked;
}

export function pictureWordQuestion(target: Word, grade: number, ctx: BuildCtx): Question {
  const choices = shuffle(ctx.rng, [target, ...lookAlikes(target, grade, ctx)]).map((word) => ({
    id: word.id,
    label: shown(word, grade),
    speakText: word.word,
    audioId: word.id,
  }));
  const itemId = `wp:${grade}:${target.id}`;
  const prompt = 'אֵיזוֹ מִלָּה מַתְאִימָה לַתְּמוּנָה?';
  return {
    id: questionId(itemId, choices),
    world: 'words',
    level: target.level,
    itemId,
    prompt,
    speak: [{ text: prompt, audioId: 'prompt-picture' }],
    stimulus: { type: 'picture', ...picturedStimulus(target) },
    choices,
    correctId: target.id,
    choiceMode: 'text',
  };
}

function oppositeSides(pair: Opposite, side: 0 | 1, grade: number): { ask: string; answer: string; say: string; sayAnswer: string } {
  const plain = grade >= 3;
  if (side === 0) return { ask: plain ? pair.aFull : pair.a, answer: plain ? pair.bFull : pair.b, say: pair.a, sayAnswer: pair.b };
  return { ask: plain ? pair.bFull : pair.b, answer: plain ? pair.aFull : pair.a, say: pair.b, sayAnswer: pair.a };
}

export function oppositeQuestion(pair: Opposite, side: 0 | 1, grade: number, ctx: BuildCtx): Question {
  const { ask, answer, say, sayAnswer } = oppositeSides(pair, side, grade);
  const others = opposites.filter((item) => item.id !== pair.id && item.family !== pair.family);
  const wrong = sample(ctx.rng, others, 3).map((item) => {
    const pickSide = ctx.rng() < 0.5 ? 0 : 1;
    const sides = oppositeSides(item, pickSide, grade);
    return { id: `${item.id}.${pickSide}`, label: sides.ask, speakText: sides.say };
  });
  const choices = shuffle(ctx.rng, [{ id: 'answer', label: answer, speakText: sayAnswer }, ...wrong]);
  const itemId = `op:${grade}:${pair.id}:${side}`;
  const prompt = 'מַה הַהֵפֶךְ שֶׁל הַמִּלָּה?';
  return {
    id: questionId(itemId, choices),
    world: 'words',
    level: pair.level,
    itemId,
    prompt,
    speak: [{ text: prompt, audioId: 'prompt-opposite' }, { text: say }],
    stimulus: { type: 'word', text: ask, plain: grade >= 3 },
    choices,
    correctId: 'answer',
    choiceMode: 'text',
  };
}

export function pluralQuestion(item: Plural, grade: number, ctx: BuildCtx): Question {
  const fullWrong = item.wrongFull.filter((form): form is string => Boolean(form));
  const plain = grade >= 3 && fullWrong.length >= 2;
  const wrong = (plain ? fullWrong : item.wrong).slice(0, 2).map((label, index) => ({ id: `w${index}`, label, speakText: item.wrong[index] ?? label }));
  const choices = shuffle(ctx.rng, [{ id: 'answer', label: plain ? item.manyFull : item.many, speakText: item.many }, ...wrong]);
  const itemId = `pl:${grade}:${item.id}`;
  const prompt = 'אֵיךְ אוֹמְרִים בְּרַבִּים?';
  return {
    id: questionId(itemId, choices),
    world: 'words',
    level: item.level,
    itemId,
    prompt,
    speak: [{ text: prompt, audioId: 'prompt-plural' }, { text: item.one }],
    stimulus: { type: 'word', text: plain ? item.oneFull : item.one, plain },
    choices,
    correctId: 'answer',
    choiceMode: 'text',
  };
}

function oddOneFrom(ids: string[], grade: number, ctx: BuildCtx, level: number): Question | null {
  const found = ids.map((id) => ctx.words.find((word) => word.id === id));
  if (found.some((word) => !word)) return null;
  const items = found as Word[];
  const odd = items[items.length - 1]!;
  const choices = shuffle(ctx.rng, items).map((word) => ({ id: word.id, label: shown(word, grade), speakText: word.word, audioId: word.id }));
  const itemId = `oo:${grade}:${ids.join('.')}`;
  const prompt = 'אֵיזוֹ מִלָּה לֹא שַׁיֶּכֶת לַקְּבוּצָה?';
  return {
    id: questionId(itemId, choices),
    world: 'words',
    level,
    itemId,
    prompt,
    speak: [{ text: prompt, audioId: 'prompt-odd' }],
    stimulus: { type: 'expression', text: '' },
    choices,
    correctId: odd.id,
    choiceMode: 'text',
  };
}

export function oddOneQuestion(grade: number, level: number, ctx: BuildCtx): Question | null {
  const pool = ctx.words.filter((word) => gradeOf(word) <= grade && single(word) && CLEAN_CATEGORIES.has(word.category));
  const categories = [...new Set(pool.map((word) => word.category))];
  const main = categories[Math.floor(ctx.rng() * categories.length)];
  if (!main) return null;
  const group = sample(ctx.rng, pool.filter((word) => word.category === main), 3);
  const odd = sample(ctx.rng, pool.filter((word) => word.category !== main), 1)[0];
  if (group.length < 3 || !odd) return null;
  return oddOneFrom([...group.map((word) => word.id), odd.id], grade, ctx, level);
}

export function lastQuestion(word: Word, ctx: BuildCtx): Question {
  const correct = word.syllables[word.syllables.length - 1] ?? word.word;
  const choices = textChoices(correct, ctx, word.syllables);
  const itemId = `sl:${word.id}`;
  const prompt = 'מַה הַהֲבָרָה הָאַחֲרוֹנָה?';
  return {
    id: questionId(itemId, choices),
    world: 'syllables',
    level: word.level,
    itemId,
    prompt,
    speak: [{ text: prompt, audioId: 'prompt-last' }, { text: word.word, audioId: word.id }],
    stimulus: { type: 'word', text: word.word, ...picturedStimulus(word) },
    choices,
    correctId: correct,
    choiceMode: 'text',
  };
}

const LETTER_NAMES: Record<string, string> = {
  א: 'אָלֶף', ב: 'בֵּית', ג: 'גִּימֶל', ד: 'דָּלֶת', ה: 'הֵא', ו: 'וָו', ז: 'זַיִן', ח: 'חֵית', ט: 'טֵית', י: 'יוֹד', כ: 'כַּף',
  ל: 'לָמֶד', מ: 'מֵם', נ: 'נוּן', ס: 'סָמֶךְ', ע: 'עַיִן', פ: 'פֵּא', צ: 'צָדִי', ק: 'קוֹף', ר: 'רֵישׁ', ש: 'שִׁין', ת: 'תָּו',
};
const LETTERS = Object.keys(LETTER_NAMES);
/** Letters that sound alike. A child who only hears the word cannot tell these apart, so they never compete. */
const SOUND_ALIKE = ['אעה', 'כק', 'תט', 'סש', 'חכ', 'בו'];
/** Letters that look alike: the useful wrong answers. */
const LOOK_ALIKE = ['בכפ', 'דר', 'הח', 'וזן', 'גנ', 'טמ', 'סם', 'עצ'];

function firstLetter(word: Word): string {
  return [...word.word].find((ch) => ch >= 'א' && ch <= 'ת') ?? '';
}

function soundsAlike(a: string, b: string): boolean {
  return a === b || SOUND_ALIKE.some((group) => group.includes(a) && group.includes(b));
}

function letterChoice(letter: string): Choice {
  return { id: `l:${letter}`, label: letter, speakText: LETTER_NAMES[letter] ?? letter };
}

function letterOptions(correct: string, ctx: BuildCtx): string[] {
  const look = LOOK_ALIKE.find((group) => group.includes(correct)) ?? '';
  const picked: string[] = [];
  for (const letter of [...shuffle(ctx.rng, [...look]), ...shuffle(ctx.rng, LETTERS)]) {
    if (picked.length >= 3) break;
    if (soundsAlike(letter, correct) || picked.some((item) => soundsAlike(item, letter))) continue;
    picked.push(letter);
  }
  return picked;
}

/** See a picture, hear its name, pick the letter it starts with. */
export function firstLetterQuestion(word: Word, ctx: BuildCtx): Question {
  const correct = firstLetter(word);
  const choices = shuffle(ctx.rng, [correct, ...letterOptions(correct, ctx)]).map(letterChoice);
  const itemId = `fl:${word.id}`;
  const prompt = 'בְּאֵיזוֹ אוֹת מַתְחִילָה הַמִּלָּה?';
  return {
    id: questionId(itemId, choices),
    world: 'words',
    level: word.level,
    itemId,
    prompt,
    speak: [{ text: prompt, audioId: 'prompt-first-letter' }, { text: word.word, audioId: word.id }],
    stimulus: { type: 'picture', ...picturedStimulus(word) },
    choices,
    correctId: `l:${correct}`,
    choiceMode: 'text',
  };
}

function letterPictureFrom(ids: string[], ctx: BuildCtx, level: number): Question | null {
  const found = ids.map((id) => ctx.words.find((word) => word.id === id));
  if (found.some((word) => !word)) return null;
  const items = found as Word[];
  const target = items[0]!;
  const letter = firstLetter(target);
  const choices = shuffle(ctx.rng, items).map((word) => ({ id: word.id, imageId: word.id, speakText: word.word, audioId: word.id }));
  const itemId = `lp:${ids.join('.')}`;
  const prompt = 'אֵיזוֹ תְּמוּנָה מַתְחִילָה בָּאוֹת הַזֹּאת?';
  return {
    id: questionId(itemId, choices),
    world: 'words',
    level,
    itemId,
    prompt,
    speak: [{ text: prompt, audioId: 'prompt-letter-picture' }, { text: LETTER_NAMES[letter] ?? letter }],
    stimulus: { type: 'word', text: letter },
    choices,
    correctId: target.id,
    choiceMode: 'image',
  };
}

/** See a letter, pick the picture whose name starts with it. */
export function letterPictureQuestion(target: Word, ctx: BuildCtx, level: number): Question {
  const letter = firstLetter(target);
  const pool = shuffle(ctx.rng, ctx.words.filter((word) => hasWordArt(word.id) && word.id !== target.id));
  const chosen: Word[] = [];
  for (const word of pool) {
    if (chosen.length >= 3) break;
    const start = firstLetter(word);
    if (soundsAlike(start, letter) || chosen.some((item) => soundsAlike(firstLetter(item), start))) continue;
    if (wordsConflict(word.id, target.id) || chosen.some((item) => wordsConflict(item.id, word.id))) continue;
    chosen.push(word);
  }
  return letterPictureFrom([target.id, ...chosen.map((word) => word.id)], ctx, level)!;
}

export function sentenceQuestion(item: Sentence, ctx: BuildCtx): Question {
  const choices = shuffle(ctx.rng, [
    { id: 'answer', label: item.answer, speakText: item.answer },
    ...item.wrong.map((label, index) => ({ id: `w${index}`, label, speakText: label })),
  ]);
  const itemId = `sn:${item.id}`;
  const prompt = 'אֵיזוֹ מִלָּה מַשְׁלִימָה אֶת הַמִּשְׁפָּט?';
  return {
    id: questionId(itemId, choices),
    world: 'words',
    level: item.level,
    itemId,
    prompt,
    speak: [{ text: prompt, audioId: 'prompt-sentence' }, { text: item.text.replace('___', 'מָה') }],
    stimulus: { type: 'story', text: item.text.replace('___', '_____'), expression: null, sentence: true },
    choices,
    correctId: 'answer',
    choiceMode: 'text',
  };
}

/*
 * Kindergarten letters (גַּן): recognising letters, not reading. Item ids:
 *   gl:s:<letter>:<others>   find the same letter        gl:o:<letter><odd>:<place>  which letter is different
 *   gl:h:<letter>:<others>   hear a letter, find it       gl:q:<first>:<others>       what letter comes next
 */
function letterCard(letter: string, id = `l:${letter}`): Choice {
  return { id, label: letter, speakText: LETTER_NAMES[letter] ?? letter };
}

function lookAlike(a: string, b: string): boolean {
  return LOOK_ALIKE.some((group) => group.includes(a) && group.includes(b));
}

/** Three other letters: clearly different shapes when `close` is false, a look-alike first when it is true. */
function otherLetters(target: string, ctx: BuildCtx, close: boolean): string[] {
  const near = close ? shuffle(ctx.rng, [...(LOOK_ALIKE.find((group) => group.includes(target)) ?? '')]).filter((letter) => letter !== target) : [];
  const picked: string[] = [];
  for (const letter of [...near, ...shuffle(ctx.rng, LETTERS)]) {
    if (picked.length >= 3) break;
    if (letter === target || picked.includes(letter) || soundsAlike(letter, target)) continue;
    if (!close && (lookAlike(letter, target) || picked.some((other) => lookAlike(other, letter)))) continue;
    picked.push(letter);
  }
  return picked;
}

function ganQuestion(itemId: string, level: number, prompt: string, speak: Question['speak'], stimulus: Question['stimulus'], choices: Choice[], correctId: string): Question {
  return { id: questionId(itemId, choices), world: 'words', level, itemId, prompt, speak, stimulus, choices, correctId, choiceMode: 'text' };
}

function sameLetter(target: string, others: string[], level: number, ctx: BuildCtx): Question {
  const prompt = 'מְצָא אֶת הָאוֹת הַזֹּאת';
  const choices = shuffle(ctx.rng, [target, ...others]).map((letter) => letterCard(letter));
  return ganQuestion(`gl:s:${target}:${others.join('')}`, level, prompt, [{ text: prompt }, { text: LETTER_NAMES[target] ?? target }], { type: 'word', text: target }, choices, `l:${target}`);
}

function oddLetter(same: string, odd: string, place: number, level: number): Question {
  const prompt = 'אֵיזוֹ אוֹת שׁוֹנָה?';
  const choices = [0, 1, 2, 3].map((index) => letterCard(index === place ? odd : same, `o:${index}`));
  return ganQuestion(`gl:o:${same}${odd}:${place}`, level, prompt, [{ text: prompt }], { type: 'expression', text: '' }, choices, `o:${place}`);
}

function hearLetter(target: string, others: string[], level: number, ctx: BuildCtx): Question {
  const prompt = 'אֵיפֹה הָאוֹת שֶׁשָּׁמַעְתָּ?';
  const name = LETTER_NAMES[target] ?? target;
  const choices = shuffle(ctx.rng, [target, ...others]).map((letter) => letterCard(letter));
  return ganQuestion(`gl:h:${target}:${others.join('')}`, level, prompt, [{ text: prompt }, { text: name }], { type: 'syllable', text: name, hidden: ctx.soundOn }, choices, `l:${target}`);
}

function nextLetter(first: string, others: string[], level: number, ctx: BuildCtx): Question | null {
  const start = LETTERS.indexOf(first);
  const answer = LETTERS[start + 3];
  if (start < 0 || !answer) return null;
  const shown = LETTERS.slice(start, start + 3);
  const prompt = 'מָה הָאוֹת הַבָּאָה?';
  const choices = shuffle(ctx.rng, [answer, ...others]).map((letter) => letterCard(letter));
  return ganQuestion(
    `gl:q:${first}:${others.join('')}`,
    level,
    prompt,
    [{ text: prompt }, ...shown.map((letter) => ({ text: LETTER_NAMES[letter] ?? letter }))],
    { type: 'word', text: `${shown.join(' ')} __` },
    choices,
    `l:${answer}`,
  );
}

export function ganLetterActivity(level: number, ctx: BuildCtx): Question {
  const target = LETTERS[Math.floor(ctx.rng() * LETTERS.length)]!;
  const pictured = ctx.words.filter((word) => hasWordArt(word.id) && (word.grade ?? 1) === 1 && word.level <= 3 && Boolean(LETTER_NAMES[firstLetter(word)]));
  const same = () => sameLetter(target, otherLetters(target, ctx, false), level, ctx);
  const odd = (close: boolean) => () => {
    const other = otherLetters(target, ctx, close)[0]!;
    return oddLetter(target, other, Math.floor(ctx.rng() * 4), level);
  };
  const hear = (close: boolean) => () => hearLetter(target, otherLetters(target, ctx, close), level, ctx);
  const order = () => {
    const first = LETTERS[Math.floor(ctx.rng() * (LETTERS.length - 3))]!;
    const answer = LETTERS[LETTERS.indexOf(first) + 3]!;
    return nextLetter(first, otherLetters(answer, ctx, false), level, ctx) ?? same();
  };
  const toPicture = () => letterPictureQuestion(pickFrom(pictured, ctx, ['lp:']), ctx, level);
  const fromPicture = () => retag(firstLetterQuestion(pickFrom(pictured, ctx, ['fl:']), ctx), level);
  const menu: Record<number, (() => Question)[]> = {
    1: [same],
    2: [same, odd(false)],
    3: [hear(false), same, odd(false)],
    4: [hear(true), odd(true)],
    5: [toPicture, fromPicture, hear(true)],
    6: [order, toPicture, fromPicture],
  };
  const options = menu[level] ?? menu[1]!;
  return options[Math.floor(ctx.rng() * options.length)]!();
}

/** Grade א׳ words: read and pick a picture, plus letters and picture-to-word as the steps go up. */
export function gradeOneWordActivity(level: number, ctx: BuildCtx): Question {
  const pictured = ctx.words.filter((word) => hasWordArt(word.id));
  const startsClean = (word: Word) => Boolean(LETTER_NAMES[firstLetter(word)]);
  const read = () => wordQuestion(pickFrom(nearby(pictured, level), ctx, ['w:']), ctx);
  const letter = () => retag(firstLetterQuestion(pickFrom(nearby(pictured.filter(startsClean), Math.min(level, 3)), ctx, ['fl:']), ctx), level);
  const letterPic = () => letterPictureQuestion(pickFrom(nearby(pictured.filter(startsClean), Math.min(level, 3)), ctx, ['lp:']), ctx, level);
  const pic = () => retag(pictureWordQuestion(pickFrom(nearby(pictured.filter(single), level), ctx, ['wp:1:']), 1, ctx), level);
  const sen = () => {
    const pool = sentences.filter((item) => item.grade === 1);
    const fresh = pool.filter((item) => !askedItem(ctx, 'sn:', 1, item.id));
    const from = fresh.length ? fresh : pool;
    return retag(sentenceQuestion(from[Math.floor(ctx.rng() * from.length)]!, ctx), level);
  };
  const menu: Record<number, (() => Question)[]> = {
    1: [read, read, letterPic],
    2: [read, letter, letterPic],
    3: [read, letter, pic],
    4: [read, read, pic, letter, sen],
    5: [read, pic, sen],
    6: [read, pic, sen],
  };
  const options = menu[level] ?? menu[1]!;
  return options[Math.floor(ctx.rng() * options.length)]!();
}

/** Syllable counts are only asked where every teacher would clap the same: no shva, no hidden patach. */
function clearCount(word: Word): boolean {
  return single(word) && !word.word.includes('ְ') && !/[חעה]ַ$/.test(word.word) && word.syllables.length <= 4;
}

/**
 * A last syllable makes a fair question only when changing its vowel gives a real-looking syllable:
 * not a silent ה or א ending (כָּה, פֵא), not a hidden patach (דֵּעַ), and no consonant vav inside (גְּוִין).
 */
export function cleanEnding(word: Word): boolean {
  const last = word.syllables[word.syllables.length - 1] ?? '';
  if (/[הא]$/.test(last) || /[חעה]\u05B7$/.test(last)) return false;
  const bare = last.replace(/[\u0591-\u05C7]/g, '');
  return !bare.slice(1).includes('ו') || /וּ|וֹ/.test(last);
}

/**
 * Syllables whose vowel can be swapped cleanly. A vav or yod after the first letter that is not
 * itself the vowel (וִיזְ, יָּה) turns the wrong options into look-alikes that are not real syllables.
 */
export function simpleSyllable(part: string): boolean {
  const bare = part.replace(/[\u0591-\u05C7]/g, '');
  if (bare.startsWith('ו')) return false;
  const tail = part.replace(/וּ|וֹ/g, '');
  return !/[וי]/.test(tail.replace(/[\u0591-\u05C7]/g, '').slice(1)) || bare.length <= 1;
}

const HARD_VOWELS = new Set(['shva', 'kubutz', 'shuruk', 'tsere', 'holam_male', 'hiriq_male', 'segol']);

function retag(question: Question, level: number): Question {
  return { ...question, level };
}

/**
 * Picks an item near the level that was not asked yet this round. If every item at the nearest
 * level was asked, it moves one level away, and only when all of them were asked does it repeat.
 */
function pickFresh<T extends { level: number }>(items: readonly T[], level: number, ctx: BuildCtx, asked: (item: T) => boolean): T {
  for (const delta of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5]) {
    const fresh = items.filter((item) => item.level === level + delta && !asked(item));
    if (fresh.length) return fresh[Math.floor(ctx.rng() * fresh.length)]!;
  }
  const pool = nearby(items, level);
  return pool[Math.floor(ctx.rng() * pool.length)]!;
}

/** True when this round already asked an item whose id has `key` at position `index` (op:2:<id>:a → index 2). */
function askedItem(ctx: BuildCtx, prefix: string, index: number, key: string): boolean {
  return (ctx.recent ?? []).some((itemId) => itemId.startsWith(prefix) && itemId.split(':')[index] === key);
}

export function gradeWordActivity(grade: number, level: number, ctx: BuildCtx): Question {
  const roll = ctx.rng();
  const pictured = (word: Word) => hasPicture(word) && single(word);
  const readable = (word: Word) => single(word) || grade >= 3;
  const opp = () => {
    const items = opposites.filter((item) => item.grade <= grade);
    const pair = pickFresh(items, grade === 2 ? level : Math.min(6, level + 1), ctx, (item) => askedItem(ctx, 'op:', 2, item.id));
    return retag(oppositeQuestion(pair, ctx.rng() < 0.5 ? 0 : 1, grade, ctx), level);
  };
  const plu = () => {
    // Without nikud a plural needs two wrong forms that still look wrong, so a few grade ב׳ items stay in grade ב׳.
    const readable = (item: Plural) => grade < 3 || item.wrongFull.filter(Boolean).length >= 2;
    const items = plurals.filter((item) => item.grade <= grade && readable(item));
    return retag(pluralQuestion(pickFresh(items, level, ctx, (item) => askedItem(ctx, 'pl:', 2, item.id)), grade, ctx), level);
  };
  const read = () => retag(readPictureQuestion(pickFrom(gradePool(ctx, grade, level, (word) => pictured(word) && readable(word)), ctx, [`wr:${grade}:`]), grade, ctx), level);
  const pic = () => retag(pictureWordQuestion(pickFrom(gradePool(ctx, grade, level, pictured), ctx, [`wp:${grade}:`]), grade, ctx), level);
  const odd = () => {
    const question = oddOneQuestion(grade, level, ctx);
    return question ?? read();
  };
  const sen = () => {
    // Grade ג׳ reads its own sentences, written without nikud; grade ב׳ reads the vowelled ones.
    const items = sentences.filter((item) => (grade >= 3 ? item.grade === 3 : item.grade <= grade));
    return retag(sentenceQuestion(pickFresh(items, level, ctx, (item) => askedItem(ctx, 'sn:', 1, item.id)), ctx), level);
  };
  const menu: Record<number, (() => Question)[]> =
    grade >= 3
      ? { 1: [read, sen], 2: [read, pic, sen], 3: [read, pic, opp, sen], 4: [pic, opp, plu, sen], 5: [odd, opp, plu, sen], 6: [odd, pic, opp, plu, sen] }
      : { 1: [read, sen], 2: [read, pic, sen], 3: [read, pic, plu, sen], 4: [pic, plu, opp, sen], 5: [read, plu, opp, sen, odd], 6: [pic, opp, plu, sen, odd] };
  const options = menu[level] ?? menu[1]!;
  return options[Math.floor(roll * options.length)]!();
}

export function gradeSyllableActivity(grade: number, level: number, ctx: BuildCtx): Question {
  const roll = ctx.rng();
  const pool = (filter: (word: Word) => boolean) => gradePool(ctx, grade, level, (word) => single(word) && filter(word));
  const first = () => retag(firstQuestion(pickFrom(pool((word) => simpleSyllable(word.syllables[0] ?? '')), ctx, ['sf:']), ctx), level);
  const count = () => retag(countQuestion(pickFrom(pool(clearCount), ctx, ['sd:'])), level);
  const last = () => retag(lastQuestion(pickFrom(pool((word) => word.syllables.length >= 2 && cleanEnding(word) && simpleSyllable(word.syllables[word.syllables.length - 1] ?? '')), ctx, ['sl:']), ctx), level);
  const complete = (min: number) => () => retag(completeQuestion(pickFrom(pool((word) => word.syllables.length >= min && word.syllables.every(simpleSyllable)), ctx, ['sc:']), ctx), level);
  const vowel = () => {
    const hard = ctx.syllables.filter((item: Syllable) => HARD_VOWELS.has(item.vowel));
    return retag(vowelQuestion(pickFrom(hard.length ? hard : ctx.syllables, ctx, ['sy:']), ctx), level);
  };
  const menu: Record<number, (() => Question)[]> = {
    1: [first],
    2: [first, count],
    3: [count, last],
    4: [last, complete(2)],
    5: [complete(2), vowel],
    6: [complete(3), vowel, last],
  };
  const options = menu[level] ?? menu[1]!;
  return options[Math.floor(roll * options.length)]!();
}

/** Rebuild a grade question from its item id, or null if it is not one. */
export function rebuildGradeQuestion(itemId: string, ctx: BuildCtx): Question | null {
  const parts = itemId.split(':');
  const grade = Number(parts[1]);
  const findWord = (id: string | undefined) => ctx.words.find((word) => word.id === id);
  if (parts[0] === 'wr') {
    const word = findWord(parts[2]);
    return word ? readPictureQuestion(word, grade, ctx) : null;
  }
  if (parts[0] === 'wp') {
    const word = findWord(parts[2]);
    return word ? pictureWordQuestion(word, grade, ctx) : null;
  }
  if (parts[0] === 'op') {
    const pair = opposites.find((item) => item.id === parts[2]);
    return pair ? oppositeQuestion(pair, parts[3] === '1' ? 1 : 0, grade, ctx) : null;
  }
  if (parts[0] === 'pl') {
    const item = plurals.find((entry) => entry.id === parts[2]);
    return item ? pluralQuestion(item, grade, ctx) : null;
  }
  if (parts[0] === 'oo') return oddOneFrom((parts[2] ?? '').split('.'), grade, ctx, 5);
  if (parts[0] === 'gl') {
    const [, kind, letters = '', rest = ''] = parts;
    const others = [...rest];
    if (kind === 's') return sameLetter(letters, others, 2, ctx);
    if (kind === 'h') return hearLetter(letters, others, 4, ctx);
    if (kind === 'q') return nextLetter(letters, others, 6, ctx);
    if (kind === 'o') {
      const [same = 'א', odd = 'ב'] = [...letters];
      return oddLetter(same, odd, Number(rest) || 0, 3);
    }
    return null;
  }
  if (parts[0] === 'fl') {
    const word = findWord(parts[1]);
    return word ? firstLetterQuestion(word, ctx) : null;
  }
  if (parts[0] === 'lp') return letterPictureFrom((parts[1] ?? '').split('.'), ctx, 2);
  if (parts[0] === 'sn') {
    const item = sentences.find((entry) => entry.id === parts[1]);
    return item ? sentenceQuestion(item, ctx) : null;
  }
  if (parts[0] === 'sl') {
    const word = findWord(parts[1]);
    return word ? lastQuestion(word, ctx) : null;
  }
  return null;
}
