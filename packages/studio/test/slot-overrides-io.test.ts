import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { emptySlotOverrides } from '@pxs-gen/pipeline';
import { MAX_RIG_BYTES } from '../src/rig-source.ts';
import {
  MAX_SINGLE_SLOTS_BYTES,
  MAX_SLOTS_STORE_BYTES,
  readSlotsFileOverrides,
  resolveWorkspaceSafeTarget,
  sha256Hex,
  writeRigSlotOverrides,
  writeSlotsFileOverrides,
} from '../src/slot-overrides-io.ts';

function makeRigFixture(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 'pxs-rig-character/1',
    id: 'test_hero',
    profile: 'side_chibi_64',
    cell: 64,
    viewport: { width: 64, height: 64, baseOffsetY: 0 },
    actions: { idle: { id: 'idle' }, walk: { id: 'walk' } },
    weapons: { sword: { id: 'sword' } },
    hats: { helm: { id: 'helm' } },
    ...extra,
  };
}

function makeTempWs(): { ws: string; outside: string; cleanup: () => void } {
  const ws = mkdtempSync(join(tmpdir(), 'pxs-ov-ws-'));
  const outside = mkdtempSync(join(tmpdir(), 'pxs-ov-out-'));
  return {
    ws,
    outside,
    cleanup: () => {
      rmSync(ws, { recursive: true, force: true });
      rmSync(outside, { recursive: true, force: true });
    },
  };
}

test('writeRigSlotOverrides writes validated overrides and enforces expectedSha256 optimistic concurrency', () => {
  const { ws, cleanup } = makeTempWs();
  try {
    const rigPath = join(ws, 'hero.pxsrig');
    const initialText = JSON.stringify(makeRigFixture());
    writeFileSync(rigPath, initialText, 'utf8');
    const initialSha = sha256Hex(Buffer.from(initialText, 'utf8'));

    const overrides = {
      schemaVersion: 'pxs-slot-overrides/1',
      slots: { headgear: { all: { offset: { x: 1, y: -2 } } } },
      items: { sword: { all: { offset: { x: 3, y: 1 }, layer: 'back' } } },
      vfx: { idle: [{ vfxId: 'vfx_spark', layer: 'front', triggerFrame: 0, anchor: 'center', offset: { x: 2, y: -1 } }] },
    };

    const stale = writeRigSlotOverrides({
      workspaceRoot: ws,
      path: 'hero.pxsrig',
      overrides,
      expectedSha256: '0'.repeat(64),
    });
    assert.equal(stale.ok, false);
    if (!stale.ok) {
      assert.equal(stale.code, 'CONFLICT');
      assert.equal(stale.currentSha256, initialSha);
    }
    assert.equal(readFileSync(rigPath, 'utf8'), initialText, 'CONFLICT must not mutate disk');

    const badSha = writeRigSlotOverrides({
      workspaceRoot: ws,
      path: 'hero.pxsrig',
      overrides,
      expectedSha256: 'not-a-sha',
    });
    assert.equal(badSha.ok, false);
    if (!badSha.ok) assert.equal(badSha.code, 'INVALID_INPUT');

    const ok = writeRigSlotOverrides({
      workspaceRoot: ws,
      path: 'hero.pxsrig',
      overrides,
      expectedSha256: initialSha,
    });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.target, 'rig');
      assert.equal(ok.path, 'hero.pxsrig');
      const diskBytes = readFileSync(rigPath);
      assert.equal(ok.bytes, diskBytes.byteLength);
      assert.equal(ok.sha256, sha256Hex(diskBytes));
      assert.notEqual(ok.sha256, initialSha);
      const parsed = JSON.parse(diskBytes.toString('utf8')) as { slotOverrides?: unknown };
      assert.deepEqual(parsed.slotOverrides, overrides);
    }
  } finally {
    cleanup();
  }
});

