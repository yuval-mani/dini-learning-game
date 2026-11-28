import pairData from './pairs.json' with { type: 'json' };
import stickerData from './stickers.json' with { type: 'json' };
import syllableData from './syllables.json' with { type: 'json' };
import moreData from './words-more.json' with { type: 'json' };
import wordData from './words.json' with { type: 'json' };
import type { StickerDef, StickerSet } from '../engine/rewards.ts';
import type { Syllable, Word } from '../game/build.ts';

export type Opposite = { id: string; a: string; aFull: string; b: string; bFull: string; family: string; grade: number; level: number };
export type Plural = {
  id: string;
  one: string;
  oneFull: string;
  many: string;
  manyFull: string;
  wrong: string[];
  wrongFull: (string | null)[];
  grade: number;
  level: number;
};

export type Sentence = { id: string; text: string; answer: string; wrong: string[]; grade: number; level: number };

/** Every word, grade א׳ first. Each word carries its grade; the game picks by grade. */
export const words = [...(wordData as Word[]), ...(moreData as Word[])];
export const syllables = syllableData as Syllable[];
export const stickers = stickerData.stickers as StickerDef[];
export const stickerSets = stickerData.sets as StickerSet[];
export const opposites = pairData.opposites as Opposite[];
export const plurals = pairData.plurals as Plural[];
export const sentences = pairData.sentences as Sentence[];
