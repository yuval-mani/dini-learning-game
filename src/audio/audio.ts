let context: AudioContext | null = null;
let token = 0;
let current: HTMLAudioElement | null = null;
const missing = new Set<string>();

function audioContext(): AudioContext | null {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!context) context = new Ctx();
  return context;
}

export function unlockAudio(): void {
  const ctx = audioContext();
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  const silent = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=');
  void silent.play().catch(() => undefined);
  if ('speechSynthesis' in window) window.speechSynthesis.getVoices();
}

export function stopAudio(): void {
  token += 1;
  current?.pause();
  current = null;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

export type SpeechLang = 'he' | 'en';

/**
 * Pick the most natural voice the device has, preferring a woman's voice.
 * Devices differ: an iPad has Carmit (Hebrew) and Samantha/Ava (English), and better
 * "Enhanced" or "Premium" versions once downloaded in Settings; Edge on Windows has the
 * natural online voices (Hila, Aria, Jenny); Chrome has the Google voices.
 */
const NATURAL = /natural|neural|enhanced|premium|online|siri/i;
const WOMEN = /carmit|hila|google|samantha|ava|allison|susan|zoe|aria|jenny|michelle|karen|moira|tessa|serena|victoria|nicky|female/i;
const MEN = /asaf|avri|alex|daniel|fred|tom|guy|davis|aaron|arthur|oliver|male/i;

export function voiceScore(voice: Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>, lang: SpeechLang): number {
  const code = voice.lang.toLowerCase().replace('_', '-');
  if (!code.startsWith(lang === 'he' ? 'he' : 'en') && !(lang === 'he' && code.startsWith('iw'))) return -Infinity;
  let score = 0;
  if (NATURAL.test(voice.name)) score += 10;
  if (WOMEN.test(voice.name)) score += 5;
  if (MEN.test(voice.name)) score -= 5;
  if (lang === 'en' && code === 'en-us') score += 2;
  if (voice.localService) score += 1;
  return score;
}

function voiceFor(lang: SpeechLang): SpeechSynthesisVoice | undefined {
  if (!('speechSynthesis' in window)) return undefined;
  let best: SpeechSynthesisVoice | undefined;
  let bestScore = -Infinity;
  for (const voice of window.speechSynthesis.getVoices()) {
    const score = voiceScore(voice, lang);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}

function hebrewVoice(): SpeechSynthesisVoice | undefined {
  return voiceFor('he');
}

function speak(text: string, rate: number, mine: number, lang: SpeechLang = 'he'): Promise<void> {
  return new Promise((resolve) => {
    if (mine !== token || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'en' ? 'en-US' : 'he-IL';
    utter.rate = rate;
    utter.pitch = 1.08;
    const voice = voiceFor(lang);
    if (voice) utter.voice = voice;
    utter.onend = () => resolve();
    utter.onerror = () => resolve();
    window.speechSynthesis.speak(utter);
  });
}

function tryFile(id: string, mine: number): Promise<boolean> {
  if (missing.has(id) || mine !== token) return Promise.resolve(false);
  const url = `/assets/audio/${id}.mp3`;
  return new Promise((resolve) => {
    const audio = new Audio(url);
    current = audio;
    let opened = false;
    const fail = (remember: boolean) => {
      if (remember) missing.add(id);
      if (current === audio) current = null;
      resolve(false);
    };
    const timer = window.setTimeout(() => {
      if (!opened) {
        audio.pause();
        fail(false);
      }
    }, 700);
    audio.onplaying = () => {
      opened = true;
      window.clearTimeout(timer);
    };
    audio.onended = () => {
      if (current === audio) current = null;
      resolve(mine === token);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      fail(true);
    };
    void audio.play().catch(() => {
      window.clearTimeout(timer);
      fail(false);
    });
  });
}

export async function playSequence(parts: { text: string; audioId?: string; lang?: SpeechLang }[], rate: number): Promise<boolean> {
  const mine = ++token;
  for (const part of parts) {
    if (mine !== token) return false;
    const played = part.audioId ? await tryFile(part.audioId, mine) : false;
    if (!played) await speak(part.text, rate, mine, part.lang);
    if (mine !== token) return false;
  }
  return mine === token;
}

export function greet(rate: number): void {
  unlockAudio();
  const utter = new SpeechSynthesisUtterance('שָׁלוֹם! אֲנִי דִּינִי. בּוֹא נְשַׂחֵק.');
  utter.lang = 'he-IL';
  utter.rate = rate;
  const voice = hebrewVoice();
  if (voice) utter.voice = voice;
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  }
}

export function softMiss(): void {
  const ctx = audioContext();
  if (!ctx) return;
  [392, 330].forEach((freq, index) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const start = ctx.currentTime + index * 0.12;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.03, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.24);
  });
}

export function sparkle(): void {
  const ctx = audioContext();
  if (!ctx) return;
  [523, 659, 784].forEach((freq, index) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const start = ctx.currentTime + index * 0.08;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.04, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.24);
  });
}