test('writeSlotsFileOverrides and readSlotsFileOverrides support single-rig files and multi-rig stores', () => {
  const { ws, cleanup } = makeTempWs();
  try {
    const singleFile = join(ws, 'slots.json');
    assert.deepEqual(readSlotsFileOverrides(singleFile), emptySlotOverrides(), 'missing file returns emptySlotOverrides');

    const ovA = {
      schemaVersion: 'pxs-slot-overrides/1',
      slots: { weapon: { all: { offset: { x: 2, y: -3 } } } },
    };
    const ovB = {
      schemaVersion: 'pxs-slot-overrides/1',
      slots: { headgear: { all: { offset: { x: -1, y: 4 } } } },
    };

    const singleWrite = writeSlotsFileOverrides({ workspaceRoot: ws, path: 'slots.json', overrides: ovA });
    assert.equal(singleWrite.ok, true);
    assert.deepEqual(readSlotsFileOverrides(singleFile), ovA);
    assert.deepEqual(readSlotsFileOverrides(singleFile, 'hero_a'), emptySlotOverrides(), 'single-rig file yields empty for rigId read');

    // Stale expectedSha256 on slots_file returns CONFLICT without overwriting.
    if (singleWrite.ok) {
      const conflict = writeSlotsFileOverrides({
        workspaceRoot: ws,
        path: 'slots.json',
        overrides: ovB,
        expectedSha256: 'f'.repeat(64),
      });
      assert.equal(conflict.ok, false);
      if (!conflict.ok) {
        assert.equal(conflict.code, 'CONFLICT');
        assert.equal(conflict.currentSha256, singleWrite.sha256);
      }
      assert.deepEqual(readSlotsFileOverrides(singleFile), ovA);
    }

    // Missing file with expectedSha256 returns CONFLICT.
    const missingConflict = writeSlotsFileOverrides({
      workspaceRoot: ws,
      path: 'missing-slots.json',
      overrides: ovA,
      expectedSha256: 'a'.repeat(64),
    });
    assert.equal(missingConflict.ok, false);
    if (!missingConflict.ok) assert.equal(missingConflict.code, 'CONFLICT');

    // Multi-rig store read/write round-trip.
    const storePath = join(ws, 'store.json');
    const writeA = writeSlotsFileOverrides({ workspaceRoot: ws, path: 'store.json', rigId: 'hero_a', overrides: ovA });
    assert.equal(writeA.ok, true);
    assert.equal(writeA.ok && writeA.rigId, 'hero_a');

    const writeB = writeSlotsFileOverrides({
      workspaceRoot: ws,
      path: 'store.json',
      rigId: 'hero_b',
      overrides: ovB,
      expectedSha256: writeA.ok ? writeA.sha256 : undefined,
    });
    assert.equal(writeB.ok, true);
    assert.deepEqual(readSlotsFileOverrides(storePath, 'hero_a'), ovA);
    assert.deepEqual(readSlotsFileOverrides(storePath, 'hero_b'), ovB);
    assert.deepEqual(readSlotsFileOverrides(storePath, 'hero_c'), emptySlotOverrides());

    const storeJson = JSON.parse(readFileSync(storePath, 'utf8')) as { schemaVersion: string; rigs: Record<string, unknown> };
    assert.equal(storeJson.schemaVersion, 'pxs-slot-overrides-store/1');
    assert.deepEqual(Object.keys(storeJson.rigs).sort(), ['hero_a', 'hero_b']);

    // Reserved/invalid rigId rejected.
    for (const badId of ['__proto__', 'constructor', 'prototype', 'Hero-Bad', '']) {
      const res = writeSlotsFileOverrides({ workspaceRoot: ws, path: 'store.json', rigId: badId, overrides: ovA });
      assert.equal(res.ok, false, `rigId "${badId}" must be rejected`);
      assert.throws(() => readSlotsFileOverrides(storePath, badId));
    }
  } finally {
    cleanup();
  }
});

