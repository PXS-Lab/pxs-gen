# Game loop and engine bridges

Open from `../SKILL.md` step 6. The runnable reference is `examples/game-loop-canvas2d/` (`index.html` and `main.js`): a Canvas 2D arena driving `<pxs-rig>` with keyboard movement, flipping, a one-shot action, LUT switching and intent mapping. It imports `pxs-gen`, `pxs-gen/runtime` and `pxs-gen/render-canvas2d` through an import map pointing at `../../dist/...`, so build the repo (`npm run build`) and serve the repository root before opening it.

## Controls

| Input | Effect |
|---|---|
| `W` `A` `S` `D` or arrow keys | Move the actor; diagonal movement is normalized; while moving the locomotion action is `run`, otherwise `idle` |
| `L` / `R` | Flip to face left (`flip` attribute `true`) or right (attribute removed) |
| `Space` | Play one unlocked one-shot action, then return to `idle` or `run` depending on whether a movement key is held |
| `1` `2` `3` `4` | Switch LUT preset to `original`, `ember`, `frost`, `forest` |
| `E` (example only) | Equip or unequip the `spirit_grimoire` float weapon, which unlocks `cast` |

The example also provides buttons for each control and a `window.__gameLoopDemo` handle (`snapshot()`, `step(dtMs)`, `keyDown(key)`, `keyUp(key)`, `triggerOneShot()`, `toggleWeapon()`, `setPalette(index)`) for automated checks.

## Keyboard loop

- Track pressed keys in a `Set` on `keydown` and clear them on `keyup` and `window` `blur`; ignore events from `INPUT`, `SELECT` and `TEXTAREA`.
- Read `dtMs` from `requestAnimationFrame` timestamps and clamp it (`Math.min(Math.max(dtMs, 0), 100) / 1000`) so a background tab does not teleport the actor.
- Apply movement to the actor's own `(x, y)` state and write it to the element's transform (`stage.style.transform = \`translate(${x}px, ${y}px)\``). Movement keys are `w`, `a`, `s`, `d`, `arrowup`, `arrowdown`, `arrowleft`, `arrowright`.
- Facing: `L` sets `flip="true"`, `R` removes `flip`. On a side-scroller (`side_chibi_64`) the `L` view is mirrored from canonical `R` by the player, so keep `direction="R"` and toggle `flip` instead of switching direction.
- LUTs: `el.setAttribute('palette', 'ember')` or `el.player.setPalette('ember')`. The four presets are `original`, `ember`, `frost`, `forest`; map keys `1`-`4` to `['original', 'ember', 'frost', 'forest'][Number(key) - 1]`.

## Action intents

The runtime exports three helpers from `pxs-gen` and `pxs-gen/runtime`:

- `resolveActionId(bundle, idOrAlias)` returns the concrete action id in the bundle, or `null`. It checks an exact action id first, then `LEGACY_ACTION_ALIASES`, then a matching taxonomy `canonicalId`, then taxonomy aliases.
- `evaluateActionAvailability(bundle, loadout)` returns `{ unlocked, locked }`. `unlocked` entries are `{ id, matchedBySlots }`; `locked` entries are `{ id, missingReason }`. Requirements come from `action.taxonomy.requirements` or are inferred for combat actions (for example `cast` requires `weapon_float` equipped, `hand_R` staff or lantern, or `hand_L` lantern; `attack_unarmed` requires both hands empty).
- `getComboChain(bundle, actionId)` resolves the action and returns its combo group as action ids sorted by `combo.step`, or `[resolvedId]` when the action has no combo, or `[actionId]` when it does not resolve. Built-in groups are sword (`attack_sword_1`..`attack_sword_3`), heavy (`attack_heavy`, `attack_heavy_1`, `attack_heavy_2`, `attack_heavy_spin`) and bow (`attack_bow`..`attack_bow_3`), and only include ids present in the bundle.

