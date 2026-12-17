// The static import map resolves pxs-gen/* in the page; Node tests resolve the workspace packages.
const pixelCore = await import('@pxs-gen/pixel').catch(() => import('pxs-gen/pixel'));
const renderCore = await import('@pxs-gen/render-canvas2d').catch(() => import('pxs-gen/render-canvas2d'));
const { compileV2Bundle } = pixelCore;
const { drawFrame, drawFrameComposite } = renderCore;

const FRAME_SIZE = 64;

export const COMPARE_MODES = Object.freeze(['onion-skin', 'side-by-side']);

export function buildWhiteboxCharacter(bundle, options = {}) {
  const facing = options.facing === 'w' ? 'w' : 'e';
  return compileV2Bundle(bundle, { hideEquipment: true, facing }).character;
}

export function comparisonCanvasSize(mode) {
  if (mode === 'onion-skin') return { width: FRAME_SIZE, height: FRAME_SIZE };
  if (mode === 'side-by-side') return { width: FRAME_SIZE * 2, height: FRAME_SIZE };
  throw new RangeError(`Unknown comparison mode: ${mode}`);
}

export function comparisonOverflowOutlines(mode, outline) {
  if (!Array.isArray(outline)) return [];
  if (mode !== 'side-by-side') {
    return outline.map((rect) => ({
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
    }));
  }
  const clipped = [];
  for (const rect of outline) {
    const x = Math.max(0, rect.x);
    const y = Math.max(0, rect.y);
    const right = Math.min(FRAME_SIZE, rect.x + rect.width);
    const bottom = Math.min(FRAME_SIZE, rect.y + rect.height);
    if (right <= x || bottom <= y) continue;
    clipped.push({ x, y, width: right - x, height: bottom - y });
  }
  return clipped;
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
    drawFrameComposite(ctx, { baseFrame, currentFrame });
    return;
  }
  drawFrame(ctx, currentFrame, { x: 0, y: 0 });
  drawFrame(ctx, baseFrame, { x: width - FRAME_SIZE, y: 0 });
}
