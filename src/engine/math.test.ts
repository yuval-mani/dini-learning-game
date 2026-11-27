import assert from 'node:assert/strict';
import test from 'node:test';
import { generateMathQuestion, mulberry32, rebuildMath, type MathQuestion } from './math.ts';

const KINDS: Record<number, string[]> = {
  1: ['count', 'groups', 'sequence', 'compare'],
  2: ['add', 'sub', 'missing', 'count'],
  3: ['add', 'sub', 'missing', 'compare'],
  4: ['add', 'sub', 'sign', 'skip', 'compare'],
  5: ['add', 'sub', 'story', 'skip', 'pattern', 'missing'],
  6: ['add', 'sub', 'story', 'times', 'pattern', 'skip'],
};

function parts(question: MathQuestion): string[] {
  return question.itemId.split(':');
}

test('the same seed rebuilds the same question', () => {
  for (let level = 1; level <= 6; level += 1) {
    const left = generateMathQuestion(level, mulberry32(42));
    const right = generateMathQuestion(level, mulberry32(42));
    assert.deepEqual(left, right);
  }
});

test('every level stays inside its kind and number rules', () => {
  let correctNotFirst = false;
  for (let seed = 1; seed <= 80; seed += 1) {
    for (let level = 1; level <= 6; level += 1) {
      const question = generateMathQuestion(level, mulberry32(seed * 17 + level));
      assert.equal(question.level, level);
      assert.ok(KINDS[level]?.includes(question.kind), `${level} ${question.kind}`);
      assert.ok(question.prompt.length > 0);
      assert.ok(question.choices.some((choice) => choice.id === question.correctId));
      assert.equal(new Set(question.choices.map((choice) => choice.id)).size, question.choices.length);
      if (question.choices[0]?.id !== question.correctId) correctNotFirst = true;

      const item = parts(question);
      if (question.kind === 'count') {
        const count = Number(item[3]);
        assert.equal(question.count, count);
        assert.ok(count >= 1 && count <= 10);
        assert.equal(question.choices.length, 4);
        assert.equal(question.correctId, `n:${count}`);
      }
      if (question.kind === 'compare') {
        const left = Number(item[3]);
        const right = Number(item[4]);
        assert.ok(Math.abs(left - right) >= 2);
        assert.equal(question.choices.length, 2);
        assert.equal(question.correctId, `n:${Math.max(left, right)}`);
      }
      if (question.kind === 'groups') {
        const left = Number(item[3]);
        const right = Number(item[4]);
        assert.ok(Math.abs(left - right) >= 2);
        assert.equal(question.choices.length, 2);
        const correct = question.choices.find((choice) => choice.id === question.correctId);
        const other = question.choices.find((choice) => choice.id !== question.correctId);
        assert.ok(correct && other);
        assert.ok(Number(correct?.label) > Number(other?.label));
      }
      if (question.kind === 'add') {
        const a = Number(item[3]);
        const b = Number(item[4]);
        const sum = a + b;
        assert.ok(a >= 0 && b >= 0);
        assert.equal(question.correctId, `n:${sum}`);
        assert.equal(question.expression, `${a} + ${b}`);
        assert.ok(question.choices.length >= 3);
        if (level <= 2) assert.ok(sum >= 2 && sum <= 10);
        if (level === 3 || level === 4) assert.ok(sum >= 6 && sum <= 20);
        if (level >= 5) assert.ok(sum >= 20 && sum <= 100);
      }
      if (question.kind === 'sub') {
        const a = Number(item[3]);
        const b = Number(item[4]);
        assert.ok(b >= 1 && a >= b);
        assert.equal(question.correctId, `n:${a - b}`);
        assert.equal(question.choices.length, 4);
        if (level <= 2) assert.ok(a <= 10);
        if (level === 3 || level === 4) assert.ok(a <= 20);
        if (level >= 5) assert.ok(a <= 100);
      }
      if (question.kind === 'sign') {
        assert.equal(question.choices.length, 3);
        assert.deepEqual(question.choices.map((choice) => choice.id).sort(), ['s:eq', 's:gt', 's:lt']);
      }
      if (question.kind === 'skip') {
        const [first, second, third] = question.sequence ?? [];
        assert.ok(first != null && second != null && third != null);
        const step = second - first;
        assert.ok(step === 2 || step === 5 || step === 10);
        assert.equal(third - second, step);
        assert.equal(question.correctId, `n:${third + step}`);
      }
      if (question.kind === 'times') {
        const left = Number(item[3]);
        const right = Number(item[4]);
        assert.equal(question.correctId, `n:${left * right}`);
        assert.equal(question.expression, `${left} × ${right}`);
      }
      if (question.kind === 'missing') {
        const known = Number(item[3]);
        const total = Number(item[4]);
        assert.equal(question.correctId, `n:${total - known}`);
        assert.match(question.expression ?? '', /\+/);
        assert.ok(question.choices.length >= 3);
      }
      if (question.kind === 'sequence') {
        assert.equal(question.sequence?.length, 3);
        const [first, second, third] = question.sequence ?? [];
        assert.ok(first != null && second != null && third != null);
        const step = second - first;
        assert.equal(third - second, step);
        assert.equal(question.correctId, `n:${third + step}`);
        assert.equal(question.choices.length, 4);
      }
      if (question.kind === 'story') {
        assert.match(question.prompt.replace(/[\u0591-\u05C7]/g, ''), /דיני/);
        assert.ok(question.expression);
        assert.equal(question.choices.length, 4);
        const a = Number(item[4]);
        const b = Number(item[5]);
        const result = question.expression?.includes('−') ? a - b : a + b;
        assert.equal(question.correctId, `n:${result}`);
        assert.ok(result >= 0);
      }
    }
  }
  assert.equal(correctNotFirst, true);
});

test('a missed arithmetic fact can be rebuilt', () => {
  const original = generateMathQuestion(5, mulberry32(9));
  const again = rebuildMath(original.itemId, mulberry32(9));
  assert.ok(again);
  assert.equal(again?.correctId, original.correctId);
  assert.equal(again?.kind, original.kind);
  assert.equal(again?.expression, original.expression);
});
