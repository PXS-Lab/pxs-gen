import { PRESET_ACTION_IDS } from '@pxs-gen/protocol';

// The static import map resolves pxs-gen/* in the page; Node tests resolve the workspace packages.
const pixelCore = await import('@pxs-gen/pixel').catch(() => import('pxs-gen/pixel'));
const runtimeCore = await import('@pxs-gen/runtime').catch(() => import('pxs-gen/runtime'));
const renderCore = await import('@pxs-gen/render-canvas2d').catch(() => import('pxs-gen/render-canvas2d'));
const { compileV2Bundle } = pixelCore;
const { createV2Playback } = runtimeCore;
const { CharacterController, drawFrame } = renderCore;

export const DECK_SPEEDS = Object.freeze([0.25, 0.5, 1, 2]);
export const DECK_ZOOMS = Object.freeze([4, 6, 8]);
export const DECK_GROUPS = Object.freeze([
  Object.freeze({
    label: 'Locomotion',
    actionIds: Object.freeze(['idle', 'walk', 'run', 'walk_exhausted', 'skid', 'jump', 'fall', 'roll']),
  }),
  Object.freeze({
    label: 'Combat',
    actionIds: Object.freeze([
      'attack',
      'attack_unarmed',
      'attack_sword_1',
      'attack_sword_2',
      'attack_sword_3',
      'attack_heavy',
      'attack_heavy_1',
      'attack_heavy_2',
      'attack_heavy_spin',
      'attack_bow',
      'attack_bow_1',
      'attack_bow_2',
      'attack_bow_3',
      'attack_staff',
      'attack_polearm',
      'attack_dual',
    ]),
  }),
  Object.freeze({
    label: 'Reactions',
    actionIds: Object.freeze(['guard', 'parry_recoil', 'hit', 'death']),
  }),
  Object.freeze({ label: 'Extensions', actionIds: Object.freeze([]) }),
]);
const DECK_INTERNAL = Symbol.for('pxs-gen.viewer.deck');

