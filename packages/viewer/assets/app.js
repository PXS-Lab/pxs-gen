// NB3-Rig Slim Dark Studio Viewer (browser-only, zero framework dependencies).
// Composes indexed base strips + two-layer hair + socketed gear with palette LUTs,
// outline pass, nearest-neighbor rotation, mirror and an interactive Slot Editor.

const PALETTES = ['original', 'ember', 'frost', 'forest'];
const PALETTE_COPY = {
  original: 'base palette',
  ember: 'copper + crimson',
  frost: 'arctic steel + ice',
  forest: 'moss + brass',
};
const ZOOMS = [6, 8, 10];
const ACTION_TITLES = { walk: 'Walk cycle', attack: 'Attack arc' };
const SLOT_IDS = ['weapon', 'headgear', 'hair_top'];
const SLOT_SOCKET = { weapon: 'hand_R', headgear: 'head_top', hair_top: 'head_top' };
const SLOT_SCHEMA = 'pxs-slot-overrides/1';
const AXIS_LIMIT = 32;

const byId = (id) => document.getElementById(id);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

function basenameBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function emptyOverrides() {
  return { schemaVersion: SLOT_SCHEMA, slots: {} };
}

function compactOverrides(source) {
  const out = { schemaVersion: SLOT_SCHEMA, slots: {} };
  const slots = source?.slots;
  if (!slots || typeof slots !== 'object') return out;
  for (const slotId of SLOT_IDS) {
    const slot = slots[slotId];
    if (!slot || typeof slot !== 'object') continue;
    const clean = {};
    if (slot.all && typeof slot.all === 'object') {
      const all = {};
      if (slot.all.offset) {
        const o = {};
        if (slot.all.offset.x) o.x = slot.all.offset.x;
        if (slot.all.offset.y) o.y = slot.all.offset.y;
        if (Object.keys(o).length) all.offset = o;
      }
      if (slot.all.anchor && typeof slot.all.anchor === 'object') all.anchor = { ...slot.all.anchor };
      if (slot.all.rotationDeg) all.rotationDeg = slot.all.rotationDeg;
      if (slot.all.layer) all.layer = slot.all.layer;
      if (slot.all.scale !== undefined && slot.all.scale !== 1) all.scale = slot.all.scale;
      if (Object.keys(all).length) clean.all = all;
    }
    if (slot.frames && typeof slot.frames === 'object') {
      const frames = {};
      for (const [actionId, perFrame] of Object.entries(slot.frames)) {
        if (!perFrame || typeof perFrame !== 'object') continue;
        const cleanFrames = {};
        for (const [frameKey, frame] of Object.entries(perFrame)) {
          if (!frame || typeof frame !== 'object') continue;
          const f = {};
          if (frame.dx) f.dx = frame.dx;
          if (frame.dy) f.dy = frame.dy;
          if (frame.angleDeg) f.angleDeg = frame.angleDeg;
          if (frame.layer) f.layer = frame.layer;
          if (Object.keys(f).length) cleanFrames[frameKey] = f;
        }
        if (Object.keys(cleanFrames).length) frames[actionId] = cleanFrames;
      }
      if (Object.keys(frames).length) clean.frames = frames;
    }
    if (Object.keys(clean).length) out.slots[slotId] = clean;
  }
  return out;
}

