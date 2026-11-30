import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { bloodPressureCsv, parseBloodPressure } from '../src/measurements.js';

const example = JSON.parse(readFileSync(new URL('../examples/response.json', import.meta.url)));
const expected = readFileSync(new URL('../examples/expected.csv', import.meta.url), 'utf8');

function responseWith(...measures) {
  return {
    status: 0,
    body: { measuregrps: [{ grpid: 1, date: 0, measures }] },
  };
}

test('converts the synthetic example to CSV and keeps partial readings', () => {
  assert.equal(bloodPressureCsv(example), expected);
  assert.deepEqual(parseBloodPressure(example)[1], {
    groupId: 2,
    measuredAt: '2026-01-01T01:00:00.000Z',
    systolicMmhg: '121',
    diastolicMmhg: '',
  });
});

test('scales integer values exactly for positive and negative exponents', () => {
  const [row] = parseBloodPressure(responseWith(
    { type: 9, value: 3, unit: 2 },
    { type: 10, value: -7, unit: -3 },
  ));
  assert.equal(row.diastolicMmhg, '300');
  assert.equal(row.systolicMmhg, '-0.007');
});

test('leaves systolic empty for a diastolic-only group and normalizes zero', () => {
  const [row] = parseBloodPressure(responseWith({ type: 9, value: 0, unit: -3 }));
  assert.equal(row.systolicMmhg, '');
  assert.equal(row.diastolicMmhg, '0');
});

test('emits only the header for a successful page without blood pressure groups', () => {
  assert.equal(bloodPressureCsv(responseWith({ type: 1, value: 70, unit: 0 })),
    'group_id,measured_at_utc,systolic_mmhg,diastolic_mmhg\n');
});

test('rejects API failures and invalid envelopes', () => {
  assert.throws(() => parseBloodPressure({ status: 401 }), /returned status 401/);
  assert.throws(() => parseBloodPressure(null), /status must be/);
  assert.throws(() => parseBloodPressure({ status: 0, body: {} }), /body\.measuregrps/);
});

test('rejects duplicate pressure measurements in the same group', () => {
  const measure = { type: 10, value: 120, unit: 0 };
  assert.throws(() => parseBloodPressure(responseWith(measure, measure)), /duplicate/);
});

test('rejects unsafe integer values, timestamps and exponents', () => {
  const data = responseWith({ type: 9, value: Number.MAX_SAFE_INTEGER + 1, unit: 0 });
  assert.throws(() => parseBloodPressure(data), /\.value must be/);
  data.body.measuregrps[0].measures[0].value = 1;
  data.body.measuregrps[0].measures[0].unit = 325;
  assert.throws(() => parseBloodPressure(data), /\.unit is outside/);
  data.body.measuregrps[0].measures[0].unit = -1;
  data.body.measuregrps[0].date = Number.MAX_SAFE_INTEGER;
  assert.throws(() => parseBloodPressure(data), /\.date is outside/);
});
