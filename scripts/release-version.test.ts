import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../', import.meta.url));

const COPIED_FILES = [
  'scripts/release-version.ts',
  'scripts/release-packages.ts',
  'package.json',
  'package-lock.json',
  '.antigravity-plugin/plugin.json',
] as const;

test('--apply bumps package.json, package-lock.json and plugin.json in lockstep', () => {
  const realPkgText = readFileSync(join(REPO_ROOT, 'package.json'), 'utf8');
  const realLockText = readFileSync(join(REPO_ROOT, 'package-lock.json'), 'utf8');
  const realPluginText = readFileSync(join(REPO_ROOT, '.antigravity-plugin/plugin.json'), 'utf8');
  const realPlugin = JSON.parse(realPluginText) as { version: string };
  const realPluginVersion = realPlugin.version;

  const tempRoot = mkdtempSync(join(tmpdir(), 'pxs-release-version-'));
  try {
    for (const file of COPIED_FILES) {
      cpSync(join(REPO_ROOT, file), join(tempRoot, file));
    }

    const result = spawnSync(
      process.execPath,
      ['scripts/release-version.ts', '--version', '0.1.0-rc.2', '--apply', '--json'],
      { cwd: tempRoot, encoding: 'utf8' },
    );
    assert.equal(result.status, 0, result.stderr);

    const pkg = JSON.parse(readFileSync(join(tempRoot, 'package.json'), 'utf8')) as { version: string };
    const lock = JSON.parse(readFileSync(join(tempRoot, 'package-lock.json'), 'utf8')) as {
      version: string;
      packages?: Record<string, { version?: string }>;
    };
    const pluginText = readFileSync(join(tempRoot, '.antigravity-plugin/plugin.json'), 'utf8');
    const plugin = JSON.parse(pluginText) as { version: string };

    assert.equal(pkg.version, '0.1.0-rc.2');
    assert.equal(lock.version, '0.1.0-rc.2');
    assert.equal(lock.packages?.['']?.version, '0.1.0-rc.2');
    assert.equal(plugin.version, '0.1.0-rc.2');
    assert.equal(
      pluginText,
      realPluginText.replace(`"version": "${realPluginVersion}"`, '"version": "0.1.0-rc.2"'),
      'plugin.json must keep its formatting and every other field intact',
    );
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }

  assert.equal(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'), realPkgText);
  assert.equal(readFileSync(join(REPO_ROOT, 'package-lock.json'), 'utf8'), realLockText);
  assert.equal(readFileSync(join(REPO_ROOT, '.antigravity-plugin/plugin.json'), 'utf8'), realPluginText);
  const realPkgAfter = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as { version: string };
  assert.equal(realPkgAfter.version, realPluginVersion);
});
