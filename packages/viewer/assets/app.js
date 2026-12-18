// NB3-Rig Slim Dark Studio Viewer (browser-only, zero framework dependencies).
// Composes indexed base strips + socketed gear with palette LUTs, outline pass,
// nearest-neighbor rotation and horizontal mirror.

const PALETTES = ['original', 'ember', 'frost', 'forest'];
const PALETTE_COPY = {
  original: 'base palette',
  ember: 'copper + crimson',
  frost: 'arctic steel + ice',
  forest: 'moss + brass',
};
const ZOOMS = [6, 8, 10];
const ACTION_TITLES = { walk: 'Walk cycle', attack: 'Attack arc' };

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

function rasterFromCanvas(canvas, width, height) {
  return canvas.getContext('2d').getImageData(0, 0, width, height).data;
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

  const drawGear = (dest, gear, sprite, targetX, targetY, rotationDeg) => {
    const rad = (rotationDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const sw = sprite.width;
    const sh = sprite.height;
    const ax = gear.anchor.x;
    const ay = gear.anchor.y;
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
        if (sprite.rgba[s + 3] < 128) continue;
        dest.rgba.set(sprite.rgba.subarray(s, s + 4), (y * dest.width + x) * 4);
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

  const composeFrame = (state, frameIndex) => {
    const action = bundle.actions[state.action];
    const baseStrip = renderSprite(action.strip, state.palette);
    const baseFrame = sliceFrame(baseStrip, frameIndex);
    const baseViewport = { width: vp.width, height: vp.height, rgba: new Uint8Array(vp.width * vp.height * 4) };
    blit(baseViewport, baseFrame, 0, vp.baseOffsetY);

    const camera = { width: vp.width, height: vp.height, rgba: new Uint8Array(vp.width * vp.height * 4) };
    const sockets = {};
    for (const [key, socket] of Object.entries(action.sockets[frameIndex].sockets)) {
      sockets[key] = { ...socket, y: socket.y + vp.baseOffsetY };
    }
    const attachments = [];
    for (const id of [state.weapon, state.hat]) {
      if (!id) continue;
      const gear = gearFor(id);
      const socket = sockets[gear.socket];
      attachments.push({ gear, socket, layer: socket.layer, z: socket.z });
    }
    attachments.sort((a, b) => a.z - b.z);
    const drawList = (layer) => {
      for (const att of attachments) {
        if (att.layer !== layer) continue;
        const { gear, socket } = att;
        const targetX = socket.x + gear.offset.x;
        const targetY = socket.y + gear.offset.y;
        const rotation = gear.rotateWithSocket ? socket.angleDeg - gear.defaultAxisDeg : 0;
        drawGear(camera, gear, renderSprite(gear.sprite, state.palette), targetX, targetY, rotation);
      }
    };
    drawList('back');
    blit(camera, baseViewport, 0, 0);
    drawList('front');
    let result = state.outline ? applyOutline(camera) : camera;
    if (state.flip) result = mirror(result);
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
  };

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
  const sheetMeta = byId('sheet-meta');
  const rigFootnote = byId('rig-footnote');

  let rafId = null;
  let lastTs = 0;
  let accumulator = 0;

  const currentAction = () => bundle.actions[state.action];
  const frameCount = () => currentAction().sockets.length;

  const writeUrl = () => {
    const search = new URLSearchParams();
    search.set('action', state.action);
    search.set('weapon', state.weapon ?? 'none');
    search.set('hat', state.hat ?? 'none');
    search.set('palette', state.palette);
    search.set('zoom', String(state.zoom));
    if (state.outline) search.set('outline', '1');
    if (state.flip) search.set('flip', '1');
    try {
      history.replaceState(null, '', `${location.pathname}?${search.toString()}`);
    } catch {
      // file:// preview keeps query only if allowed; state remains correct.
    }
  };

  const syncMeta = () => {
    const action = currentAction();
    const n = frameCount();
    actionTitle.textContent = ACTION_TITLES[state.action] ?? state.action;
    actionMeta.textContent = `${n} frames · ${action.frameDurationMs} ms · ${action.loop ? 'loop' : 'one-shot'}`;
    frameReadout.textContent = `Frame ${state.frame + 1} / ${n} · ${state.zoom}× paper`;
    outlineToggle.checked = state.outline;
    flipButton.setAttribute('aria-pressed', String(state.flip));
    flipButton.textContent = state.flip ? 'Flip R' : 'Flip L';
    playButton.setAttribute('aria-pressed', String(state.playing));
    playButton.textContent = state.playing ? 'Pause' : 'Play';
    const weaponLabel = state.weapon ? bundle.weapons[state.weapon].label : 'Bare hand';
    const hatLabel = state.hat ? bundle.hats[state.hat].label : 'Bare head';
    sheetMeta.textContent = `${state.action} · ${weaponLabel} · ${hatLabel} · ${state.palette}${state.outline ? ' · outline' : ''}${state.flip ? ' · L' : ''} · 4 frames at 4×`;
    downloadButton.textContent = `Download PNG · ${state.zoom}×`;
    rigFootnote.textContent = `hand_R · head_top · ${state.outline ? 'unified outline ON' : 'unified outline OFF'} · LUT ${state.palette}`;
    statusLine.textContent = `${bundle.id} · ${state.action} ${state.frame + 1}/${n} · ${weaponLabel} · ${hatLabel} · ${state.palette}${state.outline ? ' · outline' : ''}${state.flip ? ' · mirrored L' : ''}`;
    const dur = bundle.telemetry?.extraction?.[state.action];
    if (dur) rigFootnote.title = `leak_pct=${dur.leak_pct}% · floatingFootAlert=${dur.floatingFootAlert}`;
  };

  const stageFrameCache = new Map();
  const frameCanvas = (stateSnapshot, frameIndex) => {
    const key = `${stateSnapshot.action}|${stateSnapshot.weapon ?? ''}|${stateSnapshot.hat ?? ''}|${stateSnapshot.palette}|${stateSnapshot.outline}|${stateSnapshot.flip}|${frameIndex}`;
    let canvas = stageFrameCache.get(key);
    if (!canvas) {
      canvas = canvasFromRgba(composeFrame(stateSnapshot, frameIndex));
      stageFrameCache.set(key, canvas);
    }
    return canvas;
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
        renderAll();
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

  const syncFrameOnly = () => {
    const n = frameCount();
    frameReadout.textContent = `Frame ${state.frame + 1} / ${n} · ${state.zoom}× paper`;
    const weaponLabel = state.weapon ? bundle.weapons[state.weapon].label : 'Bare hand';
    const hatLabel = state.hat ? bundle.hats[state.hat].label : 'Bare head';
    statusLine.textContent = `${bundle.id} · ${state.action} ${state.frame + 1}/${n} · ${weaponLabel} · ${hatLabel} · ${state.palette}${state.outline ? ' · outline' : ''}${state.flip ? ' · mirrored L' : ''}`;
  };

  playButton.addEventListener('click', () => setPlaying(!state.playing));
  stepButton.addEventListener('click', () => {
    setPlaying(false);
    nextFrame(false);
    drawStage();
    syncFrameOnly();
  });
  flipButton.addEventListener('click', () => {
    state.flip = !state.flip;
    renderAll();
  });
  outlineToggle.addEventListener('change', () => {
    state.outline = outlineToggle.checked;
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
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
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
      renderAll();
    } else if (event.key.toLowerCase() === 'q' || event.key.toLowerCase() === 'e') {
      const ids = [null, ...Object.keys(bundle.weapons)];
      const current = ids.indexOf(state.weapon);
      const next = (current + (event.key.toLowerCase() === 'e' ? 1 : -1) + ids.length) % ids.length;
      state.weapon = ids[next];
      renderItemGroup(weaponList, 'weapon', state.weapon);
      renderAll();
    }
  });

  // Initial UI build
  byId('stage-canvas').closest('.stage-panel')?.setAttribute('aria-busy', 'false');
  const stats = document.querySelectorAll('.top-stats .stat strong');
  if (stats[1]) stats[1].textContent = `${bundle.cell} × ${vp.height}`;
  const baseColors = bundle.actions[actionIds[0]].strip.palette.length;
  const paletteBadge = byId('palette-title')?.closest('.card')?.querySelector('.badge');
  if (paletteBadge) paletteBadge.textContent = `${baseColors} colors`;
  buildActions();
  buildZoom();
  buildTimeline();
  renderItemGroup(weaponList, 'weapon', state.weapon);
  renderItemGroup(hatList, 'hat', state.hat);
  buildPalettes();
  renderAll();
  rafId = requestAnimationFrame(tick);
}