```js
import { evaluateActionAvailability, resolveActionId } from 'pxs-gen';

// Mirrors examples/game-loop-canvas2d/main.js: the first unlocked intent wins and every
// attempt keeps its resolved id or missingReason for HUD feedback.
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
        missingReason: resolvedId === null ? 'no matching action in bundle' : (locked.get(resolvedId)?.missingReason ?? 'action is locked'),
      });
    }
  }
  return { selected, attempts, availability };
}

const { selected, attempts } = mapActionIntent(bundle, player.getSlots(), ['cast', 'attack', 'attack_unarmed']);
if (selected) player.play(selected.actionId);
```

- Pass intents in priority order: the first unlocked match wins, and the rejected intents report their `missingReason` (for example `weapon_float must be any_equipped (current: empty)`).
- For a combo, call `getComboChain(bundle, mapped.actionId)` and advance the index on each press while the previous step is playing; wrap back to the first id when the chain ends.
- A non-loop action reports `finished: true` from `player.getState()` once `elapsedMs >= frameCount * frameDurationMs`; loop actions never finish.

## Space one-shot returning to idle/run

```js
const ONE_SHOT_CANDIDATES = ['cast', 'attack', 'attack_unarmed'];
let oneShot = null; // { actionId, elapsedMs, durationMs }

function oneShotDurationMs(bundle, player, actionId) {
  const action = bundle.actions[actionId];
  const { frameCount } = player.getState();
  return frameCount * action.frameDurationMs;
}

function triggerOneShot() {
  if (oneShot) return oneShot.actionId;
  const { selected } = mapActionIntent(bundle, player.getSlots(), ONE_SHOT_CANDIDATES);
  if (!selected) return null;
  player.play(selected.actionId);
  oneShot = { actionId: selected.actionId, elapsedMs: 0, durationMs: oneShotDurationMs(bundle, player, selected.actionId) };
  return selected.actionId;
}

function stepOneShot(dtMs) {
  if (!oneShot) return null;
  oneShot.elapsedMs += Math.max(dtMs, 0);
  const state = player.getState();
  const done = state.actionId !== oneShot.actionId || state.finished || oneShot.elapsedMs >= oneShot.durationMs;
  if (!done) return null;
  oneShot = null;
  const next = mapActionIntent(bundle, player.getSlots(), moving ? ['run', 'walk', 'idle'] : ['idle']);
  const nextId = next.selected?.actionId ?? resolveActionId(bundle, 'idle') ?? Object.keys(bundle.actions)[0];
  player.play(nextId);
  return nextId; // 'run' while moving, otherwise 'idle'
}
```

- Guard `Space` against `event.repeat`, call `event.preventDefault()`, and ignore it when the focused target is a `BUTTON`.
- Ignore movement-driven locomotion updates while `oneShot` is active, and restore `idle` or `run` on completion.
- While `oneShot` runs, `stepOneShot(dtMs)` owns the transition; otherwise drive locomotion from the movement keys each frame.

## Multi-rig shared bundle loading

Load the bundle once and share the immutable `RigCharacterBundle` across every actor; each actor gets its own player state.

```js
import { definePxsRig, loadRig } from 'pxs-gen';

definePxsRig();
const bundle = await loadRig('/rigs/side_chibi_64_mvp/rig.json');

for (const el of document.querySelectorAll('pxs-rig')) {
  el.rig = bundle; // skips the per-element src fetch; replays attributes on connect
  el.player.setLoadout({ weapon_float: 'spirit_grimoire' });
}
```

- `<pxs-rig>` elements can also use `src` on their own; they fetch independently. Assign `.rig` when many actors share one bundle.
- With `mountRig(canvas, bundle, options)` or `createRigPlayer(bundle, options)` each call builds a fresh `RigPlayer` over the shared bundle, so `play`, `setPalette`, `setLoadout`, `step` and `renderFrame` never interfere between actors.
- `loadRig(url, init?, fetchImpl?)` returns the parsed bundle after checking `schemaVersion === 'pxs-rig-character/1'`, `id`, `profile`, `cell`, the required objects and a non-empty `actions`.

