// <define:__PXS_UI_HTML__>
var define_PXS_UI_HTML_default = { "file-viewer.html": `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<title>PXS-Rig Viewer</title>
<style>
  :root {
    color-scheme: light dark;
    --pxs-bg: #ffffff;
    --pxs-surface: #f4f5f8;
    --pxs-fg: #16181d;
    --pxs-muted: #5a6373;
    --pxs-border: #d7dbe3;
    --pxs-accent: #6d28d9;
    --pxs-accent-fg: #ffffff;
    --pxs-danger: #b42318;
    --pxs-danger-bg: #fef3f2;
    --pxs-radius: 10px;
    --font-sans: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --pxs-bg: #15171c;
      --pxs-surface: #1d2028;
      --pxs-fg: #eef1f6;
      --pxs-muted: #9aa4b5;
      --pxs-border: #2e3340;
      --pxs-accent: #a78bfa;
      --pxs-accent-fg: #14121f;
      --pxs-danger: #fda29b;
      --pxs-danger-bg: #2a1717;
    }
  }
  :root[data-theme="dark"] {
    --pxs-bg: #15171c;
    --pxs-surface: #1d2028;
    --pxs-fg: #eef1f6;
    --pxs-muted: #9aa4b5;
    --pxs-border: #2e3340;
    --pxs-accent: #a78bfa;
    --pxs-accent-fg: #14121f;
    --pxs-danger: #fda29b;
    --pxs-danger-bg: #2a1717;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: transparent; }
  body {
    min-height: 100vh;
    font-family: var(--font-sans);
    color: var(--pxs-fg);
    background: var(--pxs-bg);
  }
  #viewer {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
    height: 100%;
    min-height: 100vh;
    padding: 12px;
    background: var(--pxs-bg);
    color: var(--pxs-fg);
    border: 1px solid var(--pxs-border);
    border-radius: var(--pxs-radius);
  }
  header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  #file-name { font-size: 14px; font-weight: 600; }
  #rig-sub { margin-left: 8px; font-size: 12px; color: var(--pxs-muted); font-family: var(--font-mono); }
  #status { font-size: 12px; color: var(--pxs-muted); }
  #status.error { color: var(--pxs-danger); }
  #stage {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    min-height: 224px;
    padding: 8px;
    background: var(--pxs-surface);
    border: 1px solid var(--pxs-border);
    border-radius: 8px;
  }
  #stage[hidden] { display: none; }
  #canvas {
    image-rendering: pixelated;
    image-rendering: crisp-edges;
    display: block;
    max-width: 100%;
    height: auto;
  }
  #error {
    padding: 12px;
    border: 1px solid var(--pxs-danger);
    border-radius: 8px;
    background: var(--pxs-danger-bg);
    color: var(--pxs-danger);
    font-size: 13px;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  #metadata {
    margin: 0;
    padding: 8px;
    font-family: var(--font-mono);
    font-size: 11px;
    line-height: 1.5;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: var(--pxs-surface);
    border: 1px solid var(--pxs-border);
    border-radius: 8px;
  }
  #timeline-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  #timeline {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    flex: 1;
    min-width: 0;
  }
  .timeline-frame {
    min-width: 26px;
    padding: 2px 6px;
    font-family: var(--font-mono);
    font-weight: 500;
  }
  .timeline-frame.active {
    background: var(--pxs-accent);
    color: var(--pxs-accent-fg);
    border-color: transparent;
  }
  #frame-label { font-size: 12px; color: var(--pxs-muted); font-family: var(--font-mono); }
  #controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--pxs-muted);
  }
  select, button {
    font: inherit;
    font-size: 12px;
    color: var(--pxs-fg);
    background: var(--pxs-surface);
    border: 1px solid var(--pxs-border);
    border-radius: 6px;
    padding: 4px 8px;
  }
  select:disabled { opacity: 0.55; }
  button { cursor: pointer; font-weight: 600; }
  button:disabled { opacity: 0.5; cursor: not-allowed; }
  #play { min-width: 64px; }
  #snippet-panel {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    background: var(--pxs-surface);
    border: 1px solid var(--pxs-border);
    border-radius: 8px;
  }
  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  #snippet-panel h2 {
    margin: 0;
    font-size: 11px;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--pxs-muted);
  }
  .snippet {
    margin: 0;
    padding: 6px 8px;
    font-family: var(--font-mono);
    font-size: 11px;
    line-height: 1.45;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: var(--pxs-bg);
    border: 1px solid var(--pxs-border);
    border-radius: 6px;
  }
  #copy-status { font-size: 12px; color: var(--pxs-muted); }
  footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  #save-outfit {
    background: var(--pxs-accent);
    color: var(--pxs-accent-fg);
    border-color: transparent;
  }
  #save-status { font-size: 12px; color: var(--pxs-muted); }
</style>
</head>
<body>
<main id="viewer">
  <header>
    <div>
      <strong id="file-name">PXS-Rig Viewer</strong><span id="rig-sub">connecting</span>
    </div>
    <span id="status" role="status" aria-live="polite">Connecting to host…</span>
  </header>
  <div id="stage">
    <canvas id="canvas" width="192" height="240" aria-label="Animated PXS-Rig character preview"></canvas>
  </div>
  <div id="error" role="alert" hidden></div>
  <div id="timeline-wrap">
    <div id="timeline" role="group" aria-label="Frame Timeline"></div>
    <span id="frame-label">Frame 0 / 0</span>
  </div>
  <div id="controls">
    <label for="action">Action
      <select id="action" aria-label="Action selector"></select>
    </label>
    <label for="direction">Direction
      <select id="direction" aria-label="Direction selector"></select>
    </label>
    <label for="lut">LUT
      <select id="lut" aria-label="Color LUT selector">
        <option value="original">original</option>
        <option value="ember">ember</option>
        <option value="frost">frost</option>
        <option value="forest">forest</option>
      </select>
    </label>
    <label for="outfit">Outfit
      <select id="outfit" aria-label="Outfit selector" disabled></select>
    </label>
    <label for="scale">Zoom
      <select id="scale" aria-label="Zoom selector">
        <option value="1">1x</option>
        <option value="2">2x</option>
        <option value="3">3x</option>
        <option value="4">4x</option>
        <option value="5">5x</option>
        <option value="6">6x</option>
        <option value="7">7x</option>
        <option value="8">8x</option>
      </select>
    </label>
    <button id="play" type="button" aria-label="Toggle play or pause">Pause</button>
    <button id="step" type="button" aria-label="Step to next frame">Step</button>
  </div>
  <pre id="metadata" aria-label="Metadata summary"></pre>
  <section id="snippet-panel" aria-label="Integration Snippet">
    <div class="section-head">
      <h2>Integration Snippet</h2>
      <button id="copy-snippet" type="button">Copy</button>
      <span id="copy-status" role="status" aria-live="polite"></span>
    </div>
    <pre id="snippet-html" class="snippet"></pre>
    <pre id="snippet-js" class="snippet"></pre>
  </section>
  <footer>
    <button id="save-outfit" type="button" hidden disabled>Save Default Outfit</button>
    <span id="save-status" role="status" aria-live="polite"></span>
  </footer>
</main>
<script>
"use strict";
var PXSPlayer = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // packages/mcp-studio/src/ui/player.ts
  var player_exports = {};
  __export(player_exports, {
    DEFAULT_LUT: () => DEFAULT_LUT,
    DIRECTION_ORDER: () => DIRECTION_ORDER,
    MAX_FRAME_COUNT: () => MAX_FRAME_COUNT,
    MAX_FRAME_DIMENSION: () => MAX_FRAME_DIMENSION,
    MAX_STRIP_PIXELS: () => MAX_STRIP_PIXELS,
    MAX_VIEWPORT_DIMENSION: () => MAX_VIEWPORT_DIMENSION,
    RigPlayer: () => RigPlayer,
    actionNames: () => actionNames,
    advancePlayback: () => advancePlayback,
    buildFramePlan: () => buildFramePlan,
    buildIntegrationSnippet: () => buildIntegrationSnippet,
    computeDrawGeometry: () => computeDrawGeometry,
    computeViewport: () => computeViewport,
    decodeBase64: () => decodeBase64,
    decodeBase64Text: () => decodeBase64Text,
    decodeIndices: () => decodeIndices,
    decodeVfxAsset: () => decodeVfxAsset,
    defaultScaleForViewport: () => defaultScaleForViewport,
    directionKeys: () => directionKeys,
    documentCanvasFactory: () => documentCanvasFactory,
    frameIndexAt: () => frameIndexAt,
    renderFramePlan: () => renderFramePlan,
    resolveOutfit: () => resolveOutfit,
    resolveView: () => resolveView,
    selectPalette: () => selectPalette,
    vfxRefsForFrame: () => vfxRefsForFrame
  });
  var DIRECTION_ORDER = ["S", "SE", "E", "NE", "N", "NW", "W", "SW"];
  var DEFAULT_LUT = "original";
  var MAX_FRAME_DIMENSION = 4096;
  var MAX_STRIP_PIXELS = 16 * 1024 * 1024;
  var MAX_FRAME_COUNT = 4096;
  var MAX_VIEWPORT_DIMENSION = 4096;
  function boundedDimension(value, fallback, label, max) {
    const parsed = typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
    if (parsed > max) throw new Error(\`\${label} \${parsed} exceeds the \${max} pixel limit\`);
    return parsed;
  }
  function resolveStripGeometry(rawCell, strip, defaultCell, label) {
    const fallbackHeight = typeof strip.height === "number" && Number.isFinite(strip.height) && strip.height > 0 && strip.height <= MAX_FRAME_DIMENSION ? Math.floor(strip.height) : defaultCell;
    const cell = boundedDimension(rawCell, fallbackHeight, \`\${label} cell\`, MAX_FRAME_DIMENSION);
    const stripWidth = boundedDimension(strip.width, cell, \`\${label} strip width\`, MAX_STRIP_PIXELS);
    const stripHeight = boundedDimension(strip.height, cell, \`\${label} strip height\`, MAX_FRAME_DIMENSION);
    if (stripWidth * stripHeight > MAX_STRIP_PIXELS) {
      throw new Error(\`\${label} strip dimensions \${stripWidth}x\${stripHeight} exceed the \${MAX_STRIP_PIXELS} pixel limit\`);
    }
    const frameCount = Math.max(1, Math.floor(stripWidth / cell));
    if (frameCount > MAX_FRAME_COUNT) {
      throw new Error(\`\${label} frame count \${frameCount} exceeds the \${MAX_FRAME_COUNT} frame limit\`);
    }
    return { cell, stripWidth, stripHeight, frameCount };
  }
  function decodeBase64(text) {
    const binary = atob(String(text || ""));
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  }
  function decodeBase64Text(base64, maxBytes) {
    const bytes = decodeBase64(base64);
    if (typeof maxBytes === "number" && bytes.byteLength > maxBytes) {
      throw new Error(\`decoded data is \${bytes.byteLength} bytes, exceeding the \${maxBytes} byte limit\`);
    }
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }
  function decodeIndices(sprite, expectedLength) {
    const codec = typeof sprite.codec === "string" && sprite.codec.length > 0 ? sprite.codec : "raw-b64/1";
    const raw = decodeBase64(typeof sprite.indices === "string" ? sprite.indices : "");
    if (codec === "raw-b64/1") {
      if (typeof expectedLength === "number" && raw.length !== expectedLength) {
        throw new Error("raw-b64/1 length mismatch");
      }
      if (raw.length > MAX_STRIP_PIXELS) {
        throw new Error(\`decoded sprite length \${raw.length} exceeds the \${MAX_STRIP_PIXELS} pixel limit\`);
      }
      return raw;
    }
    if (codec !== "rle-b64/1") throw new Error("Unsupported indices codec: " + String(codec));
    if (raw.length % 2 !== 0) throw new Error("rle-b64/1 truncated run/value pair");
    let length;
    if (typeof expectedLength === "number") {
      if (!Number.isInteger(expectedLength) || expectedLength < 0 || expectedLength > MAX_STRIP_PIXELS) {
        throw new Error(\`declared sprite length \${expectedLength} exceeds the \${MAX_STRIP_PIXELS} pixel limit\`);
      }
      length = expectedLength;
    } else {
      length = rleDecodedLength(raw);
      if (length > MAX_STRIP_PIXELS) {
        throw new Error(\`RLE decoded length \${length} exceeds the \${MAX_STRIP_PIXELS} pixel limit\`);
      }
    }
    const out = new Uint8Array(length);
    let cursor = 0;
    for (let i = 0; i < raw.length; i += 2) {
      const run = raw[i];
      const value = raw[i + 1];
      if (run === 0) throw new Error("rle-b64/1 invalid zero run");
      if (cursor + run > length) throw new Error("rle-b64/1 overrun");
      out.fill(value, cursor, cursor + run);
      cursor += run;
    }
    if (cursor !== length) throw new Error("rle-b64/1 decoded length mismatch");
    return out;
  }
  function rleDecodedLength(raw) {
    let total = 0;
    for (let i = 0; i < raw.length; i += 2) total += raw[i];
    return total;
  }
  function directionKeys(action) {
    if (!action || !action.directions || typeof action.directions !== "object") return [];
    const dirs = Object.keys(action.directions);
    const ordered = DIRECTION_ORDER.filter((key) => dirs.includes(key));
    for (const key of dirs) {
      if (!ordered.includes(key)) ordered.push(key);
    }
    return ordered;
  }
  function actionNames(rig) {
    return rig && rig.actions && typeof rig.actions === "object" ? Object.keys(rig.actions) : [];
  }
  function resolveView(rig, actionName, directionName) {
    const names = actionNames(rig);
    if (names.length === 0) return null;
    const chosen = actionName && names.includes(actionName) ? actionName : names.includes("idle") ? "idle" : names[0];
    const action = rig.actions[chosen];
    if (!action || typeof action !== "object") return null;
    if (action.strip && typeof action.strip.indices === "string") {
      return {
        action,
        actionName: chosen,
        directionKey: null,
        entry: action,
        strip: action.strip,
        outfitSource: action.outfits && typeof action.outfits === "object" ? action.outfits : {}
      };
    }
    if (action.directions && typeof action.directions === "object") {
      const namesForAction = Object.keys(action.directions);
      if (namesForAction.length === 0) return null;
      const preferred = directionName && action.directions[directionName] ? directionName : namesForAction.includes("S") ? "S" : namesForAction[0];
      const ordered = [preferred, ...namesForAction.filter((key) => key !== preferred)];
      for (const key of ordered) {
        const entry = action.directions[key];
        if (entry && entry.strip && typeof entry.strip.indices === "string") {
          return {
            action,
            actionName: chosen,
            directionKey: key,
            entry,
            strip: entry.strip,
            outfitSource: entry.outfits && typeof entry.outfits === "object" ? entry.outfits : action.outfits || {}
          };
        }
      }
    }
    return null;
  }
  function resolveOutfit(rig, view, requested) {
    const available = Object.keys(view.outfitSource || {});
    const trimmed = typeof requested === "string" ? requested.trim() : "";
    let id = "";
    if (trimmed === "base" || trimmed === "none") {
      id = "";
    } else if (trimmed && available.includes(trimmed)) {
      id = trimmed;
    } else if (typeof rig.defaultOutfit === "string" && available.includes(rig.defaultOutfit)) {
      id = rig.defaultOutfit;
    }
    const set = id ? view.outfitSource[id] || null : null;
    if (id && !set) id = "";
    const info = id && rig.outfits ? rig.outfits[id] : void 0;
    const composition = info && info.composition === "complete" ? "complete" : "layered";
    return { id, composition, set };
  }
  function selectPalette(lutName, primary, fallback) {
    const name = typeof lutName === "string" && lutName.length > 0 ? lutName : DEFAULT_LUT;
    const primaryLut = primary && primary.luts ? primary.luts[name] : void 0;
    if (Array.isArray(primaryLut)) return primaryLut;
    const fallbackLut = fallback && fallback.luts ? fallback.luts[name] : void 0;
    if (Array.isArray(fallbackLut)) return fallbackLut;
    if (primary && Array.isArray(primary.palette)) return primary.palette;
    if (fallback && Array.isArray(fallback.palette)) return fallback.palette;
    return [];
  }
  function decodeLayerSprite(sprite, fallbackTransparent) {
    const width = boundedDimension(sprite.width, 0, "sprite width", MAX_FRAME_DIMENSION);
    const height = boundedDimension(sprite.height, 0, "sprite height", MAX_FRAME_DIMENSION);
    if (!width || !height) throw new Error("indexed sprite is missing width or height");
    if (typeof sprite.indices !== "string") throw new Error("indexed sprite is missing indices");
    const indices = decodeIndices(sprite, width * height);
    const transparentIndex = typeof sprite.transparentIndex === "number" ? sprite.transparentIndex : fallbackTransparent;
    return { width, height, indices, transparentIndex };
  }
  function sliceIndices(indices, stripWidth, xOffset, width, height) {
    const out = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const srcX = xOffset + x;
        out[y * width + x] = srcX >= 0 && srcX < stripWidth ? indices[y * stripWidth + srcX] ?? 0 : 0;
      }
    }
    return out;
  }
  function socketForFrame(entry, action, frameIndex) {
    const list = Array.isArray(entry.sockets) && entry.sockets.length > 0 ? entry.sockets : Array.isArray(action.sockets) ? action.sockets : [];
    if (list.length === 0) return {};
    const match = list.find((candidate) => candidate && candidate.frame === frameIndex + 1) || list.find((candidate) => candidate && candidate.frame === frameIndex) || list[frameIndex] || list[0];
    return match && match.sockets && typeof match.sockets === "object" ? match.sockets : {};
  }
  function pickGear(rig, action, pool, kind) {
    if (!pool) return null;
    const items = Object.keys(pool).map((key) => pool[key]).filter((item) => Boolean(item && item.sprite && typeof item.sprite.indices === "string"));
    if (items.length === 0) return null;
    if (kind === "weapon") {
      const preferredSocket = typeof action.weaponSocket === "string" ? action.weaponSocket : null;
      if (preferredSocket) {
        const match = items.find((item) => item.socket === preferredSocket);
        if (match) return match;
      }
      const slotSchema = rig.slotSchema;
      const primary = slotSchema && typeof slotSchema.primaryWeaponSlot === "string" ? slotSchema.primaryWeaponSlot : null;
      if (primary) {
        const match = items.find((item) => item.socket === primary);
        if (match) return match;
      }
    }
    return items[0];
  }
  function buildGearLayer(gear, sockets, lutName, fallback) {
    const sprite = gear.sprite;
    if (!sprite || typeof sprite.indices !== "string") return null;
    const socketId = typeof gear.socket === "string" ? gear.socket : "";
    const pose = socketId ? sockets[socketId] : void 0;
    if (!pose) return null;
    const decoded = decodeLayerSprite(sprite, typeof sprite.transparentIndex === "number" ? sprite.transparentIndex : -1);
    const anchorX = gear.anchor && typeof gear.anchor.x === "number" ? gear.anchor.x : 0;
    const anchorY = gear.anchor && typeof gear.anchor.y === "number" ? gear.anchor.y : 0;
    const offsetX = gear.offset && typeof gear.offset.x === "number" ? gear.offset.x : 0;
    const offsetY = gear.offset && typeof gear.offset.y === "number" ? gear.offset.y : 0;
    const layer = pose.layer ?? (gear.mount === "headwear" ? "front" : "back");
    return {
      kind: "gear",
      width: decoded.width,
      height: decoded.height,
      indices: decoded.indices,
      palette: selectPalette(lutName, sprite, fallback),
      transparentIndex: decoded.transparentIndex,
      x: Math.round(pose.x + offsetX - anchorX),
      y: Math.round(pose.y + offsetY - anchorY),
      z: layer
    };
  }
  function buildVfxLayers(vfxBank, action, frameIndex, sockets, lutName, frameW, frameH) {
    if (!vfxBank || !vfxBank.assets) return [];
    const layers = [];
    for (const ref of vfxRefsForFrame(action, frameIndex)) {
      const asset = vfxBank.assets[ref.vfxId];
      const strip = asset && asset.strip;
      if (!asset || !strip || typeof strip.indices !== "string") continue;
      const { cell, stripWidth, stripHeight, frameCount } = resolveStripGeometry(asset.cell, strip, 32, "VFX");
      const triggerFrame = typeof ref.triggerFrame === "number" ? ref.triggerFrame : 0;
      const localFrame = frameIndex - triggerFrame;
      const assetFrame = asset.loop !== false ? (localFrame % frameCount + frameCount) % frameCount : Math.max(0, Math.min(frameCount - 1, localFrame));
      let anchorX = frameW / 2;
      let anchorY = frameH / 2;
      if (typeof ref.anchor === "string") {
        const pose = sockets[ref.anchor];
        if (!pose) continue;
        anchorX = pose.x;
        anchorY = pose.y;
      } else if (ref.anchor && typeof ref.anchor === "object") {
        const anchor = ref.anchor;
        if (typeof anchor.x === "number") anchorX = anchor.x;
        if (typeof anchor.y === "number") anchorY = anchor.y;
      }
      const offsetX = ref.offset && typeof ref.offset.x === "number" ? ref.offset.x : 0;
      const offsetY = ref.offset && typeof ref.offset.y === "number" ? ref.offset.y : 0;
      const indices = decodeIndices(strip, stripWidth * stripHeight);
      layers.push({
        kind: "vfx",
        width: cell,
        height: stripHeight,
        indices: sliceIndices(indices, stripWidth, assetFrame * cell, cell, stripHeight),
        palette: selectPalette(lutName, strip, null),
        transparentIndex: typeof strip.transparentIndex === "number" ? strip.transparentIndex : -1,
        x: Math.round(anchorX - cell / 2 + offsetX),
        y: Math.round(anchorY - stripHeight / 2 + offsetY),
        z: ref.layer === "front" ? "front" : "back"
      });
    }
    return layers;
  }
  function buildFramePlan(rig, options = {}) {
    const view = resolveView(rig, options.actionName, options.directionName);
    if (!view) {
      throw new Error('Action "' + (options.actionName || "idle") + '" has no decodable strip');
    }
    const action = view.action;
    const strip = view.strip;
    const lutName = typeof options.lutName === "string" && options.lutName.length > 0 ? options.lutName : DEFAULT_LUT;
    const outfit = resolveOutfit(rig, view, options.outfitName);
    const { cell, stripWidth, stripHeight, frameCount: stripFrameCount } = resolveStripGeometry(rig.cell, strip, 64, "rig");
    const outfitIds = Object.keys(view.outfitSource || {});
    const frameDuration = typeof action.frameDurationMs === "number" && action.frameDurationMs > 0 ? action.frameDurationMs : 180;
    const loop = action.loop !== false;
    const weapon = options.showWeapon === true ? pickGear(rig, action, rig.weapons, "weapon") : null;
    const headgear = options.showHeadgear === true ? pickGear(rig, action, rig.hats, "hat") : null;
    const showVfx = options.showVfx === true && Boolean(options.vfxBank);
    const buildOverlays = (frameIndex, width, height) => {
      const sockets = socketForFrame(view.entry, action, frameIndex);
      const back = [];
      const front = [];
      if (showVfx) {
        for (const layer of buildVfxLayers(options.vfxBank, action, frameIndex, sockets, lutName, width, height)) {
          (layer.z === "front" ? front : back).push(layer);
        }
      }
      for (const gear of [weapon, headgear]) {
        if (!gear) continue;
        const layer = buildGearLayer(gear, sockets, lutName, strip);
        if (layer) (layer.z === "front" ? front : back).push(layer);
      }
      return { back, front };
    };
    if (outfit.id && outfit.composition === "complete" && outfit.set && Array.isArray(outfit.set.frames) && outfit.set.frames.length > 0) {
      if (outfit.set.frames.length > MAX_FRAME_COUNT) {
        throw new Error(\`rig frame count \${outfit.set.frames.length} exceeds the \${MAX_FRAME_COUNT} frame limit\`);
      }
      const palette = selectPalette(lutName, outfit.set, strip);
      const frames2 = [];
      let frameW = cell;
      let frameH = stripHeight;
      const fallbackTransparent = typeof outfit.set.transparentIndex === "number" ? outfit.set.transparentIndex : -1;
      let frameIndex = 0;
      for (const frame of outfit.set.frames) {
        if (!frame || typeof frame.indices !== "string") continue;
        const decoded = decodeLayerSprite(frame, fallbackTransparent);
        frameW = decoded.width;
        frameH = decoded.height;
        const overlays = buildOverlays(frameIndex, decoded.width, decoded.height);
        frames2.push({
          width: decoded.width,
          height: decoded.height,
          layers: [
            ...overlays.back,
            {
              kind: "outfit",
              width: decoded.width,
              height: decoded.height,
              indices: decoded.indices,
              palette,
              transparentIndex: decoded.transparentIndex
            },
            ...overlays.front
          ]
        });
        frameIndex++;
      }
      if (frames2.length > 0) {
        return {
          actionName: view.actionName,
          directionKey: view.directionKey,
          outfit: outfit.id,
          composition: "complete",
          lut: lutName,
          frameCount: frames2.length,
          frameDuration,
          loop,
          frameW,
          frameH,
          source: "outfit",
          outfitIds,
          frames: frames2
        };
      }
    }
    const baseIndices = decodeIndices(strip, stripWidth * stripHeight);
    const basePalette = selectPalette(lutName, strip, null);
    const baseTransparent = typeof strip.transparentIndex === "number" ? strip.transparentIndex : -1;
    const outfitSet = outfit.set;
    const outfitPalette = outfitSet ? selectPalette(lutName, outfitSet, strip) : [];
    const hairSet = view.entry.hairLayers;
    const hairPalette = hairSet ? selectPalette(lutName, hairSet, strip) : [];
    const hairFrames = hairSet && Array.isArray(hairSet.frames) ? hairSet.frames : [];
    const outfitFrames = outfitSet && Array.isArray(outfitSet.frames) ? outfitSet.frames : [];
    const hairTransparent = typeof hairSet?.transparentIndex === "number" ? hairSet.transparentIndex : -1;
    const outfitTransparent = typeof outfitSet?.transparentIndex === "number" ? outfitSet.transparentIndex : -1;
    const frames = [];
    let planW = cell;
    let planH = stripHeight;
    for (let frameIndex = 0; frameIndex < stripFrameCount; frameIndex++) {
      const layers = [];
      let frameW = cell;
      let frameH = stripHeight;
      const overlays = buildOverlays(frameIndex, cell, stripHeight);
      const track = (width, height) => {
        if (width > frameW) frameW = width;
        if (height > frameH) frameH = height;
      };
      const hairFrame = hairFrames[frameIndex] || hairFrames.find((candidate) => candidate && candidate.frame === frameIndex + 1);
      const pushHair = (kind, sprite) => {
        if (!sprite || typeof sprite.indices !== "string") return;
        const decoded = decodeLayerSprite(sprite, hairTransparent);
        layers.push({
          kind,
          width: decoded.width,
          height: decoded.height,
          indices: decoded.indices,
          palette: hairPalette,
          transparentIndex: decoded.transparentIndex
        });
        track(decoded.width, decoded.height);
      };
      for (const layer of overlays.back) layers.push(layer);
      if (hairFrame) pushHair("hair_back", hairFrame.hair_back);
      layers.push({
        kind: "base",
        width: cell,
        height: stripHeight,
        indices: sliceIndices(baseIndices, stripWidth, frameIndex * cell, cell, stripHeight),
        palette: basePalette,
        transparentIndex: baseTransparent
      });
      if (outfit.id && outfitSet && outfitFrames[frameIndex] && typeof outfitFrames[frameIndex].indices === "string") {
        const decoded = decodeLayerSprite(outfitFrames[frameIndex], outfitTransparent);
        layers.push({
          kind: "outfit",
          width: decoded.width,
          height: decoded.height,
          indices: decoded.indices,
          palette: outfitPalette,
          transparentIndex: decoded.transparentIndex
        });
        track(decoded.width, decoded.height);
      }
      if (hairFrame) {
        pushHair("hair_bangs", hairFrame.hair_bangs);
        pushHair("hair_top", hairFrame.hair_top);
      }
      for (const layer of overlays.front) layers.push(layer);
      if (frameW > planW) planW = frameW;
      if (frameH > planH) planH = frameH;
      frames.push({ width: frameW, height: frameH, layers });
    }
    return {
      actionName: view.actionName,
      directionKey: view.directionKey,
      outfit: outfit.id,
      composition: "layered",
      lut: lutName,
      frameCount: frames.length,
      frameDuration,
      loop,
      frameW: planW,
      frameH: planH,
      source: outfit.id ? "composite" : "base",
      outfitIds,
      frames
    };
  }
  function documentCanvasFactory(doc) {
    return (width, height) => {
      const target = doc || (typeof document !== "undefined" ? document : void 0);
      if (!target) throw new Error("document is unavailable for canvas creation");
      const canvas = target.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      return canvas;
    };
  }
  function renderFramePlan(plan, createCanvas) {
    return plan.frames.map((frame) => {
      boundedDimension(frame.width, 0, "frame width", MAX_FRAME_DIMENSION);
      boundedDimension(frame.height, 0, "frame height", MAX_FRAME_DIMENSION);
      const canvas = createCanvas(frame.width, frame.height);
      canvas.width = frame.width;
      canvas.height = frame.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2D canvas context is unavailable");
      const rgba = new Uint8ClampedArray(frame.width * frame.height * 4);
      for (const layer of frame.layers) {
        const { indices, width, height, palette, transparentIndex } = layer;
        const offX = typeof layer.x === "number" ? Math.round(layer.x) : 0;
        const offY = typeof layer.y === "number" ? Math.round(layer.y) : 0;
        const startY = Math.max(0, -offY);
        const endY = Math.min(height, frame.height - offY);
        const startX = Math.max(0, -offX);
        const endX = Math.min(width, frame.width - offX);
        for (let y = startY; y < endY; y++) {
          for (let x = startX; x < endX; x++) {
            const index = indices[y * width + x];
            if (index === transparentIndex || index >= palette.length) continue;
            const rgb = palette[index];
            if (!rgb) continue;
            const offset = ((y + offY) * frame.width + (x + offX)) * 4;
            rgba[offset] = rgb[0];
            rgba[offset + 1] = rgb[1];
            rgba[offset + 2] = rgb[2];
            rgba[offset + 3] = 255;
          }
        }
      }
      const image = ctx.createImageData(frame.width, frame.height);
      image.data.set(rgba);
      ctx.putImageData(image, 0, 0);
      return canvas;
    });
  }
  function decodeVfxAsset(asset, lutName, createCanvas) {
    const strip = asset.strip;
    if (!strip || typeof strip.indices !== "string") throw new Error("VFX asset is missing strip");
    const { cell, stripWidth, stripHeight, frameCount } = resolveStripGeometry(asset.cell, strip, 32, "VFX");
    const indices = decodeIndices(strip, stripWidth * stripHeight);
    const palette = selectPalette(lutName || DEFAULT_LUT, strip, null);
    const transparentIndex = typeof strip.transparentIndex === "number" ? strip.transparentIndex : -1;
    const frames = [];
    for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
      frames.push({
        width: cell,
        height: stripHeight,
        layers: [{
          kind: "vfx",
          width: cell,
          height: stripHeight,
          indices: sliceIndices(indices, stripWidth, frameIndex * cell, cell, stripHeight),
          palette,
          transparentIndex
        }]
      });
    }
    const plan = {
      actionName: "vfx",
      directionKey: null,
      outfit: "",
      composition: "layered",
      lut: lutName || DEFAULT_LUT,
      frameCount,
      frameDuration: typeof asset.frameDurationMs === "number" && asset.frameDurationMs > 0 ? asset.frameDurationMs : 70,
      loop: asset.loop !== false,
      frameW: cell,
      frameH: stripHeight,
      source: "base",
      outfitIds: [],
      frames
    };
    return {
      id: typeof asset.id === "string" ? asset.id : "",
      label: typeof asset.label === "string" ? asset.label : typeof asset.id === "string" ? asset.id : "",
      frames: renderFramePlan(plan, createCanvas),
      frameDuration: plan.frameDuration,
      loop: plan.loop,
      cell,
      frameW: cell,
      frameH: stripHeight,
      frameCount
    };
  }
  function vfxRefsForFrame(action, frameIndex) {
    const refs = action && action.taxonomy && Array.isArray(action.taxonomy.vfxRefs) ? action.taxonomy.vfxRefs : [];
    return refs.filter((ref) => {
      if (!ref || typeof ref.vfxId !== "string") return false;
      if (typeof ref.triggerFrame === "number" && frameIndex < ref.triggerFrame) return false;
      if (typeof ref.endFrame === "number" && frameIndex > ref.endFrame) return false;
      return true;
    });
  }
  function escapeSnippetAttribute(value) {
    return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function buildIntegrationSnippet(input) {
    const rigId = String(input.id ?? "rig");
    const source = input.src || \`/api/rigs/\${encodeURIComponent(rigId)}\`;
    const domId = \`pxs-rig-\${rigId.replace(/[^a-zA-Z0-9_-]/g, "_")}\`;
    const scaleValue = Number.isFinite(Number(input.scale)) && Number(input.scale) > 0 ? Number(input.scale) : 4;
    const action = String(input.action ?? "idle");
    const direction = String(input.direction ?? "S");
    const palette = String(input.palette ?? DEFAULT_LUT);
    const outfit = String(input.outfit ?? "none");
    const htmlAttrs = [
      \`id="\${escapeSnippetAttribute(domId)}"\`,
      \`src="\${escapeSnippetAttribute(source)}"\`,
      \`action="\${escapeSnippetAttribute(action)}"\`,
      \`direction="\${escapeSnippetAttribute(direction)}"\`,
      \`palette="\${escapeSnippetAttribute(palette)}"\`,
      \`outfit="\${escapeSnippetAttribute(outfit)}"\`,
      \`scale="\${escapeSnippetAttribute(scaleValue)}"\`
    ].join(" ");
    const mountOptions = [
      \`action: \${JSON.stringify(action)}\`,
      \`direction: \${JSON.stringify(direction)}\`,
      \`palette: \${JSON.stringify(palette)}\`,
      \`outfit: \${JSON.stringify(outfit)}\`,
      \`scale: \${scaleValue}\`
    ].join(", ");
    const js = [
      "import { loadRig, mountRig } from 'pxs-gen';",
      \`const bundle = await loadRig(\${JSON.stringify(source)});\`,
      "const canvas = document.createElement('canvas');",
      \`canvas.id = \${JSON.stringify(\`\${domId}-canvas\`)};\`,
      "document.body.append(canvas);",
      \`mountRig(canvas, bundle, { \${mountOptions} });\`
    ].join("\\n");
    return { html: \`<pxs-rig \${htmlAttrs}></pxs-rig>\`, js };
  }
  function frameIndexAt(elapsed, frameDuration, frameCount, loop) {
    if (frameCount <= 0) return 0;
    const duration = Math.max(1, frameDuration);
    const raw = Math.floor(elapsed / duration);
    if (loop) return (raw % frameCount + frameCount) % frameCount;
    return Math.max(0, Math.min(raw, frameCount - 1));
  }
  function advancePlayback(elapsed, delta, frameDuration, frameCount, loop, playing) {
    if (!playing || frameCount <= 0) return { elapsed, playing };
    let nextElapsed = elapsed + delta;
    let nextPlaying = playing;
    if (!loop) {
      const lastStart = Math.max(0, frameCount - 1) * frameDuration;
      if (nextElapsed >= lastStart + frameDuration) {
        nextElapsed = lastStart;
        nextPlaying = false;
      }
    }
    return { elapsed: nextElapsed, playing: nextPlaying };
  }
  function computeViewport(rig) {
    const viewport = rig.viewport && typeof rig.viewport === "object" ? rig.viewport : {};
    const cell = typeof rig.cell === "number" && Number.isFinite(rig.cell) && rig.cell > 0 ? Math.min(MAX_FRAME_DIMENSION, Math.floor(rig.cell)) : 64;
    const rawWidth = typeof viewport.width === "number" && Number.isFinite(viewport.width) && viewport.width > 0 ? viewport.width : cell;
    const rawHeight = typeof viewport.height === "number" && Number.isFinite(viewport.height) && viewport.height > 0 ? viewport.height : rawWidth;
    const viewportW = Math.min(MAX_VIEWPORT_DIMENSION, rawWidth);
    const viewportH = Math.min(MAX_VIEWPORT_DIMENSION, rawHeight);
    const rawOffset = typeof viewport.baseOffsetY === "number" && Number.isFinite(viewport.baseOffsetY) ? viewport.baseOffsetY : 0;
    const offsetY = Math.max(-MAX_VIEWPORT_DIMENSION, Math.min(MAX_VIEWPORT_DIMENSION, rawOffset));
    return { viewportW, viewportH, offsetY };
  }
  function defaultScaleForViewport(viewportW, viewportH, maxCanvas = 240, maxScale = 6) {
    return Math.max(1, Math.min(maxScale, Math.floor(maxCanvas / Math.max(1, viewportW, viewportH))));
  }
  function computeDrawGeometry(viewportW, viewportH, offsetY, scale, frameW, frameH) {
    const safeScale = Math.max(0.1, scale);
    return {
      viewportW,
      viewportH,
      offsetY,
      scale: safeScale,
      canvasW: Math.max(1, Math.round(viewportW * safeScale)),
      canvasH: Math.max(1, Math.round(viewportH * safeScale)),
      frameW,
      frameH,
      drawX: Math.max(0, Math.round((viewportW - frameW) / 2 * safeScale)),
      drawY: Math.round(offsetY * safeScale),
      drawW: Math.max(1, Math.round(frameW * safeScale)),
      drawH: Math.max(1, Math.round(frameH * safeScale))
    };
  }
  var RigPlayer = class {
    constructor(canvas, options = {}) {
      __publicField(this, "canvas");
      __publicField(this, "ctx");
      __publicField(this, "createCanvas");
      __publicField(this, "maxScale");
      __publicField(this, "minScale");
      __publicField(this, "onFrame");
      __publicField(this, "rig", null);
      __publicField(this, "actionName", null);
      __publicField(this, "directionKey", null);
      __publicField(this, "requestedOutfit", "");
      __publicField(this, "lut", DEFAULT_LUT);
      __publicField(this, "scale", 1);
      __publicField(this, "playing", true);
      __publicField(this, "flipped", false);
      __publicField(this, "showWeapon", false);
      __publicField(this, "showHeadgear", false);
      __publicField(this, "showVfx", false);
      __publicField(this, "vfxBank", null);
      __publicField(this, "elapsed", 0);
      __publicField(this, "lastTs", 0);
      __publicField(this, "raf", 0);
      __publicField(this, "plan", null);
      __publicField(this, "frames", []);
      __publicField(this, "frameDuration", 180);
      __publicField(this, "loop", true);
      __publicField(this, "frameW", 0);
      __publicField(this, "frameH", 0);
      __publicField(this, "viewportW", 64);
      __publicField(this, "viewportH", 64);
      __publicField(this, "offsetY", 0);
      __publicField(this, "cache", /* @__PURE__ */ new Map());
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2D canvas context is unavailable");
      this.ctx = ctx;
      this.createCanvas = options.createCanvas || documentCanvasFactory(options.document);
      this.maxScale = typeof options.maxScale === "number" && options.maxScale > 0 ? options.maxScale : 6;
      this.minScale = typeof options.minScale === "number" && options.minScale > 0 ? options.minScale : 1;
      this.scale = typeof options.scale === "number" && options.scale > 0 ? options.scale : 1;
      this.vfxBank = options.vfxBank ?? null;
      this.onFrame = options.onFrame;
    }
    setRig(rig, options = {}) {
      const actions = actionNames(rig);
      if (actions.length === 0) throw new Error("rig has no actions");
      this.stop();
      this.rig = rig;
      this.cache.clear();
      const actionName = options.actionName && actions.includes(options.actionName) ? options.actionName : actions.includes("idle") ? "idle" : actions[0];
      const geom = computeViewport(rig);
      this.viewportW = geom.viewportW;
      this.viewportH = geom.viewportH;
      this.offsetY = geom.offsetY;
      this.lut = options.lutName || DEFAULT_LUT;
      this.requestedOutfit = options.outfitName || "";
      this.actionName = actionName;
      this.directionKey = this.pickDirection(actionName, options.directionName || null);
      if (!options.keepScale) {
        this.scale = Math.max(this.minScale, Math.min(this.maxScale, defaultScaleForViewport(this.viewportW, this.viewportH, 240, this.maxScale)));
      }
      this.elapsed = 0;
      this.lastTs = 0;
      this.playing = true;
      this.applyFrames();
      this.draw();
    }
    pickDirection(actionName, preferred) {
      const action = this.rig && this.rig.actions ? this.rig.actions[actionName] : void 0;
      const dirs = directionKeys(action);
      if (dirs.length === 0) return null;
      if (preferred && dirs.includes(preferred)) return preferred;
      return dirs.includes("S") ? "S" : dirs[0];
    }
    actions() {
      return actionNames(this.rig);
    }
    directions() {
      const action = this.rig && this.rig.actions && this.actionName ? this.rig.actions[this.actionName] : void 0;
      return directionKeys(action);
    }
    outfits() {
      return this.plan ? this.plan.outfitIds.slice() : [];
    }
    resolvedOutfit() {
      return this.plan ? this.plan.outfit : "";
    }
    resolvedComposition() {
      return this.plan ? this.plan.composition : "layered";
    }
    frameCount() {
      return this.frames.length;
    }
    selectAction(name) {
      if (!this.rig) return;
      if (!this.actions().includes(name)) return;
      this.actionName = name;
      this.directionKey = this.pickDirection(name, this.directionKey);
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    selectDirection(key) {
      if (!this.rig || !this.actionName) return;
      if (!this.directions().includes(key)) return;
      this.directionKey = key;
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    selectOutfit(name) {
      this.requestedOutfit = name || "";
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    selectLut(name) {
      this.lut = name || DEFAULT_LUT;
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    setScale(scale) {
      const parsed = Number(scale);
      if (!Number.isFinite(parsed) || parsed < this.minScale) return;
      this.scale = Math.min(this.maxScale, parsed);
      this.draw();
    }
    setShowWeapon(value) {
      this.showWeapon = Boolean(value);
      this.refreshFrames();
    }
    setShowHeadgear(value) {
      this.showHeadgear = Boolean(value);
      this.refreshFrames();
    }
    setShowVfx(value) {
      this.showVfx = Boolean(value);
      this.refreshFrames();
    }
    setFlip(value) {
      this.flipped = Boolean(value);
      this.draw();
    }
    toggleFlip() {
      this.flipped = !this.flipped;
      this.draw();
      return this.flipped;
    }
    refreshFrames() {
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    applyFrames() {
      if (!this.rig || !this.actionName) return;
      const key = [
        this.actionName,
        this.directionKey || "-",
        this.lut,
        this.requestedOutfit || "-",
        this.showWeapon ? "w" : "-",
        this.showHeadgear ? "h" : "-",
        this.showVfx ? "v" : "-"
      ].join("|");
      let entry = this.cache.get(key);
      if (!entry) {
        const plan = buildFramePlan(this.rig, {
          actionName: this.actionName,
          directionName: this.directionKey,
          outfitName: this.requestedOutfit,
          lutName: this.lut,
          showWeapon: this.showWeapon,
          showHeadgear: this.showHeadgear,
          showVfx: this.showVfx,
          vfxBank: this.vfxBank
        });
        const frames = renderFramePlan(plan, this.createCanvas);
        entry = { plan, frames };
        this.cache.set(key, entry);
      }
      this.plan = entry.plan;
      this.frames = entry.frames;
      this.frameDuration = entry.plan.frameDuration;
      this.loop = entry.plan.loop;
      this.frameW = entry.plan.frameW;
      this.frameH = entry.plan.frameH;
      if (entry.plan.directionKey && entry.plan.directionKey !== this.directionKey) {
        this.directionKey = entry.plan.directionKey;
      }
    }
    currentFrameIndex() {
      return frameIndexAt(this.elapsed, this.frameDuration, this.frames.length, this.loop);
    }
    draw() {
      if (this.frames.length === 0) return;
      const index = Math.max(0, Math.min(this.frames.length - 1, this.currentFrameIndex()));
      const frame = this.frames[index];
      const geom = computeDrawGeometry(this.viewportW, this.viewportH, this.offsetY, this.scale, this.frameW, this.frameH);
      if (this.canvas.width !== geom.canvasW || this.canvas.height !== geom.canvasH) {
        this.canvas.width = geom.canvasW;
        this.canvas.height = geom.canvasH;
      }
      this.ctx.imageSmoothingEnabled = false;
      this.ctx.clearRect(0, 0, geom.canvasW, geom.canvasH);
      const canFlip = this.flipped && typeof this.ctx.save === "function" && typeof this.ctx.translate === "function" && typeof this.ctx.scale === "function" && typeof this.ctx.restore === "function";
      if (canFlip) {
        this.ctx.save();
        this.ctx.translate(geom.canvasW, 0);
        this.ctx.scale(-1, 1);
      }
      this.ctx.drawImage(frame, geom.drawX, geom.drawY, geom.drawW, geom.drawH);
      if (canFlip) this.ctx.restore();
      if (this.onFrame) this.onFrame(index, this.frames.length);
    }
    play() {
      if (!this.playing) {
        const count = this.frames.length;
        if (!this.loop && this.elapsed >= this.frameDuration * Math.max(0, count - 1)) this.elapsed = 0;
        this.lastTs = 0;
      }
      this.playing = true;
      this.startLoop();
      return true;
    }
    pause() {
      this.playing = false;
      return false;
    }
    toggle() {
      return this.playing ? this.pause() : this.play();
    }
    stepFrame(delta = 1) {
      this.playing = false;
      const count = this.frames.length;
      if (count === 0) return;
      const current = this.currentFrameIndex();
      const next = ((current + delta) % count + count) % count;
      this.elapsed = next * this.frameDuration;
      this.lastTs = 0;
      this.draw();
    }
    seekFrame(index) {
      this.playing = false;
      const count = this.frames.length;
      if (count === 0) return;
      const target = Math.max(0, Math.min(count - 1, Math.floor(index)));
      this.elapsed = target * this.frameDuration;
      this.lastTs = 0;
      this.draw();
    }
    startLoop() {
      if (this.raf || !this.rig) return;
      if (typeof requestAnimationFrame !== "function") return;
      this.raf = requestAnimationFrame((timestamp) => this.tick(timestamp));
    }
    tick(timestamp) {
      this.raf = 0;
      if (this.lastTs === 0) this.lastTs = timestamp;
      const delta = Math.min(250, Math.max(0, timestamp - this.lastTs));
      this.lastTs = timestamp;
      if (this.playing && this.frames.length > 0) {
        const before = this.currentFrameIndex();
        const step = advancePlayback(this.elapsed, delta, this.frameDuration, this.frames.length, this.loop, this.playing);
        this.elapsed = step.elapsed;
        this.playing = step.playing;
        const after = this.currentFrameIndex();
        if (after !== before || !this.playing) this.draw();
      }
      if (this.rig && this.playing) {
        this.raf = requestAnimationFrame((nextTimestamp) => this.tick(nextTimestamp));
      }
    }
    stop() {
      if (this.raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  };
  return __toCommonJS(player_exports);
})();

</script>
<script>
(() => {
  'use strict';

  const PROTOCOL_VERSION = '2026-01-26';
  const RIG_SCHEMA = 'pxs-rig-character/1';
  const FILE_URI_PREFIX = 'antigravity-file://';
  const RESOURCES_EXTENSION = 'com.google.antigravity/resources';
  const MAX_RIG_BYTES = 10 * 1024 * 1024;
  const REQUEST_TIMEOUT_MS = 15000;

  const els = {
    viewer: document.getElementById('viewer'),
    fileName: document.getElementById('file-name'),
    sub: document.getElementById('rig-sub'),
    status: document.getElementById('status'),
    stage: document.getElementById('stage'),
    error: document.getElementById('error'),
    canvas: document.getElementById('canvas'),
    timeline: document.getElementById('timeline'),
    frameLabel: document.getElementById('frame-label'),
    action: document.getElementById('action'),
    direction: document.getElementById('direction'),
    lut: document.getElementById('lut'),
    outfit: document.getElementById('outfit'),
    scale: document.getElementById('scale'),
    play: document.getElementById('play'),
    step: document.getElementById('step'),
    metadata: document.getElementById('metadata'),
    snippetHtml: document.getElementById('snippet-html'),
    snippetJs: document.getElementById('snippet-js'),
    copySnippet: document.getElementById('copy-snippet'),
    copyStatus: document.getElementById('copy-status'),
    save: document.getElementById('save-outfit'),
    saveStatus: document.getElementById('save-status'),
  };

  const state = {
    pendingFile: null,
    loadToken: 0,
    ready: false,
    loading: false,
    loaded: false,
    errored: false,
    rig: null,
    rawText: null,
    actionName: null,
    directionKey: null,
    lut: 'original',
    outfit: '',
    writeCapable: false,
    fileBytes: 0,
    timelineCount: 0,
    snippet: null,
  };
  let player = null;

  // Host bridge (JSON-RPC 2.0 over postMessage).
  const pending = new Map();
  let nextId = 1;

  function post(message) {
    window.parent.postMessage(message, '*');
  }

  function request(method, params) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('Host request timed out: ' + method));
      }, REQUEST_TIMEOUT_MS);
      pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolve(value); },
        reject: (error) => { clearTimeout(timer); reject(error); },
      });
      post({ jsonrpc: '2.0', id, method, params });
    });
  }

  function notify(method, params) {
    post({ jsonrpc: '2.0', method, params });
  }

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object' || data.jsonrpc !== '2.0') return;
    if (data.id !== undefined && data.id !== null && pending.has(data.id)) {
      const entry = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) {
        entry.reject(new Error(String(data.error.message || 'Host error')));
      } else {
        entry.resolve(data.result);
      }
      return;
    }
    const method = data.method;
    const params = data.params && typeof data.params === 'object' ? data.params : {};
    if (method === 'ui/notifications/tool-input') {
      const args = params.arguments && typeof params.arguments === 'object' ? params.arguments : {};
      adoptFile(args.file, 'input');
    } else if (method === 'ui/notifications/tool-result') {
      const sc = params.structuredContent && typeof params.structuredContent === 'object' ? params.structuredContent : {};
      adoptFile(sc.file, 'result');
    } else if (method === 'ui/notifications/host-context-changed') {
      applyHostContext(params);
    }
  });

  function applyHostContext(context) {
    if (!context || typeof context !== 'object') return;
    if (context.theme === 'dark' || context.theme === 'light') {
      document.documentElement.dataset.theme = context.theme;
    }
    const styles = context.styles;
    const variables = styles && styles.variables && typeof styles.variables === 'object' ? styles.variables : null;
    if (variables) {
      for (const key of Object.keys(variables)) {
        if (key.indexOf('--') === 0) {
          document.documentElement.style.setProperty(key, String(variables[key]));
        }
      }
    }
    const resources = context[RESOURCES_EXTENSION];
    if (resources && typeof resources === 'object') {
      state.writeCapable = Boolean(resources.write);
    }
    updateSaveAvailability();
  }

  function updateSaveAvailability() {
    const enabled = state.writeCapable;
    els.save.hidden = !enabled;
    els.save.disabled = !enabled || !state.rig;
  }

  function setStatus(text, isError) {
    els.status.textContent = text;
    els.status.classList.toggle('error', Boolean(isError));
  }

  function safeIdentifier(value, max) {
    const text = String(value == null ? '' : value).replace(/[\\u0000-\\u001f\\u007f]+/g, ' ').replace(/\\s+/g, ' ').trim();
    return text.length > max ? text.slice(0, max - 3) + '...' : text;
  }

  function setError(message) {
    state.errored = true;
    state.loaded = false;
    els.stage.hidden = true;
    els.error.hidden = false;
    els.error.textContent = message;
    setStatus(message, true);
    updateSaveAvailability();
    scheduleSizeChanged();
  }

  function clearError() {
    state.errored = false;
    els.error.hidden = true;
    els.error.textContent = '';
    els.stage.hidden = false;
  }

  function sendSizeChanged() {
    const rect = els.viewer.getBoundingClientRect();
    const width = Math.ceil(rect.width) || Math.ceil(document.documentElement.scrollWidth) || 360;
    const height = Math.ceil(rect.height) || Math.ceil(document.body.scrollHeight) || 240;
    notify('ui/notifications/size-changed', { width, height });
  }

  let sizeRaf = 0;
  function scheduleSizeChanged() {
    if (sizeRaf) return;
    sizeRaf = requestAnimationFrame(() => {
      sizeRaf = 0;
      sendSizeChanged();
    });
  }

  function startBridge() {
    const initPromise = request('ui/initialize', {
      protocolVersion: PROTOCOL_VERSION,
      appInfo: { name: 'pxs-file-viewer', version: __PXS_VERSION__ },
      appCapabilities: { availableDisplayModes: ['inline', 'fullscreen', 'pip'] },
    }).then((result) => {
      if (result && result.hostContext) applyHostContext(result.hostContext);
      notify('ui/notifications/initialized', {});
      state.ready = true;
      sendSizeChanged();
      maybeLoad();
      return result;
    }).catch((error) => {
      setError('Host bridge unavailable: ' + (error && error.message ? error.message : 'unknown error'));
      return null;
    });

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => scheduleSizeChanged());
      observer.observe(els.viewer);
    }
    window.addEventListener('resize', scheduleSizeChanged);

    setTimeout(() => {
      if (state.ready && !state.pendingFile && !state.loading && !state.loaded && !state.errored) {
        setError('Missing file: no file information was provided by the host.');
      }
    }, 1500);

    return initPromise;
  }

  startBridge();

  function adoptFile(raw, kind) {
    if (!raw || typeof raw !== 'object') return;
    if (typeof raw.name !== 'string' || raw.name.length === 0 || typeof raw.resourceUri !== 'string' || raw.resourceUri.length === 0) {
      setError('Missing file: file name and ' + FILE_URI_PREFIX + ' resourceUri are required.');
      return;
    }
    const file = { name: raw.name, resourceUri: raw.resourceUri };
    if (state.pendingFile && state.pendingFile.resourceUri === file.resourceUri) {
      // Ignore redundant same-URI delivery while loading or a repeat tool-result
      // after settling; a fresh tool-input is an explicit reopen.
      if (state.loading) return;
      if (kind === 'result' && state.loaded && !state.errored && state.rawText !== null) return;
    }
    state.loadToken += 1;
    state.pendingFile = file;
    state.loading = false;
    state.loaded = false;
    state.rig = null;
    state.rawText = null;
    state.fileBytes = 0;
    els.fileName.textContent = file.name;
    clearError();
    maybeLoad();
  }

  async function readFileText(uri) {
    const result = await request('resources/read', { uri });
    const contents = result && Array.isArray(result.contents) ? result.contents : null;
    if (!contents || contents.length === 0) throw new Error('Missing file contents in resources/read response.');
    const content = contents[0];
    if (!content || typeof content !== 'object') throw new Error('Missing file contents in resources/read response.');
    if (typeof content.mimeType === 'string' && !content.mimeType.toLowerCase().startsWith('application/octet-stream')) {
      throw new Error('Unsupported file MIME type: ' + content.mimeType);
    }
    if (typeof content.blob !== 'string' || content.blob.length === 0) {
      throw new Error('Missing base64 blob in file resource (expected application/octet-stream).');
    }
    try {
      return PXSPlayer.decodeBase64Text(content.blob, MAX_RIG_BYTES);
    } catch (error) {
      throw new Error('Invalid base64 file data: ' + (error && error.message ? error.message : 'decode failed'));
    }
  }

  async function maybeLoad() {
    if (!state.ready || state.loading || state.loaded || !state.pendingFile) return;
    const file = state.pendingFile;
    if (!file.resourceUri.startsWith(FILE_URI_PREFIX) || file.resourceUri.length <= FILE_URI_PREFIX.length) {
      setError('Missing file: invalid ' + FILE_URI_PREFIX + ' resourceUri.');
      return;
    }
    const token = state.loadToken;
    state.loading = true;
    clearError();
    setStatus('Loading ' + file.name + '…', false);
    try {
      const text = await readFileText(file.resourceUri);
      if (state.loadToken !== token || state.pendingFile !== file) return;
      let rig;
      try {
        rig = JSON.parse(text);
      } catch (error) {
        throw new Error('Invalid JSON: ' + (error && error.message ? error.message : 'parse failed'));
      }
      if (!rig || typeof rig !== 'object' || Array.isArray(rig)) {
        throw new Error('Invalid rig schema: expected a JSON object.');
      }
      if (rig.schemaVersion !== RIG_SCHEMA) {
        throw new Error('Invalid rig schema: schemaVersion must be ' + RIG_SCHEMA + '.');
      }
      state.loading = false;
      state.rawText = text;
      state.fileBytes = new TextEncoder().encode(text).byteLength;
      renderRig(rig, file);
    } catch (error) {
      if (state.loadToken !== token || state.pendingFile !== file) return;
      state.loading = false;
      setError('Failed to open ' + file.name + ': ' + (error && error.message ? error.message : 'unknown error'));
    }
  }

  function syncActionOptions() {
    const actions = player ? player.actions() : [];
    els.action.replaceChildren();
    for (const name of actions) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      els.action.appendChild(option);
    }
    els.action.value = player && player.actionName ? player.actionName : '';
  }

  function syncDirectionOptions() {
    const dirs = player ? player.directions() : [];
    state.directionKey = player ? player.directionKey : null;
    els.direction.replaceChildren();
    if (dirs.length === 0) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'single';
      els.direction.appendChild(option);
      els.direction.disabled = true;
    } else {
      for (const dir of dirs) {
        const option = document.createElement('option');
        option.value = dir;
        option.textContent = dir;
        els.direction.appendChild(option);
      }
      els.direction.disabled = false;
      els.direction.value = state.directionKey || dirs[0];
    }
  }

  function syncOutfitOptions() {
    const rig = state.rig;
    const ids = player ? player.outfits() : [];
    els.outfit.replaceChildren();
    const base = document.createElement('option');
    base.value = 'base';
    base.textContent = 'Base';
    els.outfit.appendChild(base);
    for (const id of ids) {
      const option = document.createElement('option');
      option.value = id;
      const info = rig && rig.outfits ? rig.outfits[id] : null;
      option.textContent = info && typeof info.label === 'string' && info.label.length > 0 ? info.label : id;
      els.outfit.appendChild(option);
    }
    const resolved = player ? player.resolvedOutfit() : '';
    let selected = 'base';
    if (state.outfit === 'base') selected = 'base';
    else if (state.outfit && ids.includes(state.outfit)) selected = state.outfit;
    else if (resolved && ids.includes(resolved)) selected = resolved;
    els.outfit.value = selected;
    els.outfit.disabled = ids.length === 0;
  }

  function setTimelineActive(index) {
    const children = els.timeline.children || [];
    for (let i = 0; i < children.length; i++) {
      if (children[i] && children[i].classList) children[i].classList.toggle('active', i === index);
    }
  }

  function selectTimelineFrame(index) {
    if (!player) return;
    try {
      player.seekFrame(index);
      els.play.textContent = 'Play';
      els.frameLabel.textContent = 'Frame ' + (index + 1) + ' / ' + player.frameCount();
      setTimelineActive(index);
      setStatus('Paused on frame ' + (index + 1), false);
    } catch (error) {
      setError('Failed to render: ' + (error && error.message ? error.message : 'decode failed'));
    }
  }

  function renderTimeline(count) {
    state.timelineCount = count;
    els.timeline.replaceChildren();
    for (let index = 0; index < count; index++) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'timeline-frame';
      button.textContent = String(index + 1);
      button.title = 'Frame ' + (index + 1);
      button.addEventListener('click', () => selectTimelineFrame(index));
      els.timeline.appendChild(button);
    }
  }

  function onPlayerFrame(index, count) {
    if (player) els.play.textContent = player.playing ? 'Pause' : 'Play';
    if (state.timelineCount !== count || (els.timeline.children || []).length !== count) renderTimeline(count);
    els.frameLabel.textContent = 'Frame ' + (index + 1) + ' / ' + count;
    setTimelineActive(index);
  }

  function currentRigId() {
    return state.rig && typeof state.rig.id === 'string' && state.rig.id.length > 0
      ? (safeIdentifier(state.rig.id, 64) || 'rig')
      : 'rig';
  }

  function renderMetadata(rig, file) {
    const actions = rig.actions && typeof rig.actions === 'object' ? Object.keys(rig.actions) : [];
    const outfits = rig.outfits && typeof rig.outfits === 'object' ? Object.keys(rig.outfits) : [];
    const viewport = rig.viewport && typeof rig.viewport === 'object' ? rig.viewport : {};
    const lines = [
      'File: ' + file.name,
      'ID: ' + (typeof rig.id === 'string' ? rig.id : 'unknown'),
      'Schema: ' + String(rig.schemaVersion),
      'Profile: ' + (typeof rig.profile === 'string' ? rig.profile : 'unknown'),
      'Cell: ' + (typeof rig.cell === 'number' ? rig.cell : '?') + 'px',
      'Viewport: ' + (typeof viewport.width === 'number' ? viewport.width : '?')
        + 'x' + (typeof viewport.height === 'number' ? viewport.height : '?'),
      'Actions (' + actions.length + '): ' + (actions.join(', ') || 'none'),
      'Outfits (' + outfits.length + '): ' + (outfits.join(', ') || 'none'),
      'Default outfit: ' + (typeof rig.defaultOutfit === 'string' ? rig.defaultOutfit : 'none'),
      'Bytes: ' + state.fileBytes,
    ];
    els.metadata.textContent = lines.join('\\n');
  }

  function updateSnippet() {
    if (!player || !state.rig) {
      state.snippet = null;
      els.snippetHtml.textContent = '';
      els.snippetJs.textContent = '';
      return;
    }
    const snippet = PXSPlayer.buildIntegrationSnippet({
      id: currentRigId(),
      action: safeIdentifier(player.actionName || 'idle', 48),
      direction: safeIdentifier(player.directionKey || 'S', 16),
      palette: safeIdentifier(player.lut, 16),
      outfit: safeIdentifier(player.resolvedOutfit() || 'none', 64),
      scale: player.scale,
    });
    state.snippet = snippet;
    els.snippetHtml.textContent = snippet.html;
    els.snippetJs.textContent = snippet.js;
  }

  function renderRig(rig, file) {
    state.rig = rig;
    state.loaded = true;
    state.loading = false;
    state.outfit = '';
    clearError();
    const actions = rig.actions && typeof rig.actions === 'object' ? Object.keys(rig.actions) : [];
    if (actions.length === 0) {
      state.loaded = false;
      setError('Invalid rig schema: rig has no actions.');
      return;
    }
    try {
      if (!player) {
        player = new PXSPlayer.RigPlayer(els.canvas, {
          maxScale: 8,
          minScale: 1,
          onFrame: onPlayerFrame,
        });
      }
      player.setRig(rig, { lutName: 'original' });
    } catch (error) {
      if (player) {
        player.pause();
        player.stop();
        player = null;
      }
      state.loaded = false;
      setError('Failed to render ' + file.name + ': ' + (error && error.message ? error.message : 'decode failed'));
      return;
    }
    state.actionName = player.actionName;
    state.directionKey = player.directionKey;
    state.lut = player.lut;
    syncActionOptions();
    syncDirectionOptions();
    syncOutfitOptions();
    els.lut.value = state.lut;
    els.scale.value = String(player.scale);

    els.fileName.textContent = file.name;
    els.sub.textContent = (typeof rig.id === 'string' ? rig.id : 'rig')
      + ' · ' + (typeof rig.profile === 'string' ? rig.profile : 'profile')
      + ' · ' + (typeof rig.cell === 'number' ? rig.cell : '?') + 'px · ' + actions.length + ' actions';

    renderMetadata(rig, file);
    els.play.textContent = player.playing ? 'Pause' : 'Play';
    renderTimeline(player.frameCount());
    setTimelineActive(player.currentFrameIndex());
    updateSnippet();
    player.play();
    setStatus('Live preview', false);
    updateSaveAvailability();
    scheduleSizeChanged();
    sendSizeChanged();
  }

  function applyPlayerChange(action) {
    if (!player) return;
    try {
      action();
      clearError();
      state.actionName = player.actionName;
      state.directionKey = player.directionKey;
      state.lut = player.lut;
      els.play.textContent = player.playing ? 'Pause' : 'Play';
      setStatus('Live preview', false);
      updateSnippet();
    } catch (error) {
      setError('Failed to render: ' + (error && error.message ? error.message : 'decode failed'));
    }
  }

  els.action.addEventListener('change', () => {
    if (!player) return;
    applyPlayerChange(() => {
      player.selectAction(els.action.value);
      syncDirectionOptions();
      syncOutfitOptions();
    });
  });

  els.direction.addEventListener('change', () => {
    if (!player || els.direction.disabled) return;
    applyPlayerChange(() => {
      player.selectDirection(els.direction.value);
      syncOutfitOptions();
    });
  });

  els.lut.addEventListener('change', () => {
    if (!player) return;
    applyPlayerChange(() => player.selectLut(els.lut.value));
  });

  els.outfit.addEventListener('change', () => {
    if (!player) return;
    state.outfit = els.outfit.value;
    applyPlayerChange(() => {
      player.selectOutfit(state.outfit);
      syncOutfitOptions();
    });
  });

  els.scale.addEventListener('change', () => {
    if (!player) return;
    const parsed = Number(els.scale.value);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    applyPlayerChange(() => player.setScale(parsed));
    scheduleSizeChanged();
  });

  els.play.addEventListener('click', () => {
    if (!player) return;
    player.toggle();
    els.play.textContent = player.playing ? 'Pause' : 'Play';
  });

  els.step.addEventListener('click', () => {
    if (!player) return;
    applyPlayerChange(() => player.stepFrame(1));
  });

  els.copySnippet.addEventListener('click', async () => {
    if (!state.snippet) return;
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('clipboard unavailable');
      }
      await navigator.clipboard.writeText(state.snippet.html + '\\n' + state.snippet.js);
      els.copyStatus.textContent = 'Copied integration snippet.';
    } catch (error) {
      els.copyStatus.textContent = 'Copy failed: ' + (error && error.message ? error.message : 'unknown error');
    }
  });

  els.save.addEventListener('click', async () => {
    if (!state.writeCapable || !state.rig || !state.pendingFile) return;
    const chosen = player ? player.resolvedOutfit() : '';
    if (!chosen) {
      els.saveStatus.textContent = 'Failed to save default outfit: select an outfit first.';
      return;
    }
    els.save.disabled = true;
    els.saveStatus.textContent = 'Saving…';
    try {
      let freshText;
      try {
        freshText = await readFileText(state.pendingFile.resourceUri);
      } catch (error) {
        throw new Error('unable to re-read file: ' + (error && error.message ? error.message : 'read failed'));
      }
      if (state.rawText !== null && freshText !== state.rawText) {
        throw new Error('file changed on disk since it was opened; reopen it before saving.');
      }
      let updated;
      try {
        updated = JSON.parse(JSON.stringify(state.rig));
      } catch (error) {
        throw new Error(error && error.message ? error.message : 'invalid rig');
      }
      if (!updated || typeof updated !== 'object' || Array.isArray(updated) || updated.schemaVersion !== RIG_SCHEMA) {
        throw new Error('Invalid rig schema: schemaVersion must be ' + RIG_SCHEMA + '.');
      }
      updated.defaultOutfit = chosen;
      let text;
      try {
        text = JSON.stringify(updated);
      } catch (error) {
        throw new Error(error && error.message ? error.message : 'serialize failed');
      }
      if (new TextEncoder().encode(text).byteLength > MAX_RIG_BYTES) {
        throw new Error('rig exceeds the 10 MiB limit.');
      }
      await request('com.google.antigravity/resources/write', { uri: state.pendingFile.resourceUri, text });
      state.rig = updated;
      state.rawText = text;
      state.fileBytes = new TextEncoder().encode(text).byteLength;
      if (player) {
        state.outfit = '';
        player.setRig(updated, {
          actionName: player.actionName,
          directionName: player.directionKey,
          outfitName: '',
          lutName: player.lut,
          keepScale: true,
        });
        player.play();
        state.actionName = player.actionName;
        state.directionKey = player.directionKey;
        state.lut = player.lut;
        syncActionOptions();
        syncDirectionOptions();
        syncOutfitOptions();
        updateSnippet();
      }
      renderMetadata(updated, state.pendingFile);
      els.saveStatus.textContent = 'Saved default outfit: ' + chosen;
    } catch (error) {
      els.saveStatus.textContent = 'Failed to save default outfit: ' + (error && error.message ? error.message : 'unknown error');
    } finally {
      updateSaveAvailability();
    }
  });
})();
</script>
</body>
</html>
`, "preview-card.html": `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<title>PXS Rig Preview</title>
<style>
  :root {
    color-scheme: light dark;
    --pxs-bg: #ffffff;
    --pxs-surface: #f4f5f8;
    --pxs-fg: #16181d;
    --pxs-muted: #5a6373;
    --pxs-border: #d7dbe3;
    --pxs-accent: #6d28d9;
    --pxs-accent-fg: #ffffff;
    --pxs-danger: #b42318;
    --pxs-radius: 10px;
    --font-sans: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --pxs-bg: #15171c;
      --pxs-surface: #1d2028;
      --pxs-fg: #eef1f6;
      --pxs-muted: #9aa4b5;
      --pxs-border: #2e3340;
      --pxs-accent: #a78bfa;
      --pxs-accent-fg: #14121f;
      --pxs-danger: #fda29b;
    }
  }
  :root[data-theme="dark"] {
    --pxs-bg: #15171c;
    --pxs-surface: #1d2028;
    --pxs-fg: #eef1f6;
    --pxs-muted: #9aa4b5;
    --pxs-border: #2e3340;
    --pxs-accent: #a78bfa;
    --pxs-accent-fg: #14121f;
    --pxs-danger: #fda29b;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 100%; background: transparent; }
  body {
    font-family: var(--font-sans);
    color: var(--pxs-fg);
    background: var(--pxs-bg);
  }
  #card {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
    padding: 12px;
    background: var(--pxs-bg);
    color: var(--pxs-fg);
    border: 1px solid var(--pxs-border);
    border-radius: var(--pxs-radius);
  }
  header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  #rig-title { font-size: 14px; font-weight: 600; }
  #rig-sub { margin-left: 8px; font-size: 12px; color: var(--pxs-muted); font-family: var(--font-mono); }
  #status { font-size: 12px; color: var(--pxs-muted); }
  #status.error { color: var(--pxs-danger); }
  #stage {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 224px;
    padding: 8px;
    background: var(--pxs-surface);
    border: 1px solid var(--pxs-border);
    border-radius: 8px;
  }
  #canvas {
    image-rendering: pixelated;
    image-rendering: crisp-edges;
    display: block;
    max-width: 100%;
    height: auto;
  }
  #controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--pxs-muted);
  }
  select, button {
    font: inherit;
    font-size: 12px;
    color: var(--pxs-fg);
    background: var(--pxs-surface);
    border: 1px solid var(--pxs-border);
    border-radius: 6px;
    padding: 4px 8px;
  }
  select:disabled { opacity: 0.55; }
  button {
    cursor: pointer;
    font-weight: 600;
  }
  button:disabled { opacity: 0.5; cursor: not-allowed; }
  #play { min-width: 64px; }
  #frame-label { font-size: 12px; color: var(--pxs-muted); font-family: var(--font-mono); }
  footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  #feedback {
    background: var(--pxs-accent);
    color: var(--pxs-accent-fg);
    border-color: transparent;
  }
  #feedback-status { font-size: 12px; color: var(--pxs-muted); }
</style>
</head>
<body>
<main id="card">
  <header>
    <div>
      <strong id="rig-title">PXS Rig</strong><span id="rig-sub">connecting</span>
    </div>
    <span id="status" role="status" aria-live="polite">Connecting to host…</span>
  </header>
  <div id="stage">
    <canvas id="canvas" width="192" height="240" aria-label="Animated PXS-Rig character preview"></canvas>
  </div>
  <div id="controls">
    <label for="action">Action
      <select id="action" aria-label="Action selector"></select>
    </label>
    <label for="direction">Direction
      <select id="direction" aria-label="Direction selector"></select>
    </label>
    <label for="lut">LUT
      <select id="lut" aria-label="Color LUT selector">
        <option value="original">original</option>
        <option value="ember">ember</option>
        <option value="frost">frost</option>
        <option value="forest">forest</option>
      </select>
    </label>
    <label for="outfit">Outfit
      <select id="outfit" aria-label="Outfit selector" disabled></select>
    </label>
    <label for="scale">Zoom
      <select id="scale" aria-label="Zoom selector">
        <option value="1">1x</option>
        <option value="2">2x</option>
        <option value="3">3x</option>
        <option value="4">4x</option>
        <option value="5">5x</option>
        <option value="6">6x</option>
        <option value="7">7x</option>
        <option value="8">8x</option>
      </select>
    </label>
    <button id="play" type="button" aria-label="Toggle play or pause">Pause</button>
    <button id="step" type="button" aria-label="Step to next frame">Step</button>
    <span id="frame-label">Frame 0 / 0</span>
  </div>
  <footer>
    <button id="feedback" type="button">Request redraw for this action</button>
    <button id="integrate" type="button">Integrate into project</button>
    <span id="feedback-status" role="status" aria-live="polite"></span>
  </footer>
</main>
<script>
"use strict";
var PXSPlayer = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // packages/mcp-studio/src/ui/player.ts
  var player_exports = {};
  __export(player_exports, {
    DEFAULT_LUT: () => DEFAULT_LUT,
    DIRECTION_ORDER: () => DIRECTION_ORDER,
    MAX_FRAME_COUNT: () => MAX_FRAME_COUNT,
    MAX_FRAME_DIMENSION: () => MAX_FRAME_DIMENSION,
    MAX_STRIP_PIXELS: () => MAX_STRIP_PIXELS,
    MAX_VIEWPORT_DIMENSION: () => MAX_VIEWPORT_DIMENSION,
    RigPlayer: () => RigPlayer,
    actionNames: () => actionNames,
    advancePlayback: () => advancePlayback,
    buildFramePlan: () => buildFramePlan,
    buildIntegrationSnippet: () => buildIntegrationSnippet,
    computeDrawGeometry: () => computeDrawGeometry,
    computeViewport: () => computeViewport,
    decodeBase64: () => decodeBase64,
    decodeBase64Text: () => decodeBase64Text,
    decodeIndices: () => decodeIndices,
    decodeVfxAsset: () => decodeVfxAsset,
    defaultScaleForViewport: () => defaultScaleForViewport,
    directionKeys: () => directionKeys,
    documentCanvasFactory: () => documentCanvasFactory,
    frameIndexAt: () => frameIndexAt,
    renderFramePlan: () => renderFramePlan,
    resolveOutfit: () => resolveOutfit,
    resolveView: () => resolveView,
    selectPalette: () => selectPalette,
    vfxRefsForFrame: () => vfxRefsForFrame
  });
  var DIRECTION_ORDER = ["S", "SE", "E", "NE", "N", "NW", "W", "SW"];
  var DEFAULT_LUT = "original";
  var MAX_FRAME_DIMENSION = 4096;
  var MAX_STRIP_PIXELS = 16 * 1024 * 1024;
  var MAX_FRAME_COUNT = 4096;
  var MAX_VIEWPORT_DIMENSION = 4096;
  function boundedDimension(value, fallback, label, max) {
    const parsed = typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
    if (parsed > max) throw new Error(\`\${label} \${parsed} exceeds the \${max} pixel limit\`);
    return parsed;
  }
  function resolveStripGeometry(rawCell, strip, defaultCell, label) {
    const fallbackHeight = typeof strip.height === "number" && Number.isFinite(strip.height) && strip.height > 0 && strip.height <= MAX_FRAME_DIMENSION ? Math.floor(strip.height) : defaultCell;
    const cell = boundedDimension(rawCell, fallbackHeight, \`\${label} cell\`, MAX_FRAME_DIMENSION);
    const stripWidth = boundedDimension(strip.width, cell, \`\${label} strip width\`, MAX_STRIP_PIXELS);
    const stripHeight = boundedDimension(strip.height, cell, \`\${label} strip height\`, MAX_FRAME_DIMENSION);
    if (stripWidth * stripHeight > MAX_STRIP_PIXELS) {
      throw new Error(\`\${label} strip dimensions \${stripWidth}x\${stripHeight} exceed the \${MAX_STRIP_PIXELS} pixel limit\`);
    }
    const frameCount = Math.max(1, Math.floor(stripWidth / cell));
    if (frameCount > MAX_FRAME_COUNT) {
      throw new Error(\`\${label} frame count \${frameCount} exceeds the \${MAX_FRAME_COUNT} frame limit\`);
    }
    return { cell, stripWidth, stripHeight, frameCount };
  }
  function decodeBase64(text) {
    const binary = atob(String(text || ""));
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  }
  function decodeBase64Text(base64, maxBytes) {
    const bytes = decodeBase64(base64);
    if (typeof maxBytes === "number" && bytes.byteLength > maxBytes) {
      throw new Error(\`decoded data is \${bytes.byteLength} bytes, exceeding the \${maxBytes} byte limit\`);
    }
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }
  function decodeIndices(sprite, expectedLength) {
    const codec = typeof sprite.codec === "string" && sprite.codec.length > 0 ? sprite.codec : "raw-b64/1";
    const raw = decodeBase64(typeof sprite.indices === "string" ? sprite.indices : "");
    if (codec === "raw-b64/1") {
      if (typeof expectedLength === "number" && raw.length !== expectedLength) {
        throw new Error("raw-b64/1 length mismatch");
      }
      if (raw.length > MAX_STRIP_PIXELS) {
        throw new Error(\`decoded sprite length \${raw.length} exceeds the \${MAX_STRIP_PIXELS} pixel limit\`);
      }
      return raw;
    }
    if (codec !== "rle-b64/1") throw new Error("Unsupported indices codec: " + String(codec));
    if (raw.length % 2 !== 0) throw new Error("rle-b64/1 truncated run/value pair");
    let length;
    if (typeof expectedLength === "number") {
      if (!Number.isInteger(expectedLength) || expectedLength < 0 || expectedLength > MAX_STRIP_PIXELS) {
        throw new Error(\`declared sprite length \${expectedLength} exceeds the \${MAX_STRIP_PIXELS} pixel limit\`);
      }
      length = expectedLength;
    } else {
      length = rleDecodedLength(raw);
      if (length > MAX_STRIP_PIXELS) {
        throw new Error(\`RLE decoded length \${length} exceeds the \${MAX_STRIP_PIXELS} pixel limit\`);
      }
    }
    const out = new Uint8Array(length);
    let cursor = 0;
    for (let i = 0; i < raw.length; i += 2) {
      const run = raw[i];
      const value = raw[i + 1];
      if (run === 0) throw new Error("rle-b64/1 invalid zero run");
      if (cursor + run > length) throw new Error("rle-b64/1 overrun");
      out.fill(value, cursor, cursor + run);
      cursor += run;
    }
    if (cursor !== length) throw new Error("rle-b64/1 decoded length mismatch");
    return out;
  }
  function rleDecodedLength(raw) {
    let total = 0;
    for (let i = 0; i < raw.length; i += 2) total += raw[i];
    return total;
  }
  function directionKeys(action) {
    if (!action || !action.directions || typeof action.directions !== "object") return [];
    const dirs = Object.keys(action.directions);
    const ordered = DIRECTION_ORDER.filter((key) => dirs.includes(key));
    for (const key of dirs) {
      if (!ordered.includes(key)) ordered.push(key);
    }
    return ordered;
  }
  function actionNames(rig) {
    return rig && rig.actions && typeof rig.actions === "object" ? Object.keys(rig.actions) : [];
  }
  function resolveView(rig, actionName, directionName) {
    const names = actionNames(rig);
    if (names.length === 0) return null;
    const chosen = actionName && names.includes(actionName) ? actionName : names.includes("idle") ? "idle" : names[0];
    const action = rig.actions[chosen];
    if (!action || typeof action !== "object") return null;
    if (action.strip && typeof action.strip.indices === "string") {
      return {
        action,
        actionName: chosen,
        directionKey: null,
        entry: action,
        strip: action.strip,
        outfitSource: action.outfits && typeof action.outfits === "object" ? action.outfits : {}
      };
    }
    if (action.directions && typeof action.directions === "object") {
      const namesForAction = Object.keys(action.directions);
      if (namesForAction.length === 0) return null;
      const preferred = directionName && action.directions[directionName] ? directionName : namesForAction.includes("S") ? "S" : namesForAction[0];
      const ordered = [preferred, ...namesForAction.filter((key) => key !== preferred)];
      for (const key of ordered) {
        const entry = action.directions[key];
        if (entry && entry.strip && typeof entry.strip.indices === "string") {
          return {
            action,
            actionName: chosen,
            directionKey: key,
            entry,
            strip: entry.strip,
            outfitSource: entry.outfits && typeof entry.outfits === "object" ? entry.outfits : action.outfits || {}
          };
        }
      }
    }
    return null;
  }
  function resolveOutfit(rig, view, requested) {
    const available = Object.keys(view.outfitSource || {});
    const trimmed = typeof requested === "string" ? requested.trim() : "";
    let id = "";
    if (trimmed === "base" || trimmed === "none") {
      id = "";
    } else if (trimmed && available.includes(trimmed)) {
      id = trimmed;
    } else if (typeof rig.defaultOutfit === "string" && available.includes(rig.defaultOutfit)) {
      id = rig.defaultOutfit;
    }
    const set = id ? view.outfitSource[id] || null : null;
    if (id && !set) id = "";
    const info = id && rig.outfits ? rig.outfits[id] : void 0;
    const composition = info && info.composition === "complete" ? "complete" : "layered";
    return { id, composition, set };
  }
  function selectPalette(lutName, primary, fallback) {
    const name = typeof lutName === "string" && lutName.length > 0 ? lutName : DEFAULT_LUT;
    const primaryLut = primary && primary.luts ? primary.luts[name] : void 0;
    if (Array.isArray(primaryLut)) return primaryLut;
    const fallbackLut = fallback && fallback.luts ? fallback.luts[name] : void 0;
    if (Array.isArray(fallbackLut)) return fallbackLut;
    if (primary && Array.isArray(primary.palette)) return primary.palette;
    if (fallback && Array.isArray(fallback.palette)) return fallback.palette;
    return [];
  }
  function decodeLayerSprite(sprite, fallbackTransparent) {
    const width = boundedDimension(sprite.width, 0, "sprite width", MAX_FRAME_DIMENSION);
    const height = boundedDimension(sprite.height, 0, "sprite height", MAX_FRAME_DIMENSION);
    if (!width || !height) throw new Error("indexed sprite is missing width or height");
    if (typeof sprite.indices !== "string") throw new Error("indexed sprite is missing indices");
    const indices = decodeIndices(sprite, width * height);
    const transparentIndex = typeof sprite.transparentIndex === "number" ? sprite.transparentIndex : fallbackTransparent;
    return { width, height, indices, transparentIndex };
  }
  function sliceIndices(indices, stripWidth, xOffset, width, height) {
    const out = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const srcX = xOffset + x;
        out[y * width + x] = srcX >= 0 && srcX < stripWidth ? indices[y * stripWidth + srcX] ?? 0 : 0;
      }
    }
    return out;
  }
  function socketForFrame(entry, action, frameIndex) {
    const list = Array.isArray(entry.sockets) && entry.sockets.length > 0 ? entry.sockets : Array.isArray(action.sockets) ? action.sockets : [];
    if (list.length === 0) return {};
    const match = list.find((candidate) => candidate && candidate.frame === frameIndex + 1) || list.find((candidate) => candidate && candidate.frame === frameIndex) || list[frameIndex] || list[0];
    return match && match.sockets && typeof match.sockets === "object" ? match.sockets : {};
  }
  function pickGear(rig, action, pool, kind) {
    if (!pool) return null;
    const items = Object.keys(pool).map((key) => pool[key]).filter((item) => Boolean(item && item.sprite && typeof item.sprite.indices === "string"));
    if (items.length === 0) return null;
    if (kind === "weapon") {
      const preferredSocket = typeof action.weaponSocket === "string" ? action.weaponSocket : null;
      if (preferredSocket) {
        const match = items.find((item) => item.socket === preferredSocket);
        if (match) return match;
      }
      const slotSchema = rig.slotSchema;
      const primary = slotSchema && typeof slotSchema.primaryWeaponSlot === "string" ? slotSchema.primaryWeaponSlot : null;
      if (primary) {
        const match = items.find((item) => item.socket === primary);
        if (match) return match;
      }
    }
    return items[0];
  }
  function buildGearLayer(gear, sockets, lutName, fallback) {
    const sprite = gear.sprite;
    if (!sprite || typeof sprite.indices !== "string") return null;
    const socketId = typeof gear.socket === "string" ? gear.socket : "";
    const pose = socketId ? sockets[socketId] : void 0;
    if (!pose) return null;
    const decoded = decodeLayerSprite(sprite, typeof sprite.transparentIndex === "number" ? sprite.transparentIndex : -1);
    const anchorX = gear.anchor && typeof gear.anchor.x === "number" ? gear.anchor.x : 0;
    const anchorY = gear.anchor && typeof gear.anchor.y === "number" ? gear.anchor.y : 0;
    const offsetX = gear.offset && typeof gear.offset.x === "number" ? gear.offset.x : 0;
    const offsetY = gear.offset && typeof gear.offset.y === "number" ? gear.offset.y : 0;
    const layer = pose.layer ?? (gear.mount === "headwear" ? "front" : "back");
    return {
      kind: "gear",
      width: decoded.width,
      height: decoded.height,
      indices: decoded.indices,
      palette: selectPalette(lutName, sprite, fallback),
      transparentIndex: decoded.transparentIndex,
      x: Math.round(pose.x + offsetX - anchorX),
      y: Math.round(pose.y + offsetY - anchorY),
      z: layer
    };
  }
  function buildVfxLayers(vfxBank, action, frameIndex, sockets, lutName, frameW, frameH) {
    if (!vfxBank || !vfxBank.assets) return [];
    const layers = [];
    for (const ref of vfxRefsForFrame(action, frameIndex)) {
      const asset = vfxBank.assets[ref.vfxId];
      const strip = asset && asset.strip;
      if (!asset || !strip || typeof strip.indices !== "string") continue;
      const { cell, stripWidth, stripHeight, frameCount } = resolveStripGeometry(asset.cell, strip, 32, "VFX");
      const triggerFrame = typeof ref.triggerFrame === "number" ? ref.triggerFrame : 0;
      const localFrame = frameIndex - triggerFrame;
      const assetFrame = asset.loop !== false ? (localFrame % frameCount + frameCount) % frameCount : Math.max(0, Math.min(frameCount - 1, localFrame));
      let anchorX = frameW / 2;
      let anchorY = frameH / 2;
      if (typeof ref.anchor === "string") {
        const pose = sockets[ref.anchor];
        if (!pose) continue;
        anchorX = pose.x;
        anchorY = pose.y;
      } else if (ref.anchor && typeof ref.anchor === "object") {
        const anchor = ref.anchor;
        if (typeof anchor.x === "number") anchorX = anchor.x;
        if (typeof anchor.y === "number") anchorY = anchor.y;
      }
      const offsetX = ref.offset && typeof ref.offset.x === "number" ? ref.offset.x : 0;
      const offsetY = ref.offset && typeof ref.offset.y === "number" ? ref.offset.y : 0;
      const indices = decodeIndices(strip, stripWidth * stripHeight);
      layers.push({
        kind: "vfx",
        width: cell,
        height: stripHeight,
        indices: sliceIndices(indices, stripWidth, assetFrame * cell, cell, stripHeight),
        palette: selectPalette(lutName, strip, null),
        transparentIndex: typeof strip.transparentIndex === "number" ? strip.transparentIndex : -1,
        x: Math.round(anchorX - cell / 2 + offsetX),
        y: Math.round(anchorY - stripHeight / 2 + offsetY),
        z: ref.layer === "front" ? "front" : "back"
      });
    }
    return layers;
  }
  function buildFramePlan(rig, options = {}) {
    const view = resolveView(rig, options.actionName, options.directionName);
    if (!view) {
      throw new Error('Action "' + (options.actionName || "idle") + '" has no decodable strip');
    }
    const action = view.action;
    const strip = view.strip;
    const lutName = typeof options.lutName === "string" && options.lutName.length > 0 ? options.lutName : DEFAULT_LUT;
    const outfit = resolveOutfit(rig, view, options.outfitName);
    const { cell, stripWidth, stripHeight, frameCount: stripFrameCount } = resolveStripGeometry(rig.cell, strip, 64, "rig");
    const outfitIds = Object.keys(view.outfitSource || {});
    const frameDuration = typeof action.frameDurationMs === "number" && action.frameDurationMs > 0 ? action.frameDurationMs : 180;
    const loop = action.loop !== false;
    const weapon = options.showWeapon === true ? pickGear(rig, action, rig.weapons, "weapon") : null;
    const headgear = options.showHeadgear === true ? pickGear(rig, action, rig.hats, "hat") : null;
    const showVfx = options.showVfx === true && Boolean(options.vfxBank);
    const buildOverlays = (frameIndex, width, height) => {
      const sockets = socketForFrame(view.entry, action, frameIndex);
      const back = [];
      const front = [];
      if (showVfx) {
        for (const layer of buildVfxLayers(options.vfxBank, action, frameIndex, sockets, lutName, width, height)) {
          (layer.z === "front" ? front : back).push(layer);
        }
      }
      for (const gear of [weapon, headgear]) {
        if (!gear) continue;
        const layer = buildGearLayer(gear, sockets, lutName, strip);
        if (layer) (layer.z === "front" ? front : back).push(layer);
      }
      return { back, front };
    };
    if (outfit.id && outfit.composition === "complete" && outfit.set && Array.isArray(outfit.set.frames) && outfit.set.frames.length > 0) {
      if (outfit.set.frames.length > MAX_FRAME_COUNT) {
        throw new Error(\`rig frame count \${outfit.set.frames.length} exceeds the \${MAX_FRAME_COUNT} frame limit\`);
      }
      const palette = selectPalette(lutName, outfit.set, strip);
      const frames2 = [];
      let frameW = cell;
      let frameH = stripHeight;
      const fallbackTransparent = typeof outfit.set.transparentIndex === "number" ? outfit.set.transparentIndex : -1;
      let frameIndex = 0;
      for (const frame of outfit.set.frames) {
        if (!frame || typeof frame.indices !== "string") continue;
        const decoded = decodeLayerSprite(frame, fallbackTransparent);
        frameW = decoded.width;
        frameH = decoded.height;
        const overlays = buildOverlays(frameIndex, decoded.width, decoded.height);
        frames2.push({
          width: decoded.width,
          height: decoded.height,
          layers: [
            ...overlays.back,
            {
              kind: "outfit",
              width: decoded.width,
              height: decoded.height,
              indices: decoded.indices,
              palette,
              transparentIndex: decoded.transparentIndex
            },
            ...overlays.front
          ]
        });
        frameIndex++;
      }
      if (frames2.length > 0) {
        return {
          actionName: view.actionName,
          directionKey: view.directionKey,
          outfit: outfit.id,
          composition: "complete",
          lut: lutName,
          frameCount: frames2.length,
          frameDuration,
          loop,
          frameW,
          frameH,
          source: "outfit",
          outfitIds,
          frames: frames2
        };
      }
    }
    const baseIndices = decodeIndices(strip, stripWidth * stripHeight);
    const basePalette = selectPalette(lutName, strip, null);
    const baseTransparent = typeof strip.transparentIndex === "number" ? strip.transparentIndex : -1;
    const outfitSet = outfit.set;
    const outfitPalette = outfitSet ? selectPalette(lutName, outfitSet, strip) : [];
    const hairSet = view.entry.hairLayers;
    const hairPalette = hairSet ? selectPalette(lutName, hairSet, strip) : [];
    const hairFrames = hairSet && Array.isArray(hairSet.frames) ? hairSet.frames : [];
    const outfitFrames = outfitSet && Array.isArray(outfitSet.frames) ? outfitSet.frames : [];
    const hairTransparent = typeof hairSet?.transparentIndex === "number" ? hairSet.transparentIndex : -1;
    const outfitTransparent = typeof outfitSet?.transparentIndex === "number" ? outfitSet.transparentIndex : -1;
    const frames = [];
    let planW = cell;
    let planH = stripHeight;
    for (let frameIndex = 0; frameIndex < stripFrameCount; frameIndex++) {
      const layers = [];
      let frameW = cell;
      let frameH = stripHeight;
      const overlays = buildOverlays(frameIndex, cell, stripHeight);
      const track = (width, height) => {
        if (width > frameW) frameW = width;
        if (height > frameH) frameH = height;
      };
      const hairFrame = hairFrames[frameIndex] || hairFrames.find((candidate) => candidate && candidate.frame === frameIndex + 1);
      const pushHair = (kind, sprite) => {
        if (!sprite || typeof sprite.indices !== "string") return;
        const decoded = decodeLayerSprite(sprite, hairTransparent);
        layers.push({
          kind,
          width: decoded.width,
          height: decoded.height,
          indices: decoded.indices,
          palette: hairPalette,
          transparentIndex: decoded.transparentIndex
        });
        track(decoded.width, decoded.height);
      };
      for (const layer of overlays.back) layers.push(layer);
      if (hairFrame) pushHair("hair_back", hairFrame.hair_back);
      layers.push({
        kind: "base",
        width: cell,
        height: stripHeight,
        indices: sliceIndices(baseIndices, stripWidth, frameIndex * cell, cell, stripHeight),
        palette: basePalette,
        transparentIndex: baseTransparent
      });
      if (outfit.id && outfitSet && outfitFrames[frameIndex] && typeof outfitFrames[frameIndex].indices === "string") {
        const decoded = decodeLayerSprite(outfitFrames[frameIndex], outfitTransparent);
        layers.push({
          kind: "outfit",
          width: decoded.width,
          height: decoded.height,
          indices: decoded.indices,
          palette: outfitPalette,
          transparentIndex: decoded.transparentIndex
        });
        track(decoded.width, decoded.height);
      }
      if (hairFrame) {
        pushHair("hair_bangs", hairFrame.hair_bangs);
        pushHair("hair_top", hairFrame.hair_top);
      }
      for (const layer of overlays.front) layers.push(layer);
      if (frameW > planW) planW = frameW;
      if (frameH > planH) planH = frameH;
      frames.push({ width: frameW, height: frameH, layers });
    }
    return {
      actionName: view.actionName,
      directionKey: view.directionKey,
      outfit: outfit.id,
      composition: "layered",
      lut: lutName,
      frameCount: frames.length,
      frameDuration,
      loop,
      frameW: planW,
      frameH: planH,
      source: outfit.id ? "composite" : "base",
      outfitIds,
      frames
    };
  }
  function documentCanvasFactory(doc) {
    return (width, height) => {
      const target = doc || (typeof document !== "undefined" ? document : void 0);
      if (!target) throw new Error("document is unavailable for canvas creation");
      const canvas = target.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      return canvas;
    };
  }
  function renderFramePlan(plan, createCanvas) {
    return plan.frames.map((frame) => {
      boundedDimension(frame.width, 0, "frame width", MAX_FRAME_DIMENSION);
      boundedDimension(frame.height, 0, "frame height", MAX_FRAME_DIMENSION);
      const canvas = createCanvas(frame.width, frame.height);
      canvas.width = frame.width;
      canvas.height = frame.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2D canvas context is unavailable");
      const rgba = new Uint8ClampedArray(frame.width * frame.height * 4);
      for (const layer of frame.layers) {
        const { indices, width, height, palette, transparentIndex } = layer;
        const offX = typeof layer.x === "number" ? Math.round(layer.x) : 0;
        const offY = typeof layer.y === "number" ? Math.round(layer.y) : 0;
        const startY = Math.max(0, -offY);
        const endY = Math.min(height, frame.height - offY);
        const startX = Math.max(0, -offX);
        const endX = Math.min(width, frame.width - offX);
        for (let y = startY; y < endY; y++) {
          for (let x = startX; x < endX; x++) {
            const index = indices[y * width + x];
            if (index === transparentIndex || index >= palette.length) continue;
            const rgb = palette[index];
            if (!rgb) continue;
            const offset = ((y + offY) * frame.width + (x + offX)) * 4;
            rgba[offset] = rgb[0];
            rgba[offset + 1] = rgb[1];
            rgba[offset + 2] = rgb[2];
            rgba[offset + 3] = 255;
          }
        }
      }
      const image = ctx.createImageData(frame.width, frame.height);
      image.data.set(rgba);
      ctx.putImageData(image, 0, 0);
      return canvas;
    });
  }
  function decodeVfxAsset(asset, lutName, createCanvas) {
    const strip = asset.strip;
    if (!strip || typeof strip.indices !== "string") throw new Error("VFX asset is missing strip");
    const { cell, stripWidth, stripHeight, frameCount } = resolveStripGeometry(asset.cell, strip, 32, "VFX");
    const indices = decodeIndices(strip, stripWidth * stripHeight);
    const palette = selectPalette(lutName || DEFAULT_LUT, strip, null);
    const transparentIndex = typeof strip.transparentIndex === "number" ? strip.transparentIndex : -1;
    const frames = [];
    for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
      frames.push({
        width: cell,
        height: stripHeight,
        layers: [{
          kind: "vfx",
          width: cell,
          height: stripHeight,
          indices: sliceIndices(indices, stripWidth, frameIndex * cell, cell, stripHeight),
          palette,
          transparentIndex
        }]
      });
    }
    const plan = {
      actionName: "vfx",
      directionKey: null,
      outfit: "",
      composition: "layered",
      lut: lutName || DEFAULT_LUT,
      frameCount,
      frameDuration: typeof asset.frameDurationMs === "number" && asset.frameDurationMs > 0 ? asset.frameDurationMs : 70,
      loop: asset.loop !== false,
      frameW: cell,
      frameH: stripHeight,
      source: "base",
      outfitIds: [],
      frames
    };
    return {
      id: typeof asset.id === "string" ? asset.id : "",
      label: typeof asset.label === "string" ? asset.label : typeof asset.id === "string" ? asset.id : "",
      frames: renderFramePlan(plan, createCanvas),
      frameDuration: plan.frameDuration,
      loop: plan.loop,
      cell,
      frameW: cell,
      frameH: stripHeight,
      frameCount
    };
  }
  function vfxRefsForFrame(action, frameIndex) {
    const refs = action && action.taxonomy && Array.isArray(action.taxonomy.vfxRefs) ? action.taxonomy.vfxRefs : [];
    return refs.filter((ref) => {
      if (!ref || typeof ref.vfxId !== "string") return false;
      if (typeof ref.triggerFrame === "number" && frameIndex < ref.triggerFrame) return false;
      if (typeof ref.endFrame === "number" && frameIndex > ref.endFrame) return false;
      return true;
    });
  }
  function escapeSnippetAttribute(value) {
    return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function buildIntegrationSnippet(input) {
    const rigId = String(input.id ?? "rig");
    const source = input.src || \`/api/rigs/\${encodeURIComponent(rigId)}\`;
    const domId = \`pxs-rig-\${rigId.replace(/[^a-zA-Z0-9_-]/g, "_")}\`;
    const scaleValue = Number.isFinite(Number(input.scale)) && Number(input.scale) > 0 ? Number(input.scale) : 4;
    const action = String(input.action ?? "idle");
    const direction = String(input.direction ?? "S");
    const palette = String(input.palette ?? DEFAULT_LUT);
    const outfit = String(input.outfit ?? "none");
    const htmlAttrs = [
      \`id="\${escapeSnippetAttribute(domId)}"\`,
      \`src="\${escapeSnippetAttribute(source)}"\`,
      \`action="\${escapeSnippetAttribute(action)}"\`,
      \`direction="\${escapeSnippetAttribute(direction)}"\`,
      \`palette="\${escapeSnippetAttribute(palette)}"\`,
      \`outfit="\${escapeSnippetAttribute(outfit)}"\`,
      \`scale="\${escapeSnippetAttribute(scaleValue)}"\`
    ].join(" ");
    const mountOptions = [
      \`action: \${JSON.stringify(action)}\`,
      \`direction: \${JSON.stringify(direction)}\`,
      \`palette: \${JSON.stringify(palette)}\`,
      \`outfit: \${JSON.stringify(outfit)}\`,
      \`scale: \${scaleValue}\`
    ].join(", ");
    const js = [
      "import { loadRig, mountRig } from 'pxs-gen';",
      \`const bundle = await loadRig(\${JSON.stringify(source)});\`,
      "const canvas = document.createElement('canvas');",
      \`canvas.id = \${JSON.stringify(\`\${domId}-canvas\`)};\`,
      "document.body.append(canvas);",
      \`mountRig(canvas, bundle, { \${mountOptions} });\`
    ].join("\\n");
    return { html: \`<pxs-rig \${htmlAttrs}></pxs-rig>\`, js };
  }
  function frameIndexAt(elapsed, frameDuration, frameCount, loop) {
    if (frameCount <= 0) return 0;
    const duration = Math.max(1, frameDuration);
    const raw = Math.floor(elapsed / duration);
    if (loop) return (raw % frameCount + frameCount) % frameCount;
    return Math.max(0, Math.min(raw, frameCount - 1));
  }
  function advancePlayback(elapsed, delta, frameDuration, frameCount, loop, playing) {
    if (!playing || frameCount <= 0) return { elapsed, playing };
    let nextElapsed = elapsed + delta;
    let nextPlaying = playing;
    if (!loop) {
      const lastStart = Math.max(0, frameCount - 1) * frameDuration;
      if (nextElapsed >= lastStart + frameDuration) {
        nextElapsed = lastStart;
        nextPlaying = false;
      }
    }
    return { elapsed: nextElapsed, playing: nextPlaying };
  }
  function computeViewport(rig) {
    const viewport = rig.viewport && typeof rig.viewport === "object" ? rig.viewport : {};
    const cell = typeof rig.cell === "number" && Number.isFinite(rig.cell) && rig.cell > 0 ? Math.min(MAX_FRAME_DIMENSION, Math.floor(rig.cell)) : 64;
    const rawWidth = typeof viewport.width === "number" && Number.isFinite(viewport.width) && viewport.width > 0 ? viewport.width : cell;
    const rawHeight = typeof viewport.height === "number" && Number.isFinite(viewport.height) && viewport.height > 0 ? viewport.height : rawWidth;
    const viewportW = Math.min(MAX_VIEWPORT_DIMENSION, rawWidth);
    const viewportH = Math.min(MAX_VIEWPORT_DIMENSION, rawHeight);
    const rawOffset = typeof viewport.baseOffsetY === "number" && Number.isFinite(viewport.baseOffsetY) ? viewport.baseOffsetY : 0;
    const offsetY = Math.max(-MAX_VIEWPORT_DIMENSION, Math.min(MAX_VIEWPORT_DIMENSION, rawOffset));
    return { viewportW, viewportH, offsetY };
  }
  function defaultScaleForViewport(viewportW, viewportH, maxCanvas = 240, maxScale = 6) {
    return Math.max(1, Math.min(maxScale, Math.floor(maxCanvas / Math.max(1, viewportW, viewportH))));
  }
  function computeDrawGeometry(viewportW, viewportH, offsetY, scale, frameW, frameH) {
    const safeScale = Math.max(0.1, scale);
    return {
      viewportW,
      viewportH,
      offsetY,
      scale: safeScale,
      canvasW: Math.max(1, Math.round(viewportW * safeScale)),
      canvasH: Math.max(1, Math.round(viewportH * safeScale)),
      frameW,
      frameH,
      drawX: Math.max(0, Math.round((viewportW - frameW) / 2 * safeScale)),
      drawY: Math.round(offsetY * safeScale),
      drawW: Math.max(1, Math.round(frameW * safeScale)),
      drawH: Math.max(1, Math.round(frameH * safeScale))
    };
  }
  var RigPlayer = class {
    constructor(canvas, options = {}) {
      __publicField(this, "canvas");
      __publicField(this, "ctx");
      __publicField(this, "createCanvas");
      __publicField(this, "maxScale");
      __publicField(this, "minScale");
      __publicField(this, "onFrame");
      __publicField(this, "rig", null);
      __publicField(this, "actionName", null);
      __publicField(this, "directionKey", null);
      __publicField(this, "requestedOutfit", "");
      __publicField(this, "lut", DEFAULT_LUT);
      __publicField(this, "scale", 1);
      __publicField(this, "playing", true);
      __publicField(this, "flipped", false);
      __publicField(this, "showWeapon", false);
      __publicField(this, "showHeadgear", false);
      __publicField(this, "showVfx", false);
      __publicField(this, "vfxBank", null);
      __publicField(this, "elapsed", 0);
      __publicField(this, "lastTs", 0);
      __publicField(this, "raf", 0);
      __publicField(this, "plan", null);
      __publicField(this, "frames", []);
      __publicField(this, "frameDuration", 180);
      __publicField(this, "loop", true);
      __publicField(this, "frameW", 0);
      __publicField(this, "frameH", 0);
      __publicField(this, "viewportW", 64);
      __publicField(this, "viewportH", 64);
      __publicField(this, "offsetY", 0);
      __publicField(this, "cache", /* @__PURE__ */ new Map());
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2D canvas context is unavailable");
      this.ctx = ctx;
      this.createCanvas = options.createCanvas || documentCanvasFactory(options.document);
      this.maxScale = typeof options.maxScale === "number" && options.maxScale > 0 ? options.maxScale : 6;
      this.minScale = typeof options.minScale === "number" && options.minScale > 0 ? options.minScale : 1;
      this.scale = typeof options.scale === "number" && options.scale > 0 ? options.scale : 1;
      this.vfxBank = options.vfxBank ?? null;
      this.onFrame = options.onFrame;
    }
    setRig(rig, options = {}) {
      const actions = actionNames(rig);
      if (actions.length === 0) throw new Error("rig has no actions");
      this.stop();
      this.rig = rig;
      this.cache.clear();
      const actionName = options.actionName && actions.includes(options.actionName) ? options.actionName : actions.includes("idle") ? "idle" : actions[0];
      const geom = computeViewport(rig);
      this.viewportW = geom.viewportW;
      this.viewportH = geom.viewportH;
      this.offsetY = geom.offsetY;
      this.lut = options.lutName || DEFAULT_LUT;
      this.requestedOutfit = options.outfitName || "";
      this.actionName = actionName;
      this.directionKey = this.pickDirection(actionName, options.directionName || null);
      if (!options.keepScale) {
        this.scale = Math.max(this.minScale, Math.min(this.maxScale, defaultScaleForViewport(this.viewportW, this.viewportH, 240, this.maxScale)));
      }
      this.elapsed = 0;
      this.lastTs = 0;
      this.playing = true;
      this.applyFrames();
      this.draw();
    }
    pickDirection(actionName, preferred) {
      const action = this.rig && this.rig.actions ? this.rig.actions[actionName] : void 0;
      const dirs = directionKeys(action);
      if (dirs.length === 0) return null;
      if (preferred && dirs.includes(preferred)) return preferred;
      return dirs.includes("S") ? "S" : dirs[0];
    }
    actions() {
      return actionNames(this.rig);
    }
    directions() {
      const action = this.rig && this.rig.actions && this.actionName ? this.rig.actions[this.actionName] : void 0;
      return directionKeys(action);
    }
    outfits() {
      return this.plan ? this.plan.outfitIds.slice() : [];
    }
    resolvedOutfit() {
      return this.plan ? this.plan.outfit : "";
    }
    resolvedComposition() {
      return this.plan ? this.plan.composition : "layered";
    }
    frameCount() {
      return this.frames.length;
    }
    selectAction(name) {
      if (!this.rig) return;
      if (!this.actions().includes(name)) return;
      this.actionName = name;
      this.directionKey = this.pickDirection(name, this.directionKey);
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    selectDirection(key) {
      if (!this.rig || !this.actionName) return;
      if (!this.directions().includes(key)) return;
      this.directionKey = key;
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    selectOutfit(name) {
      this.requestedOutfit = name || "";
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    selectLut(name) {
      this.lut = name || DEFAULT_LUT;
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    setScale(scale) {
      const parsed = Number(scale);
      if (!Number.isFinite(parsed) || parsed < this.minScale) return;
      this.scale = Math.min(this.maxScale, parsed);
      this.draw();
    }
    setShowWeapon(value) {
      this.showWeapon = Boolean(value);
      this.refreshFrames();
    }
    setShowHeadgear(value) {
      this.showHeadgear = Boolean(value);
      this.refreshFrames();
    }
    setShowVfx(value) {
      this.showVfx = Boolean(value);
      this.refreshFrames();
    }
    setFlip(value) {
      this.flipped = Boolean(value);
      this.draw();
    }
    toggleFlip() {
      this.flipped = !this.flipped;
      this.draw();
      return this.flipped;
    }
    refreshFrames() {
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    applyFrames() {
      if (!this.rig || !this.actionName) return;
      const key = [
        this.actionName,
        this.directionKey || "-",
        this.lut,
        this.requestedOutfit || "-",
        this.showWeapon ? "w" : "-",
        this.showHeadgear ? "h" : "-",
        this.showVfx ? "v" : "-"
      ].join("|");
      let entry = this.cache.get(key);
      if (!entry) {
        const plan = buildFramePlan(this.rig, {
          actionName: this.actionName,
          directionName: this.directionKey,
          outfitName: this.requestedOutfit,
          lutName: this.lut,
          showWeapon: this.showWeapon,
          showHeadgear: this.showHeadgear,
          showVfx: this.showVfx,
          vfxBank: this.vfxBank
        });
        const frames = renderFramePlan(plan, this.createCanvas);
        entry = { plan, frames };
        this.cache.set(key, entry);
      }
      this.plan = entry.plan;
      this.frames = entry.frames;
      this.frameDuration = entry.plan.frameDuration;
      this.loop = entry.plan.loop;
      this.frameW = entry.plan.frameW;
      this.frameH = entry.plan.frameH;
      if (entry.plan.directionKey && entry.plan.directionKey !== this.directionKey) {
        this.directionKey = entry.plan.directionKey;
      }
    }
    currentFrameIndex() {
      return frameIndexAt(this.elapsed, this.frameDuration, this.frames.length, this.loop);
    }
    draw() {
      if (this.frames.length === 0) return;
      const index = Math.max(0, Math.min(this.frames.length - 1, this.currentFrameIndex()));
      const frame = this.frames[index];
      const geom = computeDrawGeometry(this.viewportW, this.viewportH, this.offsetY, this.scale, this.frameW, this.frameH);
      if (this.canvas.width !== geom.canvasW || this.canvas.height !== geom.canvasH) {
        this.canvas.width = geom.canvasW;
        this.canvas.height = geom.canvasH;
      }
      this.ctx.imageSmoothingEnabled = false;
      this.ctx.clearRect(0, 0, geom.canvasW, geom.canvasH);
      const canFlip = this.flipped && typeof this.ctx.save === "function" && typeof this.ctx.translate === "function" && typeof this.ctx.scale === "function" && typeof this.ctx.restore === "function";
      if (canFlip) {
        this.ctx.save();
        this.ctx.translate(geom.canvasW, 0);
        this.ctx.scale(-1, 1);
      }
      this.ctx.drawImage(frame, geom.drawX, geom.drawY, geom.drawW, geom.drawH);
      if (canFlip) this.ctx.restore();
      if (this.onFrame) this.onFrame(index, this.frames.length);
    }
    play() {
      if (!this.playing) {
        const count = this.frames.length;
        if (!this.loop && this.elapsed >= this.frameDuration * Math.max(0, count - 1)) this.elapsed = 0;
        this.lastTs = 0;
      }
      this.playing = true;
      this.startLoop();
      return true;
    }
    pause() {
      this.playing = false;
      return false;
    }
    toggle() {
      return this.playing ? this.pause() : this.play();
    }
    stepFrame(delta = 1) {
      this.playing = false;
      const count = this.frames.length;
      if (count === 0) return;
      const current = this.currentFrameIndex();
      const next = ((current + delta) % count + count) % count;
      this.elapsed = next * this.frameDuration;
      this.lastTs = 0;
      this.draw();
    }
    seekFrame(index) {
      this.playing = false;
      const count = this.frames.length;
      if (count === 0) return;
      const target = Math.max(0, Math.min(count - 1, Math.floor(index)));
      this.elapsed = target * this.frameDuration;
      this.lastTs = 0;
      this.draw();
    }
    startLoop() {
      if (this.raf || !this.rig) return;
      if (typeof requestAnimationFrame !== "function") return;
      this.raf = requestAnimationFrame((timestamp) => this.tick(timestamp));
    }
    tick(timestamp) {
      this.raf = 0;
      if (this.lastTs === 0) this.lastTs = timestamp;
      const delta = Math.min(250, Math.max(0, timestamp - this.lastTs));
      this.lastTs = timestamp;
      if (this.playing && this.frames.length > 0) {
        const before = this.currentFrameIndex();
        const step = advancePlayback(this.elapsed, delta, this.frameDuration, this.frames.length, this.loop, this.playing);
        this.elapsed = step.elapsed;
        this.playing = step.playing;
        const after = this.currentFrameIndex();
        if (after !== before || !this.playing) this.draw();
      }
      if (this.rig && this.playing) {
        this.raf = requestAnimationFrame((nextTimestamp) => this.tick(nextTimestamp));
      }
    }
    stop() {
      if (this.raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  };
  return __toCommonJS(player_exports);
})();

</script>
<script>
(() => {
  'use strict';

  const PROTOCOL_VERSION = '2026-01-26';
  const DEFAULT_RIG_ID = 'side_chibi_64_mvp';
  const REQUEST_TIMEOUT_MS = 15000;

  const els = {
    card: document.getElementById('card'),
    canvas: document.getElementById('canvas'),
    title: document.getElementById('rig-title'),
    sub: document.getElementById('rig-sub'),
    status: document.getElementById('status'),
    action: document.getElementById('action'),
    direction: document.getElementById('direction'),
    lut: document.getElementById('lut'),
    outfit: document.getElementById('outfit'),
    scale: document.getElementById('scale'),
    play: document.getElementById('play'),
    step: document.getElementById('step'),
    frameLabel: document.getElementById('frame-label'),
    feedback: document.getElementById('feedback'),
    integrate: document.getElementById('integrate'),
    feedbackStatus: document.getElementById('feedback-status'),
  };

  const state = {
    rig: null,
    source: null,
    actionName: null,
    directionKey: null,
    lut: 'original',
    outfit: '',
    canMessage: false,
    hostCapabilities: null,
    displayMode: null,
    handshakeDone: false,
    pendingArgs: null,
    pendingResult: null,
    loadStarted: false,
    loaded: false,
  };
  let player = null;

  // Host bridge (JSON-RPC 2.0 over postMessage).
  const pending = new Map();
  let nextId = 1;

  function post(message) {
    window.parent.postMessage(message, '*');
  }

  function request(method, params) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('Host request timed out: ' + method));
      }, REQUEST_TIMEOUT_MS);
      pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolve(value); },
        reject: (error) => { clearTimeout(timer); reject(error); },
      });
      post({ jsonrpc: '2.0', id, method, params });
    });
  }

  function notify(method, params) {
    post({ jsonrpc: '2.0', method, params });
  }

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object' || data.jsonrpc !== '2.0') return;
    if (data.id !== undefined && data.id !== null && pending.has(data.id)) {
      const entry = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) {
        entry.reject(new Error(String(data.error.message || 'Host error')));
      } else {
        entry.resolve(data.result);
      }
      return;
    }
    const method = data.method;
    const params = data.params && typeof data.params === 'object' ? data.params : {};
    if (method === 'ui/notifications/tool-input') {
      onToolInput(params);
    } else if (method === 'ui/notifications/tool-result') {
      onToolResult(params);
    } else if (method === 'ui/notifications/host-context-changed') {
      applyHostContext(params);
    }
  });

  function applyHostContext(context) {
    if (!context || typeof context !== 'object') return;
    if (context.theme === 'dark' || context.theme === 'light') {
      document.documentElement.dataset.theme = context.theme;
    }
    const styles = context.styles;
    const variables = styles && styles.variables && typeof styles.variables === 'object' ? styles.variables : null;
    if (variables) {
      for (const key of Object.keys(variables)) {
        if (key.indexOf('--') === 0) {
          document.documentElement.style.setProperty(key, String(variables[key]));
        }
      }
    }
    if (typeof context.displayMode === 'string') {
      state.displayMode = context.displayMode;
    }
    updateFeedbackAvailability();
  }

  function updateFeedbackAvailability() {
    const canMessage = Boolean(state.hostCapabilities?.message) && state.displayMode !== 'global';
    state.canMessage = canMessage;
    els.feedback.disabled = !canMessage;
    els.integrate.disabled = !canMessage;
    if (!canMessage) {
      els.feedbackStatus.textContent = 'Chat feedback is unavailable in this view.';
    } else if (els.feedbackStatus.textContent === 'Chat feedback is unavailable in this view.') {
      els.feedbackStatus.textContent = '';
    }
  }

  function setStatus(text, isError) {
    els.status.textContent = text;
    els.status.classList.toggle('error', Boolean(isError));
  }

  function safeIdentifier(value, max) {
    const text = String(value == null ? '' : value).replace(/[\\u0000-\\u001f\\u007f]+/g, ' ').replace(/\\s+/g, ' ').trim();
    return text.length > max ? text.slice(0, max - 3) + '...' : text;
  }

  function setSub(text) {
    els.sub.textContent = text;
  }

  function sendSizeChanged() {
    const rect = els.card.getBoundingClientRect();
    const width = Math.ceil(rect.width) || Math.ceil(document.documentElement.scrollWidth) || 360;
    const height = Math.ceil(rect.height) || Math.ceil(document.body.scrollHeight) || 240;
    notify('ui/notifications/size-changed', { width, height });
  }

  let sizeRaf = 0;
  function scheduleSizeChanged() {
    if (sizeRaf) return;
    sizeRaf = requestAnimationFrame(() => {
      sizeRaf = 0;
      sendSizeChanged();
    });
  }

  function startBridge() {
    const initPromise = request('ui/initialize', {
      protocolVersion: PROTOCOL_VERSION,
      appInfo: { name: 'pxs-preview-card', version: __PXS_VERSION__ },
      appCapabilities: { availableDisplayModes: ['inline', 'fullscreen', 'pip'] },
    }).then((result) => {
      state.hostCapabilities = result && result.hostCapabilities ? result.hostCapabilities : null;
      if (result && result.hostContext) applyHostContext(result.hostContext);
      updateFeedbackAvailability();
      notify('ui/notifications/initialized', {});
      state.handshakeDone = true;
      sendSizeChanged();
      maybeLoad();
      return result;
    }).catch((error) => {
      setStatus('Host bridge unavailable: ' + (error && error.message ? error.message : 'unknown error'), true);
      return null;
    });

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => scheduleSizeChanged());
      observer.observe(els.card);
    }
    window.addEventListener('resize', scheduleSizeChanged);

    // If the host never delivers tool input/result, fall back to the default demo rig.
    setTimeout(() => {
      if (state.handshakeDone && !state.pendingArgs && !state.pendingResult && !state.loaded && !state.loadStarted) {
        state.pendingArgs = { rigId: DEFAULT_RIG_ID };
        maybeLoad();
      }
    }, 1200);

    return initPromise;
  }

  startBridge();

  function onToolInput(params) {
    const args = params.arguments && typeof params.arguments === 'object' ? params.arguments : {};
    state.pendingArgs = args;
    maybeLoad();
  }

  function onToolResult(params) {
    state.pendingResult = params;
    const sc = params.structuredContent && typeof params.structuredContent === 'object' ? params.structuredContent : null;
    if (sc) {
      if (sc.rig && typeof sc.rig === 'object') {
        renderRig(sc.rig, sc.source || null);
        return;
      }
      if (sc.source && typeof sc.source === 'object') {
        state.pendingArgs = sc.source.kind === 'path' && typeof sc.source.path === 'string'
          ? { path: sc.source.path }
          : { rigId: typeof sc.source.id === 'string' ? sc.source.id : DEFAULT_RIG_ID };
      }
    }
    maybeLoad();
  }

  async function maybeLoad() {
    if (state.loaded || state.loadStarted || !state.handshakeDone) return;
    state.loadStarted = true;
    let args = state.pendingArgs;
    if (!args) {
      const sc = state.pendingResult && state.pendingResult.structuredContent ? state.pendingResult.structuredContent : null;
      if (sc && sc.source && typeof sc.source === 'object') {
        args = sc.source.kind === 'path' && typeof sc.source.path === 'string'
          ? { path: sc.source.path }
          : { rigId: typeof sc.source.id === 'string' ? sc.source.id : DEFAULT_RIG_ID };
      }
    }
    if (!args) args = { rigId: DEFAULT_RIG_ID };
    setStatus('Loading rig…', false);
    try {
      const result = await request('tools/call', { name: 'pxs_read_rig', arguments: args });
      if (!result || result.isError) {
        const text = result && result.content && result.content[0] && typeof result.content[0].text === 'string'
          ? result.content[0].text
          : 'pxs_read_rig failed';
        throw new Error(text);
      }
      let rig = result.structuredContent && result.structuredContent.rig ? result.structuredContent.rig : null;
      if (!rig && result.content && result.content[0] && typeof result.content[0].text === 'string') {
        try { rig = JSON.parse(result.content[0].text); } catch (error) { rig = null; }
      }
      if (!rig || typeof rig !== 'object' || rig.schemaVersion !== 'pxs-rig-character/1') {
        throw new Error('Invalid rig payload: schemaVersion pxs-rig-character/1 required');
      }
      renderRig(rig, result.structuredContent && result.structuredContent.source ? result.structuredContent.source : null);
    } catch (error) {
      state.loadStarted = false;
      setStatus('Error: ' + (error && error.message ? error.message : 'failed to load rig'), true);
    }
  }

  function syncDirectionOptions() {
    const dirs = player ? player.directions() : [];
    state.directionKey = player ? player.directionKey : null;
    els.direction.replaceChildren();
    if (dirs.length === 0) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'single';
      els.direction.appendChild(option);
      els.direction.disabled = true;
    } else {
      for (const dir of dirs) {
        const option = document.createElement('option');
        option.value = dir;
        option.textContent = dir;
        els.direction.appendChild(option);
      }
      els.direction.disabled = false;
      els.direction.value = state.directionKey || dirs[0];
    }
  }

  function syncOutfitOptions() {
    const rig = state.rig;
    const ids = player ? player.outfits() : [];
    els.outfit.replaceChildren();
    const base = document.createElement('option');
    base.value = 'base';
    base.textContent = 'Base';
    els.outfit.appendChild(base);
    for (const id of ids) {
      const option = document.createElement('option');
      option.value = id;
      const info = rig && rig.outfits ? rig.outfits[id] : null;
      option.textContent = info && typeof info.label === 'string' && info.label.length > 0 ? info.label : id;
      els.outfit.appendChild(option);
    }
    const resolved = player ? player.resolvedOutfit() : '';
    let selected = 'base';
    if (state.outfit === 'base') selected = 'base';
    else if (state.outfit && ids.includes(state.outfit)) selected = state.outfit;
    else if (resolved && ids.includes(resolved)) selected = resolved;
    els.outfit.value = selected;
    els.outfit.disabled = ids.length === 0;
  }

  function updatePlayLabel() {
    els.play.textContent = player && player.playing ? 'Pause' : 'Play';
  }

  function onPlayerFrame(index, count) {
    updatePlayLabel();
    els.frameLabel.textContent = 'Frame ' + (index + 1) + ' / ' + count;
  }

  function renderRig(rig, source) {
    state.rig = rig;
    state.source = source || null;
    state.loaded = true;
    state.loadStarted = true;
    state.outfit = '';
    const actions = rig.actions && typeof rig.actions === 'object' ? Object.keys(rig.actions) : [];
    if (actions.length === 0) {
      setStatus('Error: rig has no actions', true);
      return;
    }
    try {
      if (!player) {
        player = new PXSPlayer.RigPlayer(els.canvas, {
          maxScale: 8,
          minScale: 1,
          onFrame: onPlayerFrame,
        });
      }
      player.setRig(rig, { lutName: 'original' });
    } catch (error) {
      if (player) {
        player.pause();
        player.stop();
        player = null;
      }
      setStatus('Error: ' + (error && error.message ? error.message : 'decode failed'), true);
      return;
    }
    state.actionName = player.actionName;
    state.directionKey = player.directionKey;
    state.lut = player.lut;
    els.action.replaceChildren();
    for (const name of player.actions()) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      els.action.appendChild(option);
    }
    els.action.value = state.actionName || '';
    els.lut.value = state.lut;
    syncDirectionOptions();
    syncOutfitOptions();
    els.scale.value = String(player.scale);

    els.title.textContent = typeof rig.id === 'string' && rig.id.length > 0
      ? rig.id
      : (source && source.id ? String(source.id) : 'PXS Rig');
    setSub((typeof rig.profile === 'string' ? rig.profile : 'rig')
      + ' · ' + (typeof rig.cell === 'number' ? rig.cell : '?') + 'px · ' + actions.length + ' actions');

    updatePlayLabel();
    player.play();
    setStatus('Live preview', false);
    scheduleSizeChanged();
    sendSizeChanged();
  }

  function applyPlayerChange(action) {
    if (!player) return;
    try {
      action();
      state.actionName = player.actionName;
      state.directionKey = player.directionKey;
      state.lut = player.lut;
      updatePlayLabel();
      setStatus('Live preview', false);
    } catch (error) {
      setStatus('Error: ' + (error && error.message ? error.message : 'decode failed'), true);
    }
  }

  els.action.addEventListener('change', () => {
    if (!player) return;
    applyPlayerChange(() => {
      player.selectAction(els.action.value);
      syncDirectionOptions();
      syncOutfitOptions();
    });
  });

  els.direction.addEventListener('change', () => {
    if (!player || els.direction.disabled) return;
    applyPlayerChange(() => player.selectDirection(els.direction.value));
  });

  els.lut.addEventListener('change', () => {
    if (!player) return;
    applyPlayerChange(() => player.selectLut(els.lut.value));
  });

  els.outfit.addEventListener('change', () => {
    if (!player) return;
    state.outfit = els.outfit.value;
    applyPlayerChange(() => {
      player.selectOutfit(state.outfit);
      syncOutfitOptions();
    });
  });

  els.scale.addEventListener('change', () => {
    if (!player) return;
    const parsed = Number(els.scale.value);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    applyPlayerChange(() => player.setScale(parsed));
    scheduleSizeChanged();
  });

  els.play.addEventListener('click', () => {
    if (!player) return;
    player.toggle();
    updatePlayLabel();
  });

  els.step.addEventListener('click', () => {
    if (!player) return;
    applyPlayerChange(() => player.stepFrame(1));
  });

  function currentRigId() {
    if (!state.rig || typeof state.rig.id !== 'string' || state.rig.id.length === 0) return DEFAULT_RIG_ID;
    return safeIdentifier(state.rig.id, 64) || DEFAULT_RIG_ID;
  }

  function currentOutfit() {
    return player && player.resolvedOutfit() ? safeIdentifier(player.resolvedOutfit(), 64) : 'base';
  }

  function redrawMessage() {
    return 'Request redraw for this action: rigId=' + currentRigId()
      + ' action=' + safeIdentifier(state.actionName || 'idle', 32)
      + ' direction=' + safeIdentifier(state.directionKey || 'single', 16)
      + ' LUT=' + safeIdentifier(state.lut, 16)
      + ' outfit=' + currentOutfit();
  }

  function integrateMessage() {
    const scale = player && Number.isFinite(Number(player.scale)) ? Math.max(1, Math.min(8, Math.round(Number(player.scale)))) : 4;
    return 'Integrate into project: rigId=' + currentRigId()
      + ' action=' + safeIdentifier(state.actionName || 'idle', 32)
      + ' direction=' + safeIdentifier(state.directionKey || 'S', 16)
      + ' palette=' + safeIdentifier(state.lut, 16)
      + ' outfit=' + (player && player.resolvedOutfit() ? safeIdentifier(player.resolvedOutfit(), 64) : 'none')
      + ' scale=' + scale
      + ' — embed a <pxs-rig> element or call mountRig(canvas, bundle, options) with these settings.';
  }

  async function sendChatMessage(text) {
    if (!state.canMessage) return;
    els.feedback.disabled = true;
    els.integrate.disabled = true;
    els.feedbackStatus.textContent = 'Sending…';
    try {
      await request('ui/message', {
        role: 'user',
        content: [{ type: 'text', text }],
      });
      els.feedbackStatus.textContent = 'Sent to chat.';
    } catch (error) {
      els.feedbackStatus.textContent = 'Failed to send feedback: ' + (error && error.message ? error.message : 'unknown error');
    } finally {
      if (state.canMessage) {
        els.feedback.disabled = false;
        els.integrate.disabled = false;
      }
    }
  }

  els.feedback.addEventListener('click', () => sendChatMessage(redrawMessage()));
  els.integrate.addEventListener('click', () => sendChatMessage(integrateMessage()));
})();
</script>
</body>
</html>
`, "studio.html": `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<title>PXS Studio</title>
<style>
  :root {
    color-scheme: light dark;
    --pxs-bg: #ffffff;
    --pxs-surface: #f4f5f8;
    --pxs-fg: #16181d;
    --pxs-muted: #5a6373;
    --pxs-border: #d7dbe3;
    --pxs-accent: #6d28d9;
    --pxs-accent-fg: #ffffff;
    --pxs-danger: #b42318;
    --pxs-radius: 10px;
    --font-sans: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --pxs-bg: #15171c;
      --pxs-surface: #1d2028;
      --pxs-fg: #eef1f6;
      --pxs-muted: #9aa4b5;
      --pxs-border: #2e3340;
      --pxs-accent: #a78bfa;
      --pxs-accent-fg: #14121f;
      --pxs-danger: #fda29b;
    }
  }
  :root[data-theme="dark"] {
    --pxs-bg: #15171c;
    --pxs-surface: #1d2028;
    --pxs-fg: #eef1f6;
    --pxs-muted: #9aa4b5;
    --pxs-border: #2e3340;
    --pxs-accent: #a78bfa;
    --pxs-accent-fg: #14121f;
    --pxs-danger: #fda29b;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: transparent; }
  body {
    min-height: 100vh;
    font-family: var(--font-sans);
    color: var(--pxs-fg);
    background: var(--pxs-bg);
  }
  #app {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
    height: 100%;
    min-height: 100vh;
    padding: 12px;
    background: var(--pxs-bg);
    color: var(--pxs-fg);
    border: 1px solid var(--pxs-border);
    border-radius: var(--pxs-radius);
  }
  header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  #app-title { font-size: 15px; font-weight: 600; }
  #rig-sub { margin-left: 8px; font-size: 12px; color: var(--pxs-muted); font-family: var(--font-mono); }
  #status { font-size: 12px; color: var(--pxs-muted); }
  #status.error { color: var(--pxs-danger); }
  #layout {
    display: grid;
    grid-template-columns: 220px minmax(0, 1fr);
    gap: 10px;
    align-items: stretch;
    flex: 1;
    min-height: 0;
  }
  @media (max-width: 640px) {
    #layout { grid-template-columns: minmax(0, 1fr); }
  }
  #sidebar {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 8px;
    background: var(--pxs-surface);
    border: 1px solid var(--pxs-border);
    border-radius: 8px;
    overflow: auto;
  }
  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin-bottom: 4px;
  }
  #sidebar h2, #snippet-panel h2 {
    margin: 0;
    font-size: 11px;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--pxs-muted);
  }
  .rig-list { display: flex; flex-direction: column; gap: 4px; }
  .rig-item {
    font: inherit;
    font-size: 12px;
    text-align: left;
    color: var(--pxs-fg);
    background: transparent;
    border: 1px solid transparent;
    border-radius: 6px;
    padding: 5px 7px;
    cursor: pointer;
    overflow-wrap: anywhere;
  }
  .rig-item:hover { border-color: var(--pxs-border); }
  .rig-item.active {
    background: var(--pxs-bg);
    border-color: var(--pxs-accent);
    font-weight: 600;
  }
  .empty { margin: 0; font-size: 12px; color: var(--pxs-muted); }
  #viewer { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  #stage {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    min-height: 240px;
    padding: 8px;
    background: var(--pxs-surface);
    border: 1px solid var(--pxs-border);
    border-radius: 8px;
    overflow: auto;
  }
  #canvas {
    image-rendering: pixelated;
    image-rendering: crisp-edges;
    display: block;
    max-width: 100%;
    height: auto;
  }
  #timeline-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  #timeline {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    flex: 1;
    min-width: 0;
  }
  .timeline-frame {
    min-width: 26px;
    padding: 2px 6px;
    font-family: var(--font-mono);
    font-weight: 500;
  }
  .timeline-frame.active {
    background: var(--pxs-accent);
    color: var(--pxs-accent-fg);
    border-color: transparent;
  }
  #frame-label { font-size: 12px; color: var(--pxs-muted); font-family: var(--font-mono); }
  #controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--pxs-muted);
  }
  select, button {
    font: inherit;
    font-size: 12px;
    color: var(--pxs-fg);
    background: var(--pxs-surface);
    border: 1px solid var(--pxs-border);
    border-radius: 6px;
    padding: 4px 8px;
  }
  select:disabled { opacity: 0.55; }
  button { cursor: pointer; font-weight: 600; }
  button:disabled { opacity: 0.5; cursor: not-allowed; }
  #play { min-width: 64px; }
  #snippet-panel {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    background: var(--pxs-surface);
    border: 1px solid var(--pxs-border);
    border-radius: 8px;
  }
  .snippet {
    margin: 0;
    padding: 6px 8px;
    font-family: var(--font-mono);
    font-size: 11px;
    line-height: 1.45;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: var(--pxs-bg);
    border: 1px solid var(--pxs-border);
    border-radius: 6px;
  }
  #copy-status { font-size: 12px; color: var(--pxs-muted); }
  footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  #feedback {
    background: var(--pxs-accent);
    color: var(--pxs-accent-fg);
    border-color: transparent;
  }
  #feedback-status { font-size: 12px; color: var(--pxs-muted); }
</style>
</head>
<body>
<main id="app">
  <header>
    <div>
      <strong id="app-title">PXS Studio</strong><span id="rig-sub">connecting</span>
    </div>
    <span id="status" role="status" aria-live="polite">Connecting to host…</span>
  </header>
  <div id="layout">
    <nav id="sidebar" aria-label="Rig library">
      <section>
        <div class="section-head"><h2>Demo rigs</h2></div>
        <div id="builtin-list" class="rig-list"></div>
      </section>
      <section>
        <div class="section-head"><h2>Workspace rigs</h2><button id="refresh" type="button">Refresh</button></div>
        <div id="workspace-list" class="rig-list"></div>
      </section>
    </nav>
    <section id="viewer" aria-label="Rig preview">
      <div id="stage">
        <canvas id="canvas" width="192" height="240" aria-label="Animated PXS-Rig character preview"></canvas>
      </div>
      <div id="timeline-wrap">
        <div id="timeline" role="group" aria-label="Frame Timeline"></div>
        <span id="frame-label">Frame 0 / 0</span>
      </div>
      <div id="controls">
        <label for="action">Action
          <select id="action" aria-label="Action selector"></select>
        </label>
        <label for="direction">Direction
          <select id="direction" aria-label="Direction selector"></select>
        </label>
        <label for="lut">LUT
          <select id="lut" aria-label="Color LUT selector">
            <option value="original">original</option>
            <option value="ember">ember</option>
            <option value="frost">frost</option>
            <option value="forest">forest</option>
          </select>
        </label>
        <label for="outfit">Outfit
          <select id="outfit" aria-label="Outfit selector" disabled></select>
        </label>
        <label for="scale">Zoom
          <select id="scale" aria-label="Zoom selector">
            <option value="1">1x</option>
            <option value="2">2x</option>
            <option value="3">3x</option>
            <option value="4">4x</option>
            <option value="5">5x</option>
            <option value="6">6x</option>
            <option value="7">7x</option>
            <option value="8">8x</option>
          </select>
        </label>
        <button id="play" type="button" aria-label="Toggle play or pause">Pause</button>
        <button id="step" type="button" aria-label="Step to next frame">Step</button>
        <button id="flip" type="button" aria-label="Flip left or right">Flip L/R</button>
        <label><input type="checkbox" id="show-weapon" /> Weapon</label>
        <label><input type="checkbox" id="show-headgear" /> Headgear</label>
        <label><input type="checkbox" id="show-vfx" /> VFX</label>
      </div>
      <section id="snippet-panel" aria-label="Integration Snippet">
        <div class="section-head">
          <h2>Integration Snippet</h2>
          <button id="copy-snippet" type="button">Copy</button>
          <span id="copy-status" role="status" aria-live="polite"></span>
        </div>
        <pre id="snippet-html" class="snippet"></pre>
        <pre id="snippet-js" class="snippet"></pre>
      </section>
    </section>
  </div>
  <footer>
    <button id="feedback" type="button" hidden disabled>Request redraw</button>
    <button id="integrate" type="button" hidden disabled>Integrate into project</button>
    <span id="feedback-status" role="status" aria-live="polite"></span>
  </footer>
</main>
<script>
"use strict";
var PXSPlayer = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // packages/mcp-studio/src/ui/player.ts
  var player_exports = {};
  __export(player_exports, {
    DEFAULT_LUT: () => DEFAULT_LUT,
    DIRECTION_ORDER: () => DIRECTION_ORDER,
    MAX_FRAME_COUNT: () => MAX_FRAME_COUNT,
    MAX_FRAME_DIMENSION: () => MAX_FRAME_DIMENSION,
    MAX_STRIP_PIXELS: () => MAX_STRIP_PIXELS,
    MAX_VIEWPORT_DIMENSION: () => MAX_VIEWPORT_DIMENSION,
    RigPlayer: () => RigPlayer,
    actionNames: () => actionNames,
    advancePlayback: () => advancePlayback,
    buildFramePlan: () => buildFramePlan,
    buildIntegrationSnippet: () => buildIntegrationSnippet,
    computeDrawGeometry: () => computeDrawGeometry,
    computeViewport: () => computeViewport,
    decodeBase64: () => decodeBase64,
    decodeBase64Text: () => decodeBase64Text,
    decodeIndices: () => decodeIndices,
    decodeVfxAsset: () => decodeVfxAsset,
    defaultScaleForViewport: () => defaultScaleForViewport,
    directionKeys: () => directionKeys,
    documentCanvasFactory: () => documentCanvasFactory,
    frameIndexAt: () => frameIndexAt,
    renderFramePlan: () => renderFramePlan,
    resolveOutfit: () => resolveOutfit,
    resolveView: () => resolveView,
    selectPalette: () => selectPalette,
    vfxRefsForFrame: () => vfxRefsForFrame
  });
  var DIRECTION_ORDER = ["S", "SE", "E", "NE", "N", "NW", "W", "SW"];
  var DEFAULT_LUT = "original";
  var MAX_FRAME_DIMENSION = 4096;
  var MAX_STRIP_PIXELS = 16 * 1024 * 1024;
  var MAX_FRAME_COUNT = 4096;
  var MAX_VIEWPORT_DIMENSION = 4096;
  function boundedDimension(value, fallback, label, max) {
    const parsed = typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
    if (parsed > max) throw new Error(\`\${label} \${parsed} exceeds the \${max} pixel limit\`);
    return parsed;
  }
  function resolveStripGeometry(rawCell, strip, defaultCell, label) {
    const fallbackHeight = typeof strip.height === "number" && Number.isFinite(strip.height) && strip.height > 0 && strip.height <= MAX_FRAME_DIMENSION ? Math.floor(strip.height) : defaultCell;
    const cell = boundedDimension(rawCell, fallbackHeight, \`\${label} cell\`, MAX_FRAME_DIMENSION);
    const stripWidth = boundedDimension(strip.width, cell, \`\${label} strip width\`, MAX_STRIP_PIXELS);
    const stripHeight = boundedDimension(strip.height, cell, \`\${label} strip height\`, MAX_FRAME_DIMENSION);
    if (stripWidth * stripHeight > MAX_STRIP_PIXELS) {
      throw new Error(\`\${label} strip dimensions \${stripWidth}x\${stripHeight} exceed the \${MAX_STRIP_PIXELS} pixel limit\`);
    }
    const frameCount = Math.max(1, Math.floor(stripWidth / cell));
    if (frameCount > MAX_FRAME_COUNT) {
      throw new Error(\`\${label} frame count \${frameCount} exceeds the \${MAX_FRAME_COUNT} frame limit\`);
    }
    return { cell, stripWidth, stripHeight, frameCount };
  }
  function decodeBase64(text) {
    const binary = atob(String(text || ""));
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  }
  function decodeBase64Text(base64, maxBytes) {
    const bytes = decodeBase64(base64);
    if (typeof maxBytes === "number" && bytes.byteLength > maxBytes) {
      throw new Error(\`decoded data is \${bytes.byteLength} bytes, exceeding the \${maxBytes} byte limit\`);
    }
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }
  function decodeIndices(sprite, expectedLength) {
    const codec = typeof sprite.codec === "string" && sprite.codec.length > 0 ? sprite.codec : "raw-b64/1";
    const raw = decodeBase64(typeof sprite.indices === "string" ? sprite.indices : "");
    if (codec === "raw-b64/1") {
      if (typeof expectedLength === "number" && raw.length !== expectedLength) {
        throw new Error("raw-b64/1 length mismatch");
      }
      if (raw.length > MAX_STRIP_PIXELS) {
        throw new Error(\`decoded sprite length \${raw.length} exceeds the \${MAX_STRIP_PIXELS} pixel limit\`);
      }
      return raw;
    }
    if (codec !== "rle-b64/1") throw new Error("Unsupported indices codec: " + String(codec));
    if (raw.length % 2 !== 0) throw new Error("rle-b64/1 truncated run/value pair");
    let length;
    if (typeof expectedLength === "number") {
      if (!Number.isInteger(expectedLength) || expectedLength < 0 || expectedLength > MAX_STRIP_PIXELS) {
        throw new Error(\`declared sprite length \${expectedLength} exceeds the \${MAX_STRIP_PIXELS} pixel limit\`);
      }
      length = expectedLength;
    } else {
      length = rleDecodedLength(raw);
      if (length > MAX_STRIP_PIXELS) {
        throw new Error(\`RLE decoded length \${length} exceeds the \${MAX_STRIP_PIXELS} pixel limit\`);
      }
    }
    const out = new Uint8Array(length);
    let cursor = 0;
    for (let i = 0; i < raw.length; i += 2) {
      const run = raw[i];
      const value = raw[i + 1];
      if (run === 0) throw new Error("rle-b64/1 invalid zero run");
      if (cursor + run > length) throw new Error("rle-b64/1 overrun");
      out.fill(value, cursor, cursor + run);
      cursor += run;
    }
    if (cursor !== length) throw new Error("rle-b64/1 decoded length mismatch");
    return out;
  }
  function rleDecodedLength(raw) {
    let total = 0;
    for (let i = 0; i < raw.length; i += 2) total += raw[i];
    return total;
  }
  function directionKeys(action) {
    if (!action || !action.directions || typeof action.directions !== "object") return [];
    const dirs = Object.keys(action.directions);
    const ordered = DIRECTION_ORDER.filter((key) => dirs.includes(key));
    for (const key of dirs) {
      if (!ordered.includes(key)) ordered.push(key);
    }
    return ordered;
  }
  function actionNames(rig) {
    return rig && rig.actions && typeof rig.actions === "object" ? Object.keys(rig.actions) : [];
  }
  function resolveView(rig, actionName, directionName) {
    const names = actionNames(rig);
    if (names.length === 0) return null;
    const chosen = actionName && names.includes(actionName) ? actionName : names.includes("idle") ? "idle" : names[0];
    const action = rig.actions[chosen];
    if (!action || typeof action !== "object") return null;
    if (action.strip && typeof action.strip.indices === "string") {
      return {
        action,
        actionName: chosen,
        directionKey: null,
        entry: action,
        strip: action.strip,
        outfitSource: action.outfits && typeof action.outfits === "object" ? action.outfits : {}
      };
    }
    if (action.directions && typeof action.directions === "object") {
      const namesForAction = Object.keys(action.directions);
      if (namesForAction.length === 0) return null;
      const preferred = directionName && action.directions[directionName] ? directionName : namesForAction.includes("S") ? "S" : namesForAction[0];
      const ordered = [preferred, ...namesForAction.filter((key) => key !== preferred)];
      for (const key of ordered) {
        const entry = action.directions[key];
        if (entry && entry.strip && typeof entry.strip.indices === "string") {
          return {
            action,
            actionName: chosen,
            directionKey: key,
            entry,
            strip: entry.strip,
            outfitSource: entry.outfits && typeof entry.outfits === "object" ? entry.outfits : action.outfits || {}
          };
        }
      }
    }
    return null;
  }
  function resolveOutfit(rig, view, requested) {
    const available = Object.keys(view.outfitSource || {});
    const trimmed = typeof requested === "string" ? requested.trim() : "";
    let id = "";
    if (trimmed === "base" || trimmed === "none") {
      id = "";
    } else if (trimmed && available.includes(trimmed)) {
      id = trimmed;
    } else if (typeof rig.defaultOutfit === "string" && available.includes(rig.defaultOutfit)) {
      id = rig.defaultOutfit;
    }
    const set = id ? view.outfitSource[id] || null : null;
    if (id && !set) id = "";
    const info = id && rig.outfits ? rig.outfits[id] : void 0;
    const composition = info && info.composition === "complete" ? "complete" : "layered";
    return { id, composition, set };
  }
  function selectPalette(lutName, primary, fallback) {
    const name = typeof lutName === "string" && lutName.length > 0 ? lutName : DEFAULT_LUT;
    const primaryLut = primary && primary.luts ? primary.luts[name] : void 0;
    if (Array.isArray(primaryLut)) return primaryLut;
    const fallbackLut = fallback && fallback.luts ? fallback.luts[name] : void 0;
    if (Array.isArray(fallbackLut)) return fallbackLut;
    if (primary && Array.isArray(primary.palette)) return primary.palette;
    if (fallback && Array.isArray(fallback.palette)) return fallback.palette;
    return [];
  }
  function decodeLayerSprite(sprite, fallbackTransparent) {
    const width = boundedDimension(sprite.width, 0, "sprite width", MAX_FRAME_DIMENSION);
    const height = boundedDimension(sprite.height, 0, "sprite height", MAX_FRAME_DIMENSION);
    if (!width || !height) throw new Error("indexed sprite is missing width or height");
    if (typeof sprite.indices !== "string") throw new Error("indexed sprite is missing indices");
    const indices = decodeIndices(sprite, width * height);
    const transparentIndex = typeof sprite.transparentIndex === "number" ? sprite.transparentIndex : fallbackTransparent;
    return { width, height, indices, transparentIndex };
  }
  function sliceIndices(indices, stripWidth, xOffset, width, height) {
    const out = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const srcX = xOffset + x;
        out[y * width + x] = srcX >= 0 && srcX < stripWidth ? indices[y * stripWidth + srcX] ?? 0 : 0;
      }
    }
    return out;
  }
  function socketForFrame(entry, action, frameIndex) {
    const list = Array.isArray(entry.sockets) && entry.sockets.length > 0 ? entry.sockets : Array.isArray(action.sockets) ? action.sockets : [];
    if (list.length === 0) return {};
    const match = list.find((candidate) => candidate && candidate.frame === frameIndex + 1) || list.find((candidate) => candidate && candidate.frame === frameIndex) || list[frameIndex] || list[0];
    return match && match.sockets && typeof match.sockets === "object" ? match.sockets : {};
  }
  function pickGear(rig, action, pool, kind) {
    if (!pool) return null;
    const items = Object.keys(pool).map((key) => pool[key]).filter((item) => Boolean(item && item.sprite && typeof item.sprite.indices === "string"));
    if (items.length === 0) return null;
    if (kind === "weapon") {
      const preferredSocket = typeof action.weaponSocket === "string" ? action.weaponSocket : null;
      if (preferredSocket) {
        const match = items.find((item) => item.socket === preferredSocket);
        if (match) return match;
      }
      const slotSchema = rig.slotSchema;
      const primary = slotSchema && typeof slotSchema.primaryWeaponSlot === "string" ? slotSchema.primaryWeaponSlot : null;
      if (primary) {
        const match = items.find((item) => item.socket === primary);
        if (match) return match;
      }
    }
    return items[0];
  }
  function buildGearLayer(gear, sockets, lutName, fallback) {
    const sprite = gear.sprite;
    if (!sprite || typeof sprite.indices !== "string") return null;
    const socketId = typeof gear.socket === "string" ? gear.socket : "";
    const pose = socketId ? sockets[socketId] : void 0;
    if (!pose) return null;
    const decoded = decodeLayerSprite(sprite, typeof sprite.transparentIndex === "number" ? sprite.transparentIndex : -1);
    const anchorX = gear.anchor && typeof gear.anchor.x === "number" ? gear.anchor.x : 0;
    const anchorY = gear.anchor && typeof gear.anchor.y === "number" ? gear.anchor.y : 0;
    const offsetX = gear.offset && typeof gear.offset.x === "number" ? gear.offset.x : 0;
    const offsetY = gear.offset && typeof gear.offset.y === "number" ? gear.offset.y : 0;
    const layer = pose.layer ?? (gear.mount === "headwear" ? "front" : "back");
    return {
      kind: "gear",
      width: decoded.width,
      height: decoded.height,
      indices: decoded.indices,
      palette: selectPalette(lutName, sprite, fallback),
      transparentIndex: decoded.transparentIndex,
      x: Math.round(pose.x + offsetX - anchorX),
      y: Math.round(pose.y + offsetY - anchorY),
      z: layer
    };
  }
  function buildVfxLayers(vfxBank, action, frameIndex, sockets, lutName, frameW, frameH) {
    if (!vfxBank || !vfxBank.assets) return [];
    const layers = [];
    for (const ref of vfxRefsForFrame(action, frameIndex)) {
      const asset = vfxBank.assets[ref.vfxId];
      const strip = asset && asset.strip;
      if (!asset || !strip || typeof strip.indices !== "string") continue;
      const { cell, stripWidth, stripHeight, frameCount } = resolveStripGeometry(asset.cell, strip, 32, "VFX");
      const triggerFrame = typeof ref.triggerFrame === "number" ? ref.triggerFrame : 0;
      const localFrame = frameIndex - triggerFrame;
      const assetFrame = asset.loop !== false ? (localFrame % frameCount + frameCount) % frameCount : Math.max(0, Math.min(frameCount - 1, localFrame));
      let anchorX = frameW / 2;
      let anchorY = frameH / 2;
      if (typeof ref.anchor === "string") {
        const pose = sockets[ref.anchor];
        if (!pose) continue;
        anchorX = pose.x;
        anchorY = pose.y;
      } else if (ref.anchor && typeof ref.anchor === "object") {
        const anchor = ref.anchor;
        if (typeof anchor.x === "number") anchorX = anchor.x;
        if (typeof anchor.y === "number") anchorY = anchor.y;
      }
      const offsetX = ref.offset && typeof ref.offset.x === "number" ? ref.offset.x : 0;
      const offsetY = ref.offset && typeof ref.offset.y === "number" ? ref.offset.y : 0;
      const indices = decodeIndices(strip, stripWidth * stripHeight);
      layers.push({
        kind: "vfx",
        width: cell,
        height: stripHeight,
        indices: sliceIndices(indices, stripWidth, assetFrame * cell, cell, stripHeight),
        palette: selectPalette(lutName, strip, null),
        transparentIndex: typeof strip.transparentIndex === "number" ? strip.transparentIndex : -1,
        x: Math.round(anchorX - cell / 2 + offsetX),
        y: Math.round(anchorY - stripHeight / 2 + offsetY),
        z: ref.layer === "front" ? "front" : "back"
      });
    }
    return layers;
  }
  function buildFramePlan(rig, options = {}) {
    const view = resolveView(rig, options.actionName, options.directionName);
    if (!view) {
      throw new Error('Action "' + (options.actionName || "idle") + '" has no decodable strip');
    }
    const action = view.action;
    const strip = view.strip;
    const lutName = typeof options.lutName === "string" && options.lutName.length > 0 ? options.lutName : DEFAULT_LUT;
    const outfit = resolveOutfit(rig, view, options.outfitName);
    const { cell, stripWidth, stripHeight, frameCount: stripFrameCount } = resolveStripGeometry(rig.cell, strip, 64, "rig");
    const outfitIds = Object.keys(view.outfitSource || {});
    const frameDuration = typeof action.frameDurationMs === "number" && action.frameDurationMs > 0 ? action.frameDurationMs : 180;
    const loop = action.loop !== false;
    const weapon = options.showWeapon === true ? pickGear(rig, action, rig.weapons, "weapon") : null;
    const headgear = options.showHeadgear === true ? pickGear(rig, action, rig.hats, "hat") : null;
    const showVfx = options.showVfx === true && Boolean(options.vfxBank);
    const buildOverlays = (frameIndex, width, height) => {
      const sockets = socketForFrame(view.entry, action, frameIndex);
      const back = [];
      const front = [];
      if (showVfx) {
        for (const layer of buildVfxLayers(options.vfxBank, action, frameIndex, sockets, lutName, width, height)) {
          (layer.z === "front" ? front : back).push(layer);
        }
      }
      for (const gear of [weapon, headgear]) {
        if (!gear) continue;
        const layer = buildGearLayer(gear, sockets, lutName, strip);
        if (layer) (layer.z === "front" ? front : back).push(layer);
      }
      return { back, front };
    };
    if (outfit.id && outfit.composition === "complete" && outfit.set && Array.isArray(outfit.set.frames) && outfit.set.frames.length > 0) {
      if (outfit.set.frames.length > MAX_FRAME_COUNT) {
        throw new Error(\`rig frame count \${outfit.set.frames.length} exceeds the \${MAX_FRAME_COUNT} frame limit\`);
      }
      const palette = selectPalette(lutName, outfit.set, strip);
      const frames2 = [];
      let frameW = cell;
      let frameH = stripHeight;
      const fallbackTransparent = typeof outfit.set.transparentIndex === "number" ? outfit.set.transparentIndex : -1;
      let frameIndex = 0;
      for (const frame of outfit.set.frames) {
        if (!frame || typeof frame.indices !== "string") continue;
        const decoded = decodeLayerSprite(frame, fallbackTransparent);
        frameW = decoded.width;
        frameH = decoded.height;
        const overlays = buildOverlays(frameIndex, decoded.width, decoded.height);
        frames2.push({
          width: decoded.width,
          height: decoded.height,
          layers: [
            ...overlays.back,
            {
              kind: "outfit",
              width: decoded.width,
              height: decoded.height,
              indices: decoded.indices,
              palette,
              transparentIndex: decoded.transparentIndex
            },
            ...overlays.front
          ]
        });
        frameIndex++;
      }
      if (frames2.length > 0) {
        return {
          actionName: view.actionName,
          directionKey: view.directionKey,
          outfit: outfit.id,
          composition: "complete",
          lut: lutName,
          frameCount: frames2.length,
          frameDuration,
          loop,
          frameW,
          frameH,
          source: "outfit",
          outfitIds,
          frames: frames2
        };
      }
    }
    const baseIndices = decodeIndices(strip, stripWidth * stripHeight);
    const basePalette = selectPalette(lutName, strip, null);
    const baseTransparent = typeof strip.transparentIndex === "number" ? strip.transparentIndex : -1;
    const outfitSet = outfit.set;
    const outfitPalette = outfitSet ? selectPalette(lutName, outfitSet, strip) : [];
    const hairSet = view.entry.hairLayers;
    const hairPalette = hairSet ? selectPalette(lutName, hairSet, strip) : [];
    const hairFrames = hairSet && Array.isArray(hairSet.frames) ? hairSet.frames : [];
    const outfitFrames = outfitSet && Array.isArray(outfitSet.frames) ? outfitSet.frames : [];
    const hairTransparent = typeof hairSet?.transparentIndex === "number" ? hairSet.transparentIndex : -1;
    const outfitTransparent = typeof outfitSet?.transparentIndex === "number" ? outfitSet.transparentIndex : -1;
    const frames = [];
    let planW = cell;
    let planH = stripHeight;
    for (let frameIndex = 0; frameIndex < stripFrameCount; frameIndex++) {
      const layers = [];
      let frameW = cell;
      let frameH = stripHeight;
      const overlays = buildOverlays(frameIndex, cell, stripHeight);
      const track = (width, height) => {
        if (width > frameW) frameW = width;
        if (height > frameH) frameH = height;
      };
      const hairFrame = hairFrames[frameIndex] || hairFrames.find((candidate) => candidate && candidate.frame === frameIndex + 1);
      const pushHair = (kind, sprite) => {
        if (!sprite || typeof sprite.indices !== "string") return;
        const decoded = decodeLayerSprite(sprite, hairTransparent);
        layers.push({
          kind,
          width: decoded.width,
          height: decoded.height,
          indices: decoded.indices,
          palette: hairPalette,
          transparentIndex: decoded.transparentIndex
        });
        track(decoded.width, decoded.height);
      };
      for (const layer of overlays.back) layers.push(layer);
      if (hairFrame) pushHair("hair_back", hairFrame.hair_back);
      layers.push({
        kind: "base",
        width: cell,
        height: stripHeight,
        indices: sliceIndices(baseIndices, stripWidth, frameIndex * cell, cell, stripHeight),
        palette: basePalette,
        transparentIndex: baseTransparent
      });
      if (outfit.id && outfitSet && outfitFrames[frameIndex] && typeof outfitFrames[frameIndex].indices === "string") {
        const decoded = decodeLayerSprite(outfitFrames[frameIndex], outfitTransparent);
        layers.push({
          kind: "outfit",
          width: decoded.width,
          height: decoded.height,
          indices: decoded.indices,
          palette: outfitPalette,
          transparentIndex: decoded.transparentIndex
        });
        track(decoded.width, decoded.height);
      }
      if (hairFrame) {
        pushHair("hair_bangs", hairFrame.hair_bangs);
        pushHair("hair_top", hairFrame.hair_top);
      }
      for (const layer of overlays.front) layers.push(layer);
      if (frameW > planW) planW = frameW;
      if (frameH > planH) planH = frameH;
      frames.push({ width: frameW, height: frameH, layers });
    }
    return {
      actionName: view.actionName,
      directionKey: view.directionKey,
      outfit: outfit.id,
      composition: "layered",
      lut: lutName,
      frameCount: frames.length,
      frameDuration,
      loop,
      frameW: planW,
      frameH: planH,
      source: outfit.id ? "composite" : "base",
      outfitIds,
      frames
    };
  }
  function documentCanvasFactory(doc) {
    return (width, height) => {
      const target = doc || (typeof document !== "undefined" ? document : void 0);
      if (!target) throw new Error("document is unavailable for canvas creation");
      const canvas = target.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      return canvas;
    };
  }
  function renderFramePlan(plan, createCanvas) {
    return plan.frames.map((frame) => {
      boundedDimension(frame.width, 0, "frame width", MAX_FRAME_DIMENSION);
      boundedDimension(frame.height, 0, "frame height", MAX_FRAME_DIMENSION);
      const canvas = createCanvas(frame.width, frame.height);
      canvas.width = frame.width;
      canvas.height = frame.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2D canvas context is unavailable");
      const rgba = new Uint8ClampedArray(frame.width * frame.height * 4);
      for (const layer of frame.layers) {
        const { indices, width, height, palette, transparentIndex } = layer;
        const offX = typeof layer.x === "number" ? Math.round(layer.x) : 0;
        const offY = typeof layer.y === "number" ? Math.round(layer.y) : 0;
        const startY = Math.max(0, -offY);
        const endY = Math.min(height, frame.height - offY);
        const startX = Math.max(0, -offX);
        const endX = Math.min(width, frame.width - offX);
        for (let y = startY; y < endY; y++) {
          for (let x = startX; x < endX; x++) {
            const index = indices[y * width + x];
            if (index === transparentIndex || index >= palette.length) continue;
            const rgb = palette[index];
            if (!rgb) continue;
            const offset = ((y + offY) * frame.width + (x + offX)) * 4;
            rgba[offset] = rgb[0];
            rgba[offset + 1] = rgb[1];
            rgba[offset + 2] = rgb[2];
            rgba[offset + 3] = 255;
          }
        }
      }
      const image = ctx.createImageData(frame.width, frame.height);
      image.data.set(rgba);
      ctx.putImageData(image, 0, 0);
      return canvas;
    });
  }
  function decodeVfxAsset(asset, lutName, createCanvas) {
    const strip = asset.strip;
    if (!strip || typeof strip.indices !== "string") throw new Error("VFX asset is missing strip");
    const { cell, stripWidth, stripHeight, frameCount } = resolveStripGeometry(asset.cell, strip, 32, "VFX");
    const indices = decodeIndices(strip, stripWidth * stripHeight);
    const palette = selectPalette(lutName || DEFAULT_LUT, strip, null);
    const transparentIndex = typeof strip.transparentIndex === "number" ? strip.transparentIndex : -1;
    const frames = [];
    for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
      frames.push({
        width: cell,
        height: stripHeight,
        layers: [{
          kind: "vfx",
          width: cell,
          height: stripHeight,
          indices: sliceIndices(indices, stripWidth, frameIndex * cell, cell, stripHeight),
          palette,
          transparentIndex
        }]
      });
    }
    const plan = {
      actionName: "vfx",
      directionKey: null,
      outfit: "",
      composition: "layered",
      lut: lutName || DEFAULT_LUT,
      frameCount,
      frameDuration: typeof asset.frameDurationMs === "number" && asset.frameDurationMs > 0 ? asset.frameDurationMs : 70,
      loop: asset.loop !== false,
      frameW: cell,
      frameH: stripHeight,
      source: "base",
      outfitIds: [],
      frames
    };
    return {
      id: typeof asset.id === "string" ? asset.id : "",
      label: typeof asset.label === "string" ? asset.label : typeof asset.id === "string" ? asset.id : "",
      frames: renderFramePlan(plan, createCanvas),
      frameDuration: plan.frameDuration,
      loop: plan.loop,
      cell,
      frameW: cell,
      frameH: stripHeight,
      frameCount
    };
  }
  function vfxRefsForFrame(action, frameIndex) {
    const refs = action && action.taxonomy && Array.isArray(action.taxonomy.vfxRefs) ? action.taxonomy.vfxRefs : [];
    return refs.filter((ref) => {
      if (!ref || typeof ref.vfxId !== "string") return false;
      if (typeof ref.triggerFrame === "number" && frameIndex < ref.triggerFrame) return false;
      if (typeof ref.endFrame === "number" && frameIndex > ref.endFrame) return false;
      return true;
    });
  }
  function escapeSnippetAttribute(value) {
    return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function buildIntegrationSnippet(input) {
    const rigId = String(input.id ?? "rig");
    const source = input.src || \`/api/rigs/\${encodeURIComponent(rigId)}\`;
    const domId = \`pxs-rig-\${rigId.replace(/[^a-zA-Z0-9_-]/g, "_")}\`;
    const scaleValue = Number.isFinite(Number(input.scale)) && Number(input.scale) > 0 ? Number(input.scale) : 4;
    const action = String(input.action ?? "idle");
    const direction = String(input.direction ?? "S");
    const palette = String(input.palette ?? DEFAULT_LUT);
    const outfit = String(input.outfit ?? "none");
    const htmlAttrs = [
      \`id="\${escapeSnippetAttribute(domId)}"\`,
      \`src="\${escapeSnippetAttribute(source)}"\`,
      \`action="\${escapeSnippetAttribute(action)}"\`,
      \`direction="\${escapeSnippetAttribute(direction)}"\`,
      \`palette="\${escapeSnippetAttribute(palette)}"\`,
      \`outfit="\${escapeSnippetAttribute(outfit)}"\`,
      \`scale="\${escapeSnippetAttribute(scaleValue)}"\`
    ].join(" ");
    const mountOptions = [
      \`action: \${JSON.stringify(action)}\`,
      \`direction: \${JSON.stringify(direction)}\`,
      \`palette: \${JSON.stringify(palette)}\`,
      \`outfit: \${JSON.stringify(outfit)}\`,
      \`scale: \${scaleValue}\`
    ].join(", ");
    const js = [
      "import { loadRig, mountRig } from 'pxs-gen';",
      \`const bundle = await loadRig(\${JSON.stringify(source)});\`,
      "const canvas = document.createElement('canvas');",
      \`canvas.id = \${JSON.stringify(\`\${domId}-canvas\`)};\`,
      "document.body.append(canvas);",
      \`mountRig(canvas, bundle, { \${mountOptions} });\`
    ].join("\\n");
    return { html: \`<pxs-rig \${htmlAttrs}></pxs-rig>\`, js };
  }
  function frameIndexAt(elapsed, frameDuration, frameCount, loop) {
    if (frameCount <= 0) return 0;
    const duration = Math.max(1, frameDuration);
    const raw = Math.floor(elapsed / duration);
    if (loop) return (raw % frameCount + frameCount) % frameCount;
    return Math.max(0, Math.min(raw, frameCount - 1));
  }
  function advancePlayback(elapsed, delta, frameDuration, frameCount, loop, playing) {
    if (!playing || frameCount <= 0) return { elapsed, playing };
    let nextElapsed = elapsed + delta;
    let nextPlaying = playing;
    if (!loop) {
      const lastStart = Math.max(0, frameCount - 1) * frameDuration;
      if (nextElapsed >= lastStart + frameDuration) {
        nextElapsed = lastStart;
        nextPlaying = false;
      }
    }
    return { elapsed: nextElapsed, playing: nextPlaying };
  }
  function computeViewport(rig) {
    const viewport = rig.viewport && typeof rig.viewport === "object" ? rig.viewport : {};
    const cell = typeof rig.cell === "number" && Number.isFinite(rig.cell) && rig.cell > 0 ? Math.min(MAX_FRAME_DIMENSION, Math.floor(rig.cell)) : 64;
    const rawWidth = typeof viewport.width === "number" && Number.isFinite(viewport.width) && viewport.width > 0 ? viewport.width : cell;
    const rawHeight = typeof viewport.height === "number" && Number.isFinite(viewport.height) && viewport.height > 0 ? viewport.height : rawWidth;
    const viewportW = Math.min(MAX_VIEWPORT_DIMENSION, rawWidth);
    const viewportH = Math.min(MAX_VIEWPORT_DIMENSION, rawHeight);
    const rawOffset = typeof viewport.baseOffsetY === "number" && Number.isFinite(viewport.baseOffsetY) ? viewport.baseOffsetY : 0;
    const offsetY = Math.max(-MAX_VIEWPORT_DIMENSION, Math.min(MAX_VIEWPORT_DIMENSION, rawOffset));
    return { viewportW, viewportH, offsetY };
  }
  function defaultScaleForViewport(viewportW, viewportH, maxCanvas = 240, maxScale = 6) {
    return Math.max(1, Math.min(maxScale, Math.floor(maxCanvas / Math.max(1, viewportW, viewportH))));
  }
  function computeDrawGeometry(viewportW, viewportH, offsetY, scale, frameW, frameH) {
    const safeScale = Math.max(0.1, scale);
    return {
      viewportW,
      viewportH,
      offsetY,
      scale: safeScale,
      canvasW: Math.max(1, Math.round(viewportW * safeScale)),
      canvasH: Math.max(1, Math.round(viewportH * safeScale)),
      frameW,
      frameH,
      drawX: Math.max(0, Math.round((viewportW - frameW) / 2 * safeScale)),
      drawY: Math.round(offsetY * safeScale),
      drawW: Math.max(1, Math.round(frameW * safeScale)),
      drawH: Math.max(1, Math.round(frameH * safeScale))
    };
  }
  var RigPlayer = class {
    constructor(canvas, options = {}) {
      __publicField(this, "canvas");
      __publicField(this, "ctx");
      __publicField(this, "createCanvas");
      __publicField(this, "maxScale");
      __publicField(this, "minScale");
      __publicField(this, "onFrame");
      __publicField(this, "rig", null);
      __publicField(this, "actionName", null);
      __publicField(this, "directionKey", null);
      __publicField(this, "requestedOutfit", "");
      __publicField(this, "lut", DEFAULT_LUT);
      __publicField(this, "scale", 1);
      __publicField(this, "playing", true);
      __publicField(this, "flipped", false);
      __publicField(this, "showWeapon", false);
      __publicField(this, "showHeadgear", false);
      __publicField(this, "showVfx", false);
      __publicField(this, "vfxBank", null);
      __publicField(this, "elapsed", 0);
      __publicField(this, "lastTs", 0);
      __publicField(this, "raf", 0);
      __publicField(this, "plan", null);
      __publicField(this, "frames", []);
      __publicField(this, "frameDuration", 180);
      __publicField(this, "loop", true);
      __publicField(this, "frameW", 0);
      __publicField(this, "frameH", 0);
      __publicField(this, "viewportW", 64);
      __publicField(this, "viewportH", 64);
      __publicField(this, "offsetY", 0);
      __publicField(this, "cache", /* @__PURE__ */ new Map());
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2D canvas context is unavailable");
      this.ctx = ctx;
      this.createCanvas = options.createCanvas || documentCanvasFactory(options.document);
      this.maxScale = typeof options.maxScale === "number" && options.maxScale > 0 ? options.maxScale : 6;
      this.minScale = typeof options.minScale === "number" && options.minScale > 0 ? options.minScale : 1;
      this.scale = typeof options.scale === "number" && options.scale > 0 ? options.scale : 1;
      this.vfxBank = options.vfxBank ?? null;
      this.onFrame = options.onFrame;
    }
    setRig(rig, options = {}) {
      const actions = actionNames(rig);
      if (actions.length === 0) throw new Error("rig has no actions");
      this.stop();
      this.rig = rig;
      this.cache.clear();
      const actionName = options.actionName && actions.includes(options.actionName) ? options.actionName : actions.includes("idle") ? "idle" : actions[0];
      const geom = computeViewport(rig);
      this.viewportW = geom.viewportW;
      this.viewportH = geom.viewportH;
      this.offsetY = geom.offsetY;
      this.lut = options.lutName || DEFAULT_LUT;
      this.requestedOutfit = options.outfitName || "";
      this.actionName = actionName;
      this.directionKey = this.pickDirection(actionName, options.directionName || null);
      if (!options.keepScale) {
        this.scale = Math.max(this.minScale, Math.min(this.maxScale, defaultScaleForViewport(this.viewportW, this.viewportH, 240, this.maxScale)));
      }
      this.elapsed = 0;
      this.lastTs = 0;
      this.playing = true;
      this.applyFrames();
      this.draw();
    }
    pickDirection(actionName, preferred) {
      const action = this.rig && this.rig.actions ? this.rig.actions[actionName] : void 0;
      const dirs = directionKeys(action);
      if (dirs.length === 0) return null;
      if (preferred && dirs.includes(preferred)) return preferred;
      return dirs.includes("S") ? "S" : dirs[0];
    }
    actions() {
      return actionNames(this.rig);
    }
    directions() {
      const action = this.rig && this.rig.actions && this.actionName ? this.rig.actions[this.actionName] : void 0;
      return directionKeys(action);
    }
    outfits() {
      return this.plan ? this.plan.outfitIds.slice() : [];
    }
    resolvedOutfit() {
      return this.plan ? this.plan.outfit : "";
    }
    resolvedComposition() {
      return this.plan ? this.plan.composition : "layered";
    }
    frameCount() {
      return this.frames.length;
    }
    selectAction(name) {
      if (!this.rig) return;
      if (!this.actions().includes(name)) return;
      this.actionName = name;
      this.directionKey = this.pickDirection(name, this.directionKey);
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    selectDirection(key) {
      if (!this.rig || !this.actionName) return;
      if (!this.directions().includes(key)) return;
      this.directionKey = key;
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    selectOutfit(name) {
      this.requestedOutfit = name || "";
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    selectLut(name) {
      this.lut = name || DEFAULT_LUT;
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    setScale(scale) {
      const parsed = Number(scale);
      if (!Number.isFinite(parsed) || parsed < this.minScale) return;
      this.scale = Math.min(this.maxScale, parsed);
      this.draw();
    }
    setShowWeapon(value) {
      this.showWeapon = Boolean(value);
      this.refreshFrames();
    }
    setShowHeadgear(value) {
      this.showHeadgear = Boolean(value);
      this.refreshFrames();
    }
    setShowVfx(value) {
      this.showVfx = Boolean(value);
      this.refreshFrames();
    }
    setFlip(value) {
      this.flipped = Boolean(value);
      this.draw();
    }
    toggleFlip() {
      this.flipped = !this.flipped;
      this.draw();
      return this.flipped;
    }
    refreshFrames() {
      this.elapsed = 0;
      this.lastTs = 0;
      this.applyFrames();
      this.draw();
    }
    applyFrames() {
      if (!this.rig || !this.actionName) return;
      const key = [
        this.actionName,
        this.directionKey || "-",
        this.lut,
        this.requestedOutfit || "-",
        this.showWeapon ? "w" : "-",
        this.showHeadgear ? "h" : "-",
        this.showVfx ? "v" : "-"
      ].join("|");
      let entry = this.cache.get(key);
      if (!entry) {
        const plan = buildFramePlan(this.rig, {
          actionName: this.actionName,
          directionName: this.directionKey,
          outfitName: this.requestedOutfit,
          lutName: this.lut,
          showWeapon: this.showWeapon,
          showHeadgear: this.showHeadgear,
          showVfx: this.showVfx,
          vfxBank: this.vfxBank
        });
        const frames = renderFramePlan(plan, this.createCanvas);
        entry = { plan, frames };
        this.cache.set(key, entry);
      }
      this.plan = entry.plan;
      this.frames = entry.frames;
      this.frameDuration = entry.plan.frameDuration;
      this.loop = entry.plan.loop;
      this.frameW = entry.plan.frameW;
      this.frameH = entry.plan.frameH;
      if (entry.plan.directionKey && entry.plan.directionKey !== this.directionKey) {
        this.directionKey = entry.plan.directionKey;
      }
    }
    currentFrameIndex() {
      return frameIndexAt(this.elapsed, this.frameDuration, this.frames.length, this.loop);
    }
    draw() {
      if (this.frames.length === 0) return;
      const index = Math.max(0, Math.min(this.frames.length - 1, this.currentFrameIndex()));
      const frame = this.frames[index];
      const geom = computeDrawGeometry(this.viewportW, this.viewportH, this.offsetY, this.scale, this.frameW, this.frameH);
      if (this.canvas.width !== geom.canvasW || this.canvas.height !== geom.canvasH) {
        this.canvas.width = geom.canvasW;
        this.canvas.height = geom.canvasH;
      }
      this.ctx.imageSmoothingEnabled = false;
      this.ctx.clearRect(0, 0, geom.canvasW, geom.canvasH);
      const canFlip = this.flipped && typeof this.ctx.save === "function" && typeof this.ctx.translate === "function" && typeof this.ctx.scale === "function" && typeof this.ctx.restore === "function";
      if (canFlip) {
        this.ctx.save();
        this.ctx.translate(geom.canvasW, 0);
        this.ctx.scale(-1, 1);
      }
      this.ctx.drawImage(frame, geom.drawX, geom.drawY, geom.drawW, geom.drawH);
      if (canFlip) this.ctx.restore();
      if (this.onFrame) this.onFrame(index, this.frames.length);
    }
    play() {
      if (!this.playing) {
        const count = this.frames.length;
        if (!this.loop && this.elapsed >= this.frameDuration * Math.max(0, count - 1)) this.elapsed = 0;
        this.lastTs = 0;
      }
      this.playing = true;
      this.startLoop();
      return true;
    }
    pause() {
      this.playing = false;
      return false;
    }
    toggle() {
      return this.playing ? this.pause() : this.play();
    }
    stepFrame(delta = 1) {
      this.playing = false;
      const count = this.frames.length;
      if (count === 0) return;
      const current = this.currentFrameIndex();
      const next = ((current + delta) % count + count) % count;
      this.elapsed = next * this.frameDuration;
      this.lastTs = 0;
      this.draw();
    }
    seekFrame(index) {
      this.playing = false;
      const count = this.frames.length;
      if (count === 0) return;
      const target = Math.max(0, Math.min(count - 1, Math.floor(index)));
      this.elapsed = target * this.frameDuration;
      this.lastTs = 0;
      this.draw();
    }
    startLoop() {
      if (this.raf || !this.rig) return;
      if (typeof requestAnimationFrame !== "function") return;
      this.raf = requestAnimationFrame((timestamp) => this.tick(timestamp));
    }
    tick(timestamp) {
      this.raf = 0;
      if (this.lastTs === 0) this.lastTs = timestamp;
      const delta = Math.min(250, Math.max(0, timestamp - this.lastTs));
      this.lastTs = timestamp;
      if (this.playing && this.frames.length > 0) {
        const before = this.currentFrameIndex();
        const step = advancePlayback(this.elapsed, delta, this.frameDuration, this.frames.length, this.loop, this.playing);
        this.elapsed = step.elapsed;
        this.playing = step.playing;
        const after = this.currentFrameIndex();
        if (after !== before || !this.playing) this.draw();
      }
      if (this.rig && this.playing) {
        this.raf = requestAnimationFrame((nextTimestamp) => this.tick(nextTimestamp));
      }
    }
    stop() {
      if (this.raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  };
  return __toCommonJS(player_exports);
})();

</script>
<script>
(() => {
  'use strict';

  const PROTOCOL_VERSION = '2026-01-26';
  const DEFAULT_RIG_ID = 'side_chibi_64_mvp';
  const REQUEST_TIMEOUT_MS = 15000;
  const INLINED_VFX_BANK = {"schemaVersion":"vfx-bank/1","assets":{"vfx_slash_arc":{"schemaVersion":"vfx-asset/1","id":"vfx_slash_arc","label":"Slash Arc","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"BgAOARIABgEIAwYBDAAGAQgDBgEMAAQBDgMGAQgADgESAAYBCAMGAQwABgEIAwYBDAAEAQ4DBgEGAAQBCgMEAQ4ABAEEAwgGBAMEAQgABAEEAwgGBAMEAQgABAECAw4GBAMEAQQABAEKAwQBDgAEAQQDCAYEAwQBCAAEAQQDCAYEAwQBCAAEAQIDDgYEAwQBAgAEAQIDCgYCAwIBDAAEAQIDBgYEAwYGAgMCAQYABAECAwYGBgMEBgIDBAEEAAQBAgMEBgoDBgYCAwIBAgAEAQIDCgYCAwIBDAAEAQIDBgYEAwYGAgMCAQYABAECAwYGBgMEBgIDBAEEAAQBAgMEBgoDBgYCAwYBAgMEBggDBAEKAAQBAgMEBgQDBAEEAwIGAgMCAQQABAECAwQGBAMGAQIDBAYCAwgBAgMCBgQDCgEEAwIGAgMGAQIDBAYIAwQBCgAEAQIDBAYEAwQBBAMCBgIDAgEEAAQBAgMEBgQDBgECAwQGAgMIAQIDAgYEAwoBBAMCBgIDBAECAwQGAgMKAQwAAgECAwQGAgMMAQIDBAEEAAIBAgMEBgIDBgECAAQBBAMCBgIDBAECAwQGAgMEAQYABgECAwIGAgMCAQIDBAYCAwoBDAACAQIDBAYCAwwBAgMEAQQAAgECAwQGAgMGAQIABAEEAwIGAgMEAQIDBAYCAwQBBgAGAQIDAgYCAwIBAgMCBgIDBAEUAAIDBAYCAwQBCAAGAQYAAgECAwIGAgMEAQgABgECAwYBAgMCBgIDBAEMAAIBAgMCBgIDAgECAwIGAgMEARQAAgMEBgIDBAEIAAYBBgACAQIDAgYCAwQBCAAGAQIDBgECAwIGAgMEAQwAAgECAwIGBAMCBgIDBAEWAAIDAgYCAwQBFgACAwIGAgMEAQ4ABgECAAIBAgMCBgIDAgEOAAIBAgMCBgQDAgYCAwQBFgACAwIGAgMEARYAAgMCBgIDBAEOAAYBAgACAQIDAgYCAwIBDgACAQIDAgYEAwIGAgMCARgAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBDgAEAQIDAgECAwIGAgMCARgAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBDgAEAQIDAgECAwIGAgMEARYAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBEAAGAQIDAgYCAwQBFgACAwIGAgMCARgAAgMCBgIDAgEYAAIBAgMCBgIDAgEQAAYBAgMEBgIDAgEWAAIDAgYCAwQBFgACAwIGAgMEARYAAgECAwIGAgMCARYAAgMEBgIDAgEWAAIDAgYCAwQBFgACAwIGAgMEARYAAgECAwIGAgMCARYAAgECAwIGAgMEARQAAgMEBgIDBAEUAAIDBAYCAwIBFgACAQIDAgYCAwQBFAACAQIDAgYCAwQBFAACAwQGAgMEARQAAgMEBgIDAgEWAAIBAgMCBgIDBAEUAAIHAgMEBgIDAgEUAAIBAgMCBgQDBAESAAIBAgMCBgIDBgESAAIBAgMEBgIDBgEQAAIHAgMEBgIDAgEUAAIBAgMCBgQDBAESAAIBAgMCBgIDBgESAAIBAgMEBgIDBgEQAAIBAgcEAwQBFAAEAQIDBAYCAwIBEgACAQIDBAYEAwYBDgAEAQIDBAYEAwoBCAACAQIHBAMEARQABAECAwQGAgMCARIAAgECAwQGBAMGAQ4ABAECAwQGBAMKAQgABAECBwQBGAAEAQIDAgYCAwIBEgAEAQIDBgYEAwQBDgAEAQIDBgYIAwQBBgAEAQIHBAEYAAQBAgMCBgIDAgESAAQBAgMGBgQDBAEOAAQBAgMGBggDBAEIAAYBHAACAQQHBAEUAAQBBAMGBgIDAgEQAAQBBAMKBgIDAgEIAAYBHAACAQQHBAEUAAQBBAMGBgIDAgEQAAQBBAMKBgIDAgEqAAgBGAAGAQQDAgcEARIABgEIAwIHBAEqAAgBGAAGAQQDAgcEARIABgEIAwIHBAEGAA==","codec":"rle-b64/1","palette":[[0,0,0],[8,16,34],[16,67,92],[32,183,208],[93,238,242],[170,248,250],[255,255,255],[77,116,255]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,16,34],[16,67,92],[32,183,208],[93,238,242],[170,248,250],[255,255,255],[77,116,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_slash_after":{"schemaVersion":"vfx-asset/1","id":"vfx_slash_after","label":"Slash Afterimage","frameDurationMs":60,"loop":false,"cell":32,"strip":{"width":96,"height":32,"transparentIndex":0,"indices":"DAAMARQADAEUAAwBFAAMARQADAEUAAwBEAAGAQgDBgEMAAYBCAMGAQwABgEIAwYBDAAGAQgDBgEMAAYBCAMGAQwABgEIAwYBCgAEAQQDCAYEAwQBCAAEAQQDCAYCAwIHAgEKAAQBAgcCAwgGAgMCBwQBCAAEAQQDCAYEAwQBCAAEAQQDCAYCAwIHAgEKAAQBAgcCAwgGAgMCBwQBBgAEAQIDBgYEAwYGAgMCAQYABAECAwYGBAMCBgIDBAEIAAQBAgMCBgIDAgYEAwYGAgMCAQYABAECAwYGBAMGBgIDAgEGAAQBAgMGBgQDAgYCAwQBCAAEAQIDAgYCAwIGBAMGBgIDAgEEAAQBAgMEBgQDBAEGAwQBBAAEAQIDAgcCBgQDBAECAwQBCAAEAQIDAgYCAwIBAgMEAQYDBAEEAAQBAgMEBgQDBAEGAwQBBAAEAQIDAgcCBgQDBAECAwQBCAAEAQIDAgYCAwIBAgMEAQYDBAECAAQBAgMCBgQDEAEEAAQBCAMMAQgABAECBwIGAgMUAQIABAECAwIGBAMQAQQABAEIAwwBCAAEAQIHAgYCAxQBAgACAQIDBAYCAwQBEgACAQIDBAYCAwQBEgACAQIDBAYCAwIBDAACAQIHAgECAAIBAgMEBgIDBAESAAIBAgMEBgIDBAESAAIBAgMEBgIDAgEMAAIBAgcCAQIAAgECAwIGAgMEARQAAgECAwIHAgMEARQAAgECAwIGAgMEAQwABgECAAIBAgMCBgIDBAEUAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEMAAYBAgACAQIDAgYCAwIBFgACAQIDAgYCAwIBFgAEAQIDBAEWAAIBAgMCBgIDAgEWAAIBAgMCBgIDAgEWAAQBAgMEARYAAgECAwIGAgMCARYAAgECAwIGAgMCARYABAECAwQBFgACAQIDAgYCAwIBFgACAQIDAgYCAwIBFgAEAQIDBAEWAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIHAgMCARQAAgECAwQGAgMCARQAAgECAwQGAgMCARQAAgECAwIGAgcCAwIBFAACAQIDBAYCAwIBFAACAQIDBAYCAwIBFAAEAQIDAgYCAwIBFAAEAQIDAgYCAwQBEgAEAQIDAgYCAwQBEgAEAQIDAgYCAwIBFAAEAQIDAgYCAwQBEgAEAQIDAgYCAwQBFAAEAQIDBAEWAAQBAgMCBgIDAgEUAAQBAgMCBgIDBAESAAQBAgMEARYABAECAwIGAgMCARQABAECAwIGAgMEARQABgEaAAQBAgMEARYABAECAwIGAgMCARQABgEaAAQBAgMEARYABAECAwIGAgMCATYABgEaAAQBAgMEATYABgEaAAQBAgMEARAA","codec":"rle-b64/1","palette":[[0,0,0],[15,17,38],[38,45,89],[70,83,148],[112,148,190],[190,225,238],[250,253,255],[93,201,225]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[15,17,38],[38,45,89],[70,83,148],[112,148,190],[190,225,238],[250,253,255],[93,201,225]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_cast_charge":{"schemaVersion":"vfx-asset/1","id":"vfx_cast_charge","label":"Cast Charge","frameDurationMs":90,"loop":true,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"indices":"/wBLAAgBFgAQARIADgEUAAoBGAAKARIACAEWABABEgAOARQACgEYAAoBDgAGAQQCCAEOAAQBDAICAQ4ABgEKAgYBEAACAQYCBgEMAAoBBgIGAQoABgEEAggBDgAEAQwCAgEOAAYBCgIGARAAAgEGAgYBDAAKAQYCBgEIAAQBBAIKBAIBDAAEAQICAgEKBAQBCgAEAQQCAgECBAIHBAQEAgQBDgAGAQIEAgcCAgQBCAAEAQQCBAMGAQQCBAEGAAQBBAIKBAIBDAAEAQICAgEKBAQBCgAEAQQCAgECBAIHBAQEAgQBDgAGAQIEAgcCAgQBCAAEAQQCBAMGAQQCBAEGAAIBAgICAQIEDAEKAAQBAgICAQIHCgECBAIBCgACAQICBgECAwIBAgMCAQIEAgECAgIBBgAMAQIDBAECBAICBAEGAAIBAgICAQIDDgECAgIBBgACAQICAgECBAwBCgAEAQICAgECBwoBAgQCAQoAAgECAgYBAgMCAQIDAgECBAIBAgICAQYADAECAwQBAgQCAgQBBgACAQICAgECAw4BAgICAQQABAECBwIEBgECAwIBAgMGAQYAAgECAgwBAgMGAQoAFAECBAQBBgACAQQDAgECAwYBAgMCAQIEAgICAQQABAECAgIDBAECAwIBBAMCAQIHAgIEAQIABAECBwIEBgECAwIBAgMGAQYAAgECAgwBAgMGAQoAFAECBAQBBgACAQQDAgECAwYBAgMCAQIEAgICAQQABAECAgIDBAECAwIBBAMCAQIHAgIEAQIAAgECAgIEBgECAwIFBgECAwIBBgACAQICAgECAwYBAgMCAQIDBAEKAAYBAgMEAQQDBgECBAIBBAAEAQIDEAECAwIEBAECAAIBAgICAxIBAgQCAgIBAgACAQICAgQGAQIDAgUGAQIDAgEGAAIBAgICAQIDBgECAwIBAgMEAQoABgECAwQBBAMGAQIEAgEEAAQBAgMQAQIDAgQEAQIAAgECAgIDEgECBAICAgECAAIBAgIGAQIDAgUCBgIFCAEGAAIBAgIIAQIFAgYCBQIBAgMCAQgABAECAwYBAgUCBgIFAgMIAQQAAgECAgIDBAECAwIFAgYCBQYBAgQCAgIBAgACAQICBAMCAQIDAgUCBgIFBAECAwIEAgICAQIAAgECAgYBAgMCBQIGAgUIAQYAAgECAggBAgUCBgIFAgECAwIBCAAEAQIDBgECBQIGAgUCAwgBBAACAQICAgMEAQIDAgUCBgIFBgECBAICAgECAAIBAgIEAwIBAgMCBQIGAgUEAQIDAgQCAgIBAgACAQICAgECAwIBAgUGBgIFAgECAwIBBgAMAQYGBgEIAAIBAgICAwIBAgMCAQYGAgECAwIBCAACAQICAgMEAQIDBgYCAwQBAgQEAQIAAgECAgIDBAECAwYGAgMEAQIEAgICAQIAAgECAgIBAgMCAQIFBgYCBQIBAgMCAQYADAEGBgYBCAACAQICAgMCAQIDAgEGBgIBAgMCAQgAAgECAgIDBAECAwYGAgMEAQIEBAECAAIBAgICAwQBAgMGBgIDBAECBAICAgECAAIBAgIIAQIFAgYCBQIDCgEEAAIBAgMCAQIDAgECBQIGAgUIAQYAAgECAgIDBAECAwIFAgYCBQYBCAACAQICAgMGAQIFAgYCBQIDBAECBAIBBAACAQICBAMEAQIFAgYCBQIDAgECAwIEAgICAQIAAgECAggBAgUCBgIFAgMKAQQAAgECAwIBAgMCAQIFAgYCBQgBBgACAQICAgMEAQIDAgUCBgIFBgEIAAIBAgICAwYBAgUCBgIFAgMEAQIEAgEEAAIBAgIEAwQBAgUCBgIFAgMCAQIDAgQCAgIBAgACAQICAgECAwYBAgUCAwgBAgcCAQIABAECAwQBAgMCAQIDBgECAwIBBgACAQICAgMGAQQDBAECAwIBCAAEAQQDFAEEAAIBAgICAxIBAgQCAgIBAgACAQICAgECAwYBAgUCAwgBAgcCAQIABAECAwQBAgMCAQIDBgECAwIBBgACAQICAgMGAQQDBAECAwIBCAAEAQQDFAEEAAIBAgICAxIBAgQCAgIBAgAKAQIDAgECAwYBAgMCAgQBAgACAQICAgECAwQBAgMMAQYABAECAgIDEAEKAAIBAgICAwIBAgMGAQIDBAECAwIBBAAEAQICAgMCAQQDAgECAwQBAgQGAQIACgECAwIBAgMGAQIDAgIEAQIAAgECAgIBAgMEAQIDDAEGAAQBAgICAxABCgACAQICAgMCAQIDBgECAwQBAgMCAQQABAECAgIDAgEEAwIBAgMEAQIEBgEIAAIBAgMKAQIDAgECAgIBBAAEAQICAgECAwoBAgMEAQgAAgECAgIBAgMCAQIDAgECAwIBDgAEAQICAgMEAQIDDAEGAAIBAgIOAQIDBAEMAAIBAgMKAQIDAgECAgIBBAAEAQICAgECAwoBAgMEAQgAAgECAgIBAgMCAQIDAgECAwIBDgAEAQICAgMEAQIDDAEGAAIBAgIOAQIDBAEMAAIBAgIKAwQCBAEGAAQBAgICAQoDAgECBwIBCAAEAQQCBgMGAQ4ABAECAggBEAAEAQIHAgEEAAIBAgMGAQ4AAgECAgoDBAIEAQYABAECAgIBCgMCAQIHAgEIAAQBBAIGAwYBDgAEAQICCAEQAAQBAgcCAQQAAgECAwYBDgAEAQoCBgEKAAQBDgIEAQoABgEGAgIHAgICARAABgECBwIBFAAGAQQABgESAAQBCgIGAQoABAEOAgQBCgAGAQYCAgcCAgIBEAAGAQIHAgEUAAYBBAAGARQADgEQABIBEAAOARQABgE4AA4BEAASARAADgEUAAYBLgA=","codec":"rle-b64/1","palette":[[0,0,0],[18,10,35],[55,26,91],[120,55,178],[49,174,202],[153,231,240],[255,255,255],[224,112,250]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[18,10,35],[55,26,91],[120,55,178],[49,174,202],[153,231,240],[255,255,255],[224,112,250]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_cast_burst":{"schemaVersion":"vfx-asset/1","id":"vfx_cast_burst","label":"Cast Burst","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"indices":"TgAGAZoABgF6AAYBGgACAQIHAgEeAAYBVgAGARoAAgECBwIBHgAGAVYAAgECBwIBGgACAQIDAgEeAAIBAgcCAQoABgFGAAIBAgcCARoAAgECAwIBHgACAQIHAgEKAAYBRgACAQIDAgESAAYBAgACAQIEAgECAAYBDgAKAQIDAgEKAAIBAgcCAQYABgEEAAYBMAACAQIDAgESAAYBAgACAQIEAgECAAYBDgAKAQIDAgEKAAIBAgcCAQYABgEEAAYBMAACAQIEAgESAAIBAgcGAQIEBgECBwIBBgAKAQIHBAECAwIEAgEKAAYBBgACAQIDAgEEAAIBAgcCATAAAgECBAIBEgACAQIHBgECBAYBAgcCAQYACgECBwQBAgMCBAIBCgAGAQYAAgECAwIBBAACAQIHAgEQAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBBgACAQIHAgMEAQIDBAECAwIEBgESAAIBAgMCAQQABgEQAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBBgACAQIHAgMEAQIDBAECAwIEBgESAAIBAgMCAQQABgEOAAQBAgcEARQAAgECBwIBAgUCAQIHAgEQAAQBAgQGBQIEBAEIAAQBBAQCAwIBAgQCBQIEAgECAwIHAgESAAIBAgMCARgABAECBwQBFAACAQIHAgECBQIBAgcCARAABAECBAYFAgQEAQgABAEEBAIDAgECBAIFAgQCAQIDAgcCARIAAgECAwIBFgAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBAAGAQQEAgUCBgIFAgQGAQgADAECBQwBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBAAGAQQEAgUCBgIFAgQGAQgADAECBQwBDAACAQIHAgUCBgIFAgcCAQwAAgECBwIDAgQCBQYGAgUCBAIDAgcCAQIAAgECBwIDBgQCBQYGAgUGBAIDAgcIAAQBAgUGBgIFBAEKAAIBCAMCBQIGAgUIAwIBDAACAQIHAgUCBgIFAgcCAQwAAgECBwIDAgQCBQYGAgUCBAIDAgcCAQIAAgECBwIDBgQCBQYGAgUGBAIDAgcIAAQBAgUGBgIFBAEKAAIBCAMCBQIGAgUIAwIBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBgAGAQIEAgUCBgIFBAQGAQYADAECBQwBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBgAGAQIEAgUCBgIFBAQGAQYADAECBQwBDgAEAQIHBAEUAAIBAgcCAQIFAgECBwIBEAAEAQIEBgUCBAQBDAACAQIHAgMCAQIEAgUCBAIBAgMEBAQBDgACAQIDAgEYAAQBAgcEARQAAgECBwIBAgUCAQIHAgEQAAQBAgQGBQIEBAEMAAIBAgcCAwIBAgQCBQIEAgECAwQEBAEOAAIBAgMCARoABgEWAAYBAgQGAQ4ABAECAwQBAgQEAQIDBAEKAAYBAgQCAwQBAgMEAQIDAgcCAQQABgEEAAIBAgMCAQIABgESAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBCgAGAQIEAgMEAQIDBAECAwIHAgEEAAYBBAACAQIDAgECAAYBMgACAQIEAgESAAIBAgcGAQIEBgECBwIBDgACAQIEAgMEAQIHCgEEAAIBAgcCAQQAAgECAwIBAgACAQIHAgEyAAIBAgQCARIAAgECBwYBAgQGAQIHAgEOAAIBAgQCAwQBAgcKAQQAAgECBwIBBAACAQIDAgECAAIBAgcCATIAAgECAwIBEgAGAQIAAgECBAIBAgAGAQ4AAgECAwoBDAAGAQQABgECAAYBMgACAQIDAgESAAYBAgACAQIEAgECAAYBDgACAQIDCgEMAAYBBAAGAQIABgEyAAIBAgcCARoAAgECAwIBFgACAQIHAgFeAAIBAgcCARoAAgECAwIBFgACAQIHAgFeAAYBGgACAQIHAgEWAAYBXgAGARoAAgECBwIBFgAGATAA","codec":"rle-b64/1","palette":[[0,0,0],[24,12,36],[76,32,110],[161,64,196],[59,196,214],[255,221,128],[255,255,255],[255,143,92]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[24,12,36],[76,32,110],[161,64,196],[59,196,214],[255,221,128],[255,255,255],[255,143,92]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_roll_ball":{"schemaVersion":"vfx-asset/1","id":"vfx_roll_ball","label":"Roll Ball","frameDurationMs":80,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"/wD/ABAACgEWAAoBFgAKARYACgEWAAoBFgAKARYACgEWAAoBEgAGAQYCBgEOAAYBBgIGAQ4ABgEGAgYBDgAGAQYCBgEOAAYBBgIGAQ4ABgEGAgYBDgAGAQYCBgEOAAYBBgIGAQwABAECAgQEAgMCBAIDAgIEAQoABAECAgQEAgMEBAICBAEKAAQBBgICAwQEAgIEAQoABAECAgQDCAIEAQoABAECAgQEAgMCBAIDAgIEAQoABAECAgQEAgMEBAICBAEKAAQBBgICAwQEAgIEAQoABAECAgQDCAIEAQoAAgECAgIEAgIGBQICAgMCAgIBCgACAQICAgMCAgYFAgICBAICAgEKAAIBCgICBQICAgQCAgIBCgACAQICAgMKAgIDAgICAQoAAgECAgIEAgIGBQICAgMCAgIBCgACAQICAgMCAgYFAgICBAICAgEKAAIBCgICBQICAgQCAgIBCgACAQICAgMKAgIDAgICAQIACgECBAICAgUCBgoCDgEGAgIGAgIEBQICAgMOAQIDBAICBgICBAUCAgIEDgECAwQCAgYIAgIEDgECBAICAgUCBgoCDgEGAgIGAgIEBQICAgMOAQIDBAICBgICBAUCAgIEDgECAwQCAgYIAgIEBgECBwQBAgICAwICBgYKAgQBAgcEAQYCBgYGAgIDAgIEAQIHBAECAgIDAgIGBgICBAUCBAICBAECBwQBAgICAwICBgYCAgQFAgQCAgQBAgcEAQICAgMCAgYGCgIEAQIHBAEGAgYGBgICAwICBAECBwQBAgICAwICBgYCAgQFAgQCAgQBAgcEAQICAgMCAgYGAgIEBQIEAgIGAQIHAgEIAgIGDAIGAQIHAgECAgIDBAICBgwCBgECBwIBAgICAwQCAgYGAgIFAgMCAgYBAgcCAQICAgMEAgIGBgICBQIDAgIGAQIHAgEIAgIGDAIGAQIHAgECAgIDBAICBgwCBgECBwIBAgICAwQCAgYGAgIFAgMCAgYBAgcCAQICAgMEAgIGBgICBQIDAgICAQIABgEWAgIBAgACAQIHAgECAgIDEgIKAQICAgMOAgIDAgICAQIAAgECBwIBAgICAwoCBAUCBAICAgECAAYBFgICAQIAAgECBwIBAgICAxICCgECAgIDDgICAwICAgECAAIBAgcCAQICAgMKAgQFAgQCAgIBBAACAQIHAgEQAgIDBAECAAYBBAcQAgYBAgcGAQIDDgICAwgBAgcEAQIDAgICBwYCAgUCAgIEBAEEAAIBAgcCARACAgMEAQIABgEEBxACBgECBwYBAgMOAgIDCAECBwQBAgMCAgIHBgICBQICAgQEAQIABAECBwIBAgICBwoCAgMCAgIBBgACAQgHDgICAQIABgECBwIBAgICBw4CAgECAAIBCAcCAgIDCgICAwICAgEEAAQBAgcCAQICAgcKAgIDAgICAQYAAgEIBw4CAgECAAYBAgcCAQICAgcOAgIBAgACAQgHAgICAwoCAgMCAgIBBAACAQYHAgECBwoDAgIEAQYABAEIBwgDAgIEAQQAAgEGBwIBAgIEAwgCBAECAAQBCAcKAgIDAgIEAQQAAgEGBwIBAgcKAwICBAEGAAQBCAcIAwICBAEEAAIBBgcCAQICBAMIAgQBAgAEAQgHCgICAwICBAEEAAQBAgcCAQYHBgIGAQoABgECBwIBBgIGAQYABAEGBwQBBgIGAQYABgECBwYBBgIGAQYABAECBwIBBgcGAgYBCgAGAQIHAgEGAgYBBgAEAQYHBAEGAgYBBgAGAQIHBgEGAgYBCAAIAQIHCgESAA4BDAAEAQIHDgEOAAYBAgAKAQwACAECBwoBEgAOAQwABAECBw4BDgAGAQIACgESAAYBNgAGAT4ABgE2AAYBNAA=","codec":"rle-b64/1","palette":[[0,0,0],[13,24,38],[28,65,89],[44,130,153],[99,202,203],[190,235,220],[255,255,255],[235,170,94]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[13,24,38],[28,65,89],[44,130,153],[99,202,203],[190,235,220],[255,255,255],[235,170,94]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_skid_dust":{"schemaVersion":"vfx-asset/1","id":"vfx_skid_dust","label":"Skid Dust","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"/wD/AP8A/wD/AP8A/wARAA4BUAAOARQADgFQAA4BEgAEAQQDAgUEAwgBDAAKAQIACgECABABFAAEAQQDAgUEAwQBEAAEAQQDAgUEAwgBDAAKAQIACgECABABFAAEAQQDAgUEAwQBDgAEAQIDAgUEBwQFBgMEAQIACgECAwIFAgMGAQYDBgECAwQBAgMCBQIDDgEEAAYBAgMCBQQHBAUCAwYBCgAEAQIDAgUEBwQFBgMEAQIACgECAwIFAgMGAQYDBgECAwQBAgMCBQIDDgEEAAYBAgMCBQQHBAUCAwYBCAAEAQQDCAcCBQQGAgUCAwYBAgMEAQIDBAcCBQIDAgECAwQGAgUEAwYFAgMEBwIFAgMEAQYDBAECAAIBAgMEBQgHAgUGAwQBBgAEAQQDCAcCBQQGAgUCAwYBAgMEAQIDBAcCBQIDAgECAwQGAgUEAwYFAgMEBwIFAgMEAQYDBAECAAIBAgMEBQgHAgUGAwQBBAAEAQIDBAUQBwIFAgMCAQIDAgUCAwIBAgUGBwIFAgMCBQYHBAUEBwQFBgcCBQIBAgMEBQIHAgMGAQIFDgcGBQIHBAECAAQBAgMEBRAHAgUCAwIBAgMCBQIDAgECBQYHAgUCAwIFBgcEBQQHBAUGBwIFAgECAwQFAgcCAwYBAgUOBwYFAgcIAQIDBAcCBRIHBAMEBwIFBAMEBwIFBAMIBwIFCAcCBQQHAgUCAwIBAgMEBwIFAgcEAQIDFAcCBQIDAgcGAQIDBAcCBRIHBAMEBwIFBAMEBwIFBAMIBwIFCAcCBQQHAgUCAwIBAgMEBwIFAgcEAQIDFAcCBQIDAgcEAQYEAgcCBBAHAgUCAwIBAgQCBwgEAgUGBAgHAgUIBwIFAgQCBQgEBAcCBQIDBAECBA4HAgUEBwIFAgQGAQYEAgcCBBAHAgUCAwIBAgQCBwgEAgUGBAgHAgUIBwIFAgQCBQgEBAcCBQIDBAECBA4HAgUEBwIFAgQMAQIDAgEEAwIFBAMEBwIFAgMGAQIDEAECAwQHAgUEAwQHAgUCAwwBBgMIAQIDBAcCBQIDAgUKAwQBAgAIAQIDAgEEAwIFBAMEBwIFAgMGAQIDEAECAwQHAgUEAwQHAgUCAwwBBgMIAQIDBAcCBQIDAgUKAwQBCAAQAQYDBAECAAYBDAAEAQYDBgECAwYBCAAKAQQABgECAxIBCgAQAQYDBAECAAYBDAAEAQYDBgECAwYBCAAKAQQABgECAxIBBAA=","codec":"rle-b64/1","palette":[[0,0,0],[25,34,54],[55,82,111],[104,140,164],[166,195,205],[246,222,182],[255,249,227],[230,149,82]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[25,34,54],[55,82,111],[104,140,164],[166,195,205],[246,222,182],[255,249,227],[230,149,82]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_arrow_shot":{"schemaVersion":"vfx-asset/1","id":"vfx_arrow_shot","label":"Wind Arrow Trail","frameDurationMs":60,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AP8A/wAaAAQBHQAEAR0ABAE5AAEBAgICAwEBGwABAQICAgMBARsAAQECAgIDAQEaAAQBEAALAQICAgMCARAACwECAgIDAgEQAAsBAgICAwIBGAABAQICAgMBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ0ACwECAgIDAgEHAAcBAgIEAwQGAQQCAQIDAQYBBAIBBwAHAQICBAMEBgEEAgECAwEGAQQCAQcABwECAgQDBAYBBAIBAgMBBgEEAgELAAEBAgIEAwUEAgECAwIEAQEFAAEBAgIFAwsGAgQEBgIEAQEFAAEBAgIFAwsGAgQEBgIEAQEFAAEBAgIFAwsGAgQEBgIEBQAHAQICBAMEBgEEAgECAwEGAQQCAQEABAECAgUDEgYBBAEBAgAEAQICBQMSBgEEAQECAAQBAgIFAxIGAQQEAAEBAgIFAwsGAgQEBgIEAQECAgcDFAYBBAEBAQABAQICBwMUBgEEAQEBAAEBAgIHAxQGAQQBAAQBAgIFAxIGAQQBAQICBwMUBgEEAQEBAAEBAgIHAxQGAQQBAQEAAQECAgcDFAYBBAEBAgIHAxQGAQQFAQICBQMSBgEEAQECAAQBAgIFAxIGAQQBAQIABAECAgUDEgYBBAEBAgIHAxQGAQQBAQMAAQECAgUDCwYCBAQGAgQBAQUAAQECAgUDCwYCBAQGAgQBAQUAAQECAgUDCwYCBAQGAgQBAAQBAgIFAxIGAQQBAQQABwECAgQDBAYBBAIBAgMBBgEEAgEHAAcBAgIEAwQGAQQCAQIDAQYBBAIBBwAHAQICBAMEBgEEAgECAwEGAQQCAQQAAQECAgUDCwYCBAQGAgQBAQoAAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQYABwECAgQDBAYBBAIBAgMBBgEEAgEMAAsBAgICAwIBEAALAQICAgMCARAACwECAgIDAgENAAEBAgIEAwUEAgECAwIEAQEXAAEBAgICAwEBGwABAQICAgMBARsAAQECAgIDAQEPAAsBAgICAwIBGQAEAR0ABAEdAAQBGgABAQICAgMBAXsABAH/AP8A/wCIAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_dual_cross":{"schemaVersion":"vfx-asset/1","id":"vfx_dual_cross","label":"Twin Cross Slash","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AAcAAwEPAAQBaQABAQICAQMBAQ0AAQECAgIDAQEKAAMBDwAEASgAAwEPAAQBCgABAQICAQMEAQgAAwECAgIDAQEJAAEBAgIBAwEBDQABAQICAgMBAQgAAwEPAAQBCAABAQICAQMBAQ0AAQECAgIDAQEKAAIBAQMEBAIBBAACAQMEAgMCAQoAAQECAgEDBAEIAAMBAgICAwEBBwABAQICAQMBAQ0AAQECAgIDAQEHAAEBAgIBAwQBCAADAQICAgMBAQwAAQECAwIGAgQBAQIAAQECBAIGAQMCAQ0AAgEBAwQEAgEEAAIBAwQCAwIBCAABAQICAQMEAQgAAwECAgIDAQEIAAIBAQMEBAIBBAACAQMEAgMCAQ0AAQECAwMGAQQEAQEEAwYBAwEBEAABAQIDAgYCBAEBAgABAQIEAgYBAwIBCwACAQEDBAQCAQQAAgEDBAIDAgELAAEBAgMCBgIEAQECAAEBAgQCBgEDAgEQAAIBAgMCBgQEAgYCAwEBEQABAQIDAwYBBAQBAQQDBgEDAQEOAAEBAgMCBgIEAQECAAEBAgQCBgEDAgENAAEBAgMDBgEEBAEBBAMGAQMBARIAAQECAwgGAgMBARIAAgECAwIGBAQCBgIDAQEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAgECAwIGBAQCBgIDAQEUAAIBAQQGBgEEAgEUAAEBAgMIBgIDAQEQAAIBAgMCBgQEAgYCAwEBEQABAQIDCAYCAwEBFAACAQEEBgYBBAIBFQACAQEEBgYBBAIBEgABAQIDCAYCAwEBEgACAQEEBgYBBAIBFAABAQIDCAYCAwEBFAACAQEEBgYBBAIBEwACAQEEBgYBBAIBEwACAQEEBgYBBAIBEwACAQIDAgYEBAIGAgMBARMAAQECAwgGAgMBARIAAgEBBAYGAQQCARIAAQECAwgGAgMBAREAAQECAwMGAQQEAQEEAwYBAwEBEQACAQIDAgYEBAIGAgMBAREAAQECAwgGAgMBARAAAgECAwIGBAQCBgIDAQERAAEBAgMCBgIEAQECAAEBAgQCBgEDAgEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAgECAwIGBAQCBgIDAQEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAQEBAwMGAQQCAQQAAgEBBAIGAgMBAQ4AAQECAwIGAgQBAQIAAQECBAIGAQMCAQ0AAQECAwMGAQQEAQEEAwYBAwEBDgABAQIDAgYCBAEBAgABAQIEAgYBAwIBDQACAQEDAgYCBAEBBgABAQIEAQYCAwIBDAABAQEDAwYBBAIBBAACAQEEAgYCAwEBDAABAQIDAgYCBAEBAgABAQIEAgYBAwIBDAABAQEDAwYBBAIBBAACAQEEAgYCAwEBCwABAQICAQMBBgEEAgEIAAIBAQQCAwICAQEKAAIBAQMCBgIEAQEGAAEBAgQBBgIDAgEKAAEBAQMDBgEEAgEEAAIBAQQCBgIDAQEKAAIBAQMCBgIEAQEGAAEBAgQBBgIDAgEJAAIBAgIBAwIEAQEKAAEBAQQCAwICAgEIAAEBAgIBAwEGAQQCAQgAAgEBBAIDAgIBAQgAAgEBAwIGAgQBAQYAAQECBAEGAgMCAQgAAQECAgEDAQYBBAIBCAACAQEEAgMCAgEBBgACAQICAgMDAQwAAwECAwICAgEFAAIBAgIBAwIEAQEKAAEBAQQCAwICAgEGAAEBAgIBAwEGAQQCAQgAAgEBBAIDAgIBAQYAAgECAgEDAgQBAQoAAQEBBAIDAgICAQQAAQECAgQBEgAEAQICAQECAAIBAgICAwMBDAADAQIDAgICAQMAAgECAgEDAgQBAQoAAQEBBAIDAgICAQMAAgECAgIDAwEMAAMBAgMCAgIBAgABAQICAQEYAAEBAgIBAQEAAQECAgQBEgAEAQICAQACAQICAgMDAQwAAwECAwICAgEBAAICBAESAAQBAgIBAQIAAgEaAAIBAgABAQICAQEYAAEBAgIBAQICBAESAAQBAgIBAQICAQEYAAEBAgIBASMAAgEaAAMBAgIBARgAAQECAgMBGgACAUMAAgEaAAIB/wD/ACMA","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_exhaust_sweat":{"schemaVersion":"vfx-asset/1","id":"vfx_exhaust_sweat","label":"Exhausted Sweat & Puff","frameDurationMs":90,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[20,26,44],[54,82,130],[110,150,200],[170,205,240],[220,240,255],[255,255,255],[255,190,120]],"indices":"/wD/AAcABwE3AAcBOgABAQMCBAQBATUAAQEEAgMEAQE5AAEBAwIDBgEEAQE1AAEBBAICBgEEAQE2AAQBAwIDBgEEBAEVAAcBFAADAQQCAgYBBAQBFQAHARYABQEHBgUBEwABAQMCBAQBARMAAwEHBgUBEwABAQQCAwQBARUABQEHBgUBEwABAQMCAwYBBAEBEwADAQcGBQETAAEBBAICBgEEAQEVAAUBBwYFARMAAQEDAgMGAQQBARMAAwEHBgUBEwABAQQCAgYBBAEBFQAFAQcGBQEQAAQBAwIDBgEEBAEQAAMBBwYFAREAAwEEAgIGAQQEARMADwEQAAUBBwYFAQ8ADgESAAMBBwYFARUACQETAAUBBwYFAREACQEVAAMBBwYFARUACQETAAUBBwYFAREACQEVAAMBBwYFARUACQEHAAcBBQAFAQcGBQEGAAgBAwAJAQsABwEDAAMBBwYFARYABwEHAAEBAwIEBAEBBQAPAQYAAQEEAgQDAQEDAAcBCwABAQMCBAQBAQIADgElAAEBAwIDBgEEAQEIAAkBCQABAQQCBAMBARUAAQEDAgMGAQQBAQQACQEoAAEBAwIDBgEEAQEIAAkBCQABAQQCBAMBARUAAQEDAgMGAQQBAQQACQElAAQBAwIDBgEEBAEFAAkBCQABAQQCBAMBARIABAEDAgMGAQQDAQIACQEOAAcBDwABAQQCBwYEAgEBBQAHAQoAAQEIAgEBEQABAQQCBwYDAgMABwEOAAEBBAIDAw8AAQEEAgcGBAIBARYAAQEIAgEBEQABAQQCBwYDAhgAAQEEAgMDDwABAQQCBwYEAgEBFgABAQgCAQERAAEBBAIHBgMCGAABAQQCAwMQAAQBBwIEARgACAETAAQBBwIDARkABwETAAEBBwIBATkAAQEHAgEBNQABAQcCAQE5AAEBBwIBATUAAQEHAgEBOQABAQcCAQE2AAcBOwAHAf8A/wAlAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[20,26,44],[54,82,130],[110,150,200],[170,205,240],[220,240,255],[255,255,255],[255,190,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_heavy_smash":{"schemaVersion":"vfx-asset/1","id":"vfx_heavy_smash","label":"Heavy Cleave Impact","frameDurationMs":70,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"indices":"hQAHARoABwFXAAEBAgIFAwEBGAABAQICBQMBARgABwEYAAcBGAABAQICBQMGARMAAQECAgUDBgESAAEBAgIFAwEBFgABAQICBQMBARgAAwECAgQDBAQBARMAAwECAgQDBAQBAREAAQECAgUDBgERAAEBAgIFAwYBFQABAQICBAMDBgEEBQERAAEBAgIEAwMGAQQFAQ4AAwECAgQDBAQBAREAAwECAgQDBAQBARUABAECAgQDBQQBAREABAECAgQDBQQBAQ8AAQECAgQDAwYBBAUBDwABAQICBAMDBgEEBQEUAAEBAgIEAwQGAQQEAREAAQECAgQDBAYBBAQBDQAEAQICBAMFBAEBDwAEAQICBAMFBAEBFAACAQICBAMDBgQEAgEQAAIBAgIEAwMGBAQCAQ4AAQECAgQDBAYBBAQBDwABAQICBAMEBgEEBAETAAIBBAMHBgIEAQERAAIBBAMHBgIEAQEOAAIBAgIEAwMGBAQCAQ4AAgECAgQDAwYEBAIBEgABAQQDCAYBBAIBEQABAQQDCAYBBAIBDwACAQQDBwYCBAEBDwACAQQDBwYCBAEBEgACAQQDBwYCBAEBEQACAQQDBwYCBBAAAQEEAwgGAQQCAQ8AAQEEAwgGAQQCARIAAQEEAwgGAQQBARIAAQEEAwgGAQQRAAIBBAMHBgIEEAACAQQDBwYCBAEBEQABAQQDCAYBBAEBEgABAQQDCAYBBBIAAQEEAwgGAQQRAAEBBAMIBgEEAQERAAEBBAMIBgEEAQESAAEBBAMIBgEEEgABAQQDCAYBBBEAAQEEAwgGAQQBAREAAQEEAwgGAQQBARIAAQEEAwgGAQQSAAEBBAMIBgEEEQABAQQDCAYBBAEBEAACAQQDCAYBBAEBEQACAQQDCAYBBBIAAQEEAwgGAQQRAAEBBAMIBgEEAQEPAAEBBAMKBgEEAQEQAAEBBAMKBgEEEQACAQQDCAYBBBAAAgEEAwgGAQQBAQ4AAgEEAwkGAgQBAQ8AAgEEAwkGAgQQAAEBBAMKBgEEDwABAQQDCgYBBAEBDQABAQICBAMIBgEEAgEPAAEBAgIEAwgGAQQCAQ8AAgEEAwkGAgQOAAIBBAMJBgIEAQEMAAIBAgIEAwcGAgQBAQ8AAgECAgQDBwYCBAEBDwABAQICBAMIBgEEAgENAAEBAgIEAwgGAQQCAQwAAQECAgQDCAYBBAIBDwABAQICBAMIBgEEAgEPAAIBAgIEAwcGAgQBAQ0AAgECAgQDBwYCBAEBCgAEAQICBAMFBgQEAQENAAQBAgIEAwUGBAQBAQ8AAQECAgQDCAYBBAIBDQABAQICBAMIBgEEAgEIAAMBBAIEAwQGAwQGAQkAAwEEAgQDBAYDBAYBCwAEAQICBAMFBgQEAQELAAQBAgIEAwUGBAQBAQgAAQEDAgYDBQYBBAMBAQABAQICAgMBAQcAAQEDAgYDBQYBBAMBAQABAQICAgMBAQcAAwEEAgQDBAYDBAYBBwADAQQCBAMEBgMEBgEGAAIBAwIGAwYEAQEBAAMBAgICAwEBBgACAQMCBgMGBAEBAQADAQICAgMBAQYAAQEDAgYDBQYBBAMBAQABAQICAgMBAQUAAQEDAgYDBQYBBAMBAQABAQICAgMBAQQAAQECAgMDAwYBBAgBAQABAQECAgMDBgEEAQEFAAEBAgIDAwMGAQQIAQEAAQEBAgIDAwYBBAEBBQACAQMCBgMGBAEBAQADAQICAgMBAQQAAgEDAgYDBgQBAQEAAwECAgIDAQEDAAIBAgIDAwQEAQEHAAIBAQICAwQEAQEEAAIBAgIDAwQEAQEHAAIBAQICAwQEAQEEAAEBAgIDAwMGAQQIAQEAAQEBAgIDAwYBBAEBAwABAQICAwMDBgEECAEBAAEBAQICAwMGAQQBAQIAAQECAgMGAQQFAQcAAQEDAwEGAQQEAQQAAQECAgMGAQQFAQcAAQEDAwEGAQQEAQQAAgECAgMDBAQBAQcAAgEBAgIDBAQBAQIAAgECAgMDBAQBAQcAAgEBAgIDBAQBAQIAAQECAgQEAQELAAEBAwMCBAEBBwABAQICBAQBAQsAAQEDAwIEAQEGAAEBAgIDBgEEBQEHAAEBAwMBBgEEBAECAAEBAgIDBgEEBQEHAAEBAwMBBgEEBAEEAAYBDQAFAQkABgENAAUBBwABAQICBAQBAQsAAQEDAwIEAQEFAAEBAgIEBAEBCwABAQMDAgQBAUgABgENAAUBBwAGAQ0ABQEHAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_lance_thrust":{"schemaVersion":"vfx-asset/1","id":"vfx_lance_thrust","label":"Piercing Lance Spiral","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AP8A/wAPAAMBHgADAR4AAwE4AAMBAgIBAwIBGQADAQICAQMCARkAAwECAgEDAgEaAAMBGAABAQECBAMBBgIEAQEXAAEBAQIEAwEGAgQBARcAAQEBAgQDAQYCBAEBFgADAQICAQMCARIABQEBAgQDAgYBBAUBDwAFAQECBAMCBgEEBQEPAAUBAQIEAwIGAQQFAREAAQEBAgQDAQYCBAEBEAABAQICBAMFBgMDBAQBAQ0AAQECAgQDBQYDAwQEAQENAAEBAgIEAwUGAwMEBAEBDAAFAQECBAMCBgEEBQEKAAMBAgIEAwUGAwMDBgEEBAEIAAMBAgIEAwUGAwMDBgEEBAEIAAMBAgIEAwUGAwMDBgEEBAEIAAEBAgIEAwUGAwMEBAEBCQACAgMDEAYEBAUBAgABAQICAwMQBgQEBQECAAEBAgIDAxAGBAQFAQEAAwECAgQDBQYDAwMGAQQEAQYAAwMWBgUEAQEBAAEBAwMWBgUEAQEBAAEBAwMWBgUEAQECAgMDEAYEBAUBAQADAxYGBQQBAQEAAQEDAxYGBQQBAQEAAQEDAxYGBQQBAQMDFgYFBAEBAgIDAxAGBAQFAQIAAQECAgMDEAYEBAUBAgABAQICAwMQBgQEBgEDAxYGBQQEAQICBAMFBgMDAwYBBAQBCAADAQICBAMFBgMDAwYBBAQBCAADAQICBAMFBgMDAwYBBAQBBQABAQICAwMQBgQEBQEDAAEBAgIEAwUGAwMEBAEBDQABAQICBAMFBgMDBAQBAQ0AAQECAgQDBQYDAwQEAQEJAAMBAgIEAwUGAwMDBgEEBAEJAAUBAQIEAwIGAQQFAQ8ABQEBAgQDAgYBBAUBDwAFAQECBAMCBgEEBQEMAAEBAgIEAwUGAwMEBAEBEAABAQECBAMBBgIEAQEXAAEBAQIEAwEGAgQBARcAAQEBAgQDAQYCBAEBEQAFAQECBAMCBgEEBQESAAMBAgIBAwIBGQADAQICAQMCARkAAwECAgEDAgEWAAEBAQIEAwEGAgQBARkAAwEeAAMBHgADARkAAwECAgEDAgF7AAMB/wD/AP8AlAA=","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_punch_burst":{"schemaVersion":"vfx-asset/1","id":"vfx_punch_burst","label":"Quick Punch Impact","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"indices":"CAAHARoABwEaAAcBNgABAQQCAwMBARgAAQEEAgMDAQEYAAEBBAIDAwEBFwAHARcAAQEEAgMDAQEYAAEBBAIDAwEBGAABAQQCAwMBARYAAQEEAgMDAQEWAAEBBAIDAwMBFgABAQQCAwMDARYAAQEEAgMDAwEUAAEBBAIDAwEBFwAEAQMDAwQBARYABAEDAwMEAQEWAAQBAwMDBAEBEwABAQQCAwMDARgAAQEDAwIGAQQBARkAAQEDAwIGAQQBARkAAQEDAwIGAQQBARQABAEDAwMEAQEXAAEBAwMCBgEEAQEZAAEBAwMCBgEEAQEZAAEBAwMCBgEEAQEXAAEBAwMCBgEEAQEOAAYBAwABAQMDAgYBBAQBDQAGAQMAAQEDAwIGAQQEAQ0ABgEDAAEBAwMCBgEEBAEUAAEBAwMCBgEEAQENAAEBAwIDAwEBAwADAQEEAgYEBAEBCwABAQMCAwMBAQMAAwEBBAIGBAQBAQsAAQEDAgMDAQEDAAMBAQQCBgQEAQEKAAYBAwABAQMDAgYBBAQBCgABAQMCAwMBAQUAAQEBBAUGAQQBAQsAAQEDAgMDAQEFAAEBAQQFBgEEAQELAAEBAwIDAwEBBQABAQEEBQYBBAEBCQABAQMCAwMBAQMAAwEBBAIGBAQBAQkAAQEDAgMDAQEFAAEBAwQDBgEEAwEJAAEBAwIDAwEBBQABAQMEAwYBBAMBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQcAAQEDAgMDAQEFAAEBAQQFBgEEAQEKAAMBAwMBAQYAAwEBBAMGAwQBAQkAAwEDAwEBBgADAQEEAwYDBAEBCQADAQMDAQEGAAMBAQQDBgMEAQEGAAEBAwIDAwEBBQABAQMEAwYBBAMBCgABAQMDAQEIAAEBAQQFBgEEAQELAAEBAwMBAQgAAQEBBAUGAQQBAQsAAQEDAwEBCAABAQEEBQYBBAEBBwADAQMDAQEGAAMBAQQDBgMEAQEJAAEBAwMBAQgAAQEBBAUGAQQDAQkAAQEDAwEBCAABAQEEBQYBBAMBCQABAQMDAQEIAAEBAQQFBgEEAwEHAAEBAwMBAQgAAQEBBAUGAQQBAQkAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQgAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQgAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQYAAQEDAwEBCAABAQEEBQYBBAMBBwABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEEBgYDBAEBCAABAQEEAQYBBAEBCAABAQEEBgYDBAEBCAABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQMDAQEIAAEBAQQFBgEEAwEJAAEBAwMBAQgAAQEBBAUGAQQDAQkAAQEDAwEBCAABAQEEBQYBBAMBBwABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQMDAQEIAAEBAQQFBgEEAQELAAEBAwMBAQgAAQEBBAUGAQQBAQsAAQEDAwEBCAABAQEEBQYBBAEBCQABAQMDAQEIAAEBAQQFBgEEAwEFAAMBAwMBAQYAAwEBBAMGAwQBAQkAAwEDAwEBBgADAQEEAwYDBAEBCQADAQMDAQEGAAMBAQQDBgMEAQEJAAEBAwMBAQgAAQEBBAUGAQQBAQYAAQEDAgMDAQEFAAEBAwQDBgEEAwEJAAEBAwIDAwEBBQABAQMEAwYBBAMBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQgAAwEDAwEBBgADAQEEAwYDBAEBBgABAQMCAwMBAQUAAQEBBAUGAQQBAQsAAQEDAgMDAQEFAAEBAQQFBgEEAQELAAEBAwIDAwEBBQABAQEEBQYBBAEBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQcAAQEDAgMDAQEDAAMBAQQCBgQEAQELAAEBAwIDAwEBAwADAQEEAgYEBAEBCwABAQMCAwMBAQMAAwEBBAIGBAQBAQkAAQEDAgMDAQEFAAEBAQQFBgEEAQEKAAYBAwABAQMDAgYBBAQBDQAGAQMAAQEDAwIGAQQEAQ0ABgEDAAEBAwMCBgEEBAEKAAEBAwIDAwEBAwADAQEEAgYEBAEBEwABAQMDAgYBBAEBGQABAQMDAgYBBAEBGQABAQMDAgYBBAEBDgAGAQMAAQEDAwIGAQQEARQAAQEDAwIGAQQBARkAAQEDAwIGAQQBARkAAQEDAwIGAQQBARcAAQEDAwIGAQQBARQABAEDAwMEAQEWAAQBAwMDBAEBFgAEAQMDAwQBARcAAQEDAwIGAQQBARMAAQEEAgMDAwEWAAEBBAIDAwMBFgABAQQCAwMDARUABAEDAwMEAQETAAEBBAIDAwEBGAABAQQCAwMBARgAAQEEAgMDAQEWAAEBBAIDAwMBFAABAQQCAwMBARgAAQEEAgMDAQEYAAEBBAIDAwEBFgABAQQCAwMBARcABwEaAAcBGgAHARcAAQEEAgMDAQEPAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_sprint_legs":{"schemaVersion":"vfx-asset/1","id":"vfx_sprint_legs","label":"Cartoon Speed-Legs Wheel","frameDurationMs":80,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,20,38],[22,70,110],[42,140,190],[110,210,240],[190,240,255],[255,255,255],[255,225,120]],"indices":"/wD/AP8A/wALABIBDgASAQ4AEgEOABIBDQAFAQkEBgEMAAEBAwIMAQMCAQEMAAUBCQQGAQwAAQEDAgMBAQIDAwUBAwIBAQoABwEJBggBCAADAQMCDAEDAgMBCAAHAQMGAwQDBggBCAADAQMCAwEBAgMDBQEDAgMBBgAFAQEGAgQBAQICAwMBAQMCBQYEAQUABQEBBgIEBAIFAQECAwMCAQMEAQEFAAUBBAYDAgMBAwIFBgQBBQAFAQEGAgQBAgIBAQICAwEGAgIBAQICAwQEAQQAAwEDBgECAwECAgEDAgYBAgMBAgIBAwUGAgEDAAMBAwYBAgUBAQICAwEEAgEBAgIDAQYCAwEBAgYCAQMAAwEDBgEBAgIDAwEBAgIBAwMBAgIBAwUGAgEDAAMBAwYBAgYBAgIBAwIBAQICAwMBAQICBgIBAwADAQMGAQIDAQICAQMCBgECAwECAgEDBQYDAQIAAwEDBgECAgECAAEBAQICAwEGAgEBAgIDAQYCAwEBAgYDAQIAAwEDBgEBAgIDAwEBAgIBAwMBAgIBAwUGAwECAAMBAwYBAgEBAQAEAQICAQMCAQECAgMBAQEAAQEBAgIGAwEBAAIBAwYCAgEBAgAEAQICAQMCAgEDAwECAgQGBQEDBgIEAwIDAQECAgYBAwICAQMGAQICAQYFAQMGAgIBAQICAQMCBgECAgEBBgIDAQIDAQICBAYEAQEEAwYCAgEBAQABAQECAgMBBgIEAQIDAQMCAwECBAEGAgQDAQIGAwIBAQMAAgEBAgIDAwYBAgEBAgACAQMCAQYEAQEEAgYBAgMBAgIBAwMBAgIDBgECAwEDAgQGAQQDAQIGAwIGAQECAgMDBgEBAgIBAwIGAQECAgEGBAEBAgIGAQICAQIAAQEBBAIDAQIDAQICAQMDBgICAwEBAgEGAQQDAQIGAwIBAQIAAwEBAgIDAwYBAgEBAgACAQMCAQYEAQEEAgYBAgMBAgIBAwMBAgIDBgECAQEBAAEBAwIEBgEEAwECBgMCAQEBAAQBAQICAwMGAQECAgEDAgYBAQICAQYEAQECAgYBAgMBAQABAQEEAgMBAgEBAQABAQICAQMCBgEEAgIDAQECAQYBBAMBAwYCAgMBAQICAwECAgMEAQIAAQECAgQGBQECBgECAgEBAgIDAQYCAgEBAgIBAwIEAQIDAQMCAwYFAQMGAgIEAQICAQMCAgEDAwECAgMDAQEDBgUBAwYDAgMBAwIDAQICAQMFAQECAgQBBgMBAQADAQMGAQQCAwMBAQICAwEGAgMDAQECBQYDAQIAAwEBBgMBAwICAQECAgMDAQECAgMBBAMGBQECAAMBAwYBBAIDAwEBAgIDAQECAgEDAwECAgMGAwECAAMBBAYCAwYBAQICAwEGAgMBAQICAwYDAQIAAwEEBgIDAwEBAgIDAQYCAwMBAQIFBgIBAwADAQEGAwEDAgIBAQICAwEBAQABAQECAgMEBgQBAwADAQQGAgMDAQECAgMBAQICAQMDAQICAwYCAQMAAwEEBgIDBgEBAgIDAQYCAwEBAgIDBgIBBAAFAQMGAQQDAgIBAwMBAgIBAwYEAQUABQEGBgMCAwEDAgMGBAEFAAUBAwYBBAkCAgYBBAIGBAEFAAUBAwYBBAMCAgEBAgMDAgEDBgQBBwAHAQkGCAEIAAMBAwIMAQMCAwEIAAcBCQYIAQgAAwEDAgwBAwIDAQoABQEJBAYBDAABAQMCDAEDAgEBDAAFAQkEBgEMAAEBAwIMAQMCAQENABIBDgASAQ4AEgEOABIB/wD/AP8A/wALAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,20,38],[22,70,110],[42,140,190],[110,210,240],[190,240,255],[255,255,255],[255,225,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_sprint_wind":{"schemaVersion":"vfx-asset/1","id":"vfx_sprint_wind","label":"Cartoon Sprint Speed Lines","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wCJABcBAgAUARYAFAECABcBDwABAQMCBwMNBAIBAwIHAwoEAQEUAAEBAwIEAw0EAgEDAgcDDQQBAQ4AAQEDAgcDDAYBBAIBAwIHAwkGAQQBARQAAQEDAgQDDAYBBAIBAwIHAwwGAQQBAQ4AAQEDAgcDDAYBBAIBAwIHAwkGAQQBARQAAQEDAgQDDAYBBAIBAwIHAwwGAQQBAQ4AAQEDAgcDDQQCAQMCBwMKBAEBFAABAQMCBAMNBAIBAwIHAw0EAQEPABcBAgAUARYAFAECABcB/wD/AAsAGwEMABcBBQAYAQ8AFAEBAAEBAwIHAxEEAQEKAAEBAwIHAw0EAQEDAAEBBAIGAw4EAQENAAEBAwIEAw0EAgEDAgcDEAYBBAEBCgABAQMCBwMMBgEEAQEDAAEBBAIGAw0GAQQBAQ0AAQEDAgQDDAYBBAIBAwIHAxAGAQQBAQoAAQEDAgcDDAYBBAEBAwABAQQCBgMNBgEEAQENAAEBAwIEAwwGAQQCAQMCBwMRBAEBCgABAQMCBwMNBAEBAwABAQQCBgMOBAEBDQABAQMCBAMNBAEBAQAbAQwAFwEFABgBDwAUAf8A/wAOABEBBQAUAQwAFAEPABQBEgABAQMCBAMKBAEBAwABAQMCBAMNBAEBCgABAQMCBwMKBAEBDQABAQQCBgMKBAEBEQABAQMCBAMJBgEEAQEDAAEBAwIEAwwGAQQBAQoAAQEDAgcDCQYBBAEBDQABAQQCBgMJBgEEAQERAAEBAwIEAwkGAQQBAQMAAQEDAgQDDAYBBAEBCgABAQMCBwMJBgEEAQENAAEBBAIGAwkGAQQBAREAAQEDAgQDCgQBAQMAAQEDAgQDDQQBAQoAAQEDAgcDCgQBAQ0AAQEEAgYDCgQBARIAEQEFABQBDAAUAQ8AFAH/AIkA","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_torch_flame_stk":{"schemaVersion":"vfx-asset/1","id":"vfx_torch_flame_stk","label":"Sticker Torch Flame (No Outline)","kind":"sticker-prop-flame","tags":["sticker","prop-flame","torch","emissive"],"frameDurationMs":100,"loop":true,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"palette":[[0,0,0],[34,14,14],[110,30,20],[200,70,20],[250,150,40],[255,220,120],[255,252,230],[255,80,60]],"indices":"DAAEASAABAEUAAQBIAAEATsAAQEEAwEBHgABAQQDAQESAAEBBAMBAR4AAQEEAwEBOgABAQQDAQEeAAEBBAMBARIAAQEEAwEBHgABAQQDAQE6AAEBBAMBAR4AAQEEAwEBEgABAQQDAQEeAAEBBAMBAToAAQEEAwQBFAAEAQMAAQEEAwEBEgABAQQDBAEbAAEBBAMEATgABAEEAwEBEgABAQQDAQEDAAQBFAAEAQQDAQEbAAQBBAMBAToAAQEEAwEBEgABAQQDAQEeAAEBBAMBAR4AAQEEAwEBMwAEAQMAAQEEAwEBEgABAQQDAQEDAAQBFAAEAQQDAQEbAAQBBAMBARMADwEQAAEBBAMBAQMABAEUAAQBAwABAQQDAQESAAEBBAMEARsAAQEEAwQBEwABAQQCCAMDAgEBDwABAQQDAQEiAAEBBAMBARIAAQEEAwEBHgABAQQDAQEWAAEBBAIIAwMCAQEPAAEBBAMBASIAAQEEAwEBEgABAQQDAQEeAAEBBAMBARYAAQEEAggDAwIBAQ8AAQEEAwQBHAAEAQQDAQESAAEBBAMEARsAAQEEAwQBEQADAQQCCAMDAgQBDQAEAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDBAEUAAQBCAMBARIAAQEIAwQBFwABAQgDAwENAAEBAwIEAwgGAwMEAgEBDwABAQgDAQESAAEBCAMDBgEEAQESAAEBCAMEBAEBFgABAQQDBAYDAgEBDAABAQMDDwYEAwEBDwABAQgDAQESAAEBCAMDBgEEAQESAAEBCAMDBgEEAQEWAAEBBAMEBgMCAQEMAAEBAwMPBgQDAQEPAAEBCAMBARIAAQEIAwMGAQQBARIAAQEIAwMGAQQBARYAAQEEAwQGAwIBAQwAAQEDAw8GBAMBAQwABAEIAwMBEAABAQgDAwYBBAMBEAABAQgDAwYBBAMBEQAEAQQDBAYDAgEBDAABAQMDDwYEAwEBCwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDQADAQQCCAMDAgQBDAABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQQCCAMDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQQCCAMDAgEBDwABAQgDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAQ8AAQEEAgQDBAYDAgEBEAAPARAAAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBATAADwERAA8BEQAPAREADwEpAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[34,14,14],[110,30,20],[200,70,20],[250,150,40],[255,220,120],[255,252,230],[255,80,60]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_rapier_thrust":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_rapier_thrust","label":"Silver Mirror Rapier Thrust Jet","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"/wD/AP8A/wCNAAUBHAAFARwABQEzAAYBAgICAwEEAQEIAAMBCgAGAQICAgMBBAEBCAADAQoABgECAgIDAQQBAQgAAwEOAAUBEwABAQMCAwMBBgEECAEDAAEBAQICAwEBCAABAQMCAwMBBgEECAEDAAEBAQICAwEBCAABAQMCAwMBBgEECAEDAAEBAQICAwEBBwAGAQICAgMBBAEBCAADAQgABgECAgMDBQQBAQMAAwEKAAYBAgIDAwUEAQEDAAMBCgAGAQICAwMFBAEBAwADAQcAAQEDAgMDAQYBBAgBAwABAQECAgMBAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUABgECAgMDBQQBAQMAAwEFAAEBAwIFAwoGAgQDAQICAQMCBAEBAwABAQMCBQMKBgIEAwECAgEDAgQBAQMAAQEDAgUDCgYCBAMBAgIBAwIEAQECAAgBAgIDAwQGAQQCAQMABQECAAMCAwMPBgMEAwECAgEEAQEBAAEBAwIDAw8GAwQDAQICAQQBAQEAAQEDAgMDDwYDBAMBAgIBBAEAAQEDAgUDCgYCBAMBAgIBAwIEAQEBAAMCAwMPBgMEAwECAgEEAQEBAAEBAwIDAw8GAwQDAQICAQQBAQEAAQEDAgMDDwYDBAMBAgIBBAEBAwIDAw8GAwQDAQICAQQCAQMCBQMKBgIEAwECAgEDAgQBAQMAAQEDAgUDCgYCBAMBAgIBAwIEAQEDAAEBAwIFAwoGAgQDAQICAQMCBAIBAwIDAw8GAwQDAQICAQQBAQEACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQIAAQEDAgUDCgYCBAMBAgIBAwIEAQEEAAYBAgIDAwUEAQEDAAMBCgAGAQICAwMFBAEBAwADAQoABgECAgMDBQQBAQMAAwEGAAgBAgIDAwQGAQQCAQMABQEEAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEIAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEIAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEHAAYBAgIDAwUEAQEDAAMBCAAGAQICAgMBBAEBCAADAQoABgECAgIDAQQBAQgAAwEKAAYBAgICAwEEAQEIAAMBBwABAQMCAwMBBgEECAEDAAEBAQICAwEBDQAFARwABQEcAAUBFAAGAQICAgMBBAEBCAADAW8ABQH/AP8A/wD/ABUA","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_scythe_cleave":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_scythe_cleave","label":"Silver Crescent Scythe Cleave Wave","frameDurationMs":70,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"hgADAXwAAQEBAgIEBQEZAAMBHgADATsAAwECAgMEAwEVAAEBAQICBAUBGAABAQECAgQFARgAAwEeAAIBAwIBAwIEAQEVAAMBAgIDBAMBFgADAQICAwQDARQAAQEBAgIEBQEaAAEBAwIBAwEGAQQDAQIAAwERAAIBAwIBAwIEAQEYAAIBAwIBAwIEAQEUAAMBAgIDBAMBGAADAQECAgMDBAIBAgIBBAEBEQABAQMCAQMBBgEEAwECAAMBEgABAQMCAQMBBgEEAwECAAMBEAACAQMCAQMCBAEBGgABAQECAwMBBgIEAwETAAMBAQICAwMEAgECAgEEAQESAAMBAQICAwMEAgECAgEEAQEQAAEBAwIBAwEGAQQDAQIAAwEUAAEBAQIEAwEGAwQBARUAAQEBAgMDAQYCBAMBFgABAQECAwMBBgIEAwESAAMBAQICAwMEAgECAgEEAQEUAAEBAgIDAwMGAQQBARUAAQEBAgQDAQYDBAEBFgABAQECBAMBBgMEAQEUAAEBAQIDAwEGAgQDARUAAQECAgMDAwYBBAEBFgABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARQAAQEBAgQDAQYDBAEBFQACAQECBAMCBgEEAQEBAAEBEwABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARUAAQECAgMDAwYBBAEBFQABAQECBAMCBgEEAgEBBAEBEwACAQECBAMCBgEEAQEBAAEBFAACAQECBAMCBgEEAQEBAAEBEgABAQICAwMDBgEEAQEUAAIBAQIEAwIGAQQBAQEAAQEVAAEBAQIEAwIGAQQCAQEEAQEUAAEBAQIEAwIGAQQCAQEEEwACAQECBAMCBgEEAQEBAAEBEAABAQICAwMDBgEEAQEXAAIBAQIEAwIGAQQBAQEAAQEUAAIBAQIEAwIGAQQBAQEAAQEUAAEBAQIEAwIGAQQCAQEEEAABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARYAAQECAgMDAwYBBAEBFgACAQECBAMCBgEEAQEBAAEBDwABAQECBAMDBgEEBAEUAAEBAgIDAwMGAQQBARYAAQECAgMDAwYBBAEBFQABAQICAwMDBgEEAQERAAEBAQIEAwIGAgQCAQECAgMBARIAAQEBAgQDAwYBBAQBEwABAQECBAMDBgEEBAETAAEBAgIDAwMGAQQBAQ4AAwEBAgQDAgYBBAIBAgADARIAAQEBAgQDAgYCBAIBAQICAwEBEQABAQECBAMCBgIEAgEBAgIDAQERAAEBAQIEAwMGAQQEAQsAAQEDAgMDAwYBBAEBFgADAQECBAMCBgEEAgECAAMBDwADAQECBAMCBgEEAgECAAMBEQABAQECBAMCBgIEAgEBAgIDAQEJAAIBAwIDAwIGAgQBARUAAQEDAgMDAwYBBAEBFQABAQMCAwMDBgEEAQEVAAMBAQIEAwIGAQQCAQIAAwEHAAMBAQIFAwEGAwQCARUAAgEDAgMDAgYCBAEBFAACAQMCAwMCBgIEAQEUAAEBAwIDAwMGAQQBAQoABAEDAgMDBAQDARQAAwEBAgUDAQYDBAIBEgADAQECBQMBBgMEAgEUAAIBAwIDAwIGAgQBAQgAAgECAgUDAwQEAQEAAwEPAAQBAwIDAwQEAwEQAAQBAwIDAwQEAwETAAMBAQIFAwEGAwQCAQkAAgICAwIGAQQFAQQAAQECAgEEAQEMAAIBAgIFAwMEBAEBAAMBDQACAQICBQMDBAQBAQADAQ4ABAEDAgMDBAQDAQsAAgICAwMEAQEIAAEBAgIBBAEBCwABAQICAgMCBgEEBQEEAAEBAgIBBAEBCwABAQICAgMCBgEEBQEEAAEBAgIBBAEBCwACAQICBQMDBAQBAQADAQoAAQIDBAMBCgADAQwAAQECAgIDAwQBAQgAAQECAgEEAQELAAEBAgICAwMEAQEIAAEBAgIBBAEBCgABAQICAgMCBgEEBQEEAAEBAgIBBAEBCQAFAQECAQMBARgAAQEBAgMEAwEKAAMBDAABAQECAwQDAQoAAwELAAEBAgICAwMEAQEIAAEBAgIBBAEBDgACARoABQEBAgEDAQEZAAUBAQIBAwEBFwABAQECAwQDAQoAAwEwAAIBHwACARkABQEBAgEDAQF9AAIBlwA=","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_whip_arc":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_whip_arc","label":"Silver Centrifugal Whip Ribbon Arc","frameDurationMs":65,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"/wD/AP8A/wA+AAEBXgABAQoAAgERAAMBAQQBAR8AAQEnAAIBEQADAQEEAQEHAAIBAQIBAwEBDwABAQECAQMCAQMAAQEGAAIBEQADAQEEAQEdAAEBBgACAQECAQMBAQ8AAQEBAgEDAgEDAAEBAwABAQEEAwERAAIBBAABAQEEAQEDAAIBAQIBAwEBDwABAQECAQMCAQMAAQEEAAIBEQADAQEEAQEEAAEBAQQDAREAAgEEAAEBAQQBAQEAAQEBAwEBGwABAQMAAQEBBAMBEQACAQQAAQEBBAIAAgEBAgEDAQEPAAEBAQIBAwIBAwABAQEAAQMBARsAAQECAAEBAQMBAR4AAQEBAwEBGwABAQEAAQEBBAMBEQACAQQAAQEBBAEBAQMBAR4AAQEBAgIBHQABAQEDAQEcAAEBAQMBARsAAQEBAAECAgEeAAIBAQQCAREAAQEJAAEBAQICARsAAQEBAwEBHQACAQEEAgERAAEBDAABAQEDAQQBAQ8AAQEBAgEBCQACAQEEAgERAAEBBwABAQECAgEeAAEBAQMBBAEBDwABAQECAQEMAAIBAQMCAQoAAwEBBAEBDAABAQEDAQQBAQ8AAQEBAgEBBwACAQEEAgERAAEBCwACAQEDAgEKAAMBAQQBAQ8AAQEBAwEEAQEBAAYBAQABAQECAQMBBAEBDgACAQEDAgEKAAMBAQQBAQoAAQEBAwEEAQEPAAEBAQIBAQwAAQEBAwEEAQEBAAYBAQABAQECAQMBBAEBDQABAQMAAgEBAAEBAQMEBAEDAQEBAAMBEQABAQEDAQQBAQEABgEBAAEBAQIBAwEEAQEMAAIBAQMCAQoAAwEBBAEBCgABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDQABAQEEAQEGAAYBEwABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDwABAQEDAQQBAQEABgEBAAEBAQIBAwEEAQEKAAEBAQQBAQYABgETAAEBHwABAQEEAQEGAAYBEQABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDAABAUEAAQEdAAEBAQQBAQYABgFyAAEB/wD/AP8A/wAgAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_reabsorb":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_reabsorb","label":"Silver Reabsorb Filaments","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"1gAEAVsABAEcAAEBAgICBAEBHAAEARsABAEaAAEBAgICBAEBGwABAQICAQYBBAEBGwABAQICAgQBARkAAQECAgIEAQEZAAEBAgIBBgEEAQEJAAMBDQADAQICAQYBBAEBGwABAQICAQYBBAEBGQABAQICAQYBBAEBBwADAQ0AAwECAgEGAQQBAQgAAQEDAgEBCwABAQUCAQYBBAEBCQADAQ0AAwECAgEGAQQBAQcAAwENAAMBAgIBBgEEAQEGAAEBAwIBAQsAAQEFAgEGAQQBAQgAAQEDAgQBBwACAQUCAgQBAQgAAQEDAgEBCwABAQUCAQYBBAEBBgABAQMCAQELAAEBBQIBBgEEAQEGAAEBAwIEAQcAAgEFAgIEAQEJAAMBAgMCBAEBBQABAQUCAgMCAQkAAQEDAgQBBwACAQUCAgQBAQYAAQEDAgQBBwACAQUCAgQBAQcAAwECAwIEAQEFAAEBBQICAwIBDAABAQIDAQYBBAMBAgACAQUCAgMBAQsAAwECAwIEAQEFAAEBBQICAwIBCAADAQIDAgQBAQUAAQEFAgIDAgEKAAEBAgMBBgEEAwECAAIBBQICAwEBDgACAQICAwQCAQICBQMCAQ4AAQECAwEGAQQDAQIAAgEFAgIDAQELAAEBAgMBBgEEAwECAAIBBQICAwEBDAACAQICAwQCAQICBQMCARAAAQECAgIGAQQCAQICBQMBARAAAgECAgMEAgECAgUDAgENAAIBAgIDBAIBAgIFAwIBDgABAQICAgYBBAIBAgIFAwEBEQABAQICAgYBBAIBAgIFAwEBEQABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBEgACAQUDAQYBBAUBEgABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBEAACAQUDAQYBBAUBDAAFAQMAAQEFAwIEAQEBAAwBCgACAQUDAQYBBAUBEQACAQUDAQYBBAUBCgAFAQMAAQEFAwIEAQEBAAwBAgABAQUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQECAAUBAwABAQUDAgQBAQEADAEBAAUBAwABAQUDAgQBAQEADAEBAAUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQEBAAEBBQIBAQEAAgEBBAMGAQQEAQUCAgMFBAEBAQABAQUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQEFAgEBAgABAQEEAwYBBAIBAQABAQUCAgMFBAEBBQIBAQEAAgEBBAMGAQQEAQUCAgMFBAEBAgAFAQEAAQECAgUGBAQMAQIAAQEFAgEBAQACAQEEAwYBBAQBBQICAwUEAQEFAgEBAQACAQEEAwYBBAQBBQICAwUEBgEBAAEBAgIFBgQEDAEJAAEBAgIHBgIEAQEOAAUBAQABAQICBQYEBAwBAQAFAQEAAQECAgUGBAQMAQcAAQECAgcGAgQBARUAAgEDAgIDAQYBBAIBFQABAQICBwYCBAEBEgABAQICBwYCBAEBEwACAQMCAgMBBgEEAgEXAAEBAwICAwEGAQQBARcAAgEDAgIDAQYBBAIBFAACAQMCAgMBBgEEAgEVAAEBAwICAwEGAQQBARUABAEDAgIDAgQFARQAAQEDAgIDAQYBBAEBFgABAQMCAgMBBgEEAQETAAQBAwICAwIEBQEQAAEBBAIDAwQBAgIDBAEBEAAEAQMCAgMCBAUBDwAEAQMCAgMCBAUBDgABAQQCAwMEAQICAwQBAQ0AAwEEAgMDAQECAAEBAgICBgEEAgEOAAEBBAIDAwQBAgIDBAEBDQABAQQCAwMEAQICAwQBAQsAAwEEAgMDAQECAAEBAgICBgEEAgELAAEBAwIBBgEEBQEDAAEBBQICAwEBCwADAQQCAwMBAQIAAQECAgIGAQQCAQoAAwEEAgMDAQECAAEBAgICBgEEAgEJAAEBAwIBBgEEBQEDAAEBBQICAwEBCgABAQMCAgQBAQcAAQEFAgIDAgEJAAEBAwIBBgEEBQEDAAEBBQICAwEBCAABAQMCAQYBBAUBAwABAQUCAgMBAQgAAQEDAgIEAQEHAAEBBQICAwIBCgAFAQkABQECAgIEAQEIAAEBAwICBAEBBwABAQUCAgMCAQcAAQEDAgIEAQEHAAEBBQICAwIBCAAFAQkABQECAgIEAQEbAAEBAgIBBgEEAQEJAAUBCQAFAQICAgQBAQcABQEJAAUBAgICBAEBGQABAQICAQYBBAEBGwABAQICAgQBARsAAQECAgEGAQQBARkAAQECAgEGAQQBARkAAQECAgIEAQEcAAQBHAABAQICAgQBARkAAQECAgIEAQEaAAQBPgAEARsABAHmAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}}}};
  const VFX_BANK = INLINED_VFX_BANK && typeof INLINED_VFX_BANK === 'object' && INLINED_VFX_BANK.schemaVersion === 'vfx-bank/1'
    ? INLINED_VFX_BANK
    : null;

  const els = {
    app: document.getElementById('app'),
    canvas: document.getElementById('canvas'),
    title: document.getElementById('app-title'),
    sub: document.getElementById('rig-sub'),
    status: document.getElementById('status'),
    builtinList: document.getElementById('builtin-list'),
    workspaceList: document.getElementById('workspace-list'),
    refresh: document.getElementById('refresh'),
    timeline: document.getElementById('timeline'),
    frameLabel: document.getElementById('frame-label'),
    action: document.getElementById('action'),
    direction: document.getElementById('direction'),
    lut: document.getElementById('lut'),
    outfit: document.getElementById('outfit'),
    scale: document.getElementById('scale'),
    play: document.getElementById('play'),
    step: document.getElementById('step'),
    flip: document.getElementById('flip'),
    weapon: document.getElementById('show-weapon'),
    headgear: document.getElementById('show-headgear'),
    vfx: document.getElementById('show-vfx'),
    snippetHtml: document.getElementById('snippet-html'),
    snippetJs: document.getElementById('snippet-js'),
    copySnippet: document.getElementById('copy-snippet'),
    copyStatus: document.getElementById('copy-status'),
    feedback: document.getElementById('feedback'),
    integrate: document.getElementById('integrate'),
    feedbackStatus: document.getElementById('feedback-status'),
  };

  const state = {
    rig: null,
    source: null,
    actionName: null,
    directionKey: null,
    lut: 'original',
    outfit: '',
    flipped: false,
    canMessage: false,
    hostCapabilities: null,
    displayMode: null,
    ready: false,
    loading: false,
    loadToken: 0,
    selectedKey: null,
    builtinRigs: [],
    workspaceRigs: [],
    dir: null,
    dirError: null,
    focusPath: null,
    listRequested: false,
    loaded: false,
    timelineCount: 0,
    snippet: null,
  };
  let player = null;

  // Host bridge (JSON-RPC 2.0 over postMessage).
  const pending = new Map();
  let nextId = 1;

  function post(message) {
    window.parent.postMessage(message, '*');
  }

  function request(method, params) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('Host request timed out: ' + method));
      }, REQUEST_TIMEOUT_MS);
      pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolve(value); },
        reject: (error) => { clearTimeout(timer); reject(error); },
      });
      post({ jsonrpc: '2.0', id, method, params });
    });
  }

  function notify(method, params) {
    post({ jsonrpc: '2.0', method, params });
  }

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object' || data.jsonrpc !== '2.0') return;
    if (data.id !== undefined && data.id !== null && pending.has(data.id)) {
      const entry = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) {
        entry.reject(new Error(String(data.error.message || 'Host error')));
      } else {
        entry.resolve(data.result);
      }
      return;
    }
    const method = data.method;
    const params = data.params && typeof data.params === 'object' ? data.params : {};
    if (method === 'ui/notifications/tool-input') {
      onToolInput(params);
    } else if (method === 'ui/notifications/tool-result') {
      onToolResult(params);
    } else if (method === 'ui/notifications/host-context-changed') {
      applyHostContext(params);
    }
  });

  function applyHostContext(context) {
    if (!context || typeof context !== 'object') return;
    if (context.theme === 'dark' || context.theme === 'light') {
      document.documentElement.dataset.theme = context.theme;
    }
    const styles = context.styles;
    const variables = styles && styles.variables && typeof styles.variables === 'object' ? styles.variables : null;
    if (variables) {
      for (const key of Object.keys(variables)) {
        if (key.indexOf('--') === 0) {
          document.documentElement.style.setProperty(key, String(variables[key]));
        }
      }
    }
    if (typeof context.displayMode === 'string') state.displayMode = context.displayMode;
    updateFeedbackAvailability();
  }

  function updateFeedbackAvailability() {
    const hostCapabilities = state.hostCapabilities;
    const blocked = !Boolean(hostCapabilities?.message) || state.displayMode === 'global';
    if (blocked) {
      state.canMessage = false;
      for (const button of [els.feedback, els.integrate]) {
        button.hidden = true;
        button.disabled = true;
      }
      els.feedbackStatus.textContent = 'Chat feedback is unavailable in this view.';
    } else if (!state.canMessage || els.feedback.hidden) {
      state.canMessage = true;
      for (const button of [els.feedback, els.integrate]) {
        button.hidden = false;
        button.disabled = false;
      }
      if (els.feedbackStatus.textContent === 'Chat feedback is unavailable in this view.') {
        els.feedbackStatus.textContent = '';
      }
    }
  }

  function setStatus(text, isError) {
    els.status.textContent = text;
    els.status.classList.toggle('error', Boolean(isError));
  }

  function safeIdentifier(value, max) {
    const text = String(value == null ? '' : value).replace(/[\\u0000-\\u001f\\u007f]+/g, ' ').replace(/\\s+/g, ' ').trim();
    return text.length > max ? text.slice(0, max - 3) + '...' : text;
  }

  function liveStatus() {
    return state.dirError ? 'Directory scan error: ' + state.dirError + ' — showing built-in demo rigs.' : 'Live preview';
  }

  function sendSizeChanged() {
    const rect = els.app.getBoundingClientRect();
    const width = Math.ceil(rect.width) || Math.ceil(document.documentElement.scrollWidth) || 360;
    const height = Math.ceil(rect.height) || Math.ceil(document.body.scrollHeight) || 240;
    notify('ui/notifications/size-changed', { width, height });
  }

  let sizeRaf = 0;
  function scheduleSizeChanged() {
    if (sizeRaf) return;
    sizeRaf = requestAnimationFrame(() => {
      sizeRaf = 0;
      sendSizeChanged();
    });
  }

  function startBridge() {
    const initPromise = request('ui/initialize', {
      protocolVersion: PROTOCOL_VERSION,
      appInfo: { name: 'pxs-studio', version: __PXS_VERSION__ },
      appCapabilities: { availableDisplayModes: ['inline', 'fullscreen', 'pip'] },
    }).then((result) => {
      state.hostCapabilities = result && result.hostCapabilities ? result.hostCapabilities : null;
      if (result && result.hostContext) applyHostContext(result.hostContext);
      updateFeedbackAvailability();
      notify('ui/notifications/initialized', {});
      state.ready = true;
      sendSizeChanged();
      refreshListings();
      return result;
    }).catch((error) => {
      setStatus('Host bridge unavailable: ' + (error && error.message ? error.message : 'unknown error'), true);
      return null;
    });

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => scheduleSizeChanged());
      observer.observe(els.app);
    }
    window.addEventListener('resize', scheduleSizeChanged);

    setTimeout(() => {
      if (!state.rig && !state.loading && !state.selectedKey) {
        setStatus('No rigs available. Host listings are unavailable.', true);
      }
    }, 1800);

    return initPromise;
  }

  startBridge();

  function onToolInput(params) {
    const args = params.arguments && typeof params.arguments === 'object' ? params.arguments : {};
    if (typeof args.dir === 'string' && args.dir.length > 0) state.dir = args.dir;
    if (typeof args.path === 'string' && args.path.length > 0) state.focusPath = args.path;
  }

  function onToolResult(params) {
    const sc = params && params.structuredContent && typeof params.structuredContent === 'object' ? params.structuredContent : null;
    if (!sc) return;
    if (typeof sc.dir === 'string' && sc.dir.length > 0) state.dir = sc.dir;
    if (typeof sc.path === 'string' && sc.path.length > 0) state.focusPath = sc.path;
    applyListings(sc.builtinRigs, sc.workspaceRigs);
  }

  async function refreshListings(force) {
    if (state.listRequested && !force) return;
    state.listRequested = true;
    try {
      const args = {};
      if (state.dir) args.dir = state.dir;
      let result = await request('tools/call', { name: 'pxs_list_rigs', arguments: args });
      let dirError = null;
      if (result && result.isError && args.dir) {
        dirError = result.content && result.content[0] && typeof result.content[0].text === 'string'
          ? result.content[0].text
          : 'directory scan failed';
        result = await request('tools/call', { name: 'pxs_list_rigs', arguments: {} });
      }
      if (!result || result.isError) return;
      state.dirError = dirError;
      if (dirError) setStatus(liveStatus(), true);
      else if (state.rig) setStatus(liveStatus(), false);
      const sc = result.structuredContent && typeof result.structuredContent === 'object' ? result.structuredContent : {};
      applyListings(sc.builtinRigs, sc.workspaceRigs);
    } catch (error) {
      // Fall back to listings delivered through ui/notifications/tool-result.
    }
  }

  function normalizeBuiltin(raw) {
    if (!Array.isArray(raw)) return null;
    const out = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      if (typeof item.id !== 'string' || item.id.length === 0) continue;
      out.push({
        id: item.id,
        label: typeof item.label === 'string' && item.label.length > 0 ? item.label : item.id,
        default: item.default === true,
      });
    }
    return out;
  }

  function normalizeWorkspace(raw) {
    if (!Array.isArray(raw)) return null;
    const out = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      if (typeof item.path !== 'string' || item.path.length === 0) continue;
      out.push({
        id: typeof item.id === 'string' && item.id.length > 0 ? item.id : item.path,
        path: item.path,
      });
    }
    return out;
  }

  function applyListings(builtinRaw, workspaceRaw) {
    const builtin = normalizeBuiltin(builtinRaw);
    const workspace = normalizeWorkspace(workspaceRaw);
    if (builtin) state.builtinRigs = builtin;
    if (workspace) state.workspaceRigs = workspace;
    if (state.focusPath && !state.workspaceRigs.some((rig) => rig.path === state.focusPath)) {
      state.workspaceRigs = [{ id: state.focusPath, path: state.focusPath }, ...state.workspaceRigs];
    }
    renderLists();
    pickSelection();
  }

  function renderRigList(container, items, kind, emptyText) {
    container.replaceChildren();
    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = emptyText;
      container.appendChild(empty);
      return;
    }
    for (const item of items) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rig-item';
      const key = kind === 'builtin' ? 'builtin:' + item.id : 'path:' + item.path;
      if (state.selectedKey === key) button.classList.add('active');
      button.textContent = kind === 'builtin' ? item.label || item.id : item.path;
      if (kind === 'builtin') button.title = item.id;
      button.addEventListener('click', () => {
        if (kind === 'builtin') selectEntry({ kind: 'builtin', id: item.id, label: item.label || item.id });
        else selectEntry({ kind: 'path', id: item.id, path: item.path, label: item.path });
      });
      container.appendChild(button);
    }
  }

  function renderLists() {
    renderRigList(els.builtinList, state.builtinRigs, 'builtin', 'No demo rigs found.');
    renderRigList(els.workspaceList, state.workspaceRigs, 'path', 'No workspace rigs scanned.');
  }

  function pickSelection() {
    if (state.focusPath) {
      const focusedKey = 'path:' + state.focusPath;
      if (state.selectedKey !== focusedKey) {
        const entry = state.workspaceRigs.find((rig) => rig.path === state.focusPath);
        if (entry) {
          selectEntry({ kind: 'path', id: entry.id, path: entry.path, label: entry.path });
          return;
        }
      }
    }
    if (state.selectedKey && (state.loading || state.rig)) return;
    if (state.builtinRigs.length > 0) {
      const preferred = state.builtinRigs.find((rig) => rig.default)
        || state.builtinRigs.find((rig) => rig.id === DEFAULT_RIG_ID)
        || state.builtinRigs[0];
      selectEntry({ kind: 'builtin', id: preferred.id, label: preferred.label || preferred.id });
    } else if (state.workspaceRigs.length > 0) {
      const first = state.workspaceRigs[0];
      selectEntry({ kind: 'path', id: first.id, path: first.path, label: first.path });
    }
  }

  function selectEntry(entry) {
    const key = entry.kind === 'builtin' ? 'builtin:' + entry.id : 'path:' + entry.path;
    if (state.selectedKey === key && (state.loading || state.rig)) return;
    state.selectedKey = key;
    renderLists();
    loadRig(entry);
  }

  async function loadRig(entry) {
    const token = ++state.loadToken;
    state.loading = true;
    setStatus('Loading rig…', false);
    const args = entry.kind === 'builtin' ? { rigId: entry.id } : { path: entry.path };
    try {
      const result = await request('tools/call', { name: 'pxs_read_rig', arguments: args });
      if (token !== state.loadToken) return;
      if (!result || result.isError) {
        const text = result && result.content && result.content[0] && typeof result.content[0].text === 'string'
          ? result.content[0].text
          : 'pxs_read_rig failed';
        throw new Error(text);
      }
      const rig = result.structuredContent && result.structuredContent.rig ? result.structuredContent.rig : null;
      if (!rig || typeof rig !== 'object' || rig.schemaVersion !== 'pxs-rig-character/1') {
        throw new Error('Invalid rig payload: schemaVersion pxs-rig-character/1 required');
      }
      renderRig(rig, result.structuredContent && result.structuredContent.source ? result.structuredContent.source : null);
    } catch (error) {
      if (token !== state.loadToken) return;
      state.loading = false;
      state.rig = null;
      state.loaded = false;
      if (player) {
        player.pause();
        player.stop();
        player = null;
      }
      setStatus('Error: ' + (error && error.message ? error.message : 'failed to load rig'), true);
    }
  }

  function syncActionOptions() {
    const actions = player ? player.actions() : [];
    els.action.replaceChildren();
    for (const name of actions) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      els.action.appendChild(option);
    }
    els.action.value = player && player.actionName ? player.actionName : '';
  }

  function syncDirectionOptions() {
    const dirs = player ? player.directions() : [];
    state.directionKey = player ? player.directionKey : null;
    els.direction.replaceChildren();
    if (dirs.length === 0) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'single';
      els.direction.appendChild(option);
      els.direction.disabled = true;
    } else {
      for (const dir of dirs) {
        const option = document.createElement('option');
        option.value = dir;
        option.textContent = dir;
        els.direction.appendChild(option);
      }
      els.direction.disabled = false;
      els.direction.value = state.directionKey || dirs[0];
    }
  }

  function syncOutfitOptions() {
    const rig = state.rig;
    const ids = player ? player.outfits() : [];
    els.outfit.replaceChildren();
    const base = document.createElement('option');
    base.value = 'base';
    base.textContent = 'Base';
    els.outfit.appendChild(base);
    for (const id of ids) {
      const option = document.createElement('option');
      option.value = id;
      const info = rig && rig.outfits ? rig.outfits[id] : null;
      option.textContent = info && typeof info.label === 'string' && info.label.length > 0 ? info.label : id;
      els.outfit.appendChild(option);
    }
    const resolved = player ? player.resolvedOutfit() : '';
    let selected = 'base';
    if (state.outfit === 'base') selected = 'base';
    else if (state.outfit && ids.includes(state.outfit)) selected = state.outfit;
    else if (resolved && ids.includes(resolved)) selected = resolved;
    els.outfit.value = selected;
    els.outfit.disabled = ids.length === 0;
  }

  function setTimelineActive(index) {
    const children = els.timeline.children || [];
    for (let i = 0; i < children.length; i++) {
      if (children[i] && children[i].classList) children[i].classList.toggle('active', i === index);
    }
  }

  function selectTimelineFrame(index) {
    if (!player) return;
    try {
      player.seekFrame(index);
      els.play.textContent = 'Play';
      els.frameLabel.textContent = 'Frame ' + (index + 1) + ' / ' + player.frameCount();
      setTimelineActive(index);
      setStatus('Paused on frame ' + (index + 1), false);
    } catch (error) {
      setStatus('Error: ' + (error && error.message ? error.message : 'decode failed'), true);
    }
  }

  function renderTimeline(count) {
    state.timelineCount = count;
    els.timeline.replaceChildren();
    for (let index = 0; index < count; index++) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'timeline-frame';
      button.textContent = String(index + 1);
      button.title = 'Frame ' + (index + 1);
      button.addEventListener('click', () => selectTimelineFrame(index));
      els.timeline.appendChild(button);
    }
  }

  function onPlayerFrame(index, count) {
    if (player) els.play.textContent = player.playing ? 'Pause' : 'Play';
    if (state.timelineCount !== count || (els.timeline.children || []).length !== count) renderTimeline(count);
    els.frameLabel.textContent = 'Frame ' + (index + 1) + ' / ' + count;
    setTimelineActive(index);
  }

  function currentRigId() {
    if (state.rig && typeof state.rig.id === 'string' && state.rig.id.length > 0) return safeIdentifier(state.rig.id, 64) || DEFAULT_RIG_ID;
    if (state.source && typeof state.source.id === 'string' && state.source.id.length > 0) return safeIdentifier(state.source.id, 64) || DEFAULT_RIG_ID;
    return DEFAULT_RIG_ID;
  }

  function updateSnippet() {
    if (!player || !state.rig) {
      state.snippet = null;
      els.snippetHtml.textContent = '';
      els.snippetJs.textContent = '';
      return;
    }
    const snippet = PXSPlayer.buildIntegrationSnippet({
      id: currentRigId(),
      action: safeIdentifier(player.actionName || 'idle', 48),
      direction: safeIdentifier(player.directionKey || 'S', 16),
      palette: safeIdentifier(player.lut, 16),
      outfit: safeIdentifier(player.resolvedOutfit() || 'none', 64),
      scale: player.scale,
    });
    state.snippet = snippet;
    els.snippetHtml.textContent = snippet.html;
    els.snippetJs.textContent = snippet.js;
  }

  function renderRig(rig, source) {
    state.rig = rig;
    state.source = source || null;
    state.loaded = true;
    state.loading = false;
    state.outfit = '';
    const actions = rig.actions && typeof rig.actions === 'object' ? Object.keys(rig.actions) : [];
    if (actions.length === 0) {
      state.loaded = false;
      if (player) {
        player.pause();
        player.stop();
        player = null;
      }
      setStatus('Error: rig has no actions', true);
      return;
    }
    try {
      if (!player) {
        player = new PXSPlayer.RigPlayer(els.canvas, {
          maxScale: 8,
          minScale: 1,
          vfxBank: VFX_BANK,
          onFrame: onPlayerFrame,
        });
      }
      player.showWeapon = Boolean(els.weapon.checked);
      player.showHeadgear = Boolean(els.headgear.checked);
      player.showVfx = Boolean(els.vfx.checked);
      player.flipped = Boolean(state.flipped);
      player.setRig(rig, { lutName: 'original' });
    } catch (error) {
      if (player) {
        player.pause();
        player.stop();
        player = null;
      }
      state.loaded = false;
      setStatus('Error: ' + (error && error.message ? error.message : 'decode failed'), true);
      return;
    }
    state.actionName = player.actionName;
    state.directionKey = player.directionKey;
    state.lut = player.lut;
    syncActionOptions();
    syncDirectionOptions();
    syncOutfitOptions();
    els.lut.value = state.lut;
    els.scale.value = String(player.scale);

    els.title.textContent = typeof rig.id === 'string' && rig.id.length > 0
      ? rig.id
      : (source && source.id ? String(source.id) : 'PXS Studio');
    els.sub.textContent = (typeof rig.profile === 'string' ? rig.profile : 'rig')
      + ' · ' + (typeof rig.cell === 'number' ? rig.cell : '?') + 'px · ' + actions.length + ' actions';

    els.play.textContent = player.playing ? 'Pause' : 'Play';
    renderTimeline(player.frameCount());
    setTimelineActive(player.currentFrameIndex());
    updateSnippet();
    player.play();
    setStatus(liveStatus(), Boolean(state.dirError));
    scheduleSizeChanged();
    sendSizeChanged();
  }

  function applyPlayerChange(action) {
    if (!player) return;
    try {
      action();
      state.actionName = player.actionName;
      state.directionKey = player.directionKey;
      state.lut = player.lut;
      els.play.textContent = player.playing ? 'Pause' : 'Play';
      setStatus(liveStatus(), Boolean(state.dirError));
      updateSnippet();
    } catch (error) {
      setStatus('Error: ' + (error && error.message ? error.message : 'decode failed'), true);
    }
  }

  els.action.addEventListener('change', () => {
    if (!player) return;
    applyPlayerChange(() => {
      player.selectAction(els.action.value);
      syncDirectionOptions();
      syncOutfitOptions();
    });
  });

  els.direction.addEventListener('change', () => {
    if (!player || els.direction.disabled) return;
    applyPlayerChange(() => {
      player.selectDirection(els.direction.value);
      syncOutfitOptions();
    });
  });

  els.lut.addEventListener('change', () => {
    if (!player) return;
    applyPlayerChange(() => player.selectLut(els.lut.value));
  });

  els.outfit.addEventListener('change', () => {
    if (!player) return;
    state.outfit = els.outfit.value;
    applyPlayerChange(() => {
      player.selectOutfit(state.outfit);
      syncOutfitOptions();
    });
  });

  els.scale.addEventListener('change', () => {
    if (!player) return;
    const parsed = Number(els.scale.value);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    applyPlayerChange(() => player.setScale(parsed));
    scheduleSizeChanged();
  });

  els.play.addEventListener('click', () => {
    if (!player) return;
    player.toggle();
    els.play.textContent = player.playing ? 'Pause' : 'Play';
  });

  els.step.addEventListener('click', () => {
    if (!player) return;
    applyPlayerChange(() => player.stepFrame(1));
  });

  els.flip.addEventListener('click', () => {
    if (!player) return;
    applyPlayerChange(() => {
      state.flipped = player.toggleFlip();
    });
  });

  els.weapon.addEventListener('change', () => {
    if (!player) return;
    applyPlayerChange(() => player.setShowWeapon(Boolean(els.weapon.checked)));
  });

  els.headgear.addEventListener('change', () => {
    if (!player) return;
    applyPlayerChange(() => player.setShowHeadgear(Boolean(els.headgear.checked)));
  });

  els.vfx.addEventListener('change', () => {
    if (!player) return;
    applyPlayerChange(() => player.setShowVfx(Boolean(els.vfx.checked)));
  });

  els.refresh.addEventListener('click', () => {
    refreshListings(true);
  });

  els.copySnippet.addEventListener('click', async () => {
    if (!state.snippet) return;
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('clipboard unavailable');
      }
      await navigator.clipboard.writeText(state.snippet.html + '\\n' + state.snippet.js);
      els.copyStatus.textContent = 'Copied integration snippet.';
    } catch (error) {
      els.copyStatus.textContent = 'Copy failed: ' + (error && error.message ? error.message : 'unknown error');
    }
  });

  function feedbackMessage() {
    const outfit = player && player.resolvedOutfit() ? safeIdentifier(player.resolvedOutfit(), 64) : 'base';
    const scale = player && Number.isFinite(Number(player.scale)) ? Math.max(1, Math.min(8, Math.round(Number(player.scale)))) : 1;
    return 'Request redraw: rigId=' + currentRigId()
      + ' action=' + safeIdentifier(state.actionName || 'idle', 32)
      + ' direction=' + safeIdentifier(state.directionKey || 'single', 16)
      + ' LUT=' + safeIdentifier(state.lut, 16)
      + ' outfit=' + outfit
      + ' scale=' + scale + 'x';
  }

  function integrateMessage() {
    const snippet = state.snippet;
    const html = snippet ? snippet.html : '';
    return 'Integrate into project: rigId=' + currentRigId()
      + (html ? ' — embed ' + html : ' — embed a <pxs-rig> element')
      + ' or call mountRig(canvas, bundle, options); see the Integration Snippet panel.';
  }

  async function sendChatMessage(text) {
    if (!state.canMessage) return;
    els.feedback.disabled = true;
    els.integrate.disabled = true;
    els.feedbackStatus.textContent = 'Sending…';
    try {
      await request('ui/message', {
        role: 'user',
        content: [{ type: 'text', text }],
      });
      els.feedbackStatus.textContent = 'Sent to chat.';
    } catch (error) {
      els.feedbackStatus.textContent = 'Failed to send feedback: ' + (error && error.message ? error.message : 'unknown error');
    } finally {
      if (state.canMessage) {
        els.feedback.disabled = false;
        els.integrate.disabled = false;
      }
    }
  }

  els.feedback.addEventListener('click', () => sendChatMessage(feedbackMessage()));
  els.integrate.addEventListener('click', () => sendChatMessage(integrateMessage()));
})();
</script>
</body>
</html>
` };

// packages/mcp-studio/src/server.ts
import { dirname as dirname3, resolve as resolve3 } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath as fileURLToPath3 } from "node:url";

// packages/mcp-studio/src/version.ts
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
function readRootVersion() {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (; ; ) {
    const candidate = join(dir, "package.json");
    try {
      const parsed = JSON.parse(readFileSync(candidate, "utf8"));
      if (parsed !== null && typeof parsed === "object" && "name" in parsed && "version" in parsed) {
        if (parsed.name === "pxs-gen" && typeof parsed.version === "string" && parsed.version.length > 0) {
          return parsed.version;
        }
      }
    } catch {
    }
    const parent = dirname(dir);
    if (parent === dir) throw new Error("Unable to resolve pxs-gen package.json version");
    dir = parent;
  }
}
var SERVER_VERSION = readRootVersion();

// packages/mcp-studio/src/resources.ts
var UI_RESOURCE_MIME = "text/html;profile=mcp-app";
var UI_RESOURCE_URIS = {
  previewCard: "ui://pxs-gen/preview-card.html",
  studio: "ui://pxs-gen/studio.html",
  fileViewer: "ui://pxs-gen/file-viewer.html"
};
var STUDIO_FALLBACK_HTML = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>PXS Studio</title></head><body><p>PXS Studio unavailable.</p></body></html>\n';
var FILE_VIEWER_FALLBACK_HTML = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>PXS-Rig Viewer</title></head><body><p>PXS-Rig Viewer unavailable.</p></body></html>\n';
var UI_HTML = define_PXS_UI_HTML_default;
var VERSION_TOKEN = "__PXS_VERSION__";
function htmlAsset(name, fallback) {
  const inlined = UI_HTML[name];
  const html = typeof inlined === "string" && inlined.length > 0 ? inlined : fallback;
  return html.replaceAll(VERSION_TOKEN, () => JSON.stringify(SERVER_VERSION));
}
var RESOURCE_DEFINITIONS = [
  {
    uri: UI_RESOURCE_URIS.previewCard,
    name: "preview-card.html",
    description: "Inline PXS-Rig preview card with live Canvas 2D playback, action/direction/LUT controls, and chat feedback.",
    html: () => htmlAsset("preview-card.html", '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>PXS Rig Preview</title></head><body><p>Preview card unavailable.</p></body></html>\n')
  },
  {
    uri: UI_RESOURCE_URIS.studio,
    name: "studio.html",
    description: "PXS Studio side panel and full-page rig browser.",
    html: () => htmlAsset("studio.html", STUDIO_FALLBACK_HTML)
  },
  {
    uri: UI_RESOURCE_URIS.fileViewer,
    name: "file-viewer.html",
    description: "PXS-Rig custom file viewer for .pxsrig files.",
    html: () => htmlAsset("file-viewer.html", FILE_VIEWER_FALLBACK_HTML)
  }
];
function emptyCsp() {
  return { connectDomains: [], resourceDomains: [] };
}
function listUiResources() {
  return RESOURCE_DEFINITIONS.map((definition) => ({
    uri: definition.uri,
    name: definition.name,
    description: definition.description,
    mimeType: UI_RESOURCE_MIME,
    _meta: { ui: { csp: emptyCsp() } }
  }));
}
function readUiResource(uri) {
  const definition = RESOURCE_DEFINITIONS.find((candidate) => candidate.uri === uri);
  if (!definition) return void 0;
  return {
    contents: [
      {
        uri: definition.uri,
        mimeType: UI_RESOURCE_MIME,
        text: definition.html(),
        _meta: { ui: { csp: emptyCsp() } }
      }
    ]
  };
}

// packages/mcp-studio/src/tools.ts
import { existsSync as existsSync2, readdirSync, readFileSync as readFileSync3, realpathSync as realpathSync2, statSync as statSync2 } from "node:fs";
import { isAbsolute as isAbsolute2, join as join3, relative as relative2, resolve as resolve2 } from "node:path";

// packages/mcp-studio/src/rig-source.ts
import { existsSync, readFileSync as readFileSync2, realpathSync, statSync } from "node:fs";
import { dirname as dirname2, isAbsolute, join as join2, relative, resolve } from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";
var RIG_SCHEMA = "pxs-rig-character/1";
var RIGS_MANIFEST_SCHEMA = "pxs-rigs-manifest/1";
var MAX_RIG_BYTES = 10 * 1024 * 1024;
var DEFAULT_RIG_ID = "side_chibi_64_mvp";
var RIG_EXTENSIONS = [".json", ".rig.json", ".pxsrig"];
var DEFAULT_PLUGIN_ROOT = resolve(dirname2(fileURLToPath2(import.meta.url)), "..");
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function failure(code, message) {
  return { ok: false, code, message };
}
function isWithin(root, candidate) {
  const rel = relative(root, candidate);
  return rel === "" || !rel.startsWith("..") && !isAbsolute(rel);
}
function hasTraversalSegment(rawPath) {
  if (rawPath.includes("\0")) return true;
  const segments = rawPath.split(/[\\/]+/);
  return segments.some((segment) => segment === "..");
}
function parseRigFile(absolutePath, source) {
  let size;
  try {
    const stat = statSync(absolutePath);
    if (!stat.isFile()) return failure("INVALID_INPUT", "path is not a regular file");
    size = stat.size;
  } catch {
    return failure("NOT_FOUND", "rig file not found");
  }
  if (size > MAX_RIG_BYTES) {
    return failure("TOO_LARGE", `rig file is ${size} bytes, exceeding the 10 MiB limit`);
  }
  let buffer;
  try {
    buffer = readFileSync2(absolutePath);
  } catch {
    return failure("NOT_FOUND", "rig file could not be read");
  }
  if (buffer.byteLength > MAX_RIG_BYTES) {
    return failure("TOO_LARGE", `rig file is ${buffer.byteLength} bytes, exceeding the 10 MiB limit`);
  }
  let parsed;
  try {
    parsed = JSON.parse(buffer.toString("utf8"));
  } catch {
    return failure("INVALID_JSON", "rig file is not valid JSON");
  }
  if (!isRecord(parsed) || parsed.schemaVersion !== RIG_SCHEMA) {
    return failure("INVALID_SCHEMA", `rig schemaVersion must be "${RIG_SCHEMA}"`);
  }
  const rigId = typeof parsed.id === "string" && parsed.id.length > 0 ? parsed.id : source.id;
  return {
    ok: true,
    rig: parsed,
    source: { ...source, id: rigId },
    bytes: buffer.byteLength,
    schemaVersion: RIG_SCHEMA
  };
}
function loadBuiltin(rigId, pluginRoot) {
  const viewerRoot = join2(pluginRoot, "packages", "viewer");
  const manifestPath = join2(viewerRoot, "assets", "rigs-manifest.json");
  if (!existsSync(manifestPath)) {
    return failure("NOT_FOUND", "built-in rigs manifest is missing");
  }
  let manifest;
  try {
    manifest = JSON.parse(readFileSync2(manifestPath, "utf8"));
  } catch {
    return failure("INVALID_JSON", "built-in rigs manifest is not valid JSON");
  }
  if (!isRecord(manifest) || manifest.schemaVersion !== RIGS_MANIFEST_SCHEMA || !Array.isArray(manifest.rigs)) {
    return failure("INVALID_SCHEMA", `built-in rigs manifest must use "${RIGS_MANIFEST_SCHEMA}"`);
  }
  const entries = manifest.rigs.filter(isRecord);
  const entry = entries.find((candidate) => candidate.id === rigId);
  if (!entry || typeof entry.data !== "string") {
    return failure("NOT_FOUND", `unknown built-in rigId "${rigId}"`);
  }
  let realViewerRoot;
  try {
    realViewerRoot = realpathSync(viewerRoot);
  } catch {
    return failure("NOT_FOUND", "built-in viewer assets directory is missing");
  }
  const lexical = resolve(realViewerRoot, entry.data);
  if (!isWithin(realViewerRoot, lexical)) {
    return failure("OUT_OF_BOUNDS", "built-in rig manifest entry escapes the viewer assets directory");
  }
  if (!existsSync(lexical)) {
    return failure("NOT_FOUND", `built-in rig data for "${rigId}" is missing`);
  }
  const realTarget = realpathSync(lexical);
  if (!isWithin(realViewerRoot, realTarget)) {
    return failure("SYMLINK_ESCAPE", "built-in rig data escapes the viewer assets directory");
  }
  const label = typeof entry.label === "string" ? entry.label : rigId;
  return parseRigFile(realTarget, { kind: "builtin", id: rigId, label });
}
function loadWorkspacePath(rawPath, workspaceRoot) {
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
    return failure("INVALID_INPUT", "path must not contain control characters");
  }
  if (hasTraversalSegment(rawPath)) {
    return failure("OUT_OF_BOUNDS", "path traversal is not allowed");
  }
  const lower = rawPath.toLowerCase();
  if (!RIG_EXTENSIONS.some((extension) => lower.endsWith(extension))) {
    return failure("INVALID_INPUT", "rig path must end with .json, .rig.json, or .pxsrig");
  }
  let realWorkspaceRoot;
  try {
    realWorkspaceRoot = realpathSync(workspaceRoot);
  } catch {
    return failure("NOT_FOUND", "workspace root does not exist");
  }
  const lexicalRoot = resolve(workspaceRoot);
  const candidate = isAbsolute(rawPath) ? resolve(rawPath) : resolve(lexicalRoot, rawPath);
  if (!existsSync(candidate)) {
    return failure("NOT_FOUND", "rig file not found");
  }
  let realTarget;
  try {
    realTarget = realpathSync(candidate);
  } catch {
    return failure("NOT_FOUND", "rig file not found");
  }
  if (!isWithin(realWorkspaceRoot, realTarget)) {
    const lexicalInside = isWithin(realWorkspaceRoot, candidate) || isWithin(lexicalRoot, candidate);
    return failure(
      lexicalInside ? "SYMLINK_ESCAPE" : "OUT_OF_BOUNDS",
      lexicalInside ? "rig path symlink escapes the workspace root" : "rig path escapes the workspace root"
    );
  }
  return parseRigFile(realTarget, { kind: "path", id: rawPath, path: rawPath });
}
function loadRigSource(input2 = {}) {
  const { path: rawPath, rigId: rawRigId } = input2;
  if (rawPath !== void 0 && typeof rawPath !== "string") {
    return failure("INVALID_INPUT", "path must be a string");
  }
  if (rawRigId !== void 0 && typeof rawRigId !== "string") {
    return failure("INVALID_INPUT", "rigId must be a string");
  }
  const hasPath = rawPath !== void 0;
  const hasRigId = rawRigId !== void 0;
  if (hasPath && rawPath.trim().length === 0) {
    return failure("INVALID_INPUT", "path must not be empty");
  }
  if (hasRigId && rawRigId.trim().length === 0) {
    return failure("INVALID_INPUT", "rigId must not be empty");
  }
  if (hasPath && hasRigId) {
    return failure("INVALID_INPUT", "provide either path or rigId, not both");
  }
  const pluginRoot = input2.pluginRoot ? resolve(input2.pluginRoot) : DEFAULT_PLUGIN_ROOT;
  if (hasPath) {
    const workspaceRoot = input2.workspaceRoot ? resolve(input2.workspaceRoot) : process.cwd();
    return loadWorkspacePath(rawPath, workspaceRoot);
  }
  return loadBuiltin(hasRigId ? rawRigId : DEFAULT_RIG_ID, pluginRoot);
}
function validateRigSourcePath(rawPath, workspaceRoot) {
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
    return failure("INVALID_INPUT", "path must not contain control characters");
  }
  if (hasTraversalSegment(rawPath)) {
    return failure("OUT_OF_BOUNDS", "path traversal is not allowed");
  }
  const realWorkspaceRoot = realpathSync(workspaceRoot);
  const lexicalRoot = resolve(workspaceRoot);
  const candidate = isAbsolute(rawPath) ? resolve(rawPath) : resolve(lexicalRoot, rawPath);
  let realTarget = null;
  try {
    realTarget = realpathSync(candidate);
  } catch {
    realTarget = null;
  }
  const lexicalInside = isWithin(realWorkspaceRoot, candidate) || isWithin(lexicalRoot, candidate);
  if (realTarget === null) {
    if (!lexicalInside) return failure("OUT_OF_BOUNDS", "path escapes the workspace root");
    return null;
  }
  if (!isWithin(realWorkspaceRoot, realTarget)) {
    return failure(
      lexicalInside ? "SYMLINK_ESCAPE" : "OUT_OF_BOUNDS",
      lexicalInside ? "path symlink escapes the workspace root" : "path escapes the workspace root"
    );
  }
  return null;
}

// packages/mcp-studio/src/tools.ts
var RIG_SCAN_EXTENSIONS = [".json", ".rig.json", ".pxsrig"];
var DEFAULT_WORKSPACE_SCAN_DIRS = [".pxs-gen", "public/rigs", "packages/workspace/rigs"];
var MAX_SCAN_DEPTH = 4;
var MAX_WORKSPACE_RIGS = 50;
var MAX_SCAN_ENTRIES = 5e3;
var MAX_SCAN_DIRS = 200;
var MAX_SCAN_FILES = 200;
var MAX_SCAN_BYTES = 50 * 1024 * 1024;
var MAX_IDENTIFIER_CHARS = 80;
var MAX_PATH_CHARS = 200;
var MAX_STRUCTURED_PATH_CHARS = 4096;
var MAX_ACTION_NAMES = 24;
var MAX_ACTION_NAME_CHARS = 48;
var RIG_SOURCE_INPUT_SCHEMA = {
  type: "object",
  properties: {
    path: {
      type: "string",
      description: "Workspace-relative path to a pxs-rig-character/1 rig file (.json, .rig.json, or .pxsrig)."
    },
    rigId: {
      type: "string",
      description: "Built-in demo rig id from packages/viewer/assets/rigs-manifest.json."
    }
  },
  additionalProperties: false
};
var STUDIO_META = {
  ui: { resourceUri: UI_RESOURCE_URIS.studio },
  "com.google.antigravity/ui": {
    entrypoints: [
      { type: "aux_pane", title: "PXS Studio" },
      { type: "global", title: "PXS Studio" }
    ]
  }
};
var FILE_VIEWER_META = {
  ui: { resourceUri: UI_RESOURCE_URIS.fileViewer },
  "com.google.antigravity/ui": {
    entrypoints: [{ type: "file", title: "PXS-Rig Viewer", extensions: [".pxsrig"] }]
  }
};
var TOOLS = [
  {
    name: "pxs_preview_rig",
    description: "Preview a PXS-Rig pixel character inline in chat with live Canvas 2D animation. Accepts a workspace rig path (.json, .rig.json, .pxsrig) or a built-in demo rigId (default side_chibi_64_mvp). Returns a concise text summary and lightweight structured metadata; the preview card fetches the full rig via pxs_read_rig.",
    inputSchema: RIG_SOURCE_INPUT_SCHEMA,
    _meta: { ui: { resourceUri: UI_RESOURCE_URIS.previewCard } }
  },
  {
    name: "pxs_read_rig",
    description: "App-only helper that reads and validates a pxs-rig-character/1 rig bundle from a workspace path (.json, .rig.json, .pxsrig) or a built-in demo rigId. Returns a concise text summary; UI-capable peers (negotiated io.modelcontextprotocol/ui) also receive the full rig JSON in structuredContent.rig, while non-UI peers receive only the summary and lightweight metadata.",
    inputSchema: RIG_SOURCE_INPUT_SCHEMA,
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "pxs_open_studio",
    description: "Open PXS Studio in the side panel (aux_pane) or full page (global) to browse built-in demo rigs and workspace rigs with live Canvas 2D playback.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Optional workspace-relative rig file path to focus." },
        dir: { type: "string", description: "Optional workspace-relative directory to scan for rigs." }
      },
      additionalProperties: false
    },
    _meta: STUDIO_META
  },
  {
    name: "pxs_view_rig_file",
    description: "Open a .pxsrig character rig file in the PXS-Rig Viewer.",
    inputSchema: {
      type: "object",
      properties: {
        file: {
          type: "object",
          properties: {
            name: { type: "string" },
            resourceUri: { type: "string" }
          },
          required: ["name", "resourceUri"],
          additionalProperties: false
        }
      },
      additionalProperties: false
    },
    _meta: FILE_VIEWER_META
  },
  {
    name: "pxs_list_rigs",
    description: "App-only helper that lists built-in demo rigs and workspace rigs (optionally scanning a workspace-relative dir) for the studio library.",
    inputSchema: {
      type: "object",
      properties: {
        dir: { type: "string", description: "Optional workspace-relative directory to scan for rigs." }
      },
      additionalProperties: false
    },
    _meta: { ui: { visibility: ["app"] } }
  }
];
function textResult(text, structuredContent) {
  return { content: [{ type: "text", text }], structuredContent };
}
function errorResult(code, message) {
  return {
    isError: true,
    content: [{ type: "text", text: `ERROR ${code}: ${message}` }],
    structuredContent: { error: { code, message } }
  };
}
function asArgs(raw) {
  if (raw === void 0 || raw === null) return {};
  if (typeof raw !== "object" || Array.isArray(raw)) return null;
  return raw;
}
function rejectUnknownArgs(args, allowed) {
  const unknown = Object.keys(args).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    return errorResult("INVALID_INPUT", `unexpected argument "${unknown[0]}"`);
  }
  return null;
}
function validateStringArgs(args, keys) {
  for (const key of keys) {
    if (args[key] !== void 0 && typeof args[key] !== "string") {
      return errorResult("INVALID_INPUT", `${key} must be a string`);
    }
  }
  return null;
}
function boundText(value, maxChars) {
  const raw = typeof value === "string" ? value : String(value ?? "");
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxChars - 3))}...`;
}
function boundIdentifier(value) {
  return boundText(value, MAX_IDENTIFIER_CHARS);
}
function boundPath(value) {
  return boundText(value, MAX_PATH_CHARS);
}
function exactPath(value) {
  const raw = typeof value === "string" ? value : String(value ?? "");
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]+/g, "");
  return cleaned.length <= MAX_STRUCTURED_PATH_CHARS ? cleaned : cleaned.slice(0, MAX_STRUCTURED_PATH_CHARS);
}
function boundSource(source) {
  return {
    kind: source.kind,
    id: boundIdentifier(source.id),
    ...source.path !== void 0 ? { path: exactPath(source.path) } : {},
    ...source.label !== void 0 ? { label: boundIdentifier(source.label) } : {}
  };
}
function summarizeActions(rig) {
  const keys = rig.actions && typeof rig.actions === "object" ? Object.keys(rig.actions) : [];
  return {
    names: keys.slice(0, MAX_ACTION_NAMES).map((name) => boundText(name, MAX_ACTION_NAME_CHARS)),
    total: keys.length
  };
}
function sanitizeViewport(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const viewport = raw;
  const out = {};
  for (const key of ["width", "height", "baseOffsetY"]) {
    const value = viewport[key];
    if (typeof value === "number" && Number.isFinite(value)) out[key] = value;
  }
  return Object.keys(out).length > 0 ? out : null;
}
function summarizeRig(rig, loaded) {
  const { names, total } = summarizeActions(rig);
  const viewport = rig.viewport && typeof rig.viewport === "object" && !Array.isArray(rig.viewport) ? rig.viewport : {};
  const width = typeof viewport.width === "number" && Number.isFinite(viewport.width) ? viewport.width : "?";
  const height = typeof viewport.height === "number" && Number.isFinite(viewport.height) ? viewport.height : "?";
  const actionList = names.length > 0 ? names.join(", ") + (total > names.length ? `, ... (+${total - names.length} more)` : "") : "none";
  const lines = [
    `PXS-Rig: ${boundIdentifier(loaded.source.id)} (${loaded.schemaVersion})`,
    `Source: ${loaded.source.kind}${loaded.source.kind === "path" ? ` (${boundPath(loaded.source.path ?? loaded.source.id)})` : ` (${boundIdentifier(loaded.source.id)})`}`,
    `Profile: ${boundText(typeof rig.profile === "string" ? rig.profile : "unknown", MAX_IDENTIFIER_CHARS)} | Cell: ${typeof rig.cell === "number" && Number.isFinite(rig.cell) ? rig.cell : "unknown"} | Viewport: ${width}x${height}`,
    `Actions (${total}): ${actionList}`,
    `Bytes: ${loaded.bytes}`
  ];
  if (loaded.source.label) lines.push(`Label: ${boundIdentifier(loaded.source.label)}`);
  return lines.join("\n");
}
function loadRigArgs(args, ctx) {
  return loadRigSource({
    ...args.path !== void 0 ? { path: args.path } : {},
    ...args.rigId !== void 0 ? { rigId: args.rigId } : {},
    workspaceRoot: ctx.workspaceRoot,
    pluginRoot: ctx.pluginRoot
  });
}
function callPreviewRig(args, ctx) {
  const invalid = rejectUnknownArgs(args, ["path", "rigId"]);
  if (invalid) return invalid;
  const typeError = validateStringArgs(args, ["path", "rigId"]);
  if (typeError) return typeError;
  const loaded = loadRigArgs(args, ctx);
  if (!loaded.ok) return errorResult(loaded.code, loaded.message);
  const { rig } = loaded;
  const { names, total } = summarizeActions(rig);
  return textResult(summarizeRig(rig, loaded), {
    rigId: boundIdentifier(loaded.source.id),
    schemaVersion: loaded.schemaVersion,
    profile: typeof rig.profile === "string" ? boundIdentifier(rig.profile) : null,
    cell: typeof rig.cell === "number" && Number.isFinite(rig.cell) ? rig.cell : null,
    viewport: sanitizeViewport(rig.viewport),
    actions: names,
    actionCount: total,
    bytes: loaded.bytes,
    source: boundSource(loaded.source),
    resourceUri: UI_RESOURCE_URIS.previewCard,
    defaultRigId: DEFAULT_RIG_ID
  });
}
function callReadRig(args, ctx) {
  const invalid = rejectUnknownArgs(args, ["path", "rigId"]);
  if (invalid) return invalid;
  const typeError = validateStringArgs(args, ["path", "rigId"]);
  if (typeError) return typeError;
  const loaded = loadRigArgs(args, ctx);
  if (!loaded.ok) return errorResult(loaded.code, loaded.message);
  const includeRig = ctx.uiCapable === true;
  const summary = includeRig ? `${summarizeRig(loaded.rig, loaded)}
Full rig JSON is in structuredContent.rig.` : `${summarizeRig(loaded.rig, loaded)}
Full rig JSON is omitted for non-UI peers.`;
  return textResult(summary, {
    id: boundIdentifier(loaded.source.id),
    schemaVersion: loaded.schemaVersion,
    bytes: loaded.bytes,
    source: boundSource(loaded.source),
    ...includeRig ? { rig: loaded.rig } : {}
  });
}
function isWithin2(root, candidate) {
  const rel = relative2(root, candidate);
  return rel === "" || !rel.startsWith("..") && !isAbsolute2(rel);
}
function sourceFailure(code, message) {
  return { ok: false, code, message };
}
function validateStudioArg(value, key, workspaceRoot) {
  if (typeof value !== "string" || value.trim().length === 0) {
    return errorResult("INVALID_INPUT", `${key} must be a non-empty string`);
  }
  let failure2;
  try {
    failure2 = validateRigSourcePath(value, workspaceRoot);
  } catch {
    return errorResult("NOT_FOUND", "workspace root does not exist");
  }
  return failure2 ? errorResult(failure2.code, `${key}: ${failure2.message}`) : null;
}
function listBuiltinRigs(pluginRoot) {
  const manifestPath = join3(resolve2(pluginRoot), "packages", "viewer", "assets", "rigs-manifest.json");
  let manifest;
  try {
    manifest = JSON.parse(readFileSync3(manifestPath, "utf8"));
  } catch {
    return [];
  }
  if (manifest === null || typeof manifest !== "object" || Array.isArray(manifest)) return [];
  const manifestObject = manifest;
  if (manifestObject.schemaVersion !== RIGS_MANIFEST_SCHEMA || !Array.isArray(manifestObject.rigs)) return [];
  const rigs = [];
  for (const entry of manifestObject.rigs) {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) continue;
    const candidate = entry;
    if (typeof candidate.id !== "string" || candidate.id.length === 0) continue;
    rigs.push({
      id: boundIdentifier(candidate.id),
      label: boundIdentifier(typeof candidate.label === "string" ? candidate.label : candidate.id),
      ...typeof candidate.profile === "string" ? { profile: boundIdentifier(candidate.profile) } : {},
      ...candidate.default === true ? { default: true } : {}
    });
  }
  return rigs;
}
function resolveWorkspaceDir(rawDir, workspaceRoot) {
  let realRoot;
  try {
    realRoot = realpathSync2(workspaceRoot);
  } catch {
    return sourceFailure("NOT_FOUND", "workspace root does not exist");
  }
  const lexicalRoot = resolve2(workspaceRoot);
  const lexical = isAbsolute2(rawDir) ? resolve2(rawDir) : resolve2(lexicalRoot, rawDir);
  if (!existsSync2(lexical)) {
    return sourceFailure("NOT_FOUND", "workspace rig directory not found");
  }
  let stat;
  try {
    stat = statSync2(lexical);
  } catch {
    return sourceFailure("NOT_FOUND", "workspace rig directory not found");
  }
  if (!stat.isDirectory()) {
    return sourceFailure("INVALID_INPUT", "dir must be a directory");
  }
  let realDir;
  try {
    realDir = realpathSync2(lexical);
  } catch {
    return sourceFailure("NOT_FOUND", "workspace rig directory not found");
  }
  if (!isWithin2(realRoot, realDir)) {
    const lexicalInside = isWithin2(realRoot, lexical) || isWithin2(lexicalRoot, lexical);
    return sourceFailure(
      lexicalInside ? "SYMLINK_ESCAPE" : "OUT_OF_BOUNDS",
      lexicalInside ? "dir symlink escapes the workspace root" : "dir escapes the workspace root"
    );
  }
  return { ok: true, root: realRoot, dir: realDir };
}
function scanWorkspaceRigs(scan, workspaceRoot, options = {}) {
  const rigs = [];
  const budget = options.budget || { entries: 0, dirs: 0, files: 0, bytes: 0 };
  const includePxsGen = options.includePxsGen === true;
  const pending = [{ dir: scan.dir, depth: 0 }];
  let capped = false;
  while (pending.length > 0 && rigs.length < MAX_WORKSPACE_RIGS && !capped) {
    if (budget.dirs >= MAX_SCAN_DIRS) break;
    const current = pending.pop();
    budget.dirs++;
    let entries;
    try {
      entries = readdirSync(current.dir, { withFileTypes: true });
    } catch {
      continue;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (rigs.length >= MAX_WORKSPACE_RIGS) break;
      if (budget.entries >= MAX_SCAN_ENTRIES) {
        capped = true;
        break;
      }
      budget.entries++;
      const keepPxsGen = includePxsGen && entry.name === ".pxs-gen";
      if (!keepPxsGen && (entry.name.startsWith(".") || entry.name === "node_modules")) continue;
      const full = join3(current.dir, entry.name);
      if (entry.isDirectory()) {
        if (current.depth < MAX_SCAN_DEPTH) pending.push({ dir: full, depth: current.depth + 1 });
        continue;
      }
      if (!entry.isFile() && !entry.isSymbolicLink()) continue;
      const lower = entry.name.toLowerCase();
      if (!RIG_SCAN_EXTENSIONS.some((extension) => lower.endsWith(extension))) continue;
      const relPath = relative2(scan.root, full);
      if (relPath.length === 0 || relPath.startsWith("..") || isAbsolute2(relPath)) continue;
      if (budget.files >= MAX_SCAN_FILES) {
        capped = true;
        break;
      }
      let fileSize;
      try {
        fileSize = statSync2(full).size;
      } catch {
        continue;
      }
      if (fileSize > MAX_RIG_BYTES) continue;
      if (budget.bytes + fileSize > MAX_SCAN_BYTES) {
        capped = true;
        break;
      }
      budget.files++;
      budget.bytes += fileSize;
      const loaded = loadRigSource({ path: relPath, workspaceRoot });
      if (!loaded.ok) continue;
      rigs.push({
        id: boundIdentifier(loaded.source.id),
        path: exactPath(relPath),
        schemaVersion: loaded.schemaVersion,
        bytes: loaded.bytes,
        ...loaded.source.label ? { label: boundIdentifier(loaded.source.label) } : {}
      });
    }
  }
  rigs.sort((a, b) => a.path.localeCompare(b.path));
  return rigs;
}
function summarizeWorkspaceRig(loaded, path) {
  return {
    id: boundIdentifier(loaded.source.id),
    path: exactPath(path),
    schemaVersion: loaded.schemaVersion,
    bytes: loaded.bytes
  };
}
function scanDefaultWorkspaceRigs(workspaceRoot) {
  const rigs = [];
  const seenPaths = /* @__PURE__ */ new Set();
  const seenDirs = /* @__PURE__ */ new Set();
  const budget = { entries: 0, dirs: 0, files: 0, bytes: 0 };
  for (const relDir of DEFAULT_WORKSPACE_SCAN_DIRS) {
    let resolved;
    try {
      resolved = resolveWorkspaceDir(relDir, workspaceRoot);
    } catch {
      continue;
    }
    if (!resolved.ok || seenDirs.has(resolved.dir)) continue;
    seenDirs.add(resolved.dir);
    for (const rig of scanWorkspaceRigs({ root: resolved.root, dir: resolved.dir }, workspaceRoot, { budget })) {
      if (seenPaths.has(rig.path)) continue;
      seenPaths.add(rig.path);
      rigs.push(rig);
      if (rigs.length >= MAX_WORKSPACE_RIGS) break;
    }
  }
  rigs.sort((a, b) => a.path.localeCompare(b.path));
  return rigs;
}
function callOpenStudio(args, ctx) {
  const invalid = rejectUnknownArgs(args, ["path", "dir"]);
  if (invalid) return invalid;
  const typeError = validateStringArgs(args, ["path", "dir"]);
  if (typeError) return typeError;
  let focus = null;
  if (typeof args.path === "string") {
    const err = validateStudioArg(args.path, "path", ctx.workspaceRoot);
    if (err) return err;
    const loaded = loadRigSource({ path: args.path, workspaceRoot: ctx.workspaceRoot });
    if (!loaded.ok) return errorResult(loaded.code, loaded.message);
    focus = summarizeWorkspaceRig(loaded, args.path);
  }
  let workspaceRigs = [];
  const explicitDir = typeof args.dir === "string";
  if (explicitDir) {
    const err = validateStudioArg(args.dir, "dir", ctx.workspaceRoot);
    if (err) return err;
    const resolved = resolveWorkspaceDir(args.dir, ctx.workspaceRoot);
    if (!resolved.ok) return errorResult(resolved.code, resolved.message);
    workspaceRigs = scanWorkspaceRigs({ root: resolved.root, dir: resolved.dir }, ctx.workspaceRoot, { includePxsGen: true });
  } else {
    workspaceRigs = scanDefaultWorkspaceRigs(ctx.workspaceRoot);
  }
  if (focus) {
    const focused = focus;
    workspaceRigs = [focused, ...workspaceRigs.filter((rig) => rig.path !== focused.path)];
  }
  const builtinRigs = listBuiltinRigs(ctx.pluginRoot);
  const builtinShown = builtinRigs.slice(0, 12).map((rig) => rig.id).join(", ") || "none";
  const lines = [
    "PXS Studio is ready in the side panel (aux_pane) and full page (global).",
    `Resource: ${UI_RESOURCE_URIS.studio}`,
    `Built-in demo rigs (${builtinRigs.length}): ${builtinShown}${builtinRigs.length > 12 ? ", ..." : ""} (default ${DEFAULT_RIG_ID}).`
  ];
  if (focus) lines.push(`Focused rig: ${boundPath(focus.path)}`);
  if (explicitDir) {
    lines.push(`Workspace rig directory: ${boundPath(args.dir)} (${workspaceRigs.length} rig(s))`);
  } else {
    lines.push(`Workspace rigs auto-scanned from ${DEFAULT_WORKSPACE_SCAN_DIRS.join(", ")} (${workspaceRigs.length} rig(s)).`);
  }
  if (workspaceRigs.length > 0) {
    const shown = workspaceRigs.slice(0, 12).map((rig) => boundPath(rig.path)).join(", ");
    lines.push(`Workspace rigs: ${shown}${workspaceRigs.length > 12 ? ", ..." : ""}`);
  }
  return textResult(lines.join("\n"), {
    resourceUri: UI_RESOURCE_URIS.studio,
    entrypoints: ["aux_pane", "global"],
    builtinRigs,
    workspaceRigs,
    ...focus ? { focus } : {},
    ...typeof args.path === "string" ? { path: exactPath(args.path) } : {},
    ...typeof args.dir === "string" ? { dir: exactPath(args.dir) } : {}
  });
}
function callListRigs(args, ctx) {
  const invalid = rejectUnknownArgs(args, ["dir"]);
  if (invalid) return invalid;
  const typeError = validateStringArgs(args, ["dir"]);
  if (typeError) return typeError;
  let workspaceRigs = [];
  const explicitDir = typeof args.dir === "string";
  if (explicitDir) {
    const err = validateStudioArg(args.dir, "dir", ctx.workspaceRoot);
    if (err) return err;
    const resolved = resolveWorkspaceDir(args.dir, ctx.workspaceRoot);
    if (!resolved.ok) return errorResult(resolved.code, resolved.message);
    workspaceRigs = scanWorkspaceRigs({ root: resolved.root, dir: resolved.dir }, ctx.workspaceRoot, { includePxsGen: true });
  } else {
    workspaceRigs = scanDefaultWorkspaceRigs(ctx.workspaceRoot);
  }
  const builtinRigs = listBuiltinRigs(ctx.pluginRoot);
  const builtinShown = builtinRigs.slice(0, 12).map((rig) => rig.id).join(", ") || "none";
  const lines = [
    `Built-in demo rigs (${builtinRigs.length}): ${builtinShown}${builtinRigs.length > 12 ? ", ..." : ""}.`,
    explicitDir ? `Workspace rigs (${workspaceRigs.length}) in ${boundPath(args.dir)}.` : `Workspace rigs (${workspaceRigs.length}) auto-scanned from ${DEFAULT_WORKSPACE_SCAN_DIRS.join(", ")}.`
  ];
  return textResult(lines.join("\n"), {
    builtinRigs,
    workspaceRigs,
    ...typeof args.dir === "string" ? { dir: exactPath(args.dir) } : {}
  });
}
function callViewRigFile(args) {
  const invalid = rejectUnknownArgs(args, ["file"]);
  if (invalid) return invalid;
  let file = null;
  if (args.file !== void 0) {
    if (typeof args.file !== "object" || args.file === null || Array.isArray(args.file)) {
      return errorResult("INVALID_INPUT", "file must be an object with name and resourceUri");
    }
    const raw = args.file;
    if (typeof raw.name !== "string" || raw.name.length === 0 || typeof raw.resourceUri !== "string" || raw.resourceUri.length === 0) {
      return errorResult("INVALID_INPUT", "file must include string name and resourceUri");
    }
    if (/[\u0000-\u001f\u007f]/.test(raw.resourceUri)) {
      return errorResult("INVALID_INPUT", "file.resourceUri must not contain control characters");
    }
    file = { name: boundPath(raw.name), resourceUri: exactPath(raw.resourceUri) };
  }
  const text = file ? `PXS-Rig Viewer is ready for ${file.name} (${RIG_SCHEMA}).` : `PXS-Rig Viewer is ready. Open a .pxsrig file to inspect it.`;
  return textResult(text, {
    resourceUri: UI_RESOURCE_URIS.fileViewer,
    ...file ? { file } : {}
  });
}
function callTool(name, rawArgs, ctx) {
  const args = asArgs(rawArgs);
  if (args === null) return errorResult("INVALID_INPUT", "tool arguments must be an object");
  switch (name) {
    case "pxs_preview_rig":
      return callPreviewRig(args, ctx);
    case "pxs_read_rig":
      return callReadRig(args, ctx);
    case "pxs_open_studio":
      return callOpenStudio(args, ctx);
    case "pxs_list_rigs":
      return callListRigs(args, ctx);
    case "pxs_view_rig_file":
      return callViewRigFile(args);
    default:
      return null;
  }
}

// packages/mcp-studio/src/server.ts
var PLUGIN_ROOT = resolve3(dirname3(fileURLToPath3(import.meta.url)), "..");
var SERVER_NAME = "pxs-mcp-studio";
var LATEST_PROTOCOL_VERSION = "2025-11-25";
var SUPPORTED_PROTOCOL_VERSIONS = [LATEST_PROTOCOL_VERSION, "2025-06-18", "2025-03-26", "2024-11-05", "2024-10-07"];
var UI_EXTENSION = "io.modelcontextprotocol/ui";
var peerUiCapable = false;
function objectOrEmpty(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function send(message) {
  process.stdout.write(`${JSON.stringify(message)}
`);
}
function sendResult(id, result) {
  send({ jsonrpc: "2.0", id, result });
}
function sendError(id, code, message) {
  send({ jsonrpc: "2.0", id, error: { code, message } });
}
function negotiateProtocolVersion(requested) {
  if (typeof requested === "string" && SUPPORTED_PROTOCOL_VERSIONS.includes(requested)) {
    return requested;
  }
  return LATEST_PROTOCOL_VERSION;
}
function handleInitialize(params) {
  const requestParams = objectOrEmpty(params);
  const capabilities = objectOrEmpty(requestParams.capabilities);
  const extensions = objectOrEmpty(capabilities.extensions);
  const hasUiExtension = extensions[UI_EXTENSION] !== void 0;
  peerUiCapable = hasUiExtension;
  const serverCapabilities = {
    tools: { listChanged: false },
    resources: { subscribe: false, listChanged: false }
  };
  if (hasUiExtension) {
    serverCapabilities.extensions = {
      [UI_EXTENSION]: { mimeTypes: [UI_RESOURCE_MIME] }
    };
  }
  return {
    protocolVersion: negotiateProtocolVersion(requestParams.protocolVersion),
    capabilities: serverCapabilities,
    serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
    instructions: "PXS-Rig tools: pxs_preview_rig previews a rig inline in chat, pxs_open_studio opens the side panel or full-page studio, pxs_view_rig_file opens a .pxsrig file in the PXS-Rig viewer, pxs_read_rig (app-only) fetches the rig JSON for UI peers, and pxs_list_rigs (app-only) lists built-in and workspace rigs."
  };
}
function handleToolsCall(params) {
  const request = objectOrEmpty(params);
  if (typeof request.name !== "string") {
    return { error: { code: -32602, message: "Invalid params: tools/call requires a string tool name" } };
  }
  const result = callTool(request.name, request.arguments, {
    workspaceRoot: process.cwd(),
    pluginRoot: PLUGIN_ROOT,
    uiCapable: peerUiCapable
  });
  if (result === null) {
    return { error: { code: -32602, message: `Unknown tool: ${request.name}` } };
  }
  return { result };
}
function handleResourcesRead(params) {
  const request = objectOrEmpty(params);
  if (typeof request.uri !== "string") {
    return { error: { code: -32602, message: "Invalid params: resources/read requires a string uri" } };
  }
  const result = readUiResource(request.uri);
  if (result === void 0) {
    return { error: { code: -32002, message: `Resource not found: ${request.uri}` } };
  }
  return { result };
}
function handleRequest(method, params) {
  switch (method) {
    case "initialize":
      return { result: handleInitialize(params) };
    case "ping":
      return { result: {} };
    case "tools/list":
      return { result: { tools: TOOLS } };
    case "tools/call":
      return handleToolsCall(params);
    case "resources/list":
      return { result: { resources: listUiResources() } };
    case "resources/read":
      return handleResourcesRead(params);
    default:
      return { error: { code: -32601, message: `Method not found: ${method}` } };
  }
}
function handleLine(line) {
  const trimmed = line.trim();
  if (trimmed.length === 0) return;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    sendError(null, -32700, "Parse error");
    return;
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    sendError(null, -32600, "Invalid Request");
    return;
  }
  const message = parsed;
  if (message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    sendError(typeof message.id === "number" || typeof message.id === "string" ? message.id : null, -32600, "Invalid Request");
    return;
  }
  if (message.id === void 0 || message.id === null) {
    return;
  }
  const id = typeof message.id === "number" || typeof message.id === "string" ? message.id : null;
  try {
    const outcome = handleRequest(message.method, message.params);
    if (outcome.error) {
      sendError(id, outcome.error.code, outcome.error.message);
    } else {
      sendResult(id, outcome.result);
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    sendError(id, -32603, `Internal error: ${detail}`);
  }
}
var input = createInterface({ input: process.stdin, crlfDelay: Infinity });
input.on("line", handleLine);