export async function startStudio() {
  const statusLine = byId('status-line');
  let bundle;
  try {
    const response = await fetch('./assets/mvp-data.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    bundle = await response.json();
  } catch (error) {
    statusLine.textContent = `Rig data unavailable: ${error instanceof Error ? error.message : String(error)}`;
    statusLine.classList.add('error');
    return;
  }

  const vp = bundle.viewport;
  const cell = bundle.cell;
  const indexPathCache = new Map();
  const renderCache = new Map();
  const layerRenderCache = new Map();

  const spriteIndices = (sprite) => {
    let bytes = indexPathCache.get(sprite);
    if (!bytes) {
      bytes = basenameBytes(sprite.indices);
      indexPathCache.set(sprite, bytes);
    }
    return bytes;
  };

  const renderSprite = (sprite, preset) => {
    let presets = renderCache.get(sprite);
    if (!presets) {
      presets = new Map();
      renderCache.set(sprite, presets);
    }
    if (presets.has(preset)) return presets.get(preset);
    const colors = sprite.luts[preset] ?? sprite.palette;
    const indices = spriteIndices(sprite);
    const rgba = new Uint8Array(sprite.width * sprite.height * 4);
    for (let i = 0; i < indices.length; i += 1) {
      const idx = indices[i];
      if (idx === sprite.transparentIndex || idx >= colors.length) continue;
      const c = colors[idx];
      rgba[i * 4] = c[0];
      rgba[i * 4 + 1] = c[1];
      rgba[i * 4 + 2] = c[2];
      rgba[i * 4 + 3] = 255;
    }
    const rendered = { width: sprite.width, height: sprite.height, rgba };
    presets.set(preset, rendered);
    return rendered;
  };

  const renderHairLayer = (layer, strip, preset) => {
    let presets = layerRenderCache.get(layer);
    if (!presets) {
      presets = new Map();
      layerRenderCache.set(layer, presets);
    }
    if (presets.has(preset)) return presets.get(preset);
    const colors = strip.luts[preset] ?? strip.palette;
    const indices = basenameBytes(layer.indices);
    const rgba = new Uint8Array(layer.width * layer.height * 4);
    for (let i = 0; i < indices.length; i += 1) {
      const idx = indices[i];
      if (idx === layer.transparentIndex || idx >= colors.length) continue;
      const c = colors[idx];
      rgba[i * 4] = c[0];
      rgba[i * 4 + 1] = c[1];
      rgba[i * 4 + 2] = c[2];
      rgba[i * 4 + 3] = 255;
    }
    const rendered = { width: layer.width, height: layer.height, rgba };
    presets.set(preset, rendered);
    return rendered;
  };

  const sliceFrame = (strip, index) => {
    const rgba = new Uint8Array(cell * cell * 4);
    for (let y = 0; y < cell; y += 1) {
      const start = (y * strip.width + index * cell) * 4;
      rgba.set(strip.rgba.subarray(start, start + cell * 4), y * cell * 4);
    }
    return { width: cell, height: cell, rgba };
  };

  const blit = (dest, src, dx, dy) => {
    for (let y = 0; y < src.height; y += 1) {
      const ty = dy + y;
      if (ty < 0 || ty >= dest.height) continue;
      for (let x = 0; x < src.width; x += 1) {
        const tx = dx + x;
        if (tx < 0 || tx >= dest.width) continue;
        const s = (y * src.width + x) * 4;
        if (src.rgba[s + 3] < 128) continue;
        dest.rgba.set(src.rgba.subarray(s, s + 4), (ty * dest.width + tx) * 4);
      }
    }
  };

  const resizeSpriteNearest = (sprite, width, height) => {
    const rgba = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      const sy = Math.min(sprite.height - 1, Math.floor(((y + 0.5) * sprite.height) / height));
      for (let x = 0; x < width; x += 1) {
        const sx = Math.min(sprite.width - 1, Math.floor(((x + 0.5) * sprite.width) / width));
        const s = (sy * sprite.width + sx) * 4;
        if (sprite.rgba[s + 3] < 128) continue;
        rgba.set(sprite.rgba.subarray(s, s + 4), (y * width + x) * 4);
      }
    }
    return { width, height, rgba };
  };

  const drawGear = (dest, gear, sprite, targetX, targetY, rotationDeg, anchorOverride, scale = 1) => {
    let usedSprite = sprite;
    let ax = anchorOverride?.x ?? gear.anchor.x;
    let ay = anchorOverride?.y ?? gear.anchor.y;
    if (scale !== 1) {
      usedSprite = resizeSpriteNearest(sprite, Math.max(1, Math.round(sprite.width * scale)), Math.max(1, Math.round(sprite.height * scale)));
      ax *= scale;
      ay *= scale;
    }
    const rad = (rotationDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const sw = usedSprite.width;
    const sh = usedSprite.height;
    const px = Math.floor(targetX);
    const py = Math.floor(targetY);
    const radius = Math.ceil(Math.hypot(Math.max(ax, sw - ax), Math.max(ay, sh - ay))) + 1;
    const x0 = Math.max(0, px - radius);
    const x1 = Math.min(dest.width - 1, px + radius);
    const y0 = Math.max(0, py - radius);
    const y1 = Math.min(dest.height - 1, py + radius);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const dx = x + 0.5 - targetX;
        const dy = y + 0.5 - targetY;
        const gx = ax + dx * cos + dy * sin;
        const gy = ay - dx * sin + dy * cos;
        const ix = Math.floor(gx);
        const iy = Math.floor(gy);
        if (ix < 0 || ix >= sw || iy < 0 || iy >= sh) continue;
        const s = (iy * sw + ix) * 4;
        if (usedSprite.rgba[s + 3] < 128) continue;
        dest.rgba.set(usedSprite.rgba.subarray(s, s + 4), (y * dest.width + x) * 4);
      }
    }
  };

  const applyOutline = (sprite) => {
    const { width: w, height: h, rgba: src } = sprite;
    const out = new Uint8Array(src);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const p = (y * w + x) * 4;
        if (src[p + 3] >= 128) continue;
        if (
          (x > 0 && src[p - 1] >= 128)
          || (x < w - 1 && src[p + 7] >= 128)
          || (y > 0 && src[p - w * 4 + 3] >= 128)
          || (y < h - 1 && src[p + w * 4 + 3] >= 128)
        ) {
          out[p] = 0; out[p + 1] = 0; out[p + 2] = 0; out[p + 3] = 255;
        }
      }
    }
    return { width: w, height: h, rgba: out };
  };

  const mirror = (sprite) => {
    const { width: w, height: h, rgba: src } = sprite;
    const out = new Uint8Array(src.length);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const s = (y * w + (w - 1 - x)) * 4;
        if (src[s + 3] < 128) continue;
        out.set(src.subarray(s, s + 4), (y * w + x) * 4);
      }
    }
    return { width: w, height: h, rgba: out };
  };

  const gearFor = (id) => (id ? (bundle.weapons[id] ?? bundle.hats[id]) : null);

  const state = {
    action: 'walk',
    frame: 0,
    playing: true,
    weapon: null,
    hat: null,
    palette: 'original',
    outline: false,
    flip: false,
    zoom: 8,
    tab: 'studio',
    slot: 'weapon',
    scope: 'all',
    crosshair: false,
    showHairTop: true,
    overrides: emptyOverrides(),
    baselineOverrides: emptyOverrides(),
    saveEnabled: false,
    apiStatus: 'read-only',
    apiError: '',
  };
  let composeVersion = 0;
  let editorControls = new Map();

  const params = new URLSearchParams(location.search);
  const actionIds = Object.keys(bundle.actions);
  if (actionIds.includes(params.get('action'))) state.action = params.get('action');
  if (params.get('weapon') && bundle.weapons[params.get('weapon')]) state.weapon = params.get('weapon');
  if (params.get('hat') && bundle.hats[params.get('hat')]) state.hat = params.get('hat');
  if (PALETTES.includes(params.get('palette'))) state.palette = params.get('palette');
  const zoomParam = Number(params.get('zoom'));
  if (ZOOMS.includes(zoomParam)) state.zoom = zoomParam;
  if (params.get('flip') === '1' || params.get('flip') === 'true') state.flip = true;
  if (params.get('outline') === '1' || params.get('outline') === 'true') state.outline = true;
  if (params.get('tab') === 'slots' || params.get('editor') === '1') state.tab = 'slots';
  if (SLOT_IDS.includes(params.get('slot'))) state.slot = params.get('slot');
  if (params.get('scope') === 'all' || params.get('scope') === 'frame') state.scope = params.get('scope');
  if (params.get('crosshair') === '1' || params.get('crosshair') === 'true') state.crosshair = true;
  if (params.get('hairtop') === '0' || params.get('hairtop') === 'false') state.showHairTop = false;

  const stageCanvas = byId('stage-canvas');
  const sheetCanvas = byId('sheet-canvas');
  const actionTabs = byId('action-tabs');
  const weaponList = byId('weapon-list');
  const hatList = byId('hat-list');
  const paletteList = byId('palette-list');
  const zoomList = byId('zoom-list');
  const timeline = byId('timeline');
  const playButton = byId('play-toggle');
  const stepButton = byId('step-btn');
  const flipButton = byId('flip-toggle');
  const outlineToggle = byId('outline-toggle');
  const downloadButton = byId('download-png');
  const actionTitle = byId('action-title');
  const actionMeta = byId('action-meta');
  const frameReadout = byId('frame-readout');
  const zoomCaption = byId('zoom-caption');
  const sheetMeta = byId('sheet-meta');
  const rigFootnote = byId('rig-footnote');
  const studioPanel = byId('studio-panel');
  const slotEditor = byId('slot-editor');
  const tabButtons = [...document.querySelectorAll('.side-tab')];
  const slotSelector = byId('slot-selector');
  const scopeSelector = byId('scope-selector');
  const slotControls = byId('slot-controls');
  const scopeNote = byId('scope-note');
  const crosshairToggle = byId('crosshair-toggle');
  const hairTopToggle = byId('hair-top-toggle');
  const slotHelp = byId('slot-help');
  const slotSave = byId('slot-save');
  const slotReset = byId('slot-reset');
  const slotCopy = byId('slot-copy');
  const slotDownload = byId('slot-download');
  const slotBadge = byId('slot-save-badge');

  let rafId = null;
  let lastTs = 0;
  let accumulator = 0;

  const currentAction = () => bundle.actions[state.action];
  const frameCount = () => currentAction().sockets.length;
  const currentSocket = (socketId) => currentAction().sockets[state.frame]?.sockets?.[socketId] ?? null;

  const settingsFor = (slotId, actionId = state.action, frameIndex = state.frame) => {
    const slot = state.overrides.slots?.[slotId];
    const all = slot?.all;
    const frame = slot?.frames?.[actionId]?.[String(frameIndex)];
    return { all, frame };
  };

  const resolveGear = (gear, slotId, socket, actionId = state.action, frameIndex = state.frame) => {
    const { all, frame } = settingsFor(slotId, actionId, frameIndex);
    const offsetX = gear.offset.x + (all?.offset?.x ?? 0) + (frame?.dx ?? 0);
    const offsetY = gear.offset.y + (all?.offset?.y ?? 0) + (frame?.dy ?? 0);
    const anchor = { x: all?.anchor?.x ?? gear.anchor.x, y: all?.anchor?.y ?? gear.anchor.y };
    const baseRotation = gear.rotateWithSocket ? socket.angleDeg - gear.defaultAxisDeg : 0;
    const rotationDeg = baseRotation + (all?.rotationDeg ?? 0) + (frame?.angleDeg ?? 0);
    const layer = frame?.layer ?? all?.layer ?? socket.layer;
    const scale = (gear.scale ?? 1) * (all?.scale ?? 1);
    return { offsetX, offsetY, anchor, dx: frame?.dx ?? 0, dy: frame?.dy ?? 0, rotationDeg, layer, scale };
  };

  const resolveHairTop = (actionId = state.action, frameIndex = state.frame) => {
    const { all, frame } = settingsFor('hair_top', actionId, frameIndex);
    const dx = (all?.offset?.x ?? 0) + (frame?.dx ?? 0);
    const dy = (all?.offset?.y ?? 0) + (frame?.dy ?? 0);
    const anchor = { x: all?.anchor?.x ?? 0, y: all?.anchor?.y ?? 0 };
    const rotationDeg = (all?.rotationDeg ?? 0) + (frame?.angleDeg ?? 0);
    const layer = frame?.layer ?? all?.layer ?? 'front';
    const scale = all?.scale ?? 1;
    const active = dx !== 0 || dy !== 0 || anchor.x !== 0 || anchor.y !== 0 || rotationDeg !== 0 || layer !== 'front' || scale !== 1;
    return { dx, dy, anchor, rotationDeg, layer, scale, active };
  };

  const composeFrame = (stateSnapshot, frameIndex) => {
    const action = bundle.actions[stateSnapshot.action];
    const baseStrip = renderSprite(action.strip, stateSnapshot.palette);
    const fullFrame = sliceFrame(baseStrip, frameIndex);
    const sockets = {};
    for (const [key, socket] of Object.entries(action.sockets[frameIndex].sockets)) {
      sockets[key] = { ...socket, y: socket.y + vp.baseOffsetY };
    }

    const hatSelected = stateSnapshot.hat ? bundle.hats[stateSnapshot.hat] : null;
    const hatHidesHairTop = hatSelected ? hatSelected.hidesHairTop !== false : false;
    const showHairTop = stateSnapshot.showHairTop && !hatHidesHairTop;
    const hairFrame = action.hairLayers?.frames?.[frameIndex] ?? action.hairLayers?.frames?.find((f) => f.frame === frameIndex + 1);
    const hairTop = resolveHairTop(stateSnapshot.action, frameIndex);
    const useHairLayers = Boolean(hairFrame) && (!showHairTop || hairTop.active);

    let baseCell = fullFrame;
    let hairTopLayer = null;
    if (useHairLayers && hairFrame) {
      hairTopLayer = renderHairLayer(hairFrame.hair_top, action.strip, stateSnapshot.palette);
      const coreRgba = new Uint8Array(fullFrame.rgba);
      for (let i = 0; i < cell * cell; i += 1) {
        if (hairTopLayer.rgba[i * 4 + 3] >= 128) coreRgba.fill(0, i * 4, i * 4 + 4);
      }
      baseCell = { width: cell, height: cell, rgba: coreRgba };
      const baseLayer = renderHairLayer(hairFrame.hair_base, action.strip, stateSnapshot.palette);
      for (let i = 0; i < cell * cell; i += 1) {
        if (baseLayer.rgba[i * 4 + 3] >= 128) baseCell.rgba.set(baseLayer.rgba.subarray(i * 4, i * 4 + 4), i * 4);
      }
    }

    const baseViewport = { width: vp.width, height: vp.height, rgba: new Uint8Array(vp.width * vp.height * 4) };
    blit(baseViewport, baseCell, 0, vp.baseOffsetY);

    const camera = { width: vp.width, height: vp.height, rgba: new Uint8Array(vp.width * vp.height * 4) };
    const drawHairTop = () => {
      if (!hairTopLayer) return;
      const anchor = { x: hairTop.anchor.x, y: hairTop.anchor.y };
      drawGear(
        camera,
        { anchor, mount: 'headwear' },
        hairTopLayer,
        hairTop.dx,
        vp.baseOffsetY + hairTop.dy,
        hairTop.rotationDeg,
        anchor,
        hairTop.scale,
      );
    };

    const attachments = [];
    for (const [id, kind] of [[stateSnapshot.weapon, 'weapon'], [stateSnapshot.hat, 'hat']]) {
      if (!id) continue;
      const gear = gearFor(id);
      const socket = sockets[gear.socket];
      const slotId = kind === 'weapon' ? 'weapon' : 'headgear';
      const resolved = resolveGear(gear, slotId, socket, stateSnapshot.action, frameIndex);
      attachments.push({ gear, socket, slotId, resolved, z: socket.z });
    }
    attachments.sort((a, b) => a.z - b.z);
    const drawList = (layer) => {
      for (const att of attachments) {
        if (att.resolved.layer !== layer) continue;
        const { gear, socket, resolved } = att;
        drawGear(
          camera,
          gear,
          renderSprite(gear.sprite, stateSnapshot.palette),
          socket.x + resolved.offsetX,
          socket.y + resolved.offsetY,
          resolved.rotationDeg,
          resolved.anchor,
          resolved.scale,
        );
      }
    };

    if (useHairLayers && showHairTop && hairTop.active && hairTop.layer === 'back') drawHairTop();
    drawList('back');
    blit(camera, baseViewport, 0, 0);
    if (useHairLayers && showHairTop && hairTop.active && hairTop.layer !== 'back') drawHairTop();
    drawList('front');
    let result = stateSnapshot.outline ? applyOutline(camera) : camera;
    if (stateSnapshot.flip) result = mirror(result);
    return result;
  };

  const canvasFromRgba = (sprite) => {
    const canvas = document.createElement('canvas');
    canvas.width = sprite.width;
    canvas.height = sprite.height;
    const ctx = canvas.getContext('2d');
    ctx.putImageData(new ImageData(new Uint8ClampedArray(sprite.rgba), sprite.width, sprite.height), 0, 0);
    return canvas;
  };

  const writeUrl = () => {
    const search = new URLSearchParams();
    search.set('action', state.action);
    search.set('weapon', state.weapon ?? 'none');
    search.set('hat', state.hat ?? 'none');
    search.set('palette', state.palette);
    search.set('zoom', String(state.zoom));
    if (state.outline) search.set('outline', '1');
    if (state.flip) search.set('flip', '1');
    if (state.tab === 'slots') {
      search.set('tab', 'slots');
      if (state.slot !== 'weapon') search.set('slot', state.slot);
      if (state.scope !== 'all') search.set('scope', state.scope);
      if (state.crosshair) search.set('crosshair', '1');
      if (!state.showHairTop) search.set('hairtop', '0');
    }
    try {
      history.replaceState(null, '', `${location.pathname}?${search.toString()}`);
    } catch {
      // file:// preview keeps query only if allowed; state remains correct.
    }
  };

  const hairStatusText = () => {
    if (!state.showHairTop) return 'hair_top hidden by Show hair_top toggle';
    const hat = state.hat ? bundle.hats[state.hat] : null;
    if (hat && hat.hidesHairTop !== false) return `hair_top auto-hidden by ${hat.label}`;
    return 'hair_top visible';
  };

  const applyStatusError = () => {
    if (state.apiStatus === 'error') {
      statusLine.textContent = `Slot API error: ${state.apiError}`;
      statusLine.classList.add('error');
      return true;
    }
    statusLine.classList.remove('error');
    return false;
  };

  const syncMeta = () => {
    const action = currentAction();
    const n = frameCount();
    actionTitle.textContent = ACTION_TITLES[state.action] ?? state.action;
    actionMeta.textContent = `${n} frames · ${action.frameDurationMs} ms · ${action.loop ? 'loop' : 'one-shot'}`;
    frameReadout.textContent = `Frame ${state.frame + 1} / ${n} · ${state.zoom}× paper`;
    zoomCaption.textContent = `Warm paper ${state.zoom}× · nearest-neighbor`;
    outlineToggle.checked = state.outline;
    flipButton.setAttribute('aria-pressed', String(state.flip));
    flipButton.textContent = state.flip ? 'Flip R' : 'Flip L';
    playButton.setAttribute('aria-pressed', String(state.playing));
    playButton.textContent = state.playing ? 'Pause' : 'Play';
    const weaponLabel = state.weapon ? bundle.weapons[state.weapon].label : 'Bare hand';
    const hatLabel = state.hat ? bundle.hats[state.hat].label : 'Bare head';
    sheetMeta.textContent = `${state.action} · ${weaponLabel} · ${hatLabel} · ${state.palette}${state.outline ? ' · outline' : ''}${state.flip ? ' · L' : ''} · 4 frames at 4×`;
    downloadButton.textContent = `Download PNG · ${state.zoom}×`;
    rigFootnote.textContent = `hand_R · head_top · hair_base+hair_top · ${state.outline ? 'outline ON' : 'outline OFF'} · LUT ${state.palette}`;
    statusLine.textContent = `${bundle.id} · ${state.action} ${state.frame + 1}/${n} · ${weaponLabel} · ${hatLabel} · ${state.palette}${state.outline ? ' · outline' : ''}${state.flip ? ' · mirrored L' : ''}`;
    const dur = bundle.telemetry?.extraction?.[state.action];
    if (dur) rigFootnote.title = `leak_pct=${dur.leak_pct}% · floatingFootAlert=${dur.floatingFootAlert}`;
    applyStatusError();
  };

  const stageFrameCache = new Map();
  const frameCanvas = (stateSnapshot, frameIndex) => {
    const key = `${composeVersion}|${stateSnapshot.action}|${stateSnapshot.weapon ?? ''}|${stateSnapshot.hat ?? ''}|${stateSnapshot.palette}|${stateSnapshot.outline}|${stateSnapshot.flip}|${stateSnapshot.showHairTop}|${frameIndex}`;
    let canvas = stageFrameCache.get(key);
    if (!canvas) {
      canvas = canvasFromRgba(composeFrame(stateSnapshot, frameIndex));
      stageFrameCache.set(key, canvas);
    }
    return canvas;
  };

  const drawCrosshairOverlay = (ctx, zoom) => {
    const action = currentAction();
    const socketMap = action.sockets[state.frame]?.sockets ?? {};
    const drawPlus = (x, y, size, color) => {
      const cx = Math.round(x);
      const cy = Math.round(y);
      if (cx < 0 || cy < 0 || cx >= ctx.canvas.width || cy >= ctx.canvas.height) return;
      const half = Math.floor(size / 2);
      ctx.fillStyle = 'rgba(12, 14, 19, 0.88)';
      ctx.fillRect(cx - half - 1, cy, size + 2, 1);
      ctx.fillRect(cx, cy - half - 1, 1, size + 2);
      ctx.fillStyle = color;
      ctx.fillRect(cx - half, cy, size, 1);
      ctx.fillRect(cx, cy - half, 1, size);
    };
    for (const socket of Object.values(socketMap)) {
      drawPlus(socket.x * zoom, (socket.y + vp.baseOffsetY) * zoom, 5, '#6fe3ff');
    }
    const activeSocket = socketMap[SLOT_SOCKET[state.slot]];
    if (!activeSocket) return;
    if (state.slot === 'hair_top') {
      const placement = resolveHairTop(state.action, state.frame);
      drawPlus(placement.dx * zoom, (vp.baseOffsetY + placement.dy) * zoom, 7, '#ffc857');
      return;
    }
    const gear = state.slot === 'weapon'
      ? (state.weapon ? bundle.weapons[state.weapon] : null)
      : (state.hat ? bundle.hats[state.hat] : null);
    if (!gear) return;
    const resolved = resolveGear(gear, state.slot, activeSocket, state.action, state.frame);
    drawPlus((activeSocket.x + resolved.offsetX) * zoom, (activeSocket.y + vp.baseOffsetY + resolved.offsetY) * zoom, 7, '#ffc857');
  };

  const drawStage = () => {
    if (stageFrameCache.size > 192) stageFrameCache.clear();
    const frame = frameCanvas(state, state.frame);
    const cw = vp.width * state.zoom;
    const ch = vp.height * state.zoom;
    if (stageCanvas.width !== cw || stageCanvas.height !== ch) {
      stageCanvas.width = cw;
      stageCanvas.height = ch;
    }
    const ctx = stageCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(frame, 0, 0, vp.width, vp.height, 0, 0, cw, ch);
    if (state.crosshair) drawCrosshairOverlay(ctx, state.zoom);
    stageCanvas.setAttribute('aria-label', `${state.action} frame ${state.frame + 1} with ${state.weapon ?? 'no weapon'} and ${state.hat ?? 'no hat'}`);
    for (const [i, pip] of [...timeline.children].entries()) pip.classList.toggle('active', i === state.frame);
  };

  const drawSheet = () => {
    const sheetScale = 4;
    const n = frameCount();
    const w = n * vp.width * sheetScale;
    const h = vp.height * sheetScale;
    if (sheetCanvas.width !== w || sheetCanvas.height !== h) {
      sheetCanvas.width = w;
      sheetCanvas.height = h;
    }
    const ctx = sheetCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < n; i += 1) {
      ctx.drawImage(frameCanvas(state, i), 0, 0, vp.width, vp.height, i * vp.width * sheetScale, 0, vp.width * sheetScale, vp.height * sheetScale);
    }
    sheetCanvas.setAttribute('aria-label', `Sprite sheet strip for ${state.action}, ${n} frames`);
  };

  const renderAll = () => {
    syncMeta();
    drawStage();
    drawSheet();
    writeUrl();
    updateSaveUi();
  };

  const buildTimeline = () => {
    timeline.replaceChildren();
    for (let i = 0; i < frameCount(); i += 1) {
      timeline.append(el('span', `frame-pip${i === state.frame ? ' active' : ''}`));
    }
  };

  const drawGearThumb = (canvas, gear, preset) => {
    const sprite = renderSprite(gear.sprite, preset);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const pad = 4;
    const scale = Math.min((canvas.width - pad * 2) / sprite.width, (canvas.height - pad * 2) / sprite.height);
    const dw = Math.round(sprite.width * scale);
    const dh = Math.round(sprite.height * scale);
    ctx.drawImage(
      canvasFromRgba(sprite), 0, 0, sprite.width, sprite.height,
      Math.round((canvas.width - dw) / 2), Math.round((canvas.height - dh) / 2), dw, dh,
    );
  };

  const onCharacterGearChanged = () => {
    bumpComposition();
    if (state.tab === 'slots') buildEditorControls();
    renderAll();
  };

  const renderItemGroup = (container, kind, currentId) => {
    container.replaceChildren();
    const items = [{ id: null, label: kind === 'weapon' ? 'Bare hand' : 'Bare head' }];
    const pool = kind === 'weapon' ? bundle.weapons : bundle.hats;
    for (const gear of Object.values(pool)) items.push({ id: gear.id, label: gear.label, gear });
    const buttons = new Map();
    for (const item of items) {
      const button = el('button', 'item-card');
      button.type = 'button';
      button.dataset.id = item.id ?? 'none';
      button.setAttribute('aria-pressed', String(currentId === item.id));
      const thumb = el('span', `item-thumb${item.gear ? '' : ' empty'}`);
      if (item.gear) {
        const canvas = document.createElement('canvas');
        canvas.width = 56;
        canvas.height = 56;
        drawGearThumb(canvas, item.gear, state.palette);
        thumb.append(canvas);
      } else {
        thumb.textContent = '—';
      }
      button.append(thumb, el('span', 'item-label', item.label));
      button.addEventListener('click', () => {
        if (kind === 'weapon') state.weapon = item.id;
        else state.hat = item.id;
        for (const [id, node] of buttons) node.setAttribute('aria-pressed', String(id === item.id));
        onCharacterGearChanged();
      });
      buttons.set(item.id, button);
      container.append(button);
    }
  };

  const buildActions = () => {
    actionTabs.replaceChildren();
    const buttons = new Map();
    for (const id of actionIds) {
      const button = el('button', undefined, id.charAt(0).toUpperCase() + id.slice(1));
      button.type = 'button';
      button.dataset.action = id;
      button.setAttribute('aria-pressed', String(state.action === id));
      button.addEventListener('click', () => {
        if (state.action === id) return;
        state.action = id;
        state.frame = 0;
        accumulator = 0;
        lastTs = 0;
        for (const [key, node] of buttons) node.setAttribute('aria-pressed', String(key === id));
        buildTimeline();
        if (state.tab === 'slots') buildEditorControls();
        renderAll();
      });
      buttons.set(id, button);
      actionTabs.append(button);
    }
  };

  const buildPalettes = () => {
    paletteList.replaceChildren();
    const baseStrip = bundle.actions[actionIds[0]].strip;
    const buttons = new Map();
    for (const preset of PALETTES) {
      const button = el('button', 'palette-btn');
      button.type = 'button';
      button.dataset.palette = preset;
      button.setAttribute('aria-pressed', String(state.palette === preset));
      const swatches = el('span', 'swatch-row');
      const colors = baseStrip.luts[preset] ?? baseStrip.palette;
      for (const color of colors) {
        const chip = el('span');
        chip.style.background = `rgb(${color[0]} ${color[1]} ${color[2]})`;
        swatches.append(chip);
      }
      const copy = el('span');
      copy.append(el('span', 'palette-name', preset.charAt(0).toUpperCase() + preset.slice(1)), el('span', 'palette-sub', PALETTE_COPY[preset] ?? 'lut preset'));
      button.append(swatches, copy);
      button.addEventListener('click', () => {
        if (state.palette === preset) return;
        state.palette = preset;
        for (const [key, node] of buttons) node.setAttribute('aria-pressed', String(key === preset));
        bumpComposition();
        renderItemGroup(weaponList, 'weapon', state.weapon);
        renderItemGroup(hatList, 'hat', state.hat);
        renderAll();
      });
      buttons.set(preset, button);
      paletteList.append(button);
    }
  };

  const buildZoom = () => {
    zoomList.replaceChildren();
    for (const zoom of ZOOMS) {
      const button = el('button', undefined, `${zoom}×`);
      button.type = 'button';
      button.dataset.zoom = String(zoom);
      button.setAttribute('aria-pressed', String(state.zoom === zoom));
      button.addEventListener('click', () => {
        state.zoom = zoom;
        for (const node of zoomList.children) node.setAttribute('aria-pressed', String(node.dataset.zoom === String(zoom)));
        renderAll();
      });
      zoomList.append(button);
    }
  };

  const bumpComposition = () => {
    composeVersion += 1;
  };

  // --- Slot Editor ---------------------------------------------------------

  function currentOverridesForDisplay() {
    const slotId = state.slot;
    const slot = state.overrides.slots?.[slotId];
    const all = slot?.all ?? {};
    const frame = slot?.frames?.[state.action]?.[String(state.frame)] ?? {};
    const gear = slotId === 'weapon'
      ? (state.weapon ? bundle.weapons[state.weapon] : null)
      : slotId === 'headgear'
        ? (state.hat ? bundle.hats[state.hat] : null)
        : null;
    const socket = currentSocket(SLOT_SOCKET[slotId]);
    const baseAnchor = slotId === 'hair_top' ? { x: 0, y: 0 } : (gear?.anchor ?? { x: 0, y: 0 });
    const baseLayer = socket?.layer ?? 'front';
    if (state.scope === 'all') {
      return {
        'offset.x': all.offset?.x ?? 0,
        'offset.y': all.offset?.y ?? 0,
        'anchor.x': all.anchor?.x ?? baseAnchor.x,
        'anchor.y': all.anchor?.y ?? baseAnchor.y,
        rotationDeg: all.rotationDeg ?? 0,
        scale: all.scale ?? 1,
        layer: all.layer ?? baseLayer,
      };
    }
    return {
      dx: frame.dx ?? 0,
      dy: frame.dy ?? 0,
      angleDeg: frame.angleDeg ?? 0,
      layer: frame.layer ?? all.layer ?? baseLayer,
    };
  }

  function setOverrideValue(field, value) {
    state.overrides.slots ??= {};
    const slot = state.overrides.slots[state.slot] ?? {};
    state.overrides.slots[state.slot] = slot;
    if (state.scope === 'all') {
      const all = slot.all ?? {};
      slot.all = all;
      if (field.startsWith('offset.')) {
        all.offset ??= {};
        all.offset[field.slice('offset.'.length)] = value;
      } else if (field.startsWith('anchor.')) {
        all.anchor ??= {};
        all.anchor[field.slice('anchor.'.length)] = value;
      } else {
        all[field] = value;
      }
    } else {
      slot.frames ??= {};
      slot.frames[state.action] ??= {};
      const frame = slot.frames[state.action][String(state.frame)] ?? {};
      slot.frames[state.action][String(state.frame)] = frame;
      frame[field] = value;
    }
    bumpComposition();
    renderAll();
  }

  function updateSaveUi() {
    const normalized = JSON.stringify(compactOverrides(state.overrides));
    const baseline = JSON.stringify(compactOverrides(state.baselineOverrides));
    const dirty = normalized !== baseline;
    slotSave.disabled = !state.saveEnabled || !dirty;
    slotReset.disabled = !dirty;
    slotSave.textContent = 'Save';
    if (state.apiStatus === 'error') {
      slotBadge.textContent = 'error';
      slotBadge.title = state.apiError || 'Slot API error';
    } else if (state.saveEnabled) {
      slotBadge.textContent = dirty ? 'unsaved' : 'live';
      slotBadge.title = 'Loopback save enabled via preview --slots-file';
    } else {
      slotBadge.textContent = 'read-only';
      slotBadge.title = 'Read-only preview: restart pxs-gen preview with --slots-file <path> to enable Save';
    }
  }

  function updateScopeNote() {
    const action = currentAction();
    scopeNote.textContent = state.scope === 'all'
      ? `all ${actionIds.length} actions · every frame`
      : `${state.action} · frame ${state.frame + 1}/${frameCount()} · ${action.frameDurationMs} ms`;
  }

  function updateEditorHelp() {
    const slotText = state.slot === 'weapon'
      ? `slot weapon → ${state.weapon ? bundle.weapons[state.weapon].label : 'no weapon equipped (base hand_R)'}`
      : state.slot === 'headgear'
        ? `slot headgear → ${state.hat ? bundle.hats[state.hat].label : 'no headgear equipped (base head_top)'}`
        : `slot hair_top → ${hairStatusText()}`;
    slotHelp.textContent = `${slotText} · Arrow nudge ±1px, Shift ±5px · Save requires preview --slots-file on 127.0.0.1 loopback.`;
  }

  function updateLayerButtons(layerValue) {
    for (const button of slotEditor.querySelectorAll('[data-layer-value]')) {
      button.setAttribute('aria-pressed', String(button.dataset.layerValue === layerValue));
    }
  }

  function syncEditorValues() {
    const values = currentOverridesForDisplay();
    for (const [field, control] of editorControls) {
      const value = values[field];
      if (value === undefined) continue;
      control.range.value = String(value);
      if (document.activeElement !== control.number) control.number.value = String(value);
    }
    updateLayerButtons(values.layer);
    updateScopeNote();
    updateEditorHelp();
  }

  function buildEditorControls() {
    for (const button of slotSelector.querySelectorAll('[data-slot]')) {
      button.setAttribute('aria-pressed', String(button.dataset.slot === state.slot));
    }
    for (const button of scopeSelector.querySelectorAll('[data-scope]')) {
      button.setAttribute('aria-pressed', String(button.dataset.scope === state.scope));
    }
    slotControls.replaceChildren();
    editorControls = new Map();

    const fields = state.scope === 'all'
      ? [
        { key: 'offset.x', label: 'offset.x', min: -32, max: 32, step: 1, unit: 'px' },
        { key: 'offset.y', label: 'offset.y', min: -32, max: 32, step: 1, unit: 'px' },
        { key: 'anchor.x', label: 'anchor.x', min: -64, max: 64, step: 1, unit: 'px' },
        { key: 'anchor.y', label: 'anchor.y', min: -64, max: 64, step: 1, unit: 'px' },
        { key: 'rotationDeg', label: 'rotationDeg', min: -180, max: 180, step: 1, unit: '°' },
        { key: 'scale', label: 'scale', min: 0.25, max: 2, step: 0.05, unit: '×' },
      ]
      : [
        { key: 'dx', label: 'dx', min: -32, max: 32, step: 1, unit: 'px' },
        { key: 'dy', label: 'dy', min: -32, max: 32, step: 1, unit: 'px' },
        { key: 'angleDeg', label: 'angleDeg', min: -180, max: 180, step: 1, unit: '°' },
      ];
    const values = currentOverridesForDisplay();
    for (const field of fields) {
      const row = el('div', 'control-row');
      const head = el('div', 'control-head');
      const label = el('label', undefined, field.label);
      const id = `slot-control-${field.key.replace('.', '-')}`;
      label.htmlFor = id;
      head.append(label, el('span', 'micro', field.unit));
      const inputs = el('div', 'control-inputs');
      const range = document.createElement('input');
      range.type = 'range';
      range.id = id;
      range.min = String(field.min);
      range.max = String(field.max);
      range.step = String(field.step);
      range.value = String(values[field.key] ?? 0);
      range.dataset.slotControl = field.key;
      range.setAttribute('aria-label', field.label);
      const number = document.createElement('input');
      number.type = 'number';
      number.className = 'num-input';
      number.min = String(field.min);
      number.max = String(field.max);
      number.step = String(field.step);
      number.value = String(values[field.key] ?? 0);
      number.dataset.slotControl = field.key;
      number.setAttribute('aria-label', `${field.label} numeric`);
      const clamp = (v) => Math.round(Math.min(field.max, Math.max(field.min, v)) / field.step) * field.step;
      range.addEventListener('input', () => {
        const value = clamp(Number(range.value));
        number.value = String(Number(value.toFixed(2)));
        setOverrideValue(field.key, Number(value.toFixed(2)));
      });
      number.addEventListener('input', () => {
        if (number.value.trim() === '') return;
        const raw = Number(number.value);
        if (!Number.isFinite(raw)) return;
        const value = clamp(raw);
        range.value = String(value);
        setOverrideValue(field.key, Number(value.toFixed(2)));
      });
      number.addEventListener('change', () => {
        const raw = Number(number.value);
        const value = Number.isFinite(raw) ? clamp(raw) : (values[field.key] ?? 0);
        number.value = String(Number(value.toFixed(2)));
        range.value = String(value);
        setOverrideValue(field.key, Number(value.toFixed(2)));
      });
      editorControls.set(field.key, { range, number });
      inputs.append(range, number);
      row.append(head, inputs);
      slotControls.append(row);
    }

    const layerRow = el('div', 'control-row layer-control');
    const layerHead = el('div', 'control-head');
    layerHead.append(el('label', undefined, 'layer'), el('span', 'micro', 'Z-order'));
    const layerSeg = el('div', 'segmented editor-seg');
    layerSeg.setAttribute('role', 'group');
    layerSeg.setAttribute('aria-label', 'Layer');
    for (const layer of ['back', 'front']) {
      const button = el('button', undefined, layer === 'back' ? 'Back' : 'Front');
      button.type = 'button';
      button.dataset.layerValue = layer;
      button.setAttribute('aria-pressed', String((values.layer ?? 'front') === layer));
      button.addEventListener('click', () => {
        setOverrideValue('layer', layer);
        updateLayerButtons(layer);
      });
      layerSeg.append(button);
    }
    layerRow.append(layerHead, layerSeg);
    slotControls.append(layerRow);
    syncEditorValues();
  }

  function applyReset() {
    state.overrides = cloneJson(state.baselineOverrides);
    bumpComposition();
    buildEditorControls();
    renderAll();
    statusLine.textContent = 'Slot overrides reverted to saved baseline';
  }

  async function copyOverrides() {
    const text = JSON.stringify(compactOverrides(state.overrides));
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      // Fall back to the selection copy path below.
    }
    if (!copied) {
      try {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.append(area);
        area.select();
        copied = document.execCommand('copy');
        area.remove();
      } catch {
        copied = false;
      }
    }
    statusLine.textContent = copied
      ? `Copied slot-overrides.json · ${text.length} bytes`
      : 'Clipboard unavailable — use Download JSON instead';
  }

  function downloadOverrides() {
    const blob = new Blob([`${JSON.stringify(compactOverrides(state.overrides), null, 2)}\n`], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = 'slot-overrides.json';
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    statusLine.textContent = 'Downloaded slot-overrides.json';
  }

  async function saveOverrides() {
    if (!state.saveEnabled) return;
    const payload = compactOverrides(state.overrides);
    try {
      const response = await fetch('/api/slots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        const issues = Array.isArray(error?.issues) ? ` (${error.issues[0]?.path ?? 'schema'}: ${error.issues[0]?.message ?? 'invalid'})` : '';
        statusLine.textContent = `Save refused (${response.status}): ${error?.message ?? 'invalid payload'}${issues}`;
        return;
      }
      const saved = await response.json();
      state.overrides = cloneJson(saved);
      state.baselineOverrides = cloneJson(saved);
      bumpComposition();
      buildEditorControls();
      renderAll();
      statusLine.textContent = `Saved slot-overrides.json · ${state.slot}`;
    } catch (error) {
      statusLine.textContent = `Save failed: ${error instanceof Error ? error.message : String(error)}`;
    }
  }

  async function loadServerOverrides() {
    if (!/^https?:$/.test(location.protocol)) return;
    let response;
    try {
      response = await fetch('/api/slots', { cache: 'no-store' });
    } catch (error) {
      state.apiStatus = 'error';
      state.apiError = `network error: ${error instanceof Error ? error.message : String(error)}`;
      return;
    }
    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    if (response.ok) {
      if (body && body.schemaVersion === SLOT_SCHEMA && body.slots && typeof body.slots === 'object') {
        state.overrides = cloneJson(body);
        state.baselineOverrides = cloneJson(body);
        state.saveEnabled = true;
        state.apiStatus = 'live';
        state.apiError = '';
      } else {
        state.apiStatus = 'error';
        state.apiError = 'invalid /api/slots payload';
      }
      return;
    }
    if (response.status === 403 && body?.code === 'VIEWER_SLOTS_READ_ONLY') {
      state.apiStatus = 'read-only';
      state.apiError = '';
      return;
    }
    state.apiStatus = 'error';
    state.apiError = `${response.status} ${body?.code ?? 'HTTP_ERROR'}${body?.message ? `: ${body.message}` : ''}`;
  }

  function setTab(tab) {
    state.tab = tab === 'slots' ? 'slots' : 'studio';
    studioPanel.hidden = state.tab !== 'studio';
    slotEditor.hidden = state.tab !== 'slots';
    for (const button of tabButtons) {
      const active = button.dataset.tab === state.tab;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    }
    if (state.tab === 'slots') {
      buildEditorControls();
      updateSaveUi();
    }
    writeUrl();
  }

  for (const button of tabButtons) {
    button.addEventListener('click', () => setTab(button.dataset.tab));
  }
  for (const button of slotSelector.querySelectorAll('[data-slot]')) {
    button.addEventListener('click', () => {
      if (state.slot === button.dataset.slot) return;
      state.slot = button.dataset.slot;
      bumpComposition();
      buildEditorControls();
      renderAll();
    });
  }
  for (const button of scopeSelector.querySelectorAll('[data-scope]')) {
    button.addEventListener('click', () => {
      if (state.scope === button.dataset.scope) return;
      state.scope = button.dataset.scope;
      buildEditorControls();
      renderAll();
    });
  }
  crosshairToggle.addEventListener('change', () => {
    state.crosshair = crosshairToggle.checked;
    drawStage();
    updateEditorHelp();
    writeUrl();
  });
  hairTopToggle.addEventListener('change', () => {
    state.showHairTop = hairTopToggle.checked;
    bumpComposition();
    renderAll();
  });
  slotCopy.addEventListener('click', () => { void copyOverrides(); });
  slotDownload.addEventListener('click', downloadOverrides);
  slotReset.addEventListener('click', applyReset);
  slotSave.addEventListener('click', () => { void saveOverrides(); });

  // --- Playback & main render loop ----------------------------------------

  const stopLoop = () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    lastTs = 0;
    accumulator = 0;
  };

  const setPlaying = (playing) => {
    state.playing = playing;
    stopLoop();
    syncMeta();
    if (playing) {
      const action = currentAction();
      if (!action.loop && state.frame >= frameCount() - 1) state.frame = 0;
      rafId = requestAnimationFrame(tick);
    }
  };

  const nextFrame = (auto) => {
    const action = currentAction();
    const n = frameCount();
    if (state.frame + 1 >= n) {
      if (action.loop) {
        state.frame = 0;
      } else if (auto) {
        state.frame = n - 1;
        setPlaying(false);
        return false;
      } else {
        state.frame = 0;
      }
    } else {
      state.frame += 1;
    }
    return true;
  };

  const syncFrameOnly = () => {
    const n = frameCount();
    frameReadout.textContent = `Frame ${state.frame + 1} / ${n} · ${state.zoom}× paper`;
    const weaponLabel = state.weapon ? bundle.weapons[state.weapon].label : 'Bare hand';
    const hatLabel = state.hat ? bundle.hats[state.hat].label : 'Bare head';
    statusLine.textContent = `${bundle.id} · ${state.action} ${state.frame + 1}/${n} · ${weaponLabel} · ${hatLabel} · ${state.palette}${state.outline ? ' · outline' : ''}${state.flip ? ' · mirrored L' : ''}`;
    applyStatusError();
    if (state.tab === 'slots' && state.scope === 'frame') syncEditorValues();
  };

  const tick = (ts) => {
    if (!state.playing) return;
    if (!lastTs) lastTs = ts;
    accumulator += ts - lastTs;
    lastTs = ts;
    const duration = Math.max(16, currentAction().frameDurationMs);
    while (accumulator >= duration) {
      accumulator -= duration;
      if (!nextFrame(true)) return;
    }
    drawStage();
    syncFrameOnly();
    rafId = requestAnimationFrame(tick);
  };

  playButton.addEventListener('click', () => setPlaying(!state.playing));
  stepButton.addEventListener('click', () => {
    setPlaying(false);
    nextFrame(false);
    drawStage();
    syncFrameOnly();
    if (state.tab === 'slots' && state.scope === 'frame') syncEditorValues();
  });
  flipButton.addEventListener('click', () => {
    state.flip = !state.flip;
    bumpComposition();
    renderAll();
  });
  outlineToggle.addEventListener('change', () => {
    state.outline = outlineToggle.checked;
    bumpComposition();
    renderAll();
  });

  downloadButton.addEventListener('click', () => {
    const scale = state.zoom;
    const n = frameCount();
    const canvas = document.createElement('canvas');
    canvas.width = n * vp.width * scale;
    canvas.height = vp.height * scale;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < n; i += 1) {
      ctx.drawImage(frameCanvas(state, i), 0, 0, vp.width, vp.height, i * vp.width * scale, 0, vp.width * scale, vp.height * scale);
    }
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const weapon = state.weapon ?? 'none';
      const hat = state.hat ?? 'none';
      link.download = `${bundle.id}-${state.action}-${weapon}-${hat}-${state.palette}${state.outline ? '-outline' : ''}${state.flip ? '-L' : ''}-${scale}x.png`;
      link.href = url;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  });

  window.addEventListener('keydown', (event) => {
    const target = event.target;
    const isTextInput = target instanceof HTMLInputElement && (target.type === 'number' || target.type === 'text');
    if (state.tab === 'slots' && !isTextInput && event.key.startsWith('Arrow')) {
      const step = event.shiftKey ? 5 : 1;
      const xKey = state.scope === 'all' ? 'offset.x' : 'dx';
      const yKey = state.scope === 'all' ? 'offset.y' : 'dy';
      const current = currentOverridesForDisplay();
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const delta = event.key === 'ArrowRight' ? step : -step;
        const value = Math.max(-AXIS_LIMIT, Math.min(AXIS_LIMIT, (current[xKey] ?? 0) + delta));
        setOverrideValue(xKey, value);
        syncEditorValues();
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        const delta = event.key === 'ArrowDown' ? step : -step;
        const value = Math.max(-AXIS_LIMIT, Math.min(AXIS_LIMIT, (current[yKey] ?? 0) + delta));
        setOverrideValue(yKey, value);
        syncEditorValues();
      }
      return;
    }
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) return;
    if (event.code === 'Space') {
      event.preventDefault();
      setPlaying(!state.playing);
    } else if (event.key.toLowerCase() === 's') {
      event.preventDefault();
      setPlaying(false);
      nextFrame(false);
      drawStage();
      syncFrameOnly();
    } else if (event.key.toLowerCase() === 'f') {
      state.flip = !state.flip;
      bumpComposition();
      renderAll();
    } else if (event.key.toLowerCase() === 'q' || event.key.toLowerCase() === 'e') {
      const ids = [null, ...Object.keys(bundle.weapons)];
      const current = ids.indexOf(state.weapon);
      const next = (current + (event.key.toLowerCase() === 'e' ? 1 : -1) + ids.length) % ids.length;
      state.weapon = ids[next];
      renderItemGroup(weaponList, 'weapon', state.weapon);
      onCharacterGearChanged();
    }
  });

  // Initial UI build
  stageCanvas.closest('.stage-panel')?.setAttribute('aria-busy', 'false');
  const stats = document.querySelectorAll('.top-stats .stat strong');
  if (stats[1]) stats[1].textContent = `${bundle.cell} × ${vp.height}`;
  const baseColors = bundle.actions[actionIds[0]].strip.palette.length;
  const paletteBadge = byId('palette-title')?.closest('.card')?.querySelector('.badge');
  if (paletteBadge) paletteBadge.textContent = `${baseColors} colors`;
  await loadServerOverrides();
  outlineToggle.checked = state.outline;
  crosshairToggle.checked = state.crosshair;
  hairTopToggle.checked = state.showHairTop;
  setTab(state.tab);
  buildActions();
  buildZoom();
  buildTimeline();
  renderItemGroup(weaponList, 'weapon', state.weapon);
  renderItemGroup(hatList, 'hat', state.hat);
  buildPalettes();
  buildEditorControls();
  renderAll();
  rafId = requestAnimationFrame(tick);
}
