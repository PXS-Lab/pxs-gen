import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { GROUND_Y } from '@pxs-gen/protocol';

import {
  buildGuideGeometry,
  buildGuideModel,
} from '../assets/guides.js';

test('buildGuideModel and buildGuideGeometry keep exact 64x64 grid, ground line and [16,18] 32x32 guide', () => {
  assert.equal(GROUND_Y, 50);
  assert.deepEqual(buildGuideModel(), {
    gridSize: 64,
    strongEvery: 8,
    ground: { y: GROUND_Y },
    bodyGuide: { x: 16, y: 18, size: 32 },
  });
  const geometry = buildGuideGeometry();
  assert.deepEqual(geometry.frame, { x: 0, y: 0, width: 64, height: 64 });
  assert.equal(geometry.grid.vertical.length, 64);
  assert.equal(geometry.grid.horizontal.length, 64);
  for (let index = 0; index < 64; index += 1) {
    const vertical = geometry.grid.vertical[index]!;
    const horizontal = geometry.grid.horizontal[index]!;
    assert.equal(vertical.position, index);
    assert.equal(horizontal.position, index);
    assert.equal(vertical.strong, index % 8 === 0);
    assert.equal(horizontal.strong, index % 8 === 0);
  }
  assert.equal(geometry.grid.vertical.filter((line) => line.strong).length, 8);
  assert.equal(geometry.grid.horizontal.filter((line) => line.strong).length, 8);
  assert.deepEqual(geometry.ground, { y: 50 });
  assert.deepEqual(geometry.bodyGuide, { x: 16, y: 18, width: 32, height: 32 });
  assert.equal('scale' in geometry, false);
});

test('guides stay DOM-free and viewer assets stay browser-only with no network, storage or direct pixel writes', async () => {
  const [guidesSource, appSource, diagnosticsSource] = await Promise.all([
    readFile(new URL('../assets/guides.js', import.meta.url), 'utf8'),
    readFile(new URL('../assets/app.js', import.meta.url), 'utf8'),
    readFile(new URL('../assets/diagnostics.js', import.meta.url), 'utf8'),
  ]);
  for (const source of [guidesSource, appSource, diagnosticsSource]) {
    assert.ok(source.length > 0, 'source scanned');
    assert.doesNotMatch(source, /\bfrom\s+['"]node:|\brequire\(|\bimport\s*\(\s*['"]node:/);
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|\/api\//);
    assert.doesNotMatch(source, /sessionStorage|localStorage|Authorization/);
    assert.doesNotMatch(source, /\b(putImageData|createImageData|getImageData|fillRect)\b/);
  }
  assert.doesNotMatch(guidesSource, /\b(document|window)\b/);
});
