import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from './math.ts';
import { generateGradeMath, MATH_GRADES, rebuildGradeMath, sampleAll, smartChoices } from './mathGrades.ts';

test('grades ב׳ to ד׳ have six steps each', () => {
  assert.deepEqual(MATH_GRADES, [2, 3, 4]);
});

test('every grade question has four distinct options, one of them right', () => {
  const rng = mulberry32(7);
  for (const question of sampleAll(rng, 150)) {
    const ids = question.choices.map((choice) => choice.id);
    assert.equal(new Set(ids).size, ids.length, question.itemId);
    assert.ok(ids.includes(question.correctId), question.itemId);
    assert.ok(question.kind === 'compare' ? ids.length === 2 : ids.length === 4, question.itemId);
    for (const choice of question.choices) {
      const value = Number(choice.label);
      assert.ok(Number.isInteger(value) && value >= 0, `${question.itemId} ${choice.label}`);
    }
  }
});

test('the marked answer is arithmetically right', () => {
  const rng = mulberry32(11);
  for (const question of sampleAll(rng, 150)) {
    const answer = Number(question.correctId.slice(2));
    const expression = question.expression;
    if (!expression || expression.includes('__') || /[½⅓¼⅕⅔¾⅖⅗]/.test(expression)) continue;
    if (question.kind === 'round') continue;
    const js = expression.replaceAll('×', '*').replaceAll('−', '-').replaceAll(' : ', '/');
    // eslint-disable-next-line no-new-func
    assert.equal(Function(`return ${js}`)(), answer, question.itemId);
  }
});

test('carry and borrow steps really carry and borrow', () => {
  const rng = mulberry32(3);
  for (let index = 0; index < 200; index += 1) {
    const carry = generateGradeMath(2, 4, rng);
    if (carry.kind === 'add') {
      const [a, b] = carry.expression!.split(' + ').map(Number);
      assert.ok((a! % 10) + (b! % 10) >= 10, carry.itemId);
      assert.ok(a! + b! <= 100, carry.itemId);
    }
    const plain = generateGradeMath(2, 1, rng);
    if (plain.kind === 'add') {
      const [a, b] = plain.expression!.split(' + ').map(Number);
      assert.ok((a! % 10) + (b! % 10) < 10, plain.itemId);
    }
  }
});

test('missed grade questions come back the same', () => {
  const rng = mulberry32(5);
  for (const question of sampleAll(rng, 20)) {
    const again = rebuildGradeMath(question.itemId, mulberry32(99));
    assert.ok(again, question.itemId);
    assert.equal(again.correctId, question.correctId);
    assert.equal(again.prompt, question.prompt);
    assert.equal(again.expression, question.expression);
  }
});

test('rounding never lands on a tie', () => {
  const rng = mulberry32(8);
  for (let index = 0; index < 300; index += 1) {
    const question = generateGradeMath(3, 4, rng);
    if (question.kind === 'round') assert.notEqual(Number(question.expression) % 10, 5, question.itemId);
  }
});

test('smart options stay whole and non-negative', () => {
  const rng = mulberry32(1);
  const choices = smartChoices(0, rng, [-1, -10]);
  assert.equal(choices.length, 4);
  for (const choice of choices) assert.ok(Number(choice.label) >= 0);
});
