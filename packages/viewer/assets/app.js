import { DECK_SPEEDS, createDeck } from './deck.js';
import { buildQaReport, runAutoCycle } from './qa.js';

const STAGE_SIZE = 64;
const STAGE_SCALE = 4;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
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
  const cycleButton = element('button', undefined, 'Run auto-cycle');
  cycleButton.type = 'button';
  controls.append(playButton, stepButton, restartButton, speedLabel, cycleButton);

  const layout = element('div', 'deck-layout');
  const stageWrap = element('div', 'stage-surface deck-stage-wrap');
  const canvas = document.createElement('canvas');
  canvas.className = 'deck-stage';
  canvas.width = STAGE_SIZE;
  canvas.height = STAGE_SIZE;
  canvas.style.width = `${STAGE_SIZE * STAGE_SCALE}px`;
  canvas.style.height = `${STAGE_SIZE * STAGE_SCALE}px`;
  stageWrap.append(canvas);
  const context = canvas.getContext('2d');
  const actionList = element('div', 'deck-actions');
  layout.append(stageWrap, actionList);

  const status = element('p', 'deck-status', 'Load a character bundle to enable the deck.');
  const errorBox = element('p', 'error', '');
  errorBox.setAttribute('role', 'alert');
  errorBox.hidden = true;
  const qaSummary = element('p', 'deck-status', 'QA not run.');
  const qaList = element('div', 'qa-report');
  panel.append(heading, controls, layout, status, errorBox, qaSummary, qaList);
  root.append(panel);

  const controlNodes = [playButton, stepButton, restartButton, speedSelect, cycleButton];
  let deck = null;
  let report = null;
  let actionButtons = [];

  function setDisabled(disabled) {
    for (const node of controlNodes) node.disabled = disabled;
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

  function drawCurrentFrame() {
    if (!deck || !context) return;
    deck.draw(context);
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

  function load(nextInput) {
    const bundle = nextInput?.bundle ?? nextInput;
    let nextDeck;
    try {
      nextDeck = createDeck(bundle, {
        ...options,
        onFrame: () => {
          if (!deck) return;
          drawCurrentFrame();
          syncControls();
        },
      });
    } catch (error) {
      showError(error);
      throw error;
    }
    deck?.pause();
    deck = nextDeck;
    report = buildQaReport(deck.character);
    clearError();
    renderActions();
    renderQa();
    drawCurrentFrame();
    syncControls();
    return deck;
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
  cycleButton.addEventListener('click', () => {
    if (!deck || !report) return;
    try {
      clearError();
      runAutoCycle(deck, report);
      renderQa();
      syncControls();
    } catch (error) {
      showError(error);
    }
  });

  syncControls();
  if (input) load(input);
  return {
    element: panel,
    load,
    getDeck: () => deck,
    getReport: () => report,
  };
}
