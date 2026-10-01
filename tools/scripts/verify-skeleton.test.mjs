import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const checker = fileURLToPath(new URL('./verify-skeleton.mjs', import.meta.url));
for (const missing of ['build', 'test:smoke', 'test:connectivity']) {
  test(`gate rejects missing ${missing} before installing or starting anything`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'mdex-skeleton-test-'));
    try {
      const scripts = Object.fromEntries(['build', 'test:smoke', 'test:connectivity'].map(name => [name, 'node -e "process.exit(0)"']));
      delete scripts[missing];
      writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ private: true, scripts }));
      const result = spawnSync(process.execPath, [checker, '--app', dir], { encoding: 'utf8', timeout: 10000 });
      assert.equal(result.status, 1);
      assert.match(result.stdout, new RegExp(`Required script: ${missing}`));
      assert.match(result.stderr, /SKELETON NOT VERIFIED/);
      assert.doesNotMatch(result.stdout, /Dependencies install|Starting skeleton/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
}
