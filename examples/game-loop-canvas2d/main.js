import { definePxsRig, evaluateActionAvailability, loadRig, resolveActionId } from 'pxs-gen';

export const RIG_URL = '../../packages/workspace/rigs/side_chibi_64_mvp/rig.json';
export const LUT_PRESETS = ['original', 'ember', 'frost', 'forest'];
export const ONE_SHOT_CANDIDATES = ['cast', 'attack', 'attack_unarmed'];
export const ARENA_WIDTH = 720;
export const ARENA_HEIGHT = 420;
export const MOVE_SPEED = 240;
export const ACTOR_SIZE = 192; // 64px cell at scale=3
export const FLOAT_WEAPON_ID = 'spirit_grimoire';

/**
 * Maps intent aliases to concrete bundle actions with resolveActionId and filters by
 * equipment-slot unlocks with evaluateActionAvailability.
 */
export function mapActionIntent(bundle, loadout, intents) {
  const availability = evaluateActionAvailability(bundle, loadout);
  const unlocked = new Map(availability.unlocked.map((entry) => [entry.id, entry]));
  const locked = new Map(availability.locked.map((entry) => [entry.id, entry]));
  const attempts = [];
  let selected = null;

  for (const intent of intents) {
    const resolvedId = resolveActionId(bundle, intent);
    if (resolvedId !== null && unlocked.has(resolvedId)) {
      if (selected === null) selected = { intent, actionId: resolvedId };
      attempts.push({ intent, resolvedId, available: true, missingReason: null });
    } else {
      attempts.push({
        intent,
        resolvedId,
        available: false,
        missingReason: resolvedId === null
          ? 'no matching action in bundle'
          : (locked.get(resolvedId)?.missingReason ?? 'action is locked'),
      });
    }
  }
  return { selected, attempts, availability };
}

export function oneShotDurationMs(bundle, player, actionId) {
  const action = bundle.actions[actionId];
  const { frameCount } = player.getState();
  return frameCount * action.frameDurationMs;
}

function isEditableTarget(target) {
  if (!target || !target.tagName) return false;
  return target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA';
}

