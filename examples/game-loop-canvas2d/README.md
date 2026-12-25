# Playable game loop Canvas 2D example

A small browser game-loop prototype built on `<pxs-rig>` and `@pxs-gen/runtime` using the shipped `side_chibi_64_mvp` bundle (`../../packages/workspace/rigs/side_chibi_64_mvp/rig.json`). It demonstrates movement, facing flip, a one-shot combat action that returns to locomotion, LUT palette switching, and slot-aware action availability with `resolveActionId` and `evaluateActionAvailability`.

## Build and run

The page loads built ES modules from `dist/` via an import map and fetches `rig.json` relative to the repository root, so build once and serve the repository root on a temporary loopback port other than `4173`:

```sh
pnpm run build
python3 -m http.server 4189 --bind 127.0.0.1
# Open http://127.0.0.1:4189/examples/game-loop-canvas2d/
```

Click the stage (or any non-input area) to ensure keyboard focus is on the page. The page records `window` errors and unhandled rejections in `#demo-errors` and sets `data-ready="true"` on `#state-readout` once the rig is mounted and the first game-loop update has run (`data-ready="error"` on boot failure).

## Key bindings

| Key | Action | Runtime behavior |
| --- | --- | --- |
| `W` `A` `S` `D` or Arrow keys | Move character in the 720x420 arena (clamped to stage bounds) | Plays `run` while moving (`walk`/`idle` fallback via `resolveActionId`), `idle` when released; horizontal movement also updates facing |
| `L` / `R` | Face left / face right | Sets or clears the `<pxs-rig>` `flip` attribute (on-screen `Flip L` / `Flip R` buttons do the same) |
| `Space` | Trigger one-shot | Tries intents `cast`, then `attack`, then `attack_unarmed`; plays the first action that resolves and is unlocked, then returns automatically to `run` (if a movement key is held) or `idle` |
| `1` `2` `3` `4` | Switch LUT palette | `1` = `original`, `2` = `ember`, `3` = `frost`, `4` = `forest` (via `<pxs-rig>` `palette` attribute / `player.setPalette`) |
| `E` | Equip / unequip float weapon | Toggles `spirit_grimoire` in `weapon_float` to show `evaluateActionAvailability` locking and unlocking `cast` |

All buttons in the side panel (`1-4` palettes, `Space / Cast`, `Attack intent`, `Flip L`, `Flip R`, `Toggle grimoire`) call the same handlers as the keyboard shortcuts.

## Intent mapping and one-shot rules

`main.js` exports two pure helpers alongside the DOM bootstrap:

- `mapActionIntent(bundle, loadout, intents)` calls `resolveActionId(bundle, intent)` for each candidate intent in order and checks membership in `evaluateActionAvailability(bundle, loadout).unlocked`. It returns `{ selected, attempts, availability }`, where `attempts` records each intent's resolved id or its `missingReason` (for example, with empty `weapon_float`, `cast` resolves to `'cast'` but is locked with `"weapon_float must be any_equipped (current: empty)..."`, while `attack` resolves to `null` on this bundle and `attack_unarmed` resolves and is unlocked). Every unlocked intent is reported as `available: true, missingReason: null`; the first unlocked intent becomes `selected`, and later unlocked intents stay available without replacing it.
- `oneShotDurationMs(bundle, player, actionId)` computes `frameCount * bundle.actions[actionId].frameDurationMs`. A one-shot finishes when `player.getState().finished` is true (for `loop: false` actions like `cast`) or when the game-loop timer reaches `oneShotDurationMs` (which also bounds `loop: true` actions such as `attack_unarmed` after exactly one cycle). Re-pressing `Space` during an active one-shot is ignored until the current one-shot returns to `idle`/`run`.

The default loadout equips `spirit_grimoire` in `weapon_float`, so `Space` plays `cast` (4 frames x 170 ms = 680 ms, non-looping). After pressing `E` to unequip it, `Space` skips locked `cast` and falls back to `attack_unarmed` (4 frames x 103 ms = 412 ms), returning to `idle`/`run` on completion.

## Headless hooks for smoke tests

`window.__gameLoopDemo` exposes:

- `snapshot()`: JSON with `ready`, `x`, `y`, `flip`, `palette`, `moving`, `oneShot` (`{ actionId, elapsedMs, durationMs }` or `null`), `action`, `finished`, `loadout`, `lastIntent`, and `errors`.
- `keyDown(key)` / `keyUp(key)` / `step(dtMs)`: drive the same input and update handlers programmatically.
- `triggerOneShot(intents?)`, `toggleWeapon()`, `setPalette(index)`: invoke actions directly.

`#state-readout` mirrors state on `data-action`, `data-locomotion`, `data-palette`, `data-flip`, `data-x`, `data-y`, `data-one-shot`, `data-float-weapon`, `data-ready`, and `data-errors`.
