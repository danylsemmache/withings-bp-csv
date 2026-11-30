import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const executable = fileURLToPath(new URL('../bin/withings-bp-csv.js', import.meta.url));
const example = new URL('../examples/response.json', import.meta.url);
const expected = readFileSync(new URL('../examples/expected.csv', import.meta.url), 'utf8');

function run(...args) {
  const result = spawnSync(process.execPath, [executable, ...args], { encoding: 'utf8' });
  assert.ifError(result.error);
  return result;
}

function writeTemporaryInput(t, contents) {
  const directory = mkdtempSync(join(tmpdir(), 'withings-bp-csv-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const file = join(directory, 'input.json');
  writeFileSync(file, contents);
  return file;
}

test('writes the example CSV to standard output', () => {
  const result = run(fileURLToPath(example));
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
  assert.equal(result.stdout, expected);
});

test('writes the pagination message to standard error', (t) => {
  const payload = JSON.parse(readFileSync(example, 'utf8'));
  payload.body.more = 1;
  const result = run(writeTemporaryInput(t, JSON.stringify(payload)));
  assert.equal(result.status, 0);
  assert.match(result.stderr, /more pages exist/);
  assert.equal(result.stdout, expected);
});

test('reports invalid JSON without echoing the supplied content', (t) => {
  const result = run(writeTemporaryInput(t, '{synthetic-private-input'));
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'The input file is not valid JSON.\n');
});

test('returns a usage error without a path and supports help', () => {
  assert.equal(run().status, 2);
  assert.match(run().stderr, /Usage:/);
  const result = run('--help');
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Usage:/);
});
