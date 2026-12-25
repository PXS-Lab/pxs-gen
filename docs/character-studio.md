# Character Studio

Use this guide to run the loopback Character Studio Viewer, load local `.pxsrig` or `.rig.json` bundles, inspect equipment and palettes, calibrate slot overrides with `--slots-file`, copy integration snippets, and export portless HTML previews.

## Start the loopback Viewer

Run `preview` to start the local server on `127.0.0.1:4173`.

```bash
npx -y @pxs-gen/cli@next preview
```

Pass `--port <n>` to change the port. The server binds only to `127.0.0.1` and rejects foreign `Host`, `Origin`, and cross-site requests with `403`.

## Load local rigs and `.pxsrig` files

Pass `--bundle` to load a primary user rig and `--dir` to scan a folder (root and one directory level down) for `rig.json`, `*.rig.json`, and `*.pxsrig`.

```bash
npx -y @pxs-gen/cli@next preview --bundle ./rigs/hero.pxsrig --dir ./rigs
```

The server exposes user rigs through `/api/rigs` and `/api/rigs/<id>`, places your primary `--bundle` first as the default selection ahead of the 8 built-in demos, and serves `.pxsrig` with `Content-Type: application/json; charset=utf-8`.

You can also load a file in the browser without restarting the server. Click **Open .rig.json / .pxsrig** or drag and drop a `.json`, `.rig.json`, or `.pxsrig` file onto the stage dropzone. Studio validates `schemaVersion === 'pxs-rig-character/1'`, checks mountability, appends the rig to the switcher, and never mutates the file on disk.

## Use Wardrobe, Palette, and Slot Editor

The right sidebar holds 3 tabs that deep-link via URL query parameters (`?tab=palette` and `?tab=slots`, or `?editor=1`).

- **Wardrobe** builds equipment groups dynamically from `slotSchema.equipmentSlots` and `compatibleSlots`. Unsupported slots hide automatically. Full-head outfits display `Suppressed by helmeted outfit` and hide headgear without clearing your selected item ID.
- **Palette** switches between `original`, `ember`, `frost`, and `forest` with a search filter.
- **Slot Editor** exposes active slot selection, **All** and **Frame** scopes, arrow-key nudging (`1px`, or `5px` with `Shift`, clamped to `±32px`), crosshair overlay, hair-layer toggles when the rig contains `hairLayers`, and a collapsed **Advanced · Edit target / Pivot / Scale** section with **Copy JSON** and **Download JSON**.

When the active action category is `combat`, Studio displays the **Combat Loadout** bar, an unlocked-only action tree, and a collapsed **Show locked actions (N)** drawer listing non-clickable locked actions and their missing slot reasons.

The URL stays synchronized with your selection: `action`, `hat`, `outfit`, `palette`, `zoom`, `rig`, `dir` (multi-direction bundles only), `mainHand`, `offHand`, `floatWeapon`, `backItem`, `outline=1`, `flip=1`, `crosshair=1`, `bangs=0`, `back=0` (controls `hair_back` visibility, unrelated to `backItem`), `top=0`, `tab`, `slot`, `target`, and `scope`.

## Save slot overrides with `--slots-file`

By default, Character Studio is read-only. Both `GET /api/slots` and `PUT /api/slots` return `403 VIEWER_SLOTS_READ_ONLY`, the badge displays `read-only`, and **Save** stays disabled.

Pass `--slots-file <path>` to enable validated loopback saves.

```bash
npx -y @pxs-gen/cli@next preview --bundle ./rigs/hero.pxsrig --slots-file ./rigs/hero.slots.json
```

The parent directory must already exist, and the target cannot be a symlink or directory. Studio uses `?rig=<rig-id>` on `/api/slots` to store per-rig entries under `pxs-slot-overrides-store/1` (1 MiB cap). Without `?rig=`, the file stores plain `pxs-slot-overrides/1` JSON (64 KiB `PUT` body limit). Click **Save** when the badge shows `unsaved` to write normalized overrides in place.

## Copy integration snippets

Click **Copy Integration Snippet** to expand the live code panel. Studio keeps two snippets synchronized with the selected rig, action, direction, palette, outfit, and zoom scale.

- **Copy HTML** copies a `<pxs-rig>` tag pre-filled with the current attributes.
- **Copy JS** copies a `mountRig` snippet using the same options.

If clipboard access is blocked, Studio prints a message asking you to select and copy the text directly.

## Export a portless HTML preview

Generate one self-contained interactive HTML file when you cannot bind a localhost port or want to open the rig in the AGY Auxiliary Pane.

```bash
npx -y @pxs-gen/cli@next preview --bundle ./rigs/hero.pxsrig --out-html ./hero-preview.html --with-default-vfx --title "Hero preview"
```

Pass `--vfx <vfx-bank.json>` instead of `--with-default-vfx` to embed a custom VFX bank. The output file contains the Canvas 2D player, rig bundle, and optional VFX bank with zero external requests. Do not combine `--out-html`, `--vfx`, `--with-default-vfx`, or `--title` with `--port`, `--dist`, `--slots-file`, or `--dir`.
