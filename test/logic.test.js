import test from 'node:test';
import assert from 'node:assert/strict';
import { TANKS } from '../js/data.js';
import { route, feeders, fillAt, harvest, farmer, FAMILIES } from '../js/logic.js';

test('every tank drains to Horiwila, through Udakadawala', () => {
  for (const { id } of TANKS) {
    const names = route(id).map(t => t.id);
    assert.equal(names.at(-1), 'horiwila');
    if (id !== 'udakadawala') assert.equal(names.at(-2), 'udakadawala');
  }
});

test('Udakadawala receives water from five tanks, as the survey says', () => {
  assert.equal(TANKS.length, 11);
  assert.equal(feeders('udakadawala').length, 5);
});

test('the rain starts with dry tanks and ends with all of them full', () => {
  for (const t of TANKS) {
    assert.equal(fillAt(t.id, 0), 0);
    assert.equal(fillAt(t.id, 1), 1);
    for (const up of feeders(t.id)) assert.ok(fillAt(up.id, .4) >= fillAt(t.id, .4));
  }
});

test('sharing changes who harvests, not how much is grown', () => {
  const sum = list => list.reduce((a, b) => a + b, 0);
  for (let rows = 1; rows <= FAMILIES; rows++) {
    assert.equal(sum(harvest(rows, true)), sum(harvest(rows, false)));
    assert.ok(harvest(rows, true).every(n => n === rows));
    assert.equal(harvest(rows, false).filter(Boolean).length, rows);
  }
});

test('the plots drawn on the field match the totals', () => {
  for (const shared of [true, false]) for (let wet = 1; wet <= FAMILIES; wet++) {
    const count = Array(FAMILIES).fill(0);
    for (let r = 0; r < FAMILIES; r++) for (let c = 0; c < FAMILIES; c++) {
      const f = farmer(r, c, wet, shared);
      if (f >= 0) count[f]++;
    }
    assert.deepEqual(count, harvest(wet, shared));
  }
});
