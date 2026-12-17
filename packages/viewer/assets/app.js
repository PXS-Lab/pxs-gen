import {
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  V2ValidationError,
  validateV2Bundle,
} from '@pxs-gen/protocol';
import {
  COMPARE_MODES,
  buildWhiteboxCharacter,
  comparisonCanvasSize,
  comparisonOverflowOutlines,
  drawComparison,
} from './compare.js';
import { DECK_SPEEDS, createDeck } from './deck.js';
import {
  buildDiagnosticsModel,
  buildGuideGeometry,
  buildGuideModel,
  buildOverflowModel,
} from './guides.js';
import { loadViewerExtensions, loadViewerFiles, loadViewerZip } from './loaders.js';
import { buildQaReport, runAutoCycle } from './qa.js';
import { setSlotEnabled } from './slots.js';

const STAGE_SIZE = 64;
const STAGE_SCALE = 4;
const COMPARE_LABELS = { off: 'Off', 'onion-skin': 'Onion-skin', 'side-by-side': 'Side-by-side' };

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function checkboxControl(labelText, slot) {
  const label = element('label', 'check');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = true;
  input.disabled = true;
  if (slot !== undefined) input.dataset.slot = slot;
  label.append(input, document.createTextNode(labelText));
  return { label, input };
}

function createTable(headers) {
  const wrap = element('div', 'table-scroll');
  const table = document.createElement('table');
  const head = document.createElement('thead');
  const headRow = document.createElement('tr');
  for (const header of headers) headRow.append(element('th', undefined, header));
  head.append(headRow);
  const body = document.createElement('tbody');
  table.append(head, body);
  wrap.append(table);
  return { wrap, body };
}

