#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { argv, stderr, stdout } from 'node:process';
import { bloodPressureCsv } from '../src/measurements.js';

const usage = 'Usage: withings-bp-csv <withings-response.json>\n';

async function main(args) {
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
    stdout.write(usage);
    return 0;
  }
  if (args.length !== 1) {
    stderr.write(usage);
    return 2;
  }

  let contents;
  try {
    contents = await readFile(args[0], 'utf8');
  } catch {
    stderr.write('Could not read the input file.\n');
    return 1;
  }

  let response;
  try {
    response = JSON.parse(contents);
  } catch {
    stderr.write('The input file is not valid JSON.\n');
    return 1;
  }

  let csv;
  try {
    csv = bloodPressureCsv(response);
  } catch (error) {
    stderr.write(`${error.message}\n`);
    return 1;
  }

  if (response.body.more === 1 || response.body.more === true) {
    stderr.write('The API indicates more pages exist. Only this file was converted.\n');
  }
  stdout.write(csv);
  return 0;
}

process.exitCode = await main(argv.slice(2));
