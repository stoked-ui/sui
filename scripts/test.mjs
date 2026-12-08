/* eslint-disable no-console */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import chalk from 'chalk';
import { runCommonCheck } from '../packages/sui-common/test/run-checks.mjs';

/* 
This script ensures that we can use the same commands to run tests
when using pnpm as when using Yarn.
It enables to run `pnpm test` (or `pnpm t`) without any arguments, to run all tests,
or `pnpm test <test-name>` (or `pnpm t <test-name>`) to run a subset of tests in watch mode.

See https://github.com/stoked-ui/stoked-ui/pull/40430 for more context.
*/

function runLegacyTests(args, launch = spawn) {
  const command = args.length ? ['tc', ...args] : ['test:extended:no-docs'];
  if (args.length) {
    console.log('Running selected tests in watch mode...');
    console.log(
      chalk.yellow(
        'Note: run `pnpm tc` to have a better experience (and be able to pass in additional parameters).',
      ),
    );
    console.log('cmd', command);
  } else {
    console.log('Running ESLint, type checker, and unit tests (excluding docs)...');
  }
  launch('pnpm', command, {
    shell: true,
    stdio: ['inherit', 'inherit', 'inherit'],
  });
}

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--common-runner-compatibility') {
  const calls = [];
  const capture = (command, parameters, options) => calls.push([command, parameters, options]);
  runLegacyTests([], capture);
  runLegacyTests(['CalendarBooking'], capture);
  const options = { shell: true, stdio: ['inherit', 'inherit', 'inherit'] };
  assert.deepEqual(calls, [
    ['pnpm', ['test:extended:no-docs'], options],
    ['pnpm', ['tc', 'CalendarBooking'], options],
  ]);
} else {
  const commonStatus = args.length === 1 ? runCommonCheck(args[0]) : undefined;
  if (commonStatus !== undefined) {
    process.exitCode = commonStatus;
  } else {
    runLegacyTests(args);
  }
}