export function mountViewerApp(root, input, options = {}) {
  if (!root) throw new Error('A mount root is required');
  const panel = element('section', 'panel deck-panel');
  panel.setAttribute('aria-labelledby', 'deck-title');
  const heading = element('div', 'panel-heading');
  heading.append(element('h2', undefined, 'Action Deck'), element('p', undefined, '28 presets plus validated extensions.'));
  heading.firstElementChild.id = 'deck-title';

  const controls = element('div', 'controls deck-controls');
  const playButton = element('button', undefined, 'Play');
  playButton.type = 'button';
  playButton.setAttribute('aria-pressed', 'false');
  const stepButton = element('button', undefined, 'Step');
  stepButton.type = 'button';
  const restartButton = element('button', undefined, 'Restart');
  restartButton.type = 'button';
  const speedLabel = element('label', undefined, 'Speed');
  const speedSelect = document.createElement('select');
  for (const speed of DECK_SPEEDS) {
    const choice = document.createElement('option');
    choice.value = String(speed);
    choice.textContent = `${speed}x`;
    speedSelect.append(choice);
  }
  speedSelect.value = '1';
  speedLabel.append(speedSelect);
  const compareLabel = element('label', undefined, 'Whitebox');
  const compareSelect = document.createElement('select');
  for (const [value, label] of [['off', COMPARE_LABELS.off], ...COMPARE_MODES.map((mode) => [mode, COMPARE_LABELS[mode]])]) {
    const choice = document.createElement('option');
    choice.value = value;
    choice.textContent = label;
    compareSelect.append(choice);
  }
  compareSelect.value = 'off';
  compareLabel.append(compareSelect);
  const cycleButton = element('button', undefined, 'Run auto-cycle');
  cycleButton.type = 'button';
  controls.append(playButton, stepButton, restartButton, speedLabel, compareLabel, cycleButton);

  const guideControls = element('div', 'guide-controls');
  const gridControl = checkboxControl('Grid');
  const guideControl = checkboxControl('Body guide');
  const overflowControl = checkboxControl('Overflow');
  guideControls.append(gridControl.label, guideControl.label, overflowControl.label);

  const slotControls = element('div', 'slot-controls');
  const slotEntries = [];
  const addSlotGroup = (title, slots) => {
    const group = element('div', 'slot-group');
    group.append(element('h3', undefined, title));
    for (const slot of slots) {
      const control = checkboxControl(slot === 'vfx' ? 'VFX' : slot, slot);
      slotEntries.push({ slot, input: control.input });
      group.append(control.label);
    }
    slotControls.append(group);
  };
  addSlotGroup('Body slots', BODY_SLOTS);
  addSlotGroup('Equipment slots', EQUIPMENT_SLOTS);
  addSlotGroup('VFX', ['vfx']);

  const layout = element('div', 'deck-layout');
  const stageWrap = element('div', 'stage-surface deck-stage-wrap');
  const stageFrame = element('div', 'stage-frame');
  const canvas = document.createElement('canvas');
  canvas.className = 'deck-stage';
  const context = canvas.getContext('2d');
  stageFrame.append(canvas);

  const guideGeometry = buildGuideGeometry(buildGuideModel());
  const overlay = element('div', 'stage-overlay');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.style.width = `${STAGE_SIZE * STAGE_SCALE}px`;
  overlay.style.height = `${STAGE_SIZE * STAGE_SCALE}px`;
  const gridLayer = element('div', 'guide-grid');
  for (const line of guideGeometry.grid.vertical) {
    const node = element('span', `guide-line vertical${line.strong ? ' strong' : ''}`);
    node.style.left = `${line.position * STAGE_SCALE}px`;
    gridLayer.append(node);
  }
  for (const line of guideGeometry.grid.horizontal) {
    const node = element('span', `guide-line horizontal${line.strong ? ' strong' : ''}`);
    node.style.top = `${line.position * STAGE_SCALE}px`;
    gridLayer.append(node);
  }
  const bodyGuideLayer = element('div', 'guide-body');
  bodyGuideLayer.style.left = `${guideGeometry.bodyGuide.x * STAGE_SCALE}px`;
  bodyGuideLayer.style.top = `${guideGeometry.bodyGuide.y * STAGE_SCALE}px`;
  bodyGuideLayer.style.width = `${guideGeometry.bodyGuide.width * STAGE_SCALE}px`;
  bodyGuideLayer.style.height = `${guideGeometry.bodyGuide.height * STAGE_SCALE}px`;
  const overflowLayer = element('div', 'overflow-outlines');
  overlay.append(gridLayer, bodyGuideLayer, overflowLayer);
  stageFrame.append(overlay);
  const overflowBadge = element('p', 'overflow-badge', '');
  overflowBadge.hidden = true;
  stageFrame.append(overflowBadge);
  stageWrap.append(stageFrame);
  const actionList = element('div', 'deck-actions');
  layout.append(stageWrap, actionList);

  const status = element('p', 'deck-status', 'Load a character bundle to enable the deck.');
  const errorBox = element('p', 'error', '');
  errorBox.setAttribute('role', 'alert');
  errorBox.hidden = true;
  const qaSummary = element('p', 'deck-status', 'QA not run.');
  const qaList = element('div', 'qa-report');

  const diagnosticsPanel = element('section', 'diagnostics-panel');
  diagnosticsPanel.append(element('h3', undefined, 'Diagnostics'));
  const diagnosticsError = element('p', 'diagnostics-error', '');
  diagnosticsError.setAttribute('role', 'alert');
  diagnosticsError.hidden = true;
  const diagnosticsTable = createTable(['Code', 'Action', 'Frame', 'JSON Pointer']);
  diagnosticsPanel.append(diagnosticsError, diagnosticsTable.wrap);
  diagnosticsPanel.append(element('h3', undefined, 'Pose coverage'));
  const poseTable = createTable(['Action', 'Requested', 'Resolved', 'Source', 'Parts']);
  diagnosticsPanel.append(poseTable.wrap);

  panel.append(
    heading,
    controls,
    guideControls,
    slotControls,
    layout,
    status,
    errorBox,
    qaSummary,
    qaList,
    diagnosticsPanel,
  );
  root.append(panel);

  const controlNodes = [
    playButton,
    stepButton,
    restartButton,
    speedSelect,
    cycleButton,
    compareSelect,
    gridControl.input,
    guideControl.input,
    overflowControl.input,
  ];
  let deck = null;
  let whitebox = null;
  let slotState = null;
  let report = null;
  let actionButtons = [];
  let suppressFrameRender = false;

  function setCanvasSize(width, height) {
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = `${width * STAGE_SCALE}px`;
    canvas.style.height = `${height * STAGE_SCALE}px`;
    stageFrame.style.width = `${width * STAGE_SCALE}px`;
    stageFrame.style.height = `${height * STAGE_SCALE}px`;
  }

  function setDisabled(disabled) {
    for (const node of controlNodes) node.disabled = disabled;
    for (const entry of slotEntries) entry.input.disabled = disabled;
    for (const button of actionButtons) button.disabled = disabled;
  }

  function showError(error) {
    errorBox.hidden = false;
    errorBox.textContent = error instanceof Error ? error.message : String(error);
  }

  function clearError() {
    errorBox.hidden = true;
    errorBox.textContent = '';
  }

  function syncSlotControls() {
    for (const entry of slotEntries) {
      entry.input.checked = !(slotState?.disabled.has(entry.slot) ?? false);
    }
  }

  function syncControls() {
    if (!deck) {
      setDisabled(true);
      playButton.textContent = 'Play';
      playButton.setAttribute('aria-pressed', 'false');
      return;
    }
    const interactive = deck.enabled;
    setDisabled(!interactive);
    playButton.textContent = deck.state.playing ? 'Pause' : 'Play';
    playButton.setAttribute('aria-pressed', String(deck.state.playing));
    speedSelect.value = String(deck.state.speed);
    status.textContent = interactive
      ? `${deck.state.selectedActionId} · frame ${deck.state.frameIndex + 1}/${deck.frameCount} · ${deck.state.speed}x`
      : 'Waiting for the first drawn frame.';
    for (const button of actionButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.actionId === deck.state.selectedActionId));
    }
  }

  function renderOverlays() {
    gridLayer.hidden = !gridControl.input.checked;
    bodyGuideLayer.hidden = !guideControl.input.checked;
    overflowLayer.hidden = !overflowControl.input.checked;
    overflowLayer.replaceChildren();
    if (!deck || !overflowControl.input.checked) {
      overflowBadge.hidden = true;
      return;
    }
    const model = buildOverflowModel(deck.character, {
      actionId: deck.state.selectedActionId,
      frameIndex: deck.state.frameIndex,
    });
    if (!model.overflow) {
      overflowBadge.hidden = true;
      return;
    }
    for (const rect of comparisonOverflowOutlines(compareSelect.value, model.outline)) {
      const node = element('span', 'overflow-outline');
      node.style.left = `${rect.x * STAGE_SCALE}px`;
      node.style.top = `${rect.y * STAGE_SCALE}px`;
      node.style.width = `${rect.width * STAGE_SCALE}px`;
      node.style.height = `${rect.height * STAGE_SCALE}px`;
      overflowLayer.append(node);
    }
    overflowBadge.textContent = model.badge ? model.badge.text : '';
    overflowBadge.hidden = !model.badge;
  }

  function renderDiagnostics() {
    diagnosticsTable.body.replaceChildren();
    poseTable.body.replaceChildren();
    if (!deck) {
      diagnosticsError.hidden = true;
      diagnosticsError.textContent = '';
      return;
    }
    const model = buildDiagnosticsModel(deck.character);
    const current = buildDiagnosticsModel(deck.character, {
      actionId: deck.state.selectedActionId,
      frameIndex: deck.state.frameIndex,
    });
    diagnosticsError.hidden = !current.errorBanner;
    diagnosticsError.textContent = current.errorBanner ? current.errorBanner.text : '';
    if (model.rows.length === 0) {
      const row = document.createElement('tr');
      const cell = element('td', undefined, 'No diagnostics.');
      cell.colSpan = 4;
      row.append(cell);
      diagnosticsTable.body.append(row);
    } else {
      for (const entry of model.rows) {
        const row = document.createElement('tr');
        row.append(
          element('td', undefined, entry.code),
          element('td', undefined, entry.actionId),
          element('td', undefined, String(entry.frameIndex)),
          element('td', undefined, entry.path),
        );
        diagnosticsTable.body.append(row);
      }
    }
    for (const entry of model.poseCoverage) {
      if (entry.coverage.length === 0) {
        const row = document.createElement('tr');
        row.append(
          element('td', undefined, entry.actionId),
          element('td', undefined, '—'),
          element('td', undefined, '—'),
          element('td', undefined, '—'),
          element('td', undefined, ''),
        );
        poseTable.body.append(row);
        continue;
      }
      for (const coverage of entry.coverage) {
        const row = document.createElement('tr');
        row.append(
          element('td', undefined, entry.actionId),
          element('td', undefined, coverage.requested),
          element('td', undefined, coverage.resolved),
          element('td', undefined, coverage.source),
          element('td', undefined, coverage.partIds.join(', ')),
        );
        poseTable.body.append(row);
      }
    }
  }

  function drawCurrentFrame() {
    if (!deck || !context) return;
    const mode = compareSelect.value;
    const frame = deck.currentFrame;
    const baseFrame = mode !== 'off' && whitebox && frame
      ? whitebox.frames[deck.state.selectedActionId]?.frames[deck.state.frameIndex] ?? null
      : null;
    if (mode !== 'off' && baseFrame) {
      if (!deck.enabled) deck.draw(context);
      drawComparison(context, { mode, currentFrame: frame, baseFrame });
    } else {
      deck.draw(context);
    }
    renderOverlays();
    renderDiagnostics();
  }

  function renderQa() {
    qaList.replaceChildren();
    if (!report) return;
    qaSummary.textContent = `QA ${report.ok ? 'clean' : 'failed'} · checked ${report.checkedFrames} frames`;
    for (const row of report.actions) {
      const item = element('div', `qa-row${row.broken ? ' broken' : ''}`);
      const title = `${row.id} · ${row.checkedFrames}/${row.frameCount} checked${row.broken ? ' · broken' : ''}`;
      item.append(element('strong', undefined, title));
      if (row.diagnostics.length > 0) {
        const detail = row.diagnostics
          .map((entry) => `${entry.severity} ${entry.code} frame ${entry.frameIndex} ${entry.path}`)
          .join('\n');
        item.append(element('pre', undefined, detail));
      }
      qaList.append(item);
    }
  }

  function renderActions() {
    actionList.replaceChildren();
    actionButtons = [];
    if (!deck) return;
    const sections = [
      ['Presets', deck.state.presetIds],
      ['Extensions', deck.state.extensionIds],
    ];
    for (const [label, ids] of sections) {
      actionList.append(element('h3', undefined, label));
      for (const actionId of ids) {
        const button = element('button', 'deck-action', actionId);
        button.type = 'button';
        button.dataset.actionId = actionId;
        button.disabled = true;
        button.addEventListener('click', () => {
          try {
            clearError();
            deck.selectAction(actionId);
            syncControls();
          } catch (error) {
            showError(error);
          }
        });
        actionList.append(button);
        actionButtons.push(button);
      }
    }
  }

  function deckOptions() {
    return {
      ...options,
      onFrame: () => {
        if (!deck || suppressFrameRender) return;
        drawCurrentFrame();
        syncControls();
      },
    };
  }

  function load(nextInput) {
    const bundle = nextInput?.bundle ?? nextInput;
    let nextDeck;
    let nextWhitebox;
    let nextSlotState;
    try {
      nextDeck = createDeck(bundle, deckOptions());
      nextWhitebox = buildWhiteboxCharacter(bundle);
      nextSlotState = { source: bundle, derived: bundle, disabled: new Set() };
    } catch (error) {
      showError(error);
      throw error;
    }
    deck?.pause();
    deck = nextDeck;
    whitebox = nextWhitebox;
    slotState = nextSlotState;
    report = buildQaReport(deck.character);
    compareSelect.value = 'off';
    setCanvasSize(STAGE_SIZE, STAGE_SIZE);
    clearError();
    renderActions();
    renderQa();
    syncSlotControls();
    options.onPhase?.('compiled');
    drawCurrentFrame();
    options.onPhase?.('drawn');
    syncControls();
    options.onPhase?.('enabled');
    return deck;
  }

  function applySlotToggle(slot, enabled) {
    if (!slotState) return;
    let nextState;
    let nextDeck;
    let nextWhitebox;
    try {
      nextState = setSlotEnabled(slotState, slot, enabled);
      nextDeck = createDeck(nextState.derived, deckOptions());
      nextWhitebox = buildWhiteboxCharacter(nextState.derived);
    } catch (error) {
      syncSlotControls();
      showError(error);
      return;
    }
    const previousAction = deck?.state.selectedActionId;
    deck?.pause();
    slotState = nextState;
    deck = nextDeck;
    whitebox = nextWhitebox;
    report = buildQaReport(deck.character);
    suppressFrameRender = true;
    try {
      if (previousAction && deck.actionIds.includes(previousAction)) {
        deck.selectAction(previousAction);
      }
      clearError();
    } catch (error) {
      showError(error);
    } finally {
      suppressFrameRender = false;
    }
    renderQa();
    drawCurrentFrame();
    syncSlotControls();
    syncControls();
  }

  playButton.addEventListener('click', () => {
    if (!deck) return;
    try {
      clearError();
      if (deck.state.playing) deck.pause();
      else deck.play();
      syncControls();
    } catch (error) {
      showError(error);
    }
  });
  stepButton.addEventListener('click', () => {
    if (!deck) return;
    try {
      clearError();
      deck.step();
      syncControls();
    } catch (error) {
      showError(error);
    }
  });
  restartButton.addEventListener('click', () => {
    if (!deck) return;
    try {
      clearError();
      deck.restart();
      syncControls();
    } catch (error) {
      showError(error);
    }
  });
  speedSelect.addEventListener('change', () => {
    if (!deck) return;
    try {
      clearError();
      deck.setSpeed(Number(speedSelect.value));
      syncControls();
    } catch (error) {
      showError(error);
    }
  });
  compareSelect.addEventListener('change', () => {
    if (!deck) return;
    try {
      clearError();
      const size = compareSelect.value === 'off'
        ? { width: STAGE_SIZE, height: STAGE_SIZE }
        : comparisonCanvasSize(compareSelect.value);
      setCanvasSize(size.width, size.height);
      drawCurrentFrame();
      syncControls();
    } catch (error) {
      showError(error);
    }
  });
  for (const control of [gridControl.input, guideControl.input, overflowControl.input]) {
    control.addEventListener('change', () => renderOverlays());
  }
  for (const entry of slotEntries) {
    entry.input.addEventListener('change', () => applySlotToggle(entry.slot, entry.input.checked));
  }
  cycleButton.addEventListener('click', () => {
    if (!deck || !report) return;
    try {
      clearError();
      runAutoCycle(deck.state, report);
      renderQa();
      syncControls();
    } catch (error) {
      showError(error);
    }
  });

  setCanvasSize(STAGE_SIZE, STAGE_SIZE);
  syncControls();
  if (input) load(input);
  return {
    element: panel,
    load,
    getDeck: () => deck,
    getReport: () => report,
    getSlotState: () => slotState,
    getWhitebox: () => whitebox,
  };
}

