import { PRESET_ACTION_IDS } from '@pxs-gen/protocol';

function compareStrings(left, right) {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function orderedActionIds(character) {
  const frames = character?.frames ?? {};
  const presetIds = PRESET_ACTION_IDS.filter((id) => Object.hasOwn(frames, id));
  const extensionIds = Object.keys(frames)
    .filter((id) => !PRESET_ACTION_IDS.includes(id))
    .sort(compareStrings);
  return [...presetIds, ...extensionIds];
}

export function buildQaReport(character) {
  const framesRecord = character?.frames ?? {};
  const allDiagnostics = character?.diagnostics ?? [];
  const actions = orderedActionIds(character).map((id) => {
    const frames = framesRecord[id]?.frames ?? [];
    const diagnostics = allDiagnostics.filter((entry) => entry.actionId === id);
    return {
      id,
      frameCount: frames.length,
      checkedFrames: 0,
      broken: diagnostics.some((entry) => entry.severity === 'error'),
      diagnostics,
    };
  });
  return {
    ok: actions.every((row) => !row.broken),
    actions,
    poseCoverage: character?.poseCoverage ?? {},
    checkedFrames: 0,
  };
}

const DECK_INTERNAL = Symbol.for('pxs-gen.viewer.deck');

export function runAutoCycle(deckState, report) {
  const deck = deckState?.[DECK_INTERNAL];
  if (!deck?.character || !deck?.state) {
    throw new Error('runAutoCycle requires a deck state');
  }
  if (!report || !Array.isArray(report.actions)) {
    throw new Error('runAutoCycle requires a QA report');
  }
  deck.pause();
  let checkedFrames = 0;
  for (const row of report.actions) {
    row.checkedFrames = 0;
    row.broken = false;
    const actionFrames = deck.character.frames[row.id]?.frames ?? [];
    if (actionFrames.length !== row.frameCount) {
      throw new Error(`QA frame count mismatch for action "${row.id}"`);
    }
    const errorFrames = new Set(
      row.diagnostics
        .filter((entry) => entry.severity === 'error')
        .map((entry) => entry.frameIndex),
    );
    for (let frameIndex = 0; frameIndex < actionFrames.length; frameIndex += 1) {
      if (errorFrames.has(frameIndex)) {
        row.broken = true;
        break;
      }
      if (frameIndex === 0) deck.selectAction(row.id);
      else deck.step();
      if (deck.state.selectedActionId !== row.id || deck.state.frameIndex !== frameIndex) {
        throw new Error(`Deck did not land on ${row.id}:${frameIndex}`);
      }
      row.checkedFrames += 1;
      checkedFrames += 1;
    }
    if (errorFrames.size > 0) row.broken = true;
  }
  report.checkedFrames = checkedFrames;
  report.ok = report.actions.every((row) => !row.broken && row.checkedFrames === row.frameCount);
}
