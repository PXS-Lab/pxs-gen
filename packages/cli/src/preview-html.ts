import type { RigCharacterBundle, VfxBank } from '@pxs-gen/runtime';

export interface PreviewHtmlOptions {
  bundle: RigCharacterBundle;
  vfxBank?: VfxBank;
  title?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/http:\/\//g, 'http&#58;//')
    .replace(/https:\/\//g, 'https&#58;//');
}

/**
 * Serializes JSON for an inline script, escaping every character sequence that
 * could terminate the script or smuggle a network URL into the single file.
 */
function scriptJson(value: unknown): string {
  return (JSON.stringify(value) ?? 'null')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
    .replace(/http:\/\//g, 'http\\u003a//')
    .replace(/https:\/\//g, 'https\\u003a//');
}

export function previewTitle(bundle: RigCharacterBundle, title?: string): string {
  return title ?? `${bundle.id} preview`;
}

/** Renders one self-contained HTML document with embedded data and Canvas 2D player. */
export function renderPreviewHtml(options: PreviewHtmlOptions): string {
  const { bundle } = options;
  const title = previewTitle(bundle, options.title);
  const vfxBank = options.vfxBank ?? bundle.vfxBank ?? null;
  const embeddedBundle = scriptJson(bundle);
  const embeddedVfx = scriptJson(vfxBank);
  const safeTitle = escapeHtml(title);

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title>
<style>
:root {
  color-scheme: light dark;
  --bg: #f4f1ea;
  --panel: #fffdf8;
  --ink: #201d18;
  --muted: #6b6458;
  --border: #d8d0c2;
  --accent: #1f6f5c;
  --accent-ink: #ffffff;
  --stage: #e9e3d6;
  --shadow: 0 1px 2px rgba(32, 29, 24, 0.08);
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #171613;
    --panel: #22201c;
    --ink: #f1ece2;
    --muted: #a49c8e;
    --border: #3a352d;
    --accent: #59c3a8;
    --accent-ink: #0f1a17;
    --stage: #12110f;
    --shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font: 14px/1.45 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  background: var(--bg);
  color: var(--ink);
}
header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.5rem 1rem;
  padding: 1rem 1.25rem 0.25rem;
}
h1 { margin: 0; font-size: 1.1rem; font-weight: 650; }
#meta { color: var(--muted); font-size: 0.85rem; }
main {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(220px, 280px);
  gap: 1rem;
  padding: 0.75rem 1.25rem 1.5rem;
}
@media (max-width: 760px) { main { grid-template-columns: minmax(0, 1fr); } }
.stage-card, .controls {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 10px;
  box-shadow: var(--shadow);
}
.stage-card { padding: 1rem; display: flex; flex-direction: column; align-items: center; gap: 0.75rem; }
.stage-wrap {
  min-height: 180px;
  min-width: 180px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: var(--stage);
  border-radius: 8px;
  overflow: auto;
  max-width: 100%;
}
canvas { image-rendering: pixelated; display: block; }
.controls { padding: 0.9rem; display: flex; flex-direction: column; gap: 0.75rem; }
.field { display: flex; flex-direction: column; gap: 0.25rem; }
.field > span, .group-title { font-size: 0.75rem; letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
select, input[type="number"] {
  font: inherit;
  color: var(--ink);
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 0.35rem 0.5rem;
}
.row { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
button {
  font: inherit;
  color: var(--ink);
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 0.35rem 0.65rem;
  cursor: pointer;
}
button[aria-pressed="true"], button.active {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
}
.toggle { display: flex; align-items: center; gap: 0.4rem; }
#frame-readout { font-variant-numeric: tabular-nums; color: var(--muted); font-size: 0.85rem; }
#status { min-height: 1.2em; color: var(--muted); font-size: 0.8rem; }
</style>
</head>
<body>
<header>
  <h1>${safeTitle}</h1>
  <span id="meta"></span>
</header>
<main>
  <section class="stage-card" aria-label="Rig preview stage">
    <div class="stage-wrap">
      <canvas id="stage-canvas" width="64" height="64" role="img" aria-label="Animated rig preview"></canvas>
    </div>
    <div id="frame-readout" aria-live="polite">Frame 1 / 1</div>
  </section>
  <section class="controls" aria-label="Preview controls">
    <label class="field"><span>Action</span><select id="action-select" aria-label="Action selector"></select></label>
    <label class="field"><span>Direction</span><select id="direction-select" aria-label="Direction selector"></select></label>
    <div class="field">
      <span class="group-title">LUT</span>
      <div class="row" id="lut-controls" role="group" aria-label="LUT palette">
        <button type="button" class="lut active" data-lut="original" aria-pressed="true">original</button>
        <button type="button" class="lut" data-lut="ember" aria-pressed="false">ember</button>
        <button type="button" class="lut" data-lut="frost" aria-pressed="false">frost</button>
        <button type="button" class="lut" data-lut="forest" aria-pressed="false">forest</button>
      </div>
    </div>
    <label class="field"><span>Zoom</span><input id="zoom-input" type="number" min="1" max="16" step="1" value="8" aria-label="Integer zoom"></label>
    <div class="row" role="group" aria-label="Playback">
      <button id="play-toggle" type="button" aria-pressed="true">Pause</button>
      <button id="step-btn" type="button">Step</button>
    </div>
    <label class="field"><span>Outfit</span><select id="outfit-select" aria-label="Outfit toggle"></select></label>
    <label class="field"><span>Weapon</span><select id="weapon-select" aria-label="Weapon toggle"></select></label>
    <label class="field"><span>Hat</span><select id="hat-select" aria-label="Hat toggle"></select></label>
    <label class="toggle"><input id="vfx-toggle" type="checkbox" checked aria-label="VFX toggle"> <span>VFX</span></label>
    <div id="status" role="status"></div>
  </section>
</main>
<script>
(function () {
  'use strict';
  var BUNDLE = ${embeddedBundle};
  var EMBEDDED_VFX_BANK = ${embeddedVfx};
  var PALETTE_PRESETS = ['original', 'ember', 'frost', 'forest'];
  var PROFILE_DIRECTIONS = {
    side_chibi_64: { codes: ['R', 'L'], canonical: ['R'], mirror: [{ from: 'R', to: 'L', flipX: true }] },
    cozy_48: { codes: ['S', 'E', 'N', 'W'], canonical: ['S', 'E', 'N'], mirror: [{ from: 'E', to: 'W', flipX: true }] },
    cozy_48_iso8: { codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'], canonical: ['S', 'SE', 'E', 'NE', 'N'], mirror: [{ from: 'SE', to: 'SW', flipX: true }, { from: 'E', to: 'W', flipX: true }, { from: 'NE', to: 'NW', flipX: true }] },
    studio_64: { codes: ['S', 'E', 'N', 'W'], canonical: ['S', 'E', 'N'], mirror: [{ from: 'E', to: 'W', flipX: true }] },
    studio_64_iso8: { codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'], canonical: ['S', 'SE', 'E', 'NE', 'N'], mirror: [{ from: 'SE', to: 'SW', flipX: true }, { from: 'E', to: 'W', flipX: true }, { from: 'NE', to: 'NW', flipX: true }] },
    chibi_32: { codes: ['S', 'E', 'N', 'W'], canonical: ['S', 'E', 'N'], mirror: [{ from: 'E', to: 'W', flipX: true }] },
    chibi_32_iso8: { codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'], canonical: ['S', 'SE', 'E', 'NE', 'N'], mirror: [{ from: 'SE', to: 'SW', flipX: true }, { from: 'E', to: 'W', flipX: true }, { from: 'NE', to: 'NW', flipX: true }] },
    heroic_128: { codes: ['S', 'E', 'N', 'W'], canonical: ['S', 'E', 'N'], mirror: [{ from: 'E', to: 'W', flipX: true }] },
    heroic_128_iso8: { codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'], canonical: ['S', 'SE', 'E', 'NE', 'N'], mirror: [{ from: 'SE', to: 'SW', flipX: true }, { from: 'E', to: 'W', flipX: true }, { from: 'NE', to: 'NW', flipX: true }] },
    quad_pet_64: { codes: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'], canonical: ['S', 'SE', 'E', 'NE', 'N'], mirror: [{ from: 'SE', to: 'SW', flipX: true }, { from: 'E', to: 'W', flipX: true }, { from: 'NE', to: 'NW', flipX: true }] }
  };
  var LEGACY_SLOT_SCHEMA = {
    sockets: ['hand_R', 'hand_L', 'weapon_float', 'back', 'head_top'],
    equipmentSlots: [
      { id: 'hand_R', label: 'Main Hand', socket: 'hand_R', kind: 'weapon', acceptsGrip: ['1h', '2h'], defaultLayer: 'front' },
      { id: 'hand_L', label: 'Off Hand', socket: 'hand_L', kind: 'weapon', acceptsGrip: ['1h', 'offhand'], reservedByTwoHand: true, defaultLayer: 'back' },
      { id: 'weapon_float', label: 'Float Weapon', socket: 'weapon_float', kind: 'weapon', acceptsGrip: ['float'], defaultLayer: 'back' },
      { id: 'headgear', label: 'Headgear', socket: 'head_top', kind: 'hat', defaultLayer: 'front' },
      { id: 'back', label: 'Back', socket: 'back', kind: 'back', defaultLayer: 'back' }
    ],
    primaryWeaponSlot: 'hand_R',
    supportsSwappableHead: false
  };
  var DEFAULT_Z_ORDER = ['back', 'hair_back', 'base_body', 'outfit', 'hair_bangs', 'hair_top', 'front', 'outline'];
  var RENDER_SLOT_ORDER = ['hand_R', 'hand_L', 'weapon_float', 'back', 'headgear', 'neck', 'mouth'];

  var canvas = document.getElementById('stage-canvas');
  var ctx = canvas.getContext('2d');
  var actionSelect = document.getElementById('action-select');
  var directionSelect = document.getElementById('direction-select');
  var outfitSelect = document.getElementById('outfit-select');
  var weaponSelect = document.getElementById('weapon-select');
  var hatSelect = document.getElementById('hat-select');
  var vfxToggle = document.getElementById('vfx-toggle');
  var zoomInput = document.getElementById('zoom-input');
  var playToggle = document.getElementById('play-toggle');
  var stepBtn = document.getElementById('step-btn');
  var readout = document.getElementById('frame-readout');
  var statusEl = document.getElementById('status');
  var metaEl = document.getElementById('meta');
  var lutButtons = Array.prototype.slice.call(document.querySelectorAll('#lut-controls button'));

  function has(obj, key) { return obj != null && Object.prototype.hasOwnProperty.call(obj, key); }
  function setStatus(message) { statusEl.textContent = message || ''; }

  var directions = PROFILE_DIRECTIONS[BUNDLE.profile] || { codes: ['R', 'L'], canonical: ['R'], mirror: [] };
  var schema = BUNDLE.slotSchema || LEGACY_SLOT_SCHEMA;
  var slotSpecs = {};
  schema.equipmentSlots.forEach(function (spec) { slotSpecs[spec.id] = spec; });
  var slots = {};
  schema.equipmentSlots.forEach(function (spec) { slots[spec.id] = null; });

  var actionIds = Object.keys(BUNDLE.actions || {});
  var actionId = has(BUNDLE.actions, 'idle') ? 'idle' : actionIds[0];
  var direction = directions.canonical[0] || directions.codes[0];
  var outfitId = BUNDLE.defaultOutfit || null;
  var palette = 'original';
  var vfxBank = EMBEDDED_VFX_BANK || BUNDLE.vfxBank || null;
  var showVfx = BUNDLE.showVfx !== false;
  var zoom = 8;
  var elapsedMs = 0;
  var playing = true;
  var lastTs = null;
  var legacyCarryItemId = null;

  var stripCache = new WeakMap();

  function decodeBase64(input) {
    var bin = atob(input);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  }

  function decodeIndices(layer, expected) {
    var raw = decodeBase64(layer.indices);
    if ((layer.codec || 'raw-b64/1') === 'raw-b64/1') return raw;
    var out = new Uint8Array(expected);
    var o = 0;
    for (var i = 0; i + 1 < raw.length; i += 2) {
      var run = raw[i];
      var val = raw[i + 1];
      for (var k = 0; k < run && o < out.length; k += 1) out[o++] = val;
    }
    return out;
  }

  function renderIndices(layer, paletteSet, preset) {
    var colors = (paletteSet && paletteSet.luts && paletteSet.luts[preset]) || (paletteSet && paletteSet.palette) || [];
    var w = layer.width;
    var h = layer.height;
    var indices = decodeIndices(layer, w * h);
    var rgba = new Uint8ClampedArray(w * h * 4);
    for (var i = 0; i < indices.length; i += 1) {
      var idx = indices[i];
      if (idx === layer.transparentIndex || idx >= colors.length) continue;
      var c = colors[idx];
      var p = i * 4;
      rgba[p] = c[0];
      rgba[p + 1] = c[1];
      rgba[p + 2] = c[2];
      rgba[p + 3] = 255;
    }
    return { width: w, height: h, rgba: rgba };
  }

  function renderStrip(key, paletteSet, preset) {
    var byPreset = stripCache.get(key);
    if (!byPreset) {
      byPreset = new Map();
      stripCache.set(key, byPreset);
    }
    var rendered = byPreset.get(preset);
    if (!rendered) {
      rendered = renderIndices(key, paletteSet, preset);
      byPreset.set(preset, rendered);
    }
    return rendered;
  }

  function sliceCell(strip, cell, index) {
    var rgba = new Uint8ClampedArray(cell * cell * 4);
    for (var y = 0; y < cell; y += 1) {
      var start = (y * strip.width + index * cell) * 4;
      rgba.set(strip.rgba.subarray(start, start + cell * 4), y * cell * 4);
    }
    return { width: cell, height: cell, rgba: rgba };
  }

  function blit(dest, src, dx, dy) {
    for (var y = 0; y < src.height; y += 1) {
      var ty = dy + y;
      if (ty < 0 || ty >= dest.height) continue;
      for (var x = 0; x < src.width; x += 1) {
        var tx = dx + x;
        if (tx < 0 || tx >= dest.width) continue;
        var s = (y * src.width + x) * 4;
        if (src.rgba[s + 3] < 128) continue;
        var d = (ty * dest.width + tx) * 4;
        dest.rgba[d] = src.rgba[s];
        dest.rgba[d + 1] = src.rgba[s + 1];
        dest.rgba[d + 2] = src.rgba[s + 2];
        dest.rgba[d + 3] = src.rgba[s + 3];
      }
    }
  }

  function resizeNearest(src, width, height) {
    var rgba = new Uint8ClampedArray(width * height * 4);
    for (var y = 0; y < height; y += 1) {
      var sy = Math.min(src.height - 1, Math.floor(((y + 0.5) * src.height) / height));
      for (var x = 0; x < width; x += 1) {
        var sx = Math.min(src.width - 1, Math.floor(((x + 0.5) * src.width) / width));
        var s = (sy * src.width + sx) * 4;
        if (src.rgba[s + 3] < 128) continue;
        var d = (y * width + x) * 4;
        rgba[d] = src.rgba[s];
        rgba[d + 1] = src.rgba[s + 1];
        rgba[d + 2] = src.rgba[s + 2];
        rgba[d + 3] = src.rgba[s + 3];
      }
    }
    return { width: width, height: height, rgba: rgba };
  }

  function mirrorX(img) {
    var rgba = new Uint8ClampedArray(img.width * img.height * 4);
    for (var y = 0; y < img.height; y += 1) {
      for (var x = 0; x < img.width; x += 1) {
        var s = (y * img.width + (img.width - 1 - x)) * 4;
        var d = (y * img.width + x) * 4;
        rgba[d] = img.rgba[s];
        rgba[d + 1] = img.rgba[s + 1];
        rgba[d + 2] = img.rgba[s + 2];
        rgba[d + 3] = img.rgba[s + 3];
      }
    }
    return { width: img.width, height: img.height, rgba: rgba };
  }

  function drawGear(dest, gear, targetX, targetY, rotationDeg) {
    var rad = rotationDeg * Math.PI / 180;
    var cos = Math.cos(rad);
    var sin = Math.sin(rad);
    var src = gear.rgba;
    var sw = gear.width;
    var sh = gear.height;
    var ax = gear.anchor.x;
    var ay = gear.anchor.y;
    var corners = [[0, 0], [sw, 0], [0, sh], [sw, sh]];
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var c = 0; c < corners.length; c += 1) {
      var dx = corners[c][0] - ax;
      var dy = corners[c][1] - ay;
      var rx = dx * cos - dy * sin + targetX;
      var ry = dx * sin + dy * cos + targetY;
      if (rx < minX) minX = rx;
      if (rx > maxX) maxX = rx;
      if (ry < minY) minY = ry;
      if (ry > maxY) maxY = ry;
    }
    var x0 = Math.max(0, Math.floor(minX));
    var x1 = Math.min(dest.width - 1, Math.ceil(maxX));
    var y0 = Math.max(0, Math.floor(minY));
    var y1 = Math.min(dest.height - 1, Math.ceil(maxY));
    for (var y = y0; y <= y1; y += 1) {
      for (var x = x0; x <= x1; x += 1) {
        var tdx = x + 0.5 - targetX;
        var tdy = y + 0.5 - targetY;
        var gx = ax + tdx * cos + tdy * sin;
        var gy = ay - tdx * sin + tdy * cos;
        var ix = Math.floor(gx);
        var iy = Math.floor(gy);
        if (ix < 0 || ix >= sw || iy < 0 || iy >= sh) continue;
        var s = (iy * sw + ix) * 4;
        if (src[s + 3] < 128) continue;
        var d = (y * dest.width + x) * 4;
        dest.rgba[d] = src[s];
        dest.rgba[d + 1] = src[s + 1];
        dest.rgba[d + 2] = src[s + 2];
        dest.rgba[d + 3] = src[s + 3];
      }
    }
  }

  function legacyDirectionView(action) {
    return {
      strip: action.strip,
      hairLayers: action.hairLayers,
      outfits: action.outfits,
      sockets: action.sockets,
      zOrder: action.zOrder
    };
  }

  function resolveActionDirection(action, dir) {
    if (directions.codes.indexOf(dir) === -1) throw new Error('unknown direction ' + dir);
    var mirror = null;
    for (var i = 0; i < directions.mirror.length; i += 1) {
      if (directions.mirror[i].to === dir) { mirror = directions.mirror[i]; break; }
    }
    if (action.directions) {
      if (has(action.directions, dir)) return { view: action.directions[dir], mirrored: false };
      if (mirror && has(action.directions, mirror.from)) return { view: action.directions[mirror.from], mirrored: mirror.flipX };
      throw new Error('action ' + action.id + ' has no direction ' + dir);
    }
    var canonical = directions.canonical[0];
    if (dir === canonical) return { view: legacyDirectionView(action), mirrored: false };
    if (mirror && mirror.from === canonical) return { view: legacyDirectionView(action), mirrored: mirror.flipX };
    throw new Error('action ' + action.id + ' cannot resolve direction ' + dir);
  }

  function resolveView() {
    var action = BUNDLE.actions[actionId];
    if (!action) throw new Error('Unknown action: ' + actionId);
    var resolved = resolveActionDirection(action, direction);
    var frameCount = resolved.view.sockets.length;
    if (frameCount <= 0) throw new Error('action has no frames');
    return { action: action, view: resolved.view, mirrored: resolved.mirrored, frameCount: frameCount };
  }

  function frameIndexFor(elapsed, durationMs, frameCount, loop) {
    var index = Math.floor(elapsed / durationMs);
    return loop ? index % frameCount : Math.min(frameCount - 1, index);
  }

  function resolveGearSlot(slotId, gear, socket, actionName, frameIndex) {
    var overrides = BUNDLE.slotOverrides;
    var slot = slotId && overrides && overrides.slots ? overrides.slots[slotId] : undefined;
    var slotAll = slot && slot.all;
    var slotFrame = slot && slot.frames && slot.frames[actionName] ? slot.frames[actionName][String(frameIndex)] : undefined;
    var item = overrides && overrides.items ? overrides.items[gear.id] : undefined;
    var itemAll = item && item.all;
    var itemFrame = item && item.frames && item.frames[actionName] ? item.frames[actionName][String(frameIndex)] : undefined;
    var dx = ((slotFrame && slotFrame.dx) || 0) + ((itemFrame && itemFrame.dx) || 0);
    var dy = ((slotFrame && slotFrame.dy) || 0) + ((itemFrame && itemFrame.dy) || 0);
    var offsetX = gear.offset.x + ((itemAll && itemAll.offset && itemAll.offset.x) || 0) + ((slotAll && slotAll.offset && slotAll.offset.x) || 0) + dx;
    var offsetY = gear.offset.y + ((itemAll && itemAll.offset && itemAll.offset.y) || 0) + ((slotAll && slotAll.offset && slotAll.offset.y) || 0) + dy;
    var anchorX = itemAll && itemAll.anchor && itemAll.anchor.x !== undefined ? itemAll.anchor.x : (slotAll && slotAll.anchor && slotAll.anchor.x !== undefined ? slotAll.anchor.x : gear.anchor.x);
    var anchorY = itemAll && itemAll.anchor && itemAll.anchor.y !== undefined ? itemAll.anchor.y : (slotAll && slotAll.anchor && slotAll.anchor.y !== undefined ? slotAll.anchor.y : gear.anchor.y);
    var rotatesWithForearm = slotId !== 'weapon_float' && gear.rotateWithSocket;
    var baseRotation = rotatesWithForearm ? socket.angleDeg - gear.defaultAxisDeg : 0;
    var rotationDeg = baseRotation + ((itemAll && itemAll.rotationDeg) || 0) + ((slotAll && slotAll.rotationDeg) || 0) + ((slotFrame && slotFrame.angleDeg) || 0) + ((itemFrame && itemFrame.angleDeg) || 0);
    var layer = (itemFrame && itemFrame.layer) || (slotFrame && slotFrame.layer) || (itemAll && itemAll.layer) || (slotAll && slotAll.layer) || socket.layer;
    var scale = (itemAll && itemAll.scale !== undefined ? itemAll.scale : 1) * (slotAll && slotAll.scale !== undefined ? slotAll.scale : 1);
    var gearMode = gear.hairMode !== undefined ? gear.hairMode : (gear.hidesHairTop === true ? 'hat' : gear.hidesHairTop === false ? 'accessory' : undefined);
    var legacyItemMode = itemAll && itemAll.hidesHairTop !== undefined ? (itemAll.hidesHairTop ? 'hat' : 'accessory') : undefined;
    var hairMode = (itemAll && itemAll.hairMode) || legacyItemMode || gearMode || 'accessory';
    return { dx: dx, dy: dy, offsetX: offsetX, offsetY: offsetY, anchorX: anchorX, anchorY: anchorY, rotationDeg: rotationDeg, layer: layer, scale: scale, hairMode: hairMode };
  }

  function resolveHairTopSlot(actionName, frameIndex) {
    var overrides = BUNDLE.slotOverrides;
    var slot = overrides && overrides.slots ? overrides.slots.hair_top : undefined;
    var all = slot && slot.all;
    var frame = slot && slot.frames && slot.frames[actionName] ? slot.frames[actionName][String(frameIndex)] : undefined;
    var dx = ((all && all.offset && all.offset.x) || 0) + ((frame && frame.dx) || 0);
    var dy = ((all && all.offset && all.offset.y) || 0) + ((frame && frame.dy) || 0);
    var anchor = { x: (all && all.anchor && all.anchor.x) || 0, y: (all && all.anchor && all.anchor.y) || 0 };
    var rotationDeg = ((all && all.rotationDeg) || 0) + ((frame && frame.angleDeg) || 0);
    var layer = (frame && frame.layer) || (all && all.layer) || 'front';
    var scale = all && all.scale !== undefined ? all.scale : 1;
    var active = dx !== 0 || dy !== 0 || anchor.x !== 0 || anchor.y !== 0 || rotationDeg !== 0 || layer !== 'front' || scale !== 1;
    return { dx: dx, dy: dy, anchor: anchor, rotationDeg: rotationDeg, layer: layer, scale: scale, active: active };
  }

  function resolveVfxFrames(refs, frameIndex) {
    if (!vfxBank || !vfxBank.assets || !refs || refs.length === 0) return [];
    var result = [];
    for (var i = 0; i < refs.length; i += 1) {
      var ref = refs[i];
      if (frameIndex < ref.triggerFrame) continue;
      if (ref.endFrame !== undefined && frameIndex > ref.endFrame) continue;
      var asset = vfxBank.assets[ref.vfxId];
      if (!asset || !asset.strip) continue;
      var frameCount = asset.strip.width / asset.cell;
      var localFrame = frameIndex - ref.triggerFrame;
      var assetFrame = asset.loop ? localFrame % frameCount : Math.min(localFrame, frameCount - 1);
      result.push({ asset: asset, frameIndex: assetFrame, layer: ref.layer, offset: ref.offset || { x: 0, y: 0 }, anchor: ref.anchor });
    }
    return result;
  }

  function headgearHairMode(attachments) {
    var mode = null;
    for (var i = 0; i < attachments.length; i += 1) {
      var att = attachments[i];
      if (att.gear.mount !== 'headwear') continue;
      var next = att.hairMode || att.gear.hairMode || 'accessory';
      if (next === 'helmet') return 'helmet';
      if (next === 'hat') mode = 'hat';
      else if (mode === null) mode = 'accessory';
    }
    return mode;
  }

  function composeFrame() {
    var resolved = resolveView();
    var action = resolved.action;
    var view = resolved.view;
    var frameIndex = frameIndexFor(elapsedMs, action.frameDurationMs, resolved.frameCount, action.loop);
    var frame = view.sockets[frameIndex];
    if (!frame) throw new Error('missing frame ' + frameIndex);
    var cell = BUNDLE.cell;
    var base = sliceCell(renderStrip(view.strip, view.strip, palette), cell, frameIndex);
    var dest = { width: cell, height: cell, rgba: new Uint8ClampedArray(cell * cell * 4) };
    var sockets = frame.sockets || {};

    var outfitSet = outfitId !== null && view.outfits && has(view.outfits, outfitId) ? view.outfits[outfitId] : undefined;
    var outfitFrame = outfitSet && outfitSet.frames ? outfitSet.frames[frameIndex] : undefined;
    var outfit = outfitSet && outfitFrame ? renderStrip(outfitFrame, outfitSet, palette) : undefined;
    var outfitInfo = outfitId !== null && BUNDLE.outfits && has(BUNDLE.outfits, outfitId) ? BUNDLE.outfits[outfitId] : undefined;
    var isCompleteSkin = outfit !== undefined && outfitInfo && outfitInfo.composition === 'complete';
    var outfitCoverage = (outfitInfo && outfitInfo.coverage) || 'body';
    var headOcclude = (outfitInfo && outfitInfo.headOcclude) || (outfitCoverage === 'full_head' ? 'full' : 'none');
    var suppressHeadgear = outfitInfo && outfitInfo.suppressesHeadgear !== undefined ? outfitInfo.suppressesHeadgear : outfitCoverage === 'full_head';

    var hair = undefined;
    if (!isCompleteSkin) {
      var hairSet = view.hairLayers;
      var hairFrame = undefined;
      if (hairSet && hairSet.frames) {
        hairFrame = hairSet.frames[frameIndex];
        if (!hairFrame) {
          for (var hi = 0; hi < hairSet.frames.length; hi += 1) {
            if (hairSet.frames[hi].frame === frameIndex + 1) { hairFrame = hairSet.frames[hi]; break; }
          }
        }
      }
      if (hairSet && hairFrame) {
        hair = {
          bangs: renderStrip(hairFrame.hair_bangs, hairSet, palette),
          back: renderStrip(hairFrame.hair_back, hairSet, palette),
          top: renderStrip(hairFrame.hair_top, hairSet, palette)
        };
      }
    }

    var attachments = [];
    var hatResolvedMode = null;
    for (var si = 0; si < RENDER_SLOT_ORDER.length; si += 1) {
      var slotId = RENDER_SLOT_ORDER[si];
      var spec = slotSpecs[slotId];
      if (!spec) continue;
      var itemId = slots[slotId] || null;
      if (itemId === null) continue;
      var gear = has(BUNDLE.weapons, itemId) ? BUNDLE.weapons[itemId] : (has(BUNDLE.hats, itemId) ? BUNDLE.hats[itemId] : undefined);
      if (!gear) continue;
      var socketId = spec.socket;
      var overrideSlotId = slotId === 'neck' || slotId === 'mouth' ? undefined : slotId;
      if (slotId === 'hand_R' && legacyCarryItemId !== null && itemId === legacyCarryItemId && schema.primaryWeaponSlot === 'hand_R' && (slots.weapon_float || null) === null) {
        var overrideCarry = BUNDLE.slotOverrides && BUNDLE.slotOverrides.items && BUNDLE.slotOverrides.items[gear.id] && BUNDLE.slotOverrides.items[gear.id].all ? BUNDLE.slotOverrides.items[gear.id].all.carryMode : undefined;
        var carry = overrideCarry || (action.weaponSocket === 'hand_R' ? 'hand' : 'float');
        socketId = carry === 'hand' ? 'hand_R' : carry === 'back' ? 'back' : 'weapon_float';
        overrideSlotId = carry === 'hand' ? 'weapon' : 'weapon_float';
      }
      var socket = sockets[socketId];
      if (!socket) continue;
      var resolvedGear = resolveGearSlot(overrideSlotId, gear, socket, actionId, frameIndex);
      if (spec.kind === 'hat') {
        if (suppressHeadgear) continue;
        hatResolvedMode = resolvedGear.hairMode;
      }
      var renderedGear = renderStrip(gear.sprite, gear.sprite, palette);
      attachments.push({
        gear: {
          width: renderedGear.width,
          height: renderedGear.height,
          rgba: renderedGear.rgba,
          anchor: { x: resolvedGear.anchorX, y: resolvedGear.anchorY },
          mount: gear.mount,
          rotateWithSocket: gear.rotateWithSocket,
          defaultAxisDeg: gear.defaultAxisDeg,
          hairMode: resolvedGear.hairMode
        },
        socket: socketId,
        layer: resolvedGear.layer,
        offset: { x: resolvedGear.offsetX, y: resolvedGear.offsetY },
        rotationDeg: resolvedGear.rotationDeg,
        scale: resolvedGear.scale,
        hairMode: resolvedGear.hairMode
      });
    }

    var layers = { back: [], front: [] };
    for (var ai = 0; ai < attachments.length; ai += 1) {
      var att = attachments[ai];
      var attSocket = sockets[att.socket];
      if (!attSocket) continue;
      var attLayer = att.layer || attSocket.layer;
      layers[attLayer].push(att);
    }
    ['back', 'front'].forEach(function (layerName) {
      layers[layerName].sort(function (a, b) {
        return ((sockets[a.socket] && sockets[a.socket].z) || 0) - ((sockets[b.socket] && sockets[b.socket].z) || 0);
      });
    });

    function drawAttachments(layerName) {
      var list = layers[layerName];
      for (var i = 0; i < list.length; i += 1) {
        var a = list[i];
        var s = sockets[a.socket];
        if (!s) continue;
        var gearSprite = a.gear;
        if (a.scale !== undefined && a.scale !== 1) {
          var rw = Math.max(1, Math.round(gearSprite.width * a.scale));
          var rh = Math.max(1, Math.round(gearSprite.height * a.scale));
          var resized = resizeNearest(gearSprite, rw, rh);
          gearSprite = {
            width: resized.width,
            height: resized.height,
            rgba: resized.rgba,
            anchor: { x: gearSprite.anchor.x * a.scale, y: gearSprite.anchor.y * a.scale },
            mount: gearSprite.mount,
            rotateWithSocket: gearSprite.rotateWithSocket,
            defaultAxisDeg: gearSprite.defaultAxisDeg,
            hairMode: gearSprite.hairMode
          };
        }
        drawGear(dest, gearSprite, s.x + (a.offset.x || 0), s.y + (a.offset.y || 0), a.rotationDeg || 0);
      }
    }

    var actionDef = BUNDLE.actions[actionId];
    var vfxRefs = (BUNDLE.slotOverrides && BUNDLE.slotOverrides.vfx && has(BUNDLE.slotOverrides.vfx, actionId))
      ? BUNDLE.slotOverrides.vfx[actionId]
      : (action.taxonomy && action.taxonomy.vfxRefs ? action.taxonomy.vfxRefs : []);
    var vfxFrames = showVfx ? resolveVfxFrames(vfxRefs, frameIndex) : [];

    function drawVfx(layerName) {
      for (var i = 0; i < vfxFrames.length; i += 1) {
        var vfx = vfxFrames[i];
        if (vfx.layer !== layerName) continue;
        var anchorX = cell / 2;
        var anchorY = cell / 2;
        if (typeof vfx.anchor === 'string') {
          var anchorSocket = sockets[vfx.anchor];
          if (!anchorSocket) continue;
          anchorX = anchorSocket.x;
          anchorY = anchorSocket.y;
        } else if (vfx.anchor) {
          anchorX = vfx.anchor.x;
          anchorY = vfx.anchor.y;
        }
        var vfxStrip = renderStrip(vfx.asset.strip, vfx.asset.strip, palette);
        var vfxFrame = sliceCell(vfxStrip, vfx.asset.cell, vfx.frameIndex);
        blit(dest, vfxFrame, Math.round(anchorX - vfxFrame.width / 2 + vfx.offset.x), Math.round(anchorY - vfxFrame.height / 2 + vfx.offset.y));
      }
    }

    var headMode = headgearHairMode(attachments);
    var showBangs = headOcclude !== 'full';
    var showBack = headMode !== 'helmet' && headOcclude !== 'full';
    var showTop = (headMode === null || headMode === 'accessory') && headOcclude !== 'full' && headOcclude !== 'top';
    var topTransform = resolveHairTopSlot(actionId, frameIndex);
    var topTransformed = showTop && hair && topTransform.active;

    function drawHairTop() {
      if (!hair || !showTop || !topTransform.active) return;
      var scale = topTransform.scale || 1;
      var resized = scale !== 1
        ? resizeNearest(hair.top, Math.max(1, Math.round(hair.top.width * scale)), Math.max(1, Math.round(hair.top.height * scale)))
        : hair.top;
      var gearSprite = {
        width: resized.width,
        height: resized.height,
        rgba: resized.rgba,
        anchor: { x: (topTransform.anchor.x || 0) * scale, y: (topTransform.anchor.y || 0) * scale },
        mount: 'headwear',
        rotateWithSocket: false
      };
      drawGear(dest, gearSprite, topTransform.dx || 0, topTransform.dy || 0, topTransform.rotationDeg || 0);
    }

    var zOrder = view.zOrder || DEFAULT_Z_ORDER;
    var hasOutline = zOrder.indexOf('outline') !== -1;
    drawVfx('back');
    for (var zi = 0; zi < zOrder.length; zi += 1) {
      var layerName = zOrder[zi];
      if (layerName === 'back') {
        if (!isCompleteSkin && topTransformed && topTransform.layer === 'back') drawHairTop();
        drawAttachments('back');
      } else if (layerName === 'hair_back') {
        if (!isCompleteSkin && showBack && hair) blit(dest, hair.back, 0, 0);
      } else if (layerName === 'base_body') {
        if (!isCompleteSkin) blit(dest, base, 0, 0);
      } else if (layerName === 'outfit') {
        if (outfit) blit(dest, outfit, 0, 0);
      } else if (layerName === 'hair_bangs') {
        if (!isCompleteSkin && showBangs && hair) blit(dest, hair.bangs, 0, 0);
      } else if (layerName === 'hair_top') {
        if (!isCompleteSkin) {
          if (showTop && hair && !topTransformed) blit(dest, hair.top, 0, 0);
          else if (topTransformed && topTransform.layer !== 'back') drawHairTop();
        }
      } else if (layerName === 'front') {
        drawAttachments('front');
      } else if (layerName === 'outline') {
        drawVfx('front');
      }
    }
    if (!hasOutline) drawVfx('front');
    var result = resolved.mirrored ? mirrorX(dest) : dest;
    return { frame: result, frameIndex: frameIndex, frameCount: resolved.frameCount, action: actionDef };
  }

  function applyZoom() {
    var next = Number(zoomInput.value);
    if (!isFinite(next) || next < 1 || next > 16) {
      next = 1;
      zoomInput.value = '1';
    }
    zoom = Math.max(1, Math.min(16, Math.floor(next)));
    canvas.style.width = String(BUNDLE.cell * zoom) + 'px';
    canvas.style.height = String(BUNDLE.cell * zoom) + 'px';
  }

  function paint() {
    try {
      var composed = composeFrame();
      var frame = composed.frame;
      if (canvas.width !== BUNDLE.cell) canvas.width = BUNDLE.cell;
      if (canvas.height !== BUNDLE.cell) canvas.height = BUNDLE.cell;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var image = ctx.createImageData(frame.width, frame.height);
      image.data.set(frame.rgba);
      ctx.putImageData(image, 0, 0);
      applyZoom();
      readout.textContent = 'Frame ' + (composed.frameIndex + 1) + ' / ' + composed.frameCount + ' · ' + actionId + ' · ' + direction;
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    }
  }

  function schedule() {
    if (!playing) return;
    requestAnimationFrame(function (ts) {
      if (!playing) return;
      if (lastTs !== null) elapsedMs += Math.max(0, ts - lastTs);
      lastTs = ts;
      paint();
      schedule();
    });
  }

  function setPlaying(next) {
    playing = next;
    lastTs = null;
    playToggle.textContent = playing ? 'Pause' : 'Play';
    playToggle.setAttribute('aria-pressed', playing ? 'true' : 'false');
    if (playing) schedule();
  }

  function setSlot(slotId, itemId) {
    if (!slotSpecs[slotId]) return;
    slots[slotId] = itemId;
    if (slotId === 'hand_R') legacyCarryItemId = null;
  }

  function populateSelect(select, entries, selected) {
    select.textContent = '';
    entries.forEach(function (entry) {
      var option = document.createElement('option');
      option.value = entry.value;
      option.textContent = entry.label;
      select.appendChild(option);
    });
    select.value = selected;
  }

  function setActiveLut(next) {
    palette = next;
    lutButtons.forEach(function (button) {
      var active = button.getAttribute('data-lut') === next;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  metaEl.textContent = BUNDLE.id + ' · ' + BUNDLE.profile + ' · ' + BUNDLE.cell + 'px';

  populateSelect(actionSelect, actionIds.map(function (id) {
    var action = BUNDLE.actions[id];
    return { value: id, label: action && action.label ? action.label : id };
  }), actionId);
  populateSelect(directionSelect, directions.codes.map(function (code) { return { value: code, label: code }; }), direction);
  var outfitEntries = [{ value: '', label: 'None' }];
  Object.keys(BUNDLE.outfits || {}).forEach(function (id) {
    var info = BUNDLE.outfits[id];
    outfitEntries.push({ value: id, label: info && info.label ? info.label : id });
  });
  populateSelect(outfitSelect, outfitEntries, outfitId || '');
  var weaponEntries = [{ value: '', label: 'None' }];
  Object.keys(BUNDLE.weapons || {}).forEach(function (id) {
    var gear = BUNDLE.weapons[id];
    weaponEntries.push({ value: id, label: gear && gear.label ? gear.label : id });
  });
  populateSelect(weaponSelect, weaponEntries, '');
  var hatEntries = [{ value: '', label: 'None' }];
  Object.keys(BUNDLE.hats || {}).forEach(function (id) {
    var gear = BUNDLE.hats[id];
    hatEntries.push({ value: id, label: gear && gear.label ? gear.label : id });
  });
  populateSelect(hatSelect, hatEntries, '');

  if (!vfxBank) {
    vfxToggle.checked = false;
    vfxToggle.disabled = true;
    showVfx = false;
  } else {
    vfxToggle.checked = showVfx;
  }

  actionSelect.addEventListener('change', function () {
    actionId = actionSelect.value;
    elapsedMs = 0;
    lastTs = null;
    paint();
  });
  directionSelect.addEventListener('change', function () {
    direction = directionSelect.value;
    paint();
  });
  lutButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      setActiveLut(button.getAttribute('data-lut'));
      paint();
    });
  });
  zoomInput.addEventListener('input', applyZoom);
  zoomInput.addEventListener('change', function () { applyZoom(); paint(); });
  playToggle.addEventListener('click', function () { setPlaying(!playing); });
  stepBtn.addEventListener('click', function () {
    try {
      setPlaying(false);
      var resolved = resolveView();
      var frameIndex = frameIndexFor(elapsedMs, resolved.action.frameDurationMs, resolved.frameCount, resolved.action.loop);
      elapsedMs = (frameIndex + 1) * resolved.action.frameDurationMs;
      paint();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    }
  });
  outfitSelect.addEventListener('change', function () {
    outfitId = outfitSelect.value || null;
    paint();
  });
  weaponSelect.addEventListener('change', function () {
    try {
      var value = weaponSelect.value || null;
      if (value !== null) {
        var weapon = BUNDLE.weapons[value];
        var gear = weapon;
        if (gear && gear.compatibleSlots && schema.primaryWeaponSlot && gear.compatibleSlots.indexOf(schema.primaryWeaponSlot) === -1) {
          setStatus('Weapon is not compatible with ' + schema.primaryWeaponSlot);
          weaponSelect.value = '';
          return;
        }
      }
      var primarySlot = schema.primaryWeaponSlot || (slotSpecs.hand_R ? 'hand_R' : 'weapon_float');
      setSlot(primarySlot, value);
      legacyCarryItemId = primarySlot === 'hand_R' && value !== null ? value : null;
      setStatus('');
      paint();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    }
  });
  hatSelect.addEventListener('change', function () {
    try {
      if (!slotSpecs.headgear) return;
      setSlot('headgear', hatSelect.value || null);
      setStatus('');
      paint();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    }
  });
  vfxToggle.addEventListener('change', function () {
    showVfx = vfxToggle.checked;
    paint();
  });

  applyZoom();
  setActiveLut('original');
  paint();
  setPlaying(true);
})();
</script>
</body>
</html>
`;
  return html;
}