test('slot-overrides-io rejects traversal, absolute, NUL, builtin:, and target/ancestor symlinks', () => {
  const { ws, outside, cleanup } = makeTempWs();
  try {
    const outsideRig = join(outside, 'escape.pxsrig');
    writeFileSync(outsideRig, JSON.stringify(makeRigFixture()), 'utf8');
    symlinkSync(outsideRig, join(ws, 'link.pxsrig'));
    symlinkSync(outside, join(ws, 'link-dir'));

    const outsideSlots = join(outside, 'slots.json');
    writeFileSync(outsideSlots, JSON.stringify(emptySlotOverrides()), 'utf8');
    symlinkSync(outsideSlots, join(ws, 'link-slots.json'));

    for (const bad of ['', '   ', '../out.pxsrig', 'a/../../out.pxsrig', '/etc/passwd.json', outsideRig, 'hero\0.pxsrig']) {
      const r = resolveWorkspaceSafeTarget(ws, bad);
      assert.equal(r.ok, false, `path "${bad}" must be rejected`);
    }

    const builtin = writeRigSlotOverrides({
      workspaceRoot: ws,
      path: 'builtin:side_chibi_64_mvp',
      overrides: emptySlotOverrides(),
    });
    assert.equal(builtin.ok, false);
    if (!builtin.ok) assert.equal(builtin.code, 'INVALID_INPUT');

    const targetLink = writeRigSlotOverrides({ workspaceRoot: ws, path: 'link.pxsrig', overrides: emptySlotOverrides() });
    assert.equal(targetLink.ok, false);
    if (!targetLink.ok) assert.equal(targetLink.code, 'SYMLINK_ESCAPE');

    const ancestorLink = writeRigSlotOverrides({ workspaceRoot: ws, path: 'link-dir/escape.pxsrig', overrides: emptySlotOverrides() });
    assert.equal(ancestorLink.ok, false);
    if (!ancestorLink.ok) assert.equal(ancestorLink.code, 'SYMLINK_ESCAPE');

    const slotTargetLink = writeSlotsFileOverrides({ workspaceRoot: ws, path: 'link-slots.json', overrides: emptySlotOverrides() });
    assert.equal(slotTargetLink.ok, false);
    if (!slotTargetLink.ok) assert.equal(slotTargetLink.code, 'SYMLINK_ESCAPE');

    const slotAncestorLink = writeSlotsFileOverrides({ workspaceRoot: ws, path: 'link-dir/slots.json', overrides: emptySlotOverrides() });
    assert.equal(slotAncestorLink.ok, false);
    if (!slotAncestorLink.ok) assert.equal(slotAncestorLink.code, 'SYMLINK_ESCAPE');

    assert.throws(() => readSlotsFileOverrides(join(ws, 'link-slots.json')));
    assert.deepEqual(JSON.parse(readFileSync(outsideRig, 'utf8')).slotOverrides, undefined);
  } finally {
    cleanup();
  }
});

test('slot-overrides-io rejects invalid SlotOverrides schemas and enforces size caps', () => {
  const { ws, cleanup } = makeTempWs();
  try {
    mkdirSync(join(ws, 'rigs'), { recursive: true });
    writeFileSync(join(ws, 'rigs', 'hero.pxsrig'), JSON.stringify(makeRigFixture()), 'utf8');

    const badSchema = writeRigSlotOverrides({
      workspaceRoot: ws,
      path: 'rigs/hero.pxsrig',
      overrides: { schemaVersion: 'wrong/1', slots: {} },
    });
    assert.equal(badSchema.ok, false);
    if (!badSchema.ok) assert.equal(badSchema.code, 'SLOTS_INVALID');

    const outOfRange = writeRigSlotOverrides({
      workspaceRoot: ws,
      path: 'rigs/hero.pxsrig',
      overrides: { schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { all: { offset: { x: 999 } } } } },
    });
    assert.equal(outOfRange.ok, false);
    if (!outOfRange.ok) assert.equal(outOfRange.code, 'SLOTS_INVALID');

    const unknownItem = writeRigSlotOverrides({
      workspaceRoot: ws,
      path: 'rigs/hero.pxsrig',
      overrides: { schemaVersion: 'pxs-slot-overrides/1', slots: {}, items: { nonexistent: { all: { layer: 'back' } } } },
    });
    assert.equal(unknownItem.ok, false);
    if (!unknownItem.ok) assert.equal(unknownItem.code, 'SLOTS_INVALID');

    const unknownAction = writeRigSlotOverrides({
      workspaceRoot: ws,
      path: 'rigs/hero.pxsrig',
      overrides: { schemaVersion: 'pxs-slot-overrides/1', slots: {}, vfx: { bogus: [{ vfxId: 'fx', layer: 'front', triggerFrame: 0 }] } },
    });
    assert.equal(unknownAction.ok, false);
    if (!unknownAction.ok) assert.equal(unknownAction.code, 'SLOTS_INVALID');

    // Size caps: single-rig slots (64 KiB), multi-rig store (1 MiB), rig bundle (10 MiB).
    const bigSingle = writeSlotsFileOverrides({
      workspaceRoot: ws,
      path: 'huge-single.json',
      overrides: {
        schemaVersion: 'pxs-slot-overrides/1',
        slots: {},
        vfx: {
          idle: Array.from({ length: 1200 }, (_, i) => ({
            vfxId: `vfx_${i}_${'x'.repeat(40)}`,
            layer: 'front',
            triggerFrame: 0,
            anchor: 'center',
          })),
        },
      },
    });
    assert.equal(bigSingle.ok, false);
    if (!bigSingle.ok) assert.equal(bigSingle.code, 'TOO_LARGE');

    writeFileSync(join(ws, 'existing-big-single.json'), Buffer.alloc(MAX_SINGLE_SLOTS_BYTES + 1, 0x20));
    assert.throws(() => readSlotsFileOverrides(join(ws, 'existing-big-single.json')), { code: 'TOO_LARGE' });

    writeFileSync(join(ws, 'existing-big-store.json'), Buffer.alloc(MAX_SLOTS_STORE_BYTES + 1, 0x20));
    assert.throws(() => readSlotsFileOverrides(join(ws, 'existing-big-store.json'), 'hero_a'), { code: 'TOO_LARGE' });
    const storeTooBig = writeSlotsFileOverrides({
      workspaceRoot: ws,
      path: 'existing-big-store.json',
      rigId: 'hero_a',
      overrides: emptySlotOverrides(),
    });
    assert.equal(storeTooBig.ok, false);
    if (!storeTooBig.ok) assert.equal(storeTooBig.code, 'TOO_LARGE');

    writeFileSync(join(ws, 'huge-rig.pxsrig'), Buffer.alloc(MAX_RIG_BYTES + 1, 0x20));
    const rigTooBig = writeRigSlotOverrides({
      workspaceRoot: ws,
      path: 'huge-rig.pxsrig',
      overrides: emptySlotOverrides(),
    });
    assert.equal(rigTooBig.ok, false);
    if (!rigTooBig.ok) assert.equal(rigTooBig.code, 'TOO_LARGE');
  } finally {
    cleanup();
  }
});

