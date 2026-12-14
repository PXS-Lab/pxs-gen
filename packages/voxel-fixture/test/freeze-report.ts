import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { compilePixelCharacter } from '@pxs-gen/pixel';
import { SCHEMA_STATUS, SCHEMA_VERSION } from '@pxs-gen/protocol';

import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';
import { sampleVoxelCharacter } from '../src/index.ts';

const sha256 = (value: string | Uint8Array): string => createHash('sha256').update(value).digest('hex');

const actionId = 'greet';
const elapsedMs = 0;

const before = sha256(JSON.stringify(SHARED_BUNDLE));
const pixel = compilePixelCharacter(SHARED_BUNDLE);
const pixelFrames = pixel.frames[actionId] ?? [];
const pixelSha256 = sha256(
  JSON.stringify(
    pixelFrames.map((frame) => ({
      actionId: frame.actionId,
      frameIndex: frame.frameIndex,
      width: frame.width,
      height: frame.height,
      durationMs: frame.durationMs,
      rgbaSha256: sha256(Buffer.from(frame.rgba)),
      state: frame.state,
    })),
  ),
);
const voxel = sampleVoxelCharacter(SHARED_BUNDLE, actionId, elapsedMs);
const after = sha256(JSON.stringify(SHARED_BUNDLE));

if (before !== after) throw new Error('shared bundle hash changed across Pixel and Voxel');
if (SCHEMA_VERSION !== 'pxs-gen/1.0') throw new Error(`unexpected schema version ${SCHEMA_VERSION}`);
if (SCHEMA_STATUS !== 'stable') throw new Error(`schema is not stable: ${SCHEMA_STATUS}`);
if (pixelFrames.length === 0) throw new Error(`Pixel produced no frames for action "${actionId}"`);

const requiredDocString = "schemaVersion: 'pxs-gen/1.0'";
const docsPath = fileURLToPath(new URL('../../../docs/protocol-v1.md', import.meta.url));
const docs = readFileSync(docsPath, 'utf8');
if (!docs.includes(requiredDocString)) {
  throw new Error(`docs/protocol-v1.md is missing ${requiredDocString}`);
}

console.log(`schemaVersion: ${SCHEMA_VERSION}`);
console.log(`schemaStatus: ${SCHEMA_STATUS}`);
console.log(`actionId: ${actionId}`);
console.log(`elapsedMs: ${elapsedMs}`);
console.log(`sharedBundleSha256: ${before}`);
console.log(`pixelSha256: ${pixelSha256}`);
console.log(`voxelSha256: ${voxel.sampleSha256}`);
