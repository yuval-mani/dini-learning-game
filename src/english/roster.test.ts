import assert from 'node:assert/strict';
import test from 'node:test';
import { findStudent, normalizeName, studentSaveKey } from './roster.ts';

const list = [
  { child: 'נוֹעָה', parent: 'מִיכַל' },
  { child: 'Daniel', parent: 'Ruth' },
  { child: 'אורן', parent: 'שי' },
  { child: 'Noa', parent: 'David' },
];

test('names match however they are typed', () => {
  assert.equal(normalizeName('  נוֹעָה '), normalizeName('נועה'));
  assert.equal(normalizeName('DANIEL'), 'daniel');
  assert.equal(normalizeName('אורנ'), normalizeName('אורן'));
  assert.equal(normalizeName('ג׳וני'), normalizeName("ג'וני"));
  assert.equal(normalizeName('אנה-מאיה'), normalizeName('אנה מאיה'));
});

test('a child and parent pair must match together', () => {
  assert.deepEqual(findStudent('נועה', 'מיכל', list), list[0]);
  assert.deepEqual(findStudent(' daniel', 'RUTH ', list), list[1]);
  assert.deepEqual(findStudent('אורנ', 'שי', list), list[2]);
  assert.equal(findStudent('נועה', 'רות', list), null);
  assert.equal(findStudent('Noa', 'Ruth', list), null);
  assert.equal(findStudent('', 'מיכל', list), null);
  assert.equal(findStudent('נועה', '', list), null);
});

test('each student keeps a separate save, apart from the main game', () => {
  const keys = list.map(studentSaveKey);
  assert.equal(new Set(keys).size, list.length);
  for (const key of keys) assert.notEqual(key, 'dini-save-v1');
});