test('slot-overrides-io replaces files atomically with zero leftover temp files and refuses rigId overwrite of single-rig file', () => {
  const { ws, cleanup } = makeTempWs();
  try {
    const slotsPath = join(ws, 'single.json');
    const ov = {
      schemaVersion: 'pxs-slot-overrides/1',
      slots: { headgear: { all: { offset: { x: 1, y: 2 } } } },
    };
    const w1 = writeSlotsFileOverrides({ workspaceRoot: ws, path: 'single.json', overrides: ov });
    assert.equal(w1.ok, true);
    const ino1 = statSync(slotsPath).ino;
    assert.deepEqual(readdirSync(ws).filter((f) => f.endsWith('.tmp')), []);

    const beforeText = readFileSync(slotsPath, 'utf8');
    const refuseOverwrite = writeSlotsFileOverrides({
      workspaceRoot: ws,
      path: 'single.json',
      rigId: 'hero_a',
      overrides: { schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { all: { offset: { x: 5 } } } } },
    });
    assert.equal(refuseOverwrite.ok, false);
    if (!refuseOverwrite.ok) {
      assert.equal(refuseOverwrite.code, 'INVALID_SCHEMA');
      assert.match(refuseOverwrite.message, /cannot write rigId entry into a single-rig pxs-slot-overrides\/1 file/);
    }
    assert.equal(readFileSync(slotsPath, 'utf8'), beforeText, 'single-rig file must remain untouched');
    assert.deepEqual(readdirSync(ws).filter((f) => f.endsWith('.tmp')), []);

    const conflict = writeSlotsFileOverrides({
      workspaceRoot: ws,
      path: 'single.json',
      overrides: { schemaVersion: 'pxs-slot-overrides/1', slots: {} },
      expectedSha256: 'b'.repeat(64),
    });
    assert.equal(conflict.ok, false);
    if (!conflict.ok) assert.equal(conflict.code, 'CONFLICT');
    assert.equal(readFileSync(slotsPath, 'utf8'), beforeText);
    assert.deepEqual(readdirSync(ws).filter((f) => f.endsWith('.tmp')), []);

    const w2 = writeSlotsFileOverrides({
      workspaceRoot: ws,
      path: 'single.json',
      overrides: { schemaVersion: 'pxs-slot-overrides/1', slots: { headgear: { all: { offset: { x: 3, y: 4 } } } } },
      expectedSha256: w1.ok ? w1.sha256 : undefined,
    });
    assert.equal(w2.ok, true);
    const ino2 = statSync(slotsPath).ino;
    assert.notEqual(ino2, ino1, 'atomic renameSync must replace the target inode');
    assert.deepEqual(readdirSync(ws).filter((f) => f.endsWith('.tmp')), []);
  } finally {
    cleanup();
  }
});
