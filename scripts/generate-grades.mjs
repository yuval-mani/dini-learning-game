import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { FULL_SPELLING, GRADE1_WORDS, GRADE2_WORDS, GRADE3_WORDS, OPPOSITES, PLURALS, SENTENCES } from './grade-content-source.mjs';

const here = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => JSON.parse(readFileSync(here(path), 'utf8'));
const write = (path, data) => writeFileSync(here(path), `${JSON.stringify(data, null, 2)}\n`);

const MARKS = /[֑-ׇ]/g;
const strip = (text) => text.replace(MARKS, '');

const VOWEL_OF = {
  'ְ': 'shva',
  'ֱ': 'chatafSegol',
  'ֲ': 'chatafPatach',
  'ֳ': 'chatafKamatz',
  'ִ': 'hiriq',
  'ֵ': 'tsere',
  'ֶ': 'segol',
  'ַ': 'patach',
  'ָ': 'kamatz',
  'ֹ': 'holam',
  'ֻ': 'kubutz',
};

function vowelsUsed(word) {
  const found = new Set();
  for (const ch of word) if (VOWEL_OF[ch]) found.add(VOWEL_OF[ch]);
  if (word.includes('וּ')) found.add('shuruk');
  return [...found];
}

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}

// 1. Catalog the existing bank as grade א׳ and give every word its full spelling.
const words = read('src/content/words.json').map((word) => ({
  ...word,
  grade: 1,
  full: FULL_SPELLING[word.id] ?? strip(word.word),
}));
write('src/content/words.json', words);

const syllables = read('src/content/syllables.json').map((item) => ({ ...item, grade: 1 }));
write('src/content/syllables.json', syllables);

// 2. Build the grade ב׳ and ג׳ words.
const seen = new Set(words.map((word) => word.id));
const rows = [...GRADE1_WORDS.map((row) => [1, ...row]), ...GRADE2_WORDS.map((row) => [2, ...row]), ...GRADE3_WORDS.map((row) => [3, ...row])];
const more = rows.map(([grade, id, split, full, emoji, category, art, level]) => {
  if (seen.has(id)) throw new Error(`duplicate id ${id}`);
  seen.add(id);
  const parts = split.split('|');
  const word = parts.join('');
  return {
    id,
    word,
    plain: strip(word),
    full,
    syllables: parts.map((part) => part.trim()),
    syllableCount: parts.length,
    emoji,
    category,
    level,
    grade,
    difficulty: Math.round(((level - 1) / 5) * 100) / 100,
    art,
    vowelsUsed: vowelsUsed(word),
    distractors: [],
    hardDistractors: [],
  };
});

const everyone = [...words, ...more];
for (const word of more) {
  const near = everyone
    .filter((other) => other.id !== word.id && (other.grade ?? 1) === word.grade)
    .map((other) => ({ other, gap: distance(word.full, other.full) }))
    .filter(({ gap }) => gap === 1)
    .slice(0, 3)
    .map(({ other }) => ({ id: other.id, type: 'one_letter_diff' }));
  const sameCategory = more
    .filter((other) => other.id !== word.id && other.grade === word.grade && other.category === word.category && other.emoji !== word.emoji)
    .slice(0, 3 - near.length)
    .map((other) => ({ id: other.id, type: 'same_category' }));
  word.hardDistractors = [...near, ...sameCategory];
  word.distractors = word.hardDistractors.map((item) => item.id);
}
write('src/content/words-more.json', more);

// 3. Opposites and plurals.
const opposites = OPPOSITES.map(([a, aFull, b, bFull, family, grade, level], index) => ({
  id: `op${index}`,
  a,
  aFull,
  b,
  bFull,
  family,
  grade,
  level,
}));
const plurals = PLURALS.map(([one, oneFull, many, manyFull, wrong, wrongFull, grade, level], index) => ({
  id: `pl${index}`,
  one,
  oneFull,
  many,
  manyFull,
  wrong,
  // A star marks a wrong form that reads like a real word once the marks are gone. Those stay vowelled-only.
  wrongFull: wrongFull.map((form) => (form.endsWith('*') ? null : form)),
  grade,
  level,
}));
const sentences = SENTENCES.map(([text, answer, wrong, level, grade = 2], index) => ({ id: `sn${index}`, text, answer, wrong, grade, level }));
write('src/content/pairs.json', { opposites, plurals, sentences });

// 4. Picture requests for the image agent: every word without a finished picture.
const art = new Set(read('src/content/word-art.json'));
const illustrations = read('src/content/illustrations.json');
const style =
  "Children's book illustration matching public/assets/words: soft colored pencil and light watercolor texture, warm pastel palette, " +
  'gentle shading, no hard black outlines. Objects and animals get a small cute face (two shiny black eyes, small smile, pink cheeks) ' +
  'where it suits, like the apple, book and truck. One subject only, centered, slight three-quarter view, filling about 80% of the frame. ' +
  'Transparent background, no shadow on the ground, no text or letters. 512x512 PNG.';
const prompt = (word) => `${word.art}. ${style}`;
const requests = everyone
  .filter((word) => !art.has(word.id))
  .map((word) => ({
    id: word.id,
    word: word.word,
    full: word.full,
    grade: word.grade,
    category: word.category,
    draw: word.art,
    prompt: prompt(word),
    file: `public/assets/words/${word.id}.png`,
  }));
// The two newer worlds also need a map icon, in the style of public/assets/icons/world_*.png.
for (const [id, draw] of [['world_clock', 'a round wall clock tower icon for the clock world'], ['world_english', 'an open book with the letters A B C for the English world']]) {
  const file = `public/assets/icons/${id}.png`;
  if (existsSync(here(file))) continue;
  requests.push({ id, word: '', full: '', grade: 0, category: 'icon', draw, prompt: `${draw}. ${style}`, file });
}
write('src/content/art-requests.json', { style, count: requests.length, requests });

mkdirSync(here('docs'), { recursive: true });
const lines = [
  '# תמונות שחסרות',
  '',
  'רשימה לסוכן התמונות. כל שורה היא קובץ אחד. אחרי שהקובץ נשמר בנתיב, מוסיפים את ה־id ל־`src/content/word-art.json`, ואז המשחק מציג את התמונה במקום האימוג׳י.',
  '',
  `סגנון: ${style}`,
  '',
  `סך הכול: ${requests.length}`,
  '',
  '| id | מילה | כיתה | מה לצייר | קובץ |',
  '| --- | --- | --- | --- | --- |',
  ...requests.map((item) => `| ${item.id} | ${item.word} | ${item.grade} | ${item.draw} | \`${item.file}\` |`),
  '',
];
writeFileSync(here('docs/IMAGE-REQUESTS.md'), lines.join('\n'));

console.log(`grade 1: ${words.length} words, ${syllables.length} syllables`);
console.log(`grade 2: ${more.filter((word) => word.grade === 2).length} words, grade 3: ${more.filter((word) => word.grade === 3).length} words`);
console.log(`${opposites.length} opposites, ${plurals.length} plurals, ${sentences.length} sentences, ${requests.length} pictures to draw (${illustrations.length} described already)`);
