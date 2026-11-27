import stickerData from './stickers.json' with { type: 'json' };
import syllableData from './syllables.json' with { type: 'json' };
import wordData from './words.json' with { type: 'json' };
import { extraWords } from './extra-words.ts';
import type { StickerDef } from '../engine/rewards.ts';
import type { Syllable, Word } from '../game/build.ts';

function withDistractors(curated: Word[], extras: Word[]): Word[] {
  const taken = new Set(curated.map((word) => word.id));
  const fresh = extras.filter((word) => !taken.has(word.id));
  const merged = [...curated, ...fresh];
  return merged.map((word) => {
    if (word.distractors.length > 0) return word;
    const same = merged.filter((item) => item.id !== word.id && item.category === word.category);
    const rest = merged.filter((item) => item.id !== word.id && item.category !== word.category);
    const picked = [...same, ...rest].slice(0, 3);
    return {
      ...word,
      distractors: picked.map((item) => item.id),
      hardDistractors: picked.map((item) => ({
        id: item.id,
        type: item.category === word.category ? 'same_category' : 'other',
      })),
    };
  });
}

export const words = withDistractors(wordData as Word[], extraWords);
export const syllables = syllableData as Syllable[];
export const stickers = stickerData as StickerDef[];
