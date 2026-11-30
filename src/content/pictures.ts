import wordArtIds from './word-art.json' with { type: 'json' };

/** Words whose picture is unclear or shows a different object. Kept on disk for a later redraw. */
export const PICTURE_BLOCKED = new Set([
  'daf',
  'ima',
  'pita',
  'barvaz',
  'gag',
  'gdi',
  'kadur',
  'kapit',
  'yam',
]);

/** Never show both of these in one picture question. */
export const CONFUSABLE_PAIRS: readonly (readonly [string, string])[] = [
  ['ez', 'gdi'],
  // Words added with the content boost whose drawings sit close to an older one.
  ['gur', 'kelev'],
  ['shoko', 'chalav'],
  ['orev', 'tsipor'],
  ['rosh', 'panim'],
  ['tmuna', 'misgeret'],
  ['gir', 'iparon'],
  ['gina', 'perach'],
  ['oren', 'ets'],
  ['dekel', 'ets'],
  ['melon', 'avatiach'],
  ['klementina', 'tapuz'],
  ['chema', 'gvina'],
  ['achot', 'ima'],
  ['gananet', 'mora'],
  ['chaver', 'talmid'],
  ['shazif', 'duvdevan'],
  // Second batch of drawings: pairs that look alike at a glance.
  ['smicha', 'magevet'],
  ['machberet', 'sefer'],
  ['machshev', 'televizya'],
  ['pe', 'shinayim'],
  ['shoter', 'chayal'],
  ['tinok', 'yeled'],
  ['kaf', 'kapit'],
  ['kad', 'kankan'],
  ['barvaz', 'efroach'],
  ['mayim', 'yam'],
  ['magash', 'tsalachat'],
  ['bayit', 'gag'],
  ['zeev', 'kelev'],
  ['lechem', 'chala'],
  ['lechem', 'pita'],
  ['chala', 'pita'],
  ['chamanit', 'perach'],
  ['naal', 'sandal'],
  ['naal', 'magaf'],
  ['etsba', 'yad'],
  ['anan', 'geshem'],
  ['tsipor', 'chasida'],
  ['tsipor', 'yanshuf'],
  ['yatush', 'zvuv'],
  ['mechonit', 'masait'],
  ['safam', 'zakan'],
  ['shual', 'kelev'],
  // Found when checking every picture by eye: these look alike, or one picture fits both words.
  ['aba', 'saba'],
  ['achbar', 'arnav'],
  ['afarsek', 'tapuach'],
  ['par', 'para'],
  ['sus', 'chamor'],
  ['kos', 'mayim'],
  ['kos', 'chalav'],
  ['mayim', 'chalav'],
  ['keter', 'melech'],
  ['keter', 'malka'],
  ['letaa', 'tanin'],
  ['oniya', 'sira'],
  ['tik', 'tarmil'],
  ['yad', 'kfafa'],
  ['dolfin', 'karish'],
  ['dolfin', 'livyatan'],
  ['karish', 'livyatan'],
  ['tsalachat', 'shemesh'],
];

export const WORD_ART_IDS = wordArtIds as readonly string[];
const WORD_ART = new Set(WORD_ART_IDS);

export function hasWordArt(id: string): boolean {
  return WORD_ART.has(id) && !PICTURE_BLOCKED.has(id);
}

export function wordsConflict(a: string, b: string): boolean {
  return CONFUSABLE_PAIRS.some(([left, right]) => (left === a && right === b) || (left === b && right === a));
}
