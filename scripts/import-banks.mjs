import { readFileSync, writeFileSync } from 'node:fs';

const upload = '/home/ubuntu/.cursor/projects/agent-repos-tmp-af76f3311ae459a1/uploads';
const wordsIn = JSON.parse(readFileSync(`${upload}/word_bank_d2e3.json`, 'utf8')).words;
const syllablesIn = JSON.parse(readFileSync(`${upload}/syllables_0c48.json`, 'utf8')).syllables;
const previous = JSON.parse(readFileSync(new URL('../src/content/words.json', import.meta.url), 'utf8'));
const emojiById = new Map(previous.map((word) => [word.id, word.emoji]));

const categoryEmoji = {
  animals: '🐾',
  food: '🍎',
  nature: '🌿',
  home: '🏠',
  objects: '📦',
  people: '🧒',
  body: '✋',
  vehicles: '🚗',
  kitchen: '🍳',
  school: '📚',
  clothes: '👕',
  toys: '🎈',
  places: '🗺️',
  tools: '🔧',
  house: '🏡',
  music: '🎵',
};

const words = wordsIn.map((word) => ({
  id: word.id,
  word: word.word_niqqud,
  plain: word.word_plain,
  syllables: word.syllables,
  syllableCount: word.syllable_count,
  emoji: emojiById.get(word.id) ?? categoryEmoji[word.category] ?? '✨',
  category: word.category,
  level: word.level,
  difficulty: word.difficulty_score,
  art: word.english_gloss,
  vowelsUsed: word.vowels_used,
  distractors: word.hard_distractors.map((item) => item.id),
  hardDistractors: word.hard_distractors,
}));

const syllables = syllablesIn.map((item) => ({
  id: item.id,
  text: item.text,
  level: item.stage,
  stage: item.stage,
  consonant: item.letter,
  letter: item.letter,
  vowel: item.vowel,
  vowelSound: item.sound_id,
  soundId: item.sound_id,
  onset: item.letter,
  homophoneGroup: item.sound_id,
  homophones: item.homophones,
  difficulty: item.stage / 5,
}));

writeFileSync(new URL('../src/content/words.json', import.meta.url), `${JSON.stringify(words, null, 2)}\n`);
writeFileSync(new URL('../src/content/syllables.json', import.meta.url), `${JSON.stringify(syllables, null, 2)}\n`);
console.log(`imported ${words.length} words and ${syllables.length} syllables`);
