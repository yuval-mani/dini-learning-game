import stickerData from './stickers.json' with { type: 'json' };
import syllableData from './syllables.json' with { type: 'json' };
import wordData from './words.json' with { type: 'json' };
import type { StickerDef } from '../engine/rewards.ts';
import type { Syllable, Word } from '../game/build.ts';

export const words = wordData as Word[];
export const syllables = syllableData as Syllable[];
export const stickers = stickerData as StickerDef[];