## Phaser / PixiJS offscreen Canvas texture bridge

Both engines can consume the rig as a canvas texture. Keep one offscreen `<canvas>` per actor, draw into it with `createRigPlayer` + `drawRigFrame`, and refresh the engine texture after each draw.

```js
import { createRigPlayer } from 'pxs-gen/runtime';
import { drawRigFrame } from 'pxs-gen/render-canvas2d';

export function createOffscreenActor(bundle, { action = 'idle', direction = 'R', scale = 1 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = bundle.cell;
  canvas.height = bundle.cell;
  const ctx = canvas.getContext('2d');
  const player = createRigPlayer(bundle, { action, direction });
  const paint = () => drawRigFrame(ctx, player.renderFrame()); // putImageData at (0, 0)
  return {
    canvas,
    player,
    paint,
    step(dtMs) { player.step(dtMs); paint(); },
  };
}
```

- `drawRigFrame(ctx, frame, { x, y, flip })` writes an `ImageData` built from the `RgbaSprite`; it needs only `createImageData` and `putImageData`, so a plain 2D canvas context works.
- Scale in the engine sprite (`sprite.setScale(scale)`) rather than enlarging the canvas, so pixels stay nearest-neighbor and the buffer stays `cell × cell`.

**Phaser 3** — register the canvas once and refresh the texture each update:

```js
// scene.create()
this.actor = createOffscreenActor(bundle, { action: 'idle', direction: 'R' });
const texture = this.textures.addCanvas('pxs-actor', this.actor.canvas);
this.sprite = this.add.image(320, 240, 'pxs-actor').setScale(3);

// scene.update(time, delta)
this.actor.step(delta);
this.actor.paint();          // step() already paints; call paint() alone when changing state without stepping
texture.refresh();
```

**PixiJS** — wrap the canvas as a texture source and call its update hook:

```js
// PixiJS v8
const actor = createOffscreenActor(bundle, { action: 'idle', direction: 'R' });
const texture = PIXI.Texture.from(actor.canvas);
const sprite = new PIXI.Sprite(texture);
sprite.scale.set(3);

// app.ticker.add((ticker) => { ... })
actor.step(ticker.deltaMS);
texture.source.update();

// PixiJS v7 uses `texture.baseTexture.update()` instead of `texture.source.update()`.
```

- Match the texture update call to the installed PixiJS major version; the PXS side (`createRigPlayer`, `step`, `renderFrame`, `drawRigFrame`) is identical across engines.
- Alternative for both engines: keep `mountRig(canvas, bundle, { paused: true, ... })` on the offscreen canvas and drive the shared `player` manually (`player.step(dtMs)` then `paint` via `player.renderFrame()`), calling `destroy()` when the actor is removed. Use `createRigPlayer` + `drawRigFrame` when the engine owns the ticker and no `requestAnimationFrame` loop should run.
- Keep one offscreen canvas and one player per actor; share only the `bundle`.

## Runnable example

`examples/game-loop-canvas2d/` wires all of the above on `packages/workspace/rigs/side_chibi_64_mvp/rig.json`:

- `index.html` — import map, arena, HUD, keyboard help, palette buttons and the `pxs-rig#actor` element.
- `main.js` — `mapActionIntent` (`resolveActionId` + `evaluateActionAvailability`), `oneShotDurationMs`, `bootstrap()`, the `requestAnimationFrame` loop, key handlers and the `window.__gameLoopDemo` test handle.

Open it through a static server rooted at the repository after `npm run build`; `../../dist/index.js`, `../../dist/runtime/src/index.js` and `../../dist/render-canvas2d/src/index.js` must resolve. Serve it on a temporary loopback port other than `4173` (the example README uses `4189`). `examples/game-loop-canvas2d/README.md` documents the full key table, the `mapActionIntent` / `oneShotDurationMs` return shapes and the `window.__gameLoopDemo` hooks.
