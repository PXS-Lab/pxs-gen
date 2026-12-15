import { BakedCharacterBank, bakeCharacter } from 'pxs-gen/pixel';
import { Runtime } from 'pxs-gen/runtime';
import { CharacterController, drawFrame } from 'pxs-gen/render-canvas2d';

const FIXED_DT_MS = 16;
const SEED = 42;

export function mountStarter({ canvas, scheduler, bundle }) {
  const runtime = new Runtime({ bundle, seed: SEED, fixedDtMs: FIXED_DT_MS, defaultActionId: 'idle' });
  const bank = new BakedCharacterBank(bakeCharacter(bundle, [{}]));
  const firstFrame = bank.getFrame('idle', 0);
  canvas.width = firstFrame.width;
  canvas.height = firstFrame.height;
  const context = canvas.getContext('2d');
  let framesDrawn = 0;
  const controller = new CharacterController({
    runtime,
    bank,
    scheduler,
    onFrame(_sample, frame) {
      if (frame === null) return;
      drawFrame(context, frame);
      framesDrawn += 1;
    },
  });

  runtime.request({ kind: 'action', action: 'idle' });
  // The controller's first frame has a zero delta; prime one fixed tick so frame and tick counts agree.
  runtime.advance(FIXED_DT_MS);
  controller.start();

  return {
    controller,
    runtime,
    get framesDrawn() {
      return framesDrawn;
    },
  };
}

async function runStandalone() {
  if (typeof process === 'undefined' || !process.argv[1]) return;
  // Node built-ins load only in script mode so the same module remains browser-loadable.
  const { pathToFileURL } = await import('node:url');
  const { readFile, realpath } = await import('node:fs/promises');
  if (import.meta.url !== pathToFileURL(await realpath(process.argv[1])).href) return;
  const values = new Map();
  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index += 1) {
    const flag = args[index];
    if (flag !== '--bundle' && flag !== '--ticks') throw new Error(`unknown flag: ${flag}`);
    const value = args[index + 1];
    if (value === undefined || value.startsWith('--')) throw new Error(`missing value for ${flag}`);
    values.set(flag, value);
    index += 1;
  }
  const bundlePath = values.get('--bundle');
  const ticks = Number(values.get('--ticks'));
  if (!bundlePath) throw new Error('missing required flag --bundle');
  if (!Number.isSafeInteger(ticks) || ticks <= 0) throw new Error('--ticks must be a positive safe integer');

  const bundle = JSON.parse(await readFile(bundlePath, 'utf8'));
  let putImageDataCalls = 0;
  const context = {
    createImageData(width, height) {
      return { width, height, data: new Uint8ClampedArray(width * height * 4) };
    },
    putImageData() {
      putImageDataCalls += 1;
    },
    clearRect() {},
  };
  const canvas = { width: 0, height: 0, getContext: () => context };
  let nextHandle = 1;
  const pending = new Map();
  const scheduler = {
    requestAnimationFrame(callback) {
      const handle = nextHandle;
      nextHandle += 1;
      pending.set(handle, callback);
      return handle;
    },
    cancelAnimationFrame(handle) {
      pending.delete(handle);
    },
  };

  const mounted = mountStarter({ canvas, scheduler, bundle });
  for (let frame = 0; frame < ticks; frame += 1) {
    const next = pending.entries().next().value;
    if (!next) throw new Error('animation scheduler stopped before the requested frame count');
    pending.delete(next[0]);
    next[1]((frame + 1) * FIXED_DT_MS);
  }
  mounted.controller.stop();
  const snapshot = mounted.runtime.snapshot();
  process.stdout.write(`${JSON.stringify({
    framesDrawn: mounted.framesDrawn,
    putImageDataCalls,
    tick: snapshot.tick,
    eventHash: snapshot.eventHash,
  })}\n`);
}

runStandalone().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