function compareStrings(left, right) {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function createManualScheduler() {
  let nextHandle = 1;
  const pending = new Map();
  return {
    scheduler: {
      requestAnimationFrame(callback) {
        const handle = nextHandle;
        nextHandle += 1;
        pending.set(handle, callback);
        return handle;
      },
      cancelAnimationFrame(handle) {
        pending.delete(handle);
      },
    },
    tick(timestamp) {
      const callbacks = [...pending.values()];
      pending.clear();
      for (const callback of callbacks) callback(timestamp);
    },
  };
}

function compileDeckCharacter(bundle, options, facing) {
  return compileV2Bundle(bundle, {
    facing,
    hideEquipment: options.hideEquipment === true,
  }).character;
}

export function createDeck(bundle, options = {}) {
  const initialFacing = options.facing === 'w' ? 'w' : 'e';
  let character = compileDeckCharacter(bundle, options, initialFacing);
  const presetIds = Object.freeze([...PRESET_ACTION_IDS]);
  const extensions = Array.isArray(bundle.actionExtensions) ? bundle.actionExtensions : [];
  const extensionIds = Object.freeze(extensions.map((entry) => entry.id).sort(compareStrings));
  const expectedOrder = [...presetIds, ...extensionIds];
  const checkOrder = (candidate) => {
    const runtimeOrder = createV2Playback(candidate).actionIds;
    if (
      runtimeOrder.length !== expectedOrder.length
      || runtimeOrder.some((actionId, index) => actionId !== expectedOrder[index])
    ) {
      throw new Error('Compiled actions do not match the deck preset and extension ids');
    }
    return runtimeOrder;
  };
  const actionIds = Object.freeze([...checkOrder(character)]);
  const state = {
    presetIds,
    extensionIds,
    selectedActionId: actionIds[0],
    playing: false,
    speed: 1,
    frameIndex: 0,
    zoom: 4,
    facing: initialFacing,
  };
  const groups = Object.freeze(DECK_GROUPS.map((group) => (
    group.label === 'Extensions'
      ? Object.freeze({ label: group.label, actionIds: extensionIds })
      : group
  )));

  const fallback = options.scheduler === undefined
    && typeof globalThis.requestAnimationFrame !== 'function'
    ? createManualScheduler()
    : null;
  const scheduler = options.scheduler ?? fallback?.scheduler;
  let controller = null;
  let currentSample = null;
  let currentFrame = null;
  let enabled = false;
  let emitFrame = false;

  function handleFrame(sample, frame) {
    currentSample = sample;
    currentFrame = frame;
    state.frameIndex = sample.frameIndex;
    state.selectedActionId = sample.actionId;
    if (emitFrame) options.onFrame?.(sample, frame);
  }

  function createController(actionId, emit) {
    controller?.stop();
    controller = new CharacterController({
      character,
      scheduler,
      speed: state.speed,
      onFrame: handleFrame,
    });
    const initial = actionIds.includes('idle') ? 'idle' : actionIds[0];
    if (actionId !== undefined && actionId !== initial) controller.setAction(actionId);
    emitFrame = emit === true;
    controller.frame(0);
    emitFrame = true;
  }

  createController(undefined, false);

  function selectAction(actionId) {
    if (!actionIds.includes(actionId)) throw new Error(`Unknown action: ${actionId}`);
    const wasPlaying = state.playing;
    state.selectedActionId = actionId;
    state.frameIndex = 0;
    createController(actionId, true);
    if (wasPlaying) controller.start();
  }

  function restart() {
    selectAction(state.selectedActionId);
  }

  function pause() {
    state.playing = false;
    controller?.stop();
  }

  function play() {
    if (state.playing) return;
    if (currentSample?.finished === true) createController(state.selectedActionId, true);
    state.playing = true;
    try {
      controller.start();
    } catch (error) {
      state.playing = false;
      throw error;
    }
  }

  function step() {
    if (!controller) createController(state.selectedActionId, false);
    state.playing = false;
    controller.stop();
    emitFrame = false;
    controller.frame(0);
    if (currentSample?.finished !== true) {
      const sample = currentSample;
      const frames = character.frames[state.selectedActionId].frames;
      const frame = frames[sample.frameIndex];
      let startMs = 0;
      for (let index = 0; index < sample.frameIndex; index += 1) {
        startMs += frames[index].durationMs;
      }
      const remainingMs = startMs + frame.durationMs - sample.elapsedMs;
      if (remainingMs > 0) controller.frame(remainingMs / state.speed);
    }
    emitFrame = true;
    options.onFrame?.(currentSample, currentFrame);
    return currentSample;
  }

  function setSpeed(speed) {
    if (!DECK_SPEEDS.includes(speed)) throw new RangeError(`Unsupported speed: ${speed}`);
    state.speed = speed;
    controller?.setSpeed(speed);
  }

  function setZoom(zoom) {
    if (!DECK_ZOOMS.includes(zoom)) throw new RangeError(`Unsupported zoom: ${zoom}`);
    state.zoom = zoom;
  }

  function setFacing(facing) {
    if (facing !== 'e' && facing !== 'w') throw new RangeError(`Unsupported facing: ${facing}`);
    if (facing === state.facing) return;
    const nextCharacter = compileDeckCharacter(bundle, options, facing);
    checkOrder(nextCharacter);
    character = nextCharacter;
    state.facing = facing;
    state.frameIndex = 0;
    const actionId = state.selectedActionId;
    const wasPlaying = state.playing;
    createController(actionId, true);
    if (wasPlaying) controller.start();
  }

  function draw(context) {
    if (!currentFrame) throw new Error('No frame is available to draw');
    drawFrame(context, currentFrame);
    const first = !enabled;
    enabled = true;
    if (first) options.onEnable?.();
    return currentFrame;
  }

  Object.defineProperty(state, DECK_INTERNAL, {
    value: {
      get character() {
        return character;
      },
      get state() {
        return state;
      },
      selectAction,
      step,
      pause,
    },
  });

  return {
    state,
    groups,
    get character() {
      return character;
    },
    actionIds,
    get enabled() {
      return enabled;
    },
    get currentFrame() {
      return currentFrame;
    },
    get currentSample() {
      return currentSample;
    },
    get frameCount() {
      return character.frames[state.selectedActionId]?.frames.length ?? 0;
    },
    selectAction,
    play,
    pause,
    step,
    restart,
    setSpeed,
    setZoom,
    setFacing,
    draw,
    tick(timestamp) {
      fallback?.tick(timestamp);
    },
  };
}
