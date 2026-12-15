import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { CharacterBundle } from '@pxs-gen/protocol';
import { canonicalStringify } from '@pxs-gen/protocol';
import { auditBundleCraft, auditCraft, craftFrameFromRgba, craftFramesFromBundle } from '@pxs-gen/craft';
import { decodePng, encodePng } from '@pxs-gen/workspace';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const STARTER_ROOT = join(REPO_ROOT, 'fixtures/starter-humanoid');
const STARLIGHT_SINGLE = join(REPO_ROOT, 'docs/assets/sample-starlight-scout-single.png');
const STARLIGHT_INSPECT = join(REPO_ROOT, 'docs/assets/sample-starlight-scout-inspect.png');

function readStarterBundle(): CharacterBundle {
  const character = JSON.parse(readFileSync(join(STARTER_ROOT, 'character.json'), 'utf8')) as Record<string, unknown>;
  const parts: Record<string, unknown> = {};
  const partsDir = join(STARTER_ROOT, 'parts');
  for (const file of readdirSync(partsDir).sort()) {
    if (!file.endsWith('.json')) continue;
    parts[file.slice(0, -5)] = JSON.parse(readFileSync(join(partsDir, file), 'utf8'));
  }
  return { ...character, parts } as unknown as CharacterBundle;
}

function main(): void {
  const args = process.argv.slice(2);
  let researchArg: string | undefined;
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--research') {
      researchArg = args[index + 1];
      index += 1;
    }
  }
  if (!researchArg) {
    throw new Error('Usage: node scripts/aesthetic-poc/measure-baselines.ts --research <dir>');
  }

  const researchDir = resolve(researchArg);
  const baselineDir = join(researchDir, 'baseline');
  mkdirSync(baselineDir, { recursive: true });

  const bundle = readStarterBundle();
  const starterAudit = auditBundleCraft(bundle);
  const starterFrames = craftFramesFromBundle(bundle);
  const idleAction = starterFrames.find((action) => action.actionId === 'idle') ?? starterFrames[0];
  if (!idleAction || idleAction.frames.length === 0) {
    throw new Error('starter-humanoid compiled no frames');
  }
  const starterFrame = idleAction.frames[0];
  const starterPng = encodePng(starterFrame.width, starterFrame.height, starterFrame.rgba);
  writeFileSync(join(baselineDir, 'starter-humanoid.png'), starterPng);
  writeFileSync(join(baselineDir, 'starter-humanoid.metrics.json'), canonicalStringify(starterAudit));

  const single = decodePng(new Uint8Array(readFileSync(STARLIGHT_SINGLE)));
  const inspect = decodePng(new Uint8Array(readFileSync(STARLIGHT_INSPECT)));
  const singleAudit = auditCraft([craftFrameFromRgba(single.width, single.height, single.rgba)]);
  const inspectAudit = auditCraft([craftFrameFromRgba(inspect.width, inspect.height, inspect.rgba)]);
  const starlightPng = encodePng(single.width, single.height, single.rgba);
  writeFileSync(join(baselineDir, 'starlight-scout.png'), starlightPng);
  const starlightReport = {
    schema: 'pxs-gen/craft-baseline/1',
    images: {
      single: {
        path: 'docs/assets/sample-starlight-scout-single.png',
        width: single.width,
        height: single.height,
        audit: singleAudit,
      },
      inspect: {
        path: 'docs/assets/sample-starlight-scout-inspect.png',
        width: inspect.width,
        height: inspect.height,
        audit: inspectAudit,
      },
    },
  };
  writeFileSync(join(baselineDir, 'starlight-scout.metrics.json'), canonicalStringify(starlightReport));

  const files = [
    join(baselineDir, 'starter-humanoid.png'),
    join(baselineDir, 'starter-humanoid.metrics.json'),
    join(baselineDir, 'starlight-scout.png'),
    join(baselineDir, 'starlight-scout.metrics.json'),
  ];
  for (const file of files) {
    const hash = createHash('sha256').update(readFileSync(file)).digest('hex');
    console.log(`${hash}  ${relative(researchDir, file)}`);
  }
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
