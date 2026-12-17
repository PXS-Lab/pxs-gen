import {
  BODY_GUIDE_ORIGIN,
  BODY_GUIDE_SIZE,
  CANVAS_SIZE,
  GROUND_Y,
} from '@pxs-gen/protocol';

const STRONG_EVERY = 8;

export function buildGuideModel() {
  return {
    gridSize: CANVAS_SIZE,
    strongEvery: STRONG_EVERY,
    ground: { y: GROUND_Y },
    bodyGuide: {
      x: BODY_GUIDE_ORIGIN[0],
      y: BODY_GUIDE_ORIGIN[1],
      size: BODY_GUIDE_SIZE,
    },
  };
}

export function buildGuideGeometry(model = buildGuideModel()) {
  const vertical = [];
  const horizontal = [];
  for (let index = 0; index < model.gridSize; index += 1) {
    const strong = index % model.strongEvery === 0;
    vertical.push({ position: index, strong });
    horizontal.push({ position: index, strong });
  }
  return {
    frame: { x: 0, y: 0, width: model.gridSize, height: model.gridSize },
    grid: { vertical, horizontal },
    ground: { y: model.ground?.y ?? GROUND_Y },
    bodyGuide: {
      x: model.bodyGuide.x,
      y: model.bodyGuide.y,
      width: model.bodyGuide.size,
      height: model.bodyGuide.size,
    },
  };
}