function sortViewerFiles(files) {
  return [...files].sort((a, b) => {
    const left = a.webkitRelativePath || a.name || '';
    const right = b.webkitRelativePath || b.name || '';
    if (left < right) return -1;
    if (left > right) return 1;
    return 0;
  });
}

function formatViewerError(error) {
  if (error && Array.isArray(error.issues) && error.issues.length > 0) {
    return error.issues.map((issue) => `${issue.code} ${issue.path}: ${issue.message}`).join('\n');
  }
  return error instanceof Error ? error.message : String(error);
}

async function walkDroppedEntry(entry, path, collected) {
  if (entry.isFile) {
    const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
    if (path) {
      try {
        Object.defineProperty(file, 'webkitRelativePath', { value: path });
      } catch {
        collected.push(file);
        return;
      }
    }
    collected.push(file);
    return;
  }
  if (!entry.isDirectory) return;
  const reader = entry.createReader();
  while (true) {
    const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
    if (batch.length === 0) break;
    for (const child of batch) {
      await walkDroppedEntry(child, path ? `${path}/${child.name}` : child.name, collected);
    }
  }
}

async function collectDroppedFiles(transfer) {
  const items = transfer && transfer.items ? Array.from(transfer.items) : [];
  const captured = [];
  for (const item of items) {
    const entry = typeof item.webkitGetAsEntry === 'function' ? item.webkitGetAsEntry() : null;
    if (entry) {
      captured.push({ entry });
    } else {
      const file = typeof item.getAsFile === 'function' ? item.getAsFile() : null;
      if (file) captured.push({ file });
    }
  }
  const fallbackFiles = captured.length === 0 && transfer && transfer.files
    ? Array.from(transfer.files)
    : [];
  const collected = [];
  for (const item of captured) {
    if (item.file) {
      collected.push(item.file);
    } else {
      await walkDroppedEntry(item.entry, item.entry.isDirectory ? item.entry.name : '', collected);
    }
  }
  return captured.length === 0 ? fallbackFiles : collected;
}

