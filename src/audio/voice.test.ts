import assert from 'node:assert/strict';
import test from 'node:test';
import { voiceScore } from './audio.ts';

const pick = (voices: { name: string; lang: string; localService: boolean }[], lang: 'he' | 'en') =>
  [...voices].sort((a, b) => voiceScore(b, lang) - voiceScore(a, lang))[0]!.name;

test('prefers a natural woman voice for Hebrew', () => {
  const voices = [
    { name: 'Microsoft Asaf - Hebrew (Israel)', lang: 'he-IL', localService: true },
    { name: 'Microsoft Hila Online (Natural) - Hebrew (Israel)', lang: 'he-IL', localService: false },
    { name: 'Samantha', lang: 'en-US', localService: true },
  ];
  assert.equal(pick(voices, 'he'), 'Microsoft Hila Online (Natural) - Hebrew (Israel)');
  assert.equal(pick([{ name: 'Carmit (Enhanced)', lang: 'he-IL', localService: true }, { name: 'Carmit', lang: 'he-IL', localService: true }], 'he'), 'Carmit (Enhanced)');
});

test('prefers a natural woman voice in US English', () => {
  const voices = [
    { name: 'Alex', lang: 'en-US', localService: true },
    { name: 'Daniel', lang: 'en-GB', localService: true },
    { name: 'Ava (Premium)', lang: 'en-US', localService: true },
    { name: 'Carmit', lang: 'he-IL', localService: true },
  ];
  assert.equal(pick(voices, 'en'), 'Ava (Premium)');
});
