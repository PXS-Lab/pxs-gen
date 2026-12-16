// The static import map resolves pxs-gen/* in the page; Node tests resolve the workspace packages.
const pixelCore = await import('@pxs-gen/pixel').catch(() => import('pxs-gen/pixel'));
const renderCore = await import('@pxs-gen/render-canvas2d').catch(() => import('pxs-gen/render-canvas2d'));
const { compileV2Bundle } = pixelCore;
const { drawFrame } = renderCore;

const FRAME_SIZE = 64;

export const COMPARE_MODES = Object.freeze(['onion-skin', 'side-by-side']);

export function buildWhiteboxCharacter(bundle) {
  return compileV2Bundle(bundle, { hideEquipment: true }).character;
}

export function comparisonCanvasSize(mode) {
  if (mode === 'onion-skin') return { width: FRAME_SIZE, height: FRAME_SIZE };
  if (mode === 'side-by-side') return { width: FRAME_SIZE * 2, height: FRAME_SIZE };
  throw new RangeError(`Unknown comparison mode: ${mode}`);
}

export function drawComparison(ctx, { mode = 'onion-skin', currentFrame, baseFrame } = {}) {
  if (!ctx) throw new TypeError('A 2D drawing context is required');
  if (!currentFrame || !baseFrame) {
    throw new TypeError('Comparison requires both currentFrame and baseFrame');
  }
  if (
    currentFrame.width !== FRAME_SIZE || currentFrame.height !== FRAME_SIZE
    || baseFrame.width !== FRAME_SIZE || baseFrame.height !== FRAME_SIZE
  ) {
    throw new RangeError('Comparison frames must be 64x64');
  }
  const { width } = comparisonCanvasSize(mode);
  if (mode === 'onion-skin') {
    ctx.globalAlpha = 0.5;
    drawFrame(ctx, baseFrame, { x: 0, y: 0 });
    ctx.globalAlpha = 1;
    drawFrame(ctx, currentFrame, { x: 0, y: 0 });
    return;
  }
  ctx.globalAlpha = 1;
  drawFrame(ctx, currentFrame, { x: 0, y: 0 });
  drawFrame(ctx, baseFrame, { x: width - FRAME_SIZE, y: 0 });
}