export async function bootstrap() {
  const byId = (id) => document.getElementById(id);
  const arena = byId('arena');
  const stage = byId('actor');
  const statusEl = byId('state-readout');
  const errorsEl = byId('demo-errors');
  const feedbackEl = byId('intent-feedback');
  const availabilityEl = byId('availability-readout');
  const hud = {
    action: byId('hud-action'),
    position: byId('hud-position'),
    facing: byId('hud-facing'),
    palette: byId('hud-palette'),
    weapon: byId('hud-weapon'),
    oneshot: byId('hud-oneshot'),
  };

  const errors = [];
  const recordError = (message) => {
    errors.push(String(message));
    errorsEl.dataset.errorCount = String(errors.length);
    errorsEl.textContent = `Errors (${errors.length}): ${errors.join(' | ')}`;
    statusEl.dataset.errors = String(errors.length);
  };
  window.addEventListener('error', (event) => recordError(event.message || event.error || 'window error'));
  window.addEventListener('unhandledrejection', (event) => {
    recordError(event.reason instanceof Error ? event.reason.message : String(event.reason));
  });

  definePxsRig();
  const bundle = await loadRig(RIG_URL);

  // Prefer equipping the float grimoire so `cast` is unlocked on first load; `E` toggles it.
  const hasFloatSlot = bundle.slotSchema?.equipmentSlots?.some((slot) => slot.id === 'weapon_float') ?? true;
  const canEquipGrimoire = hasFloatSlot && Boolean(bundle.weapons?.[FLOAT_WEAPON_ID]);
  if (canEquipGrimoire) stage.setAttribute('float-weapon', FLOAT_WEAPON_ID);
  stage.rig = bundle;

  const player = stage.player;
  if (!player) throw new Error('pxs-rig controller did not mount a player');

  const idleActionId = resolveActionId(bundle, 'idle') ?? Object.keys(bundle.actions)[0];
  const state = {
    x: 280,
    y: 140,
    flip: false,
    paletteIndex: 0,
    moving: false,
    oneShot: null, // { actionId, elapsedMs, durationMs }
    lastIntent: null,
  };
  const pressed = new Set();
  let appliedFlip = null;

  const currentLoadout = () => player.getSlots();

  function applyFlip(nextFlip) {
    state.flip = Boolean(nextFlip);
    if (state.flip !== appliedFlip) {
      if (state.flip) stage.setAttribute('flip', 'true');
      else stage.removeAttribute('flip');
      appliedFlip = state.flip;
    }
  }

  function applyPalette(index) {
    state.paletteIndex = index;
    const preset = LUT_PRESETS[index];
    stage.setAttribute('palette', preset);
    document.querySelectorAll('#palette-buttons button').forEach((button) => {
      button.setAttribute('aria-pressed', button.dataset.palette === preset ? 'true' : 'false');
    });
  }

  function locomotionAction() {
    const preferred = state.moving ? ['run', 'walk', 'idle'] : ['idle'];
    return mapActionIntent(bundle, currentLoadout(), preferred).selected?.actionId ?? idleActionId;
  }

  function triggerOneShot(intents = ONE_SHOT_CANDIDATES) {
    if (state.oneShot) return state.oneShot.actionId;
    const mapped = mapActionIntent(bundle, currentLoadout(), intents);
    state.lastIntent = { requested: [...intents], selected: mapped.selected, attempts: mapped.attempts };
    if (!mapped.selected) {
      feedbackEl.textContent = `Intent locked: ${mapped.attempts.map((a) => `${a.intent} (${a.missingReason})`).join('; ')}`;
      return null;
    }
    const actionId = mapped.selected.actionId;
    player.play(actionId);
    state.oneShot = {
      actionId,
      elapsedMs: 0,
      durationMs: oneShotDurationMs(bundle, player, actionId),
    };
    feedbackEl.textContent = `Intent ${mapped.selected.intent} -> ${actionId} (playing one-shot)`;
    renderHud(player.getState());
    return actionId;
  }

  function toggleWeapon() {
    if (!canEquipGrimoire) return false;
    const next = player.getSlots().weapon_float ? null : FLOAT_WEAPON_ID;
    player.setFloatWeapon(next);
    if (next) stage.setAttribute('float-weapon', next);
    else stage.removeAttribute('float-weapon');
    renderAvailability();
    renderHud(player.getState());
    return next !== null;
  }

  function renderAvailability() {
    const availability = evaluateActionAvailability(bundle, currentLoadout());
    const combatIds = new Set(ONE_SHOT_CANDIDATES.map((id) => resolveActionId(bundle, id)).filter(Boolean));
    const unlockedCombat = availability.unlocked.filter((entry) => combatIds.has(entry.id)).map((entry) => entry.id);
    const lockedEntries = availability.locked;
    availabilityEl.textContent = [
      `Loadout: ${JSON.stringify(currentLoadout())}`,
      `Unlocked combat: ${unlockedCombat.length ? unlockedCombat.join(', ') : 'none'}`,
      ...lockedEntries.map((entry) => `Locked ${entry.id}: ${entry.missingReason}`),
    ].join('\n');
  }

  function renderHud(playerState) {
    if (state.flip !== appliedFlip) applyFlip(state.flip);
    const actionId = playerState?.actionId ?? player.getState().actionId;
    hud.action.textContent = actionId;
    hud.position.textContent = `${Math.round(state.x)}, ${Math.round(state.y)}`;
    hud.facing.textContent = state.flip ? 'left (flip)' : 'right';
    hud.palette.textContent = LUT_PRESETS[state.paletteIndex];
    hud.weapon.textContent = currentLoadout().weapon_float ?? 'none';
    hud.oneshot.textContent = state.oneShot ? `${state.oneShot.actionId} (${Math.max(0, Math.round(state.oneShot.durationMs - state.oneShot.elapsedMs))}ms)` : 'none';
    stage.style.transform = `translate(${state.x}px, ${state.y}px)`;

    statusEl.dataset.action = actionId;
    statusEl.dataset.locomotion = state.moving ? 'run' : 'idle';
    statusEl.dataset.palette = LUT_PRESETS[state.paletteIndex];
    statusEl.dataset.flip = String(state.flip);
    statusEl.dataset.x = String(Math.round(state.x));
    statusEl.dataset.y = String(Math.round(state.y));
    statusEl.dataset.oneShot = state.oneShot ? state.oneShot.actionId : '';
    statusEl.dataset.floatWeapon = currentLoadout().weapon_float ?? '';
    statusEl.dataset.ready = 'true';
    statusEl.textContent = `action=${actionId} pos=(${Math.round(state.x)}, ${Math.round(state.y)}) flip=${state.flip} lut=${LUT_PRESETS[state.paletteIndex]} float=${currentLoadout().weapon_float ?? 'none'}`;
  }

  function update(dtMs) {
    const deltaSec = Math.min(Math.max(dtMs, 0), 100) / 1000;
    let dx = 0;
    let dy = 0;
    if (pressed.has('a') || pressed.has('arrowleft')) dx -= 1;
    if (pressed.has('d') || pressed.has('arrowright')) dx += 1;
    if (pressed.has('w') || pressed.has('arrowup')) dy -= 1;
    if (pressed.has('s') || pressed.has('arrowdown')) dy += 1;

    state.moving = dx !== 0 || dy !== 0;
    if (state.moving) {
      const norm = dx !== 0 && dy !== 0 ? Math.SQRT1_2 : 1;
      state.x = Math.min(Math.max(0, state.x + dx * norm * MOVE_SPEED * deltaSec), ARENA_WIDTH - ACTOR_SIZE);
      state.y = Math.min(Math.max(0, state.y + dy * norm * MOVE_SPEED * deltaSec), ARENA_HEIGHT - ACTOR_SIZE);
      if (dx !== 0) applyFlip(dx < 0);
    }

    if (state.oneShot) {
      state.oneShot.elapsedMs += Math.max(dtMs, 0);
      const playerState = player.getState();
      const completed = playerState.actionId !== state.oneShot.actionId
        || playerState.finished
        || state.oneShot.elapsedMs >= state.oneShot.durationMs;
      if (completed) {
        state.oneShot = null;
        const next = locomotionAction();
        player.play(next);
        feedbackEl.textContent = `One-shot finished -> ${next}`;
      }
    } else {
      const desired = locomotionAction();
      if (player.getState().actionId !== desired) player.play(desired);
    }
    renderHud(player.getState());
  }

  const MOVEMENT_KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);

  function handleKeyDown(event) {
    if (isEditableTarget(event.target)) return;
    const key = event.key.toLowerCase();
    if (MOVEMENT_KEYS.has(key)) {
      event.preventDefault();
      pressed.add(key);
      update(0);
      return;
    }
    if (event.repeat) return;
    if (key === 'l') applyFlip(true);
    else if (key === 'r') applyFlip(false);
    else if (event.code === 'Space' || event.key === ' ') {
      if (event.target?.tagName === 'BUTTON') return;
      event.preventDefault();
      triggerOneShot();
    } else if (key >= '1' && key <= '4') applyPalette(Number(key) - 1);
    else if (key === 'e') toggleWeapon();
    else return;
    renderHud(player.getState());
  }

  function handleKeyUp(event) {
    const key = event.key.toLowerCase();
    if (MOVEMENT_KEYS.has(key)) {
      pressed.delete(key);
      update(0);
    }
  }

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', () => {
    pressed.clear();
    update(0);
  });
  arena.addEventListener('pointerdown', () => arena.focus());

  document.querySelectorAll('#palette-buttons button').forEach((button) => {
    button.addEventListener('click', () => {
      const index = LUT_PRESETS.indexOf(button.dataset.palette);
      if (index >= 0) {
        applyPalette(index);
        renderHud(player.getState());
      }
    });
  });
  byId('btn-cast').addEventListener('click', () => triggerOneShot());
  byId('btn-attack').addEventListener('click', () => triggerOneShot(['attack', 'attack_unarmed']));
  byId('btn-flip-left').addEventListener('click', () => { applyFlip(true); renderHud(player.getState()); });
  byId('btn-flip-right').addEventListener('click', () => { applyFlip(false); renderHud(player.getState()); });
  byId('btn-toggle-weapon').addEventListener('click', toggleWeapon);

  applyPalette(0);
  applyFlip(false);
  player.play(idleActionId);
  renderAvailability();
  renderHud(player.getState());

  let lastTimestamp = null;
  const frame = (timestamp) => {
    const dtMs = lastTimestamp === null ? 0 : timestamp - lastTimestamp;
    lastTimestamp = timestamp;
    update(dtMs);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  window.__gameLoopDemo = {
    snapshot() {
      const playerState = player.getState();
      return {
        ready: statusEl.dataset.ready === 'true',
        x: state.x,
        y: state.y,
        flip: state.flip,
        palette: LUT_PRESETS[state.paletteIndex],
        moving: state.moving,
        oneShot: state.oneShot ? { ...state.oneShot } : null,
        action: playerState.actionId,
        finished: playerState.finished,
        loadout: { ...currentLoadout() },
        lastIntent: state.lastIntent,
        errors: [...errors],
      };
    },
    step(dtMs) { update(dtMs); },
    keyDown(key) { handleKeyDown({ key, code: key === ' ' ? 'Space' : '', repeat: false, target: document.body, preventDefault() {} }); },
    keyUp(key) { handleKeyUp({ key }); },
    triggerOneShot,
    toggleWeapon,
    setPalette(index) { applyPalette(index); renderHud(player.getState()); },
  };
}

if (typeof document !== 'undefined') {
  bootstrap().catch((error) => {
    const statusEl = document.getElementById('state-readout');
    const errorsEl = document.getElementById('demo-errors');
    if (statusEl) {
      statusEl.dataset.ready = 'error';
      statusEl.textContent = `Failed to start: ${error instanceof Error ? error.message : String(error)}`;
    }
    if (errorsEl) {
      errorsEl.dataset.errorCount = '1';
      errorsEl.textContent = `Errors (1): ${error instanceof Error ? error.message : String(error)}`;
    }
  });
}
