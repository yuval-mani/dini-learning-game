import assert from 'node:assert/strict';
import test from 'node:test';
import { addMinutes, CLOCK_GRADES, generateClock, handAngles, label, rebuildClock, sayTime } from './clock.ts';
import { mulberry32 } from './math.ts';

test('clock grades א׳ and ב׳', () => {
  assert.deepEqual(CLOCK_GRADES, [1, 2]);
});

test('12-hour labels and wrapping past twelve', () => {
  assert.equal(label(3, 5), '3:05');
  assert.equal(label(12, 30), '12:30');
  assert.deepEqual(addMinutes(12, 30, 60), { hour: 1, minute: 30 });
  assert.deepEqual(addMinutes(11, 45, 30), { hour: 12, minute: 15 });
  assert.deepEqual(addMinutes(1, 0, -60), { hour: 12, minute: 0 });
});

test('the hour hand moves with the minutes', () => {
  assert.deepEqual(handAngles(3, 0), { hour: 90, minute: 0 });
  assert.deepEqual(handAngles(3, 30), { hour: 105, minute: 180 });
  assert.deepEqual(handAngles(12, 15), { hour: 7.5, minute: 90 });
});

test('Hebrew time words', () => {
  assert.equal(sayTime(3, 0), 'שָׁלוֹשׁ');
  assert.equal(sayTime(3, 30), 'שָׁלוֹשׁ וָחֵצִי');
  assert.equal(sayTime(3, 15), 'שָׁלוֹשׁ וָרֶבַע');
  assert.equal(sayTime(3, 45), 'רֶבַע לְאַרְבַּע');
  assert.equal(sayTime(1, 45), 'רֶבַע לִשְׁתַּיִם');
  assert.equal(sayTime(12, 45), 'רֶבַע לְאַחַת');
  assert.equal(sayTime(3, 20), 'שָׁלוֹשׁ וְעֶשְׂרִים');
  assert.equal(sayTime(3, 40), 'שָׁלוֹשׁ אַרְבָּעִים');
});

test('every clock question has four distinct 12-hour options and the right answer', () => {
  const rng = mulberry32(9);
  for (const grade of CLOCK_GRADES) {
    for (let level = 1; level <= 6; level += 1) {
      for (let round = 0; round < 200; round += 1) {
        const question = generateClock(grade, level, rng);
        const labels = question.choices.map((choice) => choice.label);
        assert.equal(labels.length, 4, question.itemId);
        assert.equal(new Set(labels).size, 4, question.itemId);
        for (const text of labels) assert.match(text, /^(1[0-2]|[1-9]):[0-5]\d$/);
        const answer = addMinutes(question.hour, question.minute, question.shift);
        assert.equal(question.correctId, `t:${label(answer.hour, answer.minute)}`, question.itemId);
        if (grade === 1 && level <= 2) assert.equal(question.minute, 0);
        if (grade === 1 && level === 3) assert.equal(question.minute, 30);
      }
    }
  }
});

test('a missed clock question comes back the same', () => {
  const rng = mulberry32(4);
  for (let index = 0; index < 100; index += 1) {
    const question = generateClock(2, 1 + (index % 6), rng);
    const again = rebuildClock(question.itemId, mulberry32(77));
    assert.equal(again?.correctId, question.correctId);
    assert.equal(again?.prompt, question.prompt);
  }
});
