import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDocsDemo } from './check-docs-demo.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const common = join(root, 'packages/sui-common');
const node = process.execPath;
const jest = join(common, 'node_modules/jest/bin/jest.js');
const tsc = join(root, 'node_modules/typescript/bin/tsc');
const envWithoutNodePath = { ...process.env };
delete envWithoutNodePath.NODE_PATH;

function run(command, args, options) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  return result.status ?? 1;
}

function checkRunner() {
  const missing = mkdtempSync(join(tmpdir(), 'sui-common-runner-'));
  try {
    assert.equal(run(node, ['-e', 'process.exit(0)']), 0);
    assert.equal(run(node, ['-e', 'process.exit(7)']), 7);
    assert.ok(run(join(missing, 'missing-executable'), [], { stdio: 'ignore' }) > 0);
  } finally {
    rmSync(missing, { recursive: true, force: true });
  }
  return 0;
}

function checkContract() {
  const read = (name) => readFileSync(join(common, name), 'utf8');
  const readme = read('README.md');
  const axioms = read('.axioms.md');
  const manifest = JSON.parse(read('package.json'));
  const examples = readme.match(/import \{ CodeDemo \} from '@stoked-ui\/common';/g);
  assert.equal(examples?.length, 2);
  assert.match(readme, /<CodeDemo preview=/);
  assert.match(readme, /<CodeDemo\s+codeOnly\b/);
  assert.match(axioms, /AX-COMMON-CODEDEMO: CodeDemo exposes preview and code-only modes/);
  assert.equal(manifest.name, '@stoked-ui/common');
  assert.equal(manifest.main, 'src/index.tsx');
  const dependencies = Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies });
  assert.deepEqual(dependencies.filter((name) => name.startsWith('@stoked-ui/')), []);
  return 0;
}

const commands = {
  '--common-jest': () => run(node, [jest, '--runInBand'], { cwd: common, env: envWithoutNodePath }),
  '--common-types': () =>
    run(node, [tsc, '-p', join(common, 'tsconfig.json')], { cwd: root }) ||
    run(node, [tsc, '-p', join(common, 'test/tsconfig.json')], { cwd: root }),
  '--common-runner-check': checkRunner,
  '--common-contract': checkContract,
  '--common-docs-regression': () => checkDocsDemo(root),
  '--common-original-jest': () =>
    run('pnpm', ['--filter', '@stoked-ui/common', 'test'], { cwd: root, env: envWithoutNodePath }),
  '--common-original-types': () =>
    run('pnpm', ['--filter', '@stoked-ui/common', 'typescript'], { cwd: root }),
};

export function runCommonCheck(argument) {
  return Object.hasOwn(commands, argument) ? commands[argument]() : undefined;
}
