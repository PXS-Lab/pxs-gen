import {
  BODY_GUIDE_ORIGIN,
  BODY_GUIDE_SIZE,
  CANVAS_SIZE,
  PRESET_ACTION_IDS,
} from '@pxs-gen/protocol';

const STRONG_EVERY = 8;

function compareStrings(left, right) {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function orderedActionIds(character) {
  const frames = character?.frames ?? {};
  const presets = PRESET_ACTION_IDS.filter((id) => Object.hasOwn(frames, id));
  const extensions = Object.keys(frames)
    .filter((id) => !PRESET_ACTION_IDS.includes(id))
    .sort(compareStrings);
  return [...presets, ...extensions];
}

function projectDiagnostic(entry) {
  return {
    code: entry.code,
    severity: entry.severity,
    actionId: entry.actionId,
    frameIndex: entry.frameIndex,
    path: entry.path,
    details: entry.details,
  };
}

function matchesFilter(entry, filter) {
  if (filter?.actionId !== undefined && entry.actionId !== filter.actionId) return false;
  if (filter?.frameIndex !== undefined && entry.frameIndex !== filter.frameIndex) return false;
  return true;
}

export function buildGuideModel() {
  return {
    gridSize: CANVAS_SIZE,
    strongEvery: STRONG_EVERY,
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
    bodyGuide: {
      x: model.bodyGuide.x,
      y: model.bodyGuide.y,
      width: model.bodyGuide.size,
      height: model.bodyGuide.size,
    },
  };
}

export function buildOverflowModel(character, filter = {}) {
  const diagnostics = (character?.diagnostics ?? [])
    .filter((entry) => entry.code === 'EDGE_OVERFLOW')
    .filter((entry) => matchesFilter(entry, filter));
  const cells = diagnostics.map((entry) => {
    const x = Number(entry.details?.x);
    const y = Number(entry.details?.y);
    let edge = 'inside';
    if (x < 0) edge = 'left';
    else if (x >= CANVAS_SIZE) edge = 'right';
    else if (y < 0) edge = 'top';
    else if (y >= CANVAS_SIZE) edge = 'bottom';
    return {
      x,
      y,
      edge,
      slot: entry.details?.slot,
      partId: entry.details?.partId,
      layer: entry.details?.layer,
      actionId: entry.actionId,
      frameIndex: entry.frameIndex,
      path: entry.path,
    };
  });
  const hasOverflow = cells.length > 0;
  return {
    frame: { x: 0, y: 0, width: CANVAS_SIZE, height: CANVAS_SIZE },
    overflow: hasOverflow,
    cells,
    outline: cells.map((cell) => ({ x: cell.x, y: cell.y, width: 1, height: 1 })),
    badge: hasOverflow
      ? {
        visible: true,
        persistent: true,
        count: cells.length,
        text: `Overflow: ${cells.length} out-of-canvas cell${cells.length === 1 ? '' : 's'}`,
      }
      : null,
    rows: diagnostics.map(projectDiagnostic),
  };
}

export function buildDiagnosticsModel(character, filter = {}) {
  const rows = (character?.diagnostics ?? [])
    .filter((entry) => matchesFilter(entry, filter))
    .map(projectDiagnostic);
  const poseCoverage = orderedActionIds(character).map((actionId) => ({
    actionId,
    coverage: character?.poseCoverage?.[actionId] ?? [],
  }));
  const errorCount = rows.filter((row) => row.severity === 'error').length;
  return {
    rows,
    poseCoverage,
    hasError: errorCount > 0,
    errorBanner: errorCount > 0
      ? {
        role: 'alert',
        text: `${errorCount} error diagnostic${errorCount === 1 ? '' : 's'}`,
      }
      : null,
  };
}