export function startViewer(doc = document) {
  const byId = (id) => doc.getElementById(id);
  const dropZone = byId('drop-zone');
  const fileInput = byId('file-input');
  const folderInput = byId('folder-input');
  const extensionInput = byId('extension-input');
  const statusOutput = byId('status');
  const bundleOutput = byId('bundle-id');
  const extensionOutput = byId('extension-ids');
  const pendingOutput = byId('pending-extensions');
  const errorBox = byId('error');
  const diagnosticsOutput = byId('diagnostics');
  const appRoot = byId('viewer-root');
  if (!appRoot) throw new Error('Missing viewer root');
  const app = mountViewerApp(appRoot, null);

  let currentInput = null;
  let pendingExtensionFiles = [];

  const renderLoaded = () => {
    bundleOutput.textContent = currentInput ? currentInput.bundle.id : 'none';
    extensionOutput.textContent = currentInput
      ? (currentInput.bundle.actionExtensions || []).map((entry) => entry.id).join(', ') || 'none'
      : 'none';
    pendingOutput.textContent = pendingExtensionFiles.map((file) => file.name).join(', ') || 'none';
    const issues = currentInput ? currentInput.diagnostics : [];
    diagnosticsOutput.textContent = issues.length > 0
      ? issues.map((issue) => `${issue.code} ${issue.path}: ${issue.message}`).join('\n')
      : 'none';
  };

  const applyExtensions = async (files) => {
    const sorted = sortViewerFiles(files);
    if (!currentInput) {
      const retained = sortViewerFiles([...pendingExtensionFiles, ...sorted]);
      await loadViewerExtensions(retained);
      pendingExtensionFiles = retained;
      renderLoaded();
      return;
    }
    const patch = await loadViewerExtensions(sorted);
    const combined = [
      ...(currentInput.bundle.actionExtensions || []),
      ...patch.bundlePatch.actionExtensions,
    ];
    const candidate = { ...currentInput.bundle, actionExtensions: combined };
    const result = validateV2Bundle(candidate);
    if (!result.ok) throw new V2ValidationError(result.issues);
    const nextInput = {
      bundle: candidate,
      diagnostics: [...currentInput.diagnostics, ...patch.diagnostics],
    };
    app.load(nextInput);
    currentInput = nextInput;
    renderLoaded();
  };

  const applyCharacter = async (files) => {
    const sorted = sortViewerFiles(files);
    const combined = pendingExtensionFiles.length > 0
      ? sortViewerFiles([...sorted, ...pendingExtensionFiles])
      : sorted;
    const input = combined.length === 1 && (combined[0].name || '').toLowerCase().endsWith('.zip')
      ? await loadViewerZip(combined[0])
      : await loadViewerFiles(combined);
    app.load(input);
    currentInput = input;
    pendingExtensionFiles = [];
    renderLoaded();
  };

  const isPlainJsonFiles = (files) => files.length > 0 && files.every((file) =>
    !file.webkitRelativePath && (file.name || '').toLowerCase().endsWith('.json'));

  const isExtensionJsonFile = async (file) => {
    try {
      const value = JSON.parse(await file.text());
      return value !== null
        && typeof value === 'object'
        && !Array.isArray(value)
        && value.schemaVersion === 'pxs-action-ext/2.0';
    } catch {
      return false;
    }
  };

  const routeFiles = async (files) => {
    const list = Array.from(files || []);
    if (list.length === 0) return;
    if (isPlainJsonFiles(list)) {
      const extensionFiles = [];
      const characterFiles = [];
      for (const file of list) {
        if (await isExtensionJsonFile(file)) extensionFiles.push(file);
        else characterFiles.push(file);
      }
      if (characterFiles.length > 0) {
        await applyCharacter([...characterFiles, ...extensionFiles]);
        return;
      }
      await applyExtensions(extensionFiles);
      return;
    }
    await applyCharacter(list);
  };

  const run = async (action) => {
    errorBox.hidden = true;
    errorBox.textContent = '';
    statusOutput.textContent = 'Loading';
    try {
      await action();
      statusOutput.textContent = 'Loaded';
    } catch (error) {
      statusOutput.textContent = 'Rejected';
      errorBox.hidden = false;
      errorBox.textContent = formatViewerError(error);
      renderLoaded();
    }
  };

  fileInput.addEventListener('change', () => {
    const files = Array.from(fileInput.files || []);
    fileInput.value = '';
    void run(() => routeFiles(files));
  });
  folderInput.addEventListener('change', () => {
    const files = Array.from(folderInput.files || []);
    folderInput.value = '';
    void run(() => routeFiles(files));
  });
  extensionInput.addEventListener('change', () => {
    const files = Array.from(extensionInput.files || []);
    extensionInput.value = '';
    void run(() => applyExtensions(files));
  });
  dropZone.addEventListener('dragover', (event) => {
    event.preventDefault();
    dropZone.classList.add('drag-over');
  });
  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('drag-over');
  });
  dropZone.addEventListener('drop', (event) => {
    event.preventDefault();
    dropZone.classList.remove('drag-over');
    void run(async () => {
      const files = await collectDroppedFiles(event.dataTransfer);
      await routeFiles(files);
    });
  });

  renderLoaded();
  return app;
}
