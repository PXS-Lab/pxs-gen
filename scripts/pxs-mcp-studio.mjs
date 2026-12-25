// <define:__PXS_UI_HTML__>
var define_PXS_UI_HTML_default = { "file-viewer.html": `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<title>PXS-Rig Viewer</title>
<style>
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--shell);
  }
  body {
    font-family: var(--font-sans);
    color: var(--ink);
    font-size: 12px;
    line-height: 1.45;
  }
  button, select { font-family: inherit; }
  button:disabled, select:disabled { cursor: not-allowed; opacity: 0.42; }
  .pxs-btn:hover:not(:disabled) { background: var(--surface-hover); border-color: var(--line-strong); }
  .pxs-btn-primary:hover:not(:disabled) { background: var(--accent-hover); border-color: var(--accent-hover); }

  #viewer {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100vh;
    margin: 0;
    padding: 0;
    background: var(--shell);
    color: var(--ink);
    overflow: hidden;
  }
  .file-header {
    height: 44px;
    padding: 0 16px;
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
  }
  .header-left { min-width: 0; display: flex; align-items: center; gap: 8px; flex: 1 1 auto; }
  #file-name { font-size: 13px; font-weight: 600; min-width: 0; }
  #status { font-size: 12px; color: var(--ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #status.error { color: var(--danger); }
  .header-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
  .header-btn { height: 26px; padding: 0 8px; font-size: 12px; font-weight: 400; white-space: nowrap; }

  #stage {
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    border-bottom: 1px solid var(--line);
  }
  #canvas {
    position: relative;
    z-index: 2;
    display: block;
    width: auto;
    height: auto;
    image-rendering: pixelated;
    image-rendering: crisp-edges;
  }
  .stage-tl { top: 12px; left: 12px; }
  .stage-tr { top: 12px; right: 12px; }
  .stage-bl { bottom: 12px; left: 12px; }
  .stage-br { bottom: 12px; right: 12px; padding: 0 8px; height: 28px; font-size: 11px; color: var(--float-ink); }
  .stage-transport { opacity: 0.92; transition: opacity var(--dur-btn) var(--ease); }
  #stage:hover .stage-transport, #stage:focus-within .stage-transport { opacity: 1; }
  .bd-swatch { width: 14px; height: 14px; border-radius: 50%; display: block; border: 1px solid var(--float-line); }
  .bd-darkroom { background: radial-gradient(circle at 35% 35%, var(--darkroom-center), var(--darkroom-edge)); }
  .bd-paper { background: radial-gradient(circle at 35% 35%, var(--paper-center), var(--paper-edge)); }
  .bd-alpha {
    background-color: var(--alpha-a);
    background-image: linear-gradient(45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(-45deg, var(--alpha-b) 25%, transparent 25%);
    background-size: 6px 6px;
  }
  .zoom-btn, .transport-btn {
    height: 24px;
    min-width: 24px;
    padding: 0 4px;
    border: 0;
    border-radius: var(--r-xs);
    background: transparent;
    color: var(--float-ink);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease);
  }
  .zoom-btn:hover, .transport-btn:hover { background: var(--surface-hover); }
  .zoom-readout { font-family: var(--font-mono); font-weight: 400; min-width: 32px; font-variant-numeric: tabular-nums; }
  #play { min-width: 48px; font-weight: 400; font-size: 11px; }
  #flip[aria-pressed="true"] { color: var(--accent); background: var(--accent-soft); }
  #frame-label { font-size: 11px; font-variant-numeric: tabular-nums; }

  .timeline-row {
    height: 40px;
    padding: 0 16px;
    display: flex;
    align-items: center;
    border-bottom: 1px solid var(--line);
    flex-shrink: 0;
  }
  #timeline { display: flex; flex-wrap: nowrap; align-items: center; gap: 4px; flex: 1 1 auto; min-width: 0; overflow-x: auto; }
  .timeline-frame {
    min-width: 28px;
    height: 24px;
    padding: 0 6px;
    border: 1px solid transparent;
    border-radius: var(--r-xs);
    background: var(--surface);
    color: var(--ink-2);
    font-family: var(--font-mono);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    flex-shrink: 0;
    transition: background-color var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease);
  }
  .timeline-frame:hover { background: var(--surface-hover); color: var(--ink); }
  .timeline-frame.active { background: var(--accent); color: var(--on-accent); }

  #controls {
    padding: 8px 16px;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 8px;
    border-bottom: 1px solid var(--line);
    flex-shrink: 0;
  }
  .control-item { position: relative; display: inline-flex; align-items: center; }
  .picker-btn { height: 28px; padding: 0 8px; font-weight: 400; }
  .action-static { cursor: default; height: 28px; color: var(--ink); }
  .action-menu {
    position: absolute;
    bottom: calc(100% + 4px);
    left: 0;
    z-index: 30;
    width: 216px;
    max-height: 280px;
    overflow-y: auto;
    padding: 4px;
  }
  .menu-group-label { padding: 4px 8px; font-size: 11px; font-weight: 600; color: var(--ink-3); }
  .menu-item {
    display: flex;
    width: 100%;
    align-items: center;
    justify-content: space-between;
    padding: 4px 8px;
    border: 0;
    border-radius: var(--r-xs);
    background: transparent;
    color: var(--ink);
    font-size: 12px;
    text-align: left;
    cursor: pointer;
    transition: background-color var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease);
  }
  .menu-item:hover { background: var(--surface-hover); }
  .menu-item[aria-selected="true"] { background: var(--accent-soft); color: var(--accent); }

  .pxs-select {
    height: 28px;
    padding: 0 8px;
    border-radius: var(--r-sm);
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
    font-size: 12px;
    cursor: pointer;
    transition: border-color var(--dur-btn) var(--ease), background-color var(--dur-btn) var(--ease);
  }
  .pxs-select:hover:not(:disabled) { border-color: var(--line-strong); background: var(--surface-hover); }

  .palette-row { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .palette-btn { height: 28px; padding: 0 6px; }
  .layer-row { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .pill-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ink-3); display: inline-block; }
  .layer-pill[aria-pressed="true"] .pill-dot { background: var(--accent); }
  .headgear-reason { flex-basis: 100%; font-size: 11px; color: var(--ink-2); }

  #error {
    margin: 16px;
    padding: 12px;
    border: 1px solid var(--danger);
    border-radius: var(--r-md);
    background: var(--danger-soft);
    color: var(--ink);
    font-size: 12px;
    line-height: 1.45;
    overflow-wrap: anywhere;
    flex-shrink: 0;
  }

  #conflict-banner { flex-shrink: 0; border-bottom: 1px solid var(--line); }
  .conflict-copy { display: flex; align-items: flex-start; gap: 8px; min-width: 0; flex: 1 1 auto; }
  .conflict-copy-text { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  #conflict-detail { font-size: 11px; color: var(--ink-2); overflow-wrap: anywhere; }
  .reload-btn { flex-shrink: 0; }

  .save-bar {
    min-height: 48px;
    padding: 8px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-shrink: 0;
  }
  .save-status-group { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1 1 auto; font-size: 12px; color: var(--ink-2); flex-wrap: wrap; }
  .dirty-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); display: inline-block; flex-shrink: 0; }
  #save-status { font-size: 11px; color: var(--ink-2); overflow-wrap: anywhere; }
  #save-outfit { flex-shrink: 0; }

  #overlay-scrim { position: absolute; inset: 0; z-index: 18; background: rgba(0, 0, 0, 0.34); }
  .details-popover, .code-drawer {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: min(560px, calc(100% - 32px));
    z-index: 20;
    display: flex;
    flex-direction: column;
    max-height: calc(100% - 64px);
    overflow: hidden;
  }
  .popover-head {
    min-height: 44px;
    padding: 4px 8px 4px 16px;
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
  }
  .popover-title { font-size: 14px; font-weight: 600; }
  .popover-close { width: 26px; height: 26px; padding: 0; font-size: 14px; font-weight: 400; }
  .popover-body { padding: 12px 16px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; }
  .spec-grid { margin: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 4px 12px; }
  .spec-item { display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 4px 0; border-bottom: 1px solid var(--line); }
  .spec-key { font-size: 11px; color: var(--ink-2); }
  .spec-val { font-family: var(--font-mono); font-size: 11px; font-variant-numeric: tabular-nums; color: var(--ink); overflow-wrap: anywhere; }
  .shortcuts-title { font-size: 11px; font-weight: 600; color: var(--ink-2); margin-bottom: 4px; }
  .shortcut-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 2px 0; font-size: 11px; color: var(--ink-2); }
  .kbd { font-family: var(--font-mono); color: var(--ink); background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-xs); padding: 0 4px; }

  .code-tabs { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .code-tab { height: 28px; padding: 0 8px; border: 1px solid transparent; border-radius: var(--r-sm); background: transparent; color: var(--ink-2); font-size: 12px; cursor: pointer; transition: background-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease); }
  .code-tab[aria-selected="true"] { background: var(--accent-soft); color: var(--accent); border-color: var(--accent-ring); }
  .code-meta { padding: 8px 16px 0; font-size: 11px; color: var(--ink-3); }
  #code-path { font-size: 11px; color: var(--ink-2); display: block; }
  .code-body { padding: 8px 16px; overflow-y: auto; }
  #code-snippet { display: block; max-height: 240px; overflow: auto; margin: 0; font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
  .code-foot { padding: 0 16px 12px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  #code-status { font-size: 11px; color: var(--ink-2); }
</style>
<style id="pxs-atelier-shared">
:root, [data-theme="dark"] {
  --canvas: #0d0f13;
  --shell: #13161c;
  --surface: #1a1e26;
  --surface-hover: #232833;
  --surface-active: #2a303d;
  --line: #ffffff14;
  --line-strong: #ffffff24;
  --ink: #eef0f4;
  --ink-2: #98a1b2;
  --ink-3: #697386;
  --accent: #e5a94c;
  --accent-hover: #f0be6e;
  --accent-soft: #e5a94c24;
  --accent-ring: #e5a94c6b;
  --on-accent: #181207;
  --ok: #5bbd82;
  --ok-soft: #5bbd8221;
  --warn: #e5a94c;
  --warn-soft: #e5a94c21;
  --danger: #e06c65;
  --danger-soft: #e06c6521;
  --float-bg: #101319c7;
  --float-line: #ffffff1c;
  --float-ink: #eef0f4;
  --darkroom-center: #222735;
  --darkroom-mid: #141720;
  --darkroom-edge: #0c0e13;
  --darkroom-horizon: #ffffff38;
  --paper-base: #ebe1cd;
  --paper-center: #f4ecdc;
  --paper-mid: #e4d6bd;
  --paper-edge: #d8c7aa;
  --paper-grid: #5c432224;
  --paper-horizon: #5c43225c;
  --alpha-a: #1a1e26;
  --alpha-b: #252a35;
  --background-100: #13161c;
  --background-200: #1a1e26;
  --background-300: #232833;
  --gray-1000: #eef0f4;
  --gray-900: #98a1b2;
  --amber-700: #e5a94c;
  --red-700: #e06c65;
  color-scheme: dark;
}
[data-theme="light"] {
  --canvas: #f6f5f2;
  --shell: #ffffff;
  --surface: #efede8;
  --surface-hover: #e6e3dc;
  --surface-active: #dcd8cf;
  --line: #14161c17;
  --line-strong: #14161c29;
  --ink: #17191f;
  --ink-2: #5c6370;
  --ink-3: #7d8492;
  --accent: #b87014;
  --accent-hover: #9c5c0c;
  --accent-soft: #b870141a;
  --accent-ring: #b870145c;
  --on-accent: #ffffff;
  --ok: #267c4b;
  --ok-soft: #267c4b1a;
  --warn: #b87014;
  --warn-soft: #b870141a;
  --danger: #c0392b;
  --danger-soft: #c0392b17;
  --float-bg: #ffffffd6;
  --float-line: #14161c1f;
  --float-ink: #17191f;
  --darkroom-center: #222735;
  --darkroom-mid: #141720;
  --darkroom-edge: #0c0e13;
  --darkroom-horizon: #ffffff38;
  --paper-base: #ebe1cd;
  --paper-center: #f4ecdc;
  --paper-mid: #e4d6bd;
  --paper-edge: #d8c7aa;
  --paper-grid: #5c432224;
  --paper-horizon: #5c43225c;
  --alpha-a: #f0eee9;
  --alpha-b: #dedad1;
  --background-100: #ffffff;
  --background-200: #efede8;
  --background-300: #e6e3dc;
  --gray-1000: #17191f;
  --gray-900: #5c6370;
  --amber-700: #b87014;
  --red-700: #c0392b;
  color-scheme: light;
}
:root {
  --font-sans: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  --r-xs: 4px;
  --r-sm: 6px;
  --r-md: 8px;
  --r-lg: 12px;
  --r-pill: 999px;
  --s-1: 4px;
  --s-2: 8px;
  --s-3: 12px;
  --s-4: 16px;
  --s-5: 20px;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --dur-fast: 110ms;
  --dur-cell: 120ms;
  --dur-btn: 140ms;
  --dur-toast: 160ms;
  --shadow-pop: 0 12px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px var(--line-strong);
  --shadow-toast: 0 8px 24px rgba(0, 0, 0, 0.35);
}
[data-theme="light"] {
  --shadow-pop: 0 12px 28px rgba(20, 22, 28, 0.14), 0 0 0 1px var(--line-strong);
}
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.pxs-mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
.pxs-truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pxs-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.pxs-stage { position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden; user-select: none; }
.pxs-stage[data-backdrop="darkroom"] { background: radial-gradient(circle at 50% 48%, var(--darkroom-center) 0%, var(--darkroom-mid) 55%, var(--darkroom-edge) 100%); }
.pxs-stage[data-backdrop="paper"] { background-color: var(--paper-base); background-image: radial-gradient(var(--paper-grid) 1px, transparent 1px), radial-gradient(circle at 50% 46%, var(--paper-center) 0%, var(--paper-mid) 72%, var(--paper-edge) 100%); background-size: 12px 12px, 100% 100%; }
.pxs-stage[data-backdrop="alpha"] { background-color: var(--alpha-a); background-image: linear-gradient(45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(-45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--alpha-b) 75%), linear-gradient(-45deg, transparent 75%, var(--alpha-b) 75%); background-size: 16px 16px; background-position: 0 0, 0 8px, 8px -8px, -8px 0; }
.pxs-ground-line { position: absolute; left: -34%; right: -34%; top: var(--pxs-ground-top, 88%); height: 1px; pointer-events: none; z-index: 1; background: linear-gradient(90deg, transparent 0%, var(--darkroom-horizon) 22%, var(--darkroom-horizon) 78%, transparent 100%); }
[data-backdrop="paper"] .pxs-ground-line { height: 0; background: none; border-top: 1px dashed var(--paper-horizon); }
[data-backdrop="alpha"] .pxs-ground-line { display: none; }
.pxs-canvas { image-rendering: pixelated; }
.pxs-float { position: absolute; z-index: 4; display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: var(--r-sm); background: var(--float-bg); border: 1px solid var(--float-line); backdrop-filter: blur(8px); color: var(--float-ink); }
.pxs-backdrop-btn { flex: 0 0 22px; width: 22px; height: 22px; padding: 0; aspect-ratio: 1; border: 0; border-radius: 50%; background: transparent; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background-color var(--dur-btn) var(--ease); }
.pxs-backdrop-btn[aria-pressed="true"] { box-shadow: inset 0 0 0 1.5px var(--accent); }
.pxs-backdrop-btn .bd-swatch { flex: 0 0 14px; width: 14px; height: 14px; aspect-ratio: 1; border-radius: 50%; }
.pxs-stage-rig-wrap { position: relative; z-index: 2; display: inline-flex; align-items: center; justify-content: center; line-height: 0; }
.pxs-swatch-dots { display: inline-flex; align-items: center; padding-left: 4px; }
.pxs-swatch-dots i { width: 8px; height: 8px; border-radius: 50%; display: block; margin-left: -4px; border: 1px solid var(--shell); }
.pxs-compass { display: inline-grid; grid-template-columns: repeat(3, 20px); grid-template-rows: repeat(3, 18px); gap: 2px; padding: 2px; border-radius: var(--r-sm); background: var(--surface); vertical-align: middle; }
.pxs-compass-cell { width: 20px; height: 18px; padding: 0; border: 0; border-radius: 3px; font-family: var(--font-mono); font-size: 8px; font-weight: 600; letter-spacing: -0.02em; color: var(--ink-2); background: transparent; display: inline-flex; align-items: center; justify-content: center; transition: background-color var(--dur-cell) var(--ease), color var(--dur-cell) var(--ease); }
.pxs-compass-cell:hover:not(:disabled) { background: var(--surface-active); color: var(--ink); }
.pxs-compass-cell[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); }
.pxs-compass-cell:disabled { opacity: 0.22; cursor: not-allowed; }
.pxs-compass-center { width: 20px; height: 18px; display: inline-flex; align-items: center; justify-content: center; }
.pxs-compass-center::after { content: ""; width: 4px; height: 4px; border-radius: 50%; background: var(--ink-3); }
.pxs-pill { display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 8px; border-radius: var(--r-pill); border: 1px solid transparent; background: var(--surface); color: var(--ink-2); font: 400 11px/1.45 var(--font-sans); cursor: pointer; transition: background-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease); }
.pxs-pill[aria-pressed="true"] { background: var(--accent-soft); color: var(--accent); border-color: var(--accent-ring); }
.pxs-btn { display: inline-flex; align-items: center; justify-content: center; gap: 4px; height: 30px; padding: 0 12px; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--surface); color: var(--ink); font: 500 12px/1.45 var(--font-sans); cursor: pointer; transition: background-color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease); }
.pxs-btn:hover:not(:disabled) { background: var(--surface-hover); border-color: var(--line-strong); }
.pxs-btn-primary { background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600; }
.pxs-btn-primary:hover:not(:disabled) { background: var(--accent-hover); border-color: var(--accent-hover); }
.pxs-btn-outline { background: var(--accent-soft); border-color: var(--accent-ring); color: var(--accent); }
.pxs-btn-ghost { background: transparent; border-color: transparent; color: var(--ink-2); }
.pxs-btn:disabled, .pxs-pill:disabled { opacity: 0.42; cursor: not-allowed; }
.pxs-popover { background: var(--shell); color: var(--ink); border-radius: var(--r-lg); box-shadow: var(--shadow-pop); border: 1px solid var(--line-strong); }
.pxs-code-block { background: var(--canvas); color: var(--ink); border: 1px solid var(--line); border-radius: var(--r-md); padding: 12px; font: 400 11.5px/1.55 var(--font-mono); font-variant-numeric: tabular-nums; white-space: pre-wrap; word-break: break-word; overflow-x: auto; }
.pxs-refine-input { height: 30px; padding: 0 8px; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--shell); color: var(--ink); font: 400 12px/1.45 var(--font-sans); }
.pxs-refine-input::placeholder { color: var(--ink-3); }
.pxs-conflict-banner { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px; background: var(--danger-soft); border-top: 1px solid var(--danger); color: var(--ink); font: 400 12px/1.45 var(--font-sans); }
.pxs-toast { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); background: var(--ink); color: var(--canvas); border-radius: var(--r-pill); padding: 8px 12px; box-shadow: var(--shadow-toast); pointer-events: none; font: 500 12px/1.45 var(--font-sans); transition: opacity var(--dur-toast) var(--ease), transform var(--dur-toast) var(--ease); }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}
</style>
</head>
<body>
<main id="viewer">
  <header class="file-header">
    <div class="header-left">
      <strong id="file-name" class="pxs-truncate" translate="no">PXS-Rig</strong>
      <span id="status" role="status" aria-live="polite"></span>
    </div>
    <div class="header-actions">
      <button id="details-toggle" type="button" class="pxs-btn pxs-btn-ghost header-btn" aria-expanded="false" aria-controls="details-popover">ⓘ Details</button>
      <button id="code-toggle" type="button" class="pxs-btn pxs-btn-outline header-btn" aria-expanded="false" aria-controls="code-drawer">Get Code</button>
    </div>
  </header>

  <div id="stage" class="pxs-stage" data-backdrop="darkroom">
    <div id="stage-rig-wrap" class="pxs-stage-rig-wrap">
      <canvas id="canvas" class="pxs-canvas" width="192" height="240" aria-label="PXS-Rig character canvas"></canvas>
      <div class="pxs-ground-line" aria-hidden="true"></div>
    </div>
    <div id="backdrop-group" class="pxs-float stage-tl" role="group" aria-label="Backdrop">
      <button id="backdrop-darkroom" type="button" class="pxs-backdrop-btn" data-material="darkroom" aria-pressed="true" title="Darkroom"><span class="bd-swatch bd-darkroom" aria-hidden="true"></span></button>
      <button id="backdrop-paper" type="button" class="pxs-backdrop-btn" data-material="paper" aria-pressed="false" title="Warm paper"><span class="bd-swatch bd-paper" aria-hidden="true"></span></button>
      <button id="backdrop-alpha" type="button" class="pxs-backdrop-btn" data-material="alpha" aria-pressed="false" title="Alpha grid"><span class="bd-swatch bd-alpha" aria-hidden="true"></span></button>
    </div>
    <div id="zoom-group" class="pxs-float stage-tr" role="group" aria-label="Zoom">
      <button id="zoom-out" type="button" class="zoom-btn" aria-label="Zoom out">−</button>
      <button id="zoom-auto" type="button" class="zoom-btn zoom-readout" title="Auto fit"><span id="zoom-label" class="pxs-mono" translate="no">2×</span></button>
      <button id="zoom-in" type="button" class="zoom-btn" aria-label="Zoom in">+</button>
    </div>
    <div class="pxs-float stage-bl stage-transport" role="group" aria-label="Playback">
      <button id="prev-frame" type="button" class="transport-btn" title="←" aria-label="Previous frame">←</button>
      <button id="play" type="button" class="transport-btn" aria-label="Pause">Pause</button>
      <button id="step" type="button" class="transport-btn" title="→" aria-label="Next frame">→</button>
      <button id="flip" type="button" class="transport-btn" aria-pressed="false" aria-label="Flip horizontal">⇋</button>
    </div>
    <div class="pxs-float stage-br stage-transport"><span id="frame-label" class="pxs-mono" translate="no">Frame 1 / 1</span></div>
  </div>

  <div id="error" role="alert" hidden></div>

  <div class="timeline-row">
    <div id="timeline" role="group" aria-label="Frame timeline"></div>
  </div>

  <div id="controls">
    <div id="motion-group" class="control-item">
      <button id="action-toggle" type="button" class="pxs-btn picker-btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="action-menu">Idle</button>
      <span id="action-static" class="pxs-pill action-static" translate="no" hidden></span>
      <div id="action-menu" class="pxs-popover action-menu" role="listbox" hidden></div>
    </div>
    <div id="direction-group" class="control-item" hidden>
      <div id="compass" class="pxs-compass" role="group"></div>
    </div>
    <div id="palette-group" class="palette-row" role="group"></div>
    <div id="outfit-group" class="control-item" hidden>
      <select id="outfit" class="pxs-select" aria-label="Outfit"></select>
    </div>
    <div id="layer-group" class="layer-row">
      <button id="weapon-toggle" type="button" class="pxs-pill layer-pill" aria-pressed="false" hidden><span class="pill-dot" aria-hidden="true"></span><span id="weapon-label">Weapon</span></button>
      <button id="headgear-toggle" type="button" class="pxs-pill layer-pill" aria-pressed="false" title="" hidden><span class="pill-dot" aria-hidden="true"></span><span id="headgear-label">Headgear</span></button>
      <button id="vfx-toggle" type="button" class="pxs-pill layer-pill" aria-pressed="false" title="" hidden><span class="pill-dot" aria-hidden="true"></span><span id="vfx-label">VFX</span></button>
    </div>
    <span id="headgear-reason" class="headgear-reason" hidden></span>
  </div>

  <div id="conflict-banner" class="pxs-conflict-banner" role="alert" hidden>
    <div class="conflict-copy">
      <div class="conflict-copy-text">
        <span id="conflict-title">File changed on disk since you opened it.</span>
        <span id="conflict-detail"></span>
      </div>
    </div>
    <button id="reload-file" type="button" class="pxs-btn reload-btn">Reload File</button>
  </div>

  <footer id="save-bar" class="save-bar" hidden>
    <div class="save-status-group">
      <span id="dirty-dot" class="dirty-dot" aria-hidden="true" hidden></span>
      <span id="dirty-label">Matches saved default outfit</span>
      <span id="save-status" role="status" aria-live="polite"></span>
    </div>
    <button id="save-outfit" type="button" class="pxs-btn pxs-btn-primary" hidden disabled>Save as Default Outfit</button>
  </footer>

  <div id="overlay-scrim" hidden></div>

  <div id="details-popover" class="pxs-popover details-popover" role="dialog" aria-labelledby="details-title" hidden>
    <div class="popover-head">
      <strong id="details-title" class="popover-title">Details</strong>
      <button id="details-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button>
    </div>
    <div class="popover-body">
      <dl id="details-specs" class="spec-grid"></dl>
      <div id="details-shortcuts"></div>
    </div>
  </div>

  <div id="code-drawer" class="pxs-popover code-drawer" role="dialog" aria-label="Get Code" hidden>
    <div class="popover-head">
      <div id="code-tabs" class="code-tabs" role="tablist">
        <button id="code-tab-html" type="button" class="code-tab" role="tab" data-code-tab="html" aria-selected="true">HTML &lt;pxs-rig&gt;</button>
        <button id="code-tab-js" type="button" class="code-tab" role="tab" data-code-tab="js" aria-selected="false">JavaScript</button>
        <button id="code-tab-react" type="button" class="code-tab" role="tab" data-code-tab="react" aria-selected="false">React</button>
      </div>
      <button id="code-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button>
    </div>
    <div class="code-meta"><span id="code-path" class="pxs-truncate" translate="no"></span></div>
    <div class="code-body"><code id="code-snippet" class="pxs-code-block" translate="no"></code></div>
    <div class="code-foot">
      <span id="code-status" role="status" aria-live="polite"></span>
      <button id="code-copy" type="button" class="pxs-btn" style="height:26px;padding:0 8px">Copy</button>
    </div>
  </div>

  <div id="toast" class="pxs-toast" role="status" aria-live="polite" hidden></div>
</main>
<script>
var PXSStudioUI=(()=>{var J=Object.defineProperty;var Mt=Object.getOwnPropertyDescriptor;var Ct=Object.getOwnPropertyNames;var Nt=Object.prototype.hasOwnProperty;var At=(e,t,n)=>t in e?J(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n;var Ot=(e,t)=>{for(var n in t)J(e,n,{get:t[n],enumerable:!0})},Et=(e,t,n,r)=>{if(t&&typeof t=="object"||typeof t=="function")for(let i of Ct(t))!Nt.call(e,i)&&i!==n&&J(e,i,{get:()=>t[i],enumerable:!(r=Mt(t,i))||r.enumerable});return e};var Ft=e=>Et(J({},"__esModule",{value:!0}),e);var d=(e,t,n)=>At(e,typeof t!="symbol"?t+"":t,n);var kn={};Ot(kn,{ACTION_CATEGORY:()=>at,BRIDGE_PROTOCOL_VERSION:()=>je,CATEGORY_ORDER:()=>ce,CODE_TABS:()=>gt,COMPASS_SLOTS:()=>it,DARK_TOKENS:()=>ze,DEFAULT_FALLBACK_SWATCHES:()=>le,DEFAULT_LOCALE:()=>we,DEFAULT_LUT:()=>w,DICTIONARIES:()=>ve,DIRECTION_ORDER:()=>ie,HOST_CONTEXT_CHANGED_METHOD:()=>Q,ICON_PATHS:()=>Z,JsonRpcBridge:()=>ee,LIGHT_TOKENS:()=>$e,MAX_FRAME_COUNT:()=>Pn,MAX_FRAME_DIMENSION:()=>Tn,MAX_STRIP_PIXELS:()=>Dn,MAX_VIEWPORT_DIMENSION:()=>_n,PALETTE_KEYS:()=>se,REFINE_TAGS:()=>pe,RESOURCES_EXTENSION:()=>Ue,RigPlayer:()=>Re,SHARED_TOKENS_CSS:()=>Pt,STAGE_LABEL_KEYS:()=>tn,STAGE_MATERIALS:()=>ae,STAGE_SHORTCUT_KEY:()=>nn,SUPPORTED_LOCALES:()=>$t,UI_MESSAGE_METHOD:()=>te,actionDisplayName:()=>G,actionHasVfx:()=>ue,actionNames:()=>F,advancePlayback:()=>qe,applyStageToElement:()=>an,availablePaletteKeys:()=>Ee,buildCapabilityGating:()=>mn,buildCodeSnippets:()=>de,buildCompassModel:()=>Le,buildDetailsModel:()=>yn,buildDetailsSpecs:()=>kt,buildFramePlan:()=>_,buildHeadgearGate:()=>ft,buildIntegrationSnippet:()=>Ne,buildMotionModel:()=>ut,buildOutfitGate:()=>pt,buildRefineMessage:()=>Pe,buildRelativeRigPath:()=>xt,buildRigSourceRef:()=>fe,buildShortcutHints:()=>wt,buildUserMessagePayload:()=>ne,canSendChatMessage:()=>Ht,categoryForAction:()=>lt,computeDrawGeometry:()=>Ze,computeShoeSoleBaseline:()=>on,computeThumbnailFit:()=>mt,computeViewport:()=>X,createBridge:()=>Bt,createCodeDrawer:()=>bn,createDetailsPopover:()=>xn,createI18n:()=>Gt,createRefineComposer:()=>wn,createStageModel:()=>rn,decodeBase64:()=>Me,decodeBase64Text:()=>Yt,decodeIndices:()=>Y,decodeVfxAsset:()=>en,defaultScaleForViewport:()=>Je,defaultStageMaterial:()=>Ae,directionKeys:()=>z,documentCanvasFactory:()=>oe,extractPaletteSwatchCss:()=>dn,extractPaletteSwatches:()=>rt,formatByteSize:()=>vt,frameIndexAt:()=>Ye,groupActions:()=>ct,iconSvg:()=>_t,isBuiltinRigSource:()=>yt,isHostWritableContext:()=>Ke,isRecord:()=>y,isRefineTagId:()=>_e,isStageMaterial:()=>Oe,isTextInputTarget:()=>et,markUntranslated:()=>Xt,nextStageMaterial:()=>Qe,outfitDisplayName:()=>Se,paletteDisplayName:()=>Kt,pickSalientIndices:()=>nt,renderCompassHtml:()=>pn,renderFramePlan:()=>q,renderRigThumbnailCanvas:()=>ht,renderRigThumbnailDataUrl:()=>hn,resolveLocale:()=>ke,resolveLocaleFromContext:()=>xe,resolveOutfit:()=>Xe,resolveShortcutAction:()=>sn,resolveView:()=>j,rgbToCss:()=>tt,rgbToHex:()=>un,rigDisplayTitle:()=>Wt,rigHasAnyVfx:()=>st,sanitizeIdentifier:()=>v,selectCompassDirection:()=>fn,selectPalette:()=>E,translate:()=>f,vfxRefsForFrame:()=>Ge});function y(e){return e!==null&&typeof e=="object"&&!Array.isArray(e)}var $e={canvas:"#f6f5f2",shell:"#ffffff",surface:"#efede8","surface-hover":"#e6e3dc","surface-active":"#dcd8cf",line:"#14161c17","line-strong":"#14161c29",ink:"#17191f","ink-2":"#5c6370","ink-3":"#7d8492",accent:"#b87014","accent-hover":"#9c5c0c","accent-soft":"#b870141a","accent-ring":"#b870145c","on-accent":"#ffffff",ok:"#267c4b","ok-soft":"#267c4b1a",warn:"#b87014","warn-soft":"#b870141a",danger:"#c0392b","danger-soft":"#c0392b17","float-bg":"#ffffffd6","float-line":"#14161c1f","float-ink":"#17191f","darkroom-center":"#222735","darkroom-mid":"#141720","darkroom-edge":"#0c0e13","darkroom-horizon":"#ffffff38","paper-base":"#ebe1cd","paper-center":"#f4ecdc","paper-mid":"#e4d6bd","paper-edge":"#d8c7aa","paper-grid":"#5c432224","paper-horizon":"#5c43225c","alpha-a":"#f0eee9","alpha-b":"#dedad1","background-100":"#ffffff","background-200":"#efede8","background-300":"#e6e3dc","gray-1000":"#17191f","gray-900":"#5c6370","amber-700":"#b87014","red-700":"#c0392b"},ze={canvas:"#0d0f13",shell:"#13161c",surface:"#1a1e26","surface-hover":"#232833","surface-active":"#2a303d",line:"#ffffff14","line-strong":"#ffffff24",ink:"#eef0f4","ink-2":"#98a1b2","ink-3":"#697386",accent:"#e5a94c","accent-hover":"#f0be6e","accent-soft":"#e5a94c24","accent-ring":"#e5a94c6b","on-accent":"#181207",ok:"#5bbd82","ok-soft":"#5bbd8221",warn:"#e5a94c","warn-soft":"#e5a94c21",danger:"#e06c65","danger-soft":"#e06c6521","float-bg":"#101319c7","float-line":"#ffffff1c","float-ink":"#eef0f4","darkroom-center":"#222735","darkroom-mid":"#141720","darkroom-edge":"#0c0e13","darkroom-horizon":"#ffffff38","paper-base":"#ebe1cd","paper-center":"#f4ecdc","paper-mid":"#e4d6bd","paper-edge":"#d8c7aa","paper-grid":"#5c432224","paper-horizon":"#5c43225c","alpha-a":"#1a1e26","alpha-b":"#252a35","background-100":"#13161c","background-200":"#1a1e26","background-300":"#232833","gray-1000":"#eef0f4","gray-900":"#98a1b2","amber-700":"#e5a94c","red-700":"#e06c65"},Lt='ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',Tt="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";function Be(e,t,n=""){let r=Object.entries(t).map(([i,o])=>\`  --\${i}: \${o};\`);return\`\${e} {
\${r.join(\`
\`)}\${n?\`
\${n}\`:""}
}\`}var Dt=[\`  --font-sans: \${Lt};\`,\`  --font-mono: \${Tt};\`,"  --r-xs: 4px;","  --r-sm: 6px;","  --r-md: 8px;","  --r-lg: 12px;","  --r-pill: 999px;","  --s-1: 4px;","  --s-2: 8px;","  --s-3: 12px;","  --s-4: 16px;","  --s-5: 20px;","  --ease: cubic-bezier(0.22, 1, 0.36, 1);","  --dur-fast: 110ms;","  --dur-cell: 120ms;","  --dur-btn: 140ms;","  --dur-toast: 160ms;"].join(\`
\`),Pt=[Be(':root, [data-theme="dark"]',ze,"  color-scheme: dark;"),Be('[data-theme="light"]',$e,"  color-scheme: light;"),\`:root {
\${Dt}
  --shadow-pop: 0 12px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px var(--line-strong);
  --shadow-toast: 0 8px 24px rgba(0, 0, 0, 0.35);
}
[data-theme="light"] {
  --shadow-pop: 0 12px 28px rgba(20, 22, 28, 0.14), 0 0 0 1px var(--line-strong);
}\`,":focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }",".pxs-mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }",".pxs-truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",".pxs-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }",".pxs-stage { position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden; user-select: none; }",'.pxs-stage[data-backdrop="darkroom"] { background: radial-gradient(circle at 50% 48%, var(--darkroom-center) 0%, var(--darkroom-mid) 55%, var(--darkroom-edge) 100%); }','.pxs-stage[data-backdrop="paper"] { background-color: var(--paper-base); background-image: radial-gradient(var(--paper-grid) 1px, transparent 1px), radial-gradient(circle at 50% 46%, var(--paper-center) 0%, var(--paper-mid) 72%, var(--paper-edge) 100%); background-size: 12px 12px, 100% 100%; }','.pxs-stage[data-backdrop="alpha"] { background-color: var(--alpha-a); background-image: linear-gradient(45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(-45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--alpha-b) 75%), linear-gradient(-45deg, transparent 75%, var(--alpha-b) 75%); background-size: 16px 16px; background-position: 0 0, 0 8px, 8px -8px, -8px 0; }',".pxs-ground-line { position: absolute; left: -34%; right: -34%; top: var(--pxs-ground-top, 88%); height: 1px; pointer-events: none; z-index: 1; background: linear-gradient(90deg, transparent 0%, var(--darkroom-horizon) 22%, var(--darkroom-horizon) 78%, transparent 100%); }",'[data-backdrop="paper"] .pxs-ground-line { height: 0; background: none; border-top: 1px dashed var(--paper-horizon); }','[data-backdrop="alpha"] .pxs-ground-line { display: none; }',".pxs-canvas { image-rendering: pixelated; }",".pxs-float { position: absolute; z-index: 4; display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: var(--r-sm); background: var(--float-bg); border: 1px solid var(--float-line); backdrop-filter: blur(8px); color: var(--float-ink); }",".pxs-backdrop-btn { flex: 0 0 22px; width: 22px; height: 22px; padding: 0; aspect-ratio: 1; border: 0; border-radius: 50%; background: transparent; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background-color var(--dur-btn) var(--ease); }",'.pxs-backdrop-btn[aria-pressed="true"] { box-shadow: inset 0 0 0 1.5px var(--accent); }',".pxs-backdrop-btn .bd-swatch { flex: 0 0 14px; width: 14px; height: 14px; aspect-ratio: 1; border-radius: 50%; }",".pxs-stage-rig-wrap { position: relative; z-index: 2; display: inline-flex; align-items: center; justify-content: center; line-height: 0; }",".pxs-swatch-dots { display: inline-flex; align-items: center; padding-left: 4px; }",".pxs-swatch-dots i { width: 8px; height: 8px; border-radius: 50%; display: block; margin-left: -4px; border: 1px solid var(--shell); }",".pxs-compass { display: inline-grid; grid-template-columns: repeat(3, 20px); grid-template-rows: repeat(3, 18px); gap: 2px; padding: 2px; border-radius: var(--r-sm); background: var(--surface); vertical-align: middle; }",".pxs-compass-cell { width: 20px; height: 18px; padding: 0; border: 0; border-radius: 3px; font-family: var(--font-mono); font-size: 8px; font-weight: 600; letter-spacing: -0.02em; color: var(--ink-2); background: transparent; display: inline-flex; align-items: center; justify-content: center; transition: background-color var(--dur-cell) var(--ease), color var(--dur-cell) var(--ease); }",".pxs-compass-cell:hover:not(:disabled) { background: var(--surface-active); color: var(--ink); }",'.pxs-compass-cell[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); }',".pxs-compass-cell:disabled { opacity: 0.22; cursor: not-allowed; }",".pxs-compass-center { width: 20px; height: 18px; display: inline-flex; align-items: center; justify-content: center; }",'.pxs-compass-center::after { content: ""; width: 4px; height: 4px; border-radius: 50%; background: var(--ink-3); }',".pxs-pill { display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 8px; border-radius: var(--r-pill); border: 1px solid transparent; background: var(--surface); color: var(--ink-2); font: 400 11px/1.45 var(--font-sans); cursor: pointer; transition: background-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease); }",'.pxs-pill[aria-pressed="true"] { background: var(--accent-soft); color: var(--accent); border-color: var(--accent-ring); }',".pxs-btn { display: inline-flex; align-items: center; justify-content: center; gap: 4px; height: 30px; padding: 0 12px; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--surface); color: var(--ink); font: 500 12px/1.45 var(--font-sans); cursor: pointer; transition: background-color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease); }",".pxs-btn:hover:not(:disabled) { background: var(--surface-hover); border-color: var(--line-strong); }",".pxs-btn-primary { background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600; }",".pxs-btn-primary:hover:not(:disabled) { background: var(--accent-hover); border-color: var(--accent-hover); }",".pxs-btn-outline { background: var(--accent-soft); border-color: var(--accent-ring); color: var(--accent); }",".pxs-btn-ghost { background: transparent; border-color: transparent; color: var(--ink-2); }",".pxs-btn:disabled, .pxs-pill:disabled { opacity: 0.42; cursor: not-allowed; }",".pxs-popover { background: var(--shell); color: var(--ink); border-radius: var(--r-lg); box-shadow: var(--shadow-pop); border: 1px solid var(--line-strong); }",".pxs-code-block { background: var(--canvas); color: var(--ink); border: 1px solid var(--line); border-radius: var(--r-md); padding: 12px; font: 400 11.5px/1.55 var(--font-mono); font-variant-numeric: tabular-nums; white-space: pre-wrap; word-break: break-word; overflow-x: auto; }",".pxs-refine-input { height: 30px; padding: 0 8px; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--shell); color: var(--ink); font: 400 12px/1.45 var(--font-sans); }",".pxs-refine-input::placeholder { color: var(--ink-3); }",".pxs-conflict-banner { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px; background: var(--danger-soft); border-top: 1px solid var(--danger); color: var(--ink); font: 400 12px/1.45 var(--font-sans); }",".pxs-toast { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); background: var(--ink); color: var(--canvas); border-radius: var(--r-pill); padding: 8px 12px; box-shadow: var(--shadow-toast); pointer-events: none; font: 500 12px/1.45 var(--font-sans); transition: opacity var(--dur-toast) var(--ease), transform var(--dur-toast) var(--ease); }",\`@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}\`].join(\`
\`);var Z={play:'<polygon points="5 3 13 8 5 13 5 3" fill="currentColor" stroke="none"></polygon>',pause:'<rect x="4" y="3" width="3" height="10" rx="0.5" fill="currentColor" stroke="none"></rect><rect x="9" y="3" width="3" height="10" rx="0.5" fill="currentColor" stroke="none"></rect>',prev:'<polyline points="10 3 5 8 10 13"></polyline>',next:'<polyline points="6 3 11 8 6 13"></polyline>',flip:'<polyline points="6 4 2 8 6 12"></polyline><line x1="8" y1="2.5" x2="8" y2="13.5"></line><polyline points="10 4 14 8 10 12"></polyline>',info:'<circle cx="8" cy="8" r="6"></circle><line x1="8" y1="7.2" x2="8" y2="11"></line><circle cx="8" cy="4.9" r="0.6" fill="currentColor" stroke="none"></circle>',code:'<polyline points="5.5 5 2 8 5.5 11"></polyline><polyline points="10.5 5 14 8 10.5 11"></polyline><line x1="9" y1="3.5" x2="7" y2="12.5"></line>',refresh:'<path d="M13 8a5 5 0 1 1-1.3-3.4"></path><polyline points="13 2.5 13 5.5 10 5.5"></polyline>',chevronDown:'<polyline points="4 6 8 10 12 6"></polyline>',chevronRight:'<polyline points="6 4 10 8 6 12"></polyline>',x:'<line x1="4" y1="4" x2="12" y2="12"></line><line x1="12" y1="4" x2="4" y2="12"></line>',copy:'<rect x="5" y="5" width="8" height="8" rx="1.5"></rect><path d="M3 10.5V4a1 1 0 0 1 1-1h6.5"></path>',check:'<polyline points="3.5 8.5 6.5 11.5 12.5 4.5"></polyline>',alert:'<path d="M8 2.2 14 13H2L8 2.2Z"></path><line x1="8" y1="6.4" x2="8" y2="9.4"></line><circle cx="8" cy="11.3" r="0.55" fill="currentColor" stroke="none"></circle>',send:'<line x1="13.5" y1="2.5" x2="7" y2="9"></line><polygon points="13.5 2.5 9.2 13.5 7 9 2.5 6.8 13.5 2.5"></polygon>',sun:'<circle cx="8" cy="8" r="3"></circle><line x1="8" y1="1.8" x2="8" y2="3.2"></line><line x1="8" y1="12.8" x2="8" y2="14.2"></line><line x1="1.8" y1="8" x2="3.2" y2="8"></line><line x1="12.8" y1="8" x2="14.2" y2="8"></line>',moon:'<path d="M12.5 9.8A5.2 5.2 0 1 1 6.2 3.5a4.1 4.1 0 0 0 6.3 6.3Z"></path>',box:'<path d="M8 2 13.5 5v6L8 14 2.5 11V5L8 2Z"></path><polyline points="2.5 5 8 8 13.5 5"></polyline><line x1="8" y1="8" x2="8" y2="14"></line>'};function _t(e,t={}){let n=typeof t.size=="number"&&t.size>0?t.size:16,r=t.className?\` class="\${t.className}"\`:"",i=Object.prototype.hasOwnProperty.call(Z,e)?Z[e]:Z.box;return\`<svg\${r} width="\${n}" height="\${n}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">\${i}</svg>\`}var je="2026-01-26",te="ui/message",Q="ui/notifications/host-context-changed",Ue="com.google.antigravity/resources";function ne(e){return{role:"user",content:[{type:"text",text:String(e)}]}}function v(e,t=64){let n=String(e??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim();return n.length>t?n.slice(0,Math.max(1,t-3))+"...":n}function Ht(e,t){if(!y(e))return!1;let n=e.message;return y(n)&&t!=="global"}function Ke(e){if(!y(e))return!1;let t=e[Ue];return y(t)&&!!t.write}var ee=class{constructor(t={}){d(this,"pending",new Map);d(this,"handlers",new Map);d(this,"win");d(this,"postFn");d(this,"timeoutMs");d(this,"setTimer");d(this,"clearTimer");d(this,"seq",0);d(this,"closed",!1);d(this,"hostCapabilities",{});d(this,"hostContext",{});d(this,"hostWritable",!1);d(this,"onMessageBound");this.win=t.window!==void 0?t.window:typeof window<"u"?window:null,this.postFn=t.postMessage,this.timeoutMs=typeof t.timeoutMs=="number"&&t.timeoutMs>0?t.timeoutMs:15e3;let n=typeof setTimeout=="function"?setTimeout:void 0,r=typeof clearTimeout=="function"?clearTimeout:void 0;this.setTimer=t.setTimer||(n?(o,a)=>n(o,a):()=>{});let i=r?o=>r(o):()=>{};this.clearTimer=t.clearTimer||i,this.onMessageBound=o=>this.handleIncoming(o&&o.data),this.win&&typeof this.win.addEventListener=="function"&&this.win.addEventListener("message",this.onMessageBound)}post(t){if(this.postFn){this.postFn(t);return}this.win?.parent&&typeof this.win.parent.postMessage=="function"&&this.win.parent.postMessage(t,"*")}handleIncoming(t){if(!y(t)||t.jsonrpc!=="2.0")return;let n=typeof t.id=="string"||typeof t.id=="number"||t.id===null?t.id:void 0;if(n!=null&&this.pending.has(n)){let r=this.pending.get(n);this.pending.delete(n),r.timer!==void 0&&this.clearTimer(r.timer),y(t.error)?r.reject(new Error(String(t.error.message||"Host error"))):r.resolve(t.result);return}if(typeof t.method=="string"&&t.method.length>0){let r=y(t.params)?t.params:{};t.method===Q&&this.adoptHostContext(r);let i=t.method===Q?{...this.hostContext}:r,o=this.handlers.get(t.method);if(o)for(let s of[...o])s(i);let a=this.handlers.get("*");if(a)for(let s of[...a])s({method:t.method,params:i})}}adoptHostContext(t){this.hostContext={...this.hostContext,...t},typeof t.theme=="string"&&typeof document<"u"&&document.documentElement&&(document.documentElement.dataset.theme=t.theme),this.hostWritable=Ke(this.hostContext)}request(t,n,r){if(this.closed)return Promise.reject(new Error("Bridge is closed"));let i=++this.seq;return new Promise((o,a)=>{let s=typeof r=="number"&&r>0?r:this.timeoutMs,l=this.setTimer(()=>{this.pending.has(i)&&(this.pending.delete(i),a(new Error(\`Host request timed out: \${t}\`)))},s);this.pending.set(i,{resolve:u=>o(u),reject:a,timer:l});let c={jsonrpc:"2.0",id:i,method:t};n!==void 0&&(c.params=n),this.post(c)})}notify(t,n){if(this.closed)return;let r={jsonrpc:"2.0",method:t};n!==void 0&&(r.params=n),this.post(r)}on(t,n){let r=this.handlers.get(t);return r||(r=new Set,this.handlers.set(t,r)),r.add(n),()=>{r.delete(n)}}onHostContextChanged(t){return this.on(Q,n=>t(n))}async initialize(t,n,r){let i=await this.request("ui/initialize",{protocolVersion:je,appInfo:{name:t,version:n},appCapabilities:{availableDisplayModes:r||["inline","fullscreen","pip"]}}),o=y(i)?i:{};return y(o.hostCapabilities)&&(this.hostCapabilities=o.hostCapabilities),y(o.hostContext)&&this.adoptHostContext(o.hostContext),this.notify("ui/notifications/initialized",{}),i}sendMessage(t){return this.request(te,ne(t))}sendSizeChanged(t,n){this.notify("ui/notifications/size-changed",{width:Math.max(1,Math.ceil(t)||360),height:Math.max(1,Math.ceil(n)||240)})}pendingCount(){return this.pending.size}close(){if(!this.closed){this.closed=!0,this.win&&typeof this.win.removeEventListener=="function"&&this.win.removeEventListener("message",this.onMessageBound);for(let[,t]of this.pending)t.timer!==void 0&&this.clearTimer(t.timer),t.reject(new Error("Bridge closed"));this.pending.clear(),this.handlers.clear()}}};function Bt(e){return new ee(e)}var $t=["zh-CN","en-US"],we="en-US";function ke(e,t){let n=t!==void 0?t:typeof navigator<"u"?navigator:void 0,r=[e];n&&(Array.isArray(n.languages)&&n.languages.length>0&&r.push(n.languages[0]),r.push(n.language));for(let i of r){if(typeof i!="string")continue;let o=i.trim();if(o)return/^zh/i.test(o)?"zh-CN":"en-US"}return we}function xe(e,t){let n=y(e)?e:{};return ke(n.locale,t)}var Ve={useInProject:"Use in Project",refine:"Refine…",getCode:"Get Code",details:"Details",send:"Send",cancel:"Cancel",copy:"Copy",copied:"Copied",close:"Close",play:"Play",pause:"Pause",prevFrame:"Previous frame",nextFrame:"Next frame",flip:"Flip horizontal",zoomOut:"Zoom out",zoomIn:"Zoom in",zoomAuto:"Auto fit",backdrop:"Backdrop",bdDarkroom:"Darkroom backdrop",bdPaper:"Warm paper backdrop",bdAlpha:"Alpha grid backdrop",motion:"Motion",direction:"Direction",palette:"Palette",outfit:"Outfit",baseOutfit:"Base body",layers:"Layers",weapon:"Weapon",headgear:"Headgear",vfx:"VFX",vfxHintOn:"VFX overlay enabled",vfxHintIdle:"Visible on run, skid, roll, exhaust, attack, cast",fullHeadHint:"Full-head outfit covers standard headgear slot",frameOf:"Frame {i} / {n}",defaultOutfitClean:"Matches saved default outfit",dirtyOutfitLabel:"Unsaved default outfit change",baseBodyCannotSave:"Base body cannot be saved as default",readOnlySaveHint:"Host is read-only — cannot save",timelineLabel:"Frame timeline",frameLabel:"Frame {n}",saveDefaultOutfit:"Save as Default Outfit",saving:"Saving…",savedDefaultOutfit:"Saved as default outfit",conflictTitle:"File changed on disk since you opened it.",reloadFile:"Reload File",conflictReloaded:"Reloaded latest file from disk",emptyTitle:"No project characters yet",emptyDesc:"Ask the agent to generate a character, or browse a Starter Demo to test playback right away.",emptyCta:"Open Starter Demo",refinePlaceholder:"Describe what to adjust…",chipSilhouette:"Silhouette",chipMotion:"Motion",chipColors:"Colors",chipOutfit:"Outfit",catLocomotion:"Locomotion",catCombat:"Combat",catDefense:"Defense",catReaction:"Reaction",catOther:"Other",palOriginal:"Original",palEmber:"Ember",palFrost:"Frost",palForest:"Forest",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"Relative path from workspace",builtinCodeNote:"Built-in demo (not a workspace file)",specTitle:"Specs",specId:"ID",specProfile:"Profile",specCell:"Cell",specViewport:"Viewport",specActions:"Actions",specOutfits:"Outfits",specFrameDuration:"Frame Duration",specSchema:"Format",specSize:"File Size",specPath:"Path",shortcutsTitle:"Shortcuts",kbSpace:"Play / Pause",kbArrows:"Step frames",kbFlip:"Flip",kbBg:"Backdrop",kbEsc:"Close panel",kbEnter:"Send note",yourProject:"Your Project",starterDemos:"Starter Demos",refresh:"Refresh list",switchChar:"Switch character",switchAction:"Switch motion",projectRigs:"Project Rigs",library:"Library",open1to1:"Inspect 1:1"},zt={useInProject:"集成到项目",refine:"微调…",getCode:"获取代码",details:"详情",send:"发送",cancel:"取消",copy:"复制",copied:"已复制",close:"关闭",play:"播放",pause:"暂停",prevFrame:"上一帧",nextFrame:"下一帧",flip:"水平翻转",zoomOut:"缩小",zoomIn:"放大",zoomAuto:"自适应",backdrop:"背景",bdDarkroom:"暗房背景",bdPaper:"暖纸草稿背景",bdAlpha:"透明棋盘格",motion:"动作",direction:"方向",palette:"配色",outfit:"装扮",baseOutfit:"基础素体",layers:"图层",weapon:"武器",headgear:"头饰",vfx:"特效",vfxHintOn:"已开启特效叠加",vfxHintIdle:"在奔跑、急停、翻滚、力竭、攻击、施法动作中生效",fullHeadHint:"当前为全头盔装扮，会覆盖常规头饰槽位",frameOf:"帧 {i} / {n}",defaultOutfitClean:"当前与默认装扮一致",dirtyOutfitLabel:"默认装扮尚未保存",baseBodyCannotSave:"基础素体不可设为默认装扮",readOnlySaveHint:"宿主为只读，无法保存",timelineLabel:"帧时间轴",frameLabel:"第 {n} 帧",saveDefaultOutfit:"设为默认装扮",saving:"保存中…",savedDefaultOutfit:"已设为默认装扮",conflictTitle:"文件在打开后已被磁盘上的其他修改更新。",reloadFile:"重新加载",conflictReloaded:"已重新加载最新文件",emptyTitle:"当前项目还没有角色",emptyDesc:"可以在对话中让 Agent 生成角色，或先打开内置示例体验播放效果。",emptyCta:"打开内置示例",refinePlaceholder:"输入你想调整的细节…",chipSilhouette:"轮廓",chipMotion:"动作",chipColors:"配色",chipOutfit:"装扮",catLocomotion:"移动",catCombat:"战斗",catDefense:"防御",catReaction:"受击",catOther:"其他",palOriginal:"原色",palEmber:"余烬",palFrost:"霜蓝",palForest:"林绿",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"相对工作区路径",builtinCodeNote:"内置示例（非工作区文件）",specTitle:"技术规格",specId:"标识 ID",specProfile:"规格档位",specCell:"单格尺寸",specViewport:"视口尺寸",specActions:"动作数量",specOutfits:"装扮数量",specFrameDuration:"帧间隔",specSchema:"格式版本",specSize:"文件大小",specPath:"文件路径",shortcutsTitle:"键盘快捷键",kbSpace:"播放 / 暂停",kbArrows:"逐帧",kbFlip:"翻转",kbBg:"背景",kbEsc:"关闭浮层",kbEnter:"发送微调",yourProject:"项目角色",starterDemos:"内置示例",refresh:"刷新列表",switchChar:"切换角色",switchAction:"切换动作",projectRigs:"项目角色",library:"角色库",open1to1:"1:1 查看"},ve={"en-US":Ve,"zh-CN":zt};function f(e,t,n){let r=ve[e]||ve[we],i=Ve,o=r[t]??i[t]??t;if(n)for(let a of Object.keys(n))o=o.split(\`{\${a}}\`).join(String(n[a]));return o}var jt={idle:{en:"Idle",zh:"待机"},walk:{en:"Walk",zh:"行走"},run:{en:"Run",zh:"奔跑"},walk_exhausted:{en:"Exhausted Walk",zh:"力竭慢走"},skid:{en:"Skid",zh:"急停"},jump:{en:"Jump",zh:"跳跃"},fall:{en:"Fall",zh:"下落"},roll:{en:"Roll",zh:"翻滚"},guard:{en:"Guard",zh:"防御"},parry_recoil:{en:"Parry Recoil",zh:"格挡后仰"},hit:{en:"Hit",zh:"受击"},death:{en:"KO",zh:"倒下"},attack_unarmed:{en:"Unarmed Strike",zh:"空手攻击"},cast:{en:"Cast",zh:"施法"}},Ut={adventurer_tunic:{en:"Adventurer Tunic",zh:"冒险者外衣"},adventure_bandana:{en:"Adventure Bandana",zh:"冒险头巾"},paladin_armor:{en:"Paladin Armor",zh:"圣骑士铠甲"},paladin_helm_armor:{en:"Paladin Helm Armor",zh:"圣骑士全盔甲"}};function G(e,t){let n=jt[e];return n?t==="zh-CN"?n.zh:n.en:String(e).replace(/_/g," ").replace(/\\b\\w/g,r=>r.toUpperCase())}function Se(e,t,n="en-US"){if(!e)return f(n,"baseOutfit");let r=Ut[e];if(r)return n==="zh-CN"?r.zh:r.en;let i=t?.outfits?.[e]?.label;return typeof i=="string"&&i.trim()?i:e.replace(/_/g," ")}function Kt(e,t){let r={original:"palOriginal",ember:"palEmber",frost:"palFrost",forest:"palForest"}[e];return r?f(t,r):e}function ye(e){return e.replace(/(?:\\.pxsrig|\\.rig\\.json|\\.json)$/i,"").replace(/[_-]+/g," ").replace(/\\b\\w/g,t=>t.toUpperCase()).replace(/\\s+/g," ").trim()}function Vt(e,t){return t.includes(e)||/\\.(?:pxsrig|rig\\.json|json)$/i.test(e)?!0:/^[^\\s/]+(?:_[^\\s/]+)+$/.test(e)}function Wt(e){let t=c=>String(c??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim(),n=t(e.source&&e.source.label),r=t(e.entryLabel),i=t(e.rigId)||t(e.source&&e.source.id),o=t(e.source&&e.source.path),a=t(e.entryPath),s=o||a||t(e.path),l=[i,o,a].filter(c=>c.length>0);for(let c of[n,r])if(c&&!Vt(c,l))return c;if(s){let c=s.split(/[\\\\/]/).filter(Boolean),u=c[c.length-1]||s;if(/^rig\\.json$/i.test(u)){let h=c.length>=2?c[c.length-2]:"",m=h&&h!=="."&&h!==".."?ye(h):"";if(m)return m}let p=ye(u);if(p)return p}if(i){let c=ye(i);if(c)return c}return e.fallback||"PXS Rig"}function Xt(e){if(!e||typeof e!="object")return;let t=e;typeof t.setAttribute=="function"&&t.setAttribute("translate","no"),t.translate=!1}function Gt(e={}){let t=e.navigatorLike,n=e.locale??(e.hostContext!==void 0?xe(e.hostContext,t):ke(void 0,t)),r=new Set,i={get locale(){return n},t(o,a){return f(n,o,a)},setLocale(o){if(o!=="zh-CN"&&o!=="en-US")return;let a=n!==o;if(n=o,typeof document<"u"&&document.documentElement&&(document.documentElement.lang=o,document.documentElement.dataset.locale=o),a)for(let s of[...r])s(n,i.t)},applyHostContext(o,a){let s=xe(o,a!==void 0?a:t);return i.setLocale(s),n},subscribe(o){return r.add(o),()=>r.delete(o)},applyToDom(o){let a=o??(typeof document<"u"?document:void 0);if(!a||typeof a.querySelectorAll!="function")return;let s=(l,c,u)=>{let p=a.querySelectorAll(l);for(let h=0;h<p.length;h++){let m=p[h];if(typeof m.getAttribute=="function"&&m.getAttribute("translate")==="no")continue;let I=m.getAttribute(c);if(!I)continue;let N=f(n,I);u==="text"?m.textContent=N:c==="data-i18n-placeholder"?m.setAttribute("placeholder",N):c==="data-i18n-title"?m.setAttribute("title",N):c==="data-i18n-aria"&&m.setAttribute("aria-label",N)}};s("[data-i18n]","data-i18n","text"),s("[data-i18n-placeholder]","data-i18n-placeholder","attr"),s("[data-i18n-title]","data-i18n-title","attr"),s("[data-i18n-aria]","data-i18n-aria","attr"),typeof document<"u"&&document.documentElement&&(document.documentElement.lang=n,document.documentElement.dataset.locale=n)}};return i}var ie=["S","SE","E","NE","N","NW","W","SW"],w="original",Tn=4096,Dn=16777216,Pn=4096,_n=4096;function $(e,t,n,r){let i=typeof e=="number"&&Number.isFinite(e)&&e>0?Math.floor(e):t;if(i>r)throw new Error(\`\${n} \${i} exceeds the \${r} pixel limit\`);return i}function Ie(e,t,n,r){let i=typeof t.height=="number"&&Number.isFinite(t.height)&&t.height>0&&t.height<=4096?Math.floor(t.height):n,o=$(e,i,\`\${r} cell\`,4096),a=$(t.width,o,\`\${r} strip width\`,16777216),s=$(t.height,o,\`\${r} strip height\`,4096);if(a*s>16777216)throw new Error(\`\${r} strip dimensions \${a}x\${s} exceed the 16777216 pixel limit\`);let l=Math.max(1,Math.floor(a/o));if(l>4096)throw new Error(\`\${r} frame count \${l} exceeds the 4096 frame limit\`);return{cell:o,stripWidth:a,stripHeight:s,frameCount:l}}function Me(e){let t=atob(String(e||"")),n=new Uint8Array(t.length);for(let r=0;r<t.length;r++)n[r]=t.charCodeAt(r);return n}function Yt(e,t){let n=Me(e);if(typeof t=="number"&&n.byteLength>t)throw new Error(\`decoded data is \${n.byteLength} bytes, exceeding the \${t} byte limit\`);return new TextDecoder("utf-8",{fatal:!0}).decode(n)}function Y(e,t){let n=typeof e.codec=="string"&&e.codec.length>0?e.codec:"raw-b64/1",r=Me(typeof e.indices=="string"?e.indices:"");if(n==="raw-b64/1"){if(typeof t=="number"&&r.length!==t)throw new Error("raw-b64/1 length mismatch");if(r.length>16777216)throw new Error(\`decoded sprite length \${r.length} exceeds the 16777216 pixel limit\`);return r}if(n!=="rle-b64/1")throw new Error("Unsupported indices codec: "+String(n));if(r.length%2!==0)throw new Error("rle-b64/1 truncated run/value pair");let i;if(typeof t=="number"){if(!Number.isInteger(t)||t<0||t>16777216)throw new Error(\`declared sprite length \${t} exceeds the 16777216 pixel limit\`);i=t}else if(i=qt(r),i>16777216)throw new Error(\`RLE decoded length \${i} exceeds the 16777216 pixel limit\`);let o=new Uint8Array(i),a=0;for(let s=0;s<r.length;s+=2){let l=r[s],c=r[s+1];if(l===0)throw new Error("rle-b64/1 invalid zero run");if(a+l>i)throw new Error("rle-b64/1 overrun");o.fill(c,a,a+l),a+=l}if(a!==i)throw new Error("rle-b64/1 decoded length mismatch");return o}function qt(e){let t=0;for(let n=0;n<e.length;n+=2)t+=e[n];return t}function z(e){if(!e||!e.directions||typeof e.directions!="object")return[];let t=Object.keys(e.directions),n=ie.filter(r=>t.includes(r));for(let r of t)n.includes(r)||n.push(r);return n}function F(e){return e&&e.actions&&typeof e.actions=="object"?Object.keys(e.actions):[]}function j(e,t,n){let r=F(e);if(r.length===0)return null;let i=t&&r.includes(t)?t:r.includes("idle")?"idle":r[0],o=e.actions[i];if(!o||typeof o!="object")return null;if(o.strip&&typeof o.strip.indices=="string")return{action:o,actionName:i,directionKey:null,entry:o,strip:o.strip,outfitSource:o.outfits&&typeof o.outfits=="object"?o.outfits:{}};if(o.directions&&typeof o.directions=="object"){let a=Object.keys(o.directions);if(a.length===0)return null;let s=n&&o.directions[n]?n:a.includes("S")?"S":a[0],l=[s,...a.filter(c=>c!==s)];for(let c of l){let u=o.directions[c];if(u&&u.strip&&typeof u.strip.indices=="string")return{action:o,actionName:i,directionKey:c,entry:u,strip:u.strip,outfitSource:u.outfits&&typeof u.outfits=="object"?u.outfits:o.outfits||{}}}}return null}function Xe(e,t,n){let r=Object.keys(t.outfitSource||{}),i=typeof n=="string"?n.trim():"",o="";i==="base"||i==="none"?o="":i&&r.includes(i)?o=i:typeof e.defaultOutfit=="string"&&r.includes(e.defaultOutfit)&&(o=e.defaultOutfit);let a=o&&t.outfitSource[o]||null;o&&!a&&(o="");let s=o&&e.outfits?e.outfits[o]:void 0,l=s&&s.composition==="complete"?"complete":"layered";return{id:o,composition:l,set:a}}function E(e,t,n){let r=typeof e=="string"&&e.length>0?e:w,i=t&&t.luts?t.luts[r]:void 0;if(Array.isArray(i))return i;let o=n&&n.luts?n.luts[r]:void 0;return Array.isArray(o)?o:t&&Array.isArray(t.palette)?t.palette:n&&Array.isArray(n.palette)?n.palette:[]}function re(e,t){let n=$(e.width,0,"sprite width",4096),r=$(e.height,0,"sprite height",4096);if(!n||!r)throw new Error("indexed sprite is missing width or height");if(typeof e.indices!="string")throw new Error("indexed sprite is missing indices");let i=Y(e,n*r),o=typeof e.transparentIndex=="number"?e.transparentIndex:t;return{width:n,height:r,indices:i,transparentIndex:o}}function Ce(e,t,n,r,i){let o=new Uint8Array(r*i);for(let a=0;a<i;a++)for(let s=0;s<r;s++){let l=n+s;o[a*r+s]=l>=0&&l<t?e[a*t+l]??0:0}return o}function Jt(e,t,n){let r=Array.isArray(e.sockets)&&e.sockets.length>0?e.sockets:Array.isArray(t.sockets)?t.sockets:[];if(r.length===0)return{};let i=r.find(o=>o&&o.frame===n+1)||r.find(o=>o&&o.frame===n)||r[n]||r[0];return i&&i.sockets&&typeof i.sockets=="object"?i.sockets:{}}function We(e,t,n,r){if(!n)return null;let i=Object.keys(n).map(o=>n[o]).filter(o=>!!(o&&o.sprite&&typeof o.sprite.indices=="string"));if(i.length===0)return null;if(r==="weapon"){let o=typeof t.weaponSocket=="string"?t.weaponSocket:null;if(o){let l=i.find(c=>c.socket===o);if(l)return l}let a=e.slotSchema,s=a&&typeof a.primaryWeaponSlot=="string"?a.primaryWeaponSlot:null;if(s){let l=i.find(c=>c.socket===s);if(l)return l}}return i[0]}function Zt(e,t,n,r){let i=e.sprite;if(!i||typeof i.indices!="string")return null;let o=typeof e.socket=="string"?e.socket:"",a=o?t[o]:void 0;if(!a)return null;let s=re(i,typeof i.transparentIndex=="number"?i.transparentIndex:-1),l=e.anchor&&typeof e.anchor.x=="number"?e.anchor.x:0,c=e.anchor&&typeof e.anchor.y=="number"?e.anchor.y:0,u=e.offset&&typeof e.offset.x=="number"?e.offset.x:0,p=e.offset&&typeof e.offset.y=="number"?e.offset.y:0,h=a.layer??(e.mount==="headwear"?"front":"back");return{kind:"gear",width:s.width,height:s.height,indices:s.indices,palette:E(n,i,r),transparentIndex:s.transparentIndex,x:Math.round(a.x+u-l),y:Math.round(a.y+p-c),z:h}}function Qt(e,t,n,r,i,o,a){if(!e||!e.assets)return[];let s=[];for(let l of Ge(t,n)){let c=e.assets[l.vfxId],u=c&&c.strip;if(!c||!u||typeof u.indices!="string")continue;let{cell:p,stripWidth:h,stripHeight:m,frameCount:I}=Ie(c.cell,u,32,"VFX"),N=typeof l.triggerFrame=="number"?l.triggerFrame:0,U=n-N,K=c.loop!==!1?(U%I+I)%I:Math.max(0,Math.min(I-1,U)),H=o/2,A=a/2;if(typeof l.anchor=="string"){let g=r[l.anchor];if(!g)continue;H=g.x,A=g.y}else if(l.anchor&&typeof l.anchor=="object"){let g=l.anchor;typeof g.x=="number"&&(H=g.x),typeof g.y=="number"&&(A=g.y)}let T=l.offset&&typeof l.offset.x=="number"?l.offset.x:0,S=l.offset&&typeof l.offset.y=="number"?l.offset.y:0,D=Y(u,h*m);s.push({kind:"vfx",width:p,height:m,indices:Ce(D,h,K*p,p,m),palette:E(i,u,null),transparentIndex:typeof u.transparentIndex=="number"?u.transparentIndex:-1,x:Math.round(H-p/2+T),y:Math.round(A-m/2+S),z:l.layer==="front"?"front":"back"})}return s}function _(e,t={}){let n=j(e,t.actionName,t.directionName);if(!n)throw new Error('Action "'+(t.actionName||"idle")+'" has no decodable strip');let r=n.action,i=n.strip,o=typeof t.lutName=="string"&&t.lutName.length>0?t.lutName:w,a=Xe(e,n,t.outfitName),{cell:s,stripWidth:l,stripHeight:c,frameCount:u}=Ie(e.cell,i,64,"rig"),p=Object.keys(n.outfitSource||{}),h=typeof r.frameDurationMs=="number"&&r.frameDurationMs>0?r.frameDurationMs:180,m=r.loop!==!1,I=t.showWeapon===!0?We(e,r,e.weapons,"weapon"):null,N=t.showHeadgear===!0?We(e,r,e.hats,"hat"):null,U=t.showVfx===!0&&!!t.vfxBank,K=(R,M,O)=>{let C=Jt(n.entry,r,R),P=[],L=[];if(U)for(let k of Qt(t.vfxBank,r,R,C,o,M,O))(k.z==="front"?L:P).push(k);for(let k of[I,N]){if(!k)continue;let x=Zt(k,C,o,i);x&&(x.z==="front"?L:P).push(x)}return{back:P,front:L}};if(a.id&&a.composition==="complete"&&a.set&&Array.isArray(a.set.frames)&&a.set.frames.length>0){if(a.set.frames.length>4096)throw new Error(\`rig frame count \${a.set.frames.length} exceeds the 4096 frame limit\`);let R=E(o,a.set,i),M=[],O=s,C=c,P=typeof a.set.transparentIndex=="number"?a.set.transparentIndex:-1,L=0;for(let k of a.set.frames){if(!k||typeof k.indices!="string")continue;let x=re(k,P);O=x.width,C=x.height;let b=K(L,x.width,x.height);M.push({width:x.width,height:x.height,layers:[...b.back,{kind:"outfit",width:x.width,height:x.height,indices:x.indices,palette:R,transparentIndex:x.transparentIndex},...b.front]}),L++}if(M.length>0)return{actionName:n.actionName,directionKey:n.directionKey,outfit:a.id,composition:"complete",lut:o,frameCount:M.length,frameDuration:h,loop:m,frameW:O,frameH:C,source:"outfit",outfitIds:p,frames:M}}let H=Y(i,l*c),A=E(o,i,null),T=typeof i.transparentIndex=="number"?i.transparentIndex:-1,S=a.set,D=S?E(o,S,i):[],g=n.entry.hairLayers,St=g?E(o,g,i):[],He=g&&Array.isArray(g.frames)?g.frames:[],me=S&&Array.isArray(S.frames)?S.frames:[],Rt=typeof g?.transparentIndex=="number"?g.transparentIndex:-1,It=typeof S?.transparentIndex=="number"?S.transparentIndex:-1,he=[],ge=s,be=c;for(let R=0;R<u;R++){let M=[],O=s,C=c,P=K(R,s,c),L=(b,V)=>{b>O&&(O=b),V>C&&(C=V)},k=He[R]||He.find(b=>b&&b.frame===R+1),x=(b,V)=>{if(!V||typeof V.indices!="string")return;let W=re(V,Rt);M.push({kind:b,width:W.width,height:W.height,indices:W.indices,palette:St,transparentIndex:W.transparentIndex}),L(W.width,W.height)};for(let b of P.back)M.push(b);if(k&&x("hair_back",k.hair_back),M.push({kind:"base",width:s,height:c,indices:Ce(H,l,R*s,s,c),palette:A,transparentIndex:T}),a.id&&S&&me[R]&&typeof me[R].indices=="string"){let b=re(me[R],It);M.push({kind:"outfit",width:b.width,height:b.height,indices:b.indices,palette:D,transparentIndex:b.transparentIndex}),L(b.width,b.height)}k&&(x("hair_bangs",k.hair_bangs),x("hair_top",k.hair_top));for(let b of P.front)M.push(b);O>ge&&(ge=O),C>be&&(be=C),he.push({width:O,height:C,layers:M})}return{actionName:n.actionName,directionKey:n.directionKey,outfit:a.id,composition:"layered",lut:o,frameCount:he.length,frameDuration:h,loop:m,frameW:ge,frameH:be,source:a.id?"composite":"base",outfitIds:p,frames:he}}function oe(e){return(t,n)=>{let r=e||(typeof document<"u"?document:void 0);if(!r)throw new Error("document is unavailable for canvas creation");let i=r.createElement("canvas");return i.width=t,i.height=n,i}}function q(e,t){return e.frames.map(n=>{$(n.width,0,"frame width",4096),$(n.height,0,"frame height",4096);let r=t(n.width,n.height);r.width=n.width,r.height=n.height;let i=r.getContext("2d");if(!i)throw new Error("2D canvas context is unavailable");let o=new Uint8ClampedArray(n.width*n.height*4);for(let s of n.layers){let{indices:l,width:c,height:u,palette:p,transparentIndex:h}=s,m=typeof s.x=="number"?Math.round(s.x):0,I=typeof s.y=="number"?Math.round(s.y):0,N=Math.max(0,-I),U=Math.min(u,n.height-I),K=Math.max(0,-m),H=Math.min(c,n.width-m);for(let A=N;A<U;A++)for(let T=K;T<H;T++){let S=l[A*c+T];if(S===h||S>=p.length)continue;let D=p[S];if(!D)continue;let g=((A+I)*n.width+(T+m))*4;o[g]=D[0],o[g+1]=D[1],o[g+2]=D[2],o[g+3]=255}}let a=i.createImageData(n.width,n.height);return a.data.set(o),i.putImageData(a,0,0),r})}function en(e,t,n){let r=e.strip;if(!r||typeof r.indices!="string")throw new Error("VFX asset is missing strip");let{cell:i,stripWidth:o,stripHeight:a,frameCount:s}=Ie(e.cell,r,32,"VFX"),l=Y(r,o*a),c=E(t||w,r,null),u=typeof r.transparentIndex=="number"?r.transparentIndex:-1,p=[];for(let m=0;m<s;m++)p.push({width:i,height:a,layers:[{kind:"vfx",width:i,height:a,indices:Ce(l,o,m*i,i,a),palette:c,transparentIndex:u}]});let h={actionName:"vfx",directionKey:null,outfit:"",composition:"layered",lut:t||w,frameCount:s,frameDuration:typeof e.frameDurationMs=="number"&&e.frameDurationMs>0?e.frameDurationMs:70,loop:e.loop!==!1,frameW:i,frameH:a,source:"base",outfitIds:[],frames:p};return{id:typeof e.id=="string"?e.id:"",label:typeof e.label=="string"?e.label:typeof e.id=="string"?e.id:"",frames:q(h,n),frameDuration:h.frameDuration,loop:h.loop,cell:i,frameW:i,frameH:a,frameCount:s}}function Ge(e,t){return(e&&e.taxonomy&&Array.isArray(e.taxonomy.vfxRefs)?e.taxonomy.vfxRefs:[]).filter(r=>!(!r||typeof r.vfxId!="string"||typeof r.triggerFrame=="number"&&t<r.triggerFrame||typeof r.endFrame=="number"&&t>r.endFrame))}function B(e){return String(e).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}function Ne(e){let t=String(e.id??"rig"),n=e.src||\`/api/rigs/\${encodeURIComponent(t)}\`,r=\`pxs-rig-\${t.replace(/[^a-zA-Z0-9_-]/g,"_")}\`,i=Number.isFinite(Number(e.scale))&&Number(e.scale)>0?Number(e.scale):4,o=String(e.action??"idle"),a=String(e.direction??"S"),s=String(e.palette??w),l=String(e.outfit??"none"),c=[\`id="\${B(r)}"\`,\`src="\${B(n)}"\`,\`action="\${B(o)}"\`,\`direction="\${B(a)}"\`,\`palette="\${B(s)}"\`,\`outfit="\${B(l)}"\`,\`scale="\${B(i)}"\`].join(" "),u=[\`action: \${JSON.stringify(o)}\`,\`direction: \${JSON.stringify(a)}\`,\`palette: \${JSON.stringify(s)}\`,\`outfit: \${JSON.stringify(l)}\`,\`scale: \${i}\`].join(", "),p=["import { loadRig, mountRig } from 'pxs-gen';",\`const bundle = await loadRig(\${JSON.stringify(n)});\`,"const canvas = document.createElement('canvas');",\`canvas.id = \${JSON.stringify(\`\${r}-canvas\`)};\`,"document.body.append(canvas);",\`mountRig(canvas, bundle, { \${u} });\`].join(\`
\`);return{html:\`<pxs-rig \${c}></pxs-rig>\`,js:p}}function Ye(e,t,n,r){if(n<=0)return 0;let i=Math.max(1,t),o=Math.floor(e/i);return r?(o%n+n)%n:Math.max(0,Math.min(o,n-1))}function qe(e,t,n,r,i,o){if(!o||r<=0)return{elapsed:e,playing:o};let a=e+t,s=o;if(!i){let l=Math.max(0,r-1)*n;a>=l+n&&(a=l,s=!1)}return{elapsed:a,playing:s}}function X(e){let t=e.viewport&&typeof e.viewport=="object"?e.viewport:{},n=typeof e.cell=="number"&&Number.isFinite(e.cell)&&e.cell>0?Math.min(4096,Math.floor(e.cell)):64,r=typeof t.width=="number"&&Number.isFinite(t.width)&&t.width>0?t.width:n,i=typeof t.height=="number"&&Number.isFinite(t.height)&&t.height>0?t.height:r,o=Math.min(4096,r),a=Math.min(4096,i),s=typeof t.baseOffsetY=="number"&&Number.isFinite(t.baseOffsetY)?t.baseOffsetY:0,l=Math.max(-4096,Math.min(4096,s));return{viewportW:o,viewportH:a,offsetY:l}}function Je(e,t,n=240,r=6){return Math.max(1,Math.min(r,Math.floor(n/Math.max(1,e,t))))}function Ze(e,t,n,r,i,o){let a=Math.max(.1,r);return{viewportW:e,viewportH:t,offsetY:n,scale:a,canvasW:Math.max(1,Math.round(e*a)),canvasH:Math.max(1,Math.round(t*a)),frameW:i,frameH:o,drawX:Math.max(0,Math.round((e-i)/2*a)),drawY:Math.round(n*a),drawW:Math.max(1,Math.round(i*a)),drawH:Math.max(1,Math.round(o*a))}}var Re=class{constructor(t,n={}){d(this,"canvas");d(this,"ctx");d(this,"createCanvas");d(this,"maxScale");d(this,"minScale");d(this,"onFrame");d(this,"rig",null);d(this,"actionName",null);d(this,"directionKey",null);d(this,"requestedOutfit","");d(this,"lut",w);d(this,"scale",1);d(this,"playing",!0);d(this,"flipped",!1);d(this,"showWeapon",!1);d(this,"showHeadgear",!1);d(this,"showVfx",!1);d(this,"vfxBank",null);d(this,"elapsed",0);d(this,"lastTs",0);d(this,"raf",0);d(this,"plan",null);d(this,"frames",[]);d(this,"frameDuration",180);d(this,"loop",!0);d(this,"frameW",0);d(this,"frameH",0);d(this,"viewportW",64);d(this,"viewportH",64);d(this,"offsetY",0);d(this,"cache",new Map);this.canvas=t;let r=t.getContext("2d");if(!r)throw new Error("2D canvas context is unavailable");this.ctx=r,this.createCanvas=n.createCanvas||oe(n.document),this.maxScale=typeof n.maxScale=="number"&&n.maxScale>0?n.maxScale:6,this.minScale=typeof n.minScale=="number"&&n.minScale>0?n.minScale:1,this.scale=typeof n.scale=="number"&&n.scale>0?n.scale:1,this.vfxBank=n.vfxBank??null,this.onFrame=n.onFrame}setRig(t,n={}){let r=F(t);if(r.length===0)throw new Error("rig has no actions");this.stop(),this.rig=t,this.cache.clear();let i=n.actionName&&r.includes(n.actionName)?n.actionName:r.includes("idle")?"idle":r[0],o=X(t);this.viewportW=o.viewportW,this.viewportH=o.viewportH,this.offsetY=o.offsetY,this.lut=n.lutName||w,this.requestedOutfit=n.outfitName||"",this.actionName=i,this.directionKey=this.pickDirection(i,n.directionName||null),n.keepScale||(this.scale=Math.max(this.minScale,Math.min(this.maxScale,Je(this.viewportW,this.viewportH,240,this.maxScale)))),this.elapsed=0,this.lastTs=0,this.playing=!0,this.applyFrames(),this.draw()}pickDirection(t,n){let r=this.rig&&this.rig.actions?this.rig.actions[t]:void 0,i=z(r);return i.length===0?null:n&&i.includes(n)?n:i.includes("S")?"S":i[0]}actions(){return F(this.rig)}directions(){let t=this.rig&&this.rig.actions&&this.actionName?this.rig.actions[this.actionName]:void 0;return z(t)}outfits(){return this.plan?this.plan.outfitIds.slice():[]}resolvedOutfit(){return this.plan?this.plan.outfit:""}resolvedComposition(){return this.plan?this.plan.composition:"layered"}frameCount(){return this.frames.length}selectAction(t){this.rig&&this.actions().includes(t)&&(this.actionName=t,this.directionKey=this.pickDirection(t,this.directionKey),this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectDirection(t){!this.rig||!this.actionName||this.directions().includes(t)&&(this.directionKey=t,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectOutfit(t){this.requestedOutfit=t||"",this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}selectLut(t){this.lut=t||w,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}setScale(t){let n=Number(t);!Number.isFinite(n)||n<this.minScale||(this.scale=Math.min(this.maxScale,n),this.draw())}setShowWeapon(t){this.showWeapon=!!t,this.refreshFrames()}setShowHeadgear(t){this.showHeadgear=!!t,this.refreshFrames()}setShowVfx(t){this.showVfx=!!t,this.refreshFrames()}setFlip(t){this.flipped=!!t,this.draw()}toggleFlip(){return this.flipped=!this.flipped,this.draw(),this.flipped}refreshFrames(){this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}applyFrames(){if(!this.rig||!this.actionName)return;let t=[this.actionName,this.directionKey||"-",this.lut,this.requestedOutfit||"-",this.showWeapon?"w":"-",this.showHeadgear?"h":"-",this.showVfx?"v":"-"].join("|"),n=this.cache.get(t);if(!n){let r=_(this.rig,{actionName:this.actionName,directionName:this.directionKey,outfitName:this.requestedOutfit,lutName:this.lut,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,showVfx:this.showVfx,vfxBank:this.vfxBank}),i=q(r,this.createCanvas);n={plan:r,frames:i},this.cache.set(t,n)}this.plan=n.plan,this.frames=n.frames,this.frameDuration=n.plan.frameDuration,this.loop=n.plan.loop,this.frameW=n.plan.frameW,this.frameH=n.plan.frameH,n.plan.directionKey&&n.plan.directionKey!==this.directionKey&&(this.directionKey=n.plan.directionKey)}currentFrameIndex(){return Ye(this.elapsed,this.frameDuration,this.frames.length,this.loop)}draw(){if(this.frames.length===0)return;let t=Math.max(0,Math.min(this.frames.length-1,this.currentFrameIndex())),n=this.frames[t],r=Ze(this.viewportW,this.viewportH,this.offsetY,this.scale,this.frameW,this.frameH);(this.canvas.width!==r.canvasW||this.canvas.height!==r.canvasH)&&(this.canvas.width=r.canvasW,this.canvas.height=r.canvasH),this.ctx.imageSmoothingEnabled=!1,this.ctx.clearRect(0,0,r.canvasW,r.canvasH);let i=this.flipped&&typeof this.ctx.save=="function"&&typeof this.ctx.translate=="function"&&typeof this.ctx.scale=="function"&&typeof this.ctx.restore=="function";i&&(this.ctx.save(),this.ctx.translate(r.canvasW,0),this.ctx.scale(-1,1)),this.ctx.drawImage(n,r.drawX,r.drawY,r.drawW,r.drawH),i&&this.ctx.restore(),this.onFrame&&this.onFrame(t,this.frames.length)}play(){if(!this.playing){let t=this.frames.length;!this.loop&&this.elapsed>=this.frameDuration*Math.max(0,t-1)&&(this.elapsed=0),this.lastTs=0}return this.playing=!0,this.startLoop(),!0}pause(){return this.playing=!1,!1}toggle(){return this.playing?this.pause():this.play()}stepFrame(t=1){this.playing=!1;let n=this.frames.length;if(n===0)return;let i=((this.currentFrameIndex()+t)%n+n)%n;this.elapsed=i*this.frameDuration,this.lastTs=0,this.draw()}seekFrame(t){this.playing=!1;let n=this.frames.length;if(n===0)return;let r=Math.max(0,Math.min(n-1,Math.floor(t)));this.elapsed=r*this.frameDuration,this.lastTs=0,this.draw()}startLoop(){this.raf||!this.rig||typeof requestAnimationFrame=="function"&&(this.raf=requestAnimationFrame(t=>this.tick(t)))}tick(t){this.raf=0,this.lastTs===0&&(this.lastTs=t);let n=Math.min(250,Math.max(0,t-this.lastTs));if(this.lastTs=t,this.playing&&this.frames.length>0){let r=this.currentFrameIndex(),i=qe(this.elapsed,n,this.frameDuration,this.frames.length,this.loop,this.playing);this.elapsed=i.elapsed,this.playing=i.playing,(this.currentFrameIndex()!==r||!this.playing)&&this.draw()}this.rig&&this.playing&&(this.raf=requestAnimationFrame(r=>this.tick(r)))}stop(){this.raf&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(this.raf),this.raf=0}};var ae=["darkroom","paper","alpha"],tn={darkroom:"bdDarkroom",paper:"bdPaper",alpha:"bdAlpha"},nn="B";function Oe(e){return e==="darkroom"||e==="paper"||e==="alpha"}function Ae(e){return e==="light"?"paper":"darkroom"}function Qe(e){let t=ae.indexOf(e);return ae[(t+1)%ae.length]}function rn(e={}){let t=e.theme||"dark",n=e.material||Ae(t),r=e.material!==void 0;return{get material(){return n},get theme(){return t},get pinned(){return r},setTheme(i){return t=i,r||(n=Ae(t)),n},setMaterial(i){return Oe(i)&&(n=i,r=!0),n},cycle(){return this.setMaterial(Qe(n))}}}function on(e,t={}){let n=X(e);try{let i=_(e,{actionName:t.actionName??void 0,directionName:t.directionName??void 0,outfitName:t.outfitName??void 0,lutName:t.lutName??void 0}).frames[0],o=-1;if(i){let a=i.layers.filter(l=>l.kind==="outfit"||l.kind==="base"),s=a.length>0?a:i.layers;for(let l of s){let c=typeof l.y=="number"?l.y:0;for(let u=0;u<l.height;u++)for(let p=0;p<l.width;p++){let h=l.indices[u*l.width+p];if(h===l.transparentIndex||h>=l.palette.length)continue;let m=u+c;m>o&&(o=m)}}}if(o>=0&&n.viewportH>0){let a=n.offsetY+o+1;return{footPct:Math.max(40,Math.min(98,a/n.viewportH*100)),footY:a,maxPixelY:o,viewportH:n.viewportH}}}catch{}return{footPct:88,footY:Math.round(n.viewportH*.88),maxPixelY:-1,viewportH:n.viewportH}}function an(e,t,n){!e||!Oe(t)||(e.dataset&&(e.dataset.backdrop=t),typeof e.setAttribute=="function"&&e.setAttribute("data-backdrop",t),e.classList&&typeof e.classList.add=="function"&&e.classList.add("pxs-stage"),n&&e.style&&typeof e.style.setProperty=="function"&&e.style.setProperty("--pxs-ground-top",\`\${n.footPct.toFixed(2)}%\`))}function et(e){if(!e||typeof e!="object")return!1;if("isContentEditable"in e&&e.isContentEditable)return!0;let t="tagName"in e&&typeof e.tagName=="string"?e.tagName.toUpperCase():"";if(t==="INPUT"||t==="TEXTAREA"||t==="SELECT")return!0;if("getAttribute"in e&&typeof e.getAttribute=="function"){let n=e.getAttribute.call(e,"contenteditable");if(n===""||n==="true"||n==="plaintext-only")return!0}return!1}function sn(e){if(!e||typeof e.key!="string"||e.ctrlKey||e.metaKey||e.altKey)return null;if(e.key==="Escape")return"close";if(et(e.target))return null;switch(e.key){case" ":case"Spacebar":return"play-pause";case"ArrowLeft":return"step-prev";case"ArrowRight":return"step-next";case"f":case"F":return"flip";case"b":case"B":return"backdrop";default:return null}}var se=["original","ember","frost","forest"],le=[[102,102,102],[153,153,153],[204,204,204]];function ln(e){return .2126*e[0]+.7152*e[1]+.0722*e[2]}function cn(e,t){return Math.hypot(e[0]-t[0],e[1]-t[1],e[2]-t[2])}function tt(e){return\`rgb(\${e[0]}, \${e[1]}, \${e[2]})\`}function un(e){let t=n=>Math.max(0,Math.min(255,Math.round(n))).toString(16).padStart(2,"0");return\`#\${t(e[0])}\${t(e[1])}\${t(e[2])}\`}function Ee(e){if(!e)return[...se];let n=j(e,null,null)?.strip.luts;if(n&&typeof n=="object"){let r=Object.keys(n),i=se.filter(s=>r.includes(s)),o=r.filter(s=>!i.includes(s)),a=[...i,...o];if(a.length>0)return a}return[...se]}function nt(e,t,n,r=3){let i=new Map;for(let s=0;s<e.length;s++){let l=e[s];l===n||l<0||l>=t.length||i.set(l,(i.get(l)||0)+1)}let o=[...i.entries()].sort((s,l)=>l[1]-s[1]||s[0]-l[0]).map(([s])=>s),a=[];for(let s of[0,1]){for(let l of o){if(a.length>=r)break;if(a.includes(l))continue;let c=t[l];!c||c.length<3||s===0&&(ln(c)<28||a.some(u=>t[u]&&cn(t[u],c)<42))||a.push(l)}if(a.length>=r)break}return a}function rt(e,t={}){let n=Math.max(1,t.limit??3),r=t.lutName||w,i=()=>{try{let o=j(e,t.actionName??null,t.directionName??null),a=t.outfitName&&o?o.outfitSource[t.outfitName]:null,s=E(r,a,o?o.strip:null),l=s.length>=n?s:[...s,...le];return Array.from({length:n},(c,u)=>[...l[u]||le[u%3]])}catch{return Array.from({length:n},(o,a)=>[...le[a%3]])}};try{let a=_(e,{actionName:t.actionName??void 0,directionName:t.directionName??void 0,outfitName:t.outfitName??void 0,lutName:r}).frames[0];if(!a||a.layers.length===0)return i();let s=a.layers.find(u=>u.kind==="outfit")||a.layers.find(u=>u.kind==="base")||a.layers[a.layers.length-1],c=nt(s.indices,s.palette,s.transparentIndex,n).map(u=>s.palette[u]).filter(u=>Array.isArray(u)&&u.length>=3).map(u=>[u[0],u[1],u[2]]);if(c.length===0)return i();for(;c.length<n;)c.push([...c[c.length-1]]);return c.slice(0,n)}catch{return i()}}function dn(e,t={}){return rt(e,t).map(tt)}var it=["NW","N","NE","W",null,"E","SW","S","SE"];function Le(e,t){let n=[];if(Array.isArray(e))for(let a of e)typeof a=="string"&&a.length>0&&!n.includes(a)&&n.push(a);let r=ie.filter(a=>!n.includes(a)),i=n.length<=1,o=it.map(a=>{if(a===null)return{key:null,center:!0,available:!1,disabled:!1,selected:!1,translucent:!1};let s=n.includes(a);return{key:a,center:!1,available:s,disabled:!s,selected:s&&a===t,translucent:!s}});return{hidden:i,available:n,missing:[...r],cells:o}}function fn(e,t){return e.available.includes(t)?t:null}function Fe(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function pn(e,t={}){if(e.hidden)return"";let n=t.label||"Direction",r=t.currentDirection!==void 0?t.currentDirection:void 0,i=e.cells.map(o=>{if(o.center||o.key===null)return'<span class="pxs-compass-center" aria-hidden="true"></span>';let a=r!==void 0?o.available&&o.key===r:o.selected;return\`<button type="button" class="pxs-compass-cell" data-dir="\${Fe(o.key)}" \${o.disabled?"disabled ":""}aria-pressed="\${a?"true":"false"}" data-available="\${o.available?"true":"false"}" translate="no">\${Fe(o.key)}</button>\`}).join("");return\`<div class="pxs-compass" role="group" aria-label="\${Fe(n)}">\${i}</div>\`}var ce=["locomotion","combat","defense","reaction","other"],at={idle:"locomotion",walk:"locomotion",run:"locomotion",walk_exhausted:"locomotion",skid:"locomotion",jump:"locomotion",fall:"locomotion",roll:"locomotion",guard:"defense",parry_recoil:"defense",hit:"reaction",death:"reaction",attack_unarmed:"combat",cast:"combat"},ot={locomotion:"catLocomotion",combat:"catCombat",defense:"catDefense",reaction:"catReaction",other:"catOther"};function ue(e,t){let n=e?.actions?.[t];return!!(n?.taxonomy&&Array.isArray(n.taxonomy.vfxRefs)&&n.taxonomy.vfxRefs.length>0)}function st(e){return!e||!e.actions?!1:Object.values(e.actions).some(t=>!!(t?.taxonomy?.vfxRefs&&t.taxonomy.vfxRefs.length>0))}function lt(e,t){let n=at[t];if(n)return n;let r=e?.actions?.[t]?.taxonomy,i=y(r)&&typeof r.category=="string"?r.category:void 0;return i&&ce.includes(i)&&ce.includes(i)?i:"other"}function ct(e,t,n="en-US"){let r=y(e)?e:null,i=Array.isArray(e)?e.filter(s=>typeof s=="string"):F(r),o=new Map;for(let s of i){let l=lt(r,s),c=o.get(l)||[];c.push(s),o.set(l,c)}let a=[];for(let s of ce){let l=o.get(s);!l||l.length===0||a.push({id:s,label:f(n,ot[s]),labelKey:ot[s],items:l.map(c=>({id:c,label:G(c,n),selected:c===t,hasVfx:r?ue(r,c):!1}))})}return a}function ut(e,t={}){let n=t.locale||"en-US",r=F(e);if(r.length===0)return{kind:"hidden",visible:!1};let i=t.actionName&&r.includes(t.actionName)?t.actionName:r.includes("idle")?"idle":r[0];return r.length===1?{kind:"static",visible:!0,action:r[0],label:G(r[0],n)}:r.length>6?{kind:"menu",visible:!0,grouped:!0,groups:ct(e,i,n)}:{kind:"menu",visible:!0,grouped:!1,groups:[{id:"all",label:f(n,"motion"),labelKey:"motion",items:r.map(o=>({id:o,label:G(o,n),selected:o===i,hasVfx:e?ue(e,o):!1}))}]}}function dt(e){return!e||typeof e!="object"?!1:Object.values(e).some(t=>!!(t&&t.sprite&&typeof t.sprite.indices=="string"))}function ft(e,t={}){let n=dt(e?.hats),r=t.locale||"en-US",i=t.outfitName!==void 0?t.outfitName==="base"||t.outfitName==="none"?"":t.outfitName||"":e?.defaultOutfit||"",o=i&&e?.outfits?e.outfits[i]:void 0,a=!!(o&&(o.coverage==="full_head"||o.suppressesHeadgear===!0)),s=n&&a?f(r,"fullHeadHint"):"";return{visible:n,disabled:n&&a,suppressedByOutfit:a,forceOff:n&&a,reason:a?"helm-over-gear":null,tip:s,reasonText:s}}function pt(e,t={}){let n=e&&e.outfits&&typeof e.outfits=="object"?Object.keys(e.outfits):[],r=t.locale||"en-US",i=t.outfitName,o="";i&&i!=="base"&&i!=="none"&&n.includes(i)?o=i:i===void 0&&e?.defaultOutfit&&n.includes(e.defaultOutfit)&&(o=e.defaultOutfit);let a=[{id:"",label:f(r,"baseOutfit"),selected:o===""}];for(let s of n)a.push({id:s,label:Se(s,e,r),selected:o===s});return{visible:n.length>0,selected:o,options:n.length>0?a:[]}}function mn(e,t={}){let n=t.locale||"en-US",r=F(e),i=t.actionName&&r.includes(t.actionName)?t.actionName:r.includes("idle")?"idle":r[0]||null,o=z(i&&e?.actions?e.actions[i]:void 0),a=o.includes(t.directionName||"")?t.directionName:o.includes("S")?"S":o[0]??null,s=Le(o,a),l=pt(e,{outfitName:t.outfitName,locale:n}),c=ft(e,{outfitName:l.selected||null,locale:n}),u=i?ue(e,i):!1;return{motion:ut(e,{actionName:i,locale:n}),direction:{visible:!s.hidden,available:o},compass:s,palette:{visible:!0,keys:Ee(e)},outfit:l,weapon:{visible:dt(e?.weapons)},headgear:c,vfx:{visible:st(e),actionHasVfx:u,tip:u?f(n,"vfxHintOn"):f(n,"vfxHintIdle")}}}function mt(e,t,n=32,r=2){let i=Math.max(1,e),o=Math.max(1,t),a=Math.max(1,n-r*2),s=Math.min(a/i,a/o),l=Math.max(1,Math.round(i*s)),c=Math.max(1,Math.round(o*s));return{scale:s,dx:Math.max(0,Math.round((n-l)/2)),dy:Math.max(0,Math.round(n-r-c)),dw:l,dh:c}}function ht(e,t={}){let n=Math.max(1,Math.round(t.size||32)),r=t.createCanvas||oe(t.document),i=F(e);if(i.length===0)return null;let o=t.actionName&&i.includes(t.actionName)?t.actionName:i.includes("idle")?"idle":i[0];try{let a=_(e,{actionName:o,directionName:t.directionName??"S",outfitName:t.outfitName??e.defaultOutfit,lutName:t.lutName||w}),s=q(a,r);if(s.length===0)return null;let l=r(n,n);l.width=n,l.height=n;let c=l.getContext("2d");if(!c)return null;c.imageSmoothingEnabled=!1,c.clearRect(0,0,n,n);let u=mt(a.frameW,a.frameH,n),p=s[0];return c.drawImage(p,u.dx,u.dy,u.dw,u.dh),l}catch{return null}}var Te=new Map;function hn(e,t={}){let n=t.size||32,r=[e.id||"",n,t.lutName||w,t.outfitName??e.defaultOutfit??"",t.actionName||"",t.directionName||"S"].join("|");if(!t.createCanvas&&Te.has(r))return Te.get(r);let i=ht(e,t),o="";if(i&&"toDataURL"in i&&typeof i.toDataURL=="function")try{o=i.toDataURL("image/png")}catch{o=""}return!t.createCanvas&&o&&Te.set(r,o),o}var gt=[{id:"html",labelKey:"tabHtml"},{id:"js",labelKey:"tabJs"},{id:"react",labelKey:"tabReact"}];function bt(e){let t="";for(let n=0;n<e.length;n++){let r=e.charCodeAt(n);r>=32&&r!==127&&(t+=e[n])}return t}function De(e){let n=bt(e).split("\\\\").join("/").split("/").filter(Boolean);return n.length>0?n[n.length-1]:""}function gn(e){return bt(e).trim().split("\\\\").join("/").split("/").filter(r=>r.length>0&&r!=="."&&r!=="..").join("/")}function yt(e={}){let t=e.source&&e.source.kind==="path"?e.source.path||e.source.id:e.source?.path,n=e.path||t;return n&&n.trim()||e.fileName||(y(e.file)&&typeof e.file.name=="string"?e.file.name:"")?!1:!!(e.source&&e.source.kind==="builtin")}function xt(e={}){let t=e.source&&e.source.kind==="path"?e.source.path||e.source.id:e.source?.path,n=e.path||t;if(n&&n.trim()){let a=gn(n);if(a)return\`./\${a}\`}let r=e.fileName||"";if(!r&&y(e.file)&&typeof e.file.name=="string"&&(r=e.file.name),r){let a=De(r);if(a)return\`./\${a}\`}let i=e.rigId||e.source?.id||"rig",o=De(i)||"rig";return\`./\${/\\.(pxsrig|json)$/i.test(o)?o:\`\${o}.pxsrig\`}\`}function fe(e={}){return yt(e)?\`builtin:\${v(De(e.rigId||e.source?.id||"rig"),64)||"rig"}\`:xt(e)}function de(e){let t=fe(e),n=v(e.id||e.rig?.id||"rig",64)||"rig",r=v(e.action||"idle",64)||"idle",i=e.direction&&v(e.direction,16)||"S",o=v(e.palette||w,64)||w,a=e.outfit&&v(e.outfit,64)||"none",s=Number(e.scale),l=Number.isFinite(s)&&s>0?s:4,c=Ne({id:n,action:r,direction:i,palette:o,outfit:a,scale:l,src:t}),u=["import { definePxsRig } from 'pxs-gen/render-canvas2d';","","definePxsRig();","","export function CharacterPreview() {","  return (","    <pxs-rig",\`      src=\${JSON.stringify(t)}\`,\`      action=\${JSON.stringify(r)}\`,...e.direction?[\`      direction=\${JSON.stringify(i)}\`]:[],\`      palette=\${JSON.stringify(o)}\`,\`      outfit=\${JSON.stringify(a)}\`,\`      scale={\${l}}\`,"    />","  );","}"].join(\`
\`);return{html:c.html,js:c.js,react:u,src:t}}function bn(e={}){let t=!1,n="html";return{get isOpen(){return t},get activeTab(){return n},openDrawer(){t=!0},close(){t=!1},toggle(){return t=!t,t},setTab(r){(r==="html"||r==="js"||r==="react")&&(n=r)},tabs(r="en-US"){return gt.map(i=>({id:i.id,label:f(r,i.labelKey),active:i.id===n}))},snippets(r){return de(r)},activeSnippet(r){return de(r)[n]},async copy(r){let i=de(r)[n],o=e.writeText||(typeof navigator<"u"&&navigator.clipboard?a=>navigator.clipboard.writeText(a):null);if(!o)throw new Error("Clipboard access is blocked by the host");return await o(i),i}}}function vt(e){return!Number.isFinite(e)||e<0?"":e<1024?\`\${Math.round(e)} B\`:\`\${(e/1024).toFixed(1)} KB\`}function wt(e="en-US"){return[{keys:["Space"],label:f(e,"kbSpace")},{keys:["←","→"],label:f(e,"kbArrows")},{keys:["F"],label:f(e,"kbFlip")},{keys:["B"],label:f(e,"kbBg")},{keys:["Esc"],label:f(e,"kbEsc")}]}function kt(e){let t=e.locale||"en-US",n=e.rig,r=[],i=(s,l,c)=>{c==null||c===""||r.push({key:s,label:l,value:String(c),translate:"no"})},o=n?j(n,null,null):null,a=z(o?.action||null);if(i("id",f(t,"specId"),v(n?.id||e.source?.id||e.rigId||"rig",80)),i("profile",f(t,"specProfile"),v(n?.profile||"",64)),i("cell",f(t,"specCell"),n?.cell?\`\${n.cell}×\${n.cell}\`:""),n){let s=X(n);i("viewport",f(t,"specViewport"),\`\${s.viewportW}×\${s.viewportH}\`),i("actions",f(t,"specActions"),n.actions?Object.keys(n.actions).length:0),i("outfits",f(t,"specOutfits"),n.outfits?Object.keys(n.outfits).length:0);let l=o?.action.frameDurationMs;typeof l=="number"&&l>0&&i("frameDuration",f(t,"specFrameDuration"),\`\${l} ms\`)}return a.length>1&&i("directions",f(t,"direction"),a.join(" ")),i("schema",f(t,"specSchema"),v(n?.schemaVersion||"pxs-rig-character/1",64)),typeof e.bytes=="number"&&e.bytes>0&&i("bytes",f(t,"specSize"),vt(e.bytes)),i("path",f(t,"specPath"),fe({...e,rigId:e.rigId||e.rig?.id})),r}function yn(e){let t=e.locale||"en-US";return{title:f(t,"details"),open:!1,specs:kt(e),shortcuts:wt(t)}}function xn(){let e=!1;return{get isOpen(){return e},openPopover(){e=!0},close(){e=!1},toggle(){return e=!e,e}}}var pe=[{id:"silhouette",labelKey:"chipSilhouette",tag:"Silhouette"},{id:"motion",labelKey:"chipMotion",tag:"Motion"},{id:"colors",labelKey:"chipColors",tag:"Colors"},{id:"outfit",labelKey:"chipOutfit",tag:"Outfit"}];function _e(e){return pe.some(t=>t.id===e)}function Pe(e,t,n={}){let r=vn(String(e||"")).trim();if(!r)return null;let i=v(n.fileName||n.rigLabel||n.rigId||"character",80)||"character",o=t&&_e(t)?pe.find(c=>c.id===t):void 0,a=o?\`[\${o.tag}] \`:"",s=[];n.action&&s.push(\`action=\${v(n.action,64)}\`),n.direction&&s.push(\`dir=\${v(n.direction,16)}\`),n.palette&&s.push(\`palette=\${v(n.palette,64)}\`),n.outfit&&s.push(\`outfit=\${v(n.outfit,64)}\`);let l=s.length>0?\` (\${s.join(", ")})\`:"";return\`Refine \${i}\${l}: \${a}\${r}\`}function vn(e){let t="";for(let n=0;n<e.length;n++){let r=e.charCodeAt(n);(r>=32&&r!==127||r===10)&&(t+=e[n])}return t}function wn(e={}){let t=!1,n="",r=null,i=()=>{e.onStateChange&&e.onStateChange()};return{get isOpen(){return t},get text(){return n},get tag(){return r},open(){t=!0,i()},close(){t=!1,i()},toggle(){return t=!t,i(),t},setText(o){n=String(o??""),i()},selectTag(o){r=o!==null&&_e(o)?o:null,i()},toggleTag(o){return r=r===o?null:o,i(),r},chips(o="en-US"){return pe.map(a=>({id:a.id,tag:a.tag,selected:r===a.id,label:f(o,a.labelKey)}))},buildMessage(o={}){return Pe(n,r,o)},async submit(o={}){let a=Pe(n,r,o);if(!a)return null;let s;if(e.sendMessage)s=await e.sendMessage(a);else if(e.bridge)s=await e.bridge.request(te,ne(a));else throw new Error("Refine composer has no bridge configured");return n="",r=null,t=!1,i(),s}}}return Ft(kn);})();
globalThis.PXSPlayer = PXSStudioUI;

</script>
<script>
(() => {
  'use strict';

  const UI = PXSStudioUI;
  const RIG_SCHEMA = 'pxs-rig-character/1';
  const FILE_URI_PREFIX = 'antigravity-file://';
  const RESOURCES_EXTENSION = 'com.google.antigravity/resources';
  const WRITE_METHOD = RESOURCES_EXTENSION + '/write';
  const MAX_RIG_BYTES = 10 * 1024 * 1024;
  const INLINED_VFX_BANK = {"schemaVersion":"vfx-bank/1","assets":{"vfx_slash_arc":{"schemaVersion":"vfx-asset/1","id":"vfx_slash_arc","label":"Slash Arc","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"BgAOARIABgEIAwYBDAAGAQgDBgEMAAQBDgMGAQgADgESAAYBCAMGAQwABgEIAwYBDAAEAQ4DBgEGAAQBCgMEAQ4ABAEEAwgGBAMEAQgABAEEAwgGBAMEAQgABAECAw4GBAMEAQQABAEKAwQBDgAEAQQDCAYEAwQBCAAEAQQDCAYEAwQBCAAEAQIDDgYEAwQBAgAEAQIDCgYCAwIBDAAEAQIDBgYEAwYGAgMCAQYABAECAwYGBgMEBgIDBAEEAAQBAgMEBgoDBgYCAwIBAgAEAQIDCgYCAwIBDAAEAQIDBgYEAwYGAgMCAQYABAECAwYGBgMEBgIDBAEEAAQBAgMEBgoDBgYCAwYBAgMEBggDBAEKAAQBAgMEBgQDBAEEAwIGAgMCAQQABAECAwQGBAMGAQIDBAYCAwgBAgMCBgQDCgEEAwIGAgMGAQIDBAYIAwQBCgAEAQIDBAYEAwQBBAMCBgIDAgEEAAQBAgMEBgQDBgECAwQGAgMIAQIDAgYEAwoBBAMCBgIDBAECAwQGAgMKAQwAAgECAwQGAgMMAQIDBAEEAAIBAgMEBgIDBgECAAQBBAMCBgIDBAECAwQGAgMEAQYABgECAwIGAgMCAQIDBAYCAwoBDAACAQIDBAYCAwwBAgMEAQQAAgECAwQGAgMGAQIABAEEAwIGAgMEAQIDBAYCAwQBBgAGAQIDAgYCAwIBAgMCBgIDBAEUAAIDBAYCAwQBCAAGAQYAAgECAwIGAgMEAQgABgECAwYBAgMCBgIDBAEMAAIBAgMCBgIDAgECAwIGAgMEARQAAgMEBgIDBAEIAAYBBgACAQIDAgYCAwQBCAAGAQIDBgECAwIGAgMEAQwAAgECAwIGBAMCBgIDBAEWAAIDAgYCAwQBFgACAwIGAgMEAQ4ABgECAAIBAgMCBgIDAgEOAAIBAgMCBgQDAgYCAwQBFgACAwIGAgMEARYAAgMCBgIDBAEOAAYBAgACAQIDAgYCAwIBDgACAQIDAgYEAwIGAgMCARgAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBDgAEAQIDAgECAwIGAgMCARgAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBDgAEAQIDAgECAwIGAgMEARYAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBEAAGAQIDAgYCAwQBFgACAwIGAgMCARgAAgMCBgIDAgEYAAIBAgMCBgIDAgEQAAYBAgMEBgIDAgEWAAIDAgYCAwQBFgACAwIGAgMEARYAAgECAwIGAgMCARYAAgMEBgIDAgEWAAIDAgYCAwQBFgACAwIGAgMEARYAAgECAwIGAgMCARYAAgECAwIGAgMEARQAAgMEBgIDBAEUAAIDBAYCAwIBFgACAQIDAgYCAwQBFAACAQIDAgYCAwQBFAACAwQGAgMEARQAAgMEBgIDAgEWAAIBAgMCBgIDBAEUAAIHAgMEBgIDAgEUAAIBAgMCBgQDBAESAAIBAgMCBgIDBgESAAIBAgMEBgIDBgEQAAIHAgMEBgIDAgEUAAIBAgMCBgQDBAESAAIBAgMCBgIDBgESAAIBAgMEBgIDBgEQAAIBAgcEAwQBFAAEAQIDBAYCAwIBEgACAQIDBAYEAwYBDgAEAQIDBAYEAwoBCAACAQIHBAMEARQABAECAwQGAgMCARIAAgECAwQGBAMGAQ4ABAECAwQGBAMKAQgABAECBwQBGAAEAQIDAgYCAwIBEgAEAQIDBgYEAwQBDgAEAQIDBgYIAwQBBgAEAQIHBAEYAAQBAgMCBgIDAgESAAQBAgMGBgQDBAEOAAQBAgMGBggDBAEIAAYBHAACAQQHBAEUAAQBBAMGBgIDAgEQAAQBBAMKBgIDAgEIAAYBHAACAQQHBAEUAAQBBAMGBgIDAgEQAAQBBAMKBgIDAgEqAAgBGAAGAQQDAgcEARIABgEIAwIHBAEqAAgBGAAGAQQDAgcEARIABgEIAwIHBAEGAA==","codec":"rle-b64/1","palette":[[0,0,0],[8,16,34],[16,67,92],[32,183,208],[93,238,242],[170,248,250],[255,255,255],[77,116,255]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,16,34],[16,67,92],[32,183,208],[93,238,242],[170,248,250],[255,255,255],[77,116,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_slash_after":{"schemaVersion":"vfx-asset/1","id":"vfx_slash_after","label":"Slash Afterimage","frameDurationMs":60,"loop":false,"cell":32,"strip":{"width":96,"height":32,"transparentIndex":0,"indices":"DAAMARQADAEUAAwBFAAMARQADAEUAAwBEAAGAQgDBgEMAAYBCAMGAQwABgEIAwYBDAAGAQgDBgEMAAYBCAMGAQwABgEIAwYBCgAEAQQDCAYEAwQBCAAEAQQDCAYCAwIHAgEKAAQBAgcCAwgGAgMCBwQBCAAEAQQDCAYEAwQBCAAEAQQDCAYCAwIHAgEKAAQBAgcCAwgGAgMCBwQBBgAEAQIDBgYEAwYGAgMCAQYABAECAwYGBAMCBgIDBAEIAAQBAgMCBgIDAgYEAwYGAgMCAQYABAECAwYGBAMGBgIDAgEGAAQBAgMGBgQDAgYCAwQBCAAEAQIDAgYCAwIGBAMGBgIDAgEEAAQBAgMEBgQDBAEGAwQBBAAEAQIDAgcCBgQDBAECAwQBCAAEAQIDAgYCAwIBAgMEAQYDBAEEAAQBAgMEBgQDBAEGAwQBBAAEAQIDAgcCBgQDBAECAwQBCAAEAQIDAgYCAwIBAgMEAQYDBAECAAQBAgMCBgQDEAEEAAQBCAMMAQgABAECBwIGAgMUAQIABAECAwIGBAMQAQQABAEIAwwBCAAEAQIHAgYCAxQBAgACAQIDBAYCAwQBEgACAQIDBAYCAwQBEgACAQIDBAYCAwIBDAACAQIHAgECAAIBAgMEBgIDBAESAAIBAgMEBgIDBAESAAIBAgMEBgIDAgEMAAIBAgcCAQIAAgECAwIGAgMEARQAAgECAwIHAgMEARQAAgECAwIGAgMEAQwABgECAAIBAgMCBgIDBAEUAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEMAAYBAgACAQIDAgYCAwIBFgACAQIDAgYCAwIBFgAEAQIDBAEWAAIBAgMCBgIDAgEWAAIBAgMCBgIDAgEWAAQBAgMEARYAAgECAwIGAgMCARYAAgECAwIGAgMCARYABAECAwQBFgACAQIDAgYCAwIBFgACAQIDAgYCAwIBFgAEAQIDBAEWAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIHAgMCARQAAgECAwQGAgMCARQAAgECAwQGAgMCARQAAgECAwIGAgcCAwIBFAACAQIDBAYCAwIBFAACAQIDBAYCAwIBFAAEAQIDAgYCAwIBFAAEAQIDAgYCAwQBEgAEAQIDAgYCAwQBEgAEAQIDAgYCAwIBFAAEAQIDAgYCAwQBEgAEAQIDAgYCAwQBFAAEAQIDBAEWAAQBAgMCBgIDAgEUAAQBAgMCBgIDBAESAAQBAgMEARYABAECAwIGAgMCARQABAECAwIGAgMEARQABgEaAAQBAgMEARYABAECAwIGAgMCARQABgEaAAQBAgMEARYABAECAwIGAgMCATYABgEaAAQBAgMEATYABgEaAAQBAgMEARAA","codec":"rle-b64/1","palette":[[0,0,0],[15,17,38],[38,45,89],[70,83,148],[112,148,190],[190,225,238],[250,253,255],[93,201,225]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[15,17,38],[38,45,89],[70,83,148],[112,148,190],[190,225,238],[250,253,255],[93,201,225]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_cast_charge":{"schemaVersion":"vfx-asset/1","id":"vfx_cast_charge","label":"Cast Charge","frameDurationMs":90,"loop":true,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"indices":"/wBLAAgBFgAQARIADgEUAAoBGAAKARIACAEWABABEgAOARQACgEYAAoBDgAGAQQCCAEOAAQBDAICAQ4ABgEKAgYBEAACAQYCBgEMAAoBBgIGAQoABgEEAggBDgAEAQwCAgEOAAYBCgIGARAAAgEGAgYBDAAKAQYCBgEIAAQBBAIKBAIBDAAEAQICAgEKBAQBCgAEAQQCAgECBAIHBAQEAgQBDgAGAQIEAgcCAgQBCAAEAQQCBAMGAQQCBAEGAAQBBAIKBAIBDAAEAQICAgEKBAQBCgAEAQQCAgECBAIHBAQEAgQBDgAGAQIEAgcCAgQBCAAEAQQCBAMGAQQCBAEGAAIBAgICAQIEDAEKAAQBAgICAQIHCgECBAIBCgACAQICBgECAwIBAgMCAQIEAgECAgIBBgAMAQIDBAECBAICBAEGAAIBAgICAQIDDgECAgIBBgACAQICAgECBAwBCgAEAQICAgECBwoBAgQCAQoAAgECAgYBAgMCAQIDAgECBAIBAgICAQYADAECAwQBAgQCAgQBBgACAQICAgECAw4BAgICAQQABAECBwIEBgECAwIBAgMGAQYAAgECAgwBAgMGAQoAFAECBAQBBgACAQQDAgECAwYBAgMCAQIEAgICAQQABAECAgIDBAECAwIBBAMCAQIHAgIEAQIABAECBwIEBgECAwIBAgMGAQYAAgECAgwBAgMGAQoAFAECBAQBBgACAQQDAgECAwYBAgMCAQIEAgICAQQABAECAgIDBAECAwIBBAMCAQIHAgIEAQIAAgECAgIEBgECAwIFBgECAwIBBgACAQICAgECAwYBAgMCAQIDBAEKAAYBAgMEAQQDBgECBAIBBAAEAQIDEAECAwIEBAECAAIBAgICAxIBAgQCAgIBAgACAQICAgQGAQIDAgUGAQIDAgEGAAIBAgICAQIDBgECAwIBAgMEAQoABgECAwQBBAMGAQIEAgEEAAQBAgMQAQIDAgQEAQIAAgECAgIDEgECBAICAgECAAIBAgIGAQIDAgUCBgIFCAEGAAIBAgIIAQIFAgYCBQIBAgMCAQgABAECAwYBAgUCBgIFAgMIAQQAAgECAgIDBAECAwIFAgYCBQYBAgQCAgIBAgACAQICBAMCAQIDAgUCBgIFBAECAwIEAgICAQIAAgECAgYBAgMCBQIGAgUIAQYAAgECAggBAgUCBgIFAgECAwIBCAAEAQIDBgECBQIGAgUCAwgBBAACAQICAgMEAQIDAgUCBgIFBgECBAICAgECAAIBAgIEAwIBAgMCBQIGAgUEAQIDAgQCAgIBAgACAQICAgECAwIBAgUGBgIFAgECAwIBBgAMAQYGBgEIAAIBAgICAwIBAgMCAQYGAgECAwIBCAACAQICAgMEAQIDBgYCAwQBAgQEAQIAAgECAgIDBAECAwYGAgMEAQIEAgICAQIAAgECAgIBAgMCAQIFBgYCBQIBAgMCAQYADAEGBgYBCAACAQICAgMCAQIDAgEGBgIBAgMCAQgAAgECAgIDBAECAwYGAgMEAQIEBAECAAIBAgICAwQBAgMGBgIDBAECBAICAgECAAIBAgIIAQIFAgYCBQIDCgEEAAIBAgMCAQIDAgECBQIGAgUIAQYAAgECAgIDBAECAwIFAgYCBQYBCAACAQICAgMGAQIFAgYCBQIDBAECBAIBBAACAQICBAMEAQIFAgYCBQIDAgECAwIEAgICAQIAAgECAggBAgUCBgIFAgMKAQQAAgECAwIBAgMCAQIFAgYCBQgBBgACAQICAgMEAQIDAgUCBgIFBgEIAAIBAgICAwYBAgUCBgIFAgMEAQIEAgEEAAIBAgIEAwQBAgUCBgIFAgMCAQIDAgQCAgIBAgACAQICAgECAwYBAgUCAwgBAgcCAQIABAECAwQBAgMCAQIDBgECAwIBBgACAQICAgMGAQQDBAECAwIBCAAEAQQDFAEEAAIBAgICAxIBAgQCAgIBAgACAQICAgECAwYBAgUCAwgBAgcCAQIABAECAwQBAgMCAQIDBgECAwIBBgACAQICAgMGAQQDBAECAwIBCAAEAQQDFAEEAAIBAgICAxIBAgQCAgIBAgAKAQIDAgECAwYBAgMCAgQBAgACAQICAgECAwQBAgMMAQYABAECAgIDEAEKAAIBAgICAwIBAgMGAQIDBAECAwIBBAAEAQICAgMCAQQDAgECAwQBAgQGAQIACgECAwIBAgMGAQIDAgIEAQIAAgECAgIBAgMEAQIDDAEGAAQBAgICAxABCgACAQICAgMCAQIDBgECAwQBAgMCAQQABAECAgIDAgEEAwIBAgMEAQIEBgEIAAIBAgMKAQIDAgECAgIBBAAEAQICAgECAwoBAgMEAQgAAgECAgIBAgMCAQIDAgECAwIBDgAEAQICAgMEAQIDDAEGAAIBAgIOAQIDBAEMAAIBAgMKAQIDAgECAgIBBAAEAQICAgECAwoBAgMEAQgAAgECAgIBAgMCAQIDAgECAwIBDgAEAQICAgMEAQIDDAEGAAIBAgIOAQIDBAEMAAIBAgIKAwQCBAEGAAQBAgICAQoDAgECBwIBCAAEAQQCBgMGAQ4ABAECAggBEAAEAQIHAgEEAAIBAgMGAQ4AAgECAgoDBAIEAQYABAECAgIBCgMCAQIHAgEIAAQBBAIGAwYBDgAEAQICCAEQAAQBAgcCAQQAAgECAwYBDgAEAQoCBgEKAAQBDgIEAQoABgEGAgIHAgICARAABgECBwIBFAAGAQQABgESAAQBCgIGAQoABAEOAgQBCgAGAQYCAgcCAgIBEAAGAQIHAgEUAAYBBAAGARQADgEQABIBEAAOARQABgE4AA4BEAASARAADgEUAAYBLgA=","codec":"rle-b64/1","palette":[[0,0,0],[18,10,35],[55,26,91],[120,55,178],[49,174,202],[153,231,240],[255,255,255],[224,112,250]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[18,10,35],[55,26,91],[120,55,178],[49,174,202],[153,231,240],[255,255,255],[224,112,250]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_cast_burst":{"schemaVersion":"vfx-asset/1","id":"vfx_cast_burst","label":"Cast Burst","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"indices":"TgAGAZoABgF6AAYBGgACAQIHAgEeAAYBVgAGARoAAgECBwIBHgAGAVYAAgECBwIBGgACAQIDAgEeAAIBAgcCAQoABgFGAAIBAgcCARoAAgECAwIBHgACAQIHAgEKAAYBRgACAQIDAgESAAYBAgACAQIEAgECAAYBDgAKAQIDAgEKAAIBAgcCAQYABgEEAAYBMAACAQIDAgESAAYBAgACAQIEAgECAAYBDgAKAQIDAgEKAAIBAgcCAQYABgEEAAYBMAACAQIEAgESAAIBAgcGAQIEBgECBwIBBgAKAQIHBAECAwIEAgEKAAYBBgACAQIDAgEEAAIBAgcCATAAAgECBAIBEgACAQIHBgECBAYBAgcCAQYACgECBwQBAgMCBAIBCgAGAQYAAgECAwIBBAACAQIHAgEQAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBBgACAQIHAgMEAQIDBAECAwIEBgESAAIBAgMCAQQABgEQAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBBgACAQIHAgMEAQIDBAECAwIEBgESAAIBAgMCAQQABgEOAAQBAgcEARQAAgECBwIBAgUCAQIHAgEQAAQBAgQGBQIEBAEIAAQBBAQCAwIBAgQCBQIEAgECAwIHAgESAAIBAgMCARgABAECBwQBFAACAQIHAgECBQIBAgcCARAABAECBAYFAgQEAQgABAEEBAIDAgECBAIFAgQCAQIDAgcCARIAAgECAwIBFgAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBAAGAQQEAgUCBgIFAgQGAQgADAECBQwBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBAAGAQQEAgUCBgIFAgQGAQgADAECBQwBDAACAQIHAgUCBgIFAgcCAQwAAgECBwIDAgQCBQYGAgUCBAIDAgcCAQIAAgECBwIDBgQCBQYGAgUGBAIDAgcIAAQBAgUGBgIFBAEKAAIBCAMCBQIGAgUIAwIBDAACAQIHAgUCBgIFAgcCAQwAAgECBwIDAgQCBQYGAgUCBAIDAgcCAQIAAgECBwIDBgQCBQYGAgUGBAIDAgcIAAQBAgUGBgIFBAEKAAIBCAMCBQIGAgUIAwIBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBgAGAQIEAgUCBgIFBAQGAQYADAECBQwBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBgAGAQIEAgUCBgIFBAQGAQYADAECBQwBDgAEAQIHBAEUAAIBAgcCAQIFAgECBwIBEAAEAQIEBgUCBAQBDAACAQIHAgMCAQIEAgUCBAIBAgMEBAQBDgACAQIDAgEYAAQBAgcEARQAAgECBwIBAgUCAQIHAgEQAAQBAgQGBQIEBAEMAAIBAgcCAwIBAgQCBQIEAgECAwQEBAEOAAIBAgMCARoABgEWAAYBAgQGAQ4ABAECAwQBAgQEAQIDBAEKAAYBAgQCAwQBAgMEAQIDAgcCAQQABgEEAAIBAgMCAQIABgESAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBCgAGAQIEAgMEAQIDBAECAwIHAgEEAAYBBAACAQIDAgECAAYBMgACAQIEAgESAAIBAgcGAQIEBgECBwIBDgACAQIEAgMEAQIHCgEEAAIBAgcCAQQAAgECAwIBAgACAQIHAgEyAAIBAgQCARIAAgECBwYBAgQGAQIHAgEOAAIBAgQCAwQBAgcKAQQAAgECBwIBBAACAQIDAgECAAIBAgcCATIAAgECAwIBEgAGAQIAAgECBAIBAgAGAQ4AAgECAwoBDAAGAQQABgECAAYBMgACAQIDAgESAAYBAgACAQIEAgECAAYBDgACAQIDCgEMAAYBBAAGAQIABgEyAAIBAgcCARoAAgECAwIBFgACAQIHAgFeAAIBAgcCARoAAgECAwIBFgACAQIHAgFeAAYBGgACAQIHAgEWAAYBXgAGARoAAgECBwIBFgAGATAA","codec":"rle-b64/1","palette":[[0,0,0],[24,12,36],[76,32,110],[161,64,196],[59,196,214],[255,221,128],[255,255,255],[255,143,92]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[24,12,36],[76,32,110],[161,64,196],[59,196,214],[255,221,128],[255,255,255],[255,143,92]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_roll_ball":{"schemaVersion":"vfx-asset/1","id":"vfx_roll_ball","label":"Roll Ball","frameDurationMs":80,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"/wD/ABAACgEWAAoBFgAKARYACgEWAAoBFgAKARYACgEWAAoBEgAGAQYCBgEOAAYBBgIGAQ4ABgEGAgYBDgAGAQYCBgEOAAYBBgIGAQ4ABgEGAgYBDgAGAQYCBgEOAAYBBgIGAQwABAECAgQEAgMCBAIDAgIEAQoABAECAgQEAgMEBAICBAEKAAQBBgICAwQEAgIEAQoABAECAgQDCAIEAQoABAECAgQEAgMCBAIDAgIEAQoABAECAgQEAgMEBAICBAEKAAQBBgICAwQEAgIEAQoABAECAgQDCAIEAQoAAgECAgIEAgIGBQICAgMCAgIBCgACAQICAgMCAgYFAgICBAICAgEKAAIBCgICBQICAgQCAgIBCgACAQICAgMKAgIDAgICAQoAAgECAgIEAgIGBQICAgMCAgIBCgACAQICAgMCAgYFAgICBAICAgEKAAIBCgICBQICAgQCAgIBCgACAQICAgMKAgIDAgICAQIACgECBAICAgUCBgoCDgEGAgIGAgIEBQICAgMOAQIDBAICBgICBAUCAgIEDgECAwQCAgYIAgIEDgECBAICAgUCBgoCDgEGAgIGAgIEBQICAgMOAQIDBAICBgICBAUCAgIEDgECAwQCAgYIAgIEBgECBwQBAgICAwICBgYKAgQBAgcEAQYCBgYGAgIDAgIEAQIHBAECAgIDAgIGBgICBAUCBAICBAECBwQBAgICAwICBgYCAgQFAgQCAgQBAgcEAQICAgMCAgYGCgIEAQIHBAEGAgYGBgICAwICBAECBwQBAgICAwICBgYCAgQFAgQCAgQBAgcEAQICAgMCAgYGAgIEBQIEAgIGAQIHAgEIAgIGDAIGAQIHAgECAgIDBAICBgwCBgECBwIBAgICAwQCAgYGAgIFAgMCAgYBAgcCAQICAgMEAgIGBgICBQIDAgIGAQIHAgEIAgIGDAIGAQIHAgECAgIDBAICBgwCBgECBwIBAgICAwQCAgYGAgIFAgMCAgYBAgcCAQICAgMEAgIGBgICBQIDAgICAQIABgEWAgIBAgACAQIHAgECAgIDEgIKAQICAgMOAgIDAgICAQIAAgECBwIBAgICAwoCBAUCBAICAgECAAYBFgICAQIAAgECBwIBAgICAxICCgECAgIDDgICAwICAgECAAIBAgcCAQICAgMKAgQFAgQCAgIBBAACAQIHAgEQAgIDBAECAAYBBAcQAgYBAgcGAQIDDgICAwgBAgcEAQIDAgICBwYCAgUCAgIEBAEEAAIBAgcCARACAgMEAQIABgEEBxACBgECBwYBAgMOAgIDCAECBwQBAgMCAgIHBgICBQICAgQEAQIABAECBwIBAgICBwoCAgMCAgIBBgACAQgHDgICAQIABgECBwIBAgICBw4CAgECAAIBCAcCAgIDCgICAwICAgEEAAQBAgcCAQICAgcKAgIDAgICAQYAAgEIBw4CAgECAAYBAgcCAQICAgcOAgIBAgACAQgHAgICAwoCAgMCAgIBBAACAQYHAgECBwoDAgIEAQYABAEIBwgDAgIEAQQAAgEGBwIBAgIEAwgCBAECAAQBCAcKAgIDAgIEAQQAAgEGBwIBAgcKAwICBAEGAAQBCAcIAwICBAEEAAIBBgcCAQICBAMIAgQBAgAEAQgHCgICAwICBAEEAAQBAgcCAQYHBgIGAQoABgECBwIBBgIGAQYABAEGBwQBBgIGAQYABgECBwYBBgIGAQYABAECBwIBBgcGAgYBCgAGAQIHAgEGAgYBBgAEAQYHBAEGAgYBBgAGAQIHBgEGAgYBCAAIAQIHCgESAA4BDAAEAQIHDgEOAAYBAgAKAQwACAECBwoBEgAOAQwABAECBw4BDgAGAQIACgESAAYBNgAGAT4ABgE2AAYBNAA=","codec":"rle-b64/1","palette":[[0,0,0],[13,24,38],[28,65,89],[44,130,153],[99,202,203],[190,235,220],[255,255,255],[235,170,94]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[13,24,38],[28,65,89],[44,130,153],[99,202,203],[190,235,220],[255,255,255],[235,170,94]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_skid_dust":{"schemaVersion":"vfx-asset/1","id":"vfx_skid_dust","label":"Skid Dust","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"/wD/AP8A/wD/AP8A/wARAA4BUAAOARQADgFQAA4BEgAEAQQDAgUEAwgBDAAKAQIACgECABABFAAEAQQDAgUEAwQBEAAEAQQDAgUEAwgBDAAKAQIACgECABABFAAEAQQDAgUEAwQBDgAEAQIDAgUEBwQFBgMEAQIACgECAwIFAgMGAQYDBgECAwQBAgMCBQIDDgEEAAYBAgMCBQQHBAUCAwYBCgAEAQIDAgUEBwQFBgMEAQIACgECAwIFAgMGAQYDBgECAwQBAgMCBQIDDgEEAAYBAgMCBQQHBAUCAwYBCAAEAQQDCAcCBQQGAgUCAwYBAgMEAQIDBAcCBQIDAgECAwQGAgUEAwYFAgMEBwIFAgMEAQYDBAECAAIBAgMEBQgHAgUGAwQBBgAEAQQDCAcCBQQGAgUCAwYBAgMEAQIDBAcCBQIDAgECAwQGAgUEAwYFAgMEBwIFAgMEAQYDBAECAAIBAgMEBQgHAgUGAwQBBAAEAQIDBAUQBwIFAgMCAQIDAgUCAwIBAgUGBwIFAgMCBQYHBAUEBwQFBgcCBQIBAgMEBQIHAgMGAQIFDgcGBQIHBAECAAQBAgMEBRAHAgUCAwIBAgMCBQIDAgECBQYHAgUCAwIFBgcEBQQHBAUGBwIFAgECAwQFAgcCAwYBAgUOBwYFAgcIAQIDBAcCBRIHBAMEBwIFBAMEBwIFBAMIBwIFCAcCBQQHAgUCAwIBAgMEBwIFAgcEAQIDFAcCBQIDAgcGAQIDBAcCBRIHBAMEBwIFBAMEBwIFBAMIBwIFCAcCBQQHAgUCAwIBAgMEBwIFAgcEAQIDFAcCBQIDAgcEAQYEAgcCBBAHAgUCAwIBAgQCBwgEAgUGBAgHAgUIBwIFAgQCBQgEBAcCBQIDBAECBA4HAgUEBwIFAgQGAQYEAgcCBBAHAgUCAwIBAgQCBwgEAgUGBAgHAgUIBwIFAgQCBQgEBAcCBQIDBAECBA4HAgUEBwIFAgQMAQIDAgEEAwIFBAMEBwIFAgMGAQIDEAECAwQHAgUEAwQHAgUCAwwBBgMIAQIDBAcCBQIDAgUKAwQBAgAIAQIDAgEEAwIFBAMEBwIFAgMGAQIDEAECAwQHAgUEAwQHAgUCAwwBBgMIAQIDBAcCBQIDAgUKAwQBCAAQAQYDBAECAAYBDAAEAQYDBgECAwYBCAAKAQQABgECAxIBCgAQAQYDBAECAAYBDAAEAQYDBgECAwYBCAAKAQQABgECAxIBBAA=","codec":"rle-b64/1","palette":[[0,0,0],[25,34,54],[55,82,111],[104,140,164],[166,195,205],[246,222,182],[255,249,227],[230,149,82]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[25,34,54],[55,82,111],[104,140,164],[166,195,205],[246,222,182],[255,249,227],[230,149,82]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_arrow_shot":{"schemaVersion":"vfx-asset/1","id":"vfx_arrow_shot","label":"Wind Arrow Trail","frameDurationMs":60,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AP8A/wAaAAQBHQAEAR0ABAE5AAEBAgICAwEBGwABAQICAgMBARsAAQECAgIDAQEaAAQBEAALAQICAgMCARAACwECAgIDAgEQAAsBAgICAwIBGAABAQICAgMBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ0ACwECAgIDAgEHAAcBAgIEAwQGAQQCAQIDAQYBBAIBBwAHAQICBAMEBgEEAgECAwEGAQQCAQcABwECAgQDBAYBBAIBAgMBBgEEAgELAAEBAgIEAwUEAgECAwIEAQEFAAEBAgIFAwsGAgQEBgIEAQEFAAEBAgIFAwsGAgQEBgIEAQEFAAEBAgIFAwsGAgQEBgIEBQAHAQICBAMEBgEEAgECAwEGAQQCAQEABAECAgUDEgYBBAEBAgAEAQICBQMSBgEEAQECAAQBAgIFAxIGAQQEAAEBAgIFAwsGAgQEBgIEAQECAgcDFAYBBAEBAQABAQICBwMUBgEEAQEBAAEBAgIHAxQGAQQBAAQBAgIFAxIGAQQBAQICBwMUBgEEAQEBAAEBAgIHAxQGAQQBAQEAAQECAgcDFAYBBAEBAgIHAxQGAQQFAQICBQMSBgEEAQECAAQBAgIFAxIGAQQBAQIABAECAgUDEgYBBAEBAgIHAxQGAQQBAQMAAQECAgUDCwYCBAQGAgQBAQUAAQECAgUDCwYCBAQGAgQBAQUAAQECAgUDCwYCBAQGAgQBAAQBAgIFAxIGAQQBAQQABwECAgQDBAYBBAIBAgMBBgEEAgEHAAcBAgIEAwQGAQQCAQIDAQYBBAIBBwAHAQICBAMEBgEEAgECAwEGAQQCAQQAAQECAgUDCwYCBAQGAgQBAQoAAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQYABwECAgQDBAYBBAIBAgMBBgEEAgEMAAsBAgICAwIBEAALAQICAgMCARAACwECAgIDAgENAAEBAgIEAwUEAgECAwIEAQEXAAEBAgICAwEBGwABAQICAgMBARsAAQECAgIDAQEPAAsBAgICAwIBGQAEAR0ABAEdAAQBGgABAQICAgMBAXsABAH/AP8A/wCIAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_dual_cross":{"schemaVersion":"vfx-asset/1","id":"vfx_dual_cross","label":"Twin Cross Slash","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AAcAAwEPAAQBaQABAQICAQMBAQ0AAQECAgIDAQEKAAMBDwAEASgAAwEPAAQBCgABAQICAQMEAQgAAwECAgIDAQEJAAEBAgIBAwEBDQABAQICAgMBAQgAAwEPAAQBCAABAQICAQMBAQ0AAQECAgIDAQEKAAIBAQMEBAIBBAACAQMEAgMCAQoAAQECAgEDBAEIAAMBAgICAwEBBwABAQICAQMBAQ0AAQECAgIDAQEHAAEBAgIBAwQBCAADAQICAgMBAQwAAQECAwIGAgQBAQIAAQECBAIGAQMCAQ0AAgEBAwQEAgEEAAIBAwQCAwIBCAABAQICAQMEAQgAAwECAgIDAQEIAAIBAQMEBAIBBAACAQMEAgMCAQ0AAQECAwMGAQQEAQEEAwYBAwEBEAABAQIDAgYCBAEBAgABAQIEAgYBAwIBCwACAQEDBAQCAQQAAgEDBAIDAgELAAEBAgMCBgIEAQECAAEBAgQCBgEDAgEQAAIBAgMCBgQEAgYCAwEBEQABAQIDAwYBBAQBAQQDBgEDAQEOAAEBAgMCBgIEAQECAAEBAgQCBgEDAgENAAEBAgMDBgEEBAEBBAMGAQMBARIAAQECAwgGAgMBARIAAgECAwIGBAQCBgIDAQEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAgECAwIGBAQCBgIDAQEUAAIBAQQGBgEEAgEUAAEBAgMIBgIDAQEQAAIBAgMCBgQEAgYCAwEBEQABAQIDCAYCAwEBFAACAQEEBgYBBAIBFQACAQEEBgYBBAIBEgABAQIDCAYCAwEBEgACAQEEBgYBBAIBFAABAQIDCAYCAwEBFAACAQEEBgYBBAIBEwACAQEEBgYBBAIBEwACAQEEBgYBBAIBEwACAQIDAgYEBAIGAgMBARMAAQECAwgGAgMBARIAAgEBBAYGAQQCARIAAQECAwgGAgMBAREAAQECAwMGAQQEAQEEAwYBAwEBEQACAQIDAgYEBAIGAgMBAREAAQECAwgGAgMBARAAAgECAwIGBAQCBgIDAQERAAEBAgMCBgIEAQECAAEBAgQCBgEDAgEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAgECAwIGBAQCBgIDAQEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAQEBAwMGAQQCAQQAAgEBBAIGAgMBAQ4AAQECAwIGAgQBAQIAAQECBAIGAQMCAQ0AAQECAwMGAQQEAQEEAwYBAwEBDgABAQIDAgYCBAEBAgABAQIEAgYBAwIBDQACAQEDAgYCBAEBBgABAQIEAQYCAwIBDAABAQEDAwYBBAIBBAACAQEEAgYCAwEBDAABAQIDAgYCBAEBAgABAQIEAgYBAwIBDAABAQEDAwYBBAIBBAACAQEEAgYCAwEBCwABAQICAQMBBgEEAgEIAAIBAQQCAwICAQEKAAIBAQMCBgIEAQEGAAEBAgQBBgIDAgEKAAEBAQMDBgEEAgEEAAIBAQQCBgIDAQEKAAIBAQMCBgIEAQEGAAEBAgQBBgIDAgEJAAIBAgIBAwIEAQEKAAEBAQQCAwICAgEIAAEBAgIBAwEGAQQCAQgAAgEBBAIDAgIBAQgAAgEBAwIGAgQBAQYAAQECBAEGAgMCAQgAAQECAgEDAQYBBAIBCAACAQEEAgMCAgEBBgACAQICAgMDAQwAAwECAwICAgEFAAIBAgIBAwIEAQEKAAEBAQQCAwICAgEGAAEBAgIBAwEGAQQCAQgAAgEBBAIDAgIBAQYAAgECAgEDAgQBAQoAAQEBBAIDAgICAQQAAQECAgQBEgAEAQICAQECAAIBAgICAwMBDAADAQIDAgICAQMAAgECAgEDAgQBAQoAAQEBBAIDAgICAQMAAgECAgIDAwEMAAMBAgMCAgIBAgABAQICAQEYAAEBAgIBAQEAAQECAgQBEgAEAQICAQACAQICAgMDAQwAAwECAwICAgEBAAICBAESAAQBAgIBAQIAAgEaAAIBAgABAQICAQEYAAEBAgIBAQICBAESAAQBAgIBAQICAQEYAAEBAgIBASMAAgEaAAMBAgIBARgAAQECAgMBGgACAUMAAgEaAAIB/wD/ACMA","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_exhaust_sweat":{"schemaVersion":"vfx-asset/1","id":"vfx_exhaust_sweat","label":"Exhausted Sweat & Puff","frameDurationMs":90,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[20,26,44],[54,82,130],[110,150,200],[170,205,240],[220,240,255],[255,255,255],[255,190,120]],"indices":"/wD/AAcABwE3AAcBOgABAQMCBAQBATUAAQEEAgMEAQE5AAEBAwIDBgEEAQE1AAEBBAICBgEEAQE2AAQBAwIDBgEEBAEVAAcBFAADAQQCAgYBBAQBFQAHARYABQEHBgUBEwABAQMCBAQBARMAAwEHBgUBEwABAQQCAwQBARUABQEHBgUBEwABAQMCAwYBBAEBEwADAQcGBQETAAEBBAICBgEEAQEVAAUBBwYFARMAAQEDAgMGAQQBARMAAwEHBgUBEwABAQQCAgYBBAEBFQAFAQcGBQEQAAQBAwIDBgEEBAEQAAMBBwYFAREAAwEEAgIGAQQEARMADwEQAAUBBwYFAQ8ADgESAAMBBwYFARUACQETAAUBBwYFAREACQEVAAMBBwYFARUACQETAAUBBwYFAREACQEVAAMBBwYFARUACQEHAAcBBQAFAQcGBQEGAAgBAwAJAQsABwEDAAMBBwYFARYABwEHAAEBAwIEBAEBBQAPAQYAAQEEAgQDAQEDAAcBCwABAQMCBAQBAQIADgElAAEBAwIDBgEEAQEIAAkBCQABAQQCBAMBARUAAQEDAgMGAQQBAQQACQEoAAEBAwIDBgEEAQEIAAkBCQABAQQCBAMBARUAAQEDAgMGAQQBAQQACQElAAQBAwIDBgEEBAEFAAkBCQABAQQCBAMBARIABAEDAgMGAQQDAQIACQEOAAcBDwABAQQCBwYEAgEBBQAHAQoAAQEIAgEBEQABAQQCBwYDAgMABwEOAAEBBAIDAw8AAQEEAgcGBAIBARYAAQEIAgEBEQABAQQCBwYDAhgAAQEEAgMDDwABAQQCBwYEAgEBFgABAQgCAQERAAEBBAIHBgMCGAABAQQCAwMQAAQBBwIEARgACAETAAQBBwIDARkABwETAAEBBwIBATkAAQEHAgEBNQABAQcCAQE5AAEBBwIBATUAAQEHAgEBOQABAQcCAQE2AAcBOwAHAf8A/wAlAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[20,26,44],[54,82,130],[110,150,200],[170,205,240],[220,240,255],[255,255,255],[255,190,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_heavy_smash":{"schemaVersion":"vfx-asset/1","id":"vfx_heavy_smash","label":"Heavy Cleave Impact","frameDurationMs":70,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"indices":"hQAHARoABwFXAAEBAgIFAwEBGAABAQICBQMBARgABwEYAAcBGAABAQICBQMGARMAAQECAgUDBgESAAEBAgIFAwEBFgABAQICBQMBARgAAwECAgQDBAQBARMAAwECAgQDBAQBAREAAQECAgUDBgERAAEBAgIFAwYBFQABAQICBAMDBgEEBQERAAEBAgIEAwMGAQQFAQ4AAwECAgQDBAQBAREAAwECAgQDBAQBARUABAECAgQDBQQBAREABAECAgQDBQQBAQ8AAQECAgQDAwYBBAUBDwABAQICBAMDBgEEBQEUAAEBAgIEAwQGAQQEAREAAQECAgQDBAYBBAQBDQAEAQICBAMFBAEBDwAEAQICBAMFBAEBFAACAQICBAMDBgQEAgEQAAIBAgIEAwMGBAQCAQ4AAQECAgQDBAYBBAQBDwABAQICBAMEBgEEBAETAAIBBAMHBgIEAQERAAIBBAMHBgIEAQEOAAIBAgIEAwMGBAQCAQ4AAgECAgQDAwYEBAIBEgABAQQDCAYBBAIBEQABAQQDCAYBBAIBDwACAQQDBwYCBAEBDwACAQQDBwYCBAEBEgACAQQDBwYCBAEBEQACAQQDBwYCBBAAAQEEAwgGAQQCAQ8AAQEEAwgGAQQCARIAAQEEAwgGAQQBARIAAQEEAwgGAQQRAAIBBAMHBgIEEAACAQQDBwYCBAEBEQABAQQDCAYBBAEBEgABAQQDCAYBBBIAAQEEAwgGAQQRAAEBBAMIBgEEAQERAAEBBAMIBgEEAQESAAEBBAMIBgEEEgABAQQDCAYBBBEAAQEEAwgGAQQBAREAAQEEAwgGAQQBARIAAQEEAwgGAQQSAAEBBAMIBgEEEQABAQQDCAYBBAEBEAACAQQDCAYBBAEBEQACAQQDCAYBBBIAAQEEAwgGAQQRAAEBBAMIBgEEAQEPAAEBBAMKBgEEAQEQAAEBBAMKBgEEEQACAQQDCAYBBBAAAgEEAwgGAQQBAQ4AAgEEAwkGAgQBAQ8AAgEEAwkGAgQQAAEBBAMKBgEEDwABAQQDCgYBBAEBDQABAQICBAMIBgEEAgEPAAEBAgIEAwgGAQQCAQ8AAgEEAwkGAgQOAAIBBAMJBgIEAQEMAAIBAgIEAwcGAgQBAQ8AAgECAgQDBwYCBAEBDwABAQICBAMIBgEEAgENAAEBAgIEAwgGAQQCAQwAAQECAgQDCAYBBAIBDwABAQICBAMIBgEEAgEPAAIBAgIEAwcGAgQBAQ0AAgECAgQDBwYCBAEBCgAEAQICBAMFBgQEAQENAAQBAgIEAwUGBAQBAQ8AAQECAgQDCAYBBAIBDQABAQICBAMIBgEEAgEIAAMBBAIEAwQGAwQGAQkAAwEEAgQDBAYDBAYBCwAEAQICBAMFBgQEAQELAAQBAgIEAwUGBAQBAQgAAQEDAgYDBQYBBAMBAQABAQICAgMBAQcAAQEDAgYDBQYBBAMBAQABAQICAgMBAQcAAwEEAgQDBAYDBAYBBwADAQQCBAMEBgMEBgEGAAIBAwIGAwYEAQEBAAMBAgICAwEBBgACAQMCBgMGBAEBAQADAQICAgMBAQYAAQEDAgYDBQYBBAMBAQABAQICAgMBAQUAAQEDAgYDBQYBBAMBAQABAQICAgMBAQQAAQECAgMDAwYBBAgBAQABAQECAgMDBgEEAQEFAAEBAgIDAwMGAQQIAQEAAQEBAgIDAwYBBAEBBQACAQMCBgMGBAEBAQADAQICAgMBAQQAAgEDAgYDBgQBAQEAAwECAgIDAQEDAAIBAgIDAwQEAQEHAAIBAQICAwQEAQEEAAIBAgIDAwQEAQEHAAIBAQICAwQEAQEEAAEBAgIDAwMGAQQIAQEAAQEBAgIDAwYBBAEBAwABAQICAwMDBgEECAEBAAEBAQICAwMGAQQBAQIAAQECAgMGAQQFAQcAAQEDAwEGAQQEAQQAAQECAgMGAQQFAQcAAQEDAwEGAQQEAQQAAgECAgMDBAQBAQcAAgEBAgIDBAQBAQIAAgECAgMDBAQBAQcAAgEBAgIDBAQBAQIAAQECAgQEAQELAAEBAwMCBAEBBwABAQICBAQBAQsAAQEDAwIEAQEGAAEBAgIDBgEEBQEHAAEBAwMBBgEEBAECAAEBAgIDBgEEBQEHAAEBAwMBBgEEBAEEAAYBDQAFAQkABgENAAUBBwABAQICBAQBAQsAAQEDAwIEAQEFAAEBAgIEBAEBCwABAQMDAgQBAUgABgENAAUBBwAGAQ0ABQEHAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_lance_thrust":{"schemaVersion":"vfx-asset/1","id":"vfx_lance_thrust","label":"Piercing Lance Spiral","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AP8A/wAPAAMBHgADAR4AAwE4AAMBAgIBAwIBGQADAQICAQMCARkAAwECAgEDAgEaAAMBGAABAQECBAMBBgIEAQEXAAEBAQIEAwEGAgQBARcAAQEBAgQDAQYCBAEBFgADAQICAQMCARIABQEBAgQDAgYBBAUBDwAFAQECBAMCBgEEBQEPAAUBAQIEAwIGAQQFAREAAQEBAgQDAQYCBAEBEAABAQICBAMFBgMDBAQBAQ0AAQECAgQDBQYDAwQEAQENAAEBAgIEAwUGAwMEBAEBDAAFAQECBAMCBgEEBQEKAAMBAgIEAwUGAwMDBgEEBAEIAAMBAgIEAwUGAwMDBgEEBAEIAAMBAgIEAwUGAwMDBgEEBAEIAAEBAgIEAwUGAwMEBAEBCQACAgMDEAYEBAUBAgABAQICAwMQBgQEBQECAAEBAgIDAxAGBAQFAQEAAwECAgQDBQYDAwMGAQQEAQYAAwMWBgUEAQEBAAEBAwMWBgUEAQEBAAEBAwMWBgUEAQECAgMDEAYEBAUBAQADAxYGBQQBAQEAAQEDAxYGBQQBAQEAAQEDAxYGBQQBAQMDFgYFBAEBAgIDAxAGBAQFAQIAAQECAgMDEAYEBAUBAgABAQICAwMQBgQEBgEDAxYGBQQEAQICBAMFBgMDAwYBBAQBCAADAQICBAMFBgMDAwYBBAQBCAADAQICBAMFBgMDAwYBBAQBBQABAQICAwMQBgQEBQEDAAEBAgIEAwUGAwMEBAEBDQABAQICBAMFBgMDBAQBAQ0AAQECAgQDBQYDAwQEAQEJAAMBAgIEAwUGAwMDBgEEBAEJAAUBAQIEAwIGAQQFAQ8ABQEBAgQDAgYBBAUBDwAFAQECBAMCBgEEBQEMAAEBAgIEAwUGAwMEBAEBEAABAQECBAMBBgIEAQEXAAEBAQIEAwEGAgQBARcAAQEBAgQDAQYCBAEBEQAFAQECBAMCBgEEBQESAAMBAgIBAwIBGQADAQICAQMCARkAAwECAgEDAgEWAAEBAQIEAwEGAgQBARkAAwEeAAMBHgADARkAAwECAgEDAgF7AAMB/wD/AP8AlAA=","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_punch_burst":{"schemaVersion":"vfx-asset/1","id":"vfx_punch_burst","label":"Quick Punch Impact","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"indices":"CAAHARoABwEaAAcBNgABAQQCAwMBARgAAQEEAgMDAQEYAAEBBAIDAwEBFwAHARcAAQEEAgMDAQEYAAEBBAIDAwEBGAABAQQCAwMBARYAAQEEAgMDAQEWAAEBBAIDAwMBFgABAQQCAwMDARYAAQEEAgMDAwEUAAEBBAIDAwEBFwAEAQMDAwQBARYABAEDAwMEAQEWAAQBAwMDBAEBEwABAQQCAwMDARgAAQEDAwIGAQQBARkAAQEDAwIGAQQBARkAAQEDAwIGAQQBARQABAEDAwMEAQEXAAEBAwMCBgEEAQEZAAEBAwMCBgEEAQEZAAEBAwMCBgEEAQEXAAEBAwMCBgEEAQEOAAYBAwABAQMDAgYBBAQBDQAGAQMAAQEDAwIGAQQEAQ0ABgEDAAEBAwMCBgEEBAEUAAEBAwMCBgEEAQENAAEBAwIDAwEBAwADAQEEAgYEBAEBCwABAQMCAwMBAQMAAwEBBAIGBAQBAQsAAQEDAgMDAQEDAAMBAQQCBgQEAQEKAAYBAwABAQMDAgYBBAQBCgABAQMCAwMBAQUAAQEBBAUGAQQBAQsAAQEDAgMDAQEFAAEBAQQFBgEEAQELAAEBAwIDAwEBBQABAQEEBQYBBAEBCQABAQMCAwMBAQMAAwEBBAIGBAQBAQkAAQEDAgMDAQEFAAEBAwQDBgEEAwEJAAEBAwIDAwEBBQABAQMEAwYBBAMBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQcAAQEDAgMDAQEFAAEBAQQFBgEEAQEKAAMBAwMBAQYAAwEBBAMGAwQBAQkAAwEDAwEBBgADAQEEAwYDBAEBCQADAQMDAQEGAAMBAQQDBgMEAQEGAAEBAwIDAwEBBQABAQMEAwYBBAMBCgABAQMDAQEIAAEBAQQFBgEEAQELAAEBAwMBAQgAAQEBBAUGAQQBAQsAAQEDAwEBCAABAQEEBQYBBAEBBwADAQMDAQEGAAMBAQQDBgMEAQEJAAEBAwMBAQgAAQEBBAUGAQQDAQkAAQEDAwEBCAABAQEEBQYBBAMBCQABAQMDAQEIAAEBAQQFBgEEAwEHAAEBAwMBAQgAAQEBBAUGAQQBAQkAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQgAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQgAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQYAAQEDAwEBCAABAQEEBQYBBAMBBwABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEEBgYDBAEBCAABAQEEAQYBBAEBCAABAQEEBgYDBAEBCAABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQMDAQEIAAEBAQQFBgEEAwEJAAEBAwMBAQgAAQEBBAUGAQQDAQkAAQEDAwEBCAABAQEEBQYBBAMBBwABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQMDAQEIAAEBAQQFBgEEAQELAAEBAwMBAQgAAQEBBAUGAQQBAQsAAQEDAwEBCAABAQEEBQYBBAEBCQABAQMDAQEIAAEBAQQFBgEEAwEFAAMBAwMBAQYAAwEBBAMGAwQBAQkAAwEDAwEBBgADAQEEAwYDBAEBCQADAQMDAQEGAAMBAQQDBgMEAQEJAAEBAwMBAQgAAQEBBAUGAQQBAQYAAQEDAgMDAQEFAAEBAwQDBgEEAwEJAAEBAwIDAwEBBQABAQMEAwYBBAMBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQgAAwEDAwEBBgADAQEEAwYDBAEBBgABAQMCAwMBAQUAAQEBBAUGAQQBAQsAAQEDAgMDAQEFAAEBAQQFBgEEAQELAAEBAwIDAwEBBQABAQEEBQYBBAEBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQcAAQEDAgMDAQEDAAMBAQQCBgQEAQELAAEBAwIDAwEBAwADAQEEAgYEBAEBCwABAQMCAwMBAQMAAwEBBAIGBAQBAQkAAQEDAgMDAQEFAAEBAQQFBgEEAQEKAAYBAwABAQMDAgYBBAQBDQAGAQMAAQEDAwIGAQQEAQ0ABgEDAAEBAwMCBgEEBAEKAAEBAwIDAwEBAwADAQEEAgYEBAEBEwABAQMDAgYBBAEBGQABAQMDAgYBBAEBGQABAQMDAgYBBAEBDgAGAQMAAQEDAwIGAQQEARQAAQEDAwIGAQQBARkAAQEDAwIGAQQBARkAAQEDAwIGAQQBARcAAQEDAwIGAQQBARQABAEDAwMEAQEWAAQBAwMDBAEBFgAEAQMDAwQBARcAAQEDAwIGAQQBARMAAQEEAgMDAwEWAAEBBAIDAwMBFgABAQQCAwMDARUABAEDAwMEAQETAAEBBAIDAwEBGAABAQQCAwMBARgAAQEEAgMDAQEWAAEBBAIDAwMBFAABAQQCAwMBARgAAQEEAgMDAQEYAAEBBAIDAwEBFgABAQQCAwMBARcABwEaAAcBGgAHARcAAQEEAgMDAQEPAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_sprint_legs":{"schemaVersion":"vfx-asset/1","id":"vfx_sprint_legs","label":"Cartoon Speed-Legs Wheel","frameDurationMs":80,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,20,38],[22,70,110],[42,140,190],[110,210,240],[190,240,255],[255,255,255],[255,225,120]],"indices":"/wD/AP8A/wALABIBDgASAQ4AEgEOABIBDQAFAQkEBgEMAAEBAwIMAQMCAQEMAAUBCQQGAQwAAQEDAgMBAQIDAwUBAwIBAQoABwEJBggBCAADAQMCDAEDAgMBCAAHAQMGAwQDBggBCAADAQMCAwEBAgMDBQEDAgMBBgAFAQEGAgQBAQICAwMBAQMCBQYEAQUABQEBBgIEBAIFAQECAwMCAQMEAQEFAAUBBAYDAgMBAwIFBgQBBQAFAQEGAgQBAgIBAQICAwEGAgIBAQICAwQEAQQAAwEDBgECAwECAgEDAgYBAgMBAgIBAwUGAgEDAAMBAwYBAgUBAQICAwEEAgEBAgIDAQYCAwEBAgYCAQMAAwEDBgEBAgIDAwEBAgIBAwMBAgIBAwUGAgEDAAMBAwYBAgYBAgIBAwIBAQICAwMBAQICBgIBAwADAQMGAQIDAQICAQMCBgECAwECAgEDBQYDAQIAAwEDBgECAgECAAEBAQICAwEGAgEBAgIDAQYCAwEBAgYDAQIAAwEDBgEBAgIDAwEBAgIBAwMBAgIBAwUGAwECAAMBAwYBAgEBAQAEAQICAQMCAQECAgMBAQEAAQEBAgIGAwEBAAIBAwYCAgEBAgAEAQICAQMCAgEDAwECAgQGBQEDBgIEAwIDAQECAgYBAwICAQMGAQICAQYFAQMGAgIBAQICAQMCBgECAgEBBgIDAQIDAQICBAYEAQEEAwYCAgEBAQABAQECAgMBBgIEAQIDAQMCAwECBAEGAgQDAQIGAwIBAQMAAgEBAgIDAwYBAgEBAgACAQMCAQYEAQEEAgYBAgMBAgIBAwMBAgIDBgECAwEDAgQGAQQDAQIGAwIGAQECAgMDBgEBAgIBAwIGAQECAgEGBAEBAgIGAQICAQIAAQEBBAIDAQIDAQICAQMDBgICAwEBAgEGAQQDAQIGAwIBAQIAAwEBAgIDAwYBAgEBAgACAQMCAQYEAQEEAgYBAgMBAgIBAwMBAgIDBgECAQEBAAEBAwIEBgEEAwECBgMCAQEBAAQBAQICAwMGAQECAgEDAgYBAQICAQYEAQECAgYBAgMBAQABAQEEAgMBAgEBAQABAQICAQMCBgEEAgIDAQECAQYBBAMBAwYCAgMBAQICAwECAgMEAQIAAQECAgQGBQECBgECAgEBAgIDAQYCAgEBAgIBAwIEAQIDAQMCAwYFAQMGAgIEAQICAQMCAgEDAwECAgMDAQEDBgUBAwYDAgMBAwIDAQICAQMFAQECAgQBBgMBAQADAQMGAQQCAwMBAQICAwEGAgMDAQECBQYDAQIAAwEBBgMBAwICAQECAgMDAQECAgMBBAMGBQECAAMBAwYBBAIDAwEBAgIDAQECAgEDAwECAgMGAwECAAMBBAYCAwYBAQICAwEGAgMBAQICAwYDAQIAAwEEBgIDAwEBAgIDAQYCAwMBAQIFBgIBAwADAQEGAwEDAgIBAQICAwEBAQABAQECAgMEBgQBAwADAQQGAgMDAQECAgMBAQICAQMDAQICAwYCAQMAAwEEBgIDBgEBAgIDAQYCAwEBAgIDBgIBBAAFAQMGAQQDAgIBAwMBAgIBAwYEAQUABQEGBgMCAwEDAgMGBAEFAAUBAwYBBAkCAgYBBAIGBAEFAAUBAwYBBAMCAgEBAgMDAgEDBgQBBwAHAQkGCAEIAAMBAwIMAQMCAwEIAAcBCQYIAQgAAwEDAgwBAwIDAQoABQEJBAYBDAABAQMCDAEDAgEBDAAFAQkEBgEMAAEBAwIMAQMCAQENABIBDgASAQ4AEgEOABIB/wD/AP8A/wALAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,20,38],[22,70,110],[42,140,190],[110,210,240],[190,240,255],[255,255,255],[255,225,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_sprint_wind":{"schemaVersion":"vfx-asset/1","id":"vfx_sprint_wind","label":"Cartoon Sprint Speed Lines","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wCJABcBAgAUARYAFAECABcBDwABAQMCBwMNBAIBAwIHAwoEAQEUAAEBAwIEAw0EAgEDAgcDDQQBAQ4AAQEDAgcDDAYBBAIBAwIHAwkGAQQBARQAAQEDAgQDDAYBBAIBAwIHAwwGAQQBAQ4AAQEDAgcDDAYBBAIBAwIHAwkGAQQBARQAAQEDAgQDDAYBBAIBAwIHAwwGAQQBAQ4AAQEDAgcDDQQCAQMCBwMKBAEBFAABAQMCBAMNBAIBAwIHAw0EAQEPABcBAgAUARYAFAECABcB/wD/AAsAGwEMABcBBQAYAQ8AFAEBAAEBAwIHAxEEAQEKAAEBAwIHAw0EAQEDAAEBBAIGAw4EAQENAAEBAwIEAw0EAgEDAgcDEAYBBAEBCgABAQMCBwMMBgEEAQEDAAEBBAIGAw0GAQQBAQ0AAQEDAgQDDAYBBAIBAwIHAxAGAQQBAQoAAQEDAgcDDAYBBAEBAwABAQQCBgMNBgEEAQENAAEBAwIEAwwGAQQCAQMCBwMRBAEBCgABAQMCBwMNBAEBAwABAQQCBgMOBAEBDQABAQMCBAMNBAEBAQAbAQwAFwEFABgBDwAUAf8A/wAOABEBBQAUAQwAFAEPABQBEgABAQMCBAMKBAEBAwABAQMCBAMNBAEBCgABAQMCBwMKBAEBDQABAQQCBgMKBAEBEQABAQMCBAMJBgEEAQEDAAEBAwIEAwwGAQQBAQoAAQEDAgcDCQYBBAEBDQABAQQCBgMJBgEEAQERAAEBAwIEAwkGAQQBAQMAAQEDAgQDDAYBBAEBCgABAQMCBwMJBgEEAQENAAEBBAIGAwkGAQQBAREAAQEDAgQDCgQBAQMAAQEDAgQDDQQBAQoAAQEDAgcDCgQBAQ0AAQEEAgYDCgQBARIAEQEFABQBDAAUAQ8AFAH/AIkA","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_torch_flame_stk":{"schemaVersion":"vfx-asset/1","id":"vfx_torch_flame_stk","label":"Sticker Torch Flame (No Outline)","kind":"sticker-prop-flame","tags":["sticker","prop-flame","torch","emissive"],"frameDurationMs":100,"loop":true,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"palette":[[0,0,0],[34,14,14],[110,30,20],[200,70,20],[250,150,40],[255,220,120],[255,252,230],[255,80,60]],"indices":"DAAEASAABAEUAAQBIAAEATsAAQEEAwEBHgABAQQDAQESAAEBBAMBAR4AAQEEAwEBOgABAQQDAQEeAAEBBAMBARIAAQEEAwEBHgABAQQDAQE6AAEBBAMBAR4AAQEEAwEBEgABAQQDAQEeAAEBBAMBAToAAQEEAwQBFAAEAQMAAQEEAwEBEgABAQQDBAEbAAEBBAMEATgABAEEAwEBEgABAQQDAQEDAAQBFAAEAQQDAQEbAAQBBAMBAToAAQEEAwEBEgABAQQDAQEeAAEBBAMBAR4AAQEEAwEBMwAEAQMAAQEEAwEBEgABAQQDAQEDAAQBFAAEAQQDAQEbAAQBBAMBARMADwEQAAEBBAMBAQMABAEUAAQBAwABAQQDAQESAAEBBAMEARsAAQEEAwQBEwABAQQCCAMDAgEBDwABAQQDAQEiAAEBBAMBARIAAQEEAwEBHgABAQQDAQEWAAEBBAIIAwMCAQEPAAEBBAMBASIAAQEEAwEBEgABAQQDAQEeAAEBBAMBARYAAQEEAggDAwIBAQ8AAQEEAwQBHAAEAQQDAQESAAEBBAMEARsAAQEEAwQBEQADAQQCCAMDAgQBDQAEAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDBAEUAAQBCAMBARIAAQEIAwQBFwABAQgDAwENAAEBAwIEAwgGAwMEAgEBDwABAQgDAQESAAEBCAMDBgEEAQESAAEBCAMEBAEBFgABAQQDBAYDAgEBDAABAQMDDwYEAwEBDwABAQgDAQESAAEBCAMDBgEEAQESAAEBCAMDBgEEAQEWAAEBBAMEBgMCAQEMAAEBAwMPBgQDAQEPAAEBCAMBARIAAQEIAwMGAQQBARIAAQEIAwMGAQQBARYAAQEEAwQGAwIBAQwAAQEDAw8GBAMBAQwABAEIAwMBEAABAQgDAwYBBAMBEAABAQgDAwYBBAMBEQAEAQQDBAYDAgEBDAABAQMDDwYEAwEBCwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDQADAQQCCAMDAgQBDAABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQQCCAMDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQQCCAMDAgEBDwABAQgDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAQ8AAQEEAgQDBAYDAgEBEAAPARAAAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBATAADwERAA8BEQAPAREADwEpAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[34,14,14],[110,30,20],[200,70,20],[250,150,40],[255,220,120],[255,252,230],[255,80,60]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_rapier_thrust":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_rapier_thrust","label":"Silver Mirror Rapier Thrust Jet","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"/wD/AP8A/wCNAAUBHAAFARwABQEzAAYBAgICAwEEAQEIAAMBCgAGAQICAgMBBAEBCAADAQoABgECAgIDAQQBAQgAAwEOAAUBEwABAQMCAwMBBgEECAEDAAEBAQICAwEBCAABAQMCAwMBBgEECAEDAAEBAQICAwEBCAABAQMCAwMBBgEECAEDAAEBAQICAwEBBwAGAQICAgMBBAEBCAADAQgABgECAgMDBQQBAQMAAwEKAAYBAgIDAwUEAQEDAAMBCgAGAQICAwMFBAEBAwADAQcAAQEDAgMDAQYBBAgBAwABAQECAgMBAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUABgECAgMDBQQBAQMAAwEFAAEBAwIFAwoGAgQDAQICAQMCBAEBAwABAQMCBQMKBgIEAwECAgEDAgQBAQMAAQEDAgUDCgYCBAMBAgIBAwIEAQECAAgBAgIDAwQGAQQCAQMABQECAAMCAwMPBgMEAwECAgEEAQEBAAEBAwIDAw8GAwQDAQICAQQBAQEAAQEDAgMDDwYDBAMBAgIBBAEAAQEDAgUDCgYCBAMBAgIBAwIEAQEBAAMCAwMPBgMEAwECAgEEAQEBAAEBAwIDAw8GAwQDAQICAQQBAQEAAQEDAgMDDwYDBAMBAgIBBAEBAwIDAw8GAwQDAQICAQQCAQMCBQMKBgIEAwECAgEDAgQBAQMAAQEDAgUDCgYCBAMBAgIBAwIEAQEDAAEBAwIFAwoGAgQDAQICAQMCBAIBAwIDAw8GAwQDAQICAQQBAQEACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQIAAQEDAgUDCgYCBAMBAgIBAwIEAQEEAAYBAgIDAwUEAQEDAAMBCgAGAQICAwMFBAEBAwADAQoABgECAgMDBQQBAQMAAwEGAAgBAgIDAwQGAQQCAQMABQEEAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEIAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEIAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEHAAYBAgIDAwUEAQEDAAMBCAAGAQICAgMBBAEBCAADAQoABgECAgIDAQQBAQgAAwEKAAYBAgICAwEEAQEIAAMBBwABAQMCAwMBBgEECAEDAAEBAQICAwEBDQAFARwABQEcAAUBFAAGAQICAgMBBAEBCAADAW8ABQH/AP8A/wD/ABUA","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_scythe_cleave":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_scythe_cleave","label":"Silver Crescent Scythe Cleave Wave","frameDurationMs":70,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"hgADAXwAAQEBAgIEBQEZAAMBHgADATsAAwECAgMEAwEVAAEBAQICBAUBGAABAQECAgQFARgAAwEeAAIBAwIBAwIEAQEVAAMBAgIDBAMBFgADAQICAwQDARQAAQEBAgIEBQEaAAEBAwIBAwEGAQQDAQIAAwERAAIBAwIBAwIEAQEYAAIBAwIBAwIEAQEUAAMBAgIDBAMBGAADAQECAgMDBAIBAgIBBAEBEQABAQMCAQMBBgEEAwECAAMBEgABAQMCAQMBBgEEAwECAAMBEAACAQMCAQMCBAEBGgABAQECAwMBBgIEAwETAAMBAQICAwMEAgECAgEEAQESAAMBAQICAwMEAgECAgEEAQEQAAEBAwIBAwEGAQQDAQIAAwEUAAEBAQIEAwEGAwQBARUAAQEBAgMDAQYCBAMBFgABAQECAwMBBgIEAwESAAMBAQICAwMEAgECAgEEAQEUAAEBAgIDAwMGAQQBARUAAQEBAgQDAQYDBAEBFgABAQECBAMBBgMEAQEUAAEBAQIDAwEGAgQDARUAAQECAgMDAwYBBAEBFgABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARQAAQEBAgQDAQYDBAEBFQACAQECBAMCBgEEAQEBAAEBEwABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARUAAQECAgMDAwYBBAEBFQABAQECBAMCBgEEAgEBBAEBEwACAQECBAMCBgEEAQEBAAEBFAACAQECBAMCBgEEAQEBAAEBEgABAQICAwMDBgEEAQEUAAIBAQIEAwIGAQQBAQEAAQEVAAEBAQIEAwIGAQQCAQEEAQEUAAEBAQIEAwIGAQQCAQEEEwACAQECBAMCBgEEAQEBAAEBEAABAQICAwMDBgEEAQEXAAIBAQIEAwIGAQQBAQEAAQEUAAIBAQIEAwIGAQQBAQEAAQEUAAEBAQIEAwIGAQQCAQEEEAABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARYAAQECAgMDAwYBBAEBFgACAQECBAMCBgEEAQEBAAEBDwABAQECBAMDBgEEBAEUAAEBAgIDAwMGAQQBARYAAQECAgMDAwYBBAEBFQABAQICAwMDBgEEAQERAAEBAQIEAwIGAgQCAQECAgMBARIAAQEBAgQDAwYBBAQBEwABAQECBAMDBgEEBAETAAEBAgIDAwMGAQQBAQ4AAwEBAgQDAgYBBAIBAgADARIAAQEBAgQDAgYCBAIBAQICAwEBEQABAQECBAMCBgIEAgEBAgIDAQERAAEBAQIEAwMGAQQEAQsAAQEDAgMDAwYBBAEBFgADAQECBAMCBgEEAgECAAMBDwADAQECBAMCBgEEAgECAAMBEQABAQECBAMCBgIEAgEBAgIDAQEJAAIBAwIDAwIGAgQBARUAAQEDAgMDAwYBBAEBFQABAQMCAwMDBgEEAQEVAAMBAQIEAwIGAQQCAQIAAwEHAAMBAQIFAwEGAwQCARUAAgEDAgMDAgYCBAEBFAACAQMCAwMCBgIEAQEUAAEBAwIDAwMGAQQBAQoABAEDAgMDBAQDARQAAwEBAgUDAQYDBAIBEgADAQECBQMBBgMEAgEUAAIBAwIDAwIGAgQBAQgAAgECAgUDAwQEAQEAAwEPAAQBAwIDAwQEAwEQAAQBAwIDAwQEAwETAAMBAQIFAwEGAwQCAQkAAgICAwIGAQQFAQQAAQECAgEEAQEMAAIBAgIFAwMEBAEBAAMBDQACAQICBQMDBAQBAQADAQ4ABAEDAgMDBAQDAQsAAgICAwMEAQEIAAEBAgIBBAEBCwABAQICAgMCBgEEBQEEAAEBAgIBBAEBCwABAQICAgMCBgEEBQEEAAEBAgIBBAEBCwACAQICBQMDBAQBAQADAQoAAQIDBAMBCgADAQwAAQECAgIDAwQBAQgAAQECAgEEAQELAAEBAgICAwMEAQEIAAEBAgIBBAEBCgABAQICAgMCBgEEBQEEAAEBAgIBBAEBCQAFAQECAQMBARgAAQEBAgMEAwEKAAMBDAABAQECAwQDAQoAAwELAAEBAgICAwMEAQEIAAEBAgIBBAEBDgACARoABQEBAgEDAQEZAAUBAQIBAwEBFwABAQECAwQDAQoAAwEwAAIBHwACARkABQEBAgEDAQF9AAIBlwA=","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_whip_arc":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_whip_arc","label":"Silver Centrifugal Whip Ribbon Arc","frameDurationMs":65,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"/wD/AP8A/wA+AAEBXgABAQoAAgERAAMBAQQBAR8AAQEnAAIBEQADAQEEAQEHAAIBAQIBAwEBDwABAQECAQMCAQMAAQEGAAIBEQADAQEEAQEdAAEBBgACAQECAQMBAQ8AAQEBAgEDAgEDAAEBAwABAQEEAwERAAIBBAABAQEEAQEDAAIBAQIBAwEBDwABAQECAQMCAQMAAQEEAAIBEQADAQEEAQEEAAEBAQQDAREAAgEEAAEBAQQBAQEAAQEBAwEBGwABAQMAAQEBBAMBEQACAQQAAQEBBAIAAgEBAgEDAQEPAAEBAQIBAwIBAwABAQEAAQMBARsAAQECAAEBAQMBAR4AAQEBAwEBGwABAQEAAQEBBAMBEQACAQQAAQEBBAEBAQMBAR4AAQEBAgIBHQABAQEDAQEcAAEBAQMBARsAAQEBAAECAgEeAAIBAQQCAREAAQEJAAEBAQICARsAAQEBAwEBHQACAQEEAgERAAEBDAABAQEDAQQBAQ8AAQEBAgEBCQACAQEEAgERAAEBBwABAQECAgEeAAEBAQMBBAEBDwABAQECAQEMAAIBAQMCAQoAAwEBBAEBDAABAQEDAQQBAQ8AAQEBAgEBBwACAQEEAgERAAEBCwACAQEDAgEKAAMBAQQBAQ8AAQEBAwEEAQEBAAYBAQABAQECAQMBBAEBDgACAQEDAgEKAAMBAQQBAQoAAQEBAwEEAQEPAAEBAQIBAQwAAQEBAwEEAQEBAAYBAQABAQECAQMBBAEBDQABAQMAAgEBAAEBAQMEBAEDAQEBAAMBEQABAQEDAQQBAQEABgEBAAEBAQIBAwEEAQEMAAIBAQMCAQoAAwEBBAEBCgABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDQABAQEEAQEGAAYBEwABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDwABAQEDAQQBAQEABgEBAAEBAQIBAwEEAQEKAAEBAQQBAQYABgETAAEBHwABAQEEAQEGAAYBEQABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDAABAUEAAQEdAAEBAQQBAQYABgFyAAEB/wD/AP8A/wAgAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_reabsorb":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_reabsorb","label":"Silver Reabsorb Filaments","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"1gAEAVsABAEcAAEBAgICBAEBHAAEARsABAEaAAEBAgICBAEBGwABAQICAQYBBAEBGwABAQICAgQBARkAAQECAgIEAQEZAAEBAgIBBgEEAQEJAAMBDQADAQICAQYBBAEBGwABAQICAQYBBAEBGQABAQICAQYBBAEBBwADAQ0AAwECAgEGAQQBAQgAAQEDAgEBCwABAQUCAQYBBAEBCQADAQ0AAwECAgEGAQQBAQcAAwENAAMBAgIBBgEEAQEGAAEBAwIBAQsAAQEFAgEGAQQBAQgAAQEDAgQBBwACAQUCAgQBAQgAAQEDAgEBCwABAQUCAQYBBAEBBgABAQMCAQELAAEBBQIBBgEEAQEGAAEBAwIEAQcAAgEFAgIEAQEJAAMBAgMCBAEBBQABAQUCAgMCAQkAAQEDAgQBBwACAQUCAgQBAQYAAQEDAgQBBwACAQUCAgQBAQcAAwECAwIEAQEFAAEBBQICAwIBDAABAQIDAQYBBAMBAgACAQUCAgMBAQsAAwECAwIEAQEFAAEBBQICAwIBCAADAQIDAgQBAQUAAQEFAgIDAgEKAAEBAgMBBgEEAwECAAIBBQICAwEBDgACAQICAwQCAQICBQMCAQ4AAQECAwEGAQQDAQIAAgEFAgIDAQELAAEBAgMBBgEEAwECAAIBBQICAwEBDAACAQICAwQCAQICBQMCARAAAQECAgIGAQQCAQICBQMBARAAAgECAgMEAgECAgUDAgENAAIBAgIDBAIBAgIFAwIBDgABAQICAgYBBAIBAgIFAwEBEQABAQICAgYBBAIBAgIFAwEBEQABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBEgACAQUDAQYBBAUBEgABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBEAACAQUDAQYBBAUBDAAFAQMAAQEFAwIEAQEBAAwBCgACAQUDAQYBBAUBEQACAQUDAQYBBAUBCgAFAQMAAQEFAwIEAQEBAAwBAgABAQUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQECAAUBAwABAQUDAgQBAQEADAEBAAUBAwABAQUDAgQBAQEADAEBAAUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQEBAAEBBQIBAQEAAgEBBAMGAQQEAQUCAgMFBAEBAQABAQUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQEFAgEBAgABAQEEAwYBBAIBAQABAQUCAgMFBAEBBQIBAQEAAgEBBAMGAQQEAQUCAgMFBAEBAgAFAQEAAQECAgUGBAQMAQIAAQEFAgEBAQACAQEEAwYBBAQBBQICAwUEAQEFAgEBAQACAQEEAwYBBAQBBQICAwUEBgEBAAEBAgIFBgQEDAEJAAEBAgIHBgIEAQEOAAUBAQABAQICBQYEBAwBAQAFAQEAAQECAgUGBAQMAQcAAQECAgcGAgQBARUAAgEDAgIDAQYBBAIBFQABAQICBwYCBAEBEgABAQICBwYCBAEBEwACAQMCAgMBBgEEAgEXAAEBAwICAwEGAQQBARcAAgEDAgIDAQYBBAIBFAACAQMCAgMBBgEEAgEVAAEBAwICAwEGAQQBARUABAEDAgIDAgQFARQAAQEDAgIDAQYBBAEBFgABAQMCAgMBBgEEAQETAAQBAwICAwIEBQEQAAEBBAIDAwQBAgIDBAEBEAAEAQMCAgMCBAUBDwAEAQMCAgMCBAUBDgABAQQCAwMEAQICAwQBAQ0AAwEEAgMDAQECAAEBAgICBgEEAgEOAAEBBAIDAwQBAgIDBAEBDQABAQQCAwMEAQICAwQBAQsAAwEEAgMDAQECAAEBAgICBgEEAgELAAEBAwIBBgEEBQEDAAEBBQICAwEBCwADAQQCAwMBAQIAAQECAgIGAQQCAQoAAwEEAgMDAQECAAEBAgICBgEEAgEJAAEBAwIBBgEEBQEDAAEBBQICAwEBCgABAQMCAgQBAQcAAQEFAgIDAgEJAAEBAwIBBgEEBQEDAAEBBQICAwEBCAABAQMCAQYBBAUBAwABAQUCAgMBAQgAAQEDAgIEAQEHAAEBBQICAwIBCgAFAQkABQECAgIEAQEIAAEBAwICBAEBBwABAQUCAgMCAQcAAQEDAgIEAQEHAAEBBQICAwIBCAAFAQkABQECAgIEAQEbAAEBAgIBBgEEAQEJAAUBCQAFAQICAgQBAQcABQEJAAUBAgICBAEBGQABAQICAQYBBAEBGwABAQICAgQBARsAAQECAgEGAQQBARkAAQECAgEGAQQBARkAAQECAgIEAQEcAAQBHAABAQICAgQBARkAAQECAgIEAQEaAAQBPgAEARsABAHmAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}}}};
  const VFX_BANK = INLINED_VFX_BANK && typeof INLINED_VFX_BANK === 'object' && INLINED_VFX_BANK.schemaVersion === 'vfx-bank/1'
    ? INLINED_VFX_BANK
    : null;

  const els = {
    viewer: document.getElementById('viewer'),
    fileName: document.getElementById('file-name'),
    status: document.getElementById('status'),
    stage: document.getElementById('stage'),
    canvas: document.getElementById('canvas'),
    backdropGroup: document.getElementById('backdrop-group'),
    backdropDarkroom: document.getElementById('backdrop-darkroom'),
    backdropPaper: document.getElementById('backdrop-paper'),
    backdropAlpha: document.getElementById('backdrop-alpha'),
    zoomOut: document.getElementById('zoom-out'),
    zoomAuto: document.getElementById('zoom-auto'),
    zoomIn: document.getElementById('zoom-in'),
    zoomLabel: document.getElementById('zoom-label'),
    prevFrame: document.getElementById('prev-frame'),
    play: document.getElementById('play'),
    step: document.getElementById('step'),
    flip: document.getElementById('flip'),
    frameLabel: document.getElementById('frame-label'),
    error: document.getElementById('error'),
    timeline: document.getElementById('timeline'),
    motionGroup: document.getElementById('motion-group'),
    actionToggle: document.getElementById('action-toggle'),
    actionStatic: document.getElementById('action-static'),
    actionMenu: document.getElementById('action-menu'),
    directionGroup: document.getElementById('direction-group'),
    compass: document.getElementById('compass'),
    paletteGroup: document.getElementById('palette-group'),
    outfitGroup: document.getElementById('outfit-group'),
    outfit: document.getElementById('outfit'),
    weaponToggle: document.getElementById('weapon-toggle'),
    weaponLabel: document.getElementById('weapon-label'),
    headgearToggle: document.getElementById('headgear-toggle'),
    headgearLabel: document.getElementById('headgear-label'),
    vfxToggle: document.getElementById('vfx-toggle'),
    vfxLabel: document.getElementById('vfx-label'),
    headgearReason: document.getElementById('headgear-reason'),
    conflictBanner: document.getElementById('conflict-banner'),
    conflictTitle: document.getElementById('conflict-title'),
    conflictDetail: document.getElementById('conflict-detail'),
    reloadFile: document.getElementById('reload-file'),
    saveBar: document.getElementById('save-bar'),
    dirtyDot: document.getElementById('dirty-dot'),
    dirtyLabel: document.getElementById('dirty-label'),
    save: document.getElementById('save-outfit'),
    saveStatus: document.getElementById('save-status'),
    scrim: document.getElementById('overlay-scrim'),
    detailsToggle: document.getElementById('details-toggle'),
    detailsPopover: document.getElementById('details-popover'),
    detailsTitle: document.getElementById('details-title'),
    detailsClose: document.getElementById('details-close'),
    detailsSpecs: document.getElementById('details-specs'),
    detailsShortcuts: document.getElementById('details-shortcuts'),
    codeToggle: document.getElementById('code-toggle'),
    codeDrawerEl: document.getElementById('code-drawer'),
    codeTabs: {
      html: document.getElementById('code-tab-html'),
      js: document.getElementById('code-tab-js'),
      react: document.getElementById('code-tab-react'),
    },
    codeClose: document.getElementById('code-close'),
    codePath: document.getElementById('code-path'),
    codeSnippet: document.getElementById('code-snippet'),
    codeStatus: document.getElementById('code-status'),
    codeCopy: document.getElementById('code-copy'),
    toast: document.getElementById('toast'),
  };

  const navLike = typeof navigator !== 'undefined' ? navigator : undefined;
  const i18n = UI.createI18n({ navigatorLike: navLike });
  const t = (key, vars) => i18n.t(key, vars);
  const zh = () => i18n.locale === 'zh-CN';
  const stageModel = UI.createStageModel({ theme: 'dark' });
  const codeDrawer = UI.createCodeDrawer();
  const detailsPopover = UI.createDetailsPopover();
  const bridge = UI.createBridge({ window: window });

  let player = null;
  let lastFrame = { index: 0, count: 1 };
  let toastTimer = 0;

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
    conflict: false,
    saving: false,
    reloading: false,
    actionMenuOpen: false,
  };

  function setAttr(el, name, value) {
    if (el && typeof el.setAttribute === 'function') el.setAttribute(name, String(value));
  }

  function clearNode(node) {
    if (node) node.replaceChildren();
  }

  function sendSizeChanged() {
    const rect = els.viewer && typeof els.viewer.getBoundingClientRect === 'function'
      ? els.viewer.getBoundingClientRect()
      : { width: 680, height: 760 };
    bridge.sendSizeChanged(rect.width || 680, rect.height || 760);
  }

  let sizeRaf = 0;
  function scheduleSizeChanged() {
    if (sizeRaf || typeof requestAnimationFrame !== 'function') return;
    sizeRaf = requestAnimationFrame(() => {
      sizeRaf = 0;
      sendSizeChanged();
    });
  }

  function setStatus(text, isError) {
    els.status.textContent = text || '';
    els.status.classList.toggle('error', Boolean(isError));
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    if (toastTimer && typeof clearTimeout === 'function') clearTimeout(toastTimer);
    if (typeof setTimeout === 'function') {
      toastTimer = setTimeout(() => { els.toast.hidden = true; }, 2400);
    }
  }

  function setError(message) {
    state.errored = true;
    state.loaded = false;
    state.conflict = false;
    els.stage.hidden = true;
    els.error.hidden = false;
    els.error.textContent = message;
    setStatus('', false);
    renderSaveBar();
    scheduleSizeChanged();
  }

  function clearError() {
    state.errored = false;
    els.error.hidden = true;
    els.error.textContent = '';
    els.stage.hidden = false;
  }

  function normalizeOutfit(value) {
    return value && value !== 'base' && value !== 'none' ? String(value) : '';
  }

  function isDirtyOutfit() {
    if (!state.rig || !player) return false;
    const current = normalizeOutfit(player.resolvedOutfit());
    const savedDefault = normalizeOutfit(typeof state.rig.defaultOutfit === 'string' ? state.rig.defaultOutfit : '');
    return Boolean(current) && current !== savedDefault;
  }

  function renderSaveBar() {
    const loadedOk = Boolean(state.rig && state.loaded && !state.errored);
    const chosen = loadedOk && player ? normalizeOutfit(player.resolvedOutfit()) : '';
    const dirty = loadedOk && isDirtyOutfit();
    const basePreview = loadedOk && chosen === '';
    els.conflictBanner.hidden = !state.conflict;
    els.conflictTitle.textContent = t('conflictTitle');
    els.reloadFile.textContent = t('reloadFile');
    els.reloadFile.disabled = state.reloading;
    els.saveBar.hidden = !loadedOk || state.conflict;
    els.dirtyDot.hidden = !dirty || state.conflict;
    const canSave = loadedOk && !state.conflict && state.writeCapable && dirty && Boolean(chosen);
    els.save.hidden = !canSave;
    els.save.disabled = !canSave || state.saving;
    els.save.textContent = state.saving ? t('saving') : t('saveDefaultOutfit');
    if (state.conflict) {
      els.dirtyLabel.textContent = dirty ? t('dirtyOutfitLabel') : t('defaultOutfitClean');
      els.saveStatus.textContent = '';
      delete els.saveStatus.dataset.readOnlyHint;
    } else if (basePreview) {
      els.dirtyLabel.textContent = t('baseBodyCannotSave');
      els.saveStatus.textContent = '';
      delete els.saveStatus.dataset.readOnlyHint;
    } else {
      els.dirtyLabel.textContent = dirty ? t('dirtyOutfitLabel') : t('defaultOutfitClean');
      if (dirty && !state.writeCapable) {
        els.saveStatus.textContent = t('readOnlySaveHint');
        els.saveStatus.dataset.readOnlyHint = '1';
      } else if (els.saveStatus.dataset.readOnlyHint) {
        els.saveStatus.textContent = '';
        delete els.saveStatus.dataset.readOnlyHint;
      }
    }
  }

  function codeInput() {
    const rig = state.rig;
    const fileName = state.pendingFile && typeof state.pendingFile.name === 'string' ? state.pendingFile.name : undefined;
    return {
      rig,
      id: rig && rig.id ? UI.sanitizeIdentifier(rig.id, 64) : undefined,
      action: state.actionName || 'idle',
      direction: state.directionKey || undefined,
      palette: state.lut || 'original',
      outfit: player ? (player.resolvedOutfit() || 'none') : undefined,
      scale: player && Number.isFinite(Number(player.scale)) ? player.scale : 1,
      fileName,
      file: state.pendingFile || undefined,
      rigId: fileName || (rig && rig.id) || 'rig',
    };
  }

  function renderCode() {
    const tabs = codeDrawer.tabs(i18n.locale);
    for (const tab of tabs) {
      const btn = els.codeTabs[tab.id];
      if (!btn) continue;
      btn.textContent = tab.label;
      btn.setAttribute('aria-selected', String(tab.active));
    }
    els.codeCopy.textContent = t('copy');
    if (!state.rig) {
      els.codePath.textContent = '';
      els.codeSnippet.textContent = '';
      return;
    }
    const snippets = codeDrawer.snippets(codeInput());
    els.codePath.textContent = snippets.src;
    els.codeSnippet.textContent = snippets[codeDrawer.activeTab];
  }

  function renderDetails() {
    els.detailsTitle.textContent = t('details');
    clearNode(els.detailsSpecs);
    clearNode(els.detailsShortcuts);
    if (!state.rig) return;
    const specs = UI.buildDetailsSpecs({
      rig: state.rig,
      fileName: state.pendingFile ? state.pendingFile.name : undefined,
      file: state.pendingFile || undefined,
      bytes: state.fileBytes,
      locale: i18n.locale,
    });
    for (const spec of specs) {
      const item = document.createElement('div');
      item.className = 'spec-item';
      item.setAttribute('data-spec', spec.key);
      const dt = document.createElement('dt');
      dt.className = 'spec-key';
      dt.textContent = spec.label;
      const dd = document.createElement('dd');
      dd.className = 'spec-val';
      dd.style.margin = '0';
      dd.textContent = spec.value;
      UI.markUntranslated(dd);
      item.appendChild(dt);
      item.appendChild(dd);
      els.detailsSpecs.appendChild(item);
    }
    const title = document.createElement('div');
    title.className = 'shortcuts-title';
    title.textContent = t('shortcutsTitle');
    els.detailsShortcuts.appendChild(title);
    for (const hint of UI.buildShortcutHints(i18n.locale)) {
      const row = document.createElement('div');
      row.className = 'shortcut-row';
      const keys = document.createElement('span');
      keys.className = 'kbd';
      keys.textContent = hint.keys.join(' ');
      UI.markUntranslated(keys);
      const label = document.createElement('span');
      label.textContent = hint.label;
      row.appendChild(keys);
      row.appendChild(label);
      els.detailsShortcuts.appendChild(row);
    }
  }

  function renderOverlays() {
    els.scrim.hidden = !(detailsPopover.isOpen || codeDrawer.isOpen || state.actionMenuOpen);
    els.detailsPopover.hidden = !detailsPopover.isOpen;
    els.detailsToggle.setAttribute('aria-expanded', String(detailsPopover.isOpen));
    els.codeDrawerEl.hidden = !codeDrawer.isOpen;
    els.codeToggle.setAttribute('aria-expanded', String(codeDrawer.isOpen));
    if (detailsPopover.isOpen) renderDetails();
    renderCode();
    scheduleSizeChanged();
  }

  function closeFloatingPanels() {
    detailsPopover.close();
    codeDrawer.close();
    if (state.actionMenuOpen) {
      state.actionMenuOpen = false;
      renderActionMenu();
    }
    renderOverlays();
  }

  function updatePlayLabel() {
    if (!player) return;
    els.play.textContent = player.playing ? t('pause') : t('play');
    els.play.setAttribute('aria-label', player.playing ? t('pause') : t('play'));
    els.flip.setAttribute('aria-pressed', String(Boolean(player.flipped)));
  }

  function setTimelineActive(index) {
    const children = els.timeline.children || [];
    for (let i = 0; i < children.length; i++) {
      if (!children[i]) continue;
      children[i].classList.toggle('active', i === index);
      if (i === index) setAttr(children[i], 'aria-current', 'step');
      else if (typeof children[i].removeAttribute === 'function') children[i].removeAttribute('aria-current');
    }
  }

  function renderTimeline(count) {
    state.timelineCount = count;
    clearNode(els.timeline);
    for (let index = 0; index < count; index++) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'timeline-frame';
      button.textContent = String(index + 1);
      button.setAttribute('aria-label', t('frameOf', { i: index + 1, n: count }));
      button.addEventListener('click', () => {
        if (!player) return;
        try {
          player.seekFrame(index);
          updatePlayLabel();
          lastFrame = { index: player.currentFrameIndex(), count: player.frameCount() };
          els.frameLabel.textContent = t('frameOf', { i: lastFrame.index + 1, n: lastFrame.count });
          setTimelineActive(lastFrame.index);
        } catch (error) {
          setStatus('Error: ' + (error && error.message ? error.message : 'decode failed'), true);
        }
      });
      els.timeline.appendChild(button);
    }
  }

  function onPlayerFrame(index, count) {
    lastFrame = { index, count };
    if (state.timelineCount !== count || (els.timeline.children || []).length !== count) renderTimeline(count);
    els.frameLabel.textContent = t('frameOf', { i: index + 1, n: count });
    setTimelineActive(index);
    if (player) els.play.textContent = player.playing ? t('pause') : t('play');
  }

  function computeFitScale(rig) {
    try {
      const vp = UI.computeViewport(rig);
      const rect = els.stage && typeof els.stage.getBoundingClientRect === 'function'
        ? els.stage.getBoundingClientRect()
        : { width: 0, height: 0 };
      const stageW = rect.width && rect.width > 120 ? rect.width : 680;
      const stageH = rect.height && rect.height > 120 ? rect.height : 520;
      const byW = Math.floor((stageW - 64) / Math.max(1, vp.viewportW));
      const byH = Math.floor((stageH * 0.68) / Math.max(1, vp.viewportH));
      return Math.max(1, Math.min(8, Math.min(byW, byH) || 1));
    } catch {
      return 2;
    }
  }

  function applyStageMaterial() {
    const baseline = state.rig
      ? UI.computeShoeSoleBaseline(state.rig, {
          actionName: state.actionName,
          directionName: state.directionKey,
          outfitName: player ? player.requestedOutfit : undefined,
          lutName: state.lut,
        })
      : undefined;
    UI.applyStageToElement(els.stage, stageModel.material, baseline);
    const current = stageModel.material;
    const map = [
      [els.backdropDarkroom, 'darkroom', 'bdDarkroom'],
      [els.backdropPaper, 'paper', 'bdPaper'],
      [els.backdropAlpha, 'alpha', 'bdAlpha'],
    ];
    for (const [btn, mat, key] of map) {
      btn.setAttribute('aria-pressed', String(current === mat));
      btn.setAttribute('aria-label', t(key));
      btn.title = t(key);
    }
    els.backdropGroup.setAttribute('aria-label', t('backdrop'));
    setAttr(els.zoomLabel, 'aria-label', t('zoomAuto'));
  }

  function renderActionControl() {
    const motion = UI.buildMotionModel(state.rig, { actionName: state.actionName, locale: i18n.locale });
    if (motion.kind === 'static') {
      els.actionToggle.hidden = true;
      els.actionStatic.hidden = false;
      els.actionStatic.textContent = motion.label;
      state.actionMenuOpen = false;
    } else if (motion.kind === 'menu') {
      els.actionToggle.hidden = false;
      els.actionStatic.hidden = true;
      els.actionToggle.textContent = UI.actionDisplayName(state.actionName || motion.groups[0].items[0].id, i18n.locale);
      els.actionToggle.setAttribute('aria-label', t('switchAction'));
      els.actionToggle.title = t('switchAction');
    } else {
      els.actionToggle.hidden = true;
      els.actionStatic.hidden = true;
    }
    els.motionGroup.hidden = motion.kind === 'hidden';
    renderActionMenu(motion);
  }

  function renderActionMenu(motionModel) {
    const motion = motionModel || UI.buildMotionModel(state.rig, { actionName: state.actionName, locale: i18n.locale });
    els.actionMenu.hidden = !state.actionMenuOpen || motion.kind !== 'menu';
    els.actionToggle.setAttribute('aria-expanded', String(state.actionMenuOpen && motion.kind === 'menu'));
    clearNode(els.actionMenu);
    if (!state.actionMenuOpen || motion.kind !== 'menu') return;
    els.actionMenu.setAttribute('aria-label', t('motion'));
    for (const group of motion.groups) {
      if (motion.grouped) {
        const heading = document.createElement('div');
        heading.className = 'menu-group-label';
        heading.setAttribute('data-group', group.id);
        heading.textContent = group.label;
        els.actionMenu.appendChild(heading);
      }
      for (const item of group.items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'menu-item';
        btn.setAttribute('role', 'option');
        btn.setAttribute('data-action', item.id);
        btn.setAttribute('aria-selected', String(item.id === state.actionName));
        btn.textContent = item.label;
        btn.addEventListener('click', () => {
          state.actionMenuOpen = false;
          applyPlayerChange(() => player.selectAction(item.id));
          renderOverlays();
        });
        els.actionMenu.appendChild(btn);
      }
    }
  }

  function renderDirectionControl() {
    const dirs = player ? player.directions() : [];
    const model = UI.buildCompassModel(dirs, player ? player.directionKey : state.directionKey);
    els.directionGroup.hidden = model.hidden;
    els.compass.setAttribute('aria-label', t('direction'));
    if (model.hidden) {
      clearNode(els.compass);
      return;
    }
    const existing = els.compass.children || [];
    if (existing.length !== model.cells.length) clearNode(els.compass);
    for (let i = 0; i < model.cells.length; i++) {
      const cell = model.cells[i];
      let node = els.compass.children[i] || null;
      if (cell.center || cell.key === null) {
        if (!node || node.tagName !== 'SPAN') {
          const dot = document.createElement('span');
          dot.className = 'pxs-compass-center';
          dot.setAttribute('aria-hidden', 'true');
          if (node) els.compass.replaceChild(dot, node); else els.compass.appendChild(dot);
          node = dot;
        }
        continue;
      }
      let btn = node && node.tagName === 'BUTTON' ? node : null;
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pxs-compass-cell';
        const key = cell.key;
        btn.addEventListener('click', () => {
          if (!btn.disabled) applyPlayerChange(() => player.selectDirection(key));
        });
        if (node) els.compass.replaceChild(btn, node); else els.compass.appendChild(btn);
      }
      btn.setAttribute('data-dir', cell.key);
      btn.textContent = cell.key;
      btn.disabled = cell.disabled;
      btn.setAttribute('aria-pressed', String(cell.available && player && cell.key === player.directionKey));
      btn.setAttribute('aria-label', cell.available ? t('direction') + ' ' + cell.key : cell.key);
      UI.markUntranslated(btn);
    }
  }

  function renderPalette() {
    if (!state.rig) return;
    const keys = UI.availablePaletteKeys(state.rig);
    els.paletteGroup.setAttribute('aria-label', t('palette'));
    const existing = els.paletteGroup.children || [];
    const reusable = existing.length === keys.length && keys.every((key, i) => existing[i].dataset && existing[i].dataset.palette === key);
    if (!reusable) clearNode(els.paletteGroup);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const label = UI.paletteDisplayName(key, i18n.locale);
      let btn = reusable ? existing[i] : null;
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pxs-pill palette-btn';
        btn.id = 'palette-btn-' + key;
        btn.setAttribute('data-palette', key);
        btn.addEventListener('click', () => applyPlayerChange(() => player.selectLut(key)));
        els.paletteGroup.appendChild(btn);
      }
      btn.setAttribute('aria-pressed', String(state.lut === key));
      btn.setAttribute('aria-label', t('palette') + ': ' + label);
      btn.title = label;
      const dotsWrap = document.createElement('span');
      dotsWrap.className = 'pxs-swatch-dots';
      dotsWrap.setAttribute('aria-hidden', 'true');
      const swatches = UI.extractPaletteSwatches(state.rig, {
        actionName: state.actionName,
        directionName: state.directionKey,
        outfitName: player ? player.requestedOutfit : undefined,
        lutName: key,
      });
      for (const rgb of swatches) {
        const dot = document.createElement('i');
        dot.style.background = UI.rgbToCss(rgb);
        dot.setAttribute('data-rgb', rgb.join(','));
        dotsWrap.appendChild(dot);
      }
      btn.replaceChildren(dotsWrap);
    }
  }

  function syncOutfitOptions() {
    const gate = UI.buildOutfitGate(state.rig, {
      outfitName: state.outfit || undefined,
      locale: i18n.locale,
    });
    els.outfitGroup.hidden = !gate.visible;
    els.outfit.setAttribute('aria-label', t('outfit'));
    clearNode(els.outfit);
    if (!gate.visible) {
      state.outfit = '';
      return;
    }
    for (const choice of gate.options) {
      const option = document.createElement('option');
      option.value = choice.id === '' ? 'base' : choice.id;
      option.textContent = choice.label;
      els.outfit.appendChild(option);
    }
    const resolved = player ? player.resolvedOutfit() : '';
    const selected = state.outfit === 'base'
      ? 'base'
      : (state.outfit && gate.options.some((o) => o.id === state.outfit) ? state.outfit : (resolved || 'base'));
    state.outfit = selected;
    els.outfit.value = selected;
  }

  function renderLayerToggles() {
    const gating = UI.buildCapabilityGating(state.rig, {
      actionName: state.actionName,
      directionName: state.directionKey,
      outfitName: state.outfit || undefined,
      locale: i18n.locale,
    });
    els.weaponLabel.textContent = t('weapon');
    els.headgearLabel.textContent = t('headgear');
    els.vfxLabel.textContent = t('vfx');

    els.weaponToggle.hidden = !gating.weapon.visible;
    els.weaponToggle.disabled = false;
    els.weaponToggle.setAttribute('aria-pressed', String(Boolean(player && player.showWeapon)));
    els.weaponToggle.setAttribute('aria-label', t('weapon'));
    els.weaponToggle.title = t('weapon');

    if (gating.headgear.forceOff && player) player.setShowHeadgear(false);
    els.headgearToggle.hidden = !gating.headgear.visible;
    els.headgearToggle.disabled = gating.headgear.disabled;
    els.headgearToggle.setAttribute('aria-pressed', String(Boolean(player && player.showHeadgear) && !gating.headgear.forceOff));
    els.headgearToggle.setAttribute('aria-label', t('headgear'));
    els.headgearToggle.title = gating.headgear.tip || t('headgear');
    els.headgearReason.hidden = !gating.headgear.disabled;
    els.headgearReason.textContent = gating.headgear.disabled ? gating.headgear.reasonText : '';

    els.vfxToggle.hidden = !gating.vfx.visible;
    els.vfxToggle.disabled = false;
    els.vfxToggle.setAttribute('aria-pressed', String(Boolean(player && player.showVfx)));
    els.vfxToggle.setAttribute('aria-label', t('vfx'));
    els.vfxToggle.title = gating.vfx.tip;
  }

  function renderText() {
    document.documentElement.lang = i18n.locale;
    els.detailsToggle.textContent = 'ⓘ ' + t('details');
    els.detailsToggle.setAttribute('aria-label', t('details'));
    els.codeToggle.textContent = t('getCode');
    els.codeToggle.setAttribute('aria-label', t('getCode'));
    els.detailsClose.setAttribute('aria-label', t('close'));
    els.codeClose.setAttribute('aria-label', t('close'));
    els.zoomOut.setAttribute('aria-label', t('zoomOut'));
    els.zoomOut.title = t('zoomOut');
    els.zoomIn.setAttribute('aria-label', t('zoomIn'));
    els.zoomIn.title = t('zoomIn');
    els.zoomAuto.setAttribute('aria-label', t('zoomAuto'));
    els.zoomAuto.title = t('zoomAuto');
    els.prevFrame.setAttribute('aria-label', t('prevFrame'));
    els.prevFrame.title = t('prevFrame');
    els.step.setAttribute('aria-label', t('nextFrame'));
    els.step.title = t('nextFrame');
    els.flip.setAttribute('aria-label', t('flip'));
    els.flip.title = t('flip');
    els.canvas.setAttribute('aria-label', 'PXS-Rig canvas');
    els.timeline.setAttribute('aria-label', zh() ? '帧时间轴' : 'Timeline');
    els.frameLabel.textContent = t('frameOf', { i: lastFrame.index + 1, n: lastFrame.count });
    applyStageMaterial();
    if (state.rig) {
      renderActionControl();
      renderDirectionControl();
      renderPalette();
      syncOutfitOptions();
      renderLayerToggles();
    }
    updatePlayLabel();
    renderCode();
    renderDetails();
    renderSaveBar();
    renderOverlays();
  }

  function syncFromPlayer() {
    if (!player) return;
    state.actionName = player.actionName;
    state.directionKey = player.directionKey;
    state.lut = player.lut;
  }

  function refreshAfterPlayerChange() {
    syncFromPlayer();
    renderActionControl();
    renderDirectionControl();
    renderPalette();
    syncOutfitOptions();
    renderLayerToggles();
    applyStageMaterial();
    updatePlayLabel();
    renderCode();
    if (detailsPopover.isOpen) renderDetails();
    renderSaveBar();
    scheduleSizeChanged();
  }

  function applyPlayerChange(fn) {
    if (!player) return;
    try {
      fn();
      refreshAfterPlayerChange();
    } catch (error) {
      setStatus('Error: ' + (error && error.message ? error.message : 'decode failed'), true);
    }
  }

  function applyScale(scale) {
    if (!player) return;
    player.setScale(scale);
    els.zoomLabel.textContent = String(player.scale) + '×';
    applyStageMaterial();
    renderCode();
    scheduleSizeChanged();
  }

  function stopPlayerLoop() {
    if (!player) return;
    player.pause();
    player.stop();
  }

  function renderRig(rig, file) {
    state.rig = rig;
    state.loaded = true;
    state.loading = false;
    state.outfit = '';
    state.conflict = false;
    clearError();
    const actions = rig.actions && typeof rig.actions === 'object' ? Object.keys(rig.actions) : [];
    if (actions.length === 0) {
      stopPlayerLoop();
      state.loaded = false;
      setError('Invalid rig schema: rig has no actions.');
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
      } else {
        player.stop();
        player.vfxBank = VFX_BANK;
      }
      player.setRig(rig, { lutName: 'original' });
      if (player.showWeapon) player.setShowWeapon(false);
      if (player.showHeadgear) player.setShowHeadgear(false);
      if (player.showVfx) player.setShowVfx(false);
      applyScale(computeFitScale(rig));
    } catch (error) {
      stopPlayerLoop();
      state.loaded = false;
      setError('Failed to render ' + file.name + ': ' + (error && error.message ? error.message : 'decode failed'));
      return;
    }
    syncFromPlayer();
    els.fileName.textContent = file.name;
    setStatus('', false);
    els.saveStatus.textContent = '';
    els.conflictDetail.textContent = '';
    els.toast.hidden = true;
    renderText();
    renderTimeline(player.frameCount());
    lastFrame = { index: player.currentFrameIndex(), count: player.frameCount() };
    setTimelineActive(lastFrame.index);
    els.frameLabel.textContent = t('frameOf', { i: lastFrame.index + 1, n: lastFrame.count });
    player.play();
    updatePlayLabel();
    applyStageMaterial();
    sendSizeChanged();
    scheduleSizeChanged();
  }

  async function readFileText(uri) {
    const result = await bridge.request('resources/read', { uri });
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

  function parseRigText(text) {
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
    return rig;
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
    setStatus(zh() ? '载入 ' + file.name + '…' : 'Loading ' + file.name + '…', false);
    try {
      const text = await readFileText(file.resourceUri);
      if (state.loadToken !== token || state.pendingFile !== file) return;
      const rig = parseRigText(text);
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

  function adoptFile(raw, kind) {
    if (!raw || typeof raw !== 'object') return;
    if (typeof raw.name !== 'string' || raw.name.length === 0 || typeof raw.resourceUri !== 'string' || raw.resourceUri.length === 0) {
      setError('Missing file: file name and ' + FILE_URI_PREFIX + ' resourceUri are required.');
      return;
    }
    const file = { name: raw.name, resourceUri: raw.resourceUri };
    if (state.pendingFile && state.pendingFile.resourceUri === file.resourceUri) {
      // Ignore redundant same-URI delivery while loading or a repeat result after settling.
      if (state.loading) return;
      if (kind === 'result' && state.loaded && !state.errored && state.rawText !== null) return;
    }
    state.loadToken += 1;
    state.pendingFile = file;
    state.loading = false;
    state.loaded = false;
    state.conflict = false;
    state.saving = false;
    state.rig = null;
    state.rawText = null;
    state.fileBytes = 0;
    state.outfit = '';
    state.timelineCount = 0;
    els.fileName.textContent = file.name;
    els.saveStatus.textContent = '';
    els.conflictDetail.textContent = '';
    els.toast.hidden = true;
    clearError();
    renderSaveBar();
    maybeLoad();
  }

  async function saveDefaultOutfit() {
    if (!state.rig || !player || !state.pendingFile || !state.writeCapable || state.conflict || state.saving) return;
    const chosen = normalizeOutfit(player.resolvedOutfit());
    if (!chosen || els.save.disabled) return;
    const file = state.pendingFile;
    state.saving = true;
    renderSaveBar();
    els.saveStatus.textContent = t('saving');
    try {
      if (state.rig.schemaVersion !== RIG_SCHEMA) {
        throw new Error('Invalid rig schema: schemaVersion must be ' + RIG_SCHEMA + '.');
      }
      let freshText;
      try {
        freshText = await readFileText(file.resourceUri);
      } catch (error) {
        throw new Error((zh() ? '重新读取文件失败：' : 'unable to re-read file: ') + (error && error.message ? error.message : 'read failed'));
      }
      if (state.rawText !== null && freshText !== state.rawText) {
        state.conflict = true;
        els.saveStatus.textContent = '';
        els.conflictDetail.textContent = zh()
          ? '文件自打开后已在磁盘上更改，请先重新加载再保存。'
          : 'File changed on disk since it was opened; reload the latest version before saving.';
        return;
      }
      const updated = JSON.parse(JSON.stringify(state.rig));
      if (!updated || typeof updated !== 'object' || Array.isArray(updated) || updated.schemaVersion !== RIG_SCHEMA) {
        throw new Error('Invalid rig schema: schemaVersion must be ' + RIG_SCHEMA + '.');
      }
      updated.defaultOutfit = chosen;
      const text = JSON.stringify(updated);
      const byteLength = new TextEncoder().encode(text).byteLength;
      if (byteLength > MAX_RIG_BYTES) {
        throw new Error('rig exceeds the 10 MiB limit (' + byteLength + ' bytes).');
      }
      await bridge.request(WRITE_METHOD, { uri: file.resourceUri, text });
      state.rig = updated;
      state.rawText = text;
      state.fileBytes = byteLength;
      if (player) {
        const keepScale = player.scale;
        player.setRig(updated, {
          actionName: state.actionName,
          directionName: state.directionKey,
          outfitName: '',
          lutName: state.lut,
          keepScale: true,
        });
        player.setScale(keepScale);
        syncFromPlayer();
        syncOutfitOptions();
        renderActionControl();
        renderDirectionControl();
        renderPalette();
        renderLayerToggles();
        applyStageMaterial();
        renderTimeline(player.frameCount());
        setTimelineActive(player.currentFrameIndex());
        player.play();
        updatePlayLabel();
      }
      els.saveStatus.textContent = t('savedDefaultOutfit');
      renderCode();
    } catch (error) {
      els.saveStatus.textContent = (zh() ? '保存默认装扮失败：' : 'Failed to save default outfit: ')
        + (error && error.message ? error.message : String(error || 'unknown error'));
    } finally {
      state.saving = false;
      renderSaveBar();
      scheduleSizeChanged();
    }
  }

  async function reloadFileFromDisk() {
    if (!state.pendingFile || state.reloading) return;
    const file = state.pendingFile;
    state.reloading = true;
    renderSaveBar();
    try {
      const text = await readFileText(file.resourceUri);
      const rig = parseRigText(text);
      state.rawText = text;
      state.fileBytes = new TextEncoder().encode(text).byteLength;
      state.conflict = false;
      renderRig(rig, file);
      showToast(t('conflictReloaded'));
    } catch (error) {
      const detail = error && error.message ? error.message : String(error);
      if (state.conflict) els.conflictDetail.textContent = detail;
      else els.saveStatus.textContent = detail;
    } finally {
      state.reloading = false;
      renderSaveBar();
      scheduleSizeChanged();
    }
  }

  function applyHostContext(context) {
    if (!context || typeof context !== 'object') return;
    if (context.theme === 'dark' || context.theme === 'light') {
      document.documentElement.dataset.theme = context.theme;
      stageModel.setTheme(context.theme);
    }
    const styles = context.styles;
    const variables = styles && styles.variables && typeof styles.variables === 'object' ? styles.variables : null;
    if (variables) {
      for (const key of Object.keys(variables)) {
        if (key.indexOf('--') === 0) document.documentElement.style.setProperty(key, String(variables[key]));
      }
    }
    state.writeCapable = UI.isHostWritableContext(bridge.hostContext && Object.keys(bridge.hostContext).length > 0 ? bridge.hostContext : context);
    i18n.applyHostContext(context, navLike);
    renderText();
  }

  // Event wiring
  els.detailsToggle.addEventListener('click', () => {
    detailsPopover.toggle();
    if (detailsPopover.isOpen) {
      codeDrawer.close();
      state.actionMenuOpen = false;
      renderActionMenu();
    }
    renderOverlays();
  });
  els.detailsClose.addEventListener('click', () => { detailsPopover.close(); renderOverlays(); });
  els.codeToggle.addEventListener('click', () => {
    codeDrawer.toggle();
    if (codeDrawer.isOpen) {
      detailsPopover.close();
      state.actionMenuOpen = false;
      renderActionMenu();
      els.codeStatus.textContent = '';
    }
    renderOverlays();
  });
  els.codeClose.addEventListener('click', () => { codeDrawer.close(); renderOverlays(); });
  els.scrim.addEventListener('click', () => closeFloatingPanels());
  for (const tabId of ['html', 'js', 'react']) {
    els.codeTabs[tabId].addEventListener('click', () => {
      codeDrawer.setTab(tabId);
      els.codeStatus.textContent = '';
      renderCode();
    });
  }
  els.codeCopy.addEventListener('click', async () => {
    if (!state.rig) return;
    try {
      await codeDrawer.copy(codeInput());
      els.codeCopy.textContent = t('copied');
      els.codeStatus.textContent = '';
    } catch (error) {
      els.codeStatus.textContent = error && error.message ? error.message : String(error);
    }
  });

  els.actionToggle.addEventListener('click', () => {
    state.actionMenuOpen = !state.actionMenuOpen;
    renderActionMenu();
    renderOverlays();
  });
  els.outfit.addEventListener('change', () => {
    if (!player) return;
    const value = els.outfit.value === 'base' || els.outfit.value === '' ? 'base' : els.outfit.value;
    state.outfit = value;
    applyPlayerChange(() => player.selectOutfit(value));
  });

  els.weaponToggle.addEventListener('click', () => {
    if (!player || els.weaponToggle.disabled || els.weaponToggle.hidden) return;
    player.setShowWeapon(!player.showWeapon);
    renderLayerToggles();
    renderCode();
  });
  els.headgearToggle.addEventListener('click', () => {
    if (!player || els.headgearToggle.disabled || els.headgearToggle.hidden) return;
    player.setShowHeadgear(!player.showHeadgear);
    renderLayerToggles();
    renderCode();
  });
  els.vfxToggle.addEventListener('click', () => {
    if (!player || els.vfxToggle.disabled || els.vfxToggle.hidden) return;
    player.setShowVfx(!player.showVfx);
    renderLayerToggles();
  });

  els.backdropDarkroom.addEventListener('click', () => { stageModel.setMaterial('darkroom'); applyStageMaterial(); });
  els.backdropPaper.addEventListener('click', () => { stageModel.setMaterial('paper'); applyStageMaterial(); });
  els.backdropAlpha.addEventListener('click', () => { stageModel.setMaterial('alpha'); applyStageMaterial(); });
  els.zoomOut.addEventListener('click', () => applyScale(Math.max(1, (player ? player.scale : 2) - 1)));
  els.zoomIn.addEventListener('click', () => applyScale(Math.min(8, (player ? player.scale : 2) + 1)));
  els.zoomAuto.addEventListener('click', () => { if (state.rig) applyScale(computeFitScale(state.rig)); });

  els.play.addEventListener('click', () => { if (!player) return; player.toggle(); updatePlayLabel(); });
  els.prevFrame.addEventListener('click', () => { if (!player) return; applyPlayerChange(() => player.stepFrame(-1)); });
  els.step.addEventListener('click', () => { if (!player) return; applyPlayerChange(() => player.stepFrame(1)); });
  els.flip.addEventListener('click', () => { if (!player) return; player.toggleFlip(); updatePlayLabel(); });

  els.save.addEventListener('click', () => { saveDefaultOutfit(); });
  els.reloadFile.addEventListener('click', () => { reloadFileFromDisk(); });

  window.addEventListener('keydown', (event) => {
    const action = UI.resolveShortcutAction(event);
    if (!action) return;
    if (action === 'close') {
      closeFloatingPanels();
      return;
    }
    if (!player) return;
    if (action === 'play-pause') {
      if (typeof event.preventDefault === 'function') event.preventDefault();
      player.toggle();
      updatePlayLabel();
    } else if (action === 'step-prev') {
      if (typeof event.preventDefault === 'function') event.preventDefault();
      applyPlayerChange(() => player.stepFrame(-1));
    } else if (action === 'step-next') {
      if (typeof event.preventDefault === 'function') event.preventDefault();
      applyPlayerChange(() => player.stepFrame(1));
    } else if (action === 'flip') {
      player.toggleFlip();
      updatePlayLabel();
    } else if (action === 'backdrop') {
      stageModel.cycle();
      applyStageMaterial();
      scheduleSizeChanged();
    }
  });

  bridge.on('ui/notifications/tool-input', (params) => {
    const args = params.arguments && typeof params.arguments === 'object' ? params.arguments : {};
    adoptFile(args.file, 'input');
  });
  bridge.on('ui/notifications/tool-result', (params) => {
    const sc = params.structuredContent && typeof params.structuredContent === 'object' ? params.structuredContent : {};
    adoptFile(sc.file, 'result');
  });
  bridge.onHostContextChanged((context) => applyHostContext(context));
  i18n.subscribe(() => renderText());

  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(() => {
      applyStageMaterial();
      scheduleSizeChanged();
    });
    observer.observe(els.stage);
  }
  window.addEventListener('resize', () => {
    applyStageMaterial();
    scheduleSizeChanged();
  });

  applyStageMaterial();
  renderText();
  sendSizeChanged();

  const appInfo = { name: 'pxs-file-viewer', version: __PXS_VERSION__ };
  bridge.initialize(appInfo.name, appInfo.version, ['inline', 'fullscreen', 'pip']).then(() => {
    applyHostContext(bridge.hostContext || {});
    state.ready = true;
    sendSizeChanged();
    maybeLoad();
  }).catch((error) => {
    setError('Host bridge unavailable: ' + (error && error.message ? error.message : 'unknown error'));
  });

  setTimeout(() => {
    if (state.ready && !state.pendingFile && !state.loading && !state.loaded && !state.errored) {
      setError(zh() ? '未收到宿主提供的 .pxsrig 文件。' : 'Missing file: no file information was provided by the host.');
    }
  }, 1500);
})();
</script>
</body>
</html>
`, "preview-card.html": `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<title>PXS Studio</title>
<style>
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    background: transparent;
  }
  body {
    font-family: var(--font-sans);
    color: var(--ink);
    background: var(--shell);
    font-size: 12px;
    line-height: 1.45;
  }
  button, select, input { font-family: inherit; }
  button:disabled, select:disabled { cursor: not-allowed; opacity: 0.42; }
  .pxs-btn:hover:not(:disabled) { background: var(--surface-hover); border-color: var(--line-strong); }
  .pxs-btn-primary:hover:not(:disabled) { background: var(--accent-hover); border-color: var(--accent-hover); }
  .pxs-btn-primary { font-weight: 600; }
  .pxs-btn-outline:hover:not(:disabled) { border-color: var(--accent); }

  #card {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    max-width: 420px;
    margin: 0;
    background: var(--shell);
    color: var(--ink);
    border: 1px solid var(--line-strong);
    border-radius: var(--r-lg);
    overflow: hidden;
  }
  .inline-header {
    height: 36px;
    padding: 0 12px;
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
  }
  .header-left { min-width: 0; display: flex; align-items: center; gap: 8px; flex: 1 1 auto; }
  #rig-title { font-size: 13px; font-weight: 600; min-width: 0; }
  #status { font-size: 11px; color: var(--ink-2); }
  #status.error { color: var(--danger); }
  .header-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
  .header-btn { height: 26px; padding: 0 8px; font-size: 12px; font-weight: 400; white-space: nowrap; }

  .inline-stage { height: 228px; flex-shrink: 0; border-bottom: 1px solid var(--line); }
  #canvas {
    position: relative;
    z-index: 2;
    display: block;
    width: auto;
    height: auto;
    image-rendering: pixelated;
    image-rendering: crisp-edges;
  }
  .stage-tl { top: 8px; left: 8px; }
  .stage-tr { top: 8px; right: 8px; }
  .stage-bl { bottom: 8px; left: 8px; }
  .stage-br { bottom: 8px; right: 8px; padding: 0 8px; height: 28px; font-size: 11px; color: var(--float-ink); }
  .stage-transport { opacity: 0.92; transition: opacity var(--dur-btn) var(--ease); }
  .inline-stage:hover .stage-transport, .inline-stage:focus-within .stage-transport { opacity: 1; }
  .bd-swatch { width: 14px; height: 14px; border-radius: 50%; display: block; border: 1px solid var(--float-line); }
  .bd-darkroom { background: radial-gradient(circle at 35% 35%, var(--darkroom-center), var(--darkroom-edge)); }
  .bd-paper { background: radial-gradient(circle at 35% 35%, var(--paper-center), var(--paper-edge)); }
  .bd-alpha {
    background-color: var(--alpha-a);
    background-image: linear-gradient(45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(-45deg, var(--alpha-b) 25%, transparent 25%);
    background-size: 6px 6px;
  }
  .zoom-btn, .transport-btn {
    height: 24px;
    min-width: 24px;
    padding: 0 4px;
    border: 0;
    border-radius: var(--r-xs);
    background: transparent;
    color: var(--float-ink);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease);
  }
  .zoom-btn:hover, .transport-btn:hover { background: var(--surface-hover); }
  .zoom-readout { font-family: var(--font-mono); font-weight: 400; min-width: 32px; font-variant-numeric: tabular-nums; }
  #play { min-width: 44px; font-weight: 400; font-size: 11px; }
  #flip[aria-pressed="true"] { color: var(--accent); background: var(--accent-soft); }
  #frame-label { font-size: 11px; font-variant-numeric: tabular-nums; }

  .inline-controls {
    position: relative;
    padding: 8px 12px;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 8px;
    border-bottom: 1px solid var(--line);
  }
  .control-item { position: relative; display: inline-flex; align-items: center; }
  .inline-controls .picker-btn { height: 28px; padding: 0 8px; font-weight: 400; gap: 8px; }
  .action-static { cursor: default; height: 28px; color: var(--ink); }
  .action-menu {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    z-index: 30;
    width: 216px;
    max-height: 256px;
    overflow-y: auto;
    padding: 4px;
  }
  .menu-group-label { padding: 4px 8px 4px; font-size: 11px; font-weight: 600; color: var(--ink-3); }
  .menu-item {
    display: flex;
    width: 100%;
    align-items: center;
    justify-content: space-between;
    padding: 4px 8px;
    border: 0;
    border-radius: var(--r-xs);
    background: transparent;
    color: var(--ink);
    font-size: 12px;
    text-align: left;
    cursor: pointer;
    transition: background-color var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease);
  }
  .menu-item:hover { background: var(--surface-hover); }
  .menu-item[aria-selected="true"] { background: var(--accent-soft); color: var(--accent); }

  .pxs-select {
    height: 28px;
    padding: 0 8px;
    border-radius: var(--r-sm);
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
    font-size: 12px;
    cursor: pointer;
    transition: border-color var(--dur-btn) var(--ease), background-color var(--dur-btn) var(--ease);
  }
  .pxs-select:hover:not(:disabled) { border-color: var(--line-strong); background: var(--surface-hover); }

  .palette-row { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .palette-btn { height: 28px; padding: 0 6px; }

  .layer-row { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .pill-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ink-3); display: inline-block; }
  .layer-pill[aria-pressed="true"] .pill-dot { background: var(--accent); }
  .headgear-reason { flex-basis: 100%; font-size: 11px; color: var(--ink-2); }

  .inline-footer {
    position: relative;
    flex-shrink: 0;
    padding: 8px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .copilot-actions { display: flex; align-items: center; flex-wrap: nowrap; gap: 6px; min-height: 28px; }
  .copilot-actions .pxs-btn { height: 28px; flex-shrink: 0; padding: 0 9px; }
  .copilot-actions .layer-row { margin-left: auto; flex-shrink: 0; flex-wrap: nowrap; gap: 3px; }
  .copilot-actions .layer-pill { padding: 0 6px; }
  #feedback-status { font-size: 11px; color: var(--ink-2); min-width: 0; flex: 0 1 auto; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .refine-composer { position: absolute; left: 12px; right: 12px; bottom: calc(100% + 8px); z-index: 20; padding: 8px; display: flex; flex-direction: column; gap: 6px; }
  .refine-chips { display: flex; align-items: center; flex-wrap: nowrap; gap: 4px; }
  .refine-chip { height: 28px; font-size: 11px; transition: background-color var(--dur-cell) var(--ease), color var(--dur-cell) var(--ease), border-color var(--dur-cell) var(--ease); }
  .refine-input-row { display: flex; align-items: center; gap: 4px; }
  #refine-input { flex: 1 1 auto; min-width: 0; }
  #refine-input.invalid { border-color: var(--danger); }

  #overlay-scrim { position: absolute; inset: 0; z-index: 18; background: transparent; }
  .details-popover, .code-drawer {
    position: absolute;
    left: 8px;
    right: 8px;
    top: 44px;
    z-index: 20;
    display: flex;
    flex-direction: column;
    max-height: 320px;
    overflow: hidden;
  }
  .popover-head {
    min-height: 40px;
    padding: 4px 8px 4px 12px;
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
  }
  .popover-title { font-size: 14px; font-weight: 600; }
  .popover-close { width: 26px; height: 26px; padding: 0; font-size: 14px; font-weight: 400; }
  .popover-body { padding: 8px 12px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; }
  .spec-grid { margin: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 4px 12px; }
  .spec-item { display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 4px 0; border-bottom: 1px solid var(--line); }
  .spec-key { font-size: 11px; color: var(--ink-2); }
  .spec-val { font-family: var(--font-mono); font-size: 11px; font-variant-numeric: tabular-nums; color: var(--ink); overflow-wrap: anywhere; }
  .shortcuts-title { font-size: 11px; font-weight: 600; color: var(--ink-2); margin-bottom: 4px; }
  .shortcut-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 2px 0; font-size: 11px; color: var(--ink-2); }
  .kbd { font-family: var(--font-mono); color: var(--ink); background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-xs); padding: 0 4px; }

  .code-tabs { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .code-tab { height: 28px; padding: 0 8px; border: 1px solid transparent; border-radius: var(--r-sm); background: transparent; color: var(--ink-2); font-size: 12px; cursor: pointer; transition: background-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease); }
  .code-tab[aria-selected="true"] { background: var(--accent-soft); color: var(--accent); border-color: var(--accent-ring); }
  .code-meta { padding: 4px 12px 0; font-size: 11px; color: var(--ink-3); }
  #code-path { font-size: 11px; color: var(--ink-2); display: block; }
  .code-body { padding: 8px 12px; overflow-y: auto; }
  #code-snippet { display: block; max-height: 136px; overflow: auto; margin: 0; font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
  .code-foot { padding: 0 12px 8px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .rel-note { font-size: 11px; color: var(--ink-3); }
  #code-status { font-size: 11px; color: var(--ink-2); }
</style>
<style id="pxs-atelier-shared">
:root, [data-theme="dark"] {
  --canvas: #0d0f13;
  --shell: #13161c;
  --surface: #1a1e26;
  --surface-hover: #232833;
  --surface-active: #2a303d;
  --line: #ffffff14;
  --line-strong: #ffffff24;
  --ink: #eef0f4;
  --ink-2: #98a1b2;
  --ink-3: #697386;
  --accent: #e5a94c;
  --accent-hover: #f0be6e;
  --accent-soft: #e5a94c24;
  --accent-ring: #e5a94c6b;
  --on-accent: #181207;
  --ok: #5bbd82;
  --ok-soft: #5bbd8221;
  --warn: #e5a94c;
  --warn-soft: #e5a94c21;
  --danger: #e06c65;
  --danger-soft: #e06c6521;
  --float-bg: #101319c7;
  --float-line: #ffffff1c;
  --float-ink: #eef0f4;
  --darkroom-center: #222735;
  --darkroom-mid: #141720;
  --darkroom-edge: #0c0e13;
  --darkroom-horizon: #ffffff38;
  --paper-base: #ebe1cd;
  --paper-center: #f4ecdc;
  --paper-mid: #e4d6bd;
  --paper-edge: #d8c7aa;
  --paper-grid: #5c432224;
  --paper-horizon: #5c43225c;
  --alpha-a: #1a1e26;
  --alpha-b: #252a35;
  --background-100: #13161c;
  --background-200: #1a1e26;
  --background-300: #232833;
  --gray-1000: #eef0f4;
  --gray-900: #98a1b2;
  --amber-700: #e5a94c;
  --red-700: #e06c65;
  color-scheme: dark;
}
[data-theme="light"] {
  --canvas: #f6f5f2;
  --shell: #ffffff;
  --surface: #efede8;
  --surface-hover: #e6e3dc;
  --surface-active: #dcd8cf;
  --line: #14161c17;
  --line-strong: #14161c29;
  --ink: #17191f;
  --ink-2: #5c6370;
  --ink-3: #7d8492;
  --accent: #b87014;
  --accent-hover: #9c5c0c;
  --accent-soft: #b870141a;
  --accent-ring: #b870145c;
  --on-accent: #ffffff;
  --ok: #267c4b;
  --ok-soft: #267c4b1a;
  --warn: #b87014;
  --warn-soft: #b870141a;
  --danger: #c0392b;
  --danger-soft: #c0392b17;
  --float-bg: #ffffffd6;
  --float-line: #14161c1f;
  --float-ink: #17191f;
  --darkroom-center: #222735;
  --darkroom-mid: #141720;
  --darkroom-edge: #0c0e13;
  --darkroom-horizon: #ffffff38;
  --paper-base: #ebe1cd;
  --paper-center: #f4ecdc;
  --paper-mid: #e4d6bd;
  --paper-edge: #d8c7aa;
  --paper-grid: #5c432224;
  --paper-horizon: #5c43225c;
  --alpha-a: #f0eee9;
  --alpha-b: #dedad1;
  --background-100: #ffffff;
  --background-200: #efede8;
  --background-300: #e6e3dc;
  --gray-1000: #17191f;
  --gray-900: #5c6370;
  --amber-700: #b87014;
  --red-700: #c0392b;
  color-scheme: light;
}
:root {
  --font-sans: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  --r-xs: 4px;
  --r-sm: 6px;
  --r-md: 8px;
  --r-lg: 12px;
  --r-pill: 999px;
  --s-1: 4px;
  --s-2: 8px;
  --s-3: 12px;
  --s-4: 16px;
  --s-5: 20px;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --dur-fast: 110ms;
  --dur-cell: 120ms;
  --dur-btn: 140ms;
  --dur-toast: 160ms;
  --shadow-pop: 0 12px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px var(--line-strong);
  --shadow-toast: 0 8px 24px rgba(0, 0, 0, 0.35);
}
[data-theme="light"] {
  --shadow-pop: 0 12px 28px rgba(20, 22, 28, 0.14), 0 0 0 1px var(--line-strong);
}
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.pxs-mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
.pxs-truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pxs-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.pxs-stage { position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden; user-select: none; }
.pxs-stage[data-backdrop="darkroom"] { background: radial-gradient(circle at 50% 48%, var(--darkroom-center) 0%, var(--darkroom-mid) 55%, var(--darkroom-edge) 100%); }
.pxs-stage[data-backdrop="paper"] { background-color: var(--paper-base); background-image: radial-gradient(var(--paper-grid) 1px, transparent 1px), radial-gradient(circle at 50% 46%, var(--paper-center) 0%, var(--paper-mid) 72%, var(--paper-edge) 100%); background-size: 12px 12px, 100% 100%; }
.pxs-stage[data-backdrop="alpha"] { background-color: var(--alpha-a); background-image: linear-gradient(45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(-45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--alpha-b) 75%), linear-gradient(-45deg, transparent 75%, var(--alpha-b) 75%); background-size: 16px 16px; background-position: 0 0, 0 8px, 8px -8px, -8px 0; }
.pxs-ground-line { position: absolute; left: -34%; right: -34%; top: var(--pxs-ground-top, 88%); height: 1px; pointer-events: none; z-index: 1; background: linear-gradient(90deg, transparent 0%, var(--darkroom-horizon) 22%, var(--darkroom-horizon) 78%, transparent 100%); }
[data-backdrop="paper"] .pxs-ground-line { height: 0; background: none; border-top: 1px dashed var(--paper-horizon); }
[data-backdrop="alpha"] .pxs-ground-line { display: none; }
.pxs-canvas { image-rendering: pixelated; }
.pxs-float { position: absolute; z-index: 4; display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: var(--r-sm); background: var(--float-bg); border: 1px solid var(--float-line); backdrop-filter: blur(8px); color: var(--float-ink); }
.pxs-backdrop-btn { flex: 0 0 22px; width: 22px; height: 22px; padding: 0; aspect-ratio: 1; border: 0; border-radius: 50%; background: transparent; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background-color var(--dur-btn) var(--ease); }
.pxs-backdrop-btn[aria-pressed="true"] { box-shadow: inset 0 0 0 1.5px var(--accent); }
.pxs-backdrop-btn .bd-swatch { flex: 0 0 14px; width: 14px; height: 14px; aspect-ratio: 1; border-radius: 50%; }
.pxs-stage-rig-wrap { position: relative; z-index: 2; display: inline-flex; align-items: center; justify-content: center; line-height: 0; }
.pxs-swatch-dots { display: inline-flex; align-items: center; padding-left: 4px; }
.pxs-swatch-dots i { width: 8px; height: 8px; border-radius: 50%; display: block; margin-left: -4px; border: 1px solid var(--shell); }
.pxs-compass { display: inline-grid; grid-template-columns: repeat(3, 20px); grid-template-rows: repeat(3, 18px); gap: 2px; padding: 2px; border-radius: var(--r-sm); background: var(--surface); vertical-align: middle; }
.pxs-compass-cell { width: 20px; height: 18px; padding: 0; border: 0; border-radius: 3px; font-family: var(--font-mono); font-size: 8px; font-weight: 600; letter-spacing: -0.02em; color: var(--ink-2); background: transparent; display: inline-flex; align-items: center; justify-content: center; transition: background-color var(--dur-cell) var(--ease), color var(--dur-cell) var(--ease); }
.pxs-compass-cell:hover:not(:disabled) { background: var(--surface-active); color: var(--ink); }
.pxs-compass-cell[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); }
.pxs-compass-cell:disabled { opacity: 0.22; cursor: not-allowed; }
.pxs-compass-center { width: 20px; height: 18px; display: inline-flex; align-items: center; justify-content: center; }
.pxs-compass-center::after { content: ""; width: 4px; height: 4px; border-radius: 50%; background: var(--ink-3); }
.pxs-pill { display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 8px; border-radius: var(--r-pill); border: 1px solid transparent; background: var(--surface); color: var(--ink-2); font: 400 11px/1.45 var(--font-sans); cursor: pointer; transition: background-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease); }
.pxs-pill[aria-pressed="true"] { background: var(--accent-soft); color: var(--accent); border-color: var(--accent-ring); }
.pxs-btn { display: inline-flex; align-items: center; justify-content: center; gap: 4px; height: 30px; padding: 0 12px; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--surface); color: var(--ink); font: 500 12px/1.45 var(--font-sans); cursor: pointer; transition: background-color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease); }
.pxs-btn:hover:not(:disabled) { background: var(--surface-hover); border-color: var(--line-strong); }
.pxs-btn-primary { background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600; }
.pxs-btn-primary:hover:not(:disabled) { background: var(--accent-hover); border-color: var(--accent-hover); }
.pxs-btn-outline { background: var(--accent-soft); border-color: var(--accent-ring); color: var(--accent); }
.pxs-btn-ghost { background: transparent; border-color: transparent; color: var(--ink-2); }
.pxs-btn:disabled, .pxs-pill:disabled { opacity: 0.42; cursor: not-allowed; }
.pxs-popover { background: var(--shell); color: var(--ink); border-radius: var(--r-lg); box-shadow: var(--shadow-pop); border: 1px solid var(--line-strong); }
.pxs-code-block { background: var(--canvas); color: var(--ink); border: 1px solid var(--line); border-radius: var(--r-md); padding: 12px; font: 400 11.5px/1.55 var(--font-mono); font-variant-numeric: tabular-nums; white-space: pre-wrap; word-break: break-word; overflow-x: auto; }
.pxs-refine-input { height: 30px; padding: 0 8px; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--shell); color: var(--ink); font: 400 12px/1.45 var(--font-sans); }
.pxs-refine-input::placeholder { color: var(--ink-3); }
.pxs-conflict-banner { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px; background: var(--danger-soft); border-top: 1px solid var(--danger); color: var(--ink); font: 400 12px/1.45 var(--font-sans); }
.pxs-toast { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); background: var(--ink); color: var(--canvas); border-radius: var(--r-pill); padding: 8px 12px; box-shadow: var(--shadow-toast); pointer-events: none; font: 500 12px/1.45 var(--font-sans); transition: opacity var(--dur-toast) var(--ease), transform var(--dur-toast) var(--ease); }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}
</style>
</head>
<body>
<main id="card">
  <header class="inline-header">
    <div class="header-left">
      <strong id="rig-title" class="pxs-truncate" translate="no">PXS Rig</strong>
      <span id="status" role="status" aria-live="polite"></span>
    </div>
    <div class="header-actions">
      <button id="details-toggle" type="button" class="pxs-btn pxs-btn-ghost header-btn" aria-expanded="false" aria-controls="details-popover">ⓘ Details</button>
      <button id="code-toggle" type="button" class="pxs-btn header-btn" aria-expanded="false" aria-controls="code-drawer">Get Code</button>
    </div>
  </header>

  <div id="stage" class="pxs-stage inline-stage" data-backdrop="darkroom">
    <div id="stage-rig-wrap" class="pxs-stage-rig-wrap">
      <canvas id="canvas" class="pxs-canvas" width="128" height="160" aria-label="PXS-Rig character canvas"></canvas>
      <div class="pxs-ground-line" aria-hidden="true"></div>
    </div>
    <div id="backdrop-group" class="pxs-float stage-tl" role="group">
      <button id="backdrop-darkroom" type="button" class="pxs-backdrop-btn" data-material="darkroom" aria-pressed="true" title="Darkroom"><span class="bd-swatch bd-darkroom" aria-hidden="true"></span></button>
      <button id="backdrop-paper" type="button" class="pxs-backdrop-btn" data-material="paper" aria-pressed="false" title="Warm paper"><span class="bd-swatch bd-paper" aria-hidden="true"></span></button>
      <button id="backdrop-alpha" type="button" class="pxs-backdrop-btn" data-material="alpha" aria-pressed="false" title="Alpha grid"><span class="bd-swatch bd-alpha" aria-hidden="true"></span></button>
    </div>
    <div id="zoom-group" class="pxs-float stage-tr" role="group" aria-label="Zoom">
      <button id="zoom-out" type="button" class="zoom-btn" aria-label="Zoom out">−</button>
      <button id="zoom-auto" type="button" class="zoom-btn zoom-readout" title="Auto fit"><span id="zoom-label" class="pxs-mono">2×</span></button>
      <button id="zoom-in" type="button" class="zoom-btn" aria-label="Zoom in">+</button>
    </div>
    <div class="pxs-float stage-bl stage-transport" role="group" aria-label="Playback">
      <button id="prev-frame" type="button" class="transport-btn" title="←">←</button>
      <button id="play" type="button" class="transport-btn" aria-label="Pause">Pause</button>
      <button id="step" type="button" class="transport-btn" title="→">→</button>
      <button id="flip" type="button" class="transport-btn" aria-pressed="false">⇋</button>
    </div>
    <div class="pxs-float stage-br stage-transport">
      <span id="frame-label" class="pxs-mono" translate="no">Frame 1 / 4</span>
    </div>
  </div>

  <div id="controls" class="inline-controls">
    <div id="motion-group" class="control-item">
      <button id="action-toggle" type="button" class="pxs-btn picker-btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="action-menu">Idle</button>
      <span id="action-static" class="pxs-pill action-static" translate="no" hidden></span>
      <div id="action-menu" class="pxs-popover action-menu" role="listbox" hidden></div>
    </div>

    <div id="direction-group" class="control-item" hidden>
      <div id="compass" class="pxs-compass" role="group"></div>
    </div>

    <div id="palette-group" class="palette-row" role="group"></div>

    <div id="outfit-group" class="control-item" hidden>
      <select id="outfit" class="pxs-select" aria-label="Outfit"></select>
    </div>

  </div>

  <footer class="inline-footer">
    <div id="refine-composer" class="pxs-popover refine-composer" hidden>
      <div id="refine-tags" class="refine-chips" role="group">
        <button id="refine-tag-silhouette" type="button" class="pxs-pill refine-chip" data-tag="silhouette" aria-pressed="false">Silhouette</button>
        <button id="refine-tag-motion" type="button" class="pxs-pill refine-chip" data-tag="motion" aria-pressed="false">Motion</button>
        <button id="refine-tag-colors" type="button" class="pxs-pill refine-chip" data-tag="colors" aria-pressed="false">Colors</button>
        <button id="refine-tag-outfit" type="button" class="pxs-pill refine-chip" data-tag="outfit" aria-pressed="false">Outfit</button>
      </div>
      <div class="refine-input-row">
        <input id="refine-input" type="text" class="pxs-refine-input" autocomplete="off" placeholder="Describe what to adjust…" />
        <button id="refine-send" type="button" class="pxs-btn pxs-btn-primary">Send</button>
        <button id="refine-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button>
      </div>
    </div>
    <div class="copilot-actions">
      <button id="use-in-project" type="button" class="pxs-btn pxs-btn-primary">Use in Project</button>
      <button id="refine-toggle" type="button" class="pxs-btn" aria-expanded="false" aria-controls="refine-composer">Refine…</button>
      <span id="feedback-status" role="status" aria-live="polite"></span>
      <div id="layer-group" class="layer-row">
        <button id="weapon-toggle" type="button" class="pxs-pill layer-pill" aria-pressed="false" hidden><span class="pill-dot" aria-hidden="true"></span><span id="weapon-label">Weapon</span></button>
        <button id="headgear-toggle" type="button" class="pxs-pill layer-pill" aria-pressed="false" title="" hidden><span class="pill-dot" aria-hidden="true"></span><span id="headgear-label">Headgear</span></button>
        <button id="vfx-toggle" type="button" class="pxs-pill layer-pill" aria-pressed="false" title="" hidden><span class="pill-dot" aria-hidden="true"></span><span id="vfx-label">VFX</span></button>
      </div>
      <span id="headgear-reason" class="headgear-reason" hidden></span>
    </div>
  </footer>

  <div id="overlay-scrim" hidden></div>

  <div id="details-popover" class="pxs-popover details-popover" role="dialog" aria-labelledby="details-title" hidden>
    <div class="popover-head">
      <strong id="details-title" class="popover-title">Specs</strong>
      <button id="details-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button>
    </div>
    <div class="popover-body">
      <dl id="details-specs" class="spec-grid"></dl>
      <div id="details-shortcuts"></div>
    </div>
  </div>

  <div id="code-drawer" class="pxs-popover code-drawer" role="dialog" aria-label="Get Code" hidden>
    <div class="popover-head">
      <div id="code-tabs" class="code-tabs" role="tablist">
        <button id="code-tab-html" type="button" class="code-tab" role="tab" data-code-tab="html" aria-selected="true">HTML &lt;pxs-rig&gt;</button>
        <button id="code-tab-js" type="button" class="code-tab" role="tab" data-code-tab="js" aria-selected="false">JavaScript</button>
        <button id="code-tab-react" type="button" class="code-tab" role="tab" data-code-tab="react" aria-selected="false">React</button>
      </div>
      <button id="code-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button>
    </div>
    <div class="code-meta"><span id="code-path" class="pxs-truncate" translate="no"></span></div>
    <div class="code-body"><code id="code-snippet" class="pxs-code-block" translate="no"></code></div>
    <div class="code-foot">
      <span id="code-status" role="status" aria-live="polite"></span>
      <button id="code-copy" type="button" class="pxs-btn" style="height:26px;padding:0 8px">Copy</button>
    </div>
  </div>
</main>
<script>
var PXSStudioUI=(()=>{var J=Object.defineProperty;var Mt=Object.getOwnPropertyDescriptor;var Ct=Object.getOwnPropertyNames;var Nt=Object.prototype.hasOwnProperty;var At=(e,t,n)=>t in e?J(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n;var Ot=(e,t)=>{for(var n in t)J(e,n,{get:t[n],enumerable:!0})},Et=(e,t,n,r)=>{if(t&&typeof t=="object"||typeof t=="function")for(let i of Ct(t))!Nt.call(e,i)&&i!==n&&J(e,i,{get:()=>t[i],enumerable:!(r=Mt(t,i))||r.enumerable});return e};var Ft=e=>Et(J({},"__esModule",{value:!0}),e);var d=(e,t,n)=>At(e,typeof t!="symbol"?t+"":t,n);var kn={};Ot(kn,{ACTION_CATEGORY:()=>at,BRIDGE_PROTOCOL_VERSION:()=>je,CATEGORY_ORDER:()=>ce,CODE_TABS:()=>gt,COMPASS_SLOTS:()=>it,DARK_TOKENS:()=>ze,DEFAULT_FALLBACK_SWATCHES:()=>le,DEFAULT_LOCALE:()=>we,DEFAULT_LUT:()=>w,DICTIONARIES:()=>ve,DIRECTION_ORDER:()=>ie,HOST_CONTEXT_CHANGED_METHOD:()=>Q,ICON_PATHS:()=>Z,JsonRpcBridge:()=>ee,LIGHT_TOKENS:()=>$e,MAX_FRAME_COUNT:()=>Pn,MAX_FRAME_DIMENSION:()=>Tn,MAX_STRIP_PIXELS:()=>Dn,MAX_VIEWPORT_DIMENSION:()=>_n,PALETTE_KEYS:()=>se,REFINE_TAGS:()=>pe,RESOURCES_EXTENSION:()=>Ue,RigPlayer:()=>Re,SHARED_TOKENS_CSS:()=>Pt,STAGE_LABEL_KEYS:()=>tn,STAGE_MATERIALS:()=>ae,STAGE_SHORTCUT_KEY:()=>nn,SUPPORTED_LOCALES:()=>$t,UI_MESSAGE_METHOD:()=>te,actionDisplayName:()=>G,actionHasVfx:()=>ue,actionNames:()=>F,advancePlayback:()=>qe,applyStageToElement:()=>an,availablePaletteKeys:()=>Ee,buildCapabilityGating:()=>mn,buildCodeSnippets:()=>de,buildCompassModel:()=>Le,buildDetailsModel:()=>yn,buildDetailsSpecs:()=>kt,buildFramePlan:()=>_,buildHeadgearGate:()=>ft,buildIntegrationSnippet:()=>Ne,buildMotionModel:()=>ut,buildOutfitGate:()=>pt,buildRefineMessage:()=>Pe,buildRelativeRigPath:()=>xt,buildRigSourceRef:()=>fe,buildShortcutHints:()=>wt,buildUserMessagePayload:()=>ne,canSendChatMessage:()=>Ht,categoryForAction:()=>lt,computeDrawGeometry:()=>Ze,computeShoeSoleBaseline:()=>on,computeThumbnailFit:()=>mt,computeViewport:()=>X,createBridge:()=>Bt,createCodeDrawer:()=>bn,createDetailsPopover:()=>xn,createI18n:()=>Gt,createRefineComposer:()=>wn,createStageModel:()=>rn,decodeBase64:()=>Me,decodeBase64Text:()=>Yt,decodeIndices:()=>Y,decodeVfxAsset:()=>en,defaultScaleForViewport:()=>Je,defaultStageMaterial:()=>Ae,directionKeys:()=>z,documentCanvasFactory:()=>oe,extractPaletteSwatchCss:()=>dn,extractPaletteSwatches:()=>rt,formatByteSize:()=>vt,frameIndexAt:()=>Ye,groupActions:()=>ct,iconSvg:()=>_t,isBuiltinRigSource:()=>yt,isHostWritableContext:()=>Ke,isRecord:()=>y,isRefineTagId:()=>_e,isStageMaterial:()=>Oe,isTextInputTarget:()=>et,markUntranslated:()=>Xt,nextStageMaterial:()=>Qe,outfitDisplayName:()=>Se,paletteDisplayName:()=>Kt,pickSalientIndices:()=>nt,renderCompassHtml:()=>pn,renderFramePlan:()=>q,renderRigThumbnailCanvas:()=>ht,renderRigThumbnailDataUrl:()=>hn,resolveLocale:()=>ke,resolveLocaleFromContext:()=>xe,resolveOutfit:()=>Xe,resolveShortcutAction:()=>sn,resolveView:()=>j,rgbToCss:()=>tt,rgbToHex:()=>un,rigDisplayTitle:()=>Wt,rigHasAnyVfx:()=>st,sanitizeIdentifier:()=>v,selectCompassDirection:()=>fn,selectPalette:()=>E,translate:()=>f,vfxRefsForFrame:()=>Ge});function y(e){return e!==null&&typeof e=="object"&&!Array.isArray(e)}var $e={canvas:"#f6f5f2",shell:"#ffffff",surface:"#efede8","surface-hover":"#e6e3dc","surface-active":"#dcd8cf",line:"#14161c17","line-strong":"#14161c29",ink:"#17191f","ink-2":"#5c6370","ink-3":"#7d8492",accent:"#b87014","accent-hover":"#9c5c0c","accent-soft":"#b870141a","accent-ring":"#b870145c","on-accent":"#ffffff",ok:"#267c4b","ok-soft":"#267c4b1a",warn:"#b87014","warn-soft":"#b870141a",danger:"#c0392b","danger-soft":"#c0392b17","float-bg":"#ffffffd6","float-line":"#14161c1f","float-ink":"#17191f","darkroom-center":"#222735","darkroom-mid":"#141720","darkroom-edge":"#0c0e13","darkroom-horizon":"#ffffff38","paper-base":"#ebe1cd","paper-center":"#f4ecdc","paper-mid":"#e4d6bd","paper-edge":"#d8c7aa","paper-grid":"#5c432224","paper-horizon":"#5c43225c","alpha-a":"#f0eee9","alpha-b":"#dedad1","background-100":"#ffffff","background-200":"#efede8","background-300":"#e6e3dc","gray-1000":"#17191f","gray-900":"#5c6370","amber-700":"#b87014","red-700":"#c0392b"},ze={canvas:"#0d0f13",shell:"#13161c",surface:"#1a1e26","surface-hover":"#232833","surface-active":"#2a303d",line:"#ffffff14","line-strong":"#ffffff24",ink:"#eef0f4","ink-2":"#98a1b2","ink-3":"#697386",accent:"#e5a94c","accent-hover":"#f0be6e","accent-soft":"#e5a94c24","accent-ring":"#e5a94c6b","on-accent":"#181207",ok:"#5bbd82","ok-soft":"#5bbd8221",warn:"#e5a94c","warn-soft":"#e5a94c21",danger:"#e06c65","danger-soft":"#e06c6521","float-bg":"#101319c7","float-line":"#ffffff1c","float-ink":"#eef0f4","darkroom-center":"#222735","darkroom-mid":"#141720","darkroom-edge":"#0c0e13","darkroom-horizon":"#ffffff38","paper-base":"#ebe1cd","paper-center":"#f4ecdc","paper-mid":"#e4d6bd","paper-edge":"#d8c7aa","paper-grid":"#5c432224","paper-horizon":"#5c43225c","alpha-a":"#1a1e26","alpha-b":"#252a35","background-100":"#13161c","background-200":"#1a1e26","background-300":"#232833","gray-1000":"#eef0f4","gray-900":"#98a1b2","amber-700":"#e5a94c","red-700":"#e06c65"},Lt='ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',Tt="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";function Be(e,t,n=""){let r=Object.entries(t).map(([i,o])=>\`  --\${i}: \${o};\`);return\`\${e} {
\${r.join(\`
\`)}\${n?\`
\${n}\`:""}
}\`}var Dt=[\`  --font-sans: \${Lt};\`,\`  --font-mono: \${Tt};\`,"  --r-xs: 4px;","  --r-sm: 6px;","  --r-md: 8px;","  --r-lg: 12px;","  --r-pill: 999px;","  --s-1: 4px;","  --s-2: 8px;","  --s-3: 12px;","  --s-4: 16px;","  --s-5: 20px;","  --ease: cubic-bezier(0.22, 1, 0.36, 1);","  --dur-fast: 110ms;","  --dur-cell: 120ms;","  --dur-btn: 140ms;","  --dur-toast: 160ms;"].join(\`
\`),Pt=[Be(':root, [data-theme="dark"]',ze,"  color-scheme: dark;"),Be('[data-theme="light"]',$e,"  color-scheme: light;"),\`:root {
\${Dt}
  --shadow-pop: 0 12px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px var(--line-strong);
  --shadow-toast: 0 8px 24px rgba(0, 0, 0, 0.35);
}
[data-theme="light"] {
  --shadow-pop: 0 12px 28px rgba(20, 22, 28, 0.14), 0 0 0 1px var(--line-strong);
}\`,":focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }",".pxs-mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }",".pxs-truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",".pxs-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }",".pxs-stage { position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden; user-select: none; }",'.pxs-stage[data-backdrop="darkroom"] { background: radial-gradient(circle at 50% 48%, var(--darkroom-center) 0%, var(--darkroom-mid) 55%, var(--darkroom-edge) 100%); }','.pxs-stage[data-backdrop="paper"] { background-color: var(--paper-base); background-image: radial-gradient(var(--paper-grid) 1px, transparent 1px), radial-gradient(circle at 50% 46%, var(--paper-center) 0%, var(--paper-mid) 72%, var(--paper-edge) 100%); background-size: 12px 12px, 100% 100%; }','.pxs-stage[data-backdrop="alpha"] { background-color: var(--alpha-a); background-image: linear-gradient(45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(-45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--alpha-b) 75%), linear-gradient(-45deg, transparent 75%, var(--alpha-b) 75%); background-size: 16px 16px; background-position: 0 0, 0 8px, 8px -8px, -8px 0; }',".pxs-ground-line { position: absolute; left: -34%; right: -34%; top: var(--pxs-ground-top, 88%); height: 1px; pointer-events: none; z-index: 1; background: linear-gradient(90deg, transparent 0%, var(--darkroom-horizon) 22%, var(--darkroom-horizon) 78%, transparent 100%); }",'[data-backdrop="paper"] .pxs-ground-line { height: 0; background: none; border-top: 1px dashed var(--paper-horizon); }','[data-backdrop="alpha"] .pxs-ground-line { display: none; }',".pxs-canvas { image-rendering: pixelated; }",".pxs-float { position: absolute; z-index: 4; display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: var(--r-sm); background: var(--float-bg); border: 1px solid var(--float-line); backdrop-filter: blur(8px); color: var(--float-ink); }",".pxs-backdrop-btn { flex: 0 0 22px; width: 22px; height: 22px; padding: 0; aspect-ratio: 1; border: 0; border-radius: 50%; background: transparent; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background-color var(--dur-btn) var(--ease); }",'.pxs-backdrop-btn[aria-pressed="true"] { box-shadow: inset 0 0 0 1.5px var(--accent); }',".pxs-backdrop-btn .bd-swatch { flex: 0 0 14px; width: 14px; height: 14px; aspect-ratio: 1; border-radius: 50%; }",".pxs-stage-rig-wrap { position: relative; z-index: 2; display: inline-flex; align-items: center; justify-content: center; line-height: 0; }",".pxs-swatch-dots { display: inline-flex; align-items: center; padding-left: 4px; }",".pxs-swatch-dots i { width: 8px; height: 8px; border-radius: 50%; display: block; margin-left: -4px; border: 1px solid var(--shell); }",".pxs-compass { display: inline-grid; grid-template-columns: repeat(3, 20px); grid-template-rows: repeat(3, 18px); gap: 2px; padding: 2px; border-radius: var(--r-sm); background: var(--surface); vertical-align: middle; }",".pxs-compass-cell { width: 20px; height: 18px; padding: 0; border: 0; border-radius: 3px; font-family: var(--font-mono); font-size: 8px; font-weight: 600; letter-spacing: -0.02em; color: var(--ink-2); background: transparent; display: inline-flex; align-items: center; justify-content: center; transition: background-color var(--dur-cell) var(--ease), color var(--dur-cell) var(--ease); }",".pxs-compass-cell:hover:not(:disabled) { background: var(--surface-active); color: var(--ink); }",'.pxs-compass-cell[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); }',".pxs-compass-cell:disabled { opacity: 0.22; cursor: not-allowed; }",".pxs-compass-center { width: 20px; height: 18px; display: inline-flex; align-items: center; justify-content: center; }",'.pxs-compass-center::after { content: ""; width: 4px; height: 4px; border-radius: 50%; background: var(--ink-3); }',".pxs-pill { display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 8px; border-radius: var(--r-pill); border: 1px solid transparent; background: var(--surface); color: var(--ink-2); font: 400 11px/1.45 var(--font-sans); cursor: pointer; transition: background-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease); }",'.pxs-pill[aria-pressed="true"] { background: var(--accent-soft); color: var(--accent); border-color: var(--accent-ring); }',".pxs-btn { display: inline-flex; align-items: center; justify-content: center; gap: 4px; height: 30px; padding: 0 12px; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--surface); color: var(--ink); font: 500 12px/1.45 var(--font-sans); cursor: pointer; transition: background-color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease); }",".pxs-btn:hover:not(:disabled) { background: var(--surface-hover); border-color: var(--line-strong); }",".pxs-btn-primary { background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600; }",".pxs-btn-primary:hover:not(:disabled) { background: var(--accent-hover); border-color: var(--accent-hover); }",".pxs-btn-outline { background: var(--accent-soft); border-color: var(--accent-ring); color: var(--accent); }",".pxs-btn-ghost { background: transparent; border-color: transparent; color: var(--ink-2); }",".pxs-btn:disabled, .pxs-pill:disabled { opacity: 0.42; cursor: not-allowed; }",".pxs-popover { background: var(--shell); color: var(--ink); border-radius: var(--r-lg); box-shadow: var(--shadow-pop); border: 1px solid var(--line-strong); }",".pxs-code-block { background: var(--canvas); color: var(--ink); border: 1px solid var(--line); border-radius: var(--r-md); padding: 12px; font: 400 11.5px/1.55 var(--font-mono); font-variant-numeric: tabular-nums; white-space: pre-wrap; word-break: break-word; overflow-x: auto; }",".pxs-refine-input { height: 30px; padding: 0 8px; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--shell); color: var(--ink); font: 400 12px/1.45 var(--font-sans); }",".pxs-refine-input::placeholder { color: var(--ink-3); }",".pxs-conflict-banner { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px; background: var(--danger-soft); border-top: 1px solid var(--danger); color: var(--ink); font: 400 12px/1.45 var(--font-sans); }",".pxs-toast { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); background: var(--ink); color: var(--canvas); border-radius: var(--r-pill); padding: 8px 12px; box-shadow: var(--shadow-toast); pointer-events: none; font: 500 12px/1.45 var(--font-sans); transition: opacity var(--dur-toast) var(--ease), transform var(--dur-toast) var(--ease); }",\`@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}\`].join(\`
\`);var Z={play:'<polygon points="5 3 13 8 5 13 5 3" fill="currentColor" stroke="none"></polygon>',pause:'<rect x="4" y="3" width="3" height="10" rx="0.5" fill="currentColor" stroke="none"></rect><rect x="9" y="3" width="3" height="10" rx="0.5" fill="currentColor" stroke="none"></rect>',prev:'<polyline points="10 3 5 8 10 13"></polyline>',next:'<polyline points="6 3 11 8 6 13"></polyline>',flip:'<polyline points="6 4 2 8 6 12"></polyline><line x1="8" y1="2.5" x2="8" y2="13.5"></line><polyline points="10 4 14 8 10 12"></polyline>',info:'<circle cx="8" cy="8" r="6"></circle><line x1="8" y1="7.2" x2="8" y2="11"></line><circle cx="8" cy="4.9" r="0.6" fill="currentColor" stroke="none"></circle>',code:'<polyline points="5.5 5 2 8 5.5 11"></polyline><polyline points="10.5 5 14 8 10.5 11"></polyline><line x1="9" y1="3.5" x2="7" y2="12.5"></line>',refresh:'<path d="M13 8a5 5 0 1 1-1.3-3.4"></path><polyline points="13 2.5 13 5.5 10 5.5"></polyline>',chevronDown:'<polyline points="4 6 8 10 12 6"></polyline>',chevronRight:'<polyline points="6 4 10 8 6 12"></polyline>',x:'<line x1="4" y1="4" x2="12" y2="12"></line><line x1="12" y1="4" x2="4" y2="12"></line>',copy:'<rect x="5" y="5" width="8" height="8" rx="1.5"></rect><path d="M3 10.5V4a1 1 0 0 1 1-1h6.5"></path>',check:'<polyline points="3.5 8.5 6.5 11.5 12.5 4.5"></polyline>',alert:'<path d="M8 2.2 14 13H2L8 2.2Z"></path><line x1="8" y1="6.4" x2="8" y2="9.4"></line><circle cx="8" cy="11.3" r="0.55" fill="currentColor" stroke="none"></circle>',send:'<line x1="13.5" y1="2.5" x2="7" y2="9"></line><polygon points="13.5 2.5 9.2 13.5 7 9 2.5 6.8 13.5 2.5"></polygon>',sun:'<circle cx="8" cy="8" r="3"></circle><line x1="8" y1="1.8" x2="8" y2="3.2"></line><line x1="8" y1="12.8" x2="8" y2="14.2"></line><line x1="1.8" y1="8" x2="3.2" y2="8"></line><line x1="12.8" y1="8" x2="14.2" y2="8"></line>',moon:'<path d="M12.5 9.8A5.2 5.2 0 1 1 6.2 3.5a4.1 4.1 0 0 0 6.3 6.3Z"></path>',box:'<path d="M8 2 13.5 5v6L8 14 2.5 11V5L8 2Z"></path><polyline points="2.5 5 8 8 13.5 5"></polyline><line x1="8" y1="8" x2="8" y2="14"></line>'};function _t(e,t={}){let n=typeof t.size=="number"&&t.size>0?t.size:16,r=t.className?\` class="\${t.className}"\`:"",i=Object.prototype.hasOwnProperty.call(Z,e)?Z[e]:Z.box;return\`<svg\${r} width="\${n}" height="\${n}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">\${i}</svg>\`}var je="2026-01-26",te="ui/message",Q="ui/notifications/host-context-changed",Ue="com.google.antigravity/resources";function ne(e){return{role:"user",content:[{type:"text",text:String(e)}]}}function v(e,t=64){let n=String(e??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim();return n.length>t?n.slice(0,Math.max(1,t-3))+"...":n}function Ht(e,t){if(!y(e))return!1;let n=e.message;return y(n)&&t!=="global"}function Ke(e){if(!y(e))return!1;let t=e[Ue];return y(t)&&!!t.write}var ee=class{constructor(t={}){d(this,"pending",new Map);d(this,"handlers",new Map);d(this,"win");d(this,"postFn");d(this,"timeoutMs");d(this,"setTimer");d(this,"clearTimer");d(this,"seq",0);d(this,"closed",!1);d(this,"hostCapabilities",{});d(this,"hostContext",{});d(this,"hostWritable",!1);d(this,"onMessageBound");this.win=t.window!==void 0?t.window:typeof window<"u"?window:null,this.postFn=t.postMessage,this.timeoutMs=typeof t.timeoutMs=="number"&&t.timeoutMs>0?t.timeoutMs:15e3;let n=typeof setTimeout=="function"?setTimeout:void 0,r=typeof clearTimeout=="function"?clearTimeout:void 0;this.setTimer=t.setTimer||(n?(o,a)=>n(o,a):()=>{});let i=r?o=>r(o):()=>{};this.clearTimer=t.clearTimer||i,this.onMessageBound=o=>this.handleIncoming(o&&o.data),this.win&&typeof this.win.addEventListener=="function"&&this.win.addEventListener("message",this.onMessageBound)}post(t){if(this.postFn){this.postFn(t);return}this.win?.parent&&typeof this.win.parent.postMessage=="function"&&this.win.parent.postMessage(t,"*")}handleIncoming(t){if(!y(t)||t.jsonrpc!=="2.0")return;let n=typeof t.id=="string"||typeof t.id=="number"||t.id===null?t.id:void 0;if(n!=null&&this.pending.has(n)){let r=this.pending.get(n);this.pending.delete(n),r.timer!==void 0&&this.clearTimer(r.timer),y(t.error)?r.reject(new Error(String(t.error.message||"Host error"))):r.resolve(t.result);return}if(typeof t.method=="string"&&t.method.length>0){let r=y(t.params)?t.params:{};t.method===Q&&this.adoptHostContext(r);let i=t.method===Q?{...this.hostContext}:r,o=this.handlers.get(t.method);if(o)for(let s of[...o])s(i);let a=this.handlers.get("*");if(a)for(let s of[...a])s({method:t.method,params:i})}}adoptHostContext(t){this.hostContext={...this.hostContext,...t},typeof t.theme=="string"&&typeof document<"u"&&document.documentElement&&(document.documentElement.dataset.theme=t.theme),this.hostWritable=Ke(this.hostContext)}request(t,n,r){if(this.closed)return Promise.reject(new Error("Bridge is closed"));let i=++this.seq;return new Promise((o,a)=>{let s=typeof r=="number"&&r>0?r:this.timeoutMs,l=this.setTimer(()=>{this.pending.has(i)&&(this.pending.delete(i),a(new Error(\`Host request timed out: \${t}\`)))},s);this.pending.set(i,{resolve:u=>o(u),reject:a,timer:l});let c={jsonrpc:"2.0",id:i,method:t};n!==void 0&&(c.params=n),this.post(c)})}notify(t,n){if(this.closed)return;let r={jsonrpc:"2.0",method:t};n!==void 0&&(r.params=n),this.post(r)}on(t,n){let r=this.handlers.get(t);return r||(r=new Set,this.handlers.set(t,r)),r.add(n),()=>{r.delete(n)}}onHostContextChanged(t){return this.on(Q,n=>t(n))}async initialize(t,n,r){let i=await this.request("ui/initialize",{protocolVersion:je,appInfo:{name:t,version:n},appCapabilities:{availableDisplayModes:r||["inline","fullscreen","pip"]}}),o=y(i)?i:{};return y(o.hostCapabilities)&&(this.hostCapabilities=o.hostCapabilities),y(o.hostContext)&&this.adoptHostContext(o.hostContext),this.notify("ui/notifications/initialized",{}),i}sendMessage(t){return this.request(te,ne(t))}sendSizeChanged(t,n){this.notify("ui/notifications/size-changed",{width:Math.max(1,Math.ceil(t)||360),height:Math.max(1,Math.ceil(n)||240)})}pendingCount(){return this.pending.size}close(){if(!this.closed){this.closed=!0,this.win&&typeof this.win.removeEventListener=="function"&&this.win.removeEventListener("message",this.onMessageBound);for(let[,t]of this.pending)t.timer!==void 0&&this.clearTimer(t.timer),t.reject(new Error("Bridge closed"));this.pending.clear(),this.handlers.clear()}}};function Bt(e){return new ee(e)}var $t=["zh-CN","en-US"],we="en-US";function ke(e,t){let n=t!==void 0?t:typeof navigator<"u"?navigator:void 0,r=[e];n&&(Array.isArray(n.languages)&&n.languages.length>0&&r.push(n.languages[0]),r.push(n.language));for(let i of r){if(typeof i!="string")continue;let o=i.trim();if(o)return/^zh/i.test(o)?"zh-CN":"en-US"}return we}function xe(e,t){let n=y(e)?e:{};return ke(n.locale,t)}var Ve={useInProject:"Use in Project",refine:"Refine…",getCode:"Get Code",details:"Details",send:"Send",cancel:"Cancel",copy:"Copy",copied:"Copied",close:"Close",play:"Play",pause:"Pause",prevFrame:"Previous frame",nextFrame:"Next frame",flip:"Flip horizontal",zoomOut:"Zoom out",zoomIn:"Zoom in",zoomAuto:"Auto fit",backdrop:"Backdrop",bdDarkroom:"Darkroom backdrop",bdPaper:"Warm paper backdrop",bdAlpha:"Alpha grid backdrop",motion:"Motion",direction:"Direction",palette:"Palette",outfit:"Outfit",baseOutfit:"Base body",layers:"Layers",weapon:"Weapon",headgear:"Headgear",vfx:"VFX",vfxHintOn:"VFX overlay enabled",vfxHintIdle:"Visible on run, skid, roll, exhaust, attack, cast",fullHeadHint:"Full-head outfit covers standard headgear slot",frameOf:"Frame {i} / {n}",defaultOutfitClean:"Matches saved default outfit",dirtyOutfitLabel:"Unsaved default outfit change",baseBodyCannotSave:"Base body cannot be saved as default",readOnlySaveHint:"Host is read-only — cannot save",timelineLabel:"Frame timeline",frameLabel:"Frame {n}",saveDefaultOutfit:"Save as Default Outfit",saving:"Saving…",savedDefaultOutfit:"Saved as default outfit",conflictTitle:"File changed on disk since you opened it.",reloadFile:"Reload File",conflictReloaded:"Reloaded latest file from disk",emptyTitle:"No project characters yet",emptyDesc:"Ask the agent to generate a character, or browse a Starter Demo to test playback right away.",emptyCta:"Open Starter Demo",refinePlaceholder:"Describe what to adjust…",chipSilhouette:"Silhouette",chipMotion:"Motion",chipColors:"Colors",chipOutfit:"Outfit",catLocomotion:"Locomotion",catCombat:"Combat",catDefense:"Defense",catReaction:"Reaction",catOther:"Other",palOriginal:"Original",palEmber:"Ember",palFrost:"Frost",palForest:"Forest",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"Relative path from workspace",builtinCodeNote:"Built-in demo (not a workspace file)",specTitle:"Specs",specId:"ID",specProfile:"Profile",specCell:"Cell",specViewport:"Viewport",specActions:"Actions",specOutfits:"Outfits",specFrameDuration:"Frame Duration",specSchema:"Format",specSize:"File Size",specPath:"Path",shortcutsTitle:"Shortcuts",kbSpace:"Play / Pause",kbArrows:"Step frames",kbFlip:"Flip",kbBg:"Backdrop",kbEsc:"Close panel",kbEnter:"Send note",yourProject:"Your Project",starterDemos:"Starter Demos",refresh:"Refresh list",switchChar:"Switch character",switchAction:"Switch motion",projectRigs:"Project Rigs",library:"Library",open1to1:"Inspect 1:1"},zt={useInProject:"集成到项目",refine:"微调…",getCode:"获取代码",details:"详情",send:"发送",cancel:"取消",copy:"复制",copied:"已复制",close:"关闭",play:"播放",pause:"暂停",prevFrame:"上一帧",nextFrame:"下一帧",flip:"水平翻转",zoomOut:"缩小",zoomIn:"放大",zoomAuto:"自适应",backdrop:"背景",bdDarkroom:"暗房背景",bdPaper:"暖纸草稿背景",bdAlpha:"透明棋盘格",motion:"动作",direction:"方向",palette:"配色",outfit:"装扮",baseOutfit:"基础素体",layers:"图层",weapon:"武器",headgear:"头饰",vfx:"特效",vfxHintOn:"已开启特效叠加",vfxHintIdle:"在奔跑、急停、翻滚、力竭、攻击、施法动作中生效",fullHeadHint:"当前为全头盔装扮，会覆盖常规头饰槽位",frameOf:"帧 {i} / {n}",defaultOutfitClean:"当前与默认装扮一致",dirtyOutfitLabel:"默认装扮尚未保存",baseBodyCannotSave:"基础素体不可设为默认装扮",readOnlySaveHint:"宿主为只读，无法保存",timelineLabel:"帧时间轴",frameLabel:"第 {n} 帧",saveDefaultOutfit:"设为默认装扮",saving:"保存中…",savedDefaultOutfit:"已设为默认装扮",conflictTitle:"文件在打开后已被磁盘上的其他修改更新。",reloadFile:"重新加载",conflictReloaded:"已重新加载最新文件",emptyTitle:"当前项目还没有角色",emptyDesc:"可以在对话中让 Agent 生成角色，或先打开内置示例体验播放效果。",emptyCta:"打开内置示例",refinePlaceholder:"输入你想调整的细节…",chipSilhouette:"轮廓",chipMotion:"动作",chipColors:"配色",chipOutfit:"装扮",catLocomotion:"移动",catCombat:"战斗",catDefense:"防御",catReaction:"受击",catOther:"其他",palOriginal:"原色",palEmber:"余烬",palFrost:"霜蓝",palForest:"林绿",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"相对工作区路径",builtinCodeNote:"内置示例（非工作区文件）",specTitle:"技术规格",specId:"标识 ID",specProfile:"规格档位",specCell:"单格尺寸",specViewport:"视口尺寸",specActions:"动作数量",specOutfits:"装扮数量",specFrameDuration:"帧间隔",specSchema:"格式版本",specSize:"文件大小",specPath:"文件路径",shortcutsTitle:"键盘快捷键",kbSpace:"播放 / 暂停",kbArrows:"逐帧",kbFlip:"翻转",kbBg:"背景",kbEsc:"关闭浮层",kbEnter:"发送微调",yourProject:"项目角色",starterDemos:"内置示例",refresh:"刷新列表",switchChar:"切换角色",switchAction:"切换动作",projectRigs:"项目角色",library:"角色库",open1to1:"1:1 查看"},ve={"en-US":Ve,"zh-CN":zt};function f(e,t,n){let r=ve[e]||ve[we],i=Ve,o=r[t]??i[t]??t;if(n)for(let a of Object.keys(n))o=o.split(\`{\${a}}\`).join(String(n[a]));return o}var jt={idle:{en:"Idle",zh:"待机"},walk:{en:"Walk",zh:"行走"},run:{en:"Run",zh:"奔跑"},walk_exhausted:{en:"Exhausted Walk",zh:"力竭慢走"},skid:{en:"Skid",zh:"急停"},jump:{en:"Jump",zh:"跳跃"},fall:{en:"Fall",zh:"下落"},roll:{en:"Roll",zh:"翻滚"},guard:{en:"Guard",zh:"防御"},parry_recoil:{en:"Parry Recoil",zh:"格挡后仰"},hit:{en:"Hit",zh:"受击"},death:{en:"KO",zh:"倒下"},attack_unarmed:{en:"Unarmed Strike",zh:"空手攻击"},cast:{en:"Cast",zh:"施法"}},Ut={adventurer_tunic:{en:"Adventurer Tunic",zh:"冒险者外衣"},adventure_bandana:{en:"Adventure Bandana",zh:"冒险头巾"},paladin_armor:{en:"Paladin Armor",zh:"圣骑士铠甲"},paladin_helm_armor:{en:"Paladin Helm Armor",zh:"圣骑士全盔甲"}};function G(e,t){let n=jt[e];return n?t==="zh-CN"?n.zh:n.en:String(e).replace(/_/g," ").replace(/\\b\\w/g,r=>r.toUpperCase())}function Se(e,t,n="en-US"){if(!e)return f(n,"baseOutfit");let r=Ut[e];if(r)return n==="zh-CN"?r.zh:r.en;let i=t?.outfits?.[e]?.label;return typeof i=="string"&&i.trim()?i:e.replace(/_/g," ")}function Kt(e,t){let r={original:"palOriginal",ember:"palEmber",frost:"palFrost",forest:"palForest"}[e];return r?f(t,r):e}function ye(e){return e.replace(/(?:\\.pxsrig|\\.rig\\.json|\\.json)$/i,"").replace(/[_-]+/g," ").replace(/\\b\\w/g,t=>t.toUpperCase()).replace(/\\s+/g," ").trim()}function Vt(e,t){return t.includes(e)||/\\.(?:pxsrig|rig\\.json|json)$/i.test(e)?!0:/^[^\\s/]+(?:_[^\\s/]+)+$/.test(e)}function Wt(e){let t=c=>String(c??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim(),n=t(e.source&&e.source.label),r=t(e.entryLabel),i=t(e.rigId)||t(e.source&&e.source.id),o=t(e.source&&e.source.path),a=t(e.entryPath),s=o||a||t(e.path),l=[i,o,a].filter(c=>c.length>0);for(let c of[n,r])if(c&&!Vt(c,l))return c;if(s){let c=s.split(/[\\\\/]/).filter(Boolean),u=c[c.length-1]||s;if(/^rig\\.json$/i.test(u)){let h=c.length>=2?c[c.length-2]:"",m=h&&h!=="."&&h!==".."?ye(h):"";if(m)return m}let p=ye(u);if(p)return p}if(i){let c=ye(i);if(c)return c}return e.fallback||"PXS Rig"}function Xt(e){if(!e||typeof e!="object")return;let t=e;typeof t.setAttribute=="function"&&t.setAttribute("translate","no"),t.translate=!1}function Gt(e={}){let t=e.navigatorLike,n=e.locale??(e.hostContext!==void 0?xe(e.hostContext,t):ke(void 0,t)),r=new Set,i={get locale(){return n},t(o,a){return f(n,o,a)},setLocale(o){if(o!=="zh-CN"&&o!=="en-US")return;let a=n!==o;if(n=o,typeof document<"u"&&document.documentElement&&(document.documentElement.lang=o,document.documentElement.dataset.locale=o),a)for(let s of[...r])s(n,i.t)},applyHostContext(o,a){let s=xe(o,a!==void 0?a:t);return i.setLocale(s),n},subscribe(o){return r.add(o),()=>r.delete(o)},applyToDom(o){let a=o??(typeof document<"u"?document:void 0);if(!a||typeof a.querySelectorAll!="function")return;let s=(l,c,u)=>{let p=a.querySelectorAll(l);for(let h=0;h<p.length;h++){let m=p[h];if(typeof m.getAttribute=="function"&&m.getAttribute("translate")==="no")continue;let I=m.getAttribute(c);if(!I)continue;let N=f(n,I);u==="text"?m.textContent=N:c==="data-i18n-placeholder"?m.setAttribute("placeholder",N):c==="data-i18n-title"?m.setAttribute("title",N):c==="data-i18n-aria"&&m.setAttribute("aria-label",N)}};s("[data-i18n]","data-i18n","text"),s("[data-i18n-placeholder]","data-i18n-placeholder","attr"),s("[data-i18n-title]","data-i18n-title","attr"),s("[data-i18n-aria]","data-i18n-aria","attr"),typeof document<"u"&&document.documentElement&&(document.documentElement.lang=n,document.documentElement.dataset.locale=n)}};return i}var ie=["S","SE","E","NE","N","NW","W","SW"],w="original",Tn=4096,Dn=16777216,Pn=4096,_n=4096;function $(e,t,n,r){let i=typeof e=="number"&&Number.isFinite(e)&&e>0?Math.floor(e):t;if(i>r)throw new Error(\`\${n} \${i} exceeds the \${r} pixel limit\`);return i}function Ie(e,t,n,r){let i=typeof t.height=="number"&&Number.isFinite(t.height)&&t.height>0&&t.height<=4096?Math.floor(t.height):n,o=$(e,i,\`\${r} cell\`,4096),a=$(t.width,o,\`\${r} strip width\`,16777216),s=$(t.height,o,\`\${r} strip height\`,4096);if(a*s>16777216)throw new Error(\`\${r} strip dimensions \${a}x\${s} exceed the 16777216 pixel limit\`);let l=Math.max(1,Math.floor(a/o));if(l>4096)throw new Error(\`\${r} frame count \${l} exceeds the 4096 frame limit\`);return{cell:o,stripWidth:a,stripHeight:s,frameCount:l}}function Me(e){let t=atob(String(e||"")),n=new Uint8Array(t.length);for(let r=0;r<t.length;r++)n[r]=t.charCodeAt(r);return n}function Yt(e,t){let n=Me(e);if(typeof t=="number"&&n.byteLength>t)throw new Error(\`decoded data is \${n.byteLength} bytes, exceeding the \${t} byte limit\`);return new TextDecoder("utf-8",{fatal:!0}).decode(n)}function Y(e,t){let n=typeof e.codec=="string"&&e.codec.length>0?e.codec:"raw-b64/1",r=Me(typeof e.indices=="string"?e.indices:"");if(n==="raw-b64/1"){if(typeof t=="number"&&r.length!==t)throw new Error("raw-b64/1 length mismatch");if(r.length>16777216)throw new Error(\`decoded sprite length \${r.length} exceeds the 16777216 pixel limit\`);return r}if(n!=="rle-b64/1")throw new Error("Unsupported indices codec: "+String(n));if(r.length%2!==0)throw new Error("rle-b64/1 truncated run/value pair");let i;if(typeof t=="number"){if(!Number.isInteger(t)||t<0||t>16777216)throw new Error(\`declared sprite length \${t} exceeds the 16777216 pixel limit\`);i=t}else if(i=qt(r),i>16777216)throw new Error(\`RLE decoded length \${i} exceeds the 16777216 pixel limit\`);let o=new Uint8Array(i),a=0;for(let s=0;s<r.length;s+=2){let l=r[s],c=r[s+1];if(l===0)throw new Error("rle-b64/1 invalid zero run");if(a+l>i)throw new Error("rle-b64/1 overrun");o.fill(c,a,a+l),a+=l}if(a!==i)throw new Error("rle-b64/1 decoded length mismatch");return o}function qt(e){let t=0;for(let n=0;n<e.length;n+=2)t+=e[n];return t}function z(e){if(!e||!e.directions||typeof e.directions!="object")return[];let t=Object.keys(e.directions),n=ie.filter(r=>t.includes(r));for(let r of t)n.includes(r)||n.push(r);return n}function F(e){return e&&e.actions&&typeof e.actions=="object"?Object.keys(e.actions):[]}function j(e,t,n){let r=F(e);if(r.length===0)return null;let i=t&&r.includes(t)?t:r.includes("idle")?"idle":r[0],o=e.actions[i];if(!o||typeof o!="object")return null;if(o.strip&&typeof o.strip.indices=="string")return{action:o,actionName:i,directionKey:null,entry:o,strip:o.strip,outfitSource:o.outfits&&typeof o.outfits=="object"?o.outfits:{}};if(o.directions&&typeof o.directions=="object"){let a=Object.keys(o.directions);if(a.length===0)return null;let s=n&&o.directions[n]?n:a.includes("S")?"S":a[0],l=[s,...a.filter(c=>c!==s)];for(let c of l){let u=o.directions[c];if(u&&u.strip&&typeof u.strip.indices=="string")return{action:o,actionName:i,directionKey:c,entry:u,strip:u.strip,outfitSource:u.outfits&&typeof u.outfits=="object"?u.outfits:o.outfits||{}}}}return null}function Xe(e,t,n){let r=Object.keys(t.outfitSource||{}),i=typeof n=="string"?n.trim():"",o="";i==="base"||i==="none"?o="":i&&r.includes(i)?o=i:typeof e.defaultOutfit=="string"&&r.includes(e.defaultOutfit)&&(o=e.defaultOutfit);let a=o&&t.outfitSource[o]||null;o&&!a&&(o="");let s=o&&e.outfits?e.outfits[o]:void 0,l=s&&s.composition==="complete"?"complete":"layered";return{id:o,composition:l,set:a}}function E(e,t,n){let r=typeof e=="string"&&e.length>0?e:w,i=t&&t.luts?t.luts[r]:void 0;if(Array.isArray(i))return i;let o=n&&n.luts?n.luts[r]:void 0;return Array.isArray(o)?o:t&&Array.isArray(t.palette)?t.palette:n&&Array.isArray(n.palette)?n.palette:[]}function re(e,t){let n=$(e.width,0,"sprite width",4096),r=$(e.height,0,"sprite height",4096);if(!n||!r)throw new Error("indexed sprite is missing width or height");if(typeof e.indices!="string")throw new Error("indexed sprite is missing indices");let i=Y(e,n*r),o=typeof e.transparentIndex=="number"?e.transparentIndex:t;return{width:n,height:r,indices:i,transparentIndex:o}}function Ce(e,t,n,r,i){let o=new Uint8Array(r*i);for(let a=0;a<i;a++)for(let s=0;s<r;s++){let l=n+s;o[a*r+s]=l>=0&&l<t?e[a*t+l]??0:0}return o}function Jt(e,t,n){let r=Array.isArray(e.sockets)&&e.sockets.length>0?e.sockets:Array.isArray(t.sockets)?t.sockets:[];if(r.length===0)return{};let i=r.find(o=>o&&o.frame===n+1)||r.find(o=>o&&o.frame===n)||r[n]||r[0];return i&&i.sockets&&typeof i.sockets=="object"?i.sockets:{}}function We(e,t,n,r){if(!n)return null;let i=Object.keys(n).map(o=>n[o]).filter(o=>!!(o&&o.sprite&&typeof o.sprite.indices=="string"));if(i.length===0)return null;if(r==="weapon"){let o=typeof t.weaponSocket=="string"?t.weaponSocket:null;if(o){let l=i.find(c=>c.socket===o);if(l)return l}let a=e.slotSchema,s=a&&typeof a.primaryWeaponSlot=="string"?a.primaryWeaponSlot:null;if(s){let l=i.find(c=>c.socket===s);if(l)return l}}return i[0]}function Zt(e,t,n,r){let i=e.sprite;if(!i||typeof i.indices!="string")return null;let o=typeof e.socket=="string"?e.socket:"",a=o?t[o]:void 0;if(!a)return null;let s=re(i,typeof i.transparentIndex=="number"?i.transparentIndex:-1),l=e.anchor&&typeof e.anchor.x=="number"?e.anchor.x:0,c=e.anchor&&typeof e.anchor.y=="number"?e.anchor.y:0,u=e.offset&&typeof e.offset.x=="number"?e.offset.x:0,p=e.offset&&typeof e.offset.y=="number"?e.offset.y:0,h=a.layer??(e.mount==="headwear"?"front":"back");return{kind:"gear",width:s.width,height:s.height,indices:s.indices,palette:E(n,i,r),transparentIndex:s.transparentIndex,x:Math.round(a.x+u-l),y:Math.round(a.y+p-c),z:h}}function Qt(e,t,n,r,i,o,a){if(!e||!e.assets)return[];let s=[];for(let l of Ge(t,n)){let c=e.assets[l.vfxId],u=c&&c.strip;if(!c||!u||typeof u.indices!="string")continue;let{cell:p,stripWidth:h,stripHeight:m,frameCount:I}=Ie(c.cell,u,32,"VFX"),N=typeof l.triggerFrame=="number"?l.triggerFrame:0,U=n-N,K=c.loop!==!1?(U%I+I)%I:Math.max(0,Math.min(I-1,U)),H=o/2,A=a/2;if(typeof l.anchor=="string"){let g=r[l.anchor];if(!g)continue;H=g.x,A=g.y}else if(l.anchor&&typeof l.anchor=="object"){let g=l.anchor;typeof g.x=="number"&&(H=g.x),typeof g.y=="number"&&(A=g.y)}let T=l.offset&&typeof l.offset.x=="number"?l.offset.x:0,S=l.offset&&typeof l.offset.y=="number"?l.offset.y:0,D=Y(u,h*m);s.push({kind:"vfx",width:p,height:m,indices:Ce(D,h,K*p,p,m),palette:E(i,u,null),transparentIndex:typeof u.transparentIndex=="number"?u.transparentIndex:-1,x:Math.round(H-p/2+T),y:Math.round(A-m/2+S),z:l.layer==="front"?"front":"back"})}return s}function _(e,t={}){let n=j(e,t.actionName,t.directionName);if(!n)throw new Error('Action "'+(t.actionName||"idle")+'" has no decodable strip');let r=n.action,i=n.strip,o=typeof t.lutName=="string"&&t.lutName.length>0?t.lutName:w,a=Xe(e,n,t.outfitName),{cell:s,stripWidth:l,stripHeight:c,frameCount:u}=Ie(e.cell,i,64,"rig"),p=Object.keys(n.outfitSource||{}),h=typeof r.frameDurationMs=="number"&&r.frameDurationMs>0?r.frameDurationMs:180,m=r.loop!==!1,I=t.showWeapon===!0?We(e,r,e.weapons,"weapon"):null,N=t.showHeadgear===!0?We(e,r,e.hats,"hat"):null,U=t.showVfx===!0&&!!t.vfxBank,K=(R,M,O)=>{let C=Jt(n.entry,r,R),P=[],L=[];if(U)for(let k of Qt(t.vfxBank,r,R,C,o,M,O))(k.z==="front"?L:P).push(k);for(let k of[I,N]){if(!k)continue;let x=Zt(k,C,o,i);x&&(x.z==="front"?L:P).push(x)}return{back:P,front:L}};if(a.id&&a.composition==="complete"&&a.set&&Array.isArray(a.set.frames)&&a.set.frames.length>0){if(a.set.frames.length>4096)throw new Error(\`rig frame count \${a.set.frames.length} exceeds the 4096 frame limit\`);let R=E(o,a.set,i),M=[],O=s,C=c,P=typeof a.set.transparentIndex=="number"?a.set.transparentIndex:-1,L=0;for(let k of a.set.frames){if(!k||typeof k.indices!="string")continue;let x=re(k,P);O=x.width,C=x.height;let b=K(L,x.width,x.height);M.push({width:x.width,height:x.height,layers:[...b.back,{kind:"outfit",width:x.width,height:x.height,indices:x.indices,palette:R,transparentIndex:x.transparentIndex},...b.front]}),L++}if(M.length>0)return{actionName:n.actionName,directionKey:n.directionKey,outfit:a.id,composition:"complete",lut:o,frameCount:M.length,frameDuration:h,loop:m,frameW:O,frameH:C,source:"outfit",outfitIds:p,frames:M}}let H=Y(i,l*c),A=E(o,i,null),T=typeof i.transparentIndex=="number"?i.transparentIndex:-1,S=a.set,D=S?E(o,S,i):[],g=n.entry.hairLayers,St=g?E(o,g,i):[],He=g&&Array.isArray(g.frames)?g.frames:[],me=S&&Array.isArray(S.frames)?S.frames:[],Rt=typeof g?.transparentIndex=="number"?g.transparentIndex:-1,It=typeof S?.transparentIndex=="number"?S.transparentIndex:-1,he=[],ge=s,be=c;for(let R=0;R<u;R++){let M=[],O=s,C=c,P=K(R,s,c),L=(b,V)=>{b>O&&(O=b),V>C&&(C=V)},k=He[R]||He.find(b=>b&&b.frame===R+1),x=(b,V)=>{if(!V||typeof V.indices!="string")return;let W=re(V,Rt);M.push({kind:b,width:W.width,height:W.height,indices:W.indices,palette:St,transparentIndex:W.transparentIndex}),L(W.width,W.height)};for(let b of P.back)M.push(b);if(k&&x("hair_back",k.hair_back),M.push({kind:"base",width:s,height:c,indices:Ce(H,l,R*s,s,c),palette:A,transparentIndex:T}),a.id&&S&&me[R]&&typeof me[R].indices=="string"){let b=re(me[R],It);M.push({kind:"outfit",width:b.width,height:b.height,indices:b.indices,palette:D,transparentIndex:b.transparentIndex}),L(b.width,b.height)}k&&(x("hair_bangs",k.hair_bangs),x("hair_top",k.hair_top));for(let b of P.front)M.push(b);O>ge&&(ge=O),C>be&&(be=C),he.push({width:O,height:C,layers:M})}return{actionName:n.actionName,directionKey:n.directionKey,outfit:a.id,composition:"layered",lut:o,frameCount:he.length,frameDuration:h,loop:m,frameW:ge,frameH:be,source:a.id?"composite":"base",outfitIds:p,frames:he}}function oe(e){return(t,n)=>{let r=e||(typeof document<"u"?document:void 0);if(!r)throw new Error("document is unavailable for canvas creation");let i=r.createElement("canvas");return i.width=t,i.height=n,i}}function q(e,t){return e.frames.map(n=>{$(n.width,0,"frame width",4096),$(n.height,0,"frame height",4096);let r=t(n.width,n.height);r.width=n.width,r.height=n.height;let i=r.getContext("2d");if(!i)throw new Error("2D canvas context is unavailable");let o=new Uint8ClampedArray(n.width*n.height*4);for(let s of n.layers){let{indices:l,width:c,height:u,palette:p,transparentIndex:h}=s,m=typeof s.x=="number"?Math.round(s.x):0,I=typeof s.y=="number"?Math.round(s.y):0,N=Math.max(0,-I),U=Math.min(u,n.height-I),K=Math.max(0,-m),H=Math.min(c,n.width-m);for(let A=N;A<U;A++)for(let T=K;T<H;T++){let S=l[A*c+T];if(S===h||S>=p.length)continue;let D=p[S];if(!D)continue;let g=((A+I)*n.width+(T+m))*4;o[g]=D[0],o[g+1]=D[1],o[g+2]=D[2],o[g+3]=255}}let a=i.createImageData(n.width,n.height);return a.data.set(o),i.putImageData(a,0,0),r})}function en(e,t,n){let r=e.strip;if(!r||typeof r.indices!="string")throw new Error("VFX asset is missing strip");let{cell:i,stripWidth:o,stripHeight:a,frameCount:s}=Ie(e.cell,r,32,"VFX"),l=Y(r,o*a),c=E(t||w,r,null),u=typeof r.transparentIndex=="number"?r.transparentIndex:-1,p=[];for(let m=0;m<s;m++)p.push({width:i,height:a,layers:[{kind:"vfx",width:i,height:a,indices:Ce(l,o,m*i,i,a),palette:c,transparentIndex:u}]});let h={actionName:"vfx",directionKey:null,outfit:"",composition:"layered",lut:t||w,frameCount:s,frameDuration:typeof e.frameDurationMs=="number"&&e.frameDurationMs>0?e.frameDurationMs:70,loop:e.loop!==!1,frameW:i,frameH:a,source:"base",outfitIds:[],frames:p};return{id:typeof e.id=="string"?e.id:"",label:typeof e.label=="string"?e.label:typeof e.id=="string"?e.id:"",frames:q(h,n),frameDuration:h.frameDuration,loop:h.loop,cell:i,frameW:i,frameH:a,frameCount:s}}function Ge(e,t){return(e&&e.taxonomy&&Array.isArray(e.taxonomy.vfxRefs)?e.taxonomy.vfxRefs:[]).filter(r=>!(!r||typeof r.vfxId!="string"||typeof r.triggerFrame=="number"&&t<r.triggerFrame||typeof r.endFrame=="number"&&t>r.endFrame))}function B(e){return String(e).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}function Ne(e){let t=String(e.id??"rig"),n=e.src||\`/api/rigs/\${encodeURIComponent(t)}\`,r=\`pxs-rig-\${t.replace(/[^a-zA-Z0-9_-]/g,"_")}\`,i=Number.isFinite(Number(e.scale))&&Number(e.scale)>0?Number(e.scale):4,o=String(e.action??"idle"),a=String(e.direction??"S"),s=String(e.palette??w),l=String(e.outfit??"none"),c=[\`id="\${B(r)}"\`,\`src="\${B(n)}"\`,\`action="\${B(o)}"\`,\`direction="\${B(a)}"\`,\`palette="\${B(s)}"\`,\`outfit="\${B(l)}"\`,\`scale="\${B(i)}"\`].join(" "),u=[\`action: \${JSON.stringify(o)}\`,\`direction: \${JSON.stringify(a)}\`,\`palette: \${JSON.stringify(s)}\`,\`outfit: \${JSON.stringify(l)}\`,\`scale: \${i}\`].join(", "),p=["import { loadRig, mountRig } from 'pxs-gen';",\`const bundle = await loadRig(\${JSON.stringify(n)});\`,"const canvas = document.createElement('canvas');",\`canvas.id = \${JSON.stringify(\`\${r}-canvas\`)};\`,"document.body.append(canvas);",\`mountRig(canvas, bundle, { \${u} });\`].join(\`
\`);return{html:\`<pxs-rig \${c}></pxs-rig>\`,js:p}}function Ye(e,t,n,r){if(n<=0)return 0;let i=Math.max(1,t),o=Math.floor(e/i);return r?(o%n+n)%n:Math.max(0,Math.min(o,n-1))}function qe(e,t,n,r,i,o){if(!o||r<=0)return{elapsed:e,playing:o};let a=e+t,s=o;if(!i){let l=Math.max(0,r-1)*n;a>=l+n&&(a=l,s=!1)}return{elapsed:a,playing:s}}function X(e){let t=e.viewport&&typeof e.viewport=="object"?e.viewport:{},n=typeof e.cell=="number"&&Number.isFinite(e.cell)&&e.cell>0?Math.min(4096,Math.floor(e.cell)):64,r=typeof t.width=="number"&&Number.isFinite(t.width)&&t.width>0?t.width:n,i=typeof t.height=="number"&&Number.isFinite(t.height)&&t.height>0?t.height:r,o=Math.min(4096,r),a=Math.min(4096,i),s=typeof t.baseOffsetY=="number"&&Number.isFinite(t.baseOffsetY)?t.baseOffsetY:0,l=Math.max(-4096,Math.min(4096,s));return{viewportW:o,viewportH:a,offsetY:l}}function Je(e,t,n=240,r=6){return Math.max(1,Math.min(r,Math.floor(n/Math.max(1,e,t))))}function Ze(e,t,n,r,i,o){let a=Math.max(.1,r);return{viewportW:e,viewportH:t,offsetY:n,scale:a,canvasW:Math.max(1,Math.round(e*a)),canvasH:Math.max(1,Math.round(t*a)),frameW:i,frameH:o,drawX:Math.max(0,Math.round((e-i)/2*a)),drawY:Math.round(n*a),drawW:Math.max(1,Math.round(i*a)),drawH:Math.max(1,Math.round(o*a))}}var Re=class{constructor(t,n={}){d(this,"canvas");d(this,"ctx");d(this,"createCanvas");d(this,"maxScale");d(this,"minScale");d(this,"onFrame");d(this,"rig",null);d(this,"actionName",null);d(this,"directionKey",null);d(this,"requestedOutfit","");d(this,"lut",w);d(this,"scale",1);d(this,"playing",!0);d(this,"flipped",!1);d(this,"showWeapon",!1);d(this,"showHeadgear",!1);d(this,"showVfx",!1);d(this,"vfxBank",null);d(this,"elapsed",0);d(this,"lastTs",0);d(this,"raf",0);d(this,"plan",null);d(this,"frames",[]);d(this,"frameDuration",180);d(this,"loop",!0);d(this,"frameW",0);d(this,"frameH",0);d(this,"viewportW",64);d(this,"viewportH",64);d(this,"offsetY",0);d(this,"cache",new Map);this.canvas=t;let r=t.getContext("2d");if(!r)throw new Error("2D canvas context is unavailable");this.ctx=r,this.createCanvas=n.createCanvas||oe(n.document),this.maxScale=typeof n.maxScale=="number"&&n.maxScale>0?n.maxScale:6,this.minScale=typeof n.minScale=="number"&&n.minScale>0?n.minScale:1,this.scale=typeof n.scale=="number"&&n.scale>0?n.scale:1,this.vfxBank=n.vfxBank??null,this.onFrame=n.onFrame}setRig(t,n={}){let r=F(t);if(r.length===0)throw new Error("rig has no actions");this.stop(),this.rig=t,this.cache.clear();let i=n.actionName&&r.includes(n.actionName)?n.actionName:r.includes("idle")?"idle":r[0],o=X(t);this.viewportW=o.viewportW,this.viewportH=o.viewportH,this.offsetY=o.offsetY,this.lut=n.lutName||w,this.requestedOutfit=n.outfitName||"",this.actionName=i,this.directionKey=this.pickDirection(i,n.directionName||null),n.keepScale||(this.scale=Math.max(this.minScale,Math.min(this.maxScale,Je(this.viewportW,this.viewportH,240,this.maxScale)))),this.elapsed=0,this.lastTs=0,this.playing=!0,this.applyFrames(),this.draw()}pickDirection(t,n){let r=this.rig&&this.rig.actions?this.rig.actions[t]:void 0,i=z(r);return i.length===0?null:n&&i.includes(n)?n:i.includes("S")?"S":i[0]}actions(){return F(this.rig)}directions(){let t=this.rig&&this.rig.actions&&this.actionName?this.rig.actions[this.actionName]:void 0;return z(t)}outfits(){return this.plan?this.plan.outfitIds.slice():[]}resolvedOutfit(){return this.plan?this.plan.outfit:""}resolvedComposition(){return this.plan?this.plan.composition:"layered"}frameCount(){return this.frames.length}selectAction(t){this.rig&&this.actions().includes(t)&&(this.actionName=t,this.directionKey=this.pickDirection(t,this.directionKey),this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectDirection(t){!this.rig||!this.actionName||this.directions().includes(t)&&(this.directionKey=t,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectOutfit(t){this.requestedOutfit=t||"",this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}selectLut(t){this.lut=t||w,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}setScale(t){let n=Number(t);!Number.isFinite(n)||n<this.minScale||(this.scale=Math.min(this.maxScale,n),this.draw())}setShowWeapon(t){this.showWeapon=!!t,this.refreshFrames()}setShowHeadgear(t){this.showHeadgear=!!t,this.refreshFrames()}setShowVfx(t){this.showVfx=!!t,this.refreshFrames()}setFlip(t){this.flipped=!!t,this.draw()}toggleFlip(){return this.flipped=!this.flipped,this.draw(),this.flipped}refreshFrames(){this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}applyFrames(){if(!this.rig||!this.actionName)return;let t=[this.actionName,this.directionKey||"-",this.lut,this.requestedOutfit||"-",this.showWeapon?"w":"-",this.showHeadgear?"h":"-",this.showVfx?"v":"-"].join("|"),n=this.cache.get(t);if(!n){let r=_(this.rig,{actionName:this.actionName,directionName:this.directionKey,outfitName:this.requestedOutfit,lutName:this.lut,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,showVfx:this.showVfx,vfxBank:this.vfxBank}),i=q(r,this.createCanvas);n={plan:r,frames:i},this.cache.set(t,n)}this.plan=n.plan,this.frames=n.frames,this.frameDuration=n.plan.frameDuration,this.loop=n.plan.loop,this.frameW=n.plan.frameW,this.frameH=n.plan.frameH,n.plan.directionKey&&n.plan.directionKey!==this.directionKey&&(this.directionKey=n.plan.directionKey)}currentFrameIndex(){return Ye(this.elapsed,this.frameDuration,this.frames.length,this.loop)}draw(){if(this.frames.length===0)return;let t=Math.max(0,Math.min(this.frames.length-1,this.currentFrameIndex())),n=this.frames[t],r=Ze(this.viewportW,this.viewportH,this.offsetY,this.scale,this.frameW,this.frameH);(this.canvas.width!==r.canvasW||this.canvas.height!==r.canvasH)&&(this.canvas.width=r.canvasW,this.canvas.height=r.canvasH),this.ctx.imageSmoothingEnabled=!1,this.ctx.clearRect(0,0,r.canvasW,r.canvasH);let i=this.flipped&&typeof this.ctx.save=="function"&&typeof this.ctx.translate=="function"&&typeof this.ctx.scale=="function"&&typeof this.ctx.restore=="function";i&&(this.ctx.save(),this.ctx.translate(r.canvasW,0),this.ctx.scale(-1,1)),this.ctx.drawImage(n,r.drawX,r.drawY,r.drawW,r.drawH),i&&this.ctx.restore(),this.onFrame&&this.onFrame(t,this.frames.length)}play(){if(!this.playing){let t=this.frames.length;!this.loop&&this.elapsed>=this.frameDuration*Math.max(0,t-1)&&(this.elapsed=0),this.lastTs=0}return this.playing=!0,this.startLoop(),!0}pause(){return this.playing=!1,!1}toggle(){return this.playing?this.pause():this.play()}stepFrame(t=1){this.playing=!1;let n=this.frames.length;if(n===0)return;let i=((this.currentFrameIndex()+t)%n+n)%n;this.elapsed=i*this.frameDuration,this.lastTs=0,this.draw()}seekFrame(t){this.playing=!1;let n=this.frames.length;if(n===0)return;let r=Math.max(0,Math.min(n-1,Math.floor(t)));this.elapsed=r*this.frameDuration,this.lastTs=0,this.draw()}startLoop(){this.raf||!this.rig||typeof requestAnimationFrame=="function"&&(this.raf=requestAnimationFrame(t=>this.tick(t)))}tick(t){this.raf=0,this.lastTs===0&&(this.lastTs=t);let n=Math.min(250,Math.max(0,t-this.lastTs));if(this.lastTs=t,this.playing&&this.frames.length>0){let r=this.currentFrameIndex(),i=qe(this.elapsed,n,this.frameDuration,this.frames.length,this.loop,this.playing);this.elapsed=i.elapsed,this.playing=i.playing,(this.currentFrameIndex()!==r||!this.playing)&&this.draw()}this.rig&&this.playing&&(this.raf=requestAnimationFrame(r=>this.tick(r)))}stop(){this.raf&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(this.raf),this.raf=0}};var ae=["darkroom","paper","alpha"],tn={darkroom:"bdDarkroom",paper:"bdPaper",alpha:"bdAlpha"},nn="B";function Oe(e){return e==="darkroom"||e==="paper"||e==="alpha"}function Ae(e){return e==="light"?"paper":"darkroom"}function Qe(e){let t=ae.indexOf(e);return ae[(t+1)%ae.length]}function rn(e={}){let t=e.theme||"dark",n=e.material||Ae(t),r=e.material!==void 0;return{get material(){return n},get theme(){return t},get pinned(){return r},setTheme(i){return t=i,r||(n=Ae(t)),n},setMaterial(i){return Oe(i)&&(n=i,r=!0),n},cycle(){return this.setMaterial(Qe(n))}}}function on(e,t={}){let n=X(e);try{let i=_(e,{actionName:t.actionName??void 0,directionName:t.directionName??void 0,outfitName:t.outfitName??void 0,lutName:t.lutName??void 0}).frames[0],o=-1;if(i){let a=i.layers.filter(l=>l.kind==="outfit"||l.kind==="base"),s=a.length>0?a:i.layers;for(let l of s){let c=typeof l.y=="number"?l.y:0;for(let u=0;u<l.height;u++)for(let p=0;p<l.width;p++){let h=l.indices[u*l.width+p];if(h===l.transparentIndex||h>=l.palette.length)continue;let m=u+c;m>o&&(o=m)}}}if(o>=0&&n.viewportH>0){let a=n.offsetY+o+1;return{footPct:Math.max(40,Math.min(98,a/n.viewportH*100)),footY:a,maxPixelY:o,viewportH:n.viewportH}}}catch{}return{footPct:88,footY:Math.round(n.viewportH*.88),maxPixelY:-1,viewportH:n.viewportH}}function an(e,t,n){!e||!Oe(t)||(e.dataset&&(e.dataset.backdrop=t),typeof e.setAttribute=="function"&&e.setAttribute("data-backdrop",t),e.classList&&typeof e.classList.add=="function"&&e.classList.add("pxs-stage"),n&&e.style&&typeof e.style.setProperty=="function"&&e.style.setProperty("--pxs-ground-top",\`\${n.footPct.toFixed(2)}%\`))}function et(e){if(!e||typeof e!="object")return!1;if("isContentEditable"in e&&e.isContentEditable)return!0;let t="tagName"in e&&typeof e.tagName=="string"?e.tagName.toUpperCase():"";if(t==="INPUT"||t==="TEXTAREA"||t==="SELECT")return!0;if("getAttribute"in e&&typeof e.getAttribute=="function"){let n=e.getAttribute.call(e,"contenteditable");if(n===""||n==="true"||n==="plaintext-only")return!0}return!1}function sn(e){if(!e||typeof e.key!="string"||e.ctrlKey||e.metaKey||e.altKey)return null;if(e.key==="Escape")return"close";if(et(e.target))return null;switch(e.key){case" ":case"Spacebar":return"play-pause";case"ArrowLeft":return"step-prev";case"ArrowRight":return"step-next";case"f":case"F":return"flip";case"b":case"B":return"backdrop";default:return null}}var se=["original","ember","frost","forest"],le=[[102,102,102],[153,153,153],[204,204,204]];function ln(e){return .2126*e[0]+.7152*e[1]+.0722*e[2]}function cn(e,t){return Math.hypot(e[0]-t[0],e[1]-t[1],e[2]-t[2])}function tt(e){return\`rgb(\${e[0]}, \${e[1]}, \${e[2]})\`}function un(e){let t=n=>Math.max(0,Math.min(255,Math.round(n))).toString(16).padStart(2,"0");return\`#\${t(e[0])}\${t(e[1])}\${t(e[2])}\`}function Ee(e){if(!e)return[...se];let n=j(e,null,null)?.strip.luts;if(n&&typeof n=="object"){let r=Object.keys(n),i=se.filter(s=>r.includes(s)),o=r.filter(s=>!i.includes(s)),a=[...i,...o];if(a.length>0)return a}return[...se]}function nt(e,t,n,r=3){let i=new Map;for(let s=0;s<e.length;s++){let l=e[s];l===n||l<0||l>=t.length||i.set(l,(i.get(l)||0)+1)}let o=[...i.entries()].sort((s,l)=>l[1]-s[1]||s[0]-l[0]).map(([s])=>s),a=[];for(let s of[0,1]){for(let l of o){if(a.length>=r)break;if(a.includes(l))continue;let c=t[l];!c||c.length<3||s===0&&(ln(c)<28||a.some(u=>t[u]&&cn(t[u],c)<42))||a.push(l)}if(a.length>=r)break}return a}function rt(e,t={}){let n=Math.max(1,t.limit??3),r=t.lutName||w,i=()=>{try{let o=j(e,t.actionName??null,t.directionName??null),a=t.outfitName&&o?o.outfitSource[t.outfitName]:null,s=E(r,a,o?o.strip:null),l=s.length>=n?s:[...s,...le];return Array.from({length:n},(c,u)=>[...l[u]||le[u%3]])}catch{return Array.from({length:n},(o,a)=>[...le[a%3]])}};try{let a=_(e,{actionName:t.actionName??void 0,directionName:t.directionName??void 0,outfitName:t.outfitName??void 0,lutName:r}).frames[0];if(!a||a.layers.length===0)return i();let s=a.layers.find(u=>u.kind==="outfit")||a.layers.find(u=>u.kind==="base")||a.layers[a.layers.length-1],c=nt(s.indices,s.palette,s.transparentIndex,n).map(u=>s.palette[u]).filter(u=>Array.isArray(u)&&u.length>=3).map(u=>[u[0],u[1],u[2]]);if(c.length===0)return i();for(;c.length<n;)c.push([...c[c.length-1]]);return c.slice(0,n)}catch{return i()}}function dn(e,t={}){return rt(e,t).map(tt)}var it=["NW","N","NE","W",null,"E","SW","S","SE"];function Le(e,t){let n=[];if(Array.isArray(e))for(let a of e)typeof a=="string"&&a.length>0&&!n.includes(a)&&n.push(a);let r=ie.filter(a=>!n.includes(a)),i=n.length<=1,o=it.map(a=>{if(a===null)return{key:null,center:!0,available:!1,disabled:!1,selected:!1,translucent:!1};let s=n.includes(a);return{key:a,center:!1,available:s,disabled:!s,selected:s&&a===t,translucent:!s}});return{hidden:i,available:n,missing:[...r],cells:o}}function fn(e,t){return e.available.includes(t)?t:null}function Fe(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function pn(e,t={}){if(e.hidden)return"";let n=t.label||"Direction",r=t.currentDirection!==void 0?t.currentDirection:void 0,i=e.cells.map(o=>{if(o.center||o.key===null)return'<span class="pxs-compass-center" aria-hidden="true"></span>';let a=r!==void 0?o.available&&o.key===r:o.selected;return\`<button type="button" class="pxs-compass-cell" data-dir="\${Fe(o.key)}" \${o.disabled?"disabled ":""}aria-pressed="\${a?"true":"false"}" data-available="\${o.available?"true":"false"}" translate="no">\${Fe(o.key)}</button>\`}).join("");return\`<div class="pxs-compass" role="group" aria-label="\${Fe(n)}">\${i}</div>\`}var ce=["locomotion","combat","defense","reaction","other"],at={idle:"locomotion",walk:"locomotion",run:"locomotion",walk_exhausted:"locomotion",skid:"locomotion",jump:"locomotion",fall:"locomotion",roll:"locomotion",guard:"defense",parry_recoil:"defense",hit:"reaction",death:"reaction",attack_unarmed:"combat",cast:"combat"},ot={locomotion:"catLocomotion",combat:"catCombat",defense:"catDefense",reaction:"catReaction",other:"catOther"};function ue(e,t){let n=e?.actions?.[t];return!!(n?.taxonomy&&Array.isArray(n.taxonomy.vfxRefs)&&n.taxonomy.vfxRefs.length>0)}function st(e){return!e||!e.actions?!1:Object.values(e.actions).some(t=>!!(t?.taxonomy?.vfxRefs&&t.taxonomy.vfxRefs.length>0))}function lt(e,t){let n=at[t];if(n)return n;let r=e?.actions?.[t]?.taxonomy,i=y(r)&&typeof r.category=="string"?r.category:void 0;return i&&ce.includes(i)&&ce.includes(i)?i:"other"}function ct(e,t,n="en-US"){let r=y(e)?e:null,i=Array.isArray(e)?e.filter(s=>typeof s=="string"):F(r),o=new Map;for(let s of i){let l=lt(r,s),c=o.get(l)||[];c.push(s),o.set(l,c)}let a=[];for(let s of ce){let l=o.get(s);!l||l.length===0||a.push({id:s,label:f(n,ot[s]),labelKey:ot[s],items:l.map(c=>({id:c,label:G(c,n),selected:c===t,hasVfx:r?ue(r,c):!1}))})}return a}function ut(e,t={}){let n=t.locale||"en-US",r=F(e);if(r.length===0)return{kind:"hidden",visible:!1};let i=t.actionName&&r.includes(t.actionName)?t.actionName:r.includes("idle")?"idle":r[0];return r.length===1?{kind:"static",visible:!0,action:r[0],label:G(r[0],n)}:r.length>6?{kind:"menu",visible:!0,grouped:!0,groups:ct(e,i,n)}:{kind:"menu",visible:!0,grouped:!1,groups:[{id:"all",label:f(n,"motion"),labelKey:"motion",items:r.map(o=>({id:o,label:G(o,n),selected:o===i,hasVfx:e?ue(e,o):!1}))}]}}function dt(e){return!e||typeof e!="object"?!1:Object.values(e).some(t=>!!(t&&t.sprite&&typeof t.sprite.indices=="string"))}function ft(e,t={}){let n=dt(e?.hats),r=t.locale||"en-US",i=t.outfitName!==void 0?t.outfitName==="base"||t.outfitName==="none"?"":t.outfitName||"":e?.defaultOutfit||"",o=i&&e?.outfits?e.outfits[i]:void 0,a=!!(o&&(o.coverage==="full_head"||o.suppressesHeadgear===!0)),s=n&&a?f(r,"fullHeadHint"):"";return{visible:n,disabled:n&&a,suppressedByOutfit:a,forceOff:n&&a,reason:a?"helm-over-gear":null,tip:s,reasonText:s}}function pt(e,t={}){let n=e&&e.outfits&&typeof e.outfits=="object"?Object.keys(e.outfits):[],r=t.locale||"en-US",i=t.outfitName,o="";i&&i!=="base"&&i!=="none"&&n.includes(i)?o=i:i===void 0&&e?.defaultOutfit&&n.includes(e.defaultOutfit)&&(o=e.defaultOutfit);let a=[{id:"",label:f(r,"baseOutfit"),selected:o===""}];for(let s of n)a.push({id:s,label:Se(s,e,r),selected:o===s});return{visible:n.length>0,selected:o,options:n.length>0?a:[]}}function mn(e,t={}){let n=t.locale||"en-US",r=F(e),i=t.actionName&&r.includes(t.actionName)?t.actionName:r.includes("idle")?"idle":r[0]||null,o=z(i&&e?.actions?e.actions[i]:void 0),a=o.includes(t.directionName||"")?t.directionName:o.includes("S")?"S":o[0]??null,s=Le(o,a),l=pt(e,{outfitName:t.outfitName,locale:n}),c=ft(e,{outfitName:l.selected||null,locale:n}),u=i?ue(e,i):!1;return{motion:ut(e,{actionName:i,locale:n}),direction:{visible:!s.hidden,available:o},compass:s,palette:{visible:!0,keys:Ee(e)},outfit:l,weapon:{visible:dt(e?.weapons)},headgear:c,vfx:{visible:st(e),actionHasVfx:u,tip:u?f(n,"vfxHintOn"):f(n,"vfxHintIdle")}}}function mt(e,t,n=32,r=2){let i=Math.max(1,e),o=Math.max(1,t),a=Math.max(1,n-r*2),s=Math.min(a/i,a/o),l=Math.max(1,Math.round(i*s)),c=Math.max(1,Math.round(o*s));return{scale:s,dx:Math.max(0,Math.round((n-l)/2)),dy:Math.max(0,Math.round(n-r-c)),dw:l,dh:c}}function ht(e,t={}){let n=Math.max(1,Math.round(t.size||32)),r=t.createCanvas||oe(t.document),i=F(e);if(i.length===0)return null;let o=t.actionName&&i.includes(t.actionName)?t.actionName:i.includes("idle")?"idle":i[0];try{let a=_(e,{actionName:o,directionName:t.directionName??"S",outfitName:t.outfitName??e.defaultOutfit,lutName:t.lutName||w}),s=q(a,r);if(s.length===0)return null;let l=r(n,n);l.width=n,l.height=n;let c=l.getContext("2d");if(!c)return null;c.imageSmoothingEnabled=!1,c.clearRect(0,0,n,n);let u=mt(a.frameW,a.frameH,n),p=s[0];return c.drawImage(p,u.dx,u.dy,u.dw,u.dh),l}catch{return null}}var Te=new Map;function hn(e,t={}){let n=t.size||32,r=[e.id||"",n,t.lutName||w,t.outfitName??e.defaultOutfit??"",t.actionName||"",t.directionName||"S"].join("|");if(!t.createCanvas&&Te.has(r))return Te.get(r);let i=ht(e,t),o="";if(i&&"toDataURL"in i&&typeof i.toDataURL=="function")try{o=i.toDataURL("image/png")}catch{o=""}return!t.createCanvas&&o&&Te.set(r,o),o}var gt=[{id:"html",labelKey:"tabHtml"},{id:"js",labelKey:"tabJs"},{id:"react",labelKey:"tabReact"}];function bt(e){let t="";for(let n=0;n<e.length;n++){let r=e.charCodeAt(n);r>=32&&r!==127&&(t+=e[n])}return t}function De(e){let n=bt(e).split("\\\\").join("/").split("/").filter(Boolean);return n.length>0?n[n.length-1]:""}function gn(e){return bt(e).trim().split("\\\\").join("/").split("/").filter(r=>r.length>0&&r!=="."&&r!=="..").join("/")}function yt(e={}){let t=e.source&&e.source.kind==="path"?e.source.path||e.source.id:e.source?.path,n=e.path||t;return n&&n.trim()||e.fileName||(y(e.file)&&typeof e.file.name=="string"?e.file.name:"")?!1:!!(e.source&&e.source.kind==="builtin")}function xt(e={}){let t=e.source&&e.source.kind==="path"?e.source.path||e.source.id:e.source?.path,n=e.path||t;if(n&&n.trim()){let a=gn(n);if(a)return\`./\${a}\`}let r=e.fileName||"";if(!r&&y(e.file)&&typeof e.file.name=="string"&&(r=e.file.name),r){let a=De(r);if(a)return\`./\${a}\`}let i=e.rigId||e.source?.id||"rig",o=De(i)||"rig";return\`./\${/\\.(pxsrig|json)$/i.test(o)?o:\`\${o}.pxsrig\`}\`}function fe(e={}){return yt(e)?\`builtin:\${v(De(e.rigId||e.source?.id||"rig"),64)||"rig"}\`:xt(e)}function de(e){let t=fe(e),n=v(e.id||e.rig?.id||"rig",64)||"rig",r=v(e.action||"idle",64)||"idle",i=e.direction&&v(e.direction,16)||"S",o=v(e.palette||w,64)||w,a=e.outfit&&v(e.outfit,64)||"none",s=Number(e.scale),l=Number.isFinite(s)&&s>0?s:4,c=Ne({id:n,action:r,direction:i,palette:o,outfit:a,scale:l,src:t}),u=["import { definePxsRig } from 'pxs-gen/render-canvas2d';","","definePxsRig();","","export function CharacterPreview() {","  return (","    <pxs-rig",\`      src=\${JSON.stringify(t)}\`,\`      action=\${JSON.stringify(r)}\`,...e.direction?[\`      direction=\${JSON.stringify(i)}\`]:[],\`      palette=\${JSON.stringify(o)}\`,\`      outfit=\${JSON.stringify(a)}\`,\`      scale={\${l}}\`,"    />","  );","}"].join(\`
\`);return{html:c.html,js:c.js,react:u,src:t}}function bn(e={}){let t=!1,n="html";return{get isOpen(){return t},get activeTab(){return n},openDrawer(){t=!0},close(){t=!1},toggle(){return t=!t,t},setTab(r){(r==="html"||r==="js"||r==="react")&&(n=r)},tabs(r="en-US"){return gt.map(i=>({id:i.id,label:f(r,i.labelKey),active:i.id===n}))},snippets(r){return de(r)},activeSnippet(r){return de(r)[n]},async copy(r){let i=de(r)[n],o=e.writeText||(typeof navigator<"u"&&navigator.clipboard?a=>navigator.clipboard.writeText(a):null);if(!o)throw new Error("Clipboard access is blocked by the host");return await o(i),i}}}function vt(e){return!Number.isFinite(e)||e<0?"":e<1024?\`\${Math.round(e)} B\`:\`\${(e/1024).toFixed(1)} KB\`}function wt(e="en-US"){return[{keys:["Space"],label:f(e,"kbSpace")},{keys:["←","→"],label:f(e,"kbArrows")},{keys:["F"],label:f(e,"kbFlip")},{keys:["B"],label:f(e,"kbBg")},{keys:["Esc"],label:f(e,"kbEsc")}]}function kt(e){let t=e.locale||"en-US",n=e.rig,r=[],i=(s,l,c)=>{c==null||c===""||r.push({key:s,label:l,value:String(c),translate:"no"})},o=n?j(n,null,null):null,a=z(o?.action||null);if(i("id",f(t,"specId"),v(n?.id||e.source?.id||e.rigId||"rig",80)),i("profile",f(t,"specProfile"),v(n?.profile||"",64)),i("cell",f(t,"specCell"),n?.cell?\`\${n.cell}×\${n.cell}\`:""),n){let s=X(n);i("viewport",f(t,"specViewport"),\`\${s.viewportW}×\${s.viewportH}\`),i("actions",f(t,"specActions"),n.actions?Object.keys(n.actions).length:0),i("outfits",f(t,"specOutfits"),n.outfits?Object.keys(n.outfits).length:0);let l=o?.action.frameDurationMs;typeof l=="number"&&l>0&&i("frameDuration",f(t,"specFrameDuration"),\`\${l} ms\`)}return a.length>1&&i("directions",f(t,"direction"),a.join(" ")),i("schema",f(t,"specSchema"),v(n?.schemaVersion||"pxs-rig-character/1",64)),typeof e.bytes=="number"&&e.bytes>0&&i("bytes",f(t,"specSize"),vt(e.bytes)),i("path",f(t,"specPath"),fe({...e,rigId:e.rigId||e.rig?.id})),r}function yn(e){let t=e.locale||"en-US";return{title:f(t,"details"),open:!1,specs:kt(e),shortcuts:wt(t)}}function xn(){let e=!1;return{get isOpen(){return e},openPopover(){e=!0},close(){e=!1},toggle(){return e=!e,e}}}var pe=[{id:"silhouette",labelKey:"chipSilhouette",tag:"Silhouette"},{id:"motion",labelKey:"chipMotion",tag:"Motion"},{id:"colors",labelKey:"chipColors",tag:"Colors"},{id:"outfit",labelKey:"chipOutfit",tag:"Outfit"}];function _e(e){return pe.some(t=>t.id===e)}function Pe(e,t,n={}){let r=vn(String(e||"")).trim();if(!r)return null;let i=v(n.fileName||n.rigLabel||n.rigId||"character",80)||"character",o=t&&_e(t)?pe.find(c=>c.id===t):void 0,a=o?\`[\${o.tag}] \`:"",s=[];n.action&&s.push(\`action=\${v(n.action,64)}\`),n.direction&&s.push(\`dir=\${v(n.direction,16)}\`),n.palette&&s.push(\`palette=\${v(n.palette,64)}\`),n.outfit&&s.push(\`outfit=\${v(n.outfit,64)}\`);let l=s.length>0?\` (\${s.join(", ")})\`:"";return\`Refine \${i}\${l}: \${a}\${r}\`}function vn(e){let t="";for(let n=0;n<e.length;n++){let r=e.charCodeAt(n);(r>=32&&r!==127||r===10)&&(t+=e[n])}return t}function wn(e={}){let t=!1,n="",r=null,i=()=>{e.onStateChange&&e.onStateChange()};return{get isOpen(){return t},get text(){return n},get tag(){return r},open(){t=!0,i()},close(){t=!1,i()},toggle(){return t=!t,i(),t},setText(o){n=String(o??""),i()},selectTag(o){r=o!==null&&_e(o)?o:null,i()},toggleTag(o){return r=r===o?null:o,i(),r},chips(o="en-US"){return pe.map(a=>({id:a.id,tag:a.tag,selected:r===a.id,label:f(o,a.labelKey)}))},buildMessage(o={}){return Pe(n,r,o)},async submit(o={}){let a=Pe(n,r,o);if(!a)return null;let s;if(e.sendMessage)s=await e.sendMessage(a);else if(e.bridge)s=await e.bridge.request(te,ne(a));else throw new Error("Refine composer has no bridge configured");return n="",r=null,t=!1,i(),s}}}return Ft(kn);})();
globalThis.PXSPlayer = PXSStudioUI;

</script>
<script>
(() => {
  'use strict';

  const UI = PXSStudioUI;
  const DEFAULT_RIG_ID = 'side_chibi_64_mvp';
  const INLINED_VFX_BANK = {"schemaVersion":"vfx-bank/1","assets":{"vfx_slash_arc":{"schemaVersion":"vfx-asset/1","id":"vfx_slash_arc","label":"Slash Arc","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"BgAOARIABgEIAwYBDAAGAQgDBgEMAAQBDgMGAQgADgESAAYBCAMGAQwABgEIAwYBDAAEAQ4DBgEGAAQBCgMEAQ4ABAEEAwgGBAMEAQgABAEEAwgGBAMEAQgABAECAw4GBAMEAQQABAEKAwQBDgAEAQQDCAYEAwQBCAAEAQQDCAYEAwQBCAAEAQIDDgYEAwQBAgAEAQIDCgYCAwIBDAAEAQIDBgYEAwYGAgMCAQYABAECAwYGBgMEBgIDBAEEAAQBAgMEBgoDBgYCAwIBAgAEAQIDCgYCAwIBDAAEAQIDBgYEAwYGAgMCAQYABAECAwYGBgMEBgIDBAEEAAQBAgMEBgoDBgYCAwYBAgMEBggDBAEKAAQBAgMEBgQDBAEEAwIGAgMCAQQABAECAwQGBAMGAQIDBAYCAwgBAgMCBgQDCgEEAwIGAgMGAQIDBAYIAwQBCgAEAQIDBAYEAwQBBAMCBgIDAgEEAAQBAgMEBgQDBgECAwQGAgMIAQIDAgYEAwoBBAMCBgIDBAECAwQGAgMKAQwAAgECAwQGAgMMAQIDBAEEAAIBAgMEBgIDBgECAAQBBAMCBgIDBAECAwQGAgMEAQYABgECAwIGAgMCAQIDBAYCAwoBDAACAQIDBAYCAwwBAgMEAQQAAgECAwQGAgMGAQIABAEEAwIGAgMEAQIDBAYCAwQBBgAGAQIDAgYCAwIBAgMCBgIDBAEUAAIDBAYCAwQBCAAGAQYAAgECAwIGAgMEAQgABgECAwYBAgMCBgIDBAEMAAIBAgMCBgIDAgECAwIGAgMEARQAAgMEBgIDBAEIAAYBBgACAQIDAgYCAwQBCAAGAQIDBgECAwIGAgMEAQwAAgECAwIGBAMCBgIDBAEWAAIDAgYCAwQBFgACAwIGAgMEAQ4ABgECAAIBAgMCBgIDAgEOAAIBAgMCBgQDAgYCAwQBFgACAwIGAgMEARYAAgMCBgIDBAEOAAYBAgACAQIDAgYCAwIBDgACAQIDAgYEAwIGAgMCARgAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBDgAEAQIDAgECAwIGAgMCARgAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBDgAEAQIDAgECAwIGAgMEARYAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBEAAGAQIDAgYCAwQBFgACAwIGAgMCARgAAgMCBgIDAgEYAAIBAgMCBgIDAgEQAAYBAgMEBgIDAgEWAAIDAgYCAwQBFgACAwIGAgMEARYAAgECAwIGAgMCARYAAgMEBgIDAgEWAAIDAgYCAwQBFgACAwIGAgMEARYAAgECAwIGAgMCARYAAgECAwIGAgMEARQAAgMEBgIDBAEUAAIDBAYCAwIBFgACAQIDAgYCAwQBFAACAQIDAgYCAwQBFAACAwQGAgMEARQAAgMEBgIDAgEWAAIBAgMCBgIDBAEUAAIHAgMEBgIDAgEUAAIBAgMCBgQDBAESAAIBAgMCBgIDBgESAAIBAgMEBgIDBgEQAAIHAgMEBgIDAgEUAAIBAgMCBgQDBAESAAIBAgMCBgIDBgESAAIBAgMEBgIDBgEQAAIBAgcEAwQBFAAEAQIDBAYCAwIBEgACAQIDBAYEAwYBDgAEAQIDBAYEAwoBCAACAQIHBAMEARQABAECAwQGAgMCARIAAgECAwQGBAMGAQ4ABAECAwQGBAMKAQgABAECBwQBGAAEAQIDAgYCAwIBEgAEAQIDBgYEAwQBDgAEAQIDBgYIAwQBBgAEAQIHBAEYAAQBAgMCBgIDAgESAAQBAgMGBgQDBAEOAAQBAgMGBggDBAEIAAYBHAACAQQHBAEUAAQBBAMGBgIDAgEQAAQBBAMKBgIDAgEIAAYBHAACAQQHBAEUAAQBBAMGBgIDAgEQAAQBBAMKBgIDAgEqAAgBGAAGAQQDAgcEARIABgEIAwIHBAEqAAgBGAAGAQQDAgcEARIABgEIAwIHBAEGAA==","codec":"rle-b64/1","palette":[[0,0,0],[8,16,34],[16,67,92],[32,183,208],[93,238,242],[170,248,250],[255,255,255],[77,116,255]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,16,34],[16,67,92],[32,183,208],[93,238,242],[170,248,250],[255,255,255],[77,116,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_slash_after":{"schemaVersion":"vfx-asset/1","id":"vfx_slash_after","label":"Slash Afterimage","frameDurationMs":60,"loop":false,"cell":32,"strip":{"width":96,"height":32,"transparentIndex":0,"indices":"DAAMARQADAEUAAwBFAAMARQADAEUAAwBEAAGAQgDBgEMAAYBCAMGAQwABgEIAwYBDAAGAQgDBgEMAAYBCAMGAQwABgEIAwYBCgAEAQQDCAYEAwQBCAAEAQQDCAYCAwIHAgEKAAQBAgcCAwgGAgMCBwQBCAAEAQQDCAYEAwQBCAAEAQQDCAYCAwIHAgEKAAQBAgcCAwgGAgMCBwQBBgAEAQIDBgYEAwYGAgMCAQYABAECAwYGBAMCBgIDBAEIAAQBAgMCBgIDAgYEAwYGAgMCAQYABAECAwYGBAMGBgIDAgEGAAQBAgMGBgQDAgYCAwQBCAAEAQIDAgYCAwIGBAMGBgIDAgEEAAQBAgMEBgQDBAEGAwQBBAAEAQIDAgcCBgQDBAECAwQBCAAEAQIDAgYCAwIBAgMEAQYDBAEEAAQBAgMEBgQDBAEGAwQBBAAEAQIDAgcCBgQDBAECAwQBCAAEAQIDAgYCAwIBAgMEAQYDBAECAAQBAgMCBgQDEAEEAAQBCAMMAQgABAECBwIGAgMUAQIABAECAwIGBAMQAQQABAEIAwwBCAAEAQIHAgYCAxQBAgACAQIDBAYCAwQBEgACAQIDBAYCAwQBEgACAQIDBAYCAwIBDAACAQIHAgECAAIBAgMEBgIDBAESAAIBAgMEBgIDBAESAAIBAgMEBgIDAgEMAAIBAgcCAQIAAgECAwIGAgMEARQAAgECAwIHAgMEARQAAgECAwIGAgMEAQwABgECAAIBAgMCBgIDBAEUAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEMAAYBAgACAQIDAgYCAwIBFgACAQIDAgYCAwIBFgAEAQIDBAEWAAIBAgMCBgIDAgEWAAIBAgMCBgIDAgEWAAQBAgMEARYAAgECAwIGAgMCARYAAgECAwIGAgMCARYABAECAwQBFgACAQIDAgYCAwIBFgACAQIDAgYCAwIBFgAEAQIDBAEWAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIHAgMCARQAAgECAwQGAgMCARQAAgECAwQGAgMCARQAAgECAwIGAgcCAwIBFAACAQIDBAYCAwIBFAACAQIDBAYCAwIBFAAEAQIDAgYCAwIBFAAEAQIDAgYCAwQBEgAEAQIDAgYCAwQBEgAEAQIDAgYCAwIBFAAEAQIDAgYCAwQBEgAEAQIDAgYCAwQBFAAEAQIDBAEWAAQBAgMCBgIDAgEUAAQBAgMCBgIDBAESAAQBAgMEARYABAECAwIGAgMCARQABAECAwIGAgMEARQABgEaAAQBAgMEARYABAECAwIGAgMCARQABgEaAAQBAgMEARYABAECAwIGAgMCATYABgEaAAQBAgMEATYABgEaAAQBAgMEARAA","codec":"rle-b64/1","palette":[[0,0,0],[15,17,38],[38,45,89],[70,83,148],[112,148,190],[190,225,238],[250,253,255],[93,201,225]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[15,17,38],[38,45,89],[70,83,148],[112,148,190],[190,225,238],[250,253,255],[93,201,225]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_cast_charge":{"schemaVersion":"vfx-asset/1","id":"vfx_cast_charge","label":"Cast Charge","frameDurationMs":90,"loop":true,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"indices":"/wBLAAgBFgAQARIADgEUAAoBGAAKARIACAEWABABEgAOARQACgEYAAoBDgAGAQQCCAEOAAQBDAICAQ4ABgEKAgYBEAACAQYCBgEMAAoBBgIGAQoABgEEAggBDgAEAQwCAgEOAAYBCgIGARAAAgEGAgYBDAAKAQYCBgEIAAQBBAIKBAIBDAAEAQICAgEKBAQBCgAEAQQCAgECBAIHBAQEAgQBDgAGAQIEAgcCAgQBCAAEAQQCBAMGAQQCBAEGAAQBBAIKBAIBDAAEAQICAgEKBAQBCgAEAQQCAgECBAIHBAQEAgQBDgAGAQIEAgcCAgQBCAAEAQQCBAMGAQQCBAEGAAIBAgICAQIEDAEKAAQBAgICAQIHCgECBAIBCgACAQICBgECAwIBAgMCAQIEAgECAgIBBgAMAQIDBAECBAICBAEGAAIBAgICAQIDDgECAgIBBgACAQICAgECBAwBCgAEAQICAgECBwoBAgQCAQoAAgECAgYBAgMCAQIDAgECBAIBAgICAQYADAECAwQBAgQCAgQBBgACAQICAgECAw4BAgICAQQABAECBwIEBgECAwIBAgMGAQYAAgECAgwBAgMGAQoAFAECBAQBBgACAQQDAgECAwYBAgMCAQIEAgICAQQABAECAgIDBAECAwIBBAMCAQIHAgIEAQIABAECBwIEBgECAwIBAgMGAQYAAgECAgwBAgMGAQoAFAECBAQBBgACAQQDAgECAwYBAgMCAQIEAgICAQQABAECAgIDBAECAwIBBAMCAQIHAgIEAQIAAgECAgIEBgECAwIFBgECAwIBBgACAQICAgECAwYBAgMCAQIDBAEKAAYBAgMEAQQDBgECBAIBBAAEAQIDEAECAwIEBAECAAIBAgICAxIBAgQCAgIBAgACAQICAgQGAQIDAgUGAQIDAgEGAAIBAgICAQIDBgECAwIBAgMEAQoABgECAwQBBAMGAQIEAgEEAAQBAgMQAQIDAgQEAQIAAgECAgIDEgECBAICAgECAAIBAgIGAQIDAgUCBgIFCAEGAAIBAgIIAQIFAgYCBQIBAgMCAQgABAECAwYBAgUCBgIFAgMIAQQAAgECAgIDBAECAwIFAgYCBQYBAgQCAgIBAgACAQICBAMCAQIDAgUCBgIFBAECAwIEAgICAQIAAgECAgYBAgMCBQIGAgUIAQYAAgECAggBAgUCBgIFAgECAwIBCAAEAQIDBgECBQIGAgUCAwgBBAACAQICAgMEAQIDAgUCBgIFBgECBAICAgECAAIBAgIEAwIBAgMCBQIGAgUEAQIDAgQCAgIBAgACAQICAgECAwIBAgUGBgIFAgECAwIBBgAMAQYGBgEIAAIBAgICAwIBAgMCAQYGAgECAwIBCAACAQICAgMEAQIDBgYCAwQBAgQEAQIAAgECAgIDBAECAwYGAgMEAQIEAgICAQIAAgECAgIBAgMCAQIFBgYCBQIBAgMCAQYADAEGBgYBCAACAQICAgMCAQIDAgEGBgIBAgMCAQgAAgECAgIDBAECAwYGAgMEAQIEBAECAAIBAgICAwQBAgMGBgIDBAECBAICAgECAAIBAgIIAQIFAgYCBQIDCgEEAAIBAgMCAQIDAgECBQIGAgUIAQYAAgECAgIDBAECAwIFAgYCBQYBCAACAQICAgMGAQIFAgYCBQIDBAECBAIBBAACAQICBAMEAQIFAgYCBQIDAgECAwIEAgICAQIAAgECAggBAgUCBgIFAgMKAQQAAgECAwIBAgMCAQIFAgYCBQgBBgACAQICAgMEAQIDAgUCBgIFBgEIAAIBAgICAwYBAgUCBgIFAgMEAQIEAgEEAAIBAgIEAwQBAgUCBgIFAgMCAQIDAgQCAgIBAgACAQICAgECAwYBAgUCAwgBAgcCAQIABAECAwQBAgMCAQIDBgECAwIBBgACAQICAgMGAQQDBAECAwIBCAAEAQQDFAEEAAIBAgICAxIBAgQCAgIBAgACAQICAgECAwYBAgUCAwgBAgcCAQIABAECAwQBAgMCAQIDBgECAwIBBgACAQICAgMGAQQDBAECAwIBCAAEAQQDFAEEAAIBAgICAxIBAgQCAgIBAgAKAQIDAgECAwYBAgMCAgQBAgACAQICAgECAwQBAgMMAQYABAECAgIDEAEKAAIBAgICAwIBAgMGAQIDBAECAwIBBAAEAQICAgMCAQQDAgECAwQBAgQGAQIACgECAwIBAgMGAQIDAgIEAQIAAgECAgIBAgMEAQIDDAEGAAQBAgICAxABCgACAQICAgMCAQIDBgECAwQBAgMCAQQABAECAgIDAgEEAwIBAgMEAQIEBgEIAAIBAgMKAQIDAgECAgIBBAAEAQICAgECAwoBAgMEAQgAAgECAgIBAgMCAQIDAgECAwIBDgAEAQICAgMEAQIDDAEGAAIBAgIOAQIDBAEMAAIBAgMKAQIDAgECAgIBBAAEAQICAgECAwoBAgMEAQgAAgECAgIBAgMCAQIDAgECAwIBDgAEAQICAgMEAQIDDAEGAAIBAgIOAQIDBAEMAAIBAgIKAwQCBAEGAAQBAgICAQoDAgECBwIBCAAEAQQCBgMGAQ4ABAECAggBEAAEAQIHAgEEAAIBAgMGAQ4AAgECAgoDBAIEAQYABAECAgIBCgMCAQIHAgEIAAQBBAIGAwYBDgAEAQICCAEQAAQBAgcCAQQAAgECAwYBDgAEAQoCBgEKAAQBDgIEAQoABgEGAgIHAgICARAABgECBwIBFAAGAQQABgESAAQBCgIGAQoABAEOAgQBCgAGAQYCAgcCAgIBEAAGAQIHAgEUAAYBBAAGARQADgEQABIBEAAOARQABgE4AA4BEAASARAADgEUAAYBLgA=","codec":"rle-b64/1","palette":[[0,0,0],[18,10,35],[55,26,91],[120,55,178],[49,174,202],[153,231,240],[255,255,255],[224,112,250]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[18,10,35],[55,26,91],[120,55,178],[49,174,202],[153,231,240],[255,255,255],[224,112,250]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_cast_burst":{"schemaVersion":"vfx-asset/1","id":"vfx_cast_burst","label":"Cast Burst","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"indices":"TgAGAZoABgF6AAYBGgACAQIHAgEeAAYBVgAGARoAAgECBwIBHgAGAVYAAgECBwIBGgACAQIDAgEeAAIBAgcCAQoABgFGAAIBAgcCARoAAgECAwIBHgACAQIHAgEKAAYBRgACAQIDAgESAAYBAgACAQIEAgECAAYBDgAKAQIDAgEKAAIBAgcCAQYABgEEAAYBMAACAQIDAgESAAYBAgACAQIEAgECAAYBDgAKAQIDAgEKAAIBAgcCAQYABgEEAAYBMAACAQIEAgESAAIBAgcGAQIEBgECBwIBBgAKAQIHBAECAwIEAgEKAAYBBgACAQIDAgEEAAIBAgcCATAAAgECBAIBEgACAQIHBgECBAYBAgcCAQYACgECBwQBAgMCBAIBCgAGAQYAAgECAwIBBAACAQIHAgEQAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBBgACAQIHAgMEAQIDBAECAwIEBgESAAIBAgMCAQQABgEQAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBBgACAQIHAgMEAQIDBAECAwIEBgESAAIBAgMCAQQABgEOAAQBAgcEARQAAgECBwIBAgUCAQIHAgEQAAQBAgQGBQIEBAEIAAQBBAQCAwIBAgQCBQIEAgECAwIHAgESAAIBAgMCARgABAECBwQBFAACAQIHAgECBQIBAgcCARAABAECBAYFAgQEAQgABAEEBAIDAgECBAIFAgQCAQIDAgcCARIAAgECAwIBFgAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBAAGAQQEAgUCBgIFAgQGAQgADAECBQwBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBAAGAQQEAgUCBgIFAgQGAQgADAECBQwBDAACAQIHAgUCBgIFAgcCAQwAAgECBwIDAgQCBQYGAgUCBAIDAgcCAQIAAgECBwIDBgQCBQYGAgUGBAIDAgcIAAQBAgUGBgIFBAEKAAIBCAMCBQIGAgUIAwIBDAACAQIHAgUCBgIFAgcCAQwAAgECBwIDAgQCBQYGAgUCBAIDAgcCAQIAAgECBwIDBgQCBQYGAgUGBAIDAgcIAAQBAgUGBgIFBAEKAAIBCAMCBQIGAgUIAwIBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBgAGAQIEAgUCBgIFBAQGAQYADAECBQwBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBgAGAQIEAgUCBgIFBAQGAQYADAECBQwBDgAEAQIHBAEUAAIBAgcCAQIFAgECBwIBEAAEAQIEBgUCBAQBDAACAQIHAgMCAQIEAgUCBAIBAgMEBAQBDgACAQIDAgEYAAQBAgcEARQAAgECBwIBAgUCAQIHAgEQAAQBAgQGBQIEBAEMAAIBAgcCAwIBAgQCBQIEAgECAwQEBAEOAAIBAgMCARoABgEWAAYBAgQGAQ4ABAECAwQBAgQEAQIDBAEKAAYBAgQCAwQBAgMEAQIDAgcCAQQABgEEAAIBAgMCAQIABgESAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBCgAGAQIEAgMEAQIDBAECAwIHAgEEAAYBBAACAQIDAgECAAYBMgACAQIEAgESAAIBAgcGAQIEBgECBwIBDgACAQIEAgMEAQIHCgEEAAIBAgcCAQQAAgECAwIBAgACAQIHAgEyAAIBAgQCARIAAgECBwYBAgQGAQIHAgEOAAIBAgQCAwQBAgcKAQQAAgECBwIBBAACAQIDAgECAAIBAgcCATIAAgECAwIBEgAGAQIAAgECBAIBAgAGAQ4AAgECAwoBDAAGAQQABgECAAYBMgACAQIDAgESAAYBAgACAQIEAgECAAYBDgACAQIDCgEMAAYBBAAGAQIABgEyAAIBAgcCARoAAgECAwIBFgACAQIHAgFeAAIBAgcCARoAAgECAwIBFgACAQIHAgFeAAYBGgACAQIHAgEWAAYBXgAGARoAAgECBwIBFgAGATAA","codec":"rle-b64/1","palette":[[0,0,0],[24,12,36],[76,32,110],[161,64,196],[59,196,214],[255,221,128],[255,255,255],[255,143,92]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[24,12,36],[76,32,110],[161,64,196],[59,196,214],[255,221,128],[255,255,255],[255,143,92]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_roll_ball":{"schemaVersion":"vfx-asset/1","id":"vfx_roll_ball","label":"Roll Ball","frameDurationMs":80,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"/wD/ABAACgEWAAoBFgAKARYACgEWAAoBFgAKARYACgEWAAoBEgAGAQYCBgEOAAYBBgIGAQ4ABgEGAgYBDgAGAQYCBgEOAAYBBgIGAQ4ABgEGAgYBDgAGAQYCBgEOAAYBBgIGAQwABAECAgQEAgMCBAIDAgIEAQoABAECAgQEAgMEBAICBAEKAAQBBgICAwQEAgIEAQoABAECAgQDCAIEAQoABAECAgQEAgMCBAIDAgIEAQoABAECAgQEAgMEBAICBAEKAAQBBgICAwQEAgIEAQoABAECAgQDCAIEAQoAAgECAgIEAgIGBQICAgMCAgIBCgACAQICAgMCAgYFAgICBAICAgEKAAIBCgICBQICAgQCAgIBCgACAQICAgMKAgIDAgICAQoAAgECAgIEAgIGBQICAgMCAgIBCgACAQICAgMCAgYFAgICBAICAgEKAAIBCgICBQICAgQCAgIBCgACAQICAgMKAgIDAgICAQIACgECBAICAgUCBgoCDgEGAgIGAgIEBQICAgMOAQIDBAICBgICBAUCAgIEDgECAwQCAgYIAgIEDgECBAICAgUCBgoCDgEGAgIGAgIEBQICAgMOAQIDBAICBgICBAUCAgIEDgECAwQCAgYIAgIEBgECBwQBAgICAwICBgYKAgQBAgcEAQYCBgYGAgIDAgIEAQIHBAECAgIDAgIGBgICBAUCBAICBAECBwQBAgICAwICBgYCAgQFAgQCAgQBAgcEAQICAgMCAgYGCgIEAQIHBAEGAgYGBgICAwICBAECBwQBAgICAwICBgYCAgQFAgQCAgQBAgcEAQICAgMCAgYGAgIEBQIEAgIGAQIHAgEIAgIGDAIGAQIHAgECAgIDBAICBgwCBgECBwIBAgICAwQCAgYGAgIFAgMCAgYBAgcCAQICAgMEAgIGBgICBQIDAgIGAQIHAgEIAgIGDAIGAQIHAgECAgIDBAICBgwCBgECBwIBAgICAwQCAgYGAgIFAgMCAgYBAgcCAQICAgMEAgIGBgICBQIDAgICAQIABgEWAgIBAgACAQIHAgECAgIDEgIKAQICAgMOAgIDAgICAQIAAgECBwIBAgICAwoCBAUCBAICAgECAAYBFgICAQIAAgECBwIBAgICAxICCgECAgIDDgICAwICAgECAAIBAgcCAQICAgMKAgQFAgQCAgIBBAACAQIHAgEQAgIDBAECAAYBBAcQAgYBAgcGAQIDDgICAwgBAgcEAQIDAgICBwYCAgUCAgIEBAEEAAIBAgcCARACAgMEAQIABgEEBxACBgECBwYBAgMOAgIDCAECBwQBAgMCAgIHBgICBQICAgQEAQIABAECBwIBAgICBwoCAgMCAgIBBgACAQgHDgICAQIABgECBwIBAgICBw4CAgECAAIBCAcCAgIDCgICAwICAgEEAAQBAgcCAQICAgcKAgIDAgICAQYAAgEIBw4CAgECAAYBAgcCAQICAgcOAgIBAgACAQgHAgICAwoCAgMCAgIBBAACAQYHAgECBwoDAgIEAQYABAEIBwgDAgIEAQQAAgEGBwIBAgIEAwgCBAECAAQBCAcKAgIDAgIEAQQAAgEGBwIBAgcKAwICBAEGAAQBCAcIAwICBAEEAAIBBgcCAQICBAMIAgQBAgAEAQgHCgICAwICBAEEAAQBAgcCAQYHBgIGAQoABgECBwIBBgIGAQYABAEGBwQBBgIGAQYABgECBwYBBgIGAQYABAECBwIBBgcGAgYBCgAGAQIHAgEGAgYBBgAEAQYHBAEGAgYBBgAGAQIHBgEGAgYBCAAIAQIHCgESAA4BDAAEAQIHDgEOAAYBAgAKAQwACAECBwoBEgAOAQwABAECBw4BDgAGAQIACgESAAYBNgAGAT4ABgE2AAYBNAA=","codec":"rle-b64/1","palette":[[0,0,0],[13,24,38],[28,65,89],[44,130,153],[99,202,203],[190,235,220],[255,255,255],[235,170,94]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[13,24,38],[28,65,89],[44,130,153],[99,202,203],[190,235,220],[255,255,255],[235,170,94]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_skid_dust":{"schemaVersion":"vfx-asset/1","id":"vfx_skid_dust","label":"Skid Dust","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"/wD/AP8A/wD/AP8A/wARAA4BUAAOARQADgFQAA4BEgAEAQQDAgUEAwgBDAAKAQIACgECABABFAAEAQQDAgUEAwQBEAAEAQQDAgUEAwgBDAAKAQIACgECABABFAAEAQQDAgUEAwQBDgAEAQIDAgUEBwQFBgMEAQIACgECAwIFAgMGAQYDBgECAwQBAgMCBQIDDgEEAAYBAgMCBQQHBAUCAwYBCgAEAQIDAgUEBwQFBgMEAQIACgECAwIFAgMGAQYDBgECAwQBAgMCBQIDDgEEAAYBAgMCBQQHBAUCAwYBCAAEAQQDCAcCBQQGAgUCAwYBAgMEAQIDBAcCBQIDAgECAwQGAgUEAwYFAgMEBwIFAgMEAQYDBAECAAIBAgMEBQgHAgUGAwQBBgAEAQQDCAcCBQQGAgUCAwYBAgMEAQIDBAcCBQIDAgECAwQGAgUEAwYFAgMEBwIFAgMEAQYDBAECAAIBAgMEBQgHAgUGAwQBBAAEAQIDBAUQBwIFAgMCAQIDAgUCAwIBAgUGBwIFAgMCBQYHBAUEBwQFBgcCBQIBAgMEBQIHAgMGAQIFDgcGBQIHBAECAAQBAgMEBRAHAgUCAwIBAgMCBQIDAgECBQYHAgUCAwIFBgcEBQQHBAUGBwIFAgECAwQFAgcCAwYBAgUOBwYFAgcIAQIDBAcCBRIHBAMEBwIFBAMEBwIFBAMIBwIFCAcCBQQHAgUCAwIBAgMEBwIFAgcEAQIDFAcCBQIDAgcGAQIDBAcCBRIHBAMEBwIFBAMEBwIFBAMIBwIFCAcCBQQHAgUCAwIBAgMEBwIFAgcEAQIDFAcCBQIDAgcEAQYEAgcCBBAHAgUCAwIBAgQCBwgEAgUGBAgHAgUIBwIFAgQCBQgEBAcCBQIDBAECBA4HAgUEBwIFAgQGAQYEAgcCBBAHAgUCAwIBAgQCBwgEAgUGBAgHAgUIBwIFAgQCBQgEBAcCBQIDBAECBA4HAgUEBwIFAgQMAQIDAgEEAwIFBAMEBwIFAgMGAQIDEAECAwQHAgUEAwQHAgUCAwwBBgMIAQIDBAcCBQIDAgUKAwQBAgAIAQIDAgEEAwIFBAMEBwIFAgMGAQIDEAECAwQHAgUEAwQHAgUCAwwBBgMIAQIDBAcCBQIDAgUKAwQBCAAQAQYDBAECAAYBDAAEAQYDBgECAwYBCAAKAQQABgECAxIBCgAQAQYDBAECAAYBDAAEAQYDBgECAwYBCAAKAQQABgECAxIBBAA=","codec":"rle-b64/1","palette":[[0,0,0],[25,34,54],[55,82,111],[104,140,164],[166,195,205],[246,222,182],[255,249,227],[230,149,82]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[25,34,54],[55,82,111],[104,140,164],[166,195,205],[246,222,182],[255,249,227],[230,149,82]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_arrow_shot":{"schemaVersion":"vfx-asset/1","id":"vfx_arrow_shot","label":"Wind Arrow Trail","frameDurationMs":60,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AP8A/wAaAAQBHQAEAR0ABAE5AAEBAgICAwEBGwABAQICAgMBARsAAQECAgIDAQEaAAQBEAALAQICAgMCARAACwECAgIDAgEQAAsBAgICAwIBGAABAQICAgMBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ0ACwECAgIDAgEHAAcBAgIEAwQGAQQCAQIDAQYBBAIBBwAHAQICBAMEBgEEAgECAwEGAQQCAQcABwECAgQDBAYBBAIBAgMBBgEEAgELAAEBAgIEAwUEAgECAwIEAQEFAAEBAgIFAwsGAgQEBgIEAQEFAAEBAgIFAwsGAgQEBgIEAQEFAAEBAgIFAwsGAgQEBgIEBQAHAQICBAMEBgEEAgECAwEGAQQCAQEABAECAgUDEgYBBAEBAgAEAQICBQMSBgEEAQECAAQBAgIFAxIGAQQEAAEBAgIFAwsGAgQEBgIEAQECAgcDFAYBBAEBAQABAQICBwMUBgEEAQEBAAEBAgIHAxQGAQQBAAQBAgIFAxIGAQQBAQICBwMUBgEEAQEBAAEBAgIHAxQGAQQBAQEAAQECAgcDFAYBBAEBAgIHAxQGAQQFAQICBQMSBgEEAQECAAQBAgIFAxIGAQQBAQIABAECAgUDEgYBBAEBAgIHAxQGAQQBAQMAAQECAgUDCwYCBAQGAgQBAQUAAQECAgUDCwYCBAQGAgQBAQUAAQECAgUDCwYCBAQGAgQBAAQBAgIFAxIGAQQBAQQABwECAgQDBAYBBAIBAgMBBgEEAgEHAAcBAgIEAwQGAQQCAQIDAQYBBAIBBwAHAQICBAMEBgEEAgECAwEGAQQCAQQAAQECAgUDCwYCBAQGAgQBAQoAAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQYABwECAgQDBAYBBAIBAgMBBgEEAgEMAAsBAgICAwIBEAALAQICAgMCARAACwECAgIDAgENAAEBAgIEAwUEAgECAwIEAQEXAAEBAgICAwEBGwABAQICAgMBARsAAQECAgIDAQEPAAsBAgICAwIBGQAEAR0ABAEdAAQBGgABAQICAgMBAXsABAH/AP8A/wCIAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_dual_cross":{"schemaVersion":"vfx-asset/1","id":"vfx_dual_cross","label":"Twin Cross Slash","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AAcAAwEPAAQBaQABAQICAQMBAQ0AAQECAgIDAQEKAAMBDwAEASgAAwEPAAQBCgABAQICAQMEAQgAAwECAgIDAQEJAAEBAgIBAwEBDQABAQICAgMBAQgAAwEPAAQBCAABAQICAQMBAQ0AAQECAgIDAQEKAAIBAQMEBAIBBAACAQMEAgMCAQoAAQECAgEDBAEIAAMBAgICAwEBBwABAQICAQMBAQ0AAQECAgIDAQEHAAEBAgIBAwQBCAADAQICAgMBAQwAAQECAwIGAgQBAQIAAQECBAIGAQMCAQ0AAgEBAwQEAgEEAAIBAwQCAwIBCAABAQICAQMEAQgAAwECAgIDAQEIAAIBAQMEBAIBBAACAQMEAgMCAQ0AAQECAwMGAQQEAQEEAwYBAwEBEAABAQIDAgYCBAEBAgABAQIEAgYBAwIBCwACAQEDBAQCAQQAAgEDBAIDAgELAAEBAgMCBgIEAQECAAEBAgQCBgEDAgEQAAIBAgMCBgQEAgYCAwEBEQABAQIDAwYBBAQBAQQDBgEDAQEOAAEBAgMCBgIEAQECAAEBAgQCBgEDAgENAAEBAgMDBgEEBAEBBAMGAQMBARIAAQECAwgGAgMBARIAAgECAwIGBAQCBgIDAQEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAgECAwIGBAQCBgIDAQEUAAIBAQQGBgEEAgEUAAEBAgMIBgIDAQEQAAIBAgMCBgQEAgYCAwEBEQABAQIDCAYCAwEBFAACAQEEBgYBBAIBFQACAQEEBgYBBAIBEgABAQIDCAYCAwEBEgACAQEEBgYBBAIBFAABAQIDCAYCAwEBFAACAQEEBgYBBAIBEwACAQEEBgYBBAIBEwACAQEEBgYBBAIBEwACAQIDAgYEBAIGAgMBARMAAQECAwgGAgMBARIAAgEBBAYGAQQCARIAAQECAwgGAgMBAREAAQECAwMGAQQEAQEEAwYBAwEBEQACAQIDAgYEBAIGAgMBAREAAQECAwgGAgMBARAAAgECAwIGBAQCBgIDAQERAAEBAgMCBgIEAQECAAEBAgQCBgEDAgEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAgECAwIGBAQCBgIDAQEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAQEBAwMGAQQCAQQAAgEBBAIGAgMBAQ4AAQECAwIGAgQBAQIAAQECBAIGAQMCAQ0AAQECAwMGAQQEAQEEAwYBAwEBDgABAQIDAgYCBAEBAgABAQIEAgYBAwIBDQACAQEDAgYCBAEBBgABAQIEAQYCAwIBDAABAQEDAwYBBAIBBAACAQEEAgYCAwEBDAABAQIDAgYCBAEBAgABAQIEAgYBAwIBDAABAQEDAwYBBAIBBAACAQEEAgYCAwEBCwABAQICAQMBBgEEAgEIAAIBAQQCAwICAQEKAAIBAQMCBgIEAQEGAAEBAgQBBgIDAgEKAAEBAQMDBgEEAgEEAAIBAQQCBgIDAQEKAAIBAQMCBgIEAQEGAAEBAgQBBgIDAgEJAAIBAgIBAwIEAQEKAAEBAQQCAwICAgEIAAEBAgIBAwEGAQQCAQgAAgEBBAIDAgIBAQgAAgEBAwIGAgQBAQYAAQECBAEGAgMCAQgAAQECAgEDAQYBBAIBCAACAQEEAgMCAgEBBgACAQICAgMDAQwAAwECAwICAgEFAAIBAgIBAwIEAQEKAAEBAQQCAwICAgEGAAEBAgIBAwEGAQQCAQgAAgEBBAIDAgIBAQYAAgECAgEDAgQBAQoAAQEBBAIDAgICAQQAAQECAgQBEgAEAQICAQECAAIBAgICAwMBDAADAQIDAgICAQMAAgECAgEDAgQBAQoAAQEBBAIDAgICAQMAAgECAgIDAwEMAAMBAgMCAgIBAgABAQICAQEYAAEBAgIBAQEAAQECAgQBEgAEAQICAQACAQICAgMDAQwAAwECAwICAgEBAAICBAESAAQBAgIBAQIAAgEaAAIBAgABAQICAQEYAAEBAgIBAQICBAESAAQBAgIBAQICAQEYAAEBAgIBASMAAgEaAAMBAgIBARgAAQECAgMBGgACAUMAAgEaAAIB/wD/ACMA","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_exhaust_sweat":{"schemaVersion":"vfx-asset/1","id":"vfx_exhaust_sweat","label":"Exhausted Sweat & Puff","frameDurationMs":90,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[20,26,44],[54,82,130],[110,150,200],[170,205,240],[220,240,255],[255,255,255],[255,190,120]],"indices":"/wD/AAcABwE3AAcBOgABAQMCBAQBATUAAQEEAgMEAQE5AAEBAwIDBgEEAQE1AAEBBAICBgEEAQE2AAQBAwIDBgEEBAEVAAcBFAADAQQCAgYBBAQBFQAHARYABQEHBgUBEwABAQMCBAQBARMAAwEHBgUBEwABAQQCAwQBARUABQEHBgUBEwABAQMCAwYBBAEBEwADAQcGBQETAAEBBAICBgEEAQEVAAUBBwYFARMAAQEDAgMGAQQBARMAAwEHBgUBEwABAQQCAgYBBAEBFQAFAQcGBQEQAAQBAwIDBgEEBAEQAAMBBwYFAREAAwEEAgIGAQQEARMADwEQAAUBBwYFAQ8ADgESAAMBBwYFARUACQETAAUBBwYFAREACQEVAAMBBwYFARUACQETAAUBBwYFAREACQEVAAMBBwYFARUACQEHAAcBBQAFAQcGBQEGAAgBAwAJAQsABwEDAAMBBwYFARYABwEHAAEBAwIEBAEBBQAPAQYAAQEEAgQDAQEDAAcBCwABAQMCBAQBAQIADgElAAEBAwIDBgEEAQEIAAkBCQABAQQCBAMBARUAAQEDAgMGAQQBAQQACQEoAAEBAwIDBgEEAQEIAAkBCQABAQQCBAMBARUAAQEDAgMGAQQBAQQACQElAAQBAwIDBgEEBAEFAAkBCQABAQQCBAMBARIABAEDAgMGAQQDAQIACQEOAAcBDwABAQQCBwYEAgEBBQAHAQoAAQEIAgEBEQABAQQCBwYDAgMABwEOAAEBBAIDAw8AAQEEAgcGBAIBARYAAQEIAgEBEQABAQQCBwYDAhgAAQEEAgMDDwABAQQCBwYEAgEBFgABAQgCAQERAAEBBAIHBgMCGAABAQQCAwMQAAQBBwIEARgACAETAAQBBwIDARkABwETAAEBBwIBATkAAQEHAgEBNQABAQcCAQE5AAEBBwIBATUAAQEHAgEBOQABAQcCAQE2AAcBOwAHAf8A/wAlAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[20,26,44],[54,82,130],[110,150,200],[170,205,240],[220,240,255],[255,255,255],[255,190,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_heavy_smash":{"schemaVersion":"vfx-asset/1","id":"vfx_heavy_smash","label":"Heavy Cleave Impact","frameDurationMs":70,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"indices":"hQAHARoABwFXAAEBAgIFAwEBGAABAQICBQMBARgABwEYAAcBGAABAQICBQMGARMAAQECAgUDBgESAAEBAgIFAwEBFgABAQICBQMBARgAAwECAgQDBAQBARMAAwECAgQDBAQBAREAAQECAgUDBgERAAEBAgIFAwYBFQABAQICBAMDBgEEBQERAAEBAgIEAwMGAQQFAQ4AAwECAgQDBAQBAREAAwECAgQDBAQBARUABAECAgQDBQQBAREABAECAgQDBQQBAQ8AAQECAgQDAwYBBAUBDwABAQICBAMDBgEEBQEUAAEBAgIEAwQGAQQEAREAAQECAgQDBAYBBAQBDQAEAQICBAMFBAEBDwAEAQICBAMFBAEBFAACAQICBAMDBgQEAgEQAAIBAgIEAwMGBAQCAQ4AAQECAgQDBAYBBAQBDwABAQICBAMEBgEEBAETAAIBBAMHBgIEAQERAAIBBAMHBgIEAQEOAAIBAgIEAwMGBAQCAQ4AAgECAgQDAwYEBAIBEgABAQQDCAYBBAIBEQABAQQDCAYBBAIBDwACAQQDBwYCBAEBDwACAQQDBwYCBAEBEgACAQQDBwYCBAEBEQACAQQDBwYCBBAAAQEEAwgGAQQCAQ8AAQEEAwgGAQQCARIAAQEEAwgGAQQBARIAAQEEAwgGAQQRAAIBBAMHBgIEEAACAQQDBwYCBAEBEQABAQQDCAYBBAEBEgABAQQDCAYBBBIAAQEEAwgGAQQRAAEBBAMIBgEEAQERAAEBBAMIBgEEAQESAAEBBAMIBgEEEgABAQQDCAYBBBEAAQEEAwgGAQQBAREAAQEEAwgGAQQBARIAAQEEAwgGAQQSAAEBBAMIBgEEEQABAQQDCAYBBAEBEAACAQQDCAYBBAEBEQACAQQDCAYBBBIAAQEEAwgGAQQRAAEBBAMIBgEEAQEPAAEBBAMKBgEEAQEQAAEBBAMKBgEEEQACAQQDCAYBBBAAAgEEAwgGAQQBAQ4AAgEEAwkGAgQBAQ8AAgEEAwkGAgQQAAEBBAMKBgEEDwABAQQDCgYBBAEBDQABAQICBAMIBgEEAgEPAAEBAgIEAwgGAQQCAQ8AAgEEAwkGAgQOAAIBBAMJBgIEAQEMAAIBAgIEAwcGAgQBAQ8AAgECAgQDBwYCBAEBDwABAQICBAMIBgEEAgENAAEBAgIEAwgGAQQCAQwAAQECAgQDCAYBBAIBDwABAQICBAMIBgEEAgEPAAIBAgIEAwcGAgQBAQ0AAgECAgQDBwYCBAEBCgAEAQICBAMFBgQEAQENAAQBAgIEAwUGBAQBAQ8AAQECAgQDCAYBBAIBDQABAQICBAMIBgEEAgEIAAMBBAIEAwQGAwQGAQkAAwEEAgQDBAYDBAYBCwAEAQICBAMFBgQEAQELAAQBAgIEAwUGBAQBAQgAAQEDAgYDBQYBBAMBAQABAQICAgMBAQcAAQEDAgYDBQYBBAMBAQABAQICAgMBAQcAAwEEAgQDBAYDBAYBBwADAQQCBAMEBgMEBgEGAAIBAwIGAwYEAQEBAAMBAgICAwEBBgACAQMCBgMGBAEBAQADAQICAgMBAQYAAQEDAgYDBQYBBAMBAQABAQICAgMBAQUAAQEDAgYDBQYBBAMBAQABAQICAgMBAQQAAQECAgMDAwYBBAgBAQABAQECAgMDBgEEAQEFAAEBAgIDAwMGAQQIAQEAAQEBAgIDAwYBBAEBBQACAQMCBgMGBAEBAQADAQICAgMBAQQAAgEDAgYDBgQBAQEAAwECAgIDAQEDAAIBAgIDAwQEAQEHAAIBAQICAwQEAQEEAAIBAgIDAwQEAQEHAAIBAQICAwQEAQEEAAEBAgIDAwMGAQQIAQEAAQEBAgIDAwYBBAEBAwABAQICAwMDBgEECAEBAAEBAQICAwMGAQQBAQIAAQECAgMGAQQFAQcAAQEDAwEGAQQEAQQAAQECAgMGAQQFAQcAAQEDAwEGAQQEAQQAAgECAgMDBAQBAQcAAgEBAgIDBAQBAQIAAgECAgMDBAQBAQcAAgEBAgIDBAQBAQIAAQECAgQEAQELAAEBAwMCBAEBBwABAQICBAQBAQsAAQEDAwIEAQEGAAEBAgIDBgEEBQEHAAEBAwMBBgEEBAECAAEBAgIDBgEEBQEHAAEBAwMBBgEEBAEEAAYBDQAFAQkABgENAAUBBwABAQICBAQBAQsAAQEDAwIEAQEFAAEBAgIEBAEBCwABAQMDAgQBAUgABgENAAUBBwAGAQ0ABQEHAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_lance_thrust":{"schemaVersion":"vfx-asset/1","id":"vfx_lance_thrust","label":"Piercing Lance Spiral","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AP8A/wAPAAMBHgADAR4AAwE4AAMBAgIBAwIBGQADAQICAQMCARkAAwECAgEDAgEaAAMBGAABAQECBAMBBgIEAQEXAAEBAQIEAwEGAgQBARcAAQEBAgQDAQYCBAEBFgADAQICAQMCARIABQEBAgQDAgYBBAUBDwAFAQECBAMCBgEEBQEPAAUBAQIEAwIGAQQFAREAAQEBAgQDAQYCBAEBEAABAQICBAMFBgMDBAQBAQ0AAQECAgQDBQYDAwQEAQENAAEBAgIEAwUGAwMEBAEBDAAFAQECBAMCBgEEBQEKAAMBAgIEAwUGAwMDBgEEBAEIAAMBAgIEAwUGAwMDBgEEBAEIAAMBAgIEAwUGAwMDBgEEBAEIAAEBAgIEAwUGAwMEBAEBCQACAgMDEAYEBAUBAgABAQICAwMQBgQEBQECAAEBAgIDAxAGBAQFAQEAAwECAgQDBQYDAwMGAQQEAQYAAwMWBgUEAQEBAAEBAwMWBgUEAQEBAAEBAwMWBgUEAQECAgMDEAYEBAUBAQADAxYGBQQBAQEAAQEDAxYGBQQBAQEAAQEDAxYGBQQBAQMDFgYFBAEBAgIDAxAGBAQFAQIAAQECAgMDEAYEBAUBAgABAQICAwMQBgQEBgEDAxYGBQQEAQICBAMFBgMDAwYBBAQBCAADAQICBAMFBgMDAwYBBAQBCAADAQICBAMFBgMDAwYBBAQBBQABAQICAwMQBgQEBQEDAAEBAgIEAwUGAwMEBAEBDQABAQICBAMFBgMDBAQBAQ0AAQECAgQDBQYDAwQEAQEJAAMBAgIEAwUGAwMDBgEEBAEJAAUBAQIEAwIGAQQFAQ8ABQEBAgQDAgYBBAUBDwAFAQECBAMCBgEEBQEMAAEBAgIEAwUGAwMEBAEBEAABAQECBAMBBgIEAQEXAAEBAQIEAwEGAgQBARcAAQEBAgQDAQYCBAEBEQAFAQECBAMCBgEEBQESAAMBAgIBAwIBGQADAQICAQMCARkAAwECAgEDAgEWAAEBAQIEAwEGAgQBARkAAwEeAAMBHgADARkAAwECAgEDAgF7AAMB/wD/AP8AlAA=","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_punch_burst":{"schemaVersion":"vfx-asset/1","id":"vfx_punch_burst","label":"Quick Punch Impact","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"indices":"CAAHARoABwEaAAcBNgABAQQCAwMBARgAAQEEAgMDAQEYAAEBBAIDAwEBFwAHARcAAQEEAgMDAQEYAAEBBAIDAwEBGAABAQQCAwMBARYAAQEEAgMDAQEWAAEBBAIDAwMBFgABAQQCAwMDARYAAQEEAgMDAwEUAAEBBAIDAwEBFwAEAQMDAwQBARYABAEDAwMEAQEWAAQBAwMDBAEBEwABAQQCAwMDARgAAQEDAwIGAQQBARkAAQEDAwIGAQQBARkAAQEDAwIGAQQBARQABAEDAwMEAQEXAAEBAwMCBgEEAQEZAAEBAwMCBgEEAQEZAAEBAwMCBgEEAQEXAAEBAwMCBgEEAQEOAAYBAwABAQMDAgYBBAQBDQAGAQMAAQEDAwIGAQQEAQ0ABgEDAAEBAwMCBgEEBAEUAAEBAwMCBgEEAQENAAEBAwIDAwEBAwADAQEEAgYEBAEBCwABAQMCAwMBAQMAAwEBBAIGBAQBAQsAAQEDAgMDAQEDAAMBAQQCBgQEAQEKAAYBAwABAQMDAgYBBAQBCgABAQMCAwMBAQUAAQEBBAUGAQQBAQsAAQEDAgMDAQEFAAEBAQQFBgEEAQELAAEBAwIDAwEBBQABAQEEBQYBBAEBCQABAQMCAwMBAQMAAwEBBAIGBAQBAQkAAQEDAgMDAQEFAAEBAwQDBgEEAwEJAAEBAwIDAwEBBQABAQMEAwYBBAMBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQcAAQEDAgMDAQEFAAEBAQQFBgEEAQEKAAMBAwMBAQYAAwEBBAMGAwQBAQkAAwEDAwEBBgADAQEEAwYDBAEBCQADAQMDAQEGAAMBAQQDBgMEAQEGAAEBAwIDAwEBBQABAQMEAwYBBAMBCgABAQMDAQEIAAEBAQQFBgEEAQELAAEBAwMBAQgAAQEBBAUGAQQBAQsAAQEDAwEBCAABAQEEBQYBBAEBBwADAQMDAQEGAAMBAQQDBgMEAQEJAAEBAwMBAQgAAQEBBAUGAQQDAQkAAQEDAwEBCAABAQEEBQYBBAMBCQABAQMDAQEIAAEBAQQFBgEEAwEHAAEBAwMBAQgAAQEBBAUGAQQBAQkAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQgAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQgAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQYAAQEDAwEBCAABAQEEBQYBBAMBBwABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEEBgYDBAEBCAABAQEEAQYBBAEBCAABAQEEBgYDBAEBCAABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQMDAQEIAAEBAQQFBgEEAwEJAAEBAwMBAQgAAQEBBAUGAQQDAQkAAQEDAwEBCAABAQEEBQYBBAMBBwABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQMDAQEIAAEBAQQFBgEEAQELAAEBAwMBAQgAAQEBBAUGAQQBAQsAAQEDAwEBCAABAQEEBQYBBAEBCQABAQMDAQEIAAEBAQQFBgEEAwEFAAMBAwMBAQYAAwEBBAMGAwQBAQkAAwEDAwEBBgADAQEEAwYDBAEBCQADAQMDAQEGAAMBAQQDBgMEAQEJAAEBAwMBAQgAAQEBBAUGAQQBAQYAAQEDAgMDAQEFAAEBAwQDBgEEAwEJAAEBAwIDAwEBBQABAQMEAwYBBAMBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQgAAwEDAwEBBgADAQEEAwYDBAEBBgABAQMCAwMBAQUAAQEBBAUGAQQBAQsAAQEDAgMDAQEFAAEBAQQFBgEEAQELAAEBAwIDAwEBBQABAQEEBQYBBAEBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQcAAQEDAgMDAQEDAAMBAQQCBgQEAQELAAEBAwIDAwEBAwADAQEEAgYEBAEBCwABAQMCAwMBAQMAAwEBBAIGBAQBAQkAAQEDAgMDAQEFAAEBAQQFBgEEAQEKAAYBAwABAQMDAgYBBAQBDQAGAQMAAQEDAwIGAQQEAQ0ABgEDAAEBAwMCBgEEBAEKAAEBAwIDAwEBAwADAQEEAgYEBAEBEwABAQMDAgYBBAEBGQABAQMDAgYBBAEBGQABAQMDAgYBBAEBDgAGAQMAAQEDAwIGAQQEARQAAQEDAwIGAQQBARkAAQEDAwIGAQQBARkAAQEDAwIGAQQBARcAAQEDAwIGAQQBARQABAEDAwMEAQEWAAQBAwMDBAEBFgAEAQMDAwQBARcAAQEDAwIGAQQBARMAAQEEAgMDAwEWAAEBBAIDAwMBFgABAQQCAwMDARUABAEDAwMEAQETAAEBBAIDAwEBGAABAQQCAwMBARgAAQEEAgMDAQEWAAEBBAIDAwMBFAABAQQCAwMBARgAAQEEAgMDAQEYAAEBBAIDAwEBFgABAQQCAwMBARcABwEaAAcBGgAHARcAAQEEAgMDAQEPAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_sprint_legs":{"schemaVersion":"vfx-asset/1","id":"vfx_sprint_legs","label":"Cartoon Speed-Legs Wheel","frameDurationMs":80,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,20,38],[22,70,110],[42,140,190],[110,210,240],[190,240,255],[255,255,255],[255,225,120]],"indices":"/wD/AP8A/wALABIBDgASAQ4AEgEOABIBDQAFAQkEBgEMAAEBAwIMAQMCAQEMAAUBCQQGAQwAAQEDAgMBAQIDAwUBAwIBAQoABwEJBggBCAADAQMCDAEDAgMBCAAHAQMGAwQDBggBCAADAQMCAwEBAgMDBQEDAgMBBgAFAQEGAgQBAQICAwMBAQMCBQYEAQUABQEBBgIEBAIFAQECAwMCAQMEAQEFAAUBBAYDAgMBAwIFBgQBBQAFAQEGAgQBAgIBAQICAwEGAgIBAQICAwQEAQQAAwEDBgECAwECAgEDAgYBAgMBAgIBAwUGAgEDAAMBAwYBAgUBAQICAwEEAgEBAgIDAQYCAwEBAgYCAQMAAwEDBgEBAgIDAwEBAgIBAwMBAgIBAwUGAgEDAAMBAwYBAgYBAgIBAwIBAQICAwMBAQICBgIBAwADAQMGAQIDAQICAQMCBgECAwECAgEDBQYDAQIAAwEDBgECAgECAAEBAQICAwEGAgEBAgIDAQYCAwEBAgYDAQIAAwEDBgEBAgIDAwEBAgIBAwMBAgIBAwUGAwECAAMBAwYBAgEBAQAEAQICAQMCAQECAgMBAQEAAQEBAgIGAwEBAAIBAwYCAgEBAgAEAQICAQMCAgEDAwECAgQGBQEDBgIEAwIDAQECAgYBAwICAQMGAQICAQYFAQMGAgIBAQICAQMCBgECAgEBBgIDAQIDAQICBAYEAQEEAwYCAgEBAQABAQECAgMBBgIEAQIDAQMCAwECBAEGAgQDAQIGAwIBAQMAAgEBAgIDAwYBAgEBAgACAQMCAQYEAQEEAgYBAgMBAgIBAwMBAgIDBgECAwEDAgQGAQQDAQIGAwIGAQECAgMDBgEBAgIBAwIGAQECAgEGBAEBAgIGAQICAQIAAQEBBAIDAQIDAQICAQMDBgICAwEBAgEGAQQDAQIGAwIBAQIAAwEBAgIDAwYBAgEBAgACAQMCAQYEAQEEAgYBAgMBAgIBAwMBAgIDBgECAQEBAAEBAwIEBgEEAwECBgMCAQEBAAQBAQICAwMGAQECAgEDAgYBAQICAQYEAQECAgYBAgMBAQABAQEEAgMBAgEBAQABAQICAQMCBgEEAgIDAQECAQYBBAMBAwYCAgMBAQICAwECAgMEAQIAAQECAgQGBQECBgECAgEBAgIDAQYCAgEBAgIBAwIEAQIDAQMCAwYFAQMGAgIEAQICAQMCAgEDAwECAgMDAQEDBgUBAwYDAgMBAwIDAQICAQMFAQECAgQBBgMBAQADAQMGAQQCAwMBAQICAwEGAgMDAQECBQYDAQIAAwEBBgMBAwICAQECAgMDAQECAgMBBAMGBQECAAMBAwYBBAIDAwEBAgIDAQECAgEDAwECAgMGAwECAAMBBAYCAwYBAQICAwEGAgMBAQICAwYDAQIAAwEEBgIDAwEBAgIDAQYCAwMBAQIFBgIBAwADAQEGAwEDAgIBAQICAwEBAQABAQECAgMEBgQBAwADAQQGAgMDAQECAgMBAQICAQMDAQICAwYCAQMAAwEEBgIDBgEBAgIDAQYCAwEBAgIDBgIBBAAFAQMGAQQDAgIBAwMBAgIBAwYEAQUABQEGBgMCAwEDAgMGBAEFAAUBAwYBBAkCAgYBBAIGBAEFAAUBAwYBBAMCAgEBAgMDAgEDBgQBBwAHAQkGCAEIAAMBAwIMAQMCAwEIAAcBCQYIAQgAAwEDAgwBAwIDAQoABQEJBAYBDAABAQMCDAEDAgEBDAAFAQkEBgEMAAEBAwIMAQMCAQENABIBDgASAQ4AEgEOABIB/wD/AP8A/wALAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,20,38],[22,70,110],[42,140,190],[110,210,240],[190,240,255],[255,255,255],[255,225,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_sprint_wind":{"schemaVersion":"vfx-asset/1","id":"vfx_sprint_wind","label":"Cartoon Sprint Speed Lines","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wCJABcBAgAUARYAFAECABcBDwABAQMCBwMNBAIBAwIHAwoEAQEUAAEBAwIEAw0EAgEDAgcDDQQBAQ4AAQEDAgcDDAYBBAIBAwIHAwkGAQQBARQAAQEDAgQDDAYBBAIBAwIHAwwGAQQBAQ4AAQEDAgcDDAYBBAIBAwIHAwkGAQQBARQAAQEDAgQDDAYBBAIBAwIHAwwGAQQBAQ4AAQEDAgcDDQQCAQMCBwMKBAEBFAABAQMCBAMNBAIBAwIHAw0EAQEPABcBAgAUARYAFAECABcB/wD/AAsAGwEMABcBBQAYAQ8AFAEBAAEBAwIHAxEEAQEKAAEBAwIHAw0EAQEDAAEBBAIGAw4EAQENAAEBAwIEAw0EAgEDAgcDEAYBBAEBCgABAQMCBwMMBgEEAQEDAAEBBAIGAw0GAQQBAQ0AAQEDAgQDDAYBBAIBAwIHAxAGAQQBAQoAAQEDAgcDDAYBBAEBAwABAQQCBgMNBgEEAQENAAEBAwIEAwwGAQQCAQMCBwMRBAEBCgABAQMCBwMNBAEBAwABAQQCBgMOBAEBDQABAQMCBAMNBAEBAQAbAQwAFwEFABgBDwAUAf8A/wAOABEBBQAUAQwAFAEPABQBEgABAQMCBAMKBAEBAwABAQMCBAMNBAEBCgABAQMCBwMKBAEBDQABAQQCBgMKBAEBEQABAQMCBAMJBgEEAQEDAAEBAwIEAwwGAQQBAQoAAQEDAgcDCQYBBAEBDQABAQQCBgMJBgEEAQERAAEBAwIEAwkGAQQBAQMAAQEDAgQDDAYBBAEBCgABAQMCBwMJBgEEAQENAAEBBAIGAwkGAQQBAREAAQEDAgQDCgQBAQMAAQEDAgQDDQQBAQoAAQEDAgcDCgQBAQ0AAQEEAgYDCgQBARIAEQEFABQBDAAUAQ8AFAH/AIkA","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_torch_flame_stk":{"schemaVersion":"vfx-asset/1","id":"vfx_torch_flame_stk","label":"Sticker Torch Flame (No Outline)","kind":"sticker-prop-flame","tags":["sticker","prop-flame","torch","emissive"],"frameDurationMs":100,"loop":true,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"palette":[[0,0,0],[34,14,14],[110,30,20],[200,70,20],[250,150,40],[255,220,120],[255,252,230],[255,80,60]],"indices":"DAAEASAABAEUAAQBIAAEATsAAQEEAwEBHgABAQQDAQESAAEBBAMBAR4AAQEEAwEBOgABAQQDAQEeAAEBBAMBARIAAQEEAwEBHgABAQQDAQE6AAEBBAMBAR4AAQEEAwEBEgABAQQDAQEeAAEBBAMBAToAAQEEAwQBFAAEAQMAAQEEAwEBEgABAQQDBAEbAAEBBAMEATgABAEEAwEBEgABAQQDAQEDAAQBFAAEAQQDAQEbAAQBBAMBAToAAQEEAwEBEgABAQQDAQEeAAEBBAMBAR4AAQEEAwEBMwAEAQMAAQEEAwEBEgABAQQDAQEDAAQBFAAEAQQDAQEbAAQBBAMBARMADwEQAAEBBAMBAQMABAEUAAQBAwABAQQDAQESAAEBBAMEARsAAQEEAwQBEwABAQQCCAMDAgEBDwABAQQDAQEiAAEBBAMBARIAAQEEAwEBHgABAQQDAQEWAAEBBAIIAwMCAQEPAAEBBAMBASIAAQEEAwEBEgABAQQDAQEeAAEBBAMBARYAAQEEAggDAwIBAQ8AAQEEAwQBHAAEAQQDAQESAAEBBAMEARsAAQEEAwQBEQADAQQCCAMDAgQBDQAEAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDBAEUAAQBCAMBARIAAQEIAwQBFwABAQgDAwENAAEBAwIEAwgGAwMEAgEBDwABAQgDAQESAAEBCAMDBgEEAQESAAEBCAMEBAEBFgABAQQDBAYDAgEBDAABAQMDDwYEAwEBDwABAQgDAQESAAEBCAMDBgEEAQESAAEBCAMDBgEEAQEWAAEBBAMEBgMCAQEMAAEBAwMPBgQDAQEPAAEBCAMBARIAAQEIAwMGAQQBARIAAQEIAwMGAQQBARYAAQEEAwQGAwIBAQwAAQEDAw8GBAMBAQwABAEIAwMBEAABAQgDAwYBBAMBEAABAQgDAwYBBAMBEQAEAQQDBAYDAgEBDAABAQMDDwYEAwEBCwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDQADAQQCCAMDAgQBDAABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQQCCAMDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQQCCAMDAgEBDwABAQgDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAQ8AAQEEAgQDBAYDAgEBEAAPARAAAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBATAADwERAA8BEQAPAREADwEpAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[34,14,14],[110,30,20],[200,70,20],[250,150,40],[255,220,120],[255,252,230],[255,80,60]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_rapier_thrust":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_rapier_thrust","label":"Silver Mirror Rapier Thrust Jet","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"/wD/AP8A/wCNAAUBHAAFARwABQEzAAYBAgICAwEEAQEIAAMBCgAGAQICAgMBBAEBCAADAQoABgECAgIDAQQBAQgAAwEOAAUBEwABAQMCAwMBBgEECAEDAAEBAQICAwEBCAABAQMCAwMBBgEECAEDAAEBAQICAwEBCAABAQMCAwMBBgEECAEDAAEBAQICAwEBBwAGAQICAgMBBAEBCAADAQgABgECAgMDBQQBAQMAAwEKAAYBAgIDAwUEAQEDAAMBCgAGAQICAwMFBAEBAwADAQcAAQEDAgMDAQYBBAgBAwABAQECAgMBAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUABgECAgMDBQQBAQMAAwEFAAEBAwIFAwoGAgQDAQICAQMCBAEBAwABAQMCBQMKBgIEAwECAgEDAgQBAQMAAQEDAgUDCgYCBAMBAgIBAwIEAQECAAgBAgIDAwQGAQQCAQMABQECAAMCAwMPBgMEAwECAgEEAQEBAAEBAwIDAw8GAwQDAQICAQQBAQEAAQEDAgMDDwYDBAMBAgIBBAEAAQEDAgUDCgYCBAMBAgIBAwIEAQEBAAMCAwMPBgMEAwECAgEEAQEBAAEBAwIDAw8GAwQDAQICAQQBAQEAAQEDAgMDDwYDBAMBAgIBBAEBAwIDAw8GAwQDAQICAQQCAQMCBQMKBgIEAwECAgEDAgQBAQMAAQEDAgUDCgYCBAMBAgIBAwIEAQEDAAEBAwIFAwoGAgQDAQICAQMCBAIBAwIDAw8GAwQDAQICAQQBAQEACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQIAAQEDAgUDCgYCBAMBAgIBAwIEAQEEAAYBAgIDAwUEAQEDAAMBCgAGAQICAwMFBAEBAwADAQoABgECAgMDBQQBAQMAAwEGAAgBAgIDAwQGAQQCAQMABQEEAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEIAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEIAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEHAAYBAgIDAwUEAQEDAAMBCAAGAQICAgMBBAEBCAADAQoABgECAgIDAQQBAQgAAwEKAAYBAgICAwEEAQEIAAMBBwABAQMCAwMBBgEECAEDAAEBAQICAwEBDQAFARwABQEcAAUBFAAGAQICAgMBBAEBCAADAW8ABQH/AP8A/wD/ABUA","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_scythe_cleave":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_scythe_cleave","label":"Silver Crescent Scythe Cleave Wave","frameDurationMs":70,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"hgADAXwAAQEBAgIEBQEZAAMBHgADATsAAwECAgMEAwEVAAEBAQICBAUBGAABAQECAgQFARgAAwEeAAIBAwIBAwIEAQEVAAMBAgIDBAMBFgADAQICAwQDARQAAQEBAgIEBQEaAAEBAwIBAwEGAQQDAQIAAwERAAIBAwIBAwIEAQEYAAIBAwIBAwIEAQEUAAMBAgIDBAMBGAADAQECAgMDBAIBAgIBBAEBEQABAQMCAQMBBgEEAwECAAMBEgABAQMCAQMBBgEEAwECAAMBEAACAQMCAQMCBAEBGgABAQECAwMBBgIEAwETAAMBAQICAwMEAgECAgEEAQESAAMBAQICAwMEAgECAgEEAQEQAAEBAwIBAwEGAQQDAQIAAwEUAAEBAQIEAwEGAwQBARUAAQEBAgMDAQYCBAMBFgABAQECAwMBBgIEAwESAAMBAQICAwMEAgECAgEEAQEUAAEBAgIDAwMGAQQBARUAAQEBAgQDAQYDBAEBFgABAQECBAMBBgMEAQEUAAEBAQIDAwEGAgQDARUAAQECAgMDAwYBBAEBFgABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARQAAQEBAgQDAQYDBAEBFQACAQECBAMCBgEEAQEBAAEBEwABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARUAAQECAgMDAwYBBAEBFQABAQECBAMCBgEEAgEBBAEBEwACAQECBAMCBgEEAQEBAAEBFAACAQECBAMCBgEEAQEBAAEBEgABAQICAwMDBgEEAQEUAAIBAQIEAwIGAQQBAQEAAQEVAAEBAQIEAwIGAQQCAQEEAQEUAAEBAQIEAwIGAQQCAQEEEwACAQECBAMCBgEEAQEBAAEBEAABAQICAwMDBgEEAQEXAAIBAQIEAwIGAQQBAQEAAQEUAAIBAQIEAwIGAQQBAQEAAQEUAAEBAQIEAwIGAQQCAQEEEAABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARYAAQECAgMDAwYBBAEBFgACAQECBAMCBgEEAQEBAAEBDwABAQECBAMDBgEEBAEUAAEBAgIDAwMGAQQBARYAAQECAgMDAwYBBAEBFQABAQICAwMDBgEEAQERAAEBAQIEAwIGAgQCAQECAgMBARIAAQEBAgQDAwYBBAQBEwABAQECBAMDBgEEBAETAAEBAgIDAwMGAQQBAQ4AAwEBAgQDAgYBBAIBAgADARIAAQEBAgQDAgYCBAIBAQICAwEBEQABAQECBAMCBgIEAgEBAgIDAQERAAEBAQIEAwMGAQQEAQsAAQEDAgMDAwYBBAEBFgADAQECBAMCBgEEAgECAAMBDwADAQECBAMCBgEEAgECAAMBEQABAQECBAMCBgIEAgEBAgIDAQEJAAIBAwIDAwIGAgQBARUAAQEDAgMDAwYBBAEBFQABAQMCAwMDBgEEAQEVAAMBAQIEAwIGAQQCAQIAAwEHAAMBAQIFAwEGAwQCARUAAgEDAgMDAgYCBAEBFAACAQMCAwMCBgIEAQEUAAEBAwIDAwMGAQQBAQoABAEDAgMDBAQDARQAAwEBAgUDAQYDBAIBEgADAQECBQMBBgMEAgEUAAIBAwIDAwIGAgQBAQgAAgECAgUDAwQEAQEAAwEPAAQBAwIDAwQEAwEQAAQBAwIDAwQEAwETAAMBAQIFAwEGAwQCAQkAAgICAwIGAQQFAQQAAQECAgEEAQEMAAIBAgIFAwMEBAEBAAMBDQACAQICBQMDBAQBAQADAQ4ABAEDAgMDBAQDAQsAAgICAwMEAQEIAAEBAgIBBAEBCwABAQICAgMCBgEEBQEEAAEBAgIBBAEBCwABAQICAgMCBgEEBQEEAAEBAgIBBAEBCwACAQICBQMDBAQBAQADAQoAAQIDBAMBCgADAQwAAQECAgIDAwQBAQgAAQECAgEEAQELAAEBAgICAwMEAQEIAAEBAgIBBAEBCgABAQICAgMCBgEEBQEEAAEBAgIBBAEBCQAFAQECAQMBARgAAQEBAgMEAwEKAAMBDAABAQECAwQDAQoAAwELAAEBAgICAwMEAQEIAAEBAgIBBAEBDgACARoABQEBAgEDAQEZAAUBAQIBAwEBFwABAQECAwQDAQoAAwEwAAIBHwACARkABQEBAgEDAQF9AAIBlwA=","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_whip_arc":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_whip_arc","label":"Silver Centrifugal Whip Ribbon Arc","frameDurationMs":65,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"/wD/AP8A/wA+AAEBXgABAQoAAgERAAMBAQQBAR8AAQEnAAIBEQADAQEEAQEHAAIBAQIBAwEBDwABAQECAQMCAQMAAQEGAAIBEQADAQEEAQEdAAEBBgACAQECAQMBAQ8AAQEBAgEDAgEDAAEBAwABAQEEAwERAAIBBAABAQEEAQEDAAIBAQIBAwEBDwABAQECAQMCAQMAAQEEAAIBEQADAQEEAQEEAAEBAQQDAREAAgEEAAEBAQQBAQEAAQEBAwEBGwABAQMAAQEBBAMBEQACAQQAAQEBBAIAAgEBAgEDAQEPAAEBAQIBAwIBAwABAQEAAQMBARsAAQECAAEBAQMBAR4AAQEBAwEBGwABAQEAAQEBBAMBEQACAQQAAQEBBAEBAQMBAR4AAQEBAgIBHQABAQEDAQEcAAEBAQMBARsAAQEBAAECAgEeAAIBAQQCAREAAQEJAAEBAQICARsAAQEBAwEBHQACAQEEAgERAAEBDAABAQEDAQQBAQ8AAQEBAgEBCQACAQEEAgERAAEBBwABAQECAgEeAAEBAQMBBAEBDwABAQECAQEMAAIBAQMCAQoAAwEBBAEBDAABAQEDAQQBAQ8AAQEBAgEBBwACAQEEAgERAAEBCwACAQEDAgEKAAMBAQQBAQ8AAQEBAwEEAQEBAAYBAQABAQECAQMBBAEBDgACAQEDAgEKAAMBAQQBAQoAAQEBAwEEAQEPAAEBAQIBAQwAAQEBAwEEAQEBAAYBAQABAQECAQMBBAEBDQABAQMAAgEBAAEBAQMEBAEDAQEBAAMBEQABAQEDAQQBAQEABgEBAAEBAQIBAwEEAQEMAAIBAQMCAQoAAwEBBAEBCgABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDQABAQEEAQEGAAYBEwABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDwABAQEDAQQBAQEABgEBAAEBAQIBAwEEAQEKAAEBAQQBAQYABgETAAEBHwABAQEEAQEGAAYBEQABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDAABAUEAAQEdAAEBAQQBAQYABgFyAAEB/wD/AP8A/wAgAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_reabsorb":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_reabsorb","label":"Silver Reabsorb Filaments","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"1gAEAVsABAEcAAEBAgICBAEBHAAEARsABAEaAAEBAgICBAEBGwABAQICAQYBBAEBGwABAQICAgQBARkAAQECAgIEAQEZAAEBAgIBBgEEAQEJAAMBDQADAQICAQYBBAEBGwABAQICAQYBBAEBGQABAQICAQYBBAEBBwADAQ0AAwECAgEGAQQBAQgAAQEDAgEBCwABAQUCAQYBBAEBCQADAQ0AAwECAgEGAQQBAQcAAwENAAMBAgIBBgEEAQEGAAEBAwIBAQsAAQEFAgEGAQQBAQgAAQEDAgQBBwACAQUCAgQBAQgAAQEDAgEBCwABAQUCAQYBBAEBBgABAQMCAQELAAEBBQIBBgEEAQEGAAEBAwIEAQcAAgEFAgIEAQEJAAMBAgMCBAEBBQABAQUCAgMCAQkAAQEDAgQBBwACAQUCAgQBAQYAAQEDAgQBBwACAQUCAgQBAQcAAwECAwIEAQEFAAEBBQICAwIBDAABAQIDAQYBBAMBAgACAQUCAgMBAQsAAwECAwIEAQEFAAEBBQICAwIBCAADAQIDAgQBAQUAAQEFAgIDAgEKAAEBAgMBBgEEAwECAAIBBQICAwEBDgACAQICAwQCAQICBQMCAQ4AAQECAwEGAQQDAQIAAgEFAgIDAQELAAEBAgMBBgEEAwECAAIBBQICAwEBDAACAQICAwQCAQICBQMCARAAAQECAgIGAQQCAQICBQMBARAAAgECAgMEAgECAgUDAgENAAIBAgIDBAIBAgIFAwIBDgABAQICAgYBBAIBAgIFAwEBEQABAQICAgYBBAIBAgIFAwEBEQABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBEgACAQUDAQYBBAUBEgABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBEAACAQUDAQYBBAUBDAAFAQMAAQEFAwIEAQEBAAwBCgACAQUDAQYBBAUBEQACAQUDAQYBBAUBCgAFAQMAAQEFAwIEAQEBAAwBAgABAQUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQECAAUBAwABAQUDAgQBAQEADAEBAAUBAwABAQUDAgQBAQEADAEBAAUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQEBAAEBBQIBAQEAAgEBBAMGAQQEAQUCAgMFBAEBAQABAQUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQEFAgEBAgABAQEEAwYBBAIBAQABAQUCAgMFBAEBBQIBAQEAAgEBBAMGAQQEAQUCAgMFBAEBAgAFAQEAAQECAgUGBAQMAQIAAQEFAgEBAQACAQEEAwYBBAQBBQICAwUEAQEFAgEBAQACAQEEAwYBBAQBBQICAwUEBgEBAAEBAgIFBgQEDAEJAAEBAgIHBgIEAQEOAAUBAQABAQICBQYEBAwBAQAFAQEAAQECAgUGBAQMAQcAAQECAgcGAgQBARUAAgEDAgIDAQYBBAIBFQABAQICBwYCBAEBEgABAQICBwYCBAEBEwACAQMCAgMBBgEEAgEXAAEBAwICAwEGAQQBARcAAgEDAgIDAQYBBAIBFAACAQMCAgMBBgEEAgEVAAEBAwICAwEGAQQBARUABAEDAgIDAgQFARQAAQEDAgIDAQYBBAEBFgABAQMCAgMBBgEEAQETAAQBAwICAwIEBQEQAAEBBAIDAwQBAgIDBAEBEAAEAQMCAgMCBAUBDwAEAQMCAgMCBAUBDgABAQQCAwMEAQICAwQBAQ0AAwEEAgMDAQECAAEBAgICBgEEAgEOAAEBBAIDAwQBAgIDBAEBDQABAQQCAwMEAQICAwQBAQsAAwEEAgMDAQECAAEBAgICBgEEAgELAAEBAwIBBgEEBQEDAAEBBQICAwEBCwADAQQCAwMBAQIAAQECAgIGAQQCAQoAAwEEAgMDAQECAAEBAgICBgEEAgEJAAEBAwIBBgEEBQEDAAEBBQICAwEBCgABAQMCAgQBAQcAAQEFAgIDAgEJAAEBAwIBBgEEBQEDAAEBBQICAwEBCAABAQMCAQYBBAUBAwABAQUCAgMBAQgAAQEDAgIEAQEHAAEBBQICAwIBCgAFAQkABQECAgIEAQEIAAEBAwICBAEBBwABAQUCAgMCAQcAAQEDAgIEAQEHAAEBBQICAwIBCAAFAQkABQECAgIEAQEbAAEBAgIBBgEEAQEJAAUBCQAFAQICAgQBAQcABQEJAAUBAgICBAEBGQABAQICAQYBBAEBGwABAQICAgQBARsAAQECAgEGAQQBARkAAQECAgEGAQQBARkAAQECAgIEAQEcAAQBHAABAQICAgQBARkAAQECAgIEAQEaAAQBPgAEARsABAHmAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}}}};
  const VFX_BANK = INLINED_VFX_BANK && typeof INLINED_VFX_BANK === 'object' && INLINED_VFX_BANK.schemaVersion === 'vfx-bank/1'
    ? INLINED_VFX_BANK
    : null;

  const els = {
    card: document.getElementById('card'),
    canvas: document.getElementById('canvas'),
    title: document.getElementById('rig-title'),
    status: document.getElementById('status'),
    stage: document.getElementById('stage'),
    backdropGroup: document.getElementById('backdrop-group'),
    backdropDarkroom: document.getElementById('backdrop-darkroom'),
    backdropPaper: document.getElementById('backdrop-paper'),
    backdropAlpha: document.getElementById('backdrop-alpha'),
    zoomGroup: document.getElementById('zoom-group'),
    zoomOut: document.getElementById('zoom-out'),
    zoomAuto: document.getElementById('zoom-auto'),
    zoomIn: document.getElementById('zoom-in'),
    zoomLabel: document.getElementById('zoom-label'),
    prevFrame: document.getElementById('prev-frame'),
    play: document.getElementById('play'),
    step: document.getElementById('step'),
    flip: document.getElementById('flip'),
    frameLabel: document.getElementById('frame-label'),
    motionGroup: document.getElementById('motion-group'),
    actionToggle: document.getElementById('action-toggle'),
    actionStatic: document.getElementById('action-static'),
    actionMenu: document.getElementById('action-menu'),
    directionGroup: document.getElementById('direction-group'),
    compass: document.getElementById('compass'),
    paletteGroup: document.getElementById('palette-group'),
    outfitGroup: document.getElementById('outfit-group'),
    outfit: document.getElementById('outfit'),
    weaponToggle: document.getElementById('weapon-toggle'),
    weaponLabel: document.getElementById('weapon-label'),
    headgearToggle: document.getElementById('headgear-toggle'),
    headgearLabel: document.getElementById('headgear-label'),
    vfxToggle: document.getElementById('vfx-toggle'),
    vfxLabel: document.getElementById('vfx-label'),
    headgearReason: document.getElementById('headgear-reason'),
    refineComposerEl: document.getElementById('refine-composer'),
    refineTags: document.getElementById('refine-tags'),
    refineInput: document.getElementById('refine-input'),
    refineSend: document.getElementById('refine-send'),
    refineClose: document.getElementById('refine-close'),
    useInProject: document.getElementById('use-in-project'),
    refineToggle: document.getElementById('refine-toggle'),
    feedbackStatus: document.getElementById('feedback-status'),
    scrim: document.getElementById('overlay-scrim'),
    detailsToggle: document.getElementById('details-toggle'),
    detailsPopover: document.getElementById('details-popover'),
    detailsTitle: document.getElementById('details-title'),
    detailsClose: document.getElementById('details-close'),
    detailsSpecs: document.getElementById('details-specs'),
    detailsShortcuts: document.getElementById('details-shortcuts'),
    codeToggle: document.getElementById('code-toggle'),
    codeDrawerEl: document.getElementById('code-drawer'),
    codeTabs: {
      html: document.getElementById('code-tab-html'),
      js: document.getElementById('code-tab-js'),
      react: document.getElementById('code-tab-react'),
    },
    codeClose: document.getElementById('code-close'),
    codePath: document.getElementById('code-path'),
    codeSnippet: document.getElementById('code-snippet'),
    codeStatus: document.getElementById('code-status'),
    codeCopy: document.getElementById('code-copy'),
  };

  const navLike = typeof navigator !== 'undefined' ? navigator : undefined;
  const i18n = UI.createI18n({ navigatorLike: navLike });
  const t = (key, vars) => i18n.t(key, vars);
  const stageModel = UI.createStageModel({ theme: 'dark' });
  const codeDrawer = UI.createCodeDrawer();
  const detailsPopover = UI.createDetailsPopover();
  let player = null;
  let lastFrame = { index: 0, count: 1 };

  const state = {
    rig: null,
    source: null,
    fileName: null,
    bytes: null,
    actionName: null,
    directionKey: null,
    lut: 'original',
    outfit: '',
    actionMenuOpen: false,
    canMessage: false,
    sending: false,
    hostCapabilities: {},
    displayMode: 'inline',
    handshakeDone: false,
    pendingArgs: null,
    pendingResult: null,
    loadStarted: false,
    loaded: false,
  };

  const bridge = UI.createBridge({ window: window });

  function sendSizeChanged() {
    const rect = els.card && typeof els.card.getBoundingClientRect === 'function' ? els.card.getBoundingClientRect() : { width: 420, height: 356 };
    const docClientHeight = document.documentElement && typeof document.documentElement.clientHeight === 'number'
      ? document.documentElement.clientHeight
      : 0;
    bridge.sendSizeChanged(rect.width || 420, Math.max(rect.height || 0, docClientHeight) || 356);
  }

  let sizeRaf = 0;
  function scheduleSizeChanged() {
    if (sizeRaf || typeof requestAnimationFrame !== 'function') return;
    sizeRaf = requestAnimationFrame(() => {
      sizeRaf = 0;
      sendSizeChanged();
    });
  }

  function setStatus(text, isError) {
    els.status.textContent = text || '';
    els.status.classList.toggle('error', Boolean(isError));
  }

  function setAttr(el, name, value) {
    if (el && typeof el.setAttribute === 'function') el.setAttribute(name, String(value));
  }

  function clearNode(node) {
    if (node) node.replaceChildren();
  }

  function currentOutfitId() {
    return player && player.resolvedOutfit ? player.resolvedOutfit() : '';
  }

  function codeInput() {
    const rig = state.rig;
    const safeRigId = rig && rig.id ? UI.sanitizeIdentifier(rig.id, 64) : undefined;
    return {
      rig,
      id: safeRigId,
      action: state.actionName || 'idle',
      direction: state.directionKey || undefined,
      palette: state.lut || 'original',
      outfit: currentOutfitId() || undefined,
      scale: player && Number.isFinite(Number(player.scale)) ? player.scale : 1,
      path: state.source && typeof state.source.path === 'string' ? state.source.path : undefined,
      fileName: state.fileName,
      source: state.source,
      rigId: safeRigId || DEFAULT_RIG_ID,
    };
  }

  function refineContext() {
    const rigId = state.rig && state.rig.id ? UI.sanitizeIdentifier(state.rig.id, 80) : DEFAULT_RIG_ID;
    const rigLabel = UI.rigDisplayTitle({
      source: state.source,
      path: state.source && typeof state.source.path === 'string' ? state.source.path : (state.fileName || undefined),
      rigId: state.rig && state.rig.id,
      fallback: rigId,
    });
    return {
      rigLabel: rigLabel || rigId,
      rigId,
      action: state.actionName || 'idle',
      direction: state.directionKey || undefined,
      palette: state.lut || 'original',
      outfit: currentOutfitId() || 'base',
    };
  }

  function useInProjectMessage() {
    const input = codeInput();
    const rigId = UI.sanitizeIdentifier(input.id || input.rigId || DEFAULT_RIG_ID, 64) || DEFAULT_RIG_ID;
    const srcRef = UI.buildRigSourceRef(input);
    const action = UI.sanitizeIdentifier(input.action, 64) || 'idle';
    const dirPart = input.direction ? ' direction=' + UI.sanitizeIdentifier(input.direction, 16) : '';
    const palette = UI.sanitizeIdentifier(input.palette, 64) || 'original';
    const outfit = UI.sanitizeIdentifier(currentOutfitId() || 'none', 64) || 'none';
    const scale = Math.max(1, Math.min(8, Math.round(Number(input.scale) || 1)));
    return 'Use in Project: rigId=' + rigId + ' path=' + srcRef
      + ' action=' + action + dirPart + ' palette=' + palette + ' outfit=' + outfit + ' scale=' + scale
      + ' — embed a <pxs-rig> element with src="' + srcRef + '" or call mountRig(canvas, bundle, options) with these settings.';
  }

  function updateChatAvailability() {
    state.canMessage = UI.canSendChatMessage(state.hostCapabilities, state.displayMode);
    const blocked = !state.canMessage || state.sending;
    els.useInProject.disabled = blocked;
    els.refineToggle.disabled = blocked;
    els.refineSend.disabled = blocked;
    els.refineInput.disabled = !state.canMessage;
  }

  function sendUiMessage(text) {
    return bridge.request('ui/message', UI.buildUserMessagePayload(text));
  }

  function setFeedback(text) {
    els.feedbackStatus.textContent = text;
    els.feedbackStatus.title = text;
  }

  const sentLabel = () => (i18n.locale === 'zh-CN' ? '已发送到对话' : 'Sent to chat.');
  const sendingLabel = () => (i18n.locale === 'zh-CN' ? '发送中…' : 'Sending…');
  const failLabel = (error) => {
    const prefix = i18n.locale === 'zh-CN' ? '发送失败：' : 'Failed to send: ';
    return prefix + (error && error.message ? error.message : String(error || 'unknown error'));
  };

  async function sendPrimaryText(text) {
    if (!state.canMessage || state.sending || !text) return;
    state.sending = true;
    updateChatAvailability();
    setFeedback(sendingLabel());
    try {
      await sendUiMessage(text);
      setFeedback(sentLabel());
    } catch (error) {
      setFeedback(failLabel(error));
    } finally {
      state.sending = false;
      updateChatAvailability();
      scheduleSizeChanged();
    }
  }

  const composer = UI.createRefineComposer({
    sendMessage: (text) => sendUiMessage(text),
    onStateChange: () => {
      renderRefine();
      scheduleSizeChanged();
    },
  });

  async function submitRefine() {
    if (!state.canMessage || state.sending) return;
    composer.setText(els.refineInput.value);
    const context = refineContext();
    if (!composer.buildMessage(context)) {
      els.refineInput.classList.toggle('invalid', true);
      if (typeof els.refineInput.focus === 'function') els.refineInput.focus();
      return;
    }
    els.refineInput.classList.toggle('invalid', false);
    state.sending = true;
    updateChatAvailability();
    setFeedback(sendingLabel());
    try {
      await composer.submit(context);
      setFeedback(sentLabel());
    } catch (error) {
      setFeedback(failLabel(error));
    } finally {
      state.sending = false;
      updateChatAvailability();
      renderRefine();
      scheduleSizeChanged();
    }
  }

  function updatePlayLabel() {
    if (!player) return;
    els.play.textContent = player.playing ? t('pause') : t('play');
    els.play.setAttribute('aria-label', player.playing ? t('pause') : t('play'));
    els.flip.setAttribute('aria-pressed', String(Boolean(player.flipped)));
  }

  function onPlayerFrame(index, count) {
    lastFrame = { index, count };
    els.frameLabel.textContent = t('frameOf', { i: index + 1, n: count });
    if (player) els.play.textContent = player.playing ? t('pause') : t('play');
  }

  function applyStageMaterial() {
    const baseline = state.rig
      ? UI.computeShoeSoleBaseline(state.rig, {
          actionName: state.actionName,
          directionName: state.directionKey,
          outfitName: player ? player.requestedOutfit : undefined,
          lutName: state.lut,
        })
      : undefined;
    UI.applyStageToElement(els.stage, stageModel.material, baseline);
    const current = stageModel.material;
    const map = [
      [els.backdropDarkroom, 'darkroom', 'bdDarkroom'],
      [els.backdropPaper, 'paper', 'bdPaper'],
      [els.backdropAlpha, 'alpha', 'bdAlpha'],
    ];
    for (const [btn, mat, key] of map) {
      btn.setAttribute('aria-pressed', String(current === mat));
      btn.setAttribute('aria-label', t(key));
      btn.title = t(key);
    }
    els.backdropGroup.setAttribute('aria-label', t('backdrop'));
    setAttr(els.zoomLabel, 'aria-label', t('zoomAuto'));
  }

  function renderActionControl() {
    const motion = UI.buildMotionModel(state.rig, { actionName: state.actionName, locale: i18n.locale });
    if (motion.kind === 'static') {
      els.actionToggle.hidden = true;
      els.actionStatic.hidden = false;
      els.actionStatic.textContent = motion.label;
      state.actionMenuOpen = false;
    } else if (motion.kind === 'menu') {
      els.actionToggle.hidden = false;
      els.actionStatic.hidden = true;
      els.actionToggle.textContent = UI.actionDisplayName(state.actionName || motion.groups[0].items[0].id, i18n.locale);
      els.actionToggle.setAttribute('aria-label', t('switchAction'));
      els.actionToggle.title = t('switchAction');
    } else {
      els.actionToggle.hidden = true;
      els.actionStatic.hidden = true;
    }
    els.motionGroup.hidden = motion.kind === 'hidden';
    renderActionMenu(motion);
  }

  function renderActionMenu(motionModel) {
    const motion = motionModel || UI.buildMotionModel(state.rig, { actionName: state.actionName, locale: i18n.locale });
    els.actionMenu.hidden = !state.actionMenuOpen || motion.kind !== 'menu';
    els.actionToggle.setAttribute('aria-expanded', String(state.actionMenuOpen && motion.kind === 'menu'));
    clearNode(els.actionMenu);
    if (!state.actionMenuOpen || motion.kind !== 'menu') return;
    els.actionMenu.setAttribute('aria-label', t('motion'));
    for (const group of motion.groups) {
      if (motion.grouped) {
        const heading = document.createElement('div');
        heading.className = 'menu-group-label';
        heading.setAttribute('data-group', group.id);
        heading.textContent = group.label;
        els.actionMenu.appendChild(heading);
      }
      for (const item of group.items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'menu-item';
        btn.setAttribute('role', 'option');
        btn.setAttribute('data-action', item.id);
        btn.setAttribute('aria-selected', String(item.id === state.actionName));
        btn.textContent = item.label;
        btn.addEventListener('click', () => {
          state.actionMenuOpen = false;
          applyPlayerChange(() => player.selectAction(item.id));
        });
        els.actionMenu.appendChild(btn);
      }
    }
  }

  function renderDirectionControl() {
    const gating = UI.buildCapabilityGating(state.rig, {
      actionName: state.actionName,
      directionName: state.directionKey,
      outfitName: state.outfit || undefined,
      locale: i18n.locale,
    });
    const dirs = player ? player.directions() : gating.direction.available;
    const model = UI.buildCompassModel(dirs, player ? player.directionKey : state.directionKey);
    els.directionGroup.hidden = model.hidden;
    els.compass.setAttribute('aria-label', t('direction'));
    if (model.hidden) {
      clearNode(els.compass);
      return;
    }
    const existing = els.compass.children || [];
    if (existing.length !== model.cells.length) clearNode(els.compass);
    for (let i = 0; i < model.cells.length; i++) {
      const cell = model.cells[i];
      let node = els.compass.children[i] || null;
      if (cell.center || cell.key === null) {
        if (!node || node.tagName !== 'SPAN') {
          const dot = document.createElement('span');
          dot.className = 'pxs-compass-center';
          dot.setAttribute('aria-hidden', 'true');
          if (node) els.compass.replaceChild(dot, node); else els.compass.appendChild(dot);
          node = dot;
        }
        continue;
      }
      let btn = node && node.tagName === 'BUTTON' ? node : null;
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pxs-compass-cell';
        const key = cell.key;
        btn.addEventListener('click', () => {
          if (!btn.disabled) applyPlayerChange(() => player.selectDirection(key));
        });
        if (node) els.compass.replaceChild(btn, node); else els.compass.appendChild(btn);
      }
      btn.setAttribute('data-dir', cell.key);
      btn.textContent = cell.key;
      btn.disabled = cell.disabled;
      btn.setAttribute('aria-pressed', String(cell.available && cell.key === player.directionKey));
      btn.setAttribute('aria-label', cell.available ? t('direction') + ' ' + cell.key : cell.key + ' — N/A');
    }
  }

  function renderPalette() {
    if (!state.rig) return;
    const keys = UI.availablePaletteKeys(state.rig);
    els.paletteGroup.setAttribute('aria-label', t('palette'));
    const existing = els.paletteGroup.children || [];
    const reusable = existing.length === keys.length && keys.every((key, i) => existing[i].dataset && existing[i].dataset.palette === key);
    if (!reusable) clearNode(els.paletteGroup);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const label = UI.paletteDisplayName(key, i18n.locale);
      let btn = reusable ? existing[i] : null;
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pxs-pill palette-btn';
        btn.id = 'palette-btn-' + key;
        btn.setAttribute('data-palette', key);
        btn.addEventListener('click', () => applyPlayerChange(() => player.selectLut(key)));
        els.paletteGroup.appendChild(btn);
      }
      btn.setAttribute('aria-pressed', String(state.lut === key));
      btn.setAttribute('aria-label', t('palette') + ': ' + label);
      btn.title = label;
      const dotsWrap = document.createElement('span');
      dotsWrap.className = 'pxs-swatch-dots';
      dotsWrap.setAttribute('aria-hidden', 'true');
      const swatches = UI.extractPaletteSwatches(state.rig, {
        actionName: state.actionName,
        directionName: state.directionKey,
        outfitName: player ? player.requestedOutfit : undefined,
        lutName: key,
      });
      for (const rgb of swatches) {
        const dot = document.createElement('i');
        dot.style.background = UI.rgbToCss(rgb);
        dot.setAttribute('data-rgb', rgb.join(','));
        dotsWrap.appendChild(dot);
      }
      btn.replaceChildren(dotsWrap);
    }
  }

  function syncOutfitOptions() {
    const gate = UI.buildOutfitGate(state.rig, { outfitName: state.outfit || undefined, locale: i18n.locale });
    els.outfitGroup.hidden = !gate.visible;
    els.outfit.setAttribute('aria-label', t('outfit'));
    clearNode(els.outfit);
    if (!gate.visible) return;
    for (const choice of gate.options) {
      const option = document.createElement('option');
      option.value = choice.id === '' ? 'base' : choice.id;
      option.textContent = choice.label;
      els.outfit.appendChild(option);
    }
    const resolved = player ? player.resolvedOutfit() : '';
    const selected = state.outfit === 'base'
      ? 'base'
      : (state.outfit && gate.options.some((o) => o.id === state.outfit) ? state.outfit : (resolved || 'base'));
    state.outfit = selected;
    els.outfit.value = selected;
  }

  function renderLayerToggles() {
    const gating = UI.buildCapabilityGating(state.rig, {
      actionName: state.actionName,
      directionName: state.directionKey,
      outfitName: state.outfit || undefined,
      locale: i18n.locale,
    });
    els.weaponLabel.textContent = t('weapon');
    els.headgearLabel.textContent = t('headgear');
    els.vfxLabel.textContent = t('vfx');

    els.weaponToggle.hidden = !gating.weapon.visible;
    els.weaponToggle.disabled = false;
    els.weaponToggle.setAttribute('aria-pressed', String(Boolean(player && player.showWeapon)));
    els.weaponToggle.setAttribute('aria-label', t('weapon'));
    els.weaponToggle.title = t('weapon');

    if (gating.headgear.forceOff) player.setShowHeadgear(false);
    els.headgearToggle.hidden = !gating.headgear.visible;
    els.headgearToggle.disabled = gating.headgear.disabled;
    els.headgearToggle.setAttribute('aria-pressed', String(Boolean(player && player.showHeadgear) && !gating.headgear.forceOff));
    els.headgearToggle.setAttribute('aria-label', t('headgear'));
    els.headgearToggle.title = gating.headgear.tip || t('headgear');
    els.headgearReason.hidden = !gating.headgear.disabled;
    els.headgearReason.textContent = gating.headgear.disabled ? gating.headgear.reasonText : '';

    els.vfxToggle.hidden = !gating.vfx.visible;
    els.vfxToggle.disabled = false;
    els.vfxToggle.setAttribute('aria-pressed', String(Boolean(player && player.showVfx)));
    els.vfxToggle.setAttribute('aria-label', t('vfx'));
    els.vfxToggle.title = gating.vfx.tip;
  }

  function codeSnippetsNow() {
    return codeDrawer.snippets(codeInput());
  }

  function renderCode() {
    const tabs = codeDrawer.tabs(i18n.locale);
    for (const tab of tabs) {
      const btn = els.codeTabs[tab.id];
      if (!btn) continue;
      btn.textContent = tab.label;
      btn.setAttribute('aria-selected', String(tab.active));
    }
    els.codeCopy.textContent = t('copy');
    if (!state.rig) return;
    const input = codeInput();
    const snippets = codeDrawer.snippets(input);
    const label = UI.isBuiltinRigSource(input) ? \`\${t('builtinCodeNote')} · \${snippets.src}\` : snippets.src;
    els.codePath.textContent = label;
    els.codePath.title = label;
    els.codeSnippet.textContent = snippets[codeDrawer.activeTab];
  }

  function renderDetails() {
    els.detailsTitle.textContent = t('details');
    clearNode(els.detailsSpecs);
    clearNode(els.detailsShortcuts);
    if (!state.rig) return;
    const specs = UI.buildDetailsSpecs({
      rig: state.rig,
      source: state.source,
      fileName: state.fileName,
      bytes: state.bytes,
      path: state.source && typeof state.source.path === 'string' ? state.source.path : undefined,
      locale: i18n.locale,
    });
    for (const spec of specs) {
      const item = document.createElement('div');
      item.className = 'spec-item';
      item.setAttribute('data-spec', spec.key);
      const dt = document.createElement('dt');
      dt.className = 'spec-key';
      dt.textContent = spec.label;
      const dd = document.createElement('dd');
      dd.className = 'spec-val';
      dd.style.margin = '0';
      dd.textContent = spec.value;
      UI.markUntranslated(dd);
      item.appendChild(dt);
      item.appendChild(dd);
      els.detailsSpecs.appendChild(item);
    }
    const title = document.createElement('div');
    title.className = 'shortcuts-title';
    title.textContent = t('shortcutsTitle');
    els.detailsShortcuts.appendChild(title);
    for (const hint of UI.buildShortcutHints(i18n.locale)) {
      const row = document.createElement('div');
      row.className = 'shortcut-row';
      const keys = document.createElement('span');
      keys.className = 'kbd';
      keys.textContent = hint.keys.join(' ');
      UI.markUntranslated(keys);
      const label = document.createElement('span');
      label.textContent = hint.label;
      row.appendChild(keys);
      row.appendChild(label);
      els.detailsShortcuts.appendChild(row);
    }
  }

  function renderOverlays() {
    const anyOpen = detailsPopover.isOpen || codeDrawer.isOpen || state.actionMenuOpen || composer.isOpen;
    els.scrim.hidden = !anyOpen;
    els.detailsPopover.hidden = !detailsPopover.isOpen;
    els.detailsToggle.setAttribute('aria-expanded', String(detailsPopover.isOpen));
    els.codeDrawerEl.hidden = !codeDrawer.isOpen;
    els.codeToggle.setAttribute('aria-expanded', String(codeDrawer.isOpen));
    if (detailsPopover.isOpen) renderDetails();
    if (codeDrawer.isOpen) renderCode();
    scheduleSizeChanged();
  }

  function closeFloatingPanels() {
    detailsPopover.close();
    codeDrawer.close();
    if (state.actionMenuOpen) {
      state.actionMenuOpen = false;
      renderActionMenu();
    }
    renderOverlays();
  }

  function renderRefine() {
    els.refineComposerEl.hidden = !composer.isOpen;
    els.refineToggle.setAttribute('aria-expanded', String(composer.isOpen));
    els.refineInput.placeholder = t('refinePlaceholder');
    els.refineInput.setAttribute('aria-label', t('refinePlaceholder'));
    els.refineSend.textContent = t('send');
    els.refineClose.setAttribute('aria-label', t('close'));
    const chips = composer.chips(i18n.locale);
    for (const chip of chips) {
      const btn = document.getElementById('refine-tag-' + chip.id);
      if (!btn) continue;
      btn.textContent = chip.label;
      btn.setAttribute('aria-pressed', String(chip.selected));
    }
    if (els.refineInput.value !== composer.text) els.refineInput.value = composer.text;
    els.scrim.hidden = !(detailsPopover.isOpen || codeDrawer.isOpen || state.actionMenuOpen || composer.isOpen);
  }

  function renderText() {
    document.documentElement.lang = i18n.locale;
    els.detailsToggle.textContent = 'ⓘ ' + t('details');
    els.detailsToggle.setAttribute('aria-label', t('details'));
    els.codeToggle.textContent = t('getCode');
    els.codeToggle.setAttribute('aria-label', t('getCode'));
    els.useInProject.textContent = t('useInProject');
    els.refineToggle.textContent = t('refine');
    els.codeStatus.textContent = els.codeStatus.textContent || '';
    els.zoomOut.setAttribute('aria-label', t('zoomOut'));
    els.zoomOut.title = t('zoomOut');
    els.zoomIn.setAttribute('aria-label', t('zoomIn'));
    els.zoomIn.title = t('zoomIn');
    els.zoomAuto.setAttribute('aria-label', t('zoomAuto'));
    els.zoomAuto.title = t('zoomAuto');
    els.prevFrame.setAttribute('aria-label', t('prevFrame'));
    els.prevFrame.title = t('prevFrame');
    els.step.setAttribute('aria-label', t('nextFrame'));
    els.step.title = t('nextFrame');
    els.flip.setAttribute('aria-label', t('flip'));
    els.flip.title = t('flip');
    els.canvas.setAttribute('aria-label', 'PXS-Rig canvas');
    els.frameLabel.textContent = t('frameOf', { i: lastFrame.index + 1, n: lastFrame.count });
    applyStageMaterial();
    if (state.rig) {
      renderActionControl();
      renderDirectionControl();
      renderPalette();
      syncOutfitOptions();
      renderLayerToggles();
    }
    updatePlayLabel();
    renderRefine();
    renderCode();
    renderDetails();
    renderOverlays();
  }

  function syncFromPlayer() {
    if (!player) return;
    state.actionName = player.actionName;
    state.directionKey = player.directionKey;
    state.lut = player.lut;
  }

  function refreshAfterPlayerChange() {
    syncFromPlayer();
    renderActionControl();
    renderDirectionControl();
    renderPalette();
    syncOutfitOptions();
    renderLayerToggles();
    applyStageMaterial();
    updatePlayLabel();
    renderCode();
    if (detailsPopover.isOpen) renderDetails();
    scheduleSizeChanged();
  }

  function applyPlayerChange(fn) {
    if (!player) return;
    try {
      fn();
      refreshAfterPlayerChange();
    } catch (error) {
      setStatus('Error: ' + (error && error.message ? error.message : 'decode failed'), true);
    }
  }


  function applyScale(scale) {
    if (!player) return;
    player.setScale(scale);
    els.zoomLabel.textContent = String(player.scale) + '×';
    applyStageMaterial();
    renderCode();
    scheduleSizeChanged();
  }

  function renderRig(rig, source, suppliedFileName) {
    state.rig = rig;
    state.source = source || null;
    state.fileName = source && typeof source.fileName === 'string'
      ? source.fileName
      : (typeof suppliedFileName === 'string' && suppliedFileName ? suppliedFileName : null);
    try {
      state.bytes = new TextEncoder().encode(JSON.stringify(rig)).length;
    } catch {
      state.bytes = null;
    }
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
          vfxBank: VFX_BANK,
          onFrame: onPlayerFrame,
        });
      } else {
        player.stop();
      }
      player.vfxBank = VFX_BANK;
      player.setRig(rig, { lutName: 'original' });
      applyScale(computeFitScale(rig));
      if (player.showWeapon) player.setShowWeapon(false);
      if (player.showHeadgear) player.setShowHeadgear(false);
      if (player.showVfx) player.setShowVfx(false);
    } catch (error) {
      setStatus('Error: ' + (error && error.message ? error.message : 'decode failed'), true);
      return;
    }
    syncFromPlayer();
    els.title.textContent = UI.rigDisplayTitle({
      source,
      path: source && typeof source.path === 'string' ? source.path : (state.fileName || undefined),
      rigId: rig && rig.id,
      fallback: 'PXS Rig',
    });
    els.title.setAttribute('title', els.title.textContent);
    setStatus('', false);
    els.feedbackStatus.textContent = '';
    updateChatAvailability();
    renderText();
    player.play();
    updatePlayLabel();
    sendSizeChanged();
    scheduleSizeChanged();
  }

  function computeFitScale(rig) {
    try {
      const vp = UI.computeViewport(rig);
      const byW = Math.floor(380 / Math.max(1, vp.viewportW));
      const byH = Math.floor(172 / Math.max(1, vp.viewportH));
      return Math.max(1, Math.min(8, Math.min(byW, byH) || 1));
    } catch {
      return 2;
    }
  }

  function applyHostContext(context) {
    if (!context || typeof context !== 'object') return;
    if (context.theme === 'dark' || context.theme === 'light') {
      document.documentElement.dataset.theme = context.theme;
      stageModel.setTheme(context.theme);
    }
    const styles = context.styles;
    const variables = styles && styles.variables && typeof styles.variables === 'object' ? styles.variables : null;
    if (variables) {
      for (const key of Object.keys(variables)) {
        if (key.indexOf('--') === 0) document.documentElement.style.setProperty(key, String(variables[key]));
      }
    }
    if (typeof context.displayMode === 'string') state.displayMode = context.displayMode;
    i18n.applyHostContext(context, navLike);
    updateChatAvailability();
    renderText();
  }

  function onToolInput(params) {
    const args = params.arguments && typeof params.arguments === 'object' ? params.arguments : {};
    state.pendingArgs = args;
    maybeLoad();
  }

  function onToolResult(params) {
    state.pendingResult = params;
    const sc = params.structuredContent && typeof params.structuredContent === 'object' ? params.structuredContent : null;
    if (sc) {
      const fileName = sc.file && typeof sc.file === 'object' && typeof sc.file.name === 'string' ? sc.file.name : null;
      if (sc.rig && typeof sc.rig === 'object') {
        renderRig(sc.rig, sc.source || state.source || null, fileName);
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
    setStatus(i18n.locale === 'zh-CN' ? '载入角色…' : 'Loading rig…', false);
    try {
      const result = await bridge.request('tools/call', { name: 'pxs_read_rig', arguments: args });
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
      const scFileName = result.structuredContent && result.structuredContent.file && typeof result.structuredContent.file.name === 'string'
        ? result.structuredContent.file.name
        : null;
      renderRig(rig, result.structuredContent && result.structuredContent.source ? result.structuredContent.source : null, scFileName);
    } catch (error) {
      state.loadStarted = false;
      setStatus('Error: ' + (error && error.message ? error.message : 'failed to load rig'), true);
    }
  }

  // Event wiring
  els.detailsToggle.addEventListener('click', () => {
    detailsPopover.toggle();
    if (detailsPopover.isOpen) {
      codeDrawer.close();
      state.actionMenuOpen = false;
      renderActionMenu();
    }
    renderOverlays();
  });
  els.detailsClose.addEventListener('click', () => { detailsPopover.close(); renderOverlays(); });
  els.codeToggle.addEventListener('click', () => {
    codeDrawer.toggle();
    if (codeDrawer.isOpen) {
      detailsPopover.close();
      state.actionMenuOpen = false;
      renderActionMenu();
      els.codeStatus.textContent = '';
    }
    renderOverlays();
  });
  els.codeClose.addEventListener('click', () => { codeDrawer.close(); renderOverlays(); });
  els.scrim.addEventListener('click', () => {
    closeFloatingPanels();
    if (composer.isOpen) { composer.close(); renderRefine(); }
  });
  for (const tabId of ['html', 'js', 'react']) {
    els.codeTabs[tabId].addEventListener('click', () => {
      codeDrawer.setTab(tabId);
      els.codeStatus.textContent = '';
      renderCode();
    });
  }
  els.codeCopy.addEventListener('click', async () => {
    if (!state.rig) return;
    try {
      await codeDrawer.copy(codeInput());
      els.codeCopy.textContent = t('copied');
      els.codeStatus.textContent = '';
    } catch (error) {
      els.codeStatus.textContent = error && error.message ? error.message : String(error);
    }
  });

  els.actionToggle.addEventListener('click', () => {
    state.actionMenuOpen = !state.actionMenuOpen;
    renderActionMenu();
    renderOverlays();
  });
  els.outfit.addEventListener('change', () => {
    if (!player) return;
    const value = els.outfit.value === 'base' || els.outfit.value === '' ? 'base' : els.outfit.value;
    state.outfit = value;
    applyPlayerChange(() => player.selectOutfit(value));
  });

  els.weaponToggle.addEventListener('click', () => {
    if (!player || els.weaponToggle.disabled) return;
    player.setShowWeapon(!player.showWeapon);
    renderLayerToggles();
    renderCode();
  });
  els.headgearToggle.addEventListener('click', () => {
    if (!player || els.headgearToggle.disabled) return;
    player.setShowHeadgear(!player.showHeadgear);
    renderLayerToggles();
    renderCode();
  });
  els.vfxToggle.addEventListener('click', () => {
    if (!player || els.vfxToggle.disabled) return;
    player.setShowVfx(!player.showVfx);
    renderLayerToggles();
  });

  els.backdropDarkroom.addEventListener('click', () => { stageModel.setMaterial('darkroom'); applyStageMaterial(); });
  els.backdropPaper.addEventListener('click', () => { stageModel.setMaterial('paper'); applyStageMaterial(); });
  els.backdropAlpha.addEventListener('click', () => { stageModel.setMaterial('alpha'); applyStageMaterial(); });
  els.zoomOut.addEventListener('click', () => applyScale(Math.max(1, (player ? player.scale : 2) - 1)));
  els.zoomIn.addEventListener('click', () => applyScale(Math.min(8, (player ? player.scale : 2) + 1)));
  els.zoomAuto.addEventListener('click', () => { if (state.rig) applyScale(computeFitScale(state.rig)); });

  els.play.addEventListener('click', () => { if (!player) return; player.toggle(); updatePlayLabel(); });
  els.prevFrame.addEventListener('click', () => { if (!player) return; applyPlayerChange(() => player.stepFrame(-1)); });
  els.step.addEventListener('click', () => { if (!player) return; applyPlayerChange(() => player.stepFrame(1)); });
  els.flip.addEventListener('click', () => { if (!player) return; player.toggleFlip(); updatePlayLabel(); });

  els.useInProject.addEventListener('click', () => {
    if (!state.canMessage || state.sending || !state.rig) return;
    sendPrimaryText(useInProjectMessage());
  });
  els.refineToggle.addEventListener('click', () => {
    if (!state.canMessage) return;
    composer.toggle();
    renderRefine();
    renderOverlays();
    if (composer.isOpen && typeof els.refineInput.focus === 'function') els.refineInput.focus();
  });
  els.refineClose.addEventListener('click', () => { composer.close(); renderRefine(); renderOverlays(); });
  els.refineSend.addEventListener('click', () => { submitRefine(); });
  els.refineInput.addEventListener('input', () => {
    composer.setText(els.refineInput.value);
    els.refineInput.classList.toggle('invalid', false);
  });
  els.refineInput.addEventListener('keydown', (event) => {
    if (event && event.key === 'Enter') {
      if (typeof event.preventDefault === 'function') event.preventDefault();
      submitRefine();
    }
  });

  const REFINE_TAG_IDS = ['silhouette', 'motion', 'colors', 'outfit'];
  for (const tagId of REFINE_TAG_IDS) {
    const btn = document.getElementById('refine-tag-' + tagId);
    if (btn) btn.addEventListener('click', () => composer.toggleTag(tagId));
  }

  window.addEventListener('keydown', (event) => {
    const action = UI.resolveShortcutAction(event);
    if (!action) return;
    if (action === 'close') {
      if (detailsPopover.isOpen || codeDrawer.isOpen || state.actionMenuOpen) {
        closeFloatingPanels();
      } else if (composer.isOpen) {
        composer.close();
        renderRefine();
      }
      renderOverlays();
      return;
    }
    if (!player) return;
    if (action === 'play-pause') {
      if (typeof event.preventDefault === 'function') event.preventDefault();
      player.toggle();
      updatePlayLabel();
    } else if (action === 'step-prev') {
      if (typeof event.preventDefault === 'function') event.preventDefault();
      applyPlayerChange(() => player.stepFrame(-1));
    } else if (action === 'step-next') {
      if (typeof event.preventDefault === 'function') event.preventDefault();
      applyPlayerChange(() => player.stepFrame(1));
    } else if (action === 'flip') {
      player.toggleFlip();
      updatePlayLabel();
    } else if (action === 'backdrop') {
      stageModel.cycle();
      applyStageMaterial();
      scheduleSizeChanged();
    }
  });

  bridge.on('ui/notifications/tool-input', (params) => onToolInput(params));
  bridge.on('ui/notifications/tool-result', (params) => onToolResult(params));
  bridge.onHostContextChanged((context) => applyHostContext(context));
  i18n.subscribe(() => renderText());

  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(() => scheduleSizeChanged());
    observer.observe(els.card);
  }
  window.addEventListener('resize', scheduleSizeChanged);

  applyStageMaterial();
  renderText();
  updateChatAvailability();
  sendSizeChanged();

  const appInfo = { name: 'pxs-preview-card', version: __PXS_VERSION__ };
  bridge.initialize(appInfo.name, appInfo.version, ['inline', 'fullscreen', 'pip']).then((result) => {
    state.hostCapabilities = bridge.hostCapabilities || (result && result.hostCapabilities) || {};
    applyHostContext(bridge.hostContext || {});
    state.handshakeDone = true;
    sendSizeChanged();
    maybeLoad();
    return result;
  }).catch((error) => {
    setStatus('Host bridge unavailable: ' + (error && error.message ? error.message : 'unknown error'), true);
    return null;
  });

  setTimeout(() => {
    if (state.handshakeDone && !state.pendingArgs && !state.pendingResult && !state.loaded && !state.loadStarted) {
      state.pendingArgs = { rigId: DEFAULT_RIG_ID };
      maybeLoad();
    }
  }, 1200);
})();
</script>
</body>
</html>
`, "studio.html": `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<title>PXS Studio</title>
<style>
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: var(--shell); overflow: hidden; }
  body { font-family: var(--font-sans); font-size: 12px; line-height: 1.45; color: var(--ink); }
  button, select, input { font-family: inherit; }
  button:disabled, select:disabled { cursor: not-allowed; opacity: 0.42; }
  .pxs-btn:hover:not(:disabled) { background: var(--surface-hover); border-color: var(--line-strong); }
  .pxs-btn-primary:hover:not(:disabled) { background: var(--accent-hover); border-color: var(--accent-hover); }
  .pxs-btn-outline:hover:not(:disabled) { border-color: var(--accent); }

  #app {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100vh;
    min-height: 0;
    background: var(--shell);
    color: var(--ink);
    overflow: hidden;
  }
  .topbar {
    height: 44px;
    flex: 0 0 44px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 0 12px;
    border-bottom: 1px solid var(--line);
    background: var(--shell);
  }
  .topbar-left { min-width: 0; flex: 1 1 auto; display: flex; align-items: center; gap: 8px; position: relative; }
  #app-title { font-size: 14px; font-weight: 600; color: var(--ink); }
  .topbar-right { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
  #status { font-size: 11px; color: var(--ink-2); max-width: 280px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #status.error { color: var(--danger); }
  .header-btn { height: 26px; padding: 0 8px; font-size: 12px; font-weight: 400; white-space: nowrap; }
  .icon-btn { width: 26px; height: 26px; padding: 0; }
  .pxs-btn.icon-btn { width: 26px; height: 26px; padding: 0; flex-shrink: 0; }
  .icon-btn svg, .header-btn svg { display: block; }

  .aux-switcher { position: relative; min-width: 0; }
  .switcher-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    max-width: 256px;
    height: 32px;
    padding: 0 8px;
    border: 1px solid var(--line);
    border-radius: var(--r-sm);
    background: var(--surface);
    color: var(--ink);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: background-color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease);
  }
  .switcher-btn:hover { background: var(--surface-hover); border-color: var(--line-strong); }
  #switcher-avatar { width: 24px; height: 24px; flex-shrink: 0; image-rendering: pixelated; background: var(--shell); border-radius: var(--r-xs); }
  #switcher-label { min-width: 0; max-width: 190px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .switcher-chevron { display: inline-flex; color: var(--ink-3); flex-shrink: 0; }
  .switcher-menu {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    z-index: 40;
    width: 280px;
    max-height: 420px;
    overflow-y: auto;
    padding: 4px;
  }

  .body-wrap { flex: 1 1 auto; min-height: 0; display: flex; }
  .library {
    width: 204px;
    flex: 0 0 204px;
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-right: 1px solid var(--line);
    background: var(--shell);
  }
  .library-scroll { flex: 1 1 auto; overflow-y: auto; padding: 8px; display: flex; flex-direction: column; gap: 12px; }
  .lib-section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 0 8px 4px;
  }
  .lib-section-head h2 { margin: 0; font-size: 11px; font-weight: 600; color: var(--ink-3); }
  .rig-list { display: flex; flex-direction: column; gap: 2px; }
  .rig-item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 4px 8px;
    border: 0;
    border-radius: var(--r-sm);
    background: transparent;
    color: var(--ink);
    text-align: left;
    cursor: pointer;
    transition: background-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease);
  }
  .rig-item:hover { background: var(--surface); }
  .rig-item[aria-selected="true"] { background: var(--accent-soft); }
  .rig-item[aria-selected="true"] .rig-item-name { color: var(--accent); }
  .rig-thumb {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    border-radius: var(--r-xs);
    background: var(--surface);
    image-rendering: pixelated;
  }
  .rig-item-name { min-width: 0; flex: 1 1 auto; font-size: 12px; line-height: 1.3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lib-empty { margin: 0; padding: 4px 8px; font-size: 11px; color: var(--ink-3); }

  .viewer { flex: 1 1 auto; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
  .stage { flex: 1 1 auto; min-height: 0; }
  #canvas {
    position: relative;
    z-index: 2;
    display: block;
    width: auto;
    height: auto;
    image-rendering: pixelated;
    image-rendering: crisp-edges;
  }
  .stage-tl { top: 8px; left: 8px; }
  .stage-tr { top: 8px; right: 8px; }
  .bd-swatch { width: 14px; height: 14px; border-radius: 50%; display: block; border: 1px solid var(--float-line); }
  .bd-darkroom { background: radial-gradient(circle at 35% 35%, var(--darkroom-center), var(--darkroom-edge)); }
  .bd-paper { background: radial-gradient(circle at 35% 35%, var(--paper-center), var(--paper-edge)); }
  .bd-alpha {
    background-color: var(--alpha-a);
    background-image: linear-gradient(45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(-45deg, var(--alpha-b) 25%, transparent 25%);
    background-size: 6px 6px;
  }
  .zoom-btn {
    height: 24px;
    min-width: 24px;
    padding: 0 4px;
    border: 0;
    border-radius: var(--r-xs);
    background: transparent;
    color: var(--float-ink);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease);
  }
  .zoom-btn:hover { background: var(--surface-hover); }
  .zoom-readout { font-family: var(--font-mono); font-weight: 400; min-width: 28px; text-align: center; font-variant-numeric: tabular-nums; }

  .transport-row {
    height: 40px;
    flex: 0 0 40px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 12px;
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
    background: var(--shell);
  }
  #app[data-mode="global"] .transport-row { height: 44px; flex-basis: 44px; }
  .transport-btns { display: inline-flex; align-items: center; gap: 2px; flex-shrink: 0; }
  .t-btn {
    height: 26px;
    min-width: 26px;
    padding: 0 6px;
    border: 1px solid transparent;
    border-radius: var(--r-sm);
    background: transparent;
    color: var(--ink-2);
    font-size: 11px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease);
  }
  .t-btn:hover { background: var(--surface); color: var(--ink); }
  #play { min-width: 46px; color: var(--ink); }
  #flip[aria-pressed="true"] { color: var(--accent); background: var(--accent-soft); border-color: var(--accent-ring); }
  #timeline { flex: 1 1 auto; display: flex; align-items: center; gap: 4px; min-width: 0; overflow-x: auto; scrollbar-width: none; }
  #timeline::-webkit-scrollbar { display: none; }
  .timeline-frame {
    flex: 1 1 18px;
    min-width: 18px;
    max-width: 36px;
    height: 22px;
    padding: 0 4px;
    border: 0;
    border-radius: var(--r-xs);
    background: var(--surface);
    color: var(--ink-3);
    font-family: var(--font-mono);
    font-size: 10.5px;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background-color var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease);
  }
  .timeline-frame:hover { background: var(--surface-hover); color: var(--ink-2); }
  .timeline-frame[aria-current="step"] { background: var(--accent); color: var(--on-accent); font-weight: 600; }
  #frame-label { font-size: 11px; color: var(--ink-2); white-space: nowrap; flex-shrink: 0; min-width: 58px; text-align: right; }

  .dock-controls {
    min-height: 48px;
    flex: 0 0 auto;
    padding: 4px 12px;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 12px;
    background: var(--shell);
  }
  #app[data-mode="global"] .dock-controls { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; gap: 12px; }
  #app[data-mode="global"] .dock-controls::-webkit-scrollbar { display: none; }
  .control-item { position: relative; display: inline-flex; align-items: center; flex-shrink: 0; }
  .picker-btn { height: 28px; padding: 0 8px; font-weight: 400; gap: 6px; }
  .action-static { cursor: default; color: var(--ink); }
  .action-menu {
    position: absolute;
    bottom: calc(100% + 4px);
    left: 0;
    z-index: 35;
    width: 216px;
    max-height: 280px;
    overflow-y: auto;
    padding: 4px;
  }
  .menu-group-label { padding: 4px 8px; font-size: 11px; font-weight: 600; color: var(--ink-3); }
  .menu-item {
    display: flex;
    width: 100%;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 4px 8px;
    border: 0;
    border-radius: var(--r-xs);
    background: transparent;
    color: var(--ink);
    font-size: 12px;
    text-align: left;
    cursor: pointer;
    transition: background-color var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease);
  }
  .menu-item:hover { background: var(--surface-hover); }
  .menu-item[aria-selected="true"] { background: var(--accent-soft); color: var(--accent); }
  .switcher-item { justify-content: flex-start; }
  .switcher-item canvas { width: 20px; height: 20px; flex-shrink: 0; image-rendering: pixelated; }

  .pxs-select {
    height: 28px;
    max-width: 168px;
    padding: 0 8px;
    border-radius: var(--r-sm);
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
    font-size: 12px;
    cursor: pointer;
    transition: border-color var(--dur-btn) var(--ease), background-color var(--dur-btn) var(--ease);
  }
  .pxs-select:hover:not(:disabled) { border-color: var(--line-strong); background: var(--surface-hover); }

  .palette-row { display: inline-flex; align-items: center; gap: 4px; flex-wrap: nowrap; flex-shrink: 0; }
  .palette-btn { height: 28px; padding: 0 8px; }
  .layer-row { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; flex-shrink: 0; }
  .pill-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ink-3); display: inline-block; }
  .layer-pill[aria-pressed="true"] .pill-dot { background: var(--accent); }
  .headgear-reason { flex-basis: 100%; font-size: 11px; color: var(--ink-2); line-height: 1.3; }

  .copilot-footer {
    flex: 0 0 auto;
    padding: 8px 12px;
    border-top: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: var(--shell);
  }
  #app[data-mode="global"] .copilot-footer { display: none; }
  .copilot-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
  #feedback-status { font-size: 11px; color: var(--ink-2); min-width: 0; overflow-wrap: anywhere; }
  .refine-composer { display: flex; flex-direction: column; gap: 4px; }
  .refine-chips { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }
  .refine-chip { height: 26px; font-size: 11px; }
  .refine-input-row { display: flex; align-items: center; gap: 4px; }
  #refine-input { flex: 1 1 auto; min-width: 0; }
  #refine-input[aria-invalid="true"] { border-color: var(--danger); }

  #overlay-scrim { position: fixed; inset: 0; z-index: 18; background: rgba(0, 0, 0, 0.34); }
  .details-popover, .code-drawer {
    position: fixed;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    z-index: 20;
    display: flex;
    flex-direction: column;
    width: min(480px, calc(100% - 32px));
    max-height: min(560px, calc(100% - 32px));
    overflow: hidden;
  }
  #code-drawer { width: min(560px, calc(100% - 32px)); }
  .popover-head {
    min-height: 44px;
    padding: 4px 8px 4px 16px;
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
  }
  .popover-title { font-size: 14px; font-weight: 600; }
  .popover-close { width: 26px; height: 26px; padding: 0; font-size: 14px; font-weight: 400; }
  .popover-body { padding: 12px 16px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; }
  .spec-grid { margin: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 4px 16px; }
  .spec-item { display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 4px 0; border-bottom: 1px solid var(--line); }
  .spec-key { font-size: 11px; color: var(--ink-2); }
  .spec-val { margin: 0; font-family: var(--font-mono); font-size: 11px; font-variant-numeric: tabular-nums; color: var(--ink); overflow-wrap: anywhere; }
  .shortcuts-title { font-size: 11px; font-weight: 600; color: var(--ink-2); margin-bottom: 4px; }
  .shortcut-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 4px 0; font-size: 11px; color: var(--ink-2); }
  .kbd { font-family: var(--font-mono); color: var(--ink); background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-xs); padding: 0 4px; }

  .code-tabs { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .code-tab { height: 28px; padding: 0 8px; border: 1px solid transparent; border-radius: var(--r-sm); background: transparent; color: var(--ink-2); font-size: 12px; cursor: pointer; transition: background-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease); }
  .code-tab[aria-selected="true"] { background: var(--accent-soft); color: var(--accent); border-color: var(--accent-ring); }
  .code-body { padding: 12px 16px 8px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; }
  #code-path { font-size: 11px; color: var(--ink-2); font-family: var(--font-mono); overflow-wrap: anywhere; }
  #code-snippet { display: block; max-height: 240px; overflow: auto; margin: 0; font-size: 11.5px; }
  .code-foot { padding: 0 16px 12px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .rel-note { font-size: 11px; color: var(--ink-3); }
  #code-status { font-size: 11px; color: var(--ink-2); }
</style>
<style id="pxs-atelier-shared">
:root, [data-theme="dark"] {
  --canvas: #0d0f13;
  --shell: #13161c;
  --surface: #1a1e26;
  --surface-hover: #232833;
  --surface-active: #2a303d;
  --line: #ffffff14;
  --line-strong: #ffffff24;
  --ink: #eef0f4;
  --ink-2: #98a1b2;
  --ink-3: #697386;
  --accent: #e5a94c;
  --accent-hover: #f0be6e;
  --accent-soft: #e5a94c24;
  --accent-ring: #e5a94c6b;
  --on-accent: #181207;
  --ok: #5bbd82;
  --ok-soft: #5bbd8221;
  --warn: #e5a94c;
  --warn-soft: #e5a94c21;
  --danger: #e06c65;
  --danger-soft: #e06c6521;
  --float-bg: #101319c7;
  --float-line: #ffffff1c;
  --float-ink: #eef0f4;
  --darkroom-center: #222735;
  --darkroom-mid: #141720;
  --darkroom-edge: #0c0e13;
  --darkroom-horizon: #ffffff38;
  --paper-base: #ebe1cd;
  --paper-center: #f4ecdc;
  --paper-mid: #e4d6bd;
  --paper-edge: #d8c7aa;
  --paper-grid: #5c432224;
  --paper-horizon: #5c43225c;
  --alpha-a: #1a1e26;
  --alpha-b: #252a35;
  --background-100: #13161c;
  --background-200: #1a1e26;
  --background-300: #232833;
  --gray-1000: #eef0f4;
  --gray-900: #98a1b2;
  --amber-700: #e5a94c;
  --red-700: #e06c65;
  color-scheme: dark;
}
[data-theme="light"] {
  --canvas: #f6f5f2;
  --shell: #ffffff;
  --surface: #efede8;
  --surface-hover: #e6e3dc;
  --surface-active: #dcd8cf;
  --line: #14161c17;
  --line-strong: #14161c29;
  --ink: #17191f;
  --ink-2: #5c6370;
  --ink-3: #7d8492;
  --accent: #b87014;
  --accent-hover: #9c5c0c;
  --accent-soft: #b870141a;
  --accent-ring: #b870145c;
  --on-accent: #ffffff;
  --ok: #267c4b;
  --ok-soft: #267c4b1a;
  --warn: #b87014;
  --warn-soft: #b870141a;
  --danger: #c0392b;
  --danger-soft: #c0392b17;
  --float-bg: #ffffffd6;
  --float-line: #14161c1f;
  --float-ink: #17191f;
  --darkroom-center: #222735;
  --darkroom-mid: #141720;
  --darkroom-edge: #0c0e13;
  --darkroom-horizon: #ffffff38;
  --paper-base: #ebe1cd;
  --paper-center: #f4ecdc;
  --paper-mid: #e4d6bd;
  --paper-edge: #d8c7aa;
  --paper-grid: #5c432224;
  --paper-horizon: #5c43225c;
  --alpha-a: #f0eee9;
  --alpha-b: #dedad1;
  --background-100: #ffffff;
  --background-200: #efede8;
  --background-300: #e6e3dc;
  --gray-1000: #17191f;
  --gray-900: #5c6370;
  --amber-700: #b87014;
  --red-700: #c0392b;
  color-scheme: light;
}
:root {
  --font-sans: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  --r-xs: 4px;
  --r-sm: 6px;
  --r-md: 8px;
  --r-lg: 12px;
  --r-pill: 999px;
  --s-1: 4px;
  --s-2: 8px;
  --s-3: 12px;
  --s-4: 16px;
  --s-5: 20px;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --dur-fast: 110ms;
  --dur-cell: 120ms;
  --dur-btn: 140ms;
  --dur-toast: 160ms;
  --shadow-pop: 0 12px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px var(--line-strong);
  --shadow-toast: 0 8px 24px rgba(0, 0, 0, 0.35);
}
[data-theme="light"] {
  --shadow-pop: 0 12px 28px rgba(20, 22, 28, 0.14), 0 0 0 1px var(--line-strong);
}
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.pxs-mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
.pxs-truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pxs-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.pxs-stage { position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden; user-select: none; }
.pxs-stage[data-backdrop="darkroom"] { background: radial-gradient(circle at 50% 48%, var(--darkroom-center) 0%, var(--darkroom-mid) 55%, var(--darkroom-edge) 100%); }
.pxs-stage[data-backdrop="paper"] { background-color: var(--paper-base); background-image: radial-gradient(var(--paper-grid) 1px, transparent 1px), radial-gradient(circle at 50% 46%, var(--paper-center) 0%, var(--paper-mid) 72%, var(--paper-edge) 100%); background-size: 12px 12px, 100% 100%; }
.pxs-stage[data-backdrop="alpha"] { background-color: var(--alpha-a); background-image: linear-gradient(45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(-45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--alpha-b) 75%), linear-gradient(-45deg, transparent 75%, var(--alpha-b) 75%); background-size: 16px 16px; background-position: 0 0, 0 8px, 8px -8px, -8px 0; }
.pxs-ground-line { position: absolute; left: -34%; right: -34%; top: var(--pxs-ground-top, 88%); height: 1px; pointer-events: none; z-index: 1; background: linear-gradient(90deg, transparent 0%, var(--darkroom-horizon) 22%, var(--darkroom-horizon) 78%, transparent 100%); }
[data-backdrop="paper"] .pxs-ground-line { height: 0; background: none; border-top: 1px dashed var(--paper-horizon); }
[data-backdrop="alpha"] .pxs-ground-line { display: none; }
.pxs-canvas { image-rendering: pixelated; }
.pxs-float { position: absolute; z-index: 4; display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: var(--r-sm); background: var(--float-bg); border: 1px solid var(--float-line); backdrop-filter: blur(8px); color: var(--float-ink); }
.pxs-backdrop-btn { flex: 0 0 22px; width: 22px; height: 22px; padding: 0; aspect-ratio: 1; border: 0; border-radius: 50%; background: transparent; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background-color var(--dur-btn) var(--ease); }
.pxs-backdrop-btn[aria-pressed="true"] { box-shadow: inset 0 0 0 1.5px var(--accent); }
.pxs-backdrop-btn .bd-swatch { flex: 0 0 14px; width: 14px; height: 14px; aspect-ratio: 1; border-radius: 50%; }
.pxs-stage-rig-wrap { position: relative; z-index: 2; display: inline-flex; align-items: center; justify-content: center; line-height: 0; }
.pxs-swatch-dots { display: inline-flex; align-items: center; padding-left: 4px; }
.pxs-swatch-dots i { width: 8px; height: 8px; border-radius: 50%; display: block; margin-left: -4px; border: 1px solid var(--shell); }
.pxs-compass { display: inline-grid; grid-template-columns: repeat(3, 20px); grid-template-rows: repeat(3, 18px); gap: 2px; padding: 2px; border-radius: var(--r-sm); background: var(--surface); vertical-align: middle; }
.pxs-compass-cell { width: 20px; height: 18px; padding: 0; border: 0; border-radius: 3px; font-family: var(--font-mono); font-size: 8px; font-weight: 600; letter-spacing: -0.02em; color: var(--ink-2); background: transparent; display: inline-flex; align-items: center; justify-content: center; transition: background-color var(--dur-cell) var(--ease), color var(--dur-cell) var(--ease); }
.pxs-compass-cell:hover:not(:disabled) { background: var(--surface-active); color: var(--ink); }
.pxs-compass-cell[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); }
.pxs-compass-cell:disabled { opacity: 0.22; cursor: not-allowed; }
.pxs-compass-center { width: 20px; height: 18px; display: inline-flex; align-items: center; justify-content: center; }
.pxs-compass-center::after { content: ""; width: 4px; height: 4px; border-radius: 50%; background: var(--ink-3); }
.pxs-pill { display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 8px; border-radius: var(--r-pill); border: 1px solid transparent; background: var(--surface); color: var(--ink-2); font: 400 11px/1.45 var(--font-sans); cursor: pointer; transition: background-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease); }
.pxs-pill[aria-pressed="true"] { background: var(--accent-soft); color: var(--accent); border-color: var(--accent-ring); }
.pxs-btn { display: inline-flex; align-items: center; justify-content: center; gap: 4px; height: 30px; padding: 0 12px; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--surface); color: var(--ink); font: 500 12px/1.45 var(--font-sans); cursor: pointer; transition: background-color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease); }
.pxs-btn:hover:not(:disabled) { background: var(--surface-hover); border-color: var(--line-strong); }
.pxs-btn-primary { background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600; }
.pxs-btn-primary:hover:not(:disabled) { background: var(--accent-hover); border-color: var(--accent-hover); }
.pxs-btn-outline { background: var(--accent-soft); border-color: var(--accent-ring); color: var(--accent); }
.pxs-btn-ghost { background: transparent; border-color: transparent; color: var(--ink-2); }
.pxs-btn:disabled, .pxs-pill:disabled { opacity: 0.42; cursor: not-allowed; }
.pxs-popover { background: var(--shell); color: var(--ink); border-radius: var(--r-lg); box-shadow: var(--shadow-pop); border: 1px solid var(--line-strong); }
.pxs-code-block { background: var(--canvas); color: var(--ink); border: 1px solid var(--line); border-radius: var(--r-md); padding: 12px; font: 400 11.5px/1.55 var(--font-mono); font-variant-numeric: tabular-nums; white-space: pre-wrap; word-break: break-word; overflow-x: auto; }
.pxs-refine-input { height: 30px; padding: 0 8px; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--shell); color: var(--ink); font: 400 12px/1.45 var(--font-sans); }
.pxs-refine-input::placeholder { color: var(--ink-3); }
.pxs-conflict-banner { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px; background: var(--danger-soft); border-top: 1px solid var(--danger); color: var(--ink); font: 400 12px/1.45 var(--font-sans); }
.pxs-toast { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); background: var(--ink); color: var(--canvas); border-radius: var(--r-pill); padding: 8px 12px; box-shadow: var(--shadow-toast); pointer-events: none; font: 500 12px/1.45 var(--font-sans); transition: opacity var(--dur-toast) var(--ease), transform var(--dur-toast) var(--ease); }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}
</style>
</head>
<body>
<main id="app" data-mode="aux_pane">
  <header id="topbar" class="topbar">
    <div class="topbar-left">
      <div id="aux-switcher" class="aux-switcher">
        <button id="rig-switcher-btn" type="button" class="switcher-btn" aria-haspopup="listbox" aria-expanded="false">
          <canvas id="switcher-avatar" width="24" height="24" aria-hidden="true"></canvas>
          <span id="switcher-label">PXS Studio</span>
          <span class="switcher-chevron"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 6 8 10 12 6"></polyline></svg></span>
        </button>
        <div id="rig-switcher-menu" class="pxs-popover switcher-menu" role="listbox" hidden></div>
      </div>
      <strong id="app-title" translate="no" hidden>PXS Studio</strong>
      <span id="status" role="status" aria-live="polite"></span>
    </div>
    <div class="topbar-right">
      <button id="refresh" type="button" class="pxs-btn pxs-btn-ghost icon-btn" title="Refresh">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.3-3.4"></path><polyline points="13 2.5 13 5.5 10 5.5"></polyline></svg>
      </button>
      <button id="details-toggle" type="button" class="pxs-btn pxs-btn-ghost header-btn" aria-expanded="false">ⓘ Details</button>
      <button id="code-toggle" type="button" class="pxs-btn header-btn" aria-expanded="false">Get Code</button>
    </div>
  </header>

  <div id="body-wrap" class="body-wrap">
    <aside id="library" class="library" aria-label="Character library" hidden>
      <div class="library-scroll">
        <section aria-labelledby="project-heading">
          <div class="lib-section-head"><h2 id="project-heading">Your Project</h2></div>
          <div id="workspace-list" class="rig-list" role="listbox"></div>
        </section>
        <section aria-labelledby="demo-heading">
          <div class="lib-section-head"><h2 id="demo-heading">Starter Demos</h2></div>
          <div id="builtin-list" class="rig-list" role="listbox"></div>
        </section>
      </div>
    </aside>

    <section id="viewer" class="viewer" aria-label="Character stage">
      <div id="stage" class="pxs-stage stage" data-backdrop="darkroom">
        <div id="stage-rig-wrap" class="pxs-stage-rig-wrap">
          <canvas id="canvas" class="pxs-canvas" width="192" height="240" aria-label="PXS-Rig character canvas"></canvas>
          <div class="pxs-ground-line" aria-hidden="true"></div>
        </div>
        <div id="backdrop-group" class="pxs-float stage-tl" role="group">
          <button id="backdrop-darkroom" type="button" class="pxs-backdrop-btn" aria-pressed="true"><span class="bd-swatch bd-darkroom"></span></button>
          <button id="backdrop-paper" type="button" class="pxs-backdrop-btn" aria-pressed="false"><span class="bd-swatch bd-paper"></span></button>
          <button id="backdrop-alpha" type="button" class="pxs-backdrop-btn" aria-pressed="false"><span class="bd-swatch bd-alpha"></span></button>
        </div>
        <div id="zoom-group" class="pxs-float stage-tr" role="group" aria-label="Zoom">
          <button id="zoom-out" type="button" class="zoom-btn" aria-label="Zoom out">−</button>
          <button id="zoom-auto" type="button" class="zoom-btn zoom-readout" aria-label="Auto fit">1×</button>
          <button id="zoom-in" type="button" class="zoom-btn" aria-label="Zoom in">+</button>
        </div>
      </div>

      <div id="transport-row" class="transport-row">
        <div class="transport-btns" role="group" aria-label="Playback">
          <button id="play" type="button" class="t-btn">Pause</button>
          <button id="prev-frame" type="button" class="t-btn" aria-label="Previous frame">‹</button>
          <button id="step" type="button" class="t-btn" aria-label="Next frame">›</button>
          <button id="flip" type="button" class="t-btn" aria-label="Flip horizontal" aria-pressed="false">⇄</button>
        </div>
        <div id="timeline" role="group" aria-label="Frame timeline"></div>
        <span id="frame-label" class="pxs-mono" translate="no">Frame 1 / 1</span>
      </div>

      <div id="dock-controls" class="dock-controls">
        <div id="motion-group" class="control-item">
          <button id="action-toggle" type="button" class="pxs-btn picker-btn" aria-haspopup="listbox" aria-expanded="false"></button>
          <span id="action-static" class="pxs-pill action-static" translate="no" hidden></span>
          <div id="action-menu" class="pxs-popover action-menu" role="listbox" hidden></div>
        </div>
        <div id="direction-group" class="control-item">
          <div id="compass" class="pxs-compass" role="group"></div>
        </div>
        <div id="palette-group" class="palette-row" role="group"></div>
        <div id="outfit-group" class="control-item">
          <select id="outfit" class="pxs-select" aria-label="Outfit"></select>
        </div>
        <div id="layers-group" class="layer-row">
          <button id="weapon-toggle" type="button" class="pxs-pill layer-pill" aria-pressed="false"><span class="pill-dot" aria-hidden="true"></span><span id="weapon-label">Weapon</span></button>
          <button id="headgear-toggle" type="button" class="pxs-pill layer-pill" aria-pressed="false"><span class="pill-dot" aria-hidden="true"></span><span id="headgear-label">Headgear</span></button>
          <button id="vfx-toggle" type="button" class="pxs-pill layer-pill" aria-pressed="false"><span class="pill-dot" aria-hidden="true"></span><span id="vfx-label">VFX</span></button>
          <span id="headgear-reason" class="headgear-reason" hidden></span>
        </div>
      </div>

      <footer id="copilot-footer" class="copilot-footer">
        <div id="refine-composer" class="refine-composer" hidden>
          <div id="refine-tags" class="refine-chips" role="group">
            <button type="button" id="refine-tag-silhouette" class="pxs-pill refine-chip" aria-pressed="false"></button>
            <button type="button" id="refine-tag-motion" class="pxs-pill refine-chip" aria-pressed="false"></button>
            <button type="button" id="refine-tag-colors" class="pxs-pill refine-chip" aria-pressed="false"></button>
            <button type="button" id="refine-tag-outfit" class="pxs-pill refine-chip" aria-pressed="false"></button>
          </div>
          <div class="refine-input-row">
            <input id="refine-input" class="pxs-refine-input" type="text" maxlength="300" aria-invalid="false" />
            <button id="refine-send" type="button" class="pxs-btn pxs-btn-primary">Send</button>
            <button id="refine-close" type="button" class="pxs-btn pxs-btn-ghost icon-btn" aria-label="Close">×</button>
          </div>
        </div>
        <div class="copilot-actions">
          <button id="use-in-project" type="button" class="pxs-btn pxs-btn-primary">Use in Project</button>
          <button id="refine-toggle" type="button" class="pxs-btn" aria-expanded="false">Refine…</button>
          <span id="feedback-status" role="status" aria-live="polite"></span>
        </div>
      </footer>
    </section>
  </div>

  <div id="overlay-scrim" hidden></div>

  <div id="details-popover" class="pxs-popover details-popover" role="dialog" aria-labelledby="details-title" hidden>
    <div class="popover-head">
      <span id="details-title" class="popover-title">Details</span>
      <button id="details-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button>
    </div>
    <div class="popover-body">
      <dl id="details-specs" class="spec-grid"></dl>
      <div id="details-shortcuts"></div>
    </div>
  </div>

  <div id="code-drawer" class="pxs-popover code-drawer" role="dialog" aria-label="Get Code" hidden>
    <div class="popover-head">
      <div class="code-tabs" role="tablist">
        <button id="code-tab-html" type="button" class="code-tab" role="tab" aria-selected="true">HTML &lt;pxs-rig&gt;</button>
        <button id="code-tab-js" type="button" class="code-tab" role="tab" aria-selected="false">JavaScript</button>
        <button id="code-tab-react" type="button" class="code-tab" role="tab" aria-selected="false">React</button>
      </div>
      <button id="code-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button>
    </div>
    <div class="code-body">
      <span id="code-path" translate="no"></span>
      <code id="code-snippet" class="pxs-code-block" translate="no"></code>
    </div>
    <div class="code-foot">
      <span class="rel-note" id="code-rel-note">Relative path from workspace</span>
      <span id="code-status" role="status" aria-live="polite"></span>
      <button id="code-copy" type="button" class="pxs-btn pxs-btn-outline header-btn">Copy</button>
    </div>
  </div>
</main>
<script>
var PXSStudioUI=(()=>{var J=Object.defineProperty;var Mt=Object.getOwnPropertyDescriptor;var Ct=Object.getOwnPropertyNames;var Nt=Object.prototype.hasOwnProperty;var At=(e,t,n)=>t in e?J(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n;var Ot=(e,t)=>{for(var n in t)J(e,n,{get:t[n],enumerable:!0})},Et=(e,t,n,r)=>{if(t&&typeof t=="object"||typeof t=="function")for(let i of Ct(t))!Nt.call(e,i)&&i!==n&&J(e,i,{get:()=>t[i],enumerable:!(r=Mt(t,i))||r.enumerable});return e};var Ft=e=>Et(J({},"__esModule",{value:!0}),e);var d=(e,t,n)=>At(e,typeof t!="symbol"?t+"":t,n);var kn={};Ot(kn,{ACTION_CATEGORY:()=>at,BRIDGE_PROTOCOL_VERSION:()=>je,CATEGORY_ORDER:()=>ce,CODE_TABS:()=>gt,COMPASS_SLOTS:()=>it,DARK_TOKENS:()=>ze,DEFAULT_FALLBACK_SWATCHES:()=>le,DEFAULT_LOCALE:()=>we,DEFAULT_LUT:()=>w,DICTIONARIES:()=>ve,DIRECTION_ORDER:()=>ie,HOST_CONTEXT_CHANGED_METHOD:()=>Q,ICON_PATHS:()=>Z,JsonRpcBridge:()=>ee,LIGHT_TOKENS:()=>$e,MAX_FRAME_COUNT:()=>Pn,MAX_FRAME_DIMENSION:()=>Tn,MAX_STRIP_PIXELS:()=>Dn,MAX_VIEWPORT_DIMENSION:()=>_n,PALETTE_KEYS:()=>se,REFINE_TAGS:()=>pe,RESOURCES_EXTENSION:()=>Ue,RigPlayer:()=>Re,SHARED_TOKENS_CSS:()=>Pt,STAGE_LABEL_KEYS:()=>tn,STAGE_MATERIALS:()=>ae,STAGE_SHORTCUT_KEY:()=>nn,SUPPORTED_LOCALES:()=>$t,UI_MESSAGE_METHOD:()=>te,actionDisplayName:()=>G,actionHasVfx:()=>ue,actionNames:()=>F,advancePlayback:()=>qe,applyStageToElement:()=>an,availablePaletteKeys:()=>Ee,buildCapabilityGating:()=>mn,buildCodeSnippets:()=>de,buildCompassModel:()=>Le,buildDetailsModel:()=>yn,buildDetailsSpecs:()=>kt,buildFramePlan:()=>_,buildHeadgearGate:()=>ft,buildIntegrationSnippet:()=>Ne,buildMotionModel:()=>ut,buildOutfitGate:()=>pt,buildRefineMessage:()=>Pe,buildRelativeRigPath:()=>xt,buildRigSourceRef:()=>fe,buildShortcutHints:()=>wt,buildUserMessagePayload:()=>ne,canSendChatMessage:()=>Ht,categoryForAction:()=>lt,computeDrawGeometry:()=>Ze,computeShoeSoleBaseline:()=>on,computeThumbnailFit:()=>mt,computeViewport:()=>X,createBridge:()=>Bt,createCodeDrawer:()=>bn,createDetailsPopover:()=>xn,createI18n:()=>Gt,createRefineComposer:()=>wn,createStageModel:()=>rn,decodeBase64:()=>Me,decodeBase64Text:()=>Yt,decodeIndices:()=>Y,decodeVfxAsset:()=>en,defaultScaleForViewport:()=>Je,defaultStageMaterial:()=>Ae,directionKeys:()=>z,documentCanvasFactory:()=>oe,extractPaletteSwatchCss:()=>dn,extractPaletteSwatches:()=>rt,formatByteSize:()=>vt,frameIndexAt:()=>Ye,groupActions:()=>ct,iconSvg:()=>_t,isBuiltinRigSource:()=>yt,isHostWritableContext:()=>Ke,isRecord:()=>y,isRefineTagId:()=>_e,isStageMaterial:()=>Oe,isTextInputTarget:()=>et,markUntranslated:()=>Xt,nextStageMaterial:()=>Qe,outfitDisplayName:()=>Se,paletteDisplayName:()=>Kt,pickSalientIndices:()=>nt,renderCompassHtml:()=>pn,renderFramePlan:()=>q,renderRigThumbnailCanvas:()=>ht,renderRigThumbnailDataUrl:()=>hn,resolveLocale:()=>ke,resolveLocaleFromContext:()=>xe,resolveOutfit:()=>Xe,resolveShortcutAction:()=>sn,resolveView:()=>j,rgbToCss:()=>tt,rgbToHex:()=>un,rigDisplayTitle:()=>Wt,rigHasAnyVfx:()=>st,sanitizeIdentifier:()=>v,selectCompassDirection:()=>fn,selectPalette:()=>E,translate:()=>f,vfxRefsForFrame:()=>Ge});function y(e){return e!==null&&typeof e=="object"&&!Array.isArray(e)}var $e={canvas:"#f6f5f2",shell:"#ffffff",surface:"#efede8","surface-hover":"#e6e3dc","surface-active":"#dcd8cf",line:"#14161c17","line-strong":"#14161c29",ink:"#17191f","ink-2":"#5c6370","ink-3":"#7d8492",accent:"#b87014","accent-hover":"#9c5c0c","accent-soft":"#b870141a","accent-ring":"#b870145c","on-accent":"#ffffff",ok:"#267c4b","ok-soft":"#267c4b1a",warn:"#b87014","warn-soft":"#b870141a",danger:"#c0392b","danger-soft":"#c0392b17","float-bg":"#ffffffd6","float-line":"#14161c1f","float-ink":"#17191f","darkroom-center":"#222735","darkroom-mid":"#141720","darkroom-edge":"#0c0e13","darkroom-horizon":"#ffffff38","paper-base":"#ebe1cd","paper-center":"#f4ecdc","paper-mid":"#e4d6bd","paper-edge":"#d8c7aa","paper-grid":"#5c432224","paper-horizon":"#5c43225c","alpha-a":"#f0eee9","alpha-b":"#dedad1","background-100":"#ffffff","background-200":"#efede8","background-300":"#e6e3dc","gray-1000":"#17191f","gray-900":"#5c6370","amber-700":"#b87014","red-700":"#c0392b"},ze={canvas:"#0d0f13",shell:"#13161c",surface:"#1a1e26","surface-hover":"#232833","surface-active":"#2a303d",line:"#ffffff14","line-strong":"#ffffff24",ink:"#eef0f4","ink-2":"#98a1b2","ink-3":"#697386",accent:"#e5a94c","accent-hover":"#f0be6e","accent-soft":"#e5a94c24","accent-ring":"#e5a94c6b","on-accent":"#181207",ok:"#5bbd82","ok-soft":"#5bbd8221",warn:"#e5a94c","warn-soft":"#e5a94c21",danger:"#e06c65","danger-soft":"#e06c6521","float-bg":"#101319c7","float-line":"#ffffff1c","float-ink":"#eef0f4","darkroom-center":"#222735","darkroom-mid":"#141720","darkroom-edge":"#0c0e13","darkroom-horizon":"#ffffff38","paper-base":"#ebe1cd","paper-center":"#f4ecdc","paper-mid":"#e4d6bd","paper-edge":"#d8c7aa","paper-grid":"#5c432224","paper-horizon":"#5c43225c","alpha-a":"#1a1e26","alpha-b":"#252a35","background-100":"#13161c","background-200":"#1a1e26","background-300":"#232833","gray-1000":"#eef0f4","gray-900":"#98a1b2","amber-700":"#e5a94c","red-700":"#e06c65"},Lt='ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',Tt="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";function Be(e,t,n=""){let r=Object.entries(t).map(([i,o])=>\`  --\${i}: \${o};\`);return\`\${e} {
\${r.join(\`
\`)}\${n?\`
\${n}\`:""}
}\`}var Dt=[\`  --font-sans: \${Lt};\`,\`  --font-mono: \${Tt};\`,"  --r-xs: 4px;","  --r-sm: 6px;","  --r-md: 8px;","  --r-lg: 12px;","  --r-pill: 999px;","  --s-1: 4px;","  --s-2: 8px;","  --s-3: 12px;","  --s-4: 16px;","  --s-5: 20px;","  --ease: cubic-bezier(0.22, 1, 0.36, 1);","  --dur-fast: 110ms;","  --dur-cell: 120ms;","  --dur-btn: 140ms;","  --dur-toast: 160ms;"].join(\`
\`),Pt=[Be(':root, [data-theme="dark"]',ze,"  color-scheme: dark;"),Be('[data-theme="light"]',$e,"  color-scheme: light;"),\`:root {
\${Dt}
  --shadow-pop: 0 12px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px var(--line-strong);
  --shadow-toast: 0 8px 24px rgba(0, 0, 0, 0.35);
}
[data-theme="light"] {
  --shadow-pop: 0 12px 28px rgba(20, 22, 28, 0.14), 0 0 0 1px var(--line-strong);
}\`,":focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }",".pxs-mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }",".pxs-truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",".pxs-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }",".pxs-stage { position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden; user-select: none; }",'.pxs-stage[data-backdrop="darkroom"] { background: radial-gradient(circle at 50% 48%, var(--darkroom-center) 0%, var(--darkroom-mid) 55%, var(--darkroom-edge) 100%); }','.pxs-stage[data-backdrop="paper"] { background-color: var(--paper-base); background-image: radial-gradient(var(--paper-grid) 1px, transparent 1px), radial-gradient(circle at 50% 46%, var(--paper-center) 0%, var(--paper-mid) 72%, var(--paper-edge) 100%); background-size: 12px 12px, 100% 100%; }','.pxs-stage[data-backdrop="alpha"] { background-color: var(--alpha-a); background-image: linear-gradient(45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(-45deg, var(--alpha-b) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--alpha-b) 75%), linear-gradient(-45deg, transparent 75%, var(--alpha-b) 75%); background-size: 16px 16px; background-position: 0 0, 0 8px, 8px -8px, -8px 0; }',".pxs-ground-line { position: absolute; left: -34%; right: -34%; top: var(--pxs-ground-top, 88%); height: 1px; pointer-events: none; z-index: 1; background: linear-gradient(90deg, transparent 0%, var(--darkroom-horizon) 22%, var(--darkroom-horizon) 78%, transparent 100%); }",'[data-backdrop="paper"] .pxs-ground-line { height: 0; background: none; border-top: 1px dashed var(--paper-horizon); }','[data-backdrop="alpha"] .pxs-ground-line { display: none; }',".pxs-canvas { image-rendering: pixelated; }",".pxs-float { position: absolute; z-index: 4; display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: var(--r-sm); background: var(--float-bg); border: 1px solid var(--float-line); backdrop-filter: blur(8px); color: var(--float-ink); }",".pxs-backdrop-btn { flex: 0 0 22px; width: 22px; height: 22px; padding: 0; aspect-ratio: 1; border: 0; border-radius: 50%; background: transparent; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background-color var(--dur-btn) var(--ease); }",'.pxs-backdrop-btn[aria-pressed="true"] { box-shadow: inset 0 0 0 1.5px var(--accent); }',".pxs-backdrop-btn .bd-swatch { flex: 0 0 14px; width: 14px; height: 14px; aspect-ratio: 1; border-radius: 50%; }",".pxs-stage-rig-wrap { position: relative; z-index: 2; display: inline-flex; align-items: center; justify-content: center; line-height: 0; }",".pxs-swatch-dots { display: inline-flex; align-items: center; padding-left: 4px; }",".pxs-swatch-dots i { width: 8px; height: 8px; border-radius: 50%; display: block; margin-left: -4px; border: 1px solid var(--shell); }",".pxs-compass { display: inline-grid; grid-template-columns: repeat(3, 20px); grid-template-rows: repeat(3, 18px); gap: 2px; padding: 2px; border-radius: var(--r-sm); background: var(--surface); vertical-align: middle; }",".pxs-compass-cell { width: 20px; height: 18px; padding: 0; border: 0; border-radius: 3px; font-family: var(--font-mono); font-size: 8px; font-weight: 600; letter-spacing: -0.02em; color: var(--ink-2); background: transparent; display: inline-flex; align-items: center; justify-content: center; transition: background-color var(--dur-cell) var(--ease), color var(--dur-cell) var(--ease); }",".pxs-compass-cell:hover:not(:disabled) { background: var(--surface-active); color: var(--ink); }",'.pxs-compass-cell[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); }',".pxs-compass-cell:disabled { opacity: 0.22; cursor: not-allowed; }",".pxs-compass-center { width: 20px; height: 18px; display: inline-flex; align-items: center; justify-content: center; }",'.pxs-compass-center::after { content: ""; width: 4px; height: 4px; border-radius: 50%; background: var(--ink-3); }',".pxs-pill { display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 8px; border-radius: var(--r-pill); border: 1px solid transparent; background: var(--surface); color: var(--ink-2); font: 400 11px/1.45 var(--font-sans); cursor: pointer; transition: background-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease); }",'.pxs-pill[aria-pressed="true"] { background: var(--accent-soft); color: var(--accent); border-color: var(--accent-ring); }',".pxs-btn { display: inline-flex; align-items: center; justify-content: center; gap: 4px; height: 30px; padding: 0 12px; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--surface); color: var(--ink); font: 500 12px/1.45 var(--font-sans); cursor: pointer; transition: background-color var(--dur-btn) var(--ease), border-color var(--dur-btn) var(--ease), color var(--dur-btn) var(--ease); }",".pxs-btn:hover:not(:disabled) { background: var(--surface-hover); border-color: var(--line-strong); }",".pxs-btn-primary { background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600; }",".pxs-btn-primary:hover:not(:disabled) { background: var(--accent-hover); border-color: var(--accent-hover); }",".pxs-btn-outline { background: var(--accent-soft); border-color: var(--accent-ring); color: var(--accent); }",".pxs-btn-ghost { background: transparent; border-color: transparent; color: var(--ink-2); }",".pxs-btn:disabled, .pxs-pill:disabled { opacity: 0.42; cursor: not-allowed; }",".pxs-popover { background: var(--shell); color: var(--ink); border-radius: var(--r-lg); box-shadow: var(--shadow-pop); border: 1px solid var(--line-strong); }",".pxs-code-block { background: var(--canvas); color: var(--ink); border: 1px solid var(--line); border-radius: var(--r-md); padding: 12px; font: 400 11.5px/1.55 var(--font-mono); font-variant-numeric: tabular-nums; white-space: pre-wrap; word-break: break-word; overflow-x: auto; }",".pxs-refine-input { height: 30px; padding: 0 8px; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--shell); color: var(--ink); font: 400 12px/1.45 var(--font-sans); }",".pxs-refine-input::placeholder { color: var(--ink-3); }",".pxs-conflict-banner { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px; background: var(--danger-soft); border-top: 1px solid var(--danger); color: var(--ink); font: 400 12px/1.45 var(--font-sans); }",".pxs-toast { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); background: var(--ink); color: var(--canvas); border-radius: var(--r-pill); padding: 8px 12px; box-shadow: var(--shadow-toast); pointer-events: none; font: 500 12px/1.45 var(--font-sans); transition: opacity var(--dur-toast) var(--ease), transform var(--dur-toast) var(--ease); }",\`@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}\`].join(\`
\`);var Z={play:'<polygon points="5 3 13 8 5 13 5 3" fill="currentColor" stroke="none"></polygon>',pause:'<rect x="4" y="3" width="3" height="10" rx="0.5" fill="currentColor" stroke="none"></rect><rect x="9" y="3" width="3" height="10" rx="0.5" fill="currentColor" stroke="none"></rect>',prev:'<polyline points="10 3 5 8 10 13"></polyline>',next:'<polyline points="6 3 11 8 6 13"></polyline>',flip:'<polyline points="6 4 2 8 6 12"></polyline><line x1="8" y1="2.5" x2="8" y2="13.5"></line><polyline points="10 4 14 8 10 12"></polyline>',info:'<circle cx="8" cy="8" r="6"></circle><line x1="8" y1="7.2" x2="8" y2="11"></line><circle cx="8" cy="4.9" r="0.6" fill="currentColor" stroke="none"></circle>',code:'<polyline points="5.5 5 2 8 5.5 11"></polyline><polyline points="10.5 5 14 8 10.5 11"></polyline><line x1="9" y1="3.5" x2="7" y2="12.5"></line>',refresh:'<path d="M13 8a5 5 0 1 1-1.3-3.4"></path><polyline points="13 2.5 13 5.5 10 5.5"></polyline>',chevronDown:'<polyline points="4 6 8 10 12 6"></polyline>',chevronRight:'<polyline points="6 4 10 8 6 12"></polyline>',x:'<line x1="4" y1="4" x2="12" y2="12"></line><line x1="12" y1="4" x2="4" y2="12"></line>',copy:'<rect x="5" y="5" width="8" height="8" rx="1.5"></rect><path d="M3 10.5V4a1 1 0 0 1 1-1h6.5"></path>',check:'<polyline points="3.5 8.5 6.5 11.5 12.5 4.5"></polyline>',alert:'<path d="M8 2.2 14 13H2L8 2.2Z"></path><line x1="8" y1="6.4" x2="8" y2="9.4"></line><circle cx="8" cy="11.3" r="0.55" fill="currentColor" stroke="none"></circle>',send:'<line x1="13.5" y1="2.5" x2="7" y2="9"></line><polygon points="13.5 2.5 9.2 13.5 7 9 2.5 6.8 13.5 2.5"></polygon>',sun:'<circle cx="8" cy="8" r="3"></circle><line x1="8" y1="1.8" x2="8" y2="3.2"></line><line x1="8" y1="12.8" x2="8" y2="14.2"></line><line x1="1.8" y1="8" x2="3.2" y2="8"></line><line x1="12.8" y1="8" x2="14.2" y2="8"></line>',moon:'<path d="M12.5 9.8A5.2 5.2 0 1 1 6.2 3.5a4.1 4.1 0 0 0 6.3 6.3Z"></path>',box:'<path d="M8 2 13.5 5v6L8 14 2.5 11V5L8 2Z"></path><polyline points="2.5 5 8 8 13.5 5"></polyline><line x1="8" y1="8" x2="8" y2="14"></line>'};function _t(e,t={}){let n=typeof t.size=="number"&&t.size>0?t.size:16,r=t.className?\` class="\${t.className}"\`:"",i=Object.prototype.hasOwnProperty.call(Z,e)?Z[e]:Z.box;return\`<svg\${r} width="\${n}" height="\${n}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">\${i}</svg>\`}var je="2026-01-26",te="ui/message",Q="ui/notifications/host-context-changed",Ue="com.google.antigravity/resources";function ne(e){return{role:"user",content:[{type:"text",text:String(e)}]}}function v(e,t=64){let n=String(e??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim();return n.length>t?n.slice(0,Math.max(1,t-3))+"...":n}function Ht(e,t){if(!y(e))return!1;let n=e.message;return y(n)&&t!=="global"}function Ke(e){if(!y(e))return!1;let t=e[Ue];return y(t)&&!!t.write}var ee=class{constructor(t={}){d(this,"pending",new Map);d(this,"handlers",new Map);d(this,"win");d(this,"postFn");d(this,"timeoutMs");d(this,"setTimer");d(this,"clearTimer");d(this,"seq",0);d(this,"closed",!1);d(this,"hostCapabilities",{});d(this,"hostContext",{});d(this,"hostWritable",!1);d(this,"onMessageBound");this.win=t.window!==void 0?t.window:typeof window<"u"?window:null,this.postFn=t.postMessage,this.timeoutMs=typeof t.timeoutMs=="number"&&t.timeoutMs>0?t.timeoutMs:15e3;let n=typeof setTimeout=="function"?setTimeout:void 0,r=typeof clearTimeout=="function"?clearTimeout:void 0;this.setTimer=t.setTimer||(n?(o,a)=>n(o,a):()=>{});let i=r?o=>r(o):()=>{};this.clearTimer=t.clearTimer||i,this.onMessageBound=o=>this.handleIncoming(o&&o.data),this.win&&typeof this.win.addEventListener=="function"&&this.win.addEventListener("message",this.onMessageBound)}post(t){if(this.postFn){this.postFn(t);return}this.win?.parent&&typeof this.win.parent.postMessage=="function"&&this.win.parent.postMessage(t,"*")}handleIncoming(t){if(!y(t)||t.jsonrpc!=="2.0")return;let n=typeof t.id=="string"||typeof t.id=="number"||t.id===null?t.id:void 0;if(n!=null&&this.pending.has(n)){let r=this.pending.get(n);this.pending.delete(n),r.timer!==void 0&&this.clearTimer(r.timer),y(t.error)?r.reject(new Error(String(t.error.message||"Host error"))):r.resolve(t.result);return}if(typeof t.method=="string"&&t.method.length>0){let r=y(t.params)?t.params:{};t.method===Q&&this.adoptHostContext(r);let i=t.method===Q?{...this.hostContext}:r,o=this.handlers.get(t.method);if(o)for(let s of[...o])s(i);let a=this.handlers.get("*");if(a)for(let s of[...a])s({method:t.method,params:i})}}adoptHostContext(t){this.hostContext={...this.hostContext,...t},typeof t.theme=="string"&&typeof document<"u"&&document.documentElement&&(document.documentElement.dataset.theme=t.theme),this.hostWritable=Ke(this.hostContext)}request(t,n,r){if(this.closed)return Promise.reject(new Error("Bridge is closed"));let i=++this.seq;return new Promise((o,a)=>{let s=typeof r=="number"&&r>0?r:this.timeoutMs,l=this.setTimer(()=>{this.pending.has(i)&&(this.pending.delete(i),a(new Error(\`Host request timed out: \${t}\`)))},s);this.pending.set(i,{resolve:u=>o(u),reject:a,timer:l});let c={jsonrpc:"2.0",id:i,method:t};n!==void 0&&(c.params=n),this.post(c)})}notify(t,n){if(this.closed)return;let r={jsonrpc:"2.0",method:t};n!==void 0&&(r.params=n),this.post(r)}on(t,n){let r=this.handlers.get(t);return r||(r=new Set,this.handlers.set(t,r)),r.add(n),()=>{r.delete(n)}}onHostContextChanged(t){return this.on(Q,n=>t(n))}async initialize(t,n,r){let i=await this.request("ui/initialize",{protocolVersion:je,appInfo:{name:t,version:n},appCapabilities:{availableDisplayModes:r||["inline","fullscreen","pip"]}}),o=y(i)?i:{};return y(o.hostCapabilities)&&(this.hostCapabilities=o.hostCapabilities),y(o.hostContext)&&this.adoptHostContext(o.hostContext),this.notify("ui/notifications/initialized",{}),i}sendMessage(t){return this.request(te,ne(t))}sendSizeChanged(t,n){this.notify("ui/notifications/size-changed",{width:Math.max(1,Math.ceil(t)||360),height:Math.max(1,Math.ceil(n)||240)})}pendingCount(){return this.pending.size}close(){if(!this.closed){this.closed=!0,this.win&&typeof this.win.removeEventListener=="function"&&this.win.removeEventListener("message",this.onMessageBound);for(let[,t]of this.pending)t.timer!==void 0&&this.clearTimer(t.timer),t.reject(new Error("Bridge closed"));this.pending.clear(),this.handlers.clear()}}};function Bt(e){return new ee(e)}var $t=["zh-CN","en-US"],we="en-US";function ke(e,t){let n=t!==void 0?t:typeof navigator<"u"?navigator:void 0,r=[e];n&&(Array.isArray(n.languages)&&n.languages.length>0&&r.push(n.languages[0]),r.push(n.language));for(let i of r){if(typeof i!="string")continue;let o=i.trim();if(o)return/^zh/i.test(o)?"zh-CN":"en-US"}return we}function xe(e,t){let n=y(e)?e:{};return ke(n.locale,t)}var Ve={useInProject:"Use in Project",refine:"Refine…",getCode:"Get Code",details:"Details",send:"Send",cancel:"Cancel",copy:"Copy",copied:"Copied",close:"Close",play:"Play",pause:"Pause",prevFrame:"Previous frame",nextFrame:"Next frame",flip:"Flip horizontal",zoomOut:"Zoom out",zoomIn:"Zoom in",zoomAuto:"Auto fit",backdrop:"Backdrop",bdDarkroom:"Darkroom backdrop",bdPaper:"Warm paper backdrop",bdAlpha:"Alpha grid backdrop",motion:"Motion",direction:"Direction",palette:"Palette",outfit:"Outfit",baseOutfit:"Base body",layers:"Layers",weapon:"Weapon",headgear:"Headgear",vfx:"VFX",vfxHintOn:"VFX overlay enabled",vfxHintIdle:"Visible on run, skid, roll, exhaust, attack, cast",fullHeadHint:"Full-head outfit covers standard headgear slot",frameOf:"Frame {i} / {n}",defaultOutfitClean:"Matches saved default outfit",dirtyOutfitLabel:"Unsaved default outfit change",baseBodyCannotSave:"Base body cannot be saved as default",readOnlySaveHint:"Host is read-only — cannot save",timelineLabel:"Frame timeline",frameLabel:"Frame {n}",saveDefaultOutfit:"Save as Default Outfit",saving:"Saving…",savedDefaultOutfit:"Saved as default outfit",conflictTitle:"File changed on disk since you opened it.",reloadFile:"Reload File",conflictReloaded:"Reloaded latest file from disk",emptyTitle:"No project characters yet",emptyDesc:"Ask the agent to generate a character, or browse a Starter Demo to test playback right away.",emptyCta:"Open Starter Demo",refinePlaceholder:"Describe what to adjust…",chipSilhouette:"Silhouette",chipMotion:"Motion",chipColors:"Colors",chipOutfit:"Outfit",catLocomotion:"Locomotion",catCombat:"Combat",catDefense:"Defense",catReaction:"Reaction",catOther:"Other",palOriginal:"Original",palEmber:"Ember",palFrost:"Frost",palForest:"Forest",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"Relative path from workspace",builtinCodeNote:"Built-in demo (not a workspace file)",specTitle:"Specs",specId:"ID",specProfile:"Profile",specCell:"Cell",specViewport:"Viewport",specActions:"Actions",specOutfits:"Outfits",specFrameDuration:"Frame Duration",specSchema:"Format",specSize:"File Size",specPath:"Path",shortcutsTitle:"Shortcuts",kbSpace:"Play / Pause",kbArrows:"Step frames",kbFlip:"Flip",kbBg:"Backdrop",kbEsc:"Close panel",kbEnter:"Send note",yourProject:"Your Project",starterDemos:"Starter Demos",refresh:"Refresh list",switchChar:"Switch character",switchAction:"Switch motion",projectRigs:"Project Rigs",library:"Library",open1to1:"Inspect 1:1"},zt={useInProject:"集成到项目",refine:"微调…",getCode:"获取代码",details:"详情",send:"发送",cancel:"取消",copy:"复制",copied:"已复制",close:"关闭",play:"播放",pause:"暂停",prevFrame:"上一帧",nextFrame:"下一帧",flip:"水平翻转",zoomOut:"缩小",zoomIn:"放大",zoomAuto:"自适应",backdrop:"背景",bdDarkroom:"暗房背景",bdPaper:"暖纸草稿背景",bdAlpha:"透明棋盘格",motion:"动作",direction:"方向",palette:"配色",outfit:"装扮",baseOutfit:"基础素体",layers:"图层",weapon:"武器",headgear:"头饰",vfx:"特效",vfxHintOn:"已开启特效叠加",vfxHintIdle:"在奔跑、急停、翻滚、力竭、攻击、施法动作中生效",fullHeadHint:"当前为全头盔装扮，会覆盖常规头饰槽位",frameOf:"帧 {i} / {n}",defaultOutfitClean:"当前与默认装扮一致",dirtyOutfitLabel:"默认装扮尚未保存",baseBodyCannotSave:"基础素体不可设为默认装扮",readOnlySaveHint:"宿主为只读，无法保存",timelineLabel:"帧时间轴",frameLabel:"第 {n} 帧",saveDefaultOutfit:"设为默认装扮",saving:"保存中…",savedDefaultOutfit:"已设为默认装扮",conflictTitle:"文件在打开后已被磁盘上的其他修改更新。",reloadFile:"重新加载",conflictReloaded:"已重新加载最新文件",emptyTitle:"当前项目还没有角色",emptyDesc:"可以在对话中让 Agent 生成角色，或先打开内置示例体验播放效果。",emptyCta:"打开内置示例",refinePlaceholder:"输入你想调整的细节…",chipSilhouette:"轮廓",chipMotion:"动作",chipColors:"配色",chipOutfit:"装扮",catLocomotion:"移动",catCombat:"战斗",catDefense:"防御",catReaction:"受击",catOther:"其他",palOriginal:"原色",palEmber:"余烬",palFrost:"霜蓝",palForest:"林绿",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"相对工作区路径",builtinCodeNote:"内置示例（非工作区文件）",specTitle:"技术规格",specId:"标识 ID",specProfile:"规格档位",specCell:"单格尺寸",specViewport:"视口尺寸",specActions:"动作数量",specOutfits:"装扮数量",specFrameDuration:"帧间隔",specSchema:"格式版本",specSize:"文件大小",specPath:"文件路径",shortcutsTitle:"键盘快捷键",kbSpace:"播放 / 暂停",kbArrows:"逐帧",kbFlip:"翻转",kbBg:"背景",kbEsc:"关闭浮层",kbEnter:"发送微调",yourProject:"项目角色",starterDemos:"内置示例",refresh:"刷新列表",switchChar:"切换角色",switchAction:"切换动作",projectRigs:"项目角色",library:"角色库",open1to1:"1:1 查看"},ve={"en-US":Ve,"zh-CN":zt};function f(e,t,n){let r=ve[e]||ve[we],i=Ve,o=r[t]??i[t]??t;if(n)for(let a of Object.keys(n))o=o.split(\`{\${a}}\`).join(String(n[a]));return o}var jt={idle:{en:"Idle",zh:"待机"},walk:{en:"Walk",zh:"行走"},run:{en:"Run",zh:"奔跑"},walk_exhausted:{en:"Exhausted Walk",zh:"力竭慢走"},skid:{en:"Skid",zh:"急停"},jump:{en:"Jump",zh:"跳跃"},fall:{en:"Fall",zh:"下落"},roll:{en:"Roll",zh:"翻滚"},guard:{en:"Guard",zh:"防御"},parry_recoil:{en:"Parry Recoil",zh:"格挡后仰"},hit:{en:"Hit",zh:"受击"},death:{en:"KO",zh:"倒下"},attack_unarmed:{en:"Unarmed Strike",zh:"空手攻击"},cast:{en:"Cast",zh:"施法"}},Ut={adventurer_tunic:{en:"Adventurer Tunic",zh:"冒险者外衣"},adventure_bandana:{en:"Adventure Bandana",zh:"冒险头巾"},paladin_armor:{en:"Paladin Armor",zh:"圣骑士铠甲"},paladin_helm_armor:{en:"Paladin Helm Armor",zh:"圣骑士全盔甲"}};function G(e,t){let n=jt[e];return n?t==="zh-CN"?n.zh:n.en:String(e).replace(/_/g," ").replace(/\\b\\w/g,r=>r.toUpperCase())}function Se(e,t,n="en-US"){if(!e)return f(n,"baseOutfit");let r=Ut[e];if(r)return n==="zh-CN"?r.zh:r.en;let i=t?.outfits?.[e]?.label;return typeof i=="string"&&i.trim()?i:e.replace(/_/g," ")}function Kt(e,t){let r={original:"palOriginal",ember:"palEmber",frost:"palFrost",forest:"palForest"}[e];return r?f(t,r):e}function ye(e){return e.replace(/(?:\\.pxsrig|\\.rig\\.json|\\.json)$/i,"").replace(/[_-]+/g," ").replace(/\\b\\w/g,t=>t.toUpperCase()).replace(/\\s+/g," ").trim()}function Vt(e,t){return t.includes(e)||/\\.(?:pxsrig|rig\\.json|json)$/i.test(e)?!0:/^[^\\s/]+(?:_[^\\s/]+)+$/.test(e)}function Wt(e){let t=c=>String(c??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim(),n=t(e.source&&e.source.label),r=t(e.entryLabel),i=t(e.rigId)||t(e.source&&e.source.id),o=t(e.source&&e.source.path),a=t(e.entryPath),s=o||a||t(e.path),l=[i,o,a].filter(c=>c.length>0);for(let c of[n,r])if(c&&!Vt(c,l))return c;if(s){let c=s.split(/[\\\\/]/).filter(Boolean),u=c[c.length-1]||s;if(/^rig\\.json$/i.test(u)){let h=c.length>=2?c[c.length-2]:"",m=h&&h!=="."&&h!==".."?ye(h):"";if(m)return m}let p=ye(u);if(p)return p}if(i){let c=ye(i);if(c)return c}return e.fallback||"PXS Rig"}function Xt(e){if(!e||typeof e!="object")return;let t=e;typeof t.setAttribute=="function"&&t.setAttribute("translate","no"),t.translate=!1}function Gt(e={}){let t=e.navigatorLike,n=e.locale??(e.hostContext!==void 0?xe(e.hostContext,t):ke(void 0,t)),r=new Set,i={get locale(){return n},t(o,a){return f(n,o,a)},setLocale(o){if(o!=="zh-CN"&&o!=="en-US")return;let a=n!==o;if(n=o,typeof document<"u"&&document.documentElement&&(document.documentElement.lang=o,document.documentElement.dataset.locale=o),a)for(let s of[...r])s(n,i.t)},applyHostContext(o,a){let s=xe(o,a!==void 0?a:t);return i.setLocale(s),n},subscribe(o){return r.add(o),()=>r.delete(o)},applyToDom(o){let a=o??(typeof document<"u"?document:void 0);if(!a||typeof a.querySelectorAll!="function")return;let s=(l,c,u)=>{let p=a.querySelectorAll(l);for(let h=0;h<p.length;h++){let m=p[h];if(typeof m.getAttribute=="function"&&m.getAttribute("translate")==="no")continue;let I=m.getAttribute(c);if(!I)continue;let N=f(n,I);u==="text"?m.textContent=N:c==="data-i18n-placeholder"?m.setAttribute("placeholder",N):c==="data-i18n-title"?m.setAttribute("title",N):c==="data-i18n-aria"&&m.setAttribute("aria-label",N)}};s("[data-i18n]","data-i18n","text"),s("[data-i18n-placeholder]","data-i18n-placeholder","attr"),s("[data-i18n-title]","data-i18n-title","attr"),s("[data-i18n-aria]","data-i18n-aria","attr"),typeof document<"u"&&document.documentElement&&(document.documentElement.lang=n,document.documentElement.dataset.locale=n)}};return i}var ie=["S","SE","E","NE","N","NW","W","SW"],w="original",Tn=4096,Dn=16777216,Pn=4096,_n=4096;function $(e,t,n,r){let i=typeof e=="number"&&Number.isFinite(e)&&e>0?Math.floor(e):t;if(i>r)throw new Error(\`\${n} \${i} exceeds the \${r} pixel limit\`);return i}function Ie(e,t,n,r){let i=typeof t.height=="number"&&Number.isFinite(t.height)&&t.height>0&&t.height<=4096?Math.floor(t.height):n,o=$(e,i,\`\${r} cell\`,4096),a=$(t.width,o,\`\${r} strip width\`,16777216),s=$(t.height,o,\`\${r} strip height\`,4096);if(a*s>16777216)throw new Error(\`\${r} strip dimensions \${a}x\${s} exceed the 16777216 pixel limit\`);let l=Math.max(1,Math.floor(a/o));if(l>4096)throw new Error(\`\${r} frame count \${l} exceeds the 4096 frame limit\`);return{cell:o,stripWidth:a,stripHeight:s,frameCount:l}}function Me(e){let t=atob(String(e||"")),n=new Uint8Array(t.length);for(let r=0;r<t.length;r++)n[r]=t.charCodeAt(r);return n}function Yt(e,t){let n=Me(e);if(typeof t=="number"&&n.byteLength>t)throw new Error(\`decoded data is \${n.byteLength} bytes, exceeding the \${t} byte limit\`);return new TextDecoder("utf-8",{fatal:!0}).decode(n)}function Y(e,t){let n=typeof e.codec=="string"&&e.codec.length>0?e.codec:"raw-b64/1",r=Me(typeof e.indices=="string"?e.indices:"");if(n==="raw-b64/1"){if(typeof t=="number"&&r.length!==t)throw new Error("raw-b64/1 length mismatch");if(r.length>16777216)throw new Error(\`decoded sprite length \${r.length} exceeds the 16777216 pixel limit\`);return r}if(n!=="rle-b64/1")throw new Error("Unsupported indices codec: "+String(n));if(r.length%2!==0)throw new Error("rle-b64/1 truncated run/value pair");let i;if(typeof t=="number"){if(!Number.isInteger(t)||t<0||t>16777216)throw new Error(\`declared sprite length \${t} exceeds the 16777216 pixel limit\`);i=t}else if(i=qt(r),i>16777216)throw new Error(\`RLE decoded length \${i} exceeds the 16777216 pixel limit\`);let o=new Uint8Array(i),a=0;for(let s=0;s<r.length;s+=2){let l=r[s],c=r[s+1];if(l===0)throw new Error("rle-b64/1 invalid zero run");if(a+l>i)throw new Error("rle-b64/1 overrun");o.fill(c,a,a+l),a+=l}if(a!==i)throw new Error("rle-b64/1 decoded length mismatch");return o}function qt(e){let t=0;for(let n=0;n<e.length;n+=2)t+=e[n];return t}function z(e){if(!e||!e.directions||typeof e.directions!="object")return[];let t=Object.keys(e.directions),n=ie.filter(r=>t.includes(r));for(let r of t)n.includes(r)||n.push(r);return n}function F(e){return e&&e.actions&&typeof e.actions=="object"?Object.keys(e.actions):[]}function j(e,t,n){let r=F(e);if(r.length===0)return null;let i=t&&r.includes(t)?t:r.includes("idle")?"idle":r[0],o=e.actions[i];if(!o||typeof o!="object")return null;if(o.strip&&typeof o.strip.indices=="string")return{action:o,actionName:i,directionKey:null,entry:o,strip:o.strip,outfitSource:o.outfits&&typeof o.outfits=="object"?o.outfits:{}};if(o.directions&&typeof o.directions=="object"){let a=Object.keys(o.directions);if(a.length===0)return null;let s=n&&o.directions[n]?n:a.includes("S")?"S":a[0],l=[s,...a.filter(c=>c!==s)];for(let c of l){let u=o.directions[c];if(u&&u.strip&&typeof u.strip.indices=="string")return{action:o,actionName:i,directionKey:c,entry:u,strip:u.strip,outfitSource:u.outfits&&typeof u.outfits=="object"?u.outfits:o.outfits||{}}}}return null}function Xe(e,t,n){let r=Object.keys(t.outfitSource||{}),i=typeof n=="string"?n.trim():"",o="";i==="base"||i==="none"?o="":i&&r.includes(i)?o=i:typeof e.defaultOutfit=="string"&&r.includes(e.defaultOutfit)&&(o=e.defaultOutfit);let a=o&&t.outfitSource[o]||null;o&&!a&&(o="");let s=o&&e.outfits?e.outfits[o]:void 0,l=s&&s.composition==="complete"?"complete":"layered";return{id:o,composition:l,set:a}}function E(e,t,n){let r=typeof e=="string"&&e.length>0?e:w,i=t&&t.luts?t.luts[r]:void 0;if(Array.isArray(i))return i;let o=n&&n.luts?n.luts[r]:void 0;return Array.isArray(o)?o:t&&Array.isArray(t.palette)?t.palette:n&&Array.isArray(n.palette)?n.palette:[]}function re(e,t){let n=$(e.width,0,"sprite width",4096),r=$(e.height,0,"sprite height",4096);if(!n||!r)throw new Error("indexed sprite is missing width or height");if(typeof e.indices!="string")throw new Error("indexed sprite is missing indices");let i=Y(e,n*r),o=typeof e.transparentIndex=="number"?e.transparentIndex:t;return{width:n,height:r,indices:i,transparentIndex:o}}function Ce(e,t,n,r,i){let o=new Uint8Array(r*i);for(let a=0;a<i;a++)for(let s=0;s<r;s++){let l=n+s;o[a*r+s]=l>=0&&l<t?e[a*t+l]??0:0}return o}function Jt(e,t,n){let r=Array.isArray(e.sockets)&&e.sockets.length>0?e.sockets:Array.isArray(t.sockets)?t.sockets:[];if(r.length===0)return{};let i=r.find(o=>o&&o.frame===n+1)||r.find(o=>o&&o.frame===n)||r[n]||r[0];return i&&i.sockets&&typeof i.sockets=="object"?i.sockets:{}}function We(e,t,n,r){if(!n)return null;let i=Object.keys(n).map(o=>n[o]).filter(o=>!!(o&&o.sprite&&typeof o.sprite.indices=="string"));if(i.length===0)return null;if(r==="weapon"){let o=typeof t.weaponSocket=="string"?t.weaponSocket:null;if(o){let l=i.find(c=>c.socket===o);if(l)return l}let a=e.slotSchema,s=a&&typeof a.primaryWeaponSlot=="string"?a.primaryWeaponSlot:null;if(s){let l=i.find(c=>c.socket===s);if(l)return l}}return i[0]}function Zt(e,t,n,r){let i=e.sprite;if(!i||typeof i.indices!="string")return null;let o=typeof e.socket=="string"?e.socket:"",a=o?t[o]:void 0;if(!a)return null;let s=re(i,typeof i.transparentIndex=="number"?i.transparentIndex:-1),l=e.anchor&&typeof e.anchor.x=="number"?e.anchor.x:0,c=e.anchor&&typeof e.anchor.y=="number"?e.anchor.y:0,u=e.offset&&typeof e.offset.x=="number"?e.offset.x:0,p=e.offset&&typeof e.offset.y=="number"?e.offset.y:0,h=a.layer??(e.mount==="headwear"?"front":"back");return{kind:"gear",width:s.width,height:s.height,indices:s.indices,palette:E(n,i,r),transparentIndex:s.transparentIndex,x:Math.round(a.x+u-l),y:Math.round(a.y+p-c),z:h}}function Qt(e,t,n,r,i,o,a){if(!e||!e.assets)return[];let s=[];for(let l of Ge(t,n)){let c=e.assets[l.vfxId],u=c&&c.strip;if(!c||!u||typeof u.indices!="string")continue;let{cell:p,stripWidth:h,stripHeight:m,frameCount:I}=Ie(c.cell,u,32,"VFX"),N=typeof l.triggerFrame=="number"?l.triggerFrame:0,U=n-N,K=c.loop!==!1?(U%I+I)%I:Math.max(0,Math.min(I-1,U)),H=o/2,A=a/2;if(typeof l.anchor=="string"){let g=r[l.anchor];if(!g)continue;H=g.x,A=g.y}else if(l.anchor&&typeof l.anchor=="object"){let g=l.anchor;typeof g.x=="number"&&(H=g.x),typeof g.y=="number"&&(A=g.y)}let T=l.offset&&typeof l.offset.x=="number"?l.offset.x:0,S=l.offset&&typeof l.offset.y=="number"?l.offset.y:0,D=Y(u,h*m);s.push({kind:"vfx",width:p,height:m,indices:Ce(D,h,K*p,p,m),palette:E(i,u,null),transparentIndex:typeof u.transparentIndex=="number"?u.transparentIndex:-1,x:Math.round(H-p/2+T),y:Math.round(A-m/2+S),z:l.layer==="front"?"front":"back"})}return s}function _(e,t={}){let n=j(e,t.actionName,t.directionName);if(!n)throw new Error('Action "'+(t.actionName||"idle")+'" has no decodable strip');let r=n.action,i=n.strip,o=typeof t.lutName=="string"&&t.lutName.length>0?t.lutName:w,a=Xe(e,n,t.outfitName),{cell:s,stripWidth:l,stripHeight:c,frameCount:u}=Ie(e.cell,i,64,"rig"),p=Object.keys(n.outfitSource||{}),h=typeof r.frameDurationMs=="number"&&r.frameDurationMs>0?r.frameDurationMs:180,m=r.loop!==!1,I=t.showWeapon===!0?We(e,r,e.weapons,"weapon"):null,N=t.showHeadgear===!0?We(e,r,e.hats,"hat"):null,U=t.showVfx===!0&&!!t.vfxBank,K=(R,M,O)=>{let C=Jt(n.entry,r,R),P=[],L=[];if(U)for(let k of Qt(t.vfxBank,r,R,C,o,M,O))(k.z==="front"?L:P).push(k);for(let k of[I,N]){if(!k)continue;let x=Zt(k,C,o,i);x&&(x.z==="front"?L:P).push(x)}return{back:P,front:L}};if(a.id&&a.composition==="complete"&&a.set&&Array.isArray(a.set.frames)&&a.set.frames.length>0){if(a.set.frames.length>4096)throw new Error(\`rig frame count \${a.set.frames.length} exceeds the 4096 frame limit\`);let R=E(o,a.set,i),M=[],O=s,C=c,P=typeof a.set.transparentIndex=="number"?a.set.transparentIndex:-1,L=0;for(let k of a.set.frames){if(!k||typeof k.indices!="string")continue;let x=re(k,P);O=x.width,C=x.height;let b=K(L,x.width,x.height);M.push({width:x.width,height:x.height,layers:[...b.back,{kind:"outfit",width:x.width,height:x.height,indices:x.indices,palette:R,transparentIndex:x.transparentIndex},...b.front]}),L++}if(M.length>0)return{actionName:n.actionName,directionKey:n.directionKey,outfit:a.id,composition:"complete",lut:o,frameCount:M.length,frameDuration:h,loop:m,frameW:O,frameH:C,source:"outfit",outfitIds:p,frames:M}}let H=Y(i,l*c),A=E(o,i,null),T=typeof i.transparentIndex=="number"?i.transparentIndex:-1,S=a.set,D=S?E(o,S,i):[],g=n.entry.hairLayers,St=g?E(o,g,i):[],He=g&&Array.isArray(g.frames)?g.frames:[],me=S&&Array.isArray(S.frames)?S.frames:[],Rt=typeof g?.transparentIndex=="number"?g.transparentIndex:-1,It=typeof S?.transparentIndex=="number"?S.transparentIndex:-1,he=[],ge=s,be=c;for(let R=0;R<u;R++){let M=[],O=s,C=c,P=K(R,s,c),L=(b,V)=>{b>O&&(O=b),V>C&&(C=V)},k=He[R]||He.find(b=>b&&b.frame===R+1),x=(b,V)=>{if(!V||typeof V.indices!="string")return;let W=re(V,Rt);M.push({kind:b,width:W.width,height:W.height,indices:W.indices,palette:St,transparentIndex:W.transparentIndex}),L(W.width,W.height)};for(let b of P.back)M.push(b);if(k&&x("hair_back",k.hair_back),M.push({kind:"base",width:s,height:c,indices:Ce(H,l,R*s,s,c),palette:A,transparentIndex:T}),a.id&&S&&me[R]&&typeof me[R].indices=="string"){let b=re(me[R],It);M.push({kind:"outfit",width:b.width,height:b.height,indices:b.indices,palette:D,transparentIndex:b.transparentIndex}),L(b.width,b.height)}k&&(x("hair_bangs",k.hair_bangs),x("hair_top",k.hair_top));for(let b of P.front)M.push(b);O>ge&&(ge=O),C>be&&(be=C),he.push({width:O,height:C,layers:M})}return{actionName:n.actionName,directionKey:n.directionKey,outfit:a.id,composition:"layered",lut:o,frameCount:he.length,frameDuration:h,loop:m,frameW:ge,frameH:be,source:a.id?"composite":"base",outfitIds:p,frames:he}}function oe(e){return(t,n)=>{let r=e||(typeof document<"u"?document:void 0);if(!r)throw new Error("document is unavailable for canvas creation");let i=r.createElement("canvas");return i.width=t,i.height=n,i}}function q(e,t){return e.frames.map(n=>{$(n.width,0,"frame width",4096),$(n.height,0,"frame height",4096);let r=t(n.width,n.height);r.width=n.width,r.height=n.height;let i=r.getContext("2d");if(!i)throw new Error("2D canvas context is unavailable");let o=new Uint8ClampedArray(n.width*n.height*4);for(let s of n.layers){let{indices:l,width:c,height:u,palette:p,transparentIndex:h}=s,m=typeof s.x=="number"?Math.round(s.x):0,I=typeof s.y=="number"?Math.round(s.y):0,N=Math.max(0,-I),U=Math.min(u,n.height-I),K=Math.max(0,-m),H=Math.min(c,n.width-m);for(let A=N;A<U;A++)for(let T=K;T<H;T++){let S=l[A*c+T];if(S===h||S>=p.length)continue;let D=p[S];if(!D)continue;let g=((A+I)*n.width+(T+m))*4;o[g]=D[0],o[g+1]=D[1],o[g+2]=D[2],o[g+3]=255}}let a=i.createImageData(n.width,n.height);return a.data.set(o),i.putImageData(a,0,0),r})}function en(e,t,n){let r=e.strip;if(!r||typeof r.indices!="string")throw new Error("VFX asset is missing strip");let{cell:i,stripWidth:o,stripHeight:a,frameCount:s}=Ie(e.cell,r,32,"VFX"),l=Y(r,o*a),c=E(t||w,r,null),u=typeof r.transparentIndex=="number"?r.transparentIndex:-1,p=[];for(let m=0;m<s;m++)p.push({width:i,height:a,layers:[{kind:"vfx",width:i,height:a,indices:Ce(l,o,m*i,i,a),palette:c,transparentIndex:u}]});let h={actionName:"vfx",directionKey:null,outfit:"",composition:"layered",lut:t||w,frameCount:s,frameDuration:typeof e.frameDurationMs=="number"&&e.frameDurationMs>0?e.frameDurationMs:70,loop:e.loop!==!1,frameW:i,frameH:a,source:"base",outfitIds:[],frames:p};return{id:typeof e.id=="string"?e.id:"",label:typeof e.label=="string"?e.label:typeof e.id=="string"?e.id:"",frames:q(h,n),frameDuration:h.frameDuration,loop:h.loop,cell:i,frameW:i,frameH:a,frameCount:s}}function Ge(e,t){return(e&&e.taxonomy&&Array.isArray(e.taxonomy.vfxRefs)?e.taxonomy.vfxRefs:[]).filter(r=>!(!r||typeof r.vfxId!="string"||typeof r.triggerFrame=="number"&&t<r.triggerFrame||typeof r.endFrame=="number"&&t>r.endFrame))}function B(e){return String(e).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}function Ne(e){let t=String(e.id??"rig"),n=e.src||\`/api/rigs/\${encodeURIComponent(t)}\`,r=\`pxs-rig-\${t.replace(/[^a-zA-Z0-9_-]/g,"_")}\`,i=Number.isFinite(Number(e.scale))&&Number(e.scale)>0?Number(e.scale):4,o=String(e.action??"idle"),a=String(e.direction??"S"),s=String(e.palette??w),l=String(e.outfit??"none"),c=[\`id="\${B(r)}"\`,\`src="\${B(n)}"\`,\`action="\${B(o)}"\`,\`direction="\${B(a)}"\`,\`palette="\${B(s)}"\`,\`outfit="\${B(l)}"\`,\`scale="\${B(i)}"\`].join(" "),u=[\`action: \${JSON.stringify(o)}\`,\`direction: \${JSON.stringify(a)}\`,\`palette: \${JSON.stringify(s)}\`,\`outfit: \${JSON.stringify(l)}\`,\`scale: \${i}\`].join(", "),p=["import { loadRig, mountRig } from 'pxs-gen';",\`const bundle = await loadRig(\${JSON.stringify(n)});\`,"const canvas = document.createElement('canvas');",\`canvas.id = \${JSON.stringify(\`\${r}-canvas\`)};\`,"document.body.append(canvas);",\`mountRig(canvas, bundle, { \${u} });\`].join(\`
\`);return{html:\`<pxs-rig \${c}></pxs-rig>\`,js:p}}function Ye(e,t,n,r){if(n<=0)return 0;let i=Math.max(1,t),o=Math.floor(e/i);return r?(o%n+n)%n:Math.max(0,Math.min(o,n-1))}function qe(e,t,n,r,i,o){if(!o||r<=0)return{elapsed:e,playing:o};let a=e+t,s=o;if(!i){let l=Math.max(0,r-1)*n;a>=l+n&&(a=l,s=!1)}return{elapsed:a,playing:s}}function X(e){let t=e.viewport&&typeof e.viewport=="object"?e.viewport:{},n=typeof e.cell=="number"&&Number.isFinite(e.cell)&&e.cell>0?Math.min(4096,Math.floor(e.cell)):64,r=typeof t.width=="number"&&Number.isFinite(t.width)&&t.width>0?t.width:n,i=typeof t.height=="number"&&Number.isFinite(t.height)&&t.height>0?t.height:r,o=Math.min(4096,r),a=Math.min(4096,i),s=typeof t.baseOffsetY=="number"&&Number.isFinite(t.baseOffsetY)?t.baseOffsetY:0,l=Math.max(-4096,Math.min(4096,s));return{viewportW:o,viewportH:a,offsetY:l}}function Je(e,t,n=240,r=6){return Math.max(1,Math.min(r,Math.floor(n/Math.max(1,e,t))))}function Ze(e,t,n,r,i,o){let a=Math.max(.1,r);return{viewportW:e,viewportH:t,offsetY:n,scale:a,canvasW:Math.max(1,Math.round(e*a)),canvasH:Math.max(1,Math.round(t*a)),frameW:i,frameH:o,drawX:Math.max(0,Math.round((e-i)/2*a)),drawY:Math.round(n*a),drawW:Math.max(1,Math.round(i*a)),drawH:Math.max(1,Math.round(o*a))}}var Re=class{constructor(t,n={}){d(this,"canvas");d(this,"ctx");d(this,"createCanvas");d(this,"maxScale");d(this,"minScale");d(this,"onFrame");d(this,"rig",null);d(this,"actionName",null);d(this,"directionKey",null);d(this,"requestedOutfit","");d(this,"lut",w);d(this,"scale",1);d(this,"playing",!0);d(this,"flipped",!1);d(this,"showWeapon",!1);d(this,"showHeadgear",!1);d(this,"showVfx",!1);d(this,"vfxBank",null);d(this,"elapsed",0);d(this,"lastTs",0);d(this,"raf",0);d(this,"plan",null);d(this,"frames",[]);d(this,"frameDuration",180);d(this,"loop",!0);d(this,"frameW",0);d(this,"frameH",0);d(this,"viewportW",64);d(this,"viewportH",64);d(this,"offsetY",0);d(this,"cache",new Map);this.canvas=t;let r=t.getContext("2d");if(!r)throw new Error("2D canvas context is unavailable");this.ctx=r,this.createCanvas=n.createCanvas||oe(n.document),this.maxScale=typeof n.maxScale=="number"&&n.maxScale>0?n.maxScale:6,this.minScale=typeof n.minScale=="number"&&n.minScale>0?n.minScale:1,this.scale=typeof n.scale=="number"&&n.scale>0?n.scale:1,this.vfxBank=n.vfxBank??null,this.onFrame=n.onFrame}setRig(t,n={}){let r=F(t);if(r.length===0)throw new Error("rig has no actions");this.stop(),this.rig=t,this.cache.clear();let i=n.actionName&&r.includes(n.actionName)?n.actionName:r.includes("idle")?"idle":r[0],o=X(t);this.viewportW=o.viewportW,this.viewportH=o.viewportH,this.offsetY=o.offsetY,this.lut=n.lutName||w,this.requestedOutfit=n.outfitName||"",this.actionName=i,this.directionKey=this.pickDirection(i,n.directionName||null),n.keepScale||(this.scale=Math.max(this.minScale,Math.min(this.maxScale,Je(this.viewportW,this.viewportH,240,this.maxScale)))),this.elapsed=0,this.lastTs=0,this.playing=!0,this.applyFrames(),this.draw()}pickDirection(t,n){let r=this.rig&&this.rig.actions?this.rig.actions[t]:void 0,i=z(r);return i.length===0?null:n&&i.includes(n)?n:i.includes("S")?"S":i[0]}actions(){return F(this.rig)}directions(){let t=this.rig&&this.rig.actions&&this.actionName?this.rig.actions[this.actionName]:void 0;return z(t)}outfits(){return this.plan?this.plan.outfitIds.slice():[]}resolvedOutfit(){return this.plan?this.plan.outfit:""}resolvedComposition(){return this.plan?this.plan.composition:"layered"}frameCount(){return this.frames.length}selectAction(t){this.rig&&this.actions().includes(t)&&(this.actionName=t,this.directionKey=this.pickDirection(t,this.directionKey),this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectDirection(t){!this.rig||!this.actionName||this.directions().includes(t)&&(this.directionKey=t,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectOutfit(t){this.requestedOutfit=t||"",this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}selectLut(t){this.lut=t||w,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}setScale(t){let n=Number(t);!Number.isFinite(n)||n<this.minScale||(this.scale=Math.min(this.maxScale,n),this.draw())}setShowWeapon(t){this.showWeapon=!!t,this.refreshFrames()}setShowHeadgear(t){this.showHeadgear=!!t,this.refreshFrames()}setShowVfx(t){this.showVfx=!!t,this.refreshFrames()}setFlip(t){this.flipped=!!t,this.draw()}toggleFlip(){return this.flipped=!this.flipped,this.draw(),this.flipped}refreshFrames(){this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}applyFrames(){if(!this.rig||!this.actionName)return;let t=[this.actionName,this.directionKey||"-",this.lut,this.requestedOutfit||"-",this.showWeapon?"w":"-",this.showHeadgear?"h":"-",this.showVfx?"v":"-"].join("|"),n=this.cache.get(t);if(!n){let r=_(this.rig,{actionName:this.actionName,directionName:this.directionKey,outfitName:this.requestedOutfit,lutName:this.lut,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,showVfx:this.showVfx,vfxBank:this.vfxBank}),i=q(r,this.createCanvas);n={plan:r,frames:i},this.cache.set(t,n)}this.plan=n.plan,this.frames=n.frames,this.frameDuration=n.plan.frameDuration,this.loop=n.plan.loop,this.frameW=n.plan.frameW,this.frameH=n.plan.frameH,n.plan.directionKey&&n.plan.directionKey!==this.directionKey&&(this.directionKey=n.plan.directionKey)}currentFrameIndex(){return Ye(this.elapsed,this.frameDuration,this.frames.length,this.loop)}draw(){if(this.frames.length===0)return;let t=Math.max(0,Math.min(this.frames.length-1,this.currentFrameIndex())),n=this.frames[t],r=Ze(this.viewportW,this.viewportH,this.offsetY,this.scale,this.frameW,this.frameH);(this.canvas.width!==r.canvasW||this.canvas.height!==r.canvasH)&&(this.canvas.width=r.canvasW,this.canvas.height=r.canvasH),this.ctx.imageSmoothingEnabled=!1,this.ctx.clearRect(0,0,r.canvasW,r.canvasH);let i=this.flipped&&typeof this.ctx.save=="function"&&typeof this.ctx.translate=="function"&&typeof this.ctx.scale=="function"&&typeof this.ctx.restore=="function";i&&(this.ctx.save(),this.ctx.translate(r.canvasW,0),this.ctx.scale(-1,1)),this.ctx.drawImage(n,r.drawX,r.drawY,r.drawW,r.drawH),i&&this.ctx.restore(),this.onFrame&&this.onFrame(t,this.frames.length)}play(){if(!this.playing){let t=this.frames.length;!this.loop&&this.elapsed>=this.frameDuration*Math.max(0,t-1)&&(this.elapsed=0),this.lastTs=0}return this.playing=!0,this.startLoop(),!0}pause(){return this.playing=!1,!1}toggle(){return this.playing?this.pause():this.play()}stepFrame(t=1){this.playing=!1;let n=this.frames.length;if(n===0)return;let i=((this.currentFrameIndex()+t)%n+n)%n;this.elapsed=i*this.frameDuration,this.lastTs=0,this.draw()}seekFrame(t){this.playing=!1;let n=this.frames.length;if(n===0)return;let r=Math.max(0,Math.min(n-1,Math.floor(t)));this.elapsed=r*this.frameDuration,this.lastTs=0,this.draw()}startLoop(){this.raf||!this.rig||typeof requestAnimationFrame=="function"&&(this.raf=requestAnimationFrame(t=>this.tick(t)))}tick(t){this.raf=0,this.lastTs===0&&(this.lastTs=t);let n=Math.min(250,Math.max(0,t-this.lastTs));if(this.lastTs=t,this.playing&&this.frames.length>0){let r=this.currentFrameIndex(),i=qe(this.elapsed,n,this.frameDuration,this.frames.length,this.loop,this.playing);this.elapsed=i.elapsed,this.playing=i.playing,(this.currentFrameIndex()!==r||!this.playing)&&this.draw()}this.rig&&this.playing&&(this.raf=requestAnimationFrame(r=>this.tick(r)))}stop(){this.raf&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(this.raf),this.raf=0}};var ae=["darkroom","paper","alpha"],tn={darkroom:"bdDarkroom",paper:"bdPaper",alpha:"bdAlpha"},nn="B";function Oe(e){return e==="darkroom"||e==="paper"||e==="alpha"}function Ae(e){return e==="light"?"paper":"darkroom"}function Qe(e){let t=ae.indexOf(e);return ae[(t+1)%ae.length]}function rn(e={}){let t=e.theme||"dark",n=e.material||Ae(t),r=e.material!==void 0;return{get material(){return n},get theme(){return t},get pinned(){return r},setTheme(i){return t=i,r||(n=Ae(t)),n},setMaterial(i){return Oe(i)&&(n=i,r=!0),n},cycle(){return this.setMaterial(Qe(n))}}}function on(e,t={}){let n=X(e);try{let i=_(e,{actionName:t.actionName??void 0,directionName:t.directionName??void 0,outfitName:t.outfitName??void 0,lutName:t.lutName??void 0}).frames[0],o=-1;if(i){let a=i.layers.filter(l=>l.kind==="outfit"||l.kind==="base"),s=a.length>0?a:i.layers;for(let l of s){let c=typeof l.y=="number"?l.y:0;for(let u=0;u<l.height;u++)for(let p=0;p<l.width;p++){let h=l.indices[u*l.width+p];if(h===l.transparentIndex||h>=l.palette.length)continue;let m=u+c;m>o&&(o=m)}}}if(o>=0&&n.viewportH>0){let a=n.offsetY+o+1;return{footPct:Math.max(40,Math.min(98,a/n.viewportH*100)),footY:a,maxPixelY:o,viewportH:n.viewportH}}}catch{}return{footPct:88,footY:Math.round(n.viewportH*.88),maxPixelY:-1,viewportH:n.viewportH}}function an(e,t,n){!e||!Oe(t)||(e.dataset&&(e.dataset.backdrop=t),typeof e.setAttribute=="function"&&e.setAttribute("data-backdrop",t),e.classList&&typeof e.classList.add=="function"&&e.classList.add("pxs-stage"),n&&e.style&&typeof e.style.setProperty=="function"&&e.style.setProperty("--pxs-ground-top",\`\${n.footPct.toFixed(2)}%\`))}function et(e){if(!e||typeof e!="object")return!1;if("isContentEditable"in e&&e.isContentEditable)return!0;let t="tagName"in e&&typeof e.tagName=="string"?e.tagName.toUpperCase():"";if(t==="INPUT"||t==="TEXTAREA"||t==="SELECT")return!0;if("getAttribute"in e&&typeof e.getAttribute=="function"){let n=e.getAttribute.call(e,"contenteditable");if(n===""||n==="true"||n==="plaintext-only")return!0}return!1}function sn(e){if(!e||typeof e.key!="string"||e.ctrlKey||e.metaKey||e.altKey)return null;if(e.key==="Escape")return"close";if(et(e.target))return null;switch(e.key){case" ":case"Spacebar":return"play-pause";case"ArrowLeft":return"step-prev";case"ArrowRight":return"step-next";case"f":case"F":return"flip";case"b":case"B":return"backdrop";default:return null}}var se=["original","ember","frost","forest"],le=[[102,102,102],[153,153,153],[204,204,204]];function ln(e){return .2126*e[0]+.7152*e[1]+.0722*e[2]}function cn(e,t){return Math.hypot(e[0]-t[0],e[1]-t[1],e[2]-t[2])}function tt(e){return\`rgb(\${e[0]}, \${e[1]}, \${e[2]})\`}function un(e){let t=n=>Math.max(0,Math.min(255,Math.round(n))).toString(16).padStart(2,"0");return\`#\${t(e[0])}\${t(e[1])}\${t(e[2])}\`}function Ee(e){if(!e)return[...se];let n=j(e,null,null)?.strip.luts;if(n&&typeof n=="object"){let r=Object.keys(n),i=se.filter(s=>r.includes(s)),o=r.filter(s=>!i.includes(s)),a=[...i,...o];if(a.length>0)return a}return[...se]}function nt(e,t,n,r=3){let i=new Map;for(let s=0;s<e.length;s++){let l=e[s];l===n||l<0||l>=t.length||i.set(l,(i.get(l)||0)+1)}let o=[...i.entries()].sort((s,l)=>l[1]-s[1]||s[0]-l[0]).map(([s])=>s),a=[];for(let s of[0,1]){for(let l of o){if(a.length>=r)break;if(a.includes(l))continue;let c=t[l];!c||c.length<3||s===0&&(ln(c)<28||a.some(u=>t[u]&&cn(t[u],c)<42))||a.push(l)}if(a.length>=r)break}return a}function rt(e,t={}){let n=Math.max(1,t.limit??3),r=t.lutName||w,i=()=>{try{let o=j(e,t.actionName??null,t.directionName??null),a=t.outfitName&&o?o.outfitSource[t.outfitName]:null,s=E(r,a,o?o.strip:null),l=s.length>=n?s:[...s,...le];return Array.from({length:n},(c,u)=>[...l[u]||le[u%3]])}catch{return Array.from({length:n},(o,a)=>[...le[a%3]])}};try{let a=_(e,{actionName:t.actionName??void 0,directionName:t.directionName??void 0,outfitName:t.outfitName??void 0,lutName:r}).frames[0];if(!a||a.layers.length===0)return i();let s=a.layers.find(u=>u.kind==="outfit")||a.layers.find(u=>u.kind==="base")||a.layers[a.layers.length-1],c=nt(s.indices,s.palette,s.transparentIndex,n).map(u=>s.palette[u]).filter(u=>Array.isArray(u)&&u.length>=3).map(u=>[u[0],u[1],u[2]]);if(c.length===0)return i();for(;c.length<n;)c.push([...c[c.length-1]]);return c.slice(0,n)}catch{return i()}}function dn(e,t={}){return rt(e,t).map(tt)}var it=["NW","N","NE","W",null,"E","SW","S","SE"];function Le(e,t){let n=[];if(Array.isArray(e))for(let a of e)typeof a=="string"&&a.length>0&&!n.includes(a)&&n.push(a);let r=ie.filter(a=>!n.includes(a)),i=n.length<=1,o=it.map(a=>{if(a===null)return{key:null,center:!0,available:!1,disabled:!1,selected:!1,translucent:!1};let s=n.includes(a);return{key:a,center:!1,available:s,disabled:!s,selected:s&&a===t,translucent:!s}});return{hidden:i,available:n,missing:[...r],cells:o}}function fn(e,t){return e.available.includes(t)?t:null}function Fe(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function pn(e,t={}){if(e.hidden)return"";let n=t.label||"Direction",r=t.currentDirection!==void 0?t.currentDirection:void 0,i=e.cells.map(o=>{if(o.center||o.key===null)return'<span class="pxs-compass-center" aria-hidden="true"></span>';let a=r!==void 0?o.available&&o.key===r:o.selected;return\`<button type="button" class="pxs-compass-cell" data-dir="\${Fe(o.key)}" \${o.disabled?"disabled ":""}aria-pressed="\${a?"true":"false"}" data-available="\${o.available?"true":"false"}" translate="no">\${Fe(o.key)}</button>\`}).join("");return\`<div class="pxs-compass" role="group" aria-label="\${Fe(n)}">\${i}</div>\`}var ce=["locomotion","combat","defense","reaction","other"],at={idle:"locomotion",walk:"locomotion",run:"locomotion",walk_exhausted:"locomotion",skid:"locomotion",jump:"locomotion",fall:"locomotion",roll:"locomotion",guard:"defense",parry_recoil:"defense",hit:"reaction",death:"reaction",attack_unarmed:"combat",cast:"combat"},ot={locomotion:"catLocomotion",combat:"catCombat",defense:"catDefense",reaction:"catReaction",other:"catOther"};function ue(e,t){let n=e?.actions?.[t];return!!(n?.taxonomy&&Array.isArray(n.taxonomy.vfxRefs)&&n.taxonomy.vfxRefs.length>0)}function st(e){return!e||!e.actions?!1:Object.values(e.actions).some(t=>!!(t?.taxonomy?.vfxRefs&&t.taxonomy.vfxRefs.length>0))}function lt(e,t){let n=at[t];if(n)return n;let r=e?.actions?.[t]?.taxonomy,i=y(r)&&typeof r.category=="string"?r.category:void 0;return i&&ce.includes(i)&&ce.includes(i)?i:"other"}function ct(e,t,n="en-US"){let r=y(e)?e:null,i=Array.isArray(e)?e.filter(s=>typeof s=="string"):F(r),o=new Map;for(let s of i){let l=lt(r,s),c=o.get(l)||[];c.push(s),o.set(l,c)}let a=[];for(let s of ce){let l=o.get(s);!l||l.length===0||a.push({id:s,label:f(n,ot[s]),labelKey:ot[s],items:l.map(c=>({id:c,label:G(c,n),selected:c===t,hasVfx:r?ue(r,c):!1}))})}return a}function ut(e,t={}){let n=t.locale||"en-US",r=F(e);if(r.length===0)return{kind:"hidden",visible:!1};let i=t.actionName&&r.includes(t.actionName)?t.actionName:r.includes("idle")?"idle":r[0];return r.length===1?{kind:"static",visible:!0,action:r[0],label:G(r[0],n)}:r.length>6?{kind:"menu",visible:!0,grouped:!0,groups:ct(e,i,n)}:{kind:"menu",visible:!0,grouped:!1,groups:[{id:"all",label:f(n,"motion"),labelKey:"motion",items:r.map(o=>({id:o,label:G(o,n),selected:o===i,hasVfx:e?ue(e,o):!1}))}]}}function dt(e){return!e||typeof e!="object"?!1:Object.values(e).some(t=>!!(t&&t.sprite&&typeof t.sprite.indices=="string"))}function ft(e,t={}){let n=dt(e?.hats),r=t.locale||"en-US",i=t.outfitName!==void 0?t.outfitName==="base"||t.outfitName==="none"?"":t.outfitName||"":e?.defaultOutfit||"",o=i&&e?.outfits?e.outfits[i]:void 0,a=!!(o&&(o.coverage==="full_head"||o.suppressesHeadgear===!0)),s=n&&a?f(r,"fullHeadHint"):"";return{visible:n,disabled:n&&a,suppressedByOutfit:a,forceOff:n&&a,reason:a?"helm-over-gear":null,tip:s,reasonText:s}}function pt(e,t={}){let n=e&&e.outfits&&typeof e.outfits=="object"?Object.keys(e.outfits):[],r=t.locale||"en-US",i=t.outfitName,o="";i&&i!=="base"&&i!=="none"&&n.includes(i)?o=i:i===void 0&&e?.defaultOutfit&&n.includes(e.defaultOutfit)&&(o=e.defaultOutfit);let a=[{id:"",label:f(r,"baseOutfit"),selected:o===""}];for(let s of n)a.push({id:s,label:Se(s,e,r),selected:o===s});return{visible:n.length>0,selected:o,options:n.length>0?a:[]}}function mn(e,t={}){let n=t.locale||"en-US",r=F(e),i=t.actionName&&r.includes(t.actionName)?t.actionName:r.includes("idle")?"idle":r[0]||null,o=z(i&&e?.actions?e.actions[i]:void 0),a=o.includes(t.directionName||"")?t.directionName:o.includes("S")?"S":o[0]??null,s=Le(o,a),l=pt(e,{outfitName:t.outfitName,locale:n}),c=ft(e,{outfitName:l.selected||null,locale:n}),u=i?ue(e,i):!1;return{motion:ut(e,{actionName:i,locale:n}),direction:{visible:!s.hidden,available:o},compass:s,palette:{visible:!0,keys:Ee(e)},outfit:l,weapon:{visible:dt(e?.weapons)},headgear:c,vfx:{visible:st(e),actionHasVfx:u,tip:u?f(n,"vfxHintOn"):f(n,"vfxHintIdle")}}}function mt(e,t,n=32,r=2){let i=Math.max(1,e),o=Math.max(1,t),a=Math.max(1,n-r*2),s=Math.min(a/i,a/o),l=Math.max(1,Math.round(i*s)),c=Math.max(1,Math.round(o*s));return{scale:s,dx:Math.max(0,Math.round((n-l)/2)),dy:Math.max(0,Math.round(n-r-c)),dw:l,dh:c}}function ht(e,t={}){let n=Math.max(1,Math.round(t.size||32)),r=t.createCanvas||oe(t.document),i=F(e);if(i.length===0)return null;let o=t.actionName&&i.includes(t.actionName)?t.actionName:i.includes("idle")?"idle":i[0];try{let a=_(e,{actionName:o,directionName:t.directionName??"S",outfitName:t.outfitName??e.defaultOutfit,lutName:t.lutName||w}),s=q(a,r);if(s.length===0)return null;let l=r(n,n);l.width=n,l.height=n;let c=l.getContext("2d");if(!c)return null;c.imageSmoothingEnabled=!1,c.clearRect(0,0,n,n);let u=mt(a.frameW,a.frameH,n),p=s[0];return c.drawImage(p,u.dx,u.dy,u.dw,u.dh),l}catch{return null}}var Te=new Map;function hn(e,t={}){let n=t.size||32,r=[e.id||"",n,t.lutName||w,t.outfitName??e.defaultOutfit??"",t.actionName||"",t.directionName||"S"].join("|");if(!t.createCanvas&&Te.has(r))return Te.get(r);let i=ht(e,t),o="";if(i&&"toDataURL"in i&&typeof i.toDataURL=="function")try{o=i.toDataURL("image/png")}catch{o=""}return!t.createCanvas&&o&&Te.set(r,o),o}var gt=[{id:"html",labelKey:"tabHtml"},{id:"js",labelKey:"tabJs"},{id:"react",labelKey:"tabReact"}];function bt(e){let t="";for(let n=0;n<e.length;n++){let r=e.charCodeAt(n);r>=32&&r!==127&&(t+=e[n])}return t}function De(e){let n=bt(e).split("\\\\").join("/").split("/").filter(Boolean);return n.length>0?n[n.length-1]:""}function gn(e){return bt(e).trim().split("\\\\").join("/").split("/").filter(r=>r.length>0&&r!=="."&&r!=="..").join("/")}function yt(e={}){let t=e.source&&e.source.kind==="path"?e.source.path||e.source.id:e.source?.path,n=e.path||t;return n&&n.trim()||e.fileName||(y(e.file)&&typeof e.file.name=="string"?e.file.name:"")?!1:!!(e.source&&e.source.kind==="builtin")}function xt(e={}){let t=e.source&&e.source.kind==="path"?e.source.path||e.source.id:e.source?.path,n=e.path||t;if(n&&n.trim()){let a=gn(n);if(a)return\`./\${a}\`}let r=e.fileName||"";if(!r&&y(e.file)&&typeof e.file.name=="string"&&(r=e.file.name),r){let a=De(r);if(a)return\`./\${a}\`}let i=e.rigId||e.source?.id||"rig",o=De(i)||"rig";return\`./\${/\\.(pxsrig|json)$/i.test(o)?o:\`\${o}.pxsrig\`}\`}function fe(e={}){return yt(e)?\`builtin:\${v(De(e.rigId||e.source?.id||"rig"),64)||"rig"}\`:xt(e)}function de(e){let t=fe(e),n=v(e.id||e.rig?.id||"rig",64)||"rig",r=v(e.action||"idle",64)||"idle",i=e.direction&&v(e.direction,16)||"S",o=v(e.palette||w,64)||w,a=e.outfit&&v(e.outfit,64)||"none",s=Number(e.scale),l=Number.isFinite(s)&&s>0?s:4,c=Ne({id:n,action:r,direction:i,palette:o,outfit:a,scale:l,src:t}),u=["import { definePxsRig } from 'pxs-gen/render-canvas2d';","","definePxsRig();","","export function CharacterPreview() {","  return (","    <pxs-rig",\`      src=\${JSON.stringify(t)}\`,\`      action=\${JSON.stringify(r)}\`,...e.direction?[\`      direction=\${JSON.stringify(i)}\`]:[],\`      palette=\${JSON.stringify(o)}\`,\`      outfit=\${JSON.stringify(a)}\`,\`      scale={\${l}}\`,"    />","  );","}"].join(\`
\`);return{html:c.html,js:c.js,react:u,src:t}}function bn(e={}){let t=!1,n="html";return{get isOpen(){return t},get activeTab(){return n},openDrawer(){t=!0},close(){t=!1},toggle(){return t=!t,t},setTab(r){(r==="html"||r==="js"||r==="react")&&(n=r)},tabs(r="en-US"){return gt.map(i=>({id:i.id,label:f(r,i.labelKey),active:i.id===n}))},snippets(r){return de(r)},activeSnippet(r){return de(r)[n]},async copy(r){let i=de(r)[n],o=e.writeText||(typeof navigator<"u"&&navigator.clipboard?a=>navigator.clipboard.writeText(a):null);if(!o)throw new Error("Clipboard access is blocked by the host");return await o(i),i}}}function vt(e){return!Number.isFinite(e)||e<0?"":e<1024?\`\${Math.round(e)} B\`:\`\${(e/1024).toFixed(1)} KB\`}function wt(e="en-US"){return[{keys:["Space"],label:f(e,"kbSpace")},{keys:["←","→"],label:f(e,"kbArrows")},{keys:["F"],label:f(e,"kbFlip")},{keys:["B"],label:f(e,"kbBg")},{keys:["Esc"],label:f(e,"kbEsc")}]}function kt(e){let t=e.locale||"en-US",n=e.rig,r=[],i=(s,l,c)=>{c==null||c===""||r.push({key:s,label:l,value:String(c),translate:"no"})},o=n?j(n,null,null):null,a=z(o?.action||null);if(i("id",f(t,"specId"),v(n?.id||e.source?.id||e.rigId||"rig",80)),i("profile",f(t,"specProfile"),v(n?.profile||"",64)),i("cell",f(t,"specCell"),n?.cell?\`\${n.cell}×\${n.cell}\`:""),n){let s=X(n);i("viewport",f(t,"specViewport"),\`\${s.viewportW}×\${s.viewportH}\`),i("actions",f(t,"specActions"),n.actions?Object.keys(n.actions).length:0),i("outfits",f(t,"specOutfits"),n.outfits?Object.keys(n.outfits).length:0);let l=o?.action.frameDurationMs;typeof l=="number"&&l>0&&i("frameDuration",f(t,"specFrameDuration"),\`\${l} ms\`)}return a.length>1&&i("directions",f(t,"direction"),a.join(" ")),i("schema",f(t,"specSchema"),v(n?.schemaVersion||"pxs-rig-character/1",64)),typeof e.bytes=="number"&&e.bytes>0&&i("bytes",f(t,"specSize"),vt(e.bytes)),i("path",f(t,"specPath"),fe({...e,rigId:e.rigId||e.rig?.id})),r}function yn(e){let t=e.locale||"en-US";return{title:f(t,"details"),open:!1,specs:kt(e),shortcuts:wt(t)}}function xn(){let e=!1;return{get isOpen(){return e},openPopover(){e=!0},close(){e=!1},toggle(){return e=!e,e}}}var pe=[{id:"silhouette",labelKey:"chipSilhouette",tag:"Silhouette"},{id:"motion",labelKey:"chipMotion",tag:"Motion"},{id:"colors",labelKey:"chipColors",tag:"Colors"},{id:"outfit",labelKey:"chipOutfit",tag:"Outfit"}];function _e(e){return pe.some(t=>t.id===e)}function Pe(e,t,n={}){let r=vn(String(e||"")).trim();if(!r)return null;let i=v(n.fileName||n.rigLabel||n.rigId||"character",80)||"character",o=t&&_e(t)?pe.find(c=>c.id===t):void 0,a=o?\`[\${o.tag}] \`:"",s=[];n.action&&s.push(\`action=\${v(n.action,64)}\`),n.direction&&s.push(\`dir=\${v(n.direction,16)}\`),n.palette&&s.push(\`palette=\${v(n.palette,64)}\`),n.outfit&&s.push(\`outfit=\${v(n.outfit,64)}\`);let l=s.length>0?\` (\${s.join(", ")})\`:"";return\`Refine \${i}\${l}: \${a}\${r}\`}function vn(e){let t="";for(let n=0;n<e.length;n++){let r=e.charCodeAt(n);(r>=32&&r!==127||r===10)&&(t+=e[n])}return t}function wn(e={}){let t=!1,n="",r=null,i=()=>{e.onStateChange&&e.onStateChange()};return{get isOpen(){return t},get text(){return n},get tag(){return r},open(){t=!0,i()},close(){t=!1,i()},toggle(){return t=!t,i(),t},setText(o){n=String(o??""),i()},selectTag(o){r=o!==null&&_e(o)?o:null,i()},toggleTag(o){return r=r===o?null:o,i(),r},chips(o="en-US"){return pe.map(a=>({id:a.id,tag:a.tag,selected:r===a.id,label:f(o,a.labelKey)}))},buildMessage(o={}){return Pe(n,r,o)},async submit(o={}){let a=Pe(n,r,o);if(!a)return null;let s;if(e.sendMessage)s=await e.sendMessage(a);else if(e.bridge)s=await e.bridge.request(te,ne(a));else throw new Error("Refine composer has no bridge configured");return n="",r=null,t=!1,i(),s}}}return Ft(kn);})();
globalThis.PXSPlayer = PXSStudioUI;

</script>
<script>
(() => {
  'use strict';

  const UI = PXSStudioUI;
  const DEFAULT_RIG_ID = 'side_chibi_64_mvp';
  const INLINED_VFX_BANK = {"schemaVersion":"vfx-bank/1","assets":{"vfx_slash_arc":{"schemaVersion":"vfx-asset/1","id":"vfx_slash_arc","label":"Slash Arc","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"BgAOARIABgEIAwYBDAAGAQgDBgEMAAQBDgMGAQgADgESAAYBCAMGAQwABgEIAwYBDAAEAQ4DBgEGAAQBCgMEAQ4ABAEEAwgGBAMEAQgABAEEAwgGBAMEAQgABAECAw4GBAMEAQQABAEKAwQBDgAEAQQDCAYEAwQBCAAEAQQDCAYEAwQBCAAEAQIDDgYEAwQBAgAEAQIDCgYCAwIBDAAEAQIDBgYEAwYGAgMCAQYABAECAwYGBgMEBgIDBAEEAAQBAgMEBgoDBgYCAwIBAgAEAQIDCgYCAwIBDAAEAQIDBgYEAwYGAgMCAQYABAECAwYGBgMEBgIDBAEEAAQBAgMEBgoDBgYCAwYBAgMEBggDBAEKAAQBAgMEBgQDBAEEAwIGAgMCAQQABAECAwQGBAMGAQIDBAYCAwgBAgMCBgQDCgEEAwIGAgMGAQIDBAYIAwQBCgAEAQIDBAYEAwQBBAMCBgIDAgEEAAQBAgMEBgQDBgECAwQGAgMIAQIDAgYEAwoBBAMCBgIDBAECAwQGAgMKAQwAAgECAwQGAgMMAQIDBAEEAAIBAgMEBgIDBgECAAQBBAMCBgIDBAECAwQGAgMEAQYABgECAwIGAgMCAQIDBAYCAwoBDAACAQIDBAYCAwwBAgMEAQQAAgECAwQGAgMGAQIABAEEAwIGAgMEAQIDBAYCAwQBBgAGAQIDAgYCAwIBAgMCBgIDBAEUAAIDBAYCAwQBCAAGAQYAAgECAwIGAgMEAQgABgECAwYBAgMCBgIDBAEMAAIBAgMCBgIDAgECAwIGAgMEARQAAgMEBgIDBAEIAAYBBgACAQIDAgYCAwQBCAAGAQIDBgECAwIGAgMEAQwAAgECAwIGBAMCBgIDBAEWAAIDAgYCAwQBFgACAwIGAgMEAQ4ABgECAAIBAgMCBgIDAgEOAAIBAgMCBgQDAgYCAwQBFgACAwIGAgMEARYAAgMCBgIDBAEOAAYBAgACAQIDAgYCAwIBDgACAQIDAgYEAwIGAgMCARgAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBDgAEAQIDAgECAwIGAgMCARgAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBDgAEAQIDAgECAwIGAgMEARYAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBEAAGAQIDAgYCAwQBFgACAwIGAgMCARgAAgMCBgIDAgEYAAIBAgMCBgIDAgEQAAYBAgMEBgIDAgEWAAIDAgYCAwQBFgACAwIGAgMEARYAAgECAwIGAgMCARYAAgMEBgIDAgEWAAIDAgYCAwQBFgACAwIGAgMEARYAAgECAwIGAgMCARYAAgECAwIGAgMEARQAAgMEBgIDBAEUAAIDBAYCAwIBFgACAQIDAgYCAwQBFAACAQIDAgYCAwQBFAACAwQGAgMEARQAAgMEBgIDAgEWAAIBAgMCBgIDBAEUAAIHAgMEBgIDAgEUAAIBAgMCBgQDBAESAAIBAgMCBgIDBgESAAIBAgMEBgIDBgEQAAIHAgMEBgIDAgEUAAIBAgMCBgQDBAESAAIBAgMCBgIDBgESAAIBAgMEBgIDBgEQAAIBAgcEAwQBFAAEAQIDBAYCAwIBEgACAQIDBAYEAwYBDgAEAQIDBAYEAwoBCAACAQIHBAMEARQABAECAwQGAgMCARIAAgECAwQGBAMGAQ4ABAECAwQGBAMKAQgABAECBwQBGAAEAQIDAgYCAwIBEgAEAQIDBgYEAwQBDgAEAQIDBgYIAwQBBgAEAQIHBAEYAAQBAgMCBgIDAgESAAQBAgMGBgQDBAEOAAQBAgMGBggDBAEIAAYBHAACAQQHBAEUAAQBBAMGBgIDAgEQAAQBBAMKBgIDAgEIAAYBHAACAQQHBAEUAAQBBAMGBgIDAgEQAAQBBAMKBgIDAgEqAAgBGAAGAQQDAgcEARIABgEIAwIHBAEqAAgBGAAGAQQDAgcEARIABgEIAwIHBAEGAA==","codec":"rle-b64/1","palette":[[0,0,0],[8,16,34],[16,67,92],[32,183,208],[93,238,242],[170,248,250],[255,255,255],[77,116,255]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,16,34],[16,67,92],[32,183,208],[93,238,242],[170,248,250],[255,255,255],[77,116,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_slash_after":{"schemaVersion":"vfx-asset/1","id":"vfx_slash_after","label":"Slash Afterimage","frameDurationMs":60,"loop":false,"cell":32,"strip":{"width":96,"height":32,"transparentIndex":0,"indices":"DAAMARQADAEUAAwBFAAMARQADAEUAAwBEAAGAQgDBgEMAAYBCAMGAQwABgEIAwYBDAAGAQgDBgEMAAYBCAMGAQwABgEIAwYBCgAEAQQDCAYEAwQBCAAEAQQDCAYCAwIHAgEKAAQBAgcCAwgGAgMCBwQBCAAEAQQDCAYEAwQBCAAEAQQDCAYCAwIHAgEKAAQBAgcCAwgGAgMCBwQBBgAEAQIDBgYEAwYGAgMCAQYABAECAwYGBAMCBgIDBAEIAAQBAgMCBgIDAgYEAwYGAgMCAQYABAECAwYGBAMGBgIDAgEGAAQBAgMGBgQDAgYCAwQBCAAEAQIDAgYCAwIGBAMGBgIDAgEEAAQBAgMEBgQDBAEGAwQBBAAEAQIDAgcCBgQDBAECAwQBCAAEAQIDAgYCAwIBAgMEAQYDBAEEAAQBAgMEBgQDBAEGAwQBBAAEAQIDAgcCBgQDBAECAwQBCAAEAQIDAgYCAwIBAgMEAQYDBAECAAQBAgMCBgQDEAEEAAQBCAMMAQgABAECBwIGAgMUAQIABAECAwIGBAMQAQQABAEIAwwBCAAEAQIHAgYCAxQBAgACAQIDBAYCAwQBEgACAQIDBAYCAwQBEgACAQIDBAYCAwIBDAACAQIHAgECAAIBAgMEBgIDBAESAAIBAgMEBgIDBAESAAIBAgMEBgIDAgEMAAIBAgcCAQIAAgECAwIGAgMEARQAAgECAwIHAgMEARQAAgECAwIGAgMEAQwABgECAAIBAgMCBgIDBAEUAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEMAAYBAgACAQIDAgYCAwIBFgACAQIDAgYCAwIBFgAEAQIDBAEWAAIBAgMCBgIDAgEWAAIBAgMCBgIDAgEWAAQBAgMEARYAAgECAwIGAgMCARYAAgECAwIGAgMCARYABAECAwQBFgACAQIDAgYCAwIBFgACAQIDAgYCAwIBFgAEAQIDBAEWAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIHAgMCARQAAgECAwQGAgMCARQAAgECAwQGAgMCARQAAgECAwIGAgcCAwIBFAACAQIDBAYCAwIBFAACAQIDBAYCAwIBFAAEAQIDAgYCAwIBFAAEAQIDAgYCAwQBEgAEAQIDAgYCAwQBEgAEAQIDAgYCAwIBFAAEAQIDAgYCAwQBEgAEAQIDAgYCAwQBFAAEAQIDBAEWAAQBAgMCBgIDAgEUAAQBAgMCBgIDBAESAAQBAgMEARYABAECAwIGAgMCARQABAECAwIGAgMEARQABgEaAAQBAgMEARYABAECAwIGAgMCARQABgEaAAQBAgMEARYABAECAwIGAgMCATYABgEaAAQBAgMEATYABgEaAAQBAgMEARAA","codec":"rle-b64/1","palette":[[0,0,0],[15,17,38],[38,45,89],[70,83,148],[112,148,190],[190,225,238],[250,253,255],[93,201,225]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[15,17,38],[38,45,89],[70,83,148],[112,148,190],[190,225,238],[250,253,255],[93,201,225]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_cast_charge":{"schemaVersion":"vfx-asset/1","id":"vfx_cast_charge","label":"Cast Charge","frameDurationMs":90,"loop":true,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"indices":"/wBLAAgBFgAQARIADgEUAAoBGAAKARIACAEWABABEgAOARQACgEYAAoBDgAGAQQCCAEOAAQBDAICAQ4ABgEKAgYBEAACAQYCBgEMAAoBBgIGAQoABgEEAggBDgAEAQwCAgEOAAYBCgIGARAAAgEGAgYBDAAKAQYCBgEIAAQBBAIKBAIBDAAEAQICAgEKBAQBCgAEAQQCAgECBAIHBAQEAgQBDgAGAQIEAgcCAgQBCAAEAQQCBAMGAQQCBAEGAAQBBAIKBAIBDAAEAQICAgEKBAQBCgAEAQQCAgECBAIHBAQEAgQBDgAGAQIEAgcCAgQBCAAEAQQCBAMGAQQCBAEGAAIBAgICAQIEDAEKAAQBAgICAQIHCgECBAIBCgACAQICBgECAwIBAgMCAQIEAgECAgIBBgAMAQIDBAECBAICBAEGAAIBAgICAQIDDgECAgIBBgACAQICAgECBAwBCgAEAQICAgECBwoBAgQCAQoAAgECAgYBAgMCAQIDAgECBAIBAgICAQYADAECAwQBAgQCAgQBBgACAQICAgECAw4BAgICAQQABAECBwIEBgECAwIBAgMGAQYAAgECAgwBAgMGAQoAFAECBAQBBgACAQQDAgECAwYBAgMCAQIEAgICAQQABAECAgIDBAECAwIBBAMCAQIHAgIEAQIABAECBwIEBgECAwIBAgMGAQYAAgECAgwBAgMGAQoAFAECBAQBBgACAQQDAgECAwYBAgMCAQIEAgICAQQABAECAgIDBAECAwIBBAMCAQIHAgIEAQIAAgECAgIEBgECAwIFBgECAwIBBgACAQICAgECAwYBAgMCAQIDBAEKAAYBAgMEAQQDBgECBAIBBAAEAQIDEAECAwIEBAECAAIBAgICAxIBAgQCAgIBAgACAQICAgQGAQIDAgUGAQIDAgEGAAIBAgICAQIDBgECAwIBAgMEAQoABgECAwQBBAMGAQIEAgEEAAQBAgMQAQIDAgQEAQIAAgECAgIDEgECBAICAgECAAIBAgIGAQIDAgUCBgIFCAEGAAIBAgIIAQIFAgYCBQIBAgMCAQgABAECAwYBAgUCBgIFAgMIAQQAAgECAgIDBAECAwIFAgYCBQYBAgQCAgIBAgACAQICBAMCAQIDAgUCBgIFBAECAwIEAgICAQIAAgECAgYBAgMCBQIGAgUIAQYAAgECAggBAgUCBgIFAgECAwIBCAAEAQIDBgECBQIGAgUCAwgBBAACAQICAgMEAQIDAgUCBgIFBgECBAICAgECAAIBAgIEAwIBAgMCBQIGAgUEAQIDAgQCAgIBAgACAQICAgECAwIBAgUGBgIFAgECAwIBBgAMAQYGBgEIAAIBAgICAwIBAgMCAQYGAgECAwIBCAACAQICAgMEAQIDBgYCAwQBAgQEAQIAAgECAgIDBAECAwYGAgMEAQIEAgICAQIAAgECAgIBAgMCAQIFBgYCBQIBAgMCAQYADAEGBgYBCAACAQICAgMCAQIDAgEGBgIBAgMCAQgAAgECAgIDBAECAwYGAgMEAQIEBAECAAIBAgICAwQBAgMGBgIDBAECBAICAgECAAIBAgIIAQIFAgYCBQIDCgEEAAIBAgMCAQIDAgECBQIGAgUIAQYAAgECAgIDBAECAwIFAgYCBQYBCAACAQICAgMGAQIFAgYCBQIDBAECBAIBBAACAQICBAMEAQIFAgYCBQIDAgECAwIEAgICAQIAAgECAggBAgUCBgIFAgMKAQQAAgECAwIBAgMCAQIFAgYCBQgBBgACAQICAgMEAQIDAgUCBgIFBgEIAAIBAgICAwYBAgUCBgIFAgMEAQIEAgEEAAIBAgIEAwQBAgUCBgIFAgMCAQIDAgQCAgIBAgACAQICAgECAwYBAgUCAwgBAgcCAQIABAECAwQBAgMCAQIDBgECAwIBBgACAQICAgMGAQQDBAECAwIBCAAEAQQDFAEEAAIBAgICAxIBAgQCAgIBAgACAQICAgECAwYBAgUCAwgBAgcCAQIABAECAwQBAgMCAQIDBgECAwIBBgACAQICAgMGAQQDBAECAwIBCAAEAQQDFAEEAAIBAgICAxIBAgQCAgIBAgAKAQIDAgECAwYBAgMCAgQBAgACAQICAgECAwQBAgMMAQYABAECAgIDEAEKAAIBAgICAwIBAgMGAQIDBAECAwIBBAAEAQICAgMCAQQDAgECAwQBAgQGAQIACgECAwIBAgMGAQIDAgIEAQIAAgECAgIBAgMEAQIDDAEGAAQBAgICAxABCgACAQICAgMCAQIDBgECAwQBAgMCAQQABAECAgIDAgEEAwIBAgMEAQIEBgEIAAIBAgMKAQIDAgECAgIBBAAEAQICAgECAwoBAgMEAQgAAgECAgIBAgMCAQIDAgECAwIBDgAEAQICAgMEAQIDDAEGAAIBAgIOAQIDBAEMAAIBAgMKAQIDAgECAgIBBAAEAQICAgECAwoBAgMEAQgAAgECAgIBAgMCAQIDAgECAwIBDgAEAQICAgMEAQIDDAEGAAIBAgIOAQIDBAEMAAIBAgIKAwQCBAEGAAQBAgICAQoDAgECBwIBCAAEAQQCBgMGAQ4ABAECAggBEAAEAQIHAgEEAAIBAgMGAQ4AAgECAgoDBAIEAQYABAECAgIBCgMCAQIHAgEIAAQBBAIGAwYBDgAEAQICCAEQAAQBAgcCAQQAAgECAwYBDgAEAQoCBgEKAAQBDgIEAQoABgEGAgIHAgICARAABgECBwIBFAAGAQQABgESAAQBCgIGAQoABAEOAgQBCgAGAQYCAgcCAgIBEAAGAQIHAgEUAAYBBAAGARQADgEQABIBEAAOARQABgE4AA4BEAASARAADgEUAAYBLgA=","codec":"rle-b64/1","palette":[[0,0,0],[18,10,35],[55,26,91],[120,55,178],[49,174,202],[153,231,240],[255,255,255],[224,112,250]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[18,10,35],[55,26,91],[120,55,178],[49,174,202],[153,231,240],[255,255,255],[224,112,250]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_cast_burst":{"schemaVersion":"vfx-asset/1","id":"vfx_cast_burst","label":"Cast Burst","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"indices":"TgAGAZoABgF6AAYBGgACAQIHAgEeAAYBVgAGARoAAgECBwIBHgAGAVYAAgECBwIBGgACAQIDAgEeAAIBAgcCAQoABgFGAAIBAgcCARoAAgECAwIBHgACAQIHAgEKAAYBRgACAQIDAgESAAYBAgACAQIEAgECAAYBDgAKAQIDAgEKAAIBAgcCAQYABgEEAAYBMAACAQIDAgESAAYBAgACAQIEAgECAAYBDgAKAQIDAgEKAAIBAgcCAQYABgEEAAYBMAACAQIEAgESAAIBAgcGAQIEBgECBwIBBgAKAQIHBAECAwIEAgEKAAYBBgACAQIDAgEEAAIBAgcCATAAAgECBAIBEgACAQIHBgECBAYBAgcCAQYACgECBwQBAgMCBAIBCgAGAQYAAgECAwIBBAACAQIHAgEQAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBBgACAQIHAgMEAQIDBAECAwIEBgESAAIBAgMCAQQABgEQAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBBgACAQIHAgMEAQIDBAECAwIEBgESAAIBAgMCAQQABgEOAAQBAgcEARQAAgECBwIBAgUCAQIHAgEQAAQBAgQGBQIEBAEIAAQBBAQCAwIBAgQCBQIEAgECAwIHAgESAAIBAgMCARgABAECBwQBFAACAQIHAgECBQIBAgcCARAABAECBAYFAgQEAQgABAEEBAIDAgECBAIFAgQCAQIDAgcCARIAAgECAwIBFgAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBAAGAQQEAgUCBgIFAgQGAQgADAECBQwBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBAAGAQQEAgUCBgIFAgQGAQgADAECBQwBDAACAQIHAgUCBgIFAgcCAQwAAgECBwIDAgQCBQYGAgUCBAIDAgcCAQIAAgECBwIDBgQCBQYGAgUGBAIDAgcIAAQBAgUGBgIFBAEKAAIBCAMCBQIGAgUIAwIBDAACAQIHAgUCBgIFAgcCAQwAAgECBwIDAgQCBQYGAgUCBAIDAgcCAQIAAgECBwIDBgQCBQYGAgUGBAIDAgcIAAQBAgUGBgIFBAEKAAIBCAMCBQIGAgUIAwIBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBgAGAQIEAgUCBgIFBAQGAQYADAECBQwBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBgAGAQIEAgUCBgIFBAQGAQYADAECBQwBDgAEAQIHBAEUAAIBAgcCAQIFAgECBwIBEAAEAQIEBgUCBAQBDAACAQIHAgMCAQIEAgUCBAIBAgMEBAQBDgACAQIDAgEYAAQBAgcEARQAAgECBwIBAgUCAQIHAgEQAAQBAgQGBQIEBAEMAAIBAgcCAwIBAgQCBQIEAgECAwQEBAEOAAIBAgMCARoABgEWAAYBAgQGAQ4ABAECAwQBAgQEAQIDBAEKAAYBAgQCAwQBAgMEAQIDAgcCAQQABgEEAAIBAgMCAQIABgESAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBCgAGAQIEAgMEAQIDBAECAwIHAgEEAAYBBAACAQIDAgECAAYBMgACAQIEAgESAAIBAgcGAQIEBgECBwIBDgACAQIEAgMEAQIHCgEEAAIBAgcCAQQAAgECAwIBAgACAQIHAgEyAAIBAgQCARIAAgECBwYBAgQGAQIHAgEOAAIBAgQCAwQBAgcKAQQAAgECBwIBBAACAQIDAgECAAIBAgcCATIAAgECAwIBEgAGAQIAAgECBAIBAgAGAQ4AAgECAwoBDAAGAQQABgECAAYBMgACAQIDAgESAAYBAgACAQIEAgECAAYBDgACAQIDCgEMAAYBBAAGAQIABgEyAAIBAgcCARoAAgECAwIBFgACAQIHAgFeAAIBAgcCARoAAgECAwIBFgACAQIHAgFeAAYBGgACAQIHAgEWAAYBXgAGARoAAgECBwIBFgAGATAA","codec":"rle-b64/1","palette":[[0,0,0],[24,12,36],[76,32,110],[161,64,196],[59,196,214],[255,221,128],[255,255,255],[255,143,92]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[24,12,36],[76,32,110],[161,64,196],[59,196,214],[255,221,128],[255,255,255],[255,143,92]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_roll_ball":{"schemaVersion":"vfx-asset/1","id":"vfx_roll_ball","label":"Roll Ball","frameDurationMs":80,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"/wD/ABAACgEWAAoBFgAKARYACgEWAAoBFgAKARYACgEWAAoBEgAGAQYCBgEOAAYBBgIGAQ4ABgEGAgYBDgAGAQYCBgEOAAYBBgIGAQ4ABgEGAgYBDgAGAQYCBgEOAAYBBgIGAQwABAECAgQEAgMCBAIDAgIEAQoABAECAgQEAgMEBAICBAEKAAQBBgICAwQEAgIEAQoABAECAgQDCAIEAQoABAECAgQEAgMCBAIDAgIEAQoABAECAgQEAgMEBAICBAEKAAQBBgICAwQEAgIEAQoABAECAgQDCAIEAQoAAgECAgIEAgIGBQICAgMCAgIBCgACAQICAgMCAgYFAgICBAICAgEKAAIBCgICBQICAgQCAgIBCgACAQICAgMKAgIDAgICAQoAAgECAgIEAgIGBQICAgMCAgIBCgACAQICAgMCAgYFAgICBAICAgEKAAIBCgICBQICAgQCAgIBCgACAQICAgMKAgIDAgICAQIACgECBAICAgUCBgoCDgEGAgIGAgIEBQICAgMOAQIDBAICBgICBAUCAgIEDgECAwQCAgYIAgIEDgECBAICAgUCBgoCDgEGAgIGAgIEBQICAgMOAQIDBAICBgICBAUCAgIEDgECAwQCAgYIAgIEBgECBwQBAgICAwICBgYKAgQBAgcEAQYCBgYGAgIDAgIEAQIHBAECAgIDAgIGBgICBAUCBAICBAECBwQBAgICAwICBgYCAgQFAgQCAgQBAgcEAQICAgMCAgYGCgIEAQIHBAEGAgYGBgICAwICBAECBwQBAgICAwICBgYCAgQFAgQCAgQBAgcEAQICAgMCAgYGAgIEBQIEAgIGAQIHAgEIAgIGDAIGAQIHAgECAgIDBAICBgwCBgECBwIBAgICAwQCAgYGAgIFAgMCAgYBAgcCAQICAgMEAgIGBgICBQIDAgIGAQIHAgEIAgIGDAIGAQIHAgECAgIDBAICBgwCBgECBwIBAgICAwQCAgYGAgIFAgMCAgYBAgcCAQICAgMEAgIGBgICBQIDAgICAQIABgEWAgIBAgACAQIHAgECAgIDEgIKAQICAgMOAgIDAgICAQIAAgECBwIBAgICAwoCBAUCBAICAgECAAYBFgICAQIAAgECBwIBAgICAxICCgECAgIDDgICAwICAgECAAIBAgcCAQICAgMKAgQFAgQCAgIBBAACAQIHAgEQAgIDBAECAAYBBAcQAgYBAgcGAQIDDgICAwgBAgcEAQIDAgICBwYCAgUCAgIEBAEEAAIBAgcCARACAgMEAQIABgEEBxACBgECBwYBAgMOAgIDCAECBwQBAgMCAgIHBgICBQICAgQEAQIABAECBwIBAgICBwoCAgMCAgIBBgACAQgHDgICAQIABgECBwIBAgICBw4CAgECAAIBCAcCAgIDCgICAwICAgEEAAQBAgcCAQICAgcKAgIDAgICAQYAAgEIBw4CAgECAAYBAgcCAQICAgcOAgIBAgACAQgHAgICAwoCAgMCAgIBBAACAQYHAgECBwoDAgIEAQYABAEIBwgDAgIEAQQAAgEGBwIBAgIEAwgCBAECAAQBCAcKAgIDAgIEAQQAAgEGBwIBAgcKAwICBAEGAAQBCAcIAwICBAEEAAIBBgcCAQICBAMIAgQBAgAEAQgHCgICAwICBAEEAAQBAgcCAQYHBgIGAQoABgECBwIBBgIGAQYABAEGBwQBBgIGAQYABgECBwYBBgIGAQYABAECBwIBBgcGAgYBCgAGAQIHAgEGAgYBBgAEAQYHBAEGAgYBBgAGAQIHBgEGAgYBCAAIAQIHCgESAA4BDAAEAQIHDgEOAAYBAgAKAQwACAECBwoBEgAOAQwABAECBw4BDgAGAQIACgESAAYBNgAGAT4ABgE2AAYBNAA=","codec":"rle-b64/1","palette":[[0,0,0],[13,24,38],[28,65,89],[44,130,153],[99,202,203],[190,235,220],[255,255,255],[235,170,94]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[13,24,38],[28,65,89],[44,130,153],[99,202,203],[190,235,220],[255,255,255],[235,170,94]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_skid_dust":{"schemaVersion":"vfx-asset/1","id":"vfx_skid_dust","label":"Skid Dust","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"/wD/AP8A/wD/AP8A/wARAA4BUAAOARQADgFQAA4BEgAEAQQDAgUEAwgBDAAKAQIACgECABABFAAEAQQDAgUEAwQBEAAEAQQDAgUEAwgBDAAKAQIACgECABABFAAEAQQDAgUEAwQBDgAEAQIDAgUEBwQFBgMEAQIACgECAwIFAgMGAQYDBgECAwQBAgMCBQIDDgEEAAYBAgMCBQQHBAUCAwYBCgAEAQIDAgUEBwQFBgMEAQIACgECAwIFAgMGAQYDBgECAwQBAgMCBQIDDgEEAAYBAgMCBQQHBAUCAwYBCAAEAQQDCAcCBQQGAgUCAwYBAgMEAQIDBAcCBQIDAgECAwQGAgUEAwYFAgMEBwIFAgMEAQYDBAECAAIBAgMEBQgHAgUGAwQBBgAEAQQDCAcCBQQGAgUCAwYBAgMEAQIDBAcCBQIDAgECAwQGAgUEAwYFAgMEBwIFAgMEAQYDBAECAAIBAgMEBQgHAgUGAwQBBAAEAQIDBAUQBwIFAgMCAQIDAgUCAwIBAgUGBwIFAgMCBQYHBAUEBwQFBgcCBQIBAgMEBQIHAgMGAQIFDgcGBQIHBAECAAQBAgMEBRAHAgUCAwIBAgMCBQIDAgECBQYHAgUCAwIFBgcEBQQHBAUGBwIFAgECAwQFAgcCAwYBAgUOBwYFAgcIAQIDBAcCBRIHBAMEBwIFBAMEBwIFBAMIBwIFCAcCBQQHAgUCAwIBAgMEBwIFAgcEAQIDFAcCBQIDAgcGAQIDBAcCBRIHBAMEBwIFBAMEBwIFBAMIBwIFCAcCBQQHAgUCAwIBAgMEBwIFAgcEAQIDFAcCBQIDAgcEAQYEAgcCBBAHAgUCAwIBAgQCBwgEAgUGBAgHAgUIBwIFAgQCBQgEBAcCBQIDBAECBA4HAgUEBwIFAgQGAQYEAgcCBBAHAgUCAwIBAgQCBwgEAgUGBAgHAgUIBwIFAgQCBQgEBAcCBQIDBAECBA4HAgUEBwIFAgQMAQIDAgEEAwIFBAMEBwIFAgMGAQIDEAECAwQHAgUEAwQHAgUCAwwBBgMIAQIDBAcCBQIDAgUKAwQBAgAIAQIDAgEEAwIFBAMEBwIFAgMGAQIDEAECAwQHAgUEAwQHAgUCAwwBBgMIAQIDBAcCBQIDAgUKAwQBCAAQAQYDBAECAAYBDAAEAQYDBgECAwYBCAAKAQQABgECAxIBCgAQAQYDBAECAAYBDAAEAQYDBgECAwYBCAAKAQQABgECAxIBBAA=","codec":"rle-b64/1","palette":[[0,0,0],[25,34,54],[55,82,111],[104,140,164],[166,195,205],[246,222,182],[255,249,227],[230,149,82]],"groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[25,34,54],[55,82,111],[104,140,164],[166,195,205],[246,222,182],[255,249,227],[230,149,82]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_arrow_shot":{"schemaVersion":"vfx-asset/1","id":"vfx_arrow_shot","label":"Wind Arrow Trail","frameDurationMs":60,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AP8A/wAaAAQBHQAEAR0ABAE5AAEBAgICAwEBGwABAQICAgMBARsAAQECAgIDAQEaAAQBEAALAQICAgMCARAACwECAgIDAgEQAAsBAgICAwIBGAABAQICAgMBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ0ACwECAgIDAgEHAAcBAgIEAwQGAQQCAQIDAQYBBAIBBwAHAQICBAMEBgEEAgECAwEGAQQCAQcABwECAgQDBAYBBAIBAgMBBgEEAgELAAEBAgIEAwUEAgECAwIEAQEFAAEBAgIFAwsGAgQEBgIEAQEFAAEBAgIFAwsGAgQEBgIEAQEFAAEBAgIFAwsGAgQEBgIEBQAHAQICBAMEBgEEAgECAwEGAQQCAQEABAECAgUDEgYBBAEBAgAEAQICBQMSBgEEAQECAAQBAgIFAxIGAQQEAAEBAgIFAwsGAgQEBgIEAQECAgcDFAYBBAEBAQABAQICBwMUBgEEAQEBAAEBAgIHAxQGAQQBAAQBAgIFAxIGAQQBAQICBwMUBgEEAQEBAAEBAgIHAxQGAQQBAQEAAQECAgcDFAYBBAEBAgIHAxQGAQQFAQICBQMSBgEEAQECAAQBAgIFAxIGAQQBAQIABAECAgUDEgYBBAEBAgIHAxQGAQQBAQMAAQECAgUDCwYCBAQGAgQBAQUAAQECAgUDCwYCBAQGAgQBAQUAAQECAgUDCwYCBAQGAgQBAAQBAgIFAxIGAQQBAQQABwECAgQDBAYBBAIBAgMBBgEEAgEHAAcBAgIEAwQGAQQCAQIDAQYBBAIBBwAHAQICBAMEBgEEAgECAwEGAQQCAQQAAQECAgUDCwYCBAQGAgQBAQoAAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQYABwECAgQDBAYBBAIBAgMBBgEEAgEMAAsBAgICAwIBEAALAQICAgMCARAACwECAgIDAgENAAEBAgIEAwUEAgECAwIEAQEXAAEBAgICAwEBGwABAQICAgMBARsAAQECAgIDAQEPAAsBAgICAwIBGQAEAR0ABAEdAAQBGgABAQICAgMBAXsABAH/AP8A/wCIAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_dual_cross":{"schemaVersion":"vfx-asset/1","id":"vfx_dual_cross","label":"Twin Cross Slash","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AAcAAwEPAAQBaQABAQICAQMBAQ0AAQECAgIDAQEKAAMBDwAEASgAAwEPAAQBCgABAQICAQMEAQgAAwECAgIDAQEJAAEBAgIBAwEBDQABAQICAgMBAQgAAwEPAAQBCAABAQICAQMBAQ0AAQECAgIDAQEKAAIBAQMEBAIBBAACAQMEAgMCAQoAAQECAgEDBAEIAAMBAgICAwEBBwABAQICAQMBAQ0AAQECAgIDAQEHAAEBAgIBAwQBCAADAQICAgMBAQwAAQECAwIGAgQBAQIAAQECBAIGAQMCAQ0AAgEBAwQEAgEEAAIBAwQCAwIBCAABAQICAQMEAQgAAwECAgIDAQEIAAIBAQMEBAIBBAACAQMEAgMCAQ0AAQECAwMGAQQEAQEEAwYBAwEBEAABAQIDAgYCBAEBAgABAQIEAgYBAwIBCwACAQEDBAQCAQQAAgEDBAIDAgELAAEBAgMCBgIEAQECAAEBAgQCBgEDAgEQAAIBAgMCBgQEAgYCAwEBEQABAQIDAwYBBAQBAQQDBgEDAQEOAAEBAgMCBgIEAQECAAEBAgQCBgEDAgENAAEBAgMDBgEEBAEBBAMGAQMBARIAAQECAwgGAgMBARIAAgECAwIGBAQCBgIDAQEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAgECAwIGBAQCBgIDAQEUAAIBAQQGBgEEAgEUAAEBAgMIBgIDAQEQAAIBAgMCBgQEAgYCAwEBEQABAQIDCAYCAwEBFAACAQEEBgYBBAIBFQACAQEEBgYBBAIBEgABAQIDCAYCAwEBEgACAQEEBgYBBAIBFAABAQIDCAYCAwEBFAACAQEEBgYBBAIBEwACAQEEBgYBBAIBEwACAQEEBgYBBAIBEwACAQIDAgYEBAIGAgMBARMAAQECAwgGAgMBARIAAgEBBAYGAQQCARIAAQECAwgGAgMBAREAAQECAwMGAQQEAQEEAwYBAwEBEQACAQIDAgYEBAIGAgMBAREAAQECAwgGAgMBARAAAgECAwIGBAQCBgIDAQERAAEBAgMCBgIEAQECAAEBAgQCBgEDAgEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAgECAwIGBAQCBgIDAQEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAQEBAwMGAQQCAQQAAgEBBAIGAgMBAQ4AAQECAwIGAgQBAQIAAQECBAIGAQMCAQ0AAQECAwMGAQQEAQEEAwYBAwEBDgABAQIDAgYCBAEBAgABAQIEAgYBAwIBDQACAQEDAgYCBAEBBgABAQIEAQYCAwIBDAABAQEDAwYBBAIBBAACAQEEAgYCAwEBDAABAQIDAgYCBAEBAgABAQIEAgYBAwIBDAABAQEDAwYBBAIBBAACAQEEAgYCAwEBCwABAQICAQMBBgEEAgEIAAIBAQQCAwICAQEKAAIBAQMCBgIEAQEGAAEBAgQBBgIDAgEKAAEBAQMDBgEEAgEEAAIBAQQCBgIDAQEKAAIBAQMCBgIEAQEGAAEBAgQBBgIDAgEJAAIBAgIBAwIEAQEKAAEBAQQCAwICAgEIAAEBAgIBAwEGAQQCAQgAAgEBBAIDAgIBAQgAAgEBAwIGAgQBAQYAAQECBAEGAgMCAQgAAQECAgEDAQYBBAIBCAACAQEEAgMCAgEBBgACAQICAgMDAQwAAwECAwICAgEFAAIBAgIBAwIEAQEKAAEBAQQCAwICAgEGAAEBAgIBAwEGAQQCAQgAAgEBBAIDAgIBAQYAAgECAgEDAgQBAQoAAQEBBAIDAgICAQQAAQECAgQBEgAEAQICAQECAAIBAgICAwMBDAADAQIDAgICAQMAAgECAgEDAgQBAQoAAQEBBAIDAgICAQMAAgECAgIDAwEMAAMBAgMCAgIBAgABAQICAQEYAAEBAgIBAQEAAQECAgQBEgAEAQICAQACAQICAgMDAQwAAwECAwICAgEBAAICBAESAAQBAgIBAQIAAgEaAAIBAgABAQICAQEYAAEBAgIBAQICBAESAAQBAgIBAQICAQEYAAEBAgIBASMAAgEaAAMBAgIBARgAAQECAgMBGgACAUMAAgEaAAIB/wD/ACMA","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_exhaust_sweat":{"schemaVersion":"vfx-asset/1","id":"vfx_exhaust_sweat","label":"Exhausted Sweat & Puff","frameDurationMs":90,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[20,26,44],[54,82,130],[110,150,200],[170,205,240],[220,240,255],[255,255,255],[255,190,120]],"indices":"/wD/AAcABwE3AAcBOgABAQMCBAQBATUAAQEEAgMEAQE5AAEBAwIDBgEEAQE1AAEBBAICBgEEAQE2AAQBAwIDBgEEBAEVAAcBFAADAQQCAgYBBAQBFQAHARYABQEHBgUBEwABAQMCBAQBARMAAwEHBgUBEwABAQQCAwQBARUABQEHBgUBEwABAQMCAwYBBAEBEwADAQcGBQETAAEBBAICBgEEAQEVAAUBBwYFARMAAQEDAgMGAQQBARMAAwEHBgUBEwABAQQCAgYBBAEBFQAFAQcGBQEQAAQBAwIDBgEEBAEQAAMBBwYFAREAAwEEAgIGAQQEARMADwEQAAUBBwYFAQ8ADgESAAMBBwYFARUACQETAAUBBwYFAREACQEVAAMBBwYFARUACQETAAUBBwYFAREACQEVAAMBBwYFARUACQEHAAcBBQAFAQcGBQEGAAgBAwAJAQsABwEDAAMBBwYFARYABwEHAAEBAwIEBAEBBQAPAQYAAQEEAgQDAQEDAAcBCwABAQMCBAQBAQIADgElAAEBAwIDBgEEAQEIAAkBCQABAQQCBAMBARUAAQEDAgMGAQQBAQQACQEoAAEBAwIDBgEEAQEIAAkBCQABAQQCBAMBARUAAQEDAgMGAQQBAQQACQElAAQBAwIDBgEEBAEFAAkBCQABAQQCBAMBARIABAEDAgMGAQQDAQIACQEOAAcBDwABAQQCBwYEAgEBBQAHAQoAAQEIAgEBEQABAQQCBwYDAgMABwEOAAEBBAIDAw8AAQEEAgcGBAIBARYAAQEIAgEBEQABAQQCBwYDAhgAAQEEAgMDDwABAQQCBwYEAgEBFgABAQgCAQERAAEBBAIHBgMCGAABAQQCAwMQAAQBBwIEARgACAETAAQBBwIDARkABwETAAEBBwIBATkAAQEHAgEBNQABAQcCAQE5AAEBBwIBATUAAQEHAgEBOQABAQcCAQE2AAcBOwAHAf8A/wAlAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[20,26,44],[54,82,130],[110,150,200],[170,205,240],[220,240,255],[255,255,255],[255,190,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_heavy_smash":{"schemaVersion":"vfx-asset/1","id":"vfx_heavy_smash","label":"Heavy Cleave Impact","frameDurationMs":70,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"indices":"hQAHARoABwFXAAEBAgIFAwEBGAABAQICBQMBARgABwEYAAcBGAABAQICBQMGARMAAQECAgUDBgESAAEBAgIFAwEBFgABAQICBQMBARgAAwECAgQDBAQBARMAAwECAgQDBAQBAREAAQECAgUDBgERAAEBAgIFAwYBFQABAQICBAMDBgEEBQERAAEBAgIEAwMGAQQFAQ4AAwECAgQDBAQBAREAAwECAgQDBAQBARUABAECAgQDBQQBAREABAECAgQDBQQBAQ8AAQECAgQDAwYBBAUBDwABAQICBAMDBgEEBQEUAAEBAgIEAwQGAQQEAREAAQECAgQDBAYBBAQBDQAEAQICBAMFBAEBDwAEAQICBAMFBAEBFAACAQICBAMDBgQEAgEQAAIBAgIEAwMGBAQCAQ4AAQECAgQDBAYBBAQBDwABAQICBAMEBgEEBAETAAIBBAMHBgIEAQERAAIBBAMHBgIEAQEOAAIBAgIEAwMGBAQCAQ4AAgECAgQDAwYEBAIBEgABAQQDCAYBBAIBEQABAQQDCAYBBAIBDwACAQQDBwYCBAEBDwACAQQDBwYCBAEBEgACAQQDBwYCBAEBEQACAQQDBwYCBBAAAQEEAwgGAQQCAQ8AAQEEAwgGAQQCARIAAQEEAwgGAQQBARIAAQEEAwgGAQQRAAIBBAMHBgIEEAACAQQDBwYCBAEBEQABAQQDCAYBBAEBEgABAQQDCAYBBBIAAQEEAwgGAQQRAAEBBAMIBgEEAQERAAEBBAMIBgEEAQESAAEBBAMIBgEEEgABAQQDCAYBBBEAAQEEAwgGAQQBAREAAQEEAwgGAQQBARIAAQEEAwgGAQQSAAEBBAMIBgEEEQABAQQDCAYBBAEBEAACAQQDCAYBBAEBEQACAQQDCAYBBBIAAQEEAwgGAQQRAAEBBAMIBgEEAQEPAAEBBAMKBgEEAQEQAAEBBAMKBgEEEQACAQQDCAYBBBAAAgEEAwgGAQQBAQ4AAgEEAwkGAgQBAQ8AAgEEAwkGAgQQAAEBBAMKBgEEDwABAQQDCgYBBAEBDQABAQICBAMIBgEEAgEPAAEBAgIEAwgGAQQCAQ8AAgEEAwkGAgQOAAIBBAMJBgIEAQEMAAIBAgIEAwcGAgQBAQ8AAgECAgQDBwYCBAEBDwABAQICBAMIBgEEAgENAAEBAgIEAwgGAQQCAQwAAQECAgQDCAYBBAIBDwABAQICBAMIBgEEAgEPAAIBAgIEAwcGAgQBAQ0AAgECAgQDBwYCBAEBCgAEAQICBAMFBgQEAQENAAQBAgIEAwUGBAQBAQ8AAQECAgQDCAYBBAIBDQABAQICBAMIBgEEAgEIAAMBBAIEAwQGAwQGAQkAAwEEAgQDBAYDBAYBCwAEAQICBAMFBgQEAQELAAQBAgIEAwUGBAQBAQgAAQEDAgYDBQYBBAMBAQABAQICAgMBAQcAAQEDAgYDBQYBBAMBAQABAQICAgMBAQcAAwEEAgQDBAYDBAYBBwADAQQCBAMEBgMEBgEGAAIBAwIGAwYEAQEBAAMBAgICAwEBBgACAQMCBgMGBAEBAQADAQICAgMBAQYAAQEDAgYDBQYBBAMBAQABAQICAgMBAQUAAQEDAgYDBQYBBAMBAQABAQICAgMBAQQAAQECAgMDAwYBBAgBAQABAQECAgMDBgEEAQEFAAEBAgIDAwMGAQQIAQEAAQEBAgIDAwYBBAEBBQACAQMCBgMGBAEBAQADAQICAgMBAQQAAgEDAgYDBgQBAQEAAwECAgIDAQEDAAIBAgIDAwQEAQEHAAIBAQICAwQEAQEEAAIBAgIDAwQEAQEHAAIBAQICAwQEAQEEAAEBAgIDAwMGAQQIAQEAAQEBAgIDAwYBBAEBAwABAQICAwMDBgEECAEBAAEBAQICAwMGAQQBAQIAAQECAgMGAQQFAQcAAQEDAwEGAQQEAQQAAQECAgMGAQQFAQcAAQEDAwEGAQQEAQQAAgECAgMDBAQBAQcAAgEBAgIDBAQBAQIAAgECAgMDBAQBAQcAAgEBAgIDBAQBAQIAAQECAgQEAQELAAEBAwMCBAEBBwABAQICBAQBAQsAAQEDAwIEAQEGAAEBAgIDBgEEBQEHAAEBAwMBBgEEBAECAAEBAgIDBgEEBQEHAAEBAwMBBgEEBAEEAAYBDQAFAQkABgENAAUBBwABAQICBAQBAQsAAQEDAwIEAQEFAAEBAgIEBAEBCwABAQMDAgQBAUgABgENAAUBBwAGAQ0ABQEHAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_lance_thrust":{"schemaVersion":"vfx-asset/1","id":"vfx_lance_thrust","label":"Piercing Lance Spiral","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AP8A/wAPAAMBHgADAR4AAwE4AAMBAgIBAwIBGQADAQICAQMCARkAAwECAgEDAgEaAAMBGAABAQECBAMBBgIEAQEXAAEBAQIEAwEGAgQBARcAAQEBAgQDAQYCBAEBFgADAQICAQMCARIABQEBAgQDAgYBBAUBDwAFAQECBAMCBgEEBQEPAAUBAQIEAwIGAQQFAREAAQEBAgQDAQYCBAEBEAABAQICBAMFBgMDBAQBAQ0AAQECAgQDBQYDAwQEAQENAAEBAgIEAwUGAwMEBAEBDAAFAQECBAMCBgEEBQEKAAMBAgIEAwUGAwMDBgEEBAEIAAMBAgIEAwUGAwMDBgEEBAEIAAMBAgIEAwUGAwMDBgEEBAEIAAEBAgIEAwUGAwMEBAEBCQACAgMDEAYEBAUBAgABAQICAwMQBgQEBQECAAEBAgIDAxAGBAQFAQEAAwECAgQDBQYDAwMGAQQEAQYAAwMWBgUEAQEBAAEBAwMWBgUEAQEBAAEBAwMWBgUEAQECAgMDEAYEBAUBAQADAxYGBQQBAQEAAQEDAxYGBQQBAQEAAQEDAxYGBQQBAQMDFgYFBAEBAgIDAxAGBAQFAQIAAQECAgMDEAYEBAUBAgABAQICAwMQBgQEBgEDAxYGBQQEAQICBAMFBgMDAwYBBAQBCAADAQICBAMFBgMDAwYBBAQBCAADAQICBAMFBgMDAwYBBAQBBQABAQICAwMQBgQEBQEDAAEBAgIEAwUGAwMEBAEBDQABAQICBAMFBgMDBAQBAQ0AAQECAgQDBQYDAwQEAQEJAAMBAgIEAwUGAwMDBgEEBAEJAAUBAQIEAwIGAQQFAQ8ABQEBAgQDAgYBBAUBDwAFAQECBAMCBgEEBQEMAAEBAgIEAwUGAwMEBAEBEAABAQECBAMBBgIEAQEXAAEBAQIEAwEGAgQBARcAAQEBAgQDAQYCBAEBEQAFAQECBAMCBgEEBQESAAMBAgIBAwIBGQADAQICAQMCARkAAwECAgEDAgEWAAEBAQIEAwEGAgQBARkAAwEeAAMBHgADARkAAwECAgEDAgF7AAMB/wD/AP8AlAA=","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_punch_burst":{"schemaVersion":"vfx-asset/1","id":"vfx_punch_burst","label":"Quick Punch Impact","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"indices":"CAAHARoABwEaAAcBNgABAQQCAwMBARgAAQEEAgMDAQEYAAEBBAIDAwEBFwAHARcAAQEEAgMDAQEYAAEBBAIDAwEBGAABAQQCAwMBARYAAQEEAgMDAQEWAAEBBAIDAwMBFgABAQQCAwMDARYAAQEEAgMDAwEUAAEBBAIDAwEBFwAEAQMDAwQBARYABAEDAwMEAQEWAAQBAwMDBAEBEwABAQQCAwMDARgAAQEDAwIGAQQBARkAAQEDAwIGAQQBARkAAQEDAwIGAQQBARQABAEDAwMEAQEXAAEBAwMCBgEEAQEZAAEBAwMCBgEEAQEZAAEBAwMCBgEEAQEXAAEBAwMCBgEEAQEOAAYBAwABAQMDAgYBBAQBDQAGAQMAAQEDAwIGAQQEAQ0ABgEDAAEBAwMCBgEEBAEUAAEBAwMCBgEEAQENAAEBAwIDAwEBAwADAQEEAgYEBAEBCwABAQMCAwMBAQMAAwEBBAIGBAQBAQsAAQEDAgMDAQEDAAMBAQQCBgQEAQEKAAYBAwABAQMDAgYBBAQBCgABAQMCAwMBAQUAAQEBBAUGAQQBAQsAAQEDAgMDAQEFAAEBAQQFBgEEAQELAAEBAwIDAwEBBQABAQEEBQYBBAEBCQABAQMCAwMBAQMAAwEBBAIGBAQBAQkAAQEDAgMDAQEFAAEBAwQDBgEEAwEJAAEBAwIDAwEBBQABAQMEAwYBBAMBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQcAAQEDAgMDAQEFAAEBAQQFBgEEAQEKAAMBAwMBAQYAAwEBBAMGAwQBAQkAAwEDAwEBBgADAQEEAwYDBAEBCQADAQMDAQEGAAMBAQQDBgMEAQEGAAEBAwIDAwEBBQABAQMEAwYBBAMBCgABAQMDAQEIAAEBAQQFBgEEAQELAAEBAwMBAQgAAQEBBAUGAQQBAQsAAQEDAwEBCAABAQEEBQYBBAEBBwADAQMDAQEGAAMBAQQDBgMEAQEJAAEBAwMBAQgAAQEBBAUGAQQDAQkAAQEDAwEBCAABAQEEBQYBBAMBCQABAQMDAQEIAAEBAQQFBgEEAwEHAAEBAwMBAQgAAQEBBAUGAQQBAQkAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQgAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQgAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQYAAQEDAwEBCAABAQEEBQYBBAMBBwABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEEBgYDBAEBCAABAQEEAQYBBAEBCAABAQEEBgYDBAEBCAABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQMDAQEIAAEBAQQFBgEEAwEJAAEBAwMBAQgAAQEBBAUGAQQDAQkAAQEDAwEBCAABAQEEBQYBBAMBBwABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQMDAQEIAAEBAQQFBgEEAQELAAEBAwMBAQgAAQEBBAUGAQQBAQsAAQEDAwEBCAABAQEEBQYBBAEBCQABAQMDAQEIAAEBAQQFBgEEAwEFAAMBAwMBAQYAAwEBBAMGAwQBAQkAAwEDAwEBBgADAQEEAwYDBAEBCQADAQMDAQEGAAMBAQQDBgMEAQEJAAEBAwMBAQgAAQEBBAUGAQQBAQYAAQEDAgMDAQEFAAEBAwQDBgEEAwEJAAEBAwIDAwEBBQABAQMEAwYBBAMBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQgAAwEDAwEBBgADAQEEAwYDBAEBBgABAQMCAwMBAQUAAQEBBAUGAQQBAQsAAQEDAgMDAQEFAAEBAQQFBgEEAQELAAEBAwIDAwEBBQABAQEEBQYBBAEBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQcAAQEDAgMDAQEDAAMBAQQCBgQEAQELAAEBAwIDAwEBAwADAQEEAgYEBAEBCwABAQMCAwMBAQMAAwEBBAIGBAQBAQkAAQEDAgMDAQEFAAEBAQQFBgEEAQEKAAYBAwABAQMDAgYBBAQBDQAGAQMAAQEDAwIGAQQEAQ0ABgEDAAEBAwMCBgEEBAEKAAEBAwIDAwEBAwADAQEEAgYEBAEBEwABAQMDAgYBBAEBGQABAQMDAgYBBAEBGQABAQMDAgYBBAEBDgAGAQMAAQEDAwIGAQQEARQAAQEDAwIGAQQBARkAAQEDAwIGAQQBARkAAQEDAwIGAQQBARcAAQEDAwIGAQQBARQABAEDAwMEAQEWAAQBAwMDBAEBFgAEAQMDAwQBARcAAQEDAwIGAQQBARMAAQEEAgMDAwEWAAEBBAIDAwMBFgABAQQCAwMDARUABAEDAwMEAQETAAEBBAIDAwEBGAABAQQCAwMBARgAAQEEAgMDAQEWAAEBBAIDAwMBFAABAQQCAwMBARgAAQEEAgMDAQEYAAEBBAIDAwEBFgABAQQCAwMBARcABwEaAAcBGgAHARcAAQEEAgMDAQEPAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_sprint_legs":{"schemaVersion":"vfx-asset/1","id":"vfx_sprint_legs","label":"Cartoon Speed-Legs Wheel","frameDurationMs":80,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,20,38],[22,70,110],[42,140,190],[110,210,240],[190,240,255],[255,255,255],[255,225,120]],"indices":"/wD/AP8A/wALABIBDgASAQ4AEgEOABIBDQAFAQkEBgEMAAEBAwIMAQMCAQEMAAUBCQQGAQwAAQEDAgMBAQIDAwUBAwIBAQoABwEJBggBCAADAQMCDAEDAgMBCAAHAQMGAwQDBggBCAADAQMCAwEBAgMDBQEDAgMBBgAFAQEGAgQBAQICAwMBAQMCBQYEAQUABQEBBgIEBAIFAQECAwMCAQMEAQEFAAUBBAYDAgMBAwIFBgQBBQAFAQEGAgQBAgIBAQICAwEGAgIBAQICAwQEAQQAAwEDBgECAwECAgEDAgYBAgMBAgIBAwUGAgEDAAMBAwYBAgUBAQICAwEEAgEBAgIDAQYCAwEBAgYCAQMAAwEDBgEBAgIDAwEBAgIBAwMBAgIBAwUGAgEDAAMBAwYBAgYBAgIBAwIBAQICAwMBAQICBgIBAwADAQMGAQIDAQICAQMCBgECAwECAgEDBQYDAQIAAwEDBgECAgECAAEBAQICAwEGAgEBAgIDAQYCAwEBAgYDAQIAAwEDBgEBAgIDAwEBAgIBAwMBAgIBAwUGAwECAAMBAwYBAgEBAQAEAQICAQMCAQECAgMBAQEAAQEBAgIGAwEBAAIBAwYCAgEBAgAEAQICAQMCAgEDAwECAgQGBQEDBgIEAwIDAQECAgYBAwICAQMGAQICAQYFAQMGAgIBAQICAQMCBgECAgEBBgIDAQIDAQICBAYEAQEEAwYCAgEBAQABAQECAgMBBgIEAQIDAQMCAwECBAEGAgQDAQIGAwIBAQMAAgEBAgIDAwYBAgEBAgACAQMCAQYEAQEEAgYBAgMBAgIBAwMBAgIDBgECAwEDAgQGAQQDAQIGAwIGAQECAgMDBgEBAgIBAwIGAQECAgEGBAEBAgIGAQICAQIAAQEBBAIDAQIDAQICAQMDBgICAwEBAgEGAQQDAQIGAwIBAQIAAwEBAgIDAwYBAgEBAgACAQMCAQYEAQEEAgYBAgMBAgIBAwMBAgIDBgECAQEBAAEBAwIEBgEEAwECBgMCAQEBAAQBAQICAwMGAQECAgEDAgYBAQICAQYEAQECAgYBAgMBAQABAQEEAgMBAgEBAQABAQICAQMCBgEEAgIDAQECAQYBBAMBAwYCAgMBAQICAwECAgMEAQIAAQECAgQGBQECBgECAgEBAgIDAQYCAgEBAgIBAwIEAQIDAQMCAwYFAQMGAgIEAQICAQMCAgEDAwECAgMDAQEDBgUBAwYDAgMBAwIDAQICAQMFAQECAgQBBgMBAQADAQMGAQQCAwMBAQICAwEGAgMDAQECBQYDAQIAAwEBBgMBAwICAQECAgMDAQECAgMBBAMGBQECAAMBAwYBBAIDAwEBAgIDAQECAgEDAwECAgMGAwECAAMBBAYCAwYBAQICAwEGAgMBAQICAwYDAQIAAwEEBgIDAwEBAgIDAQYCAwMBAQIFBgIBAwADAQEGAwEDAgIBAQICAwEBAQABAQECAgMEBgQBAwADAQQGAgMDAQECAgMBAQICAQMDAQICAwYCAQMAAwEEBgIDBgEBAgIDAQYCAwEBAgIDBgIBBAAFAQMGAQQDAgIBAwMBAgIBAwYEAQUABQEGBgMCAwEDAgMGBAEFAAUBAwYBBAkCAgYBBAIGBAEFAAUBAwYBBAMCAgEBAgMDAgEDBgQBBwAHAQkGCAEIAAMBAwIMAQMCAwEIAAcBCQYIAQgAAwEDAgwBAwIDAQoABQEJBAYBDAABAQMCDAEDAgEBDAAFAQkEBgEMAAEBAwIMAQMCAQENABIBDgASAQ4AEgEOABIB/wD/AP8A/wALAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,20,38],[22,70,110],[42,140,190],[110,210,240],[190,240,255],[255,255,255],[255,225,120]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_sprint_wind":{"schemaVersion":"vfx-asset/1","id":"vfx_sprint_wind","label":"Cartoon Sprint Speed Lines","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wCJABcBAgAUARYAFAECABcBDwABAQMCBwMNBAIBAwIHAwoEAQEUAAEBAwIEAw0EAgEDAgcDDQQBAQ4AAQEDAgcDDAYBBAIBAwIHAwkGAQQBARQAAQEDAgQDDAYBBAIBAwIHAwwGAQQBAQ4AAQEDAgcDDAYBBAIBAwIHAwkGAQQBARQAAQEDAgQDDAYBBAIBAwIHAwwGAQQBAQ4AAQEDAgcDDQQCAQMCBwMKBAEBFAABAQMCBAMNBAIBAwIHAw0EAQEPABcBAgAUARYAFAECABcB/wD/AAsAGwEMABcBBQAYAQ8AFAEBAAEBAwIHAxEEAQEKAAEBAwIHAw0EAQEDAAEBBAIGAw4EAQENAAEBAwIEAw0EAgEDAgcDEAYBBAEBCgABAQMCBwMMBgEEAQEDAAEBBAIGAw0GAQQBAQ0AAQEDAgQDDAYBBAIBAwIHAxAGAQQBAQoAAQEDAgcDDAYBBAEBAwABAQQCBgMNBgEEAQENAAEBAwIEAwwGAQQCAQMCBwMRBAEBCgABAQMCBwMNBAEBAwABAQQCBgMOBAEBDQABAQMCBAMNBAEBAQAbAQwAFwEFABgBDwAUAf8A/wAOABEBBQAUAQwAFAEPABQBEgABAQMCBAMKBAEBAwABAQMCBAMNBAEBCgABAQMCBwMKBAEBDQABAQQCBgMKBAEBEQABAQMCBAMJBgEEAQEDAAEBAwIEAwwGAQQBAQoAAQEDAgcDCQYBBAEBDQABAQQCBgMJBgEEAQERAAEBAwIEAwkGAQQBAQMAAQEDAgQDDAYBBAEBCgABAQMCBwMJBgEEAQENAAEBBAIGAwkGAQQBAREAAQEDAgQDCgQBAQMAAQEDAgQDDQQBAQoAAQEDAgcDCgQBAQ0AAQEEAgYDCgQBARIAEQEFABQBDAAUAQ8AFAH/AIkA","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_torch_flame_stk":{"schemaVersion":"vfx-asset/1","id":"vfx_torch_flame_stk","label":"Sticker Torch Flame (No Outline)","kind":"sticker-prop-flame","tags":["sticker","prop-flame","torch","emissive"],"frameDurationMs":100,"loop":true,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"palette":[[0,0,0],[34,14,14],[110,30,20],[200,70,20],[250,150,40],[255,220,120],[255,252,230],[255,80,60]],"indices":"DAAEASAABAEUAAQBIAAEATsAAQEEAwEBHgABAQQDAQESAAEBBAMBAR4AAQEEAwEBOgABAQQDAQEeAAEBBAMBARIAAQEEAwEBHgABAQQDAQE6AAEBBAMBAR4AAQEEAwEBEgABAQQDAQEeAAEBBAMBAToAAQEEAwQBFAAEAQMAAQEEAwEBEgABAQQDBAEbAAEBBAMEATgABAEEAwEBEgABAQQDAQEDAAQBFAAEAQQDAQEbAAQBBAMBAToAAQEEAwEBEgABAQQDAQEeAAEBBAMBAR4AAQEEAwEBMwAEAQMAAQEEAwEBEgABAQQDAQEDAAQBFAAEAQQDAQEbAAQBBAMBARMADwEQAAEBBAMBAQMABAEUAAQBAwABAQQDAQESAAEBBAMEARsAAQEEAwQBEwABAQQCCAMDAgEBDwABAQQDAQEiAAEBBAMBARIAAQEEAwEBHgABAQQDAQEWAAEBBAIIAwMCAQEPAAEBBAMBASIAAQEEAwEBEgABAQQDAQEeAAEBBAMBARYAAQEEAggDAwIBAQ8AAQEEAwQBHAAEAQQDAQESAAEBBAMEARsAAQEEAwQBEQADAQQCCAMDAgQBDQAEAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDBAEUAAQBCAMBARIAAQEIAwQBFwABAQgDAwENAAEBAwIEAwgGAwMEAgEBDwABAQgDAQESAAEBCAMDBgEEAQESAAEBCAMEBAEBFgABAQQDBAYDAgEBDAABAQMDDwYEAwEBDwABAQgDAQESAAEBCAMDBgEEAQESAAEBCAMDBgEEAQEWAAEBBAMEBgMCAQEMAAEBAwMPBgQDAQEPAAEBCAMBARIAAQEIAwMGAQQBARIAAQEIAwMGAQQBARYAAQEEAwQGAwIBAQwAAQEDAw8GBAMBAQwABAEIAwMBEAABAQgDAwYBBAMBEAABAQgDAwYBBAMBEQAEAQQDBAYDAgEBDAABAQMDDwYEAwEBCwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDQADAQQCCAMDAgQBDAABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQQCCAMDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQQCCAMDAgEBDwABAQgDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAQ8AAQEEAgQDBAYDAgEBEAAPARAAAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBATAADwERAA8BEQAPAREADwEpAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[34,14,14],[110,30,20],[200,70,20],[250,150,40],[255,220,120],[255,252,230],[255,80,60]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_rapier_thrust":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_rapier_thrust","label":"Silver Mirror Rapier Thrust Jet","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"/wD/AP8A/wCNAAUBHAAFARwABQEzAAYBAgICAwEEAQEIAAMBCgAGAQICAgMBBAEBCAADAQoABgECAgIDAQQBAQgAAwEOAAUBEwABAQMCAwMBBgEECAEDAAEBAQICAwEBCAABAQMCAwMBBgEECAEDAAEBAQICAwEBCAABAQMCAwMBBgEECAEDAAEBAQICAwEBBwAGAQICAgMBBAEBCAADAQgABgECAgMDBQQBAQMAAwEKAAYBAgIDAwUEAQEDAAMBCgAGAQICAwMFBAEBAwADAQcAAQEDAgMDAQYBBAgBAwABAQECAgMBAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUABgECAgMDBQQBAQMAAwEFAAEBAwIFAwoGAgQDAQICAQMCBAEBAwABAQMCBQMKBgIEAwECAgEDAgQBAQMAAQEDAgUDCgYCBAMBAgIBAwIEAQECAAgBAgIDAwQGAQQCAQMABQECAAMCAwMPBgMEAwECAgEEAQEBAAEBAwIDAw8GAwQDAQICAQQBAQEAAQEDAgMDDwYDBAMBAgIBBAEAAQEDAgUDCgYCBAMBAgIBAwIEAQEBAAMCAwMPBgMEAwECAgEEAQEBAAEBAwIDAw8GAwQDAQICAQQBAQEAAQEDAgMDDwYDBAMBAgIBBAEBAwIDAw8GAwQDAQICAQQCAQMCBQMKBgIEAwECAgEDAgQBAQMAAQEDAgUDCgYCBAMBAgIBAwIEAQEDAAEBAwIFAwoGAgQDAQICAQMCBAIBAwIDAw8GAwQDAQICAQQBAQEACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQIAAQEDAgUDCgYCBAMBAgIBAwIEAQEEAAYBAgIDAwUEAQEDAAMBCgAGAQICAwMFBAEBAwADAQoABgECAgMDBQQBAQMAAwEGAAgBAgIDAwQGAQQCAQMABQEEAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEIAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEIAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEHAAYBAgIDAwUEAQEDAAMBCAAGAQICAgMBBAEBCAADAQoABgECAgIDAQQBAQgAAwEKAAYBAgICAwEEAQEIAAMBBwABAQMCAwMBBgEECAEDAAEBAQICAwEBDQAFARwABQEcAAUBFAAGAQICAgMBBAEBCAADAW8ABQH/AP8A/wD/ABUA","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_scythe_cleave":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_scythe_cleave","label":"Silver Crescent Scythe Cleave Wave","frameDurationMs":70,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"hgADAXwAAQEBAgIEBQEZAAMBHgADATsAAwECAgMEAwEVAAEBAQICBAUBGAABAQECAgQFARgAAwEeAAIBAwIBAwIEAQEVAAMBAgIDBAMBFgADAQICAwQDARQAAQEBAgIEBQEaAAEBAwIBAwEGAQQDAQIAAwERAAIBAwIBAwIEAQEYAAIBAwIBAwIEAQEUAAMBAgIDBAMBGAADAQECAgMDBAIBAgIBBAEBEQABAQMCAQMBBgEEAwECAAMBEgABAQMCAQMBBgEEAwECAAMBEAACAQMCAQMCBAEBGgABAQECAwMBBgIEAwETAAMBAQICAwMEAgECAgEEAQESAAMBAQICAwMEAgECAgEEAQEQAAEBAwIBAwEGAQQDAQIAAwEUAAEBAQIEAwEGAwQBARUAAQEBAgMDAQYCBAMBFgABAQECAwMBBgIEAwESAAMBAQICAwMEAgECAgEEAQEUAAEBAgIDAwMGAQQBARUAAQEBAgQDAQYDBAEBFgABAQECBAMBBgMEAQEUAAEBAQIDAwEGAgQDARUAAQECAgMDAwYBBAEBFgABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARQAAQEBAgQDAQYDBAEBFQACAQECBAMCBgEEAQEBAAEBEwABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARUAAQECAgMDAwYBBAEBFQABAQECBAMCBgEEAgEBBAEBEwACAQECBAMCBgEEAQEBAAEBFAACAQECBAMCBgEEAQEBAAEBEgABAQICAwMDBgEEAQEUAAIBAQIEAwIGAQQBAQEAAQEVAAEBAQIEAwIGAQQCAQEEAQEUAAEBAQIEAwIGAQQCAQEEEwACAQECBAMCBgEEAQEBAAEBEAABAQICAwMDBgEEAQEXAAIBAQIEAwIGAQQBAQEAAQEUAAIBAQIEAwIGAQQBAQEAAQEUAAEBAQIEAwIGAQQCAQEEEAABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARYAAQECAgMDAwYBBAEBFgACAQECBAMCBgEEAQEBAAEBDwABAQECBAMDBgEEBAEUAAEBAgIDAwMGAQQBARYAAQECAgMDAwYBBAEBFQABAQICAwMDBgEEAQERAAEBAQIEAwIGAgQCAQECAgMBARIAAQEBAgQDAwYBBAQBEwABAQECBAMDBgEEBAETAAEBAgIDAwMGAQQBAQ4AAwEBAgQDAgYBBAIBAgADARIAAQEBAgQDAgYCBAIBAQICAwEBEQABAQECBAMCBgIEAgEBAgIDAQERAAEBAQIEAwMGAQQEAQsAAQEDAgMDAwYBBAEBFgADAQECBAMCBgEEAgECAAMBDwADAQECBAMCBgEEAgECAAMBEQABAQECBAMCBgIEAgEBAgIDAQEJAAIBAwIDAwIGAgQBARUAAQEDAgMDAwYBBAEBFQABAQMCAwMDBgEEAQEVAAMBAQIEAwIGAQQCAQIAAwEHAAMBAQIFAwEGAwQCARUAAgEDAgMDAgYCBAEBFAACAQMCAwMCBgIEAQEUAAEBAwIDAwMGAQQBAQoABAEDAgMDBAQDARQAAwEBAgUDAQYDBAIBEgADAQECBQMBBgMEAgEUAAIBAwIDAwIGAgQBAQgAAgECAgUDAwQEAQEAAwEPAAQBAwIDAwQEAwEQAAQBAwIDAwQEAwETAAMBAQIFAwEGAwQCAQkAAgICAwIGAQQFAQQAAQECAgEEAQEMAAIBAgIFAwMEBAEBAAMBDQACAQICBQMDBAQBAQADAQ4ABAEDAgMDBAQDAQsAAgICAwMEAQEIAAEBAgIBBAEBCwABAQICAgMCBgEEBQEEAAEBAgIBBAEBCwABAQICAgMCBgEEBQEEAAEBAgIBBAEBCwACAQICBQMDBAQBAQADAQoAAQIDBAMBCgADAQwAAQECAgIDAwQBAQgAAQECAgEEAQELAAEBAgICAwMEAQEIAAEBAgIBBAEBCgABAQICAgMCBgEEBQEEAAEBAgIBBAEBCQAFAQECAQMBARgAAQEBAgMEAwEKAAMBDAABAQECAwQDAQoAAwELAAEBAgICAwMEAQEIAAEBAgIBBAEBDgACARoABQEBAgEDAQEZAAUBAQIBAwEBFwABAQECAwQDAQoAAwEwAAIBHwACARkABQEBAgEDAQF9AAIBlwA=","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_whip_arc":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_whip_arc","label":"Silver Centrifugal Whip Ribbon Arc","frameDurationMs":65,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"/wD/AP8A/wA+AAEBXgABAQoAAgERAAMBAQQBAR8AAQEnAAIBEQADAQEEAQEHAAIBAQIBAwEBDwABAQECAQMCAQMAAQEGAAIBEQADAQEEAQEdAAEBBgACAQECAQMBAQ8AAQEBAgEDAgEDAAEBAwABAQEEAwERAAIBBAABAQEEAQEDAAIBAQIBAwEBDwABAQECAQMCAQMAAQEEAAIBEQADAQEEAQEEAAEBAQQDAREAAgEEAAEBAQQBAQEAAQEBAwEBGwABAQMAAQEBBAMBEQACAQQAAQEBBAIAAgEBAgEDAQEPAAEBAQIBAwIBAwABAQEAAQMBARsAAQECAAEBAQMBAR4AAQEBAwEBGwABAQEAAQEBBAMBEQACAQQAAQEBBAEBAQMBAR4AAQEBAgIBHQABAQEDAQEcAAEBAQMBARsAAQEBAAECAgEeAAIBAQQCAREAAQEJAAEBAQICARsAAQEBAwEBHQACAQEEAgERAAEBDAABAQEDAQQBAQ8AAQEBAgEBCQACAQEEAgERAAEBBwABAQECAgEeAAEBAQMBBAEBDwABAQECAQEMAAIBAQMCAQoAAwEBBAEBDAABAQEDAQQBAQ8AAQEBAgEBBwACAQEEAgERAAEBCwACAQEDAgEKAAMBAQQBAQ8AAQEBAwEEAQEBAAYBAQABAQECAQMBBAEBDgACAQEDAgEKAAMBAQQBAQoAAQEBAwEEAQEPAAEBAQIBAQwAAQEBAwEEAQEBAAYBAQABAQECAQMBBAEBDQABAQMAAgEBAAEBAQMEBAEDAQEBAAMBEQABAQEDAQQBAQEABgEBAAEBAQIBAwEEAQEMAAIBAQMCAQoAAwEBBAEBCgABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDQABAQEEAQEGAAYBEwABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDwABAQEDAQQBAQEABgEBAAEBAQIBAwEEAQEKAAEBAQQBAQYABgETAAEBHwABAQEEAQEGAAYBEQABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDAABAUEAAQEdAAEBAQQBAQYABgFyAAEB/wD/AP8A/wAgAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_reabsorb":{"schemaVersion":"vfx-asset/1","id":"vfx_silver_reabsorb","label":"Silver Reabsorb Filaments","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"1gAEAVsABAEcAAEBAgICBAEBHAAEARsABAEaAAEBAgICBAEBGwABAQICAQYBBAEBGwABAQICAgQBARkAAQECAgIEAQEZAAEBAgIBBgEEAQEJAAMBDQADAQICAQYBBAEBGwABAQICAQYBBAEBGQABAQICAQYBBAEBBwADAQ0AAwECAgEGAQQBAQgAAQEDAgEBCwABAQUCAQYBBAEBCQADAQ0AAwECAgEGAQQBAQcAAwENAAMBAgIBBgEEAQEGAAEBAwIBAQsAAQEFAgEGAQQBAQgAAQEDAgQBBwACAQUCAgQBAQgAAQEDAgEBCwABAQUCAQYBBAEBBgABAQMCAQELAAEBBQIBBgEEAQEGAAEBAwIEAQcAAgEFAgIEAQEJAAMBAgMCBAEBBQABAQUCAgMCAQkAAQEDAgQBBwACAQUCAgQBAQYAAQEDAgQBBwACAQUCAgQBAQcAAwECAwIEAQEFAAEBBQICAwIBDAABAQIDAQYBBAMBAgACAQUCAgMBAQsAAwECAwIEAQEFAAEBBQICAwIBCAADAQIDAgQBAQUAAQEFAgIDAgEKAAEBAgMBBgEEAwECAAIBBQICAwEBDgACAQICAwQCAQICBQMCAQ4AAQECAwEGAQQDAQIAAgEFAgIDAQELAAEBAgMBBgEEAwECAAIBBQICAwEBDAACAQICAwQCAQICBQMCARAAAQECAgIGAQQCAQICBQMBARAAAgECAgMEAgECAgUDAgENAAIBAgIDBAIBAgIFAwIBDgABAQICAgYBBAIBAgIFAwEBEQABAQICAgYBBAIBAgIFAwEBEQABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBEgACAQUDAQYBBAUBEgABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBEAACAQUDAQYBBAUBDAAFAQMAAQEFAwIEAQEBAAwBCgACAQUDAQYBBAUBEQACAQUDAQYBBAUBCgAFAQMAAQEFAwIEAQEBAAwBAgABAQUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQECAAUBAwABAQUDAgQBAQEADAEBAAUBAwABAQUDAgQBAQEADAEBAAUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQEBAAEBBQIBAQEAAgEBBAMGAQQEAQUCAgMFBAEBAQABAQUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQEFAgEBAgABAQEEAwYBBAIBAQABAQUCAgMFBAEBBQIBAQEAAgEBBAMGAQQEAQUCAgMFBAEBAgAFAQEAAQECAgUGBAQMAQIAAQEFAgEBAQACAQEEAwYBBAQBBQICAwUEAQEFAgEBAQACAQEEAwYBBAQBBQICAwUEBgEBAAEBAgIFBgQEDAEJAAEBAgIHBgIEAQEOAAUBAQABAQICBQYEBAwBAQAFAQEAAQECAgUGBAQMAQcAAQECAgcGAgQBARUAAgEDAgIDAQYBBAIBFQABAQICBwYCBAEBEgABAQICBwYCBAEBEwACAQMCAgMBBgEEAgEXAAEBAwICAwEGAQQBARcAAgEDAgIDAQYBBAIBFAACAQMCAgMBBgEEAgEVAAEBAwICAwEGAQQBARUABAEDAgIDAgQFARQAAQEDAgIDAQYBBAEBFgABAQMCAgMBBgEEAQETAAQBAwICAwIEBQEQAAEBBAIDAwQBAgIDBAEBEAAEAQMCAgMCBAUBDwAEAQMCAgMCBAUBDgABAQQCAwMEAQICAwQBAQ0AAwEEAgMDAQECAAEBAgICBgEEAgEOAAEBBAIDAwQBAgIDBAEBDQABAQQCAwMEAQICAwQBAQsAAwEEAgMDAQECAAEBAgICBgEEAgELAAEBAwIBBgEEBQEDAAEBBQICAwEBCwADAQQCAwMBAQIAAQECAgIGAQQCAQoAAwEEAgMDAQECAAEBAgICBgEEAgEJAAEBAwIBBgEEBQEDAAEBBQICAwEBCgABAQMCAgQBAQcAAQEFAgIDAgEJAAEBAwIBBgEEBQEDAAEBBQICAwEBCAABAQMCAQYBBAUBAwABAQUCAgMBAQgAAQEDAgIEAQEHAAEBBQICAwIBCgAFAQkABQECAgIEAQEIAAEBAwICBAEBBwABAQUCAgMCAQcAAQEDAgIEAQEHAAEBBQICAwIBCAAFAQkABQECAgIEAQEbAAEBAgIBBgEEAQEJAAUBCQAFAQICAgQBAQcABQEJAAUBAgICBAEBGQABAQICAQYBBAEBGwABAQICAgQBARsAAQECAgEGAQQBARkAAQECAgEGAQQBARkAAQECAgIEAQEcAAQBHAABAQICAgQBARkAAQECAgIEAQEaAAQBPgAEARsABAHmAA==","codec":"rle-b64/1","groups":["outline","outline","glow","glow","glow","core","core","accent"],"luts":{"original":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}}}};
  const VFX_BANK = INLINED_VFX_BANK && typeof INLINED_VFX_BANK === 'object' && INLINED_VFX_BANK.schemaVersion === 'vfx-bank/1'
    ? INLINED_VFX_BANK
    : null;

  const els = {
    app: document.getElementById('app'),
    canvas: document.getElementById('canvas'),
    title: document.getElementById('app-title'),
    status: document.getElementById('status'),
    auxSwitcher: document.getElementById('aux-switcher'),
    switcherBtn: document.getElementById('rig-switcher-btn'),
    switcherAvatar: document.getElementById('switcher-avatar'),
    switcherLabel: document.getElementById('switcher-label'),
    switcherMenu: document.getElementById('rig-switcher-menu'),
    refresh: document.getElementById('refresh'),
    library: document.getElementById('library'),
    workspaceList: document.getElementById('workspace-list'),
    builtinList: document.getElementById('builtin-list'),
    projectHeading: document.getElementById('project-heading'),
    demoHeading: document.getElementById('demo-heading'),
    stage: document.getElementById('stage'),
    backdropGroup: document.getElementById('backdrop-group'),
    backdropDarkroom: document.getElementById('backdrop-darkroom'),
    backdropPaper: document.getElementById('backdrop-paper'),
    backdropAlpha: document.getElementById('backdrop-alpha'),
    zoomGroup: document.getElementById('zoom-group'),
    zoomOut: document.getElementById('zoom-out'),
    zoomAuto: document.getElementById('zoom-auto'),
    zoomIn: document.getElementById('zoom-in'),
    zoomLabel: document.getElementById('zoom-auto'),
    play: document.getElementById('play'),
    prevFrame: document.getElementById('prev-frame'),
    step: document.getElementById('step'),
    flip: document.getElementById('flip'),
    timeline: document.getElementById('timeline'),
    frameLabel: document.getElementById('frame-label'),
    motionGroup: document.getElementById('motion-group'),
    actionToggle: document.getElementById('action-toggle'),
    actionStatic: document.getElementById('action-static'),
    actionMenu: document.getElementById('action-menu'),
    directionGroup: document.getElementById('direction-group'),
    compass: document.getElementById('compass'),
    paletteGroup: document.getElementById('palette-group'),
    outfitGroup: document.getElementById('outfit-group'),
    outfit: document.getElementById('outfit'),
    weaponToggle: document.getElementById('weapon-toggle'),
    weaponLabel: document.getElementById('weapon-label'),
    headgearToggle: document.getElementById('headgear-toggle'),
    headgearLabel: document.getElementById('headgear-label'),
    vfxToggle: document.getElementById('vfx-toggle'),
    vfxLabel: document.getElementById('vfx-label'),
    headgearReason: document.getElementById('headgear-reason'),
    copilotFooter: document.getElementById('copilot-footer'),
    refineComposerEl: document.getElementById('refine-composer'),
    refineInput: document.getElementById('refine-input'),
    refineSend: document.getElementById('refine-send'),
    refineClose: document.getElementById('refine-close'),
    useInProject: document.getElementById('use-in-project'),
    refineToggle: document.getElementById('refine-toggle'),
    feedbackStatus: document.getElementById('feedback-status'),
    scrim: document.getElementById('overlay-scrim'),
    detailsToggle: document.getElementById('details-toggle'),
    detailsPopoverEl: document.getElementById('details-popover'),
    detailsTitle: document.getElementById('details-title'),
    detailsClose: document.getElementById('details-close'),
    detailsSpecs: document.getElementById('details-specs'),
    detailsShortcuts: document.getElementById('details-shortcuts'),
    codeToggle: document.getElementById('code-toggle'),
    codeDrawerEl: document.getElementById('code-drawer'),
    codeTabs: {
      html: document.getElementById('code-tab-html'),
      js: document.getElementById('code-tab-js'),
      react: document.getElementById('code-tab-react'),
    },
    codeClose: document.getElementById('code-close'),
    codeRelNote: document.getElementById('code-rel-note'),
    codePath: document.getElementById('code-path'),
    codeSnippet: document.getElementById('code-snippet'),
    codeCopy: document.getElementById('code-copy'),
    codeStatus: document.getElementById('code-status'),
  };

  const navLike = typeof navigator !== 'undefined' ? navigator : undefined;
  const i18n = UI.createI18n({ navigatorLike: navLike });
  const t = (key, vars) => i18n.t(key, vars);
  const stageModel = UI.createStageModel({ theme: 'dark' });
  const codeDrawer = UI.createCodeDrawer();
  const detailsPopover = UI.createDetailsPopover();
  const bridge = UI.createBridge({ window: window });
  let player = null;
  let lastFrame = { index: 0, count: 1 };

  const state = {
    rig: null,
    source: null,
    activeEntry: null,
    bytes: null,
    actionName: null,
    directionKey: null,
    lut: 'original',
    outfit: '',
    actionMenuOpen: false,
    switcherMenuOpen: false,
    canMessage: false,
    sending: false,
    hostCapabilities: {},
    displayMode: '',
    layoutMode: 'aux_pane',
    handshakeDone: false,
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
  };

  const thumbRigCache = new Map();
  const thumbCanvases = new Map();
  const thumbQueue = [];
  let thumbPumpRunning = false;

  function currentViewportWidth() {
    if (typeof window.innerWidth === 'number' && Number.isFinite(window.innerWidth) && window.innerWidth > 0) {
      return window.innerWidth;
    }
    const docEl = document && document.documentElement;
    if (docEl && typeof docEl.clientWidth === 'number' && Number.isFinite(docEl.clientWidth) && docEl.clientWidth > 0) {
      return docEl.clientWidth;
    }
    return 0;
  }

  function layoutModeFromContext(context, hostCapabilities) {
    const mode = context && typeof context.displayMode === 'string' ? context.displayMode : '';
    if (mode === 'global' || mode === 'fullscreen') return 'global';
    if (mode === 'pip') return 'aux_pane';
    const width = currentViewportWidth();
    const hasChatMessage = UI.canSendChatMessage(hostCapabilities, 'inline');
    if (mode === 'aux_pane' || mode === 'inline') {
      if (width >= 800 && !hasChatMessage) return 'global';
      return 'aux_pane';
    }
    if (width >= 800) return 'global';
    return 'aux_pane';
  }

  function setStatus(text, isError) {
    els.status.textContent = text || '';
    els.status.classList.toggle('error', Boolean(isError));
    els.status.setAttribute('data-error', isError ? 'true' : 'false');
  }

  function setAttr(el, name, value) {
    if (el && typeof el.setAttribute === 'function') el.setAttribute(name, String(value));
  }

  function clearNode(node) {
    if (node) node.replaceChildren();
  }

  function sendSizeChanged() {
    const rect = els.app && typeof els.app.getBoundingClientRect === 'function'
      ? els.app.getBoundingClientRect()
      : { width: 480, height: 760 };
    const fallbackW = state.layoutMode === 'global' ? 1240 : 480;
    const fallbackH = 760;
    bridge.sendSizeChanged(rect.width || fallbackW, rect.height || fallbackH);
  }

  function currentOutfitId() {
    return player && player.resolvedOutfit ? player.resolvedOutfit() : '';
  }

  function currentWorkspacePath() {
    if (state.activeEntry && state.activeEntry.kind === 'path') return state.activeEntry.path;
    if (state.source && typeof state.source.path === 'string') return state.source.path;
    return undefined;
  }

  function codeInput() {
    const rig = state.rig;
    const safeRigId = rig && rig.id ? UI.sanitizeIdentifier(rig.id, 64) : undefined;
    return {
      rig,
      id: safeRigId,
      action: state.actionName || 'idle',
      direction: state.directionKey || undefined,
      palette: state.lut || 'original',
      outfit: currentOutfitId() || undefined,
      scale: player && Number.isFinite(Number(player.scale)) ? player.scale : 1,
      path: currentWorkspacePath(),
      fileName: state.activeEntry && state.activeEntry.kind === 'path'
        ? String(state.activeEntry.path).split('/').pop()
        : undefined,
      source: state.source,
      rigId: safeRigId || DEFAULT_RIG_ID,
    };
  }

  function refineContext() {
    const rigId = state.rig && state.rig.id ? UI.sanitizeIdentifier(state.rig.id, 80) : DEFAULT_RIG_ID;
    return {
      rigLabel: currentRigTitle(),
      rigId,
      action: state.actionName || 'idle',
      direction: state.directionKey || undefined,
      palette: state.lut || 'original',
      outfit: currentOutfitId() || 'base',
    };
  }

  function useInProjectMessage() {
    const input = codeInput();
    const rigId = UI.sanitizeIdentifier(input.id || input.rigId || DEFAULT_RIG_ID, 64) || DEFAULT_RIG_ID;
    const srcRef = UI.buildRigSourceRef(input);
    const action = UI.sanitizeIdentifier(input.action, 64) || 'idle';
    const dirPart = input.direction ? ' direction=' + UI.sanitizeIdentifier(input.direction, 16) : '';
    const palette = UI.sanitizeIdentifier(input.palette, 64) || 'original';
    const outfit = UI.sanitizeIdentifier(currentOutfitId() || 'none', 64) || 'none';
    const scale = Math.max(1, Math.min(8, Math.round(Number(input.scale) || 1)));
    return 'Use in Project: rigId=' + rigId + ' path=' + srcRef
      + ' action=' + action + dirPart + ' palette=' + palette + ' outfit=' + outfit + ' scale=' + scale
      + ' — embed a <pxs-rig> element with src="' + srcRef + '" or call mountRig(canvas, bundle, options) with these settings.';
  }

  function sendUiMessage(text) {
    return bridge.request('ui/message', UI.buildUserMessagePayload(text));
  }

  function updateChatAvailability() {
    state.layoutMode = layoutModeFromContext({ displayMode: state.displayMode }, state.hostCapabilities);
    const isGlobal = state.layoutMode === 'global';
    els.app.setAttribute('data-mode', state.layoutMode);
    if (els.app.dataset) els.app.dataset.mode = state.layoutMode;
    els.codeToggle.className = isGlobal ? 'pxs-btn pxs-btn-outline header-btn' : 'pxs-btn header-btn';
    els.library.hidden = !isGlobal;
    els.auxSwitcher.hidden = isGlobal;
    els.title.hidden = isGlobal ? false : true;
    els.copilotFooter.hidden = isGlobal;

    state.canMessage = UI.canSendChatMessage(state.hostCapabilities, state.displayMode) && !isGlobal;
    const blocked = !state.canMessage || state.sending;
    els.useInProject.disabled = blocked;
    els.refineToggle.disabled = blocked;
    els.refineSend.disabled = blocked;
    els.refineInput.disabled = !state.canMessage;
    if (isGlobal) {
      if (state.switcherMenuOpen) {
        state.switcherMenuOpen = false;
        renderSwitcherMenu();
      }
      composer.close();
      renderRefine();
    }
  }

  function syncLayoutOnResize() {
    const prevMode = state.layoutMode;
    updateChatAvailability();
    if (state.layoutMode !== prevMode) {
      if (state.rig) applyScale(computeFitScale(state.rig));
      else applyStageMaterial();
      renderLibrary();
    } else {
      applyStageMaterial();
    }
    sendSizeChanged();
  }

  function sentLabel() { return i18n.locale === 'zh-CN' ? '已发送到对话' : 'Sent to chat.'; }
  function sendingLabel() { return i18n.locale === 'zh-CN' ? '发送中…' : 'Sending…'; }
  function failLabel(error) {
    const prefix = i18n.locale === 'zh-CN' ? '发送失败：' : 'Failed to send: ';
    return prefix + (error && error.message ? error.message : String(error || 'unknown error'));
  }

  async function sendPrimaryText(text) {
    if (!state.canMessage || state.sending || !text) return;
    state.sending = true;
    updateChatAvailability();
    els.feedbackStatus.textContent = sendingLabel();
    try {
      await sendUiMessage(text);
      els.feedbackStatus.textContent = sentLabel();
    } catch (error) {
      els.feedbackStatus.textContent = failLabel(error);
    } finally {
      state.sending = false;
      updateChatAvailability();
      sendSizeChanged();
    }
  }

  const composer = UI.createRefineComposer({
    sendMessage: (text) => sendUiMessage(text),
    onStateChange: () => {
      renderRefine();
    },
  });

  async function submitRefine() {
    if (!state.canMessage || state.sending || state.layoutMode !== 'aux_pane') return;
    composer.setText(els.refineInput.value);
    const context = refineContext();
    if (!composer.buildMessage(context)) {
      els.refineInput.setAttribute('aria-invalid', 'true');
      if (typeof els.refineInput.focus === 'function') els.refineInput.focus();
      return;
    }
    els.refineInput.setAttribute('aria-invalid', 'false');
    state.sending = true;
    updateChatAvailability();
    els.feedbackStatus.textContent = sendingLabel();
    try {
      await composer.submit(context);
      els.feedbackStatus.textContent = sentLabel();
    } catch (error) {
      els.feedbackStatus.textContent = failLabel(error);
    } finally {
      state.sending = false;
      updateChatAvailability();
      renderRefine();
      sendSizeChanged();
    }
  }

  function updatePlayLabel() {
    if (!player) return;
    const label = player.playing ? t('pause') : t('play');
    els.play.textContent = label;
    els.play.setAttribute('aria-label', label);
    els.flip.setAttribute('aria-pressed', String(Boolean(player.flipped)));
    els.flip.setAttribute('aria-label', t('flip'));
  }

  function setTimelineActive(index) {
    const children = els.timeline.children || [];
    for (let i = 0; i < children.length; i++) {
      if (children[i] && typeof children[i].setAttribute === 'function') {
        if (i === index) children[i].setAttribute('aria-current', 'step');
        else children[i].removeAttribute('aria-current');
      }
    }
  }

  function onPlayerFrame(index, count) {
    lastFrame = { index, count };
    els.frameLabel.textContent = t('frameOf', { i: index + 1, n: count });
    if (els.timeline.children.length !== count) renderTimeline(count);
    setTimelineActive(index);
    updatePlayLabel();
  }

  function renderTimeline(count) {
    els.timeline.replaceChildren();
    for (let index = 0; index < count; index++) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'timeline-frame';
      button.setAttribute('data-frame-index', String(index));
      const frameLabel = t('frameLabel', { n: index + 1 });
      button.textContent = String(index + 1);
      button.title = frameLabel;
      button.setAttribute('aria-label', frameLabel);
      button.addEventListener('click', () => selectTimelineFrame(index));
      els.timeline.appendChild(button);
    }
    setTimelineActive(lastFrame.index);
  }

  function selectTimelineFrame(index) {
    if (!player) return;
    try {
      player.seekFrame(index);
      els.frameLabel.textContent = t('frameOf', { i: index + 1, n: player.frameCount() });
      setTimelineActive(index);
      updatePlayLabel();
    } catch (error) {
      setStatus('Error: ' + (error && error.message ? error.message : 'decode failed'), true);
    }
  }

  function applyStageMaterial() {
    const baseline = state.rig
      ? UI.computeShoeSoleBaseline(state.rig, {
          actionName: state.actionName,
          directionName: state.directionKey,
          outfitName: player ? player.requestedOutfit : undefined,
          lutName: state.lut,
        })
      : undefined;
    UI.applyStageToElement(els.stage, stageModel.material, baseline);
    const current = stageModel.material;
    const map = [
      [els.backdropDarkroom, 'darkroom', 'bdDarkroom'],
      [els.backdropPaper, 'paper', 'bdPaper'],
      [els.backdropAlpha, 'alpha', 'bdAlpha'],
    ];
    for (const [btn, mat, key] of map) {
      btn.setAttribute('aria-pressed', String(current === mat));
      btn.setAttribute('aria-label', t(key));
      btn.title = t(key);
    }
    els.backdropGroup.setAttribute('aria-label', t('backdrop'));
  }

  function renderActionControl() {
    const motion = UI.buildMotionModel(state.rig, { actionName: state.actionName, locale: i18n.locale });
    if (motion.kind === 'static') {
      els.actionToggle.hidden = true;
      els.actionStatic.hidden = false;
      els.actionStatic.textContent = motion.label;
      state.actionMenuOpen = false;
    } else if (motion.kind === 'menu') {
      els.actionToggle.hidden = false;
      els.actionStatic.hidden = true;
      els.actionToggle.textContent = UI.actionDisplayName(state.actionName || motion.groups[0].items[0].id, i18n.locale);
      els.actionToggle.setAttribute('aria-label', t('switchAction'));
      els.actionToggle.title = t('switchAction');
    } else {
      els.actionToggle.hidden = true;
      els.actionStatic.hidden = true;
      state.actionMenuOpen = false;
    }
    els.motionGroup.hidden = motion.kind === 'hidden';
    renderActionMenu(motion);
  }

  function renderActionMenu(motionModel) {
    const motion = motionModel || UI.buildMotionModel(state.rig, { actionName: state.actionName, locale: i18n.locale });
    const open = state.actionMenuOpen && motion.kind === 'menu';
    els.actionMenu.hidden = !open;
    els.actionToggle.setAttribute('aria-expanded', String(open));
    clearNode(els.actionMenu);
    if (!open || motion.kind !== 'menu') return;
    els.actionMenu.setAttribute('aria-label', t('motion'));
    for (const group of motion.groups) {
      if (motion.grouped) {
        const heading = document.createElement('div');
        heading.className = 'menu-group-label';
        heading.setAttribute('data-group', group.id);
        heading.textContent = group.label;
        els.actionMenu.appendChild(heading);
      }
      for (const item of group.items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'menu-item';
        btn.setAttribute('role', 'option');
        btn.setAttribute('data-action', item.id);
        btn.setAttribute('aria-selected', String(item.id === state.actionName));
        btn.textContent = item.label;
        btn.addEventListener('click', () => {
          state.actionMenuOpen = false;
          applyPlayerChange(() => player.selectAction(item.id));
        });
        els.actionMenu.appendChild(btn);
      }
    }
  }

  function renderDirectionControl() {
    const dirs = player ? player.directions() : [];
    const model = UI.buildCompassModel(dirs, player ? player.directionKey : state.directionKey);
    els.directionGroup.hidden = model.hidden;
    els.compass.setAttribute('aria-label', t('direction'));
    if (model.hidden) {
      clearNode(els.compass);
      return;
    }
    const existing = els.compass.children || [];
    if (existing.length !== model.cells.length) clearNode(els.compass);
    for (let i = 0; i < model.cells.length; i++) {
      const cell = model.cells[i];
      let node = els.compass.children[i] || null;
      if (cell.center || cell.key === null) {
        if (!node || node.tagName !== 'SPAN') {
          const dot = document.createElement('span');
          dot.className = 'pxs-compass-center';
          dot.setAttribute('aria-hidden', 'true');
          if (node) els.compass.replaceChild(dot, node); else els.compass.appendChild(dot);
        }
        continue;
      }
      let btn = node && node.tagName === 'BUTTON' ? node : null;
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pxs-compass-cell';
        btn.setAttribute('translate', 'no');
        const key = cell.key;
        btn.addEventListener('click', () => {
          if (!btn.disabled) applyPlayerChange(() => player.selectDirection(key));
        });
        if (node) els.compass.replaceChild(btn, node); else els.compass.appendChild(btn);
      }
      btn.setAttribute('data-dir', cell.key);
      btn.textContent = cell.key;
      btn.disabled = cell.disabled;
      btn.setAttribute('aria-pressed', String(cell.available && player && cell.key === player.directionKey));
      btn.setAttribute('aria-label', cell.available ? t('direction') + ' ' + cell.key : cell.key);
    }
  }

  function renderPalette() {
    if (!state.rig) return;
    const keys = UI.availablePaletteKeys(state.rig);
    els.paletteGroup.setAttribute('aria-label', t('palette'));
    const existing = els.paletteGroup.children || [];
    const reusable = existing.length === keys.length && keys.every((key, i) => existing[i].dataset && existing[i].dataset.palette === key);
    if (!reusable) clearNode(els.paletteGroup);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const label = UI.paletteDisplayName(key, i18n.locale);
      let btn = reusable ? existing[i] : null;
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pxs-pill palette-btn';
        btn.id = 'palette-btn-' + key;
        btn.setAttribute('data-palette', key);
        btn.addEventListener('click', () => applyPlayerChange(() => player.selectLut(key)));
        els.paletteGroup.appendChild(btn);
      }
      btn.setAttribute('aria-pressed', String(state.lut === key));
      btn.setAttribute('aria-label', t('palette') + ': ' + label);
      btn.title = label;
      const dotsWrap = document.createElement('span');
      dotsWrap.className = 'pxs-swatch-dots';
      dotsWrap.setAttribute('aria-hidden', 'true');
      const swatches = UI.extractPaletteSwatches(state.rig, {
        actionName: state.actionName,
        directionName: state.directionKey,
        outfitName: player ? player.requestedOutfit : undefined,
        lutName: key,
      });
      for (const rgb of swatches) {
        const dot = document.createElement('i');
        dot.style.background = UI.rgbToCss(rgb);
        dot.setAttribute('data-rgb', rgb.join(','));
        dotsWrap.appendChild(dot);
      }
      btn.replaceChildren(dotsWrap);
    }
  }

  function syncOutfitOptions() {
    const gate = UI.buildOutfitGate(state.rig, { outfitName: state.outfit || undefined, locale: i18n.locale });
    els.outfitGroup.hidden = !gate.visible;
    els.outfit.disabled = false;
    els.outfit.setAttribute('aria-label', t('outfit'));
    clearNode(els.outfit);
    if (!gate.visible) return;
    for (const choice of gate.options) {
      const option = document.createElement('option');
      option.value = choice.id === '' ? 'base' : choice.id;
      option.textContent = choice.label;
      els.outfit.appendChild(option);
    }
    const resolved = player ? player.resolvedOutfit() : '';
    const selected = state.outfit === 'base'
      ? 'base'
      : (state.outfit && gate.options.some((o) => o.id === state.outfit) ? state.outfit : (resolved || 'base'));
    state.outfit = selected;
    els.outfit.value = selected;
  }

  function renderLayerToggles() {
    const gating = UI.buildCapabilityGating(state.rig, {
      actionName: state.actionName,
      directionName: state.directionKey,
      outfitName: state.outfit || undefined,
      locale: i18n.locale,
    });
    els.weaponLabel.textContent = t('weapon');
    els.headgearLabel.textContent = t('headgear');
    els.vfxLabel.textContent = t('vfx');

    els.weaponToggle.hidden = !gating.weapon.visible;
    els.weaponToggle.disabled = false;
    els.weaponToggle.setAttribute('aria-pressed', String(Boolean(player && player.showWeapon)));
    els.weaponToggle.setAttribute('aria-label', t('weapon'));
    els.weaponToggle.title = t('weapon');

    if (gating.headgear.forceOff && player && player.showHeadgear) player.setShowHeadgear(false);
    els.headgearToggle.hidden = !gating.headgear.visible;
    els.headgearToggle.disabled = gating.headgear.disabled;
    els.headgearToggle.setAttribute('aria-pressed', String(Boolean(player && player.showHeadgear) && !gating.headgear.forceOff));
    els.headgearToggle.setAttribute('aria-label', t('headgear'));
    els.headgearToggle.title = gating.headgear.tip || t('headgear');
    els.headgearReason.hidden = !gating.headgear.disabled;
    els.headgearReason.textContent = gating.headgear.disabled ? gating.headgear.reasonText : '';

    els.vfxToggle.hidden = !gating.vfx.visible;
    els.vfxToggle.disabled = false;
    els.vfxToggle.setAttribute('aria-pressed', String(Boolean(player && player.showVfx)));
    els.vfxToggle.setAttribute('aria-label', t('vfx'));
    els.vfxToggle.title = gating.vfx.tip;
  }

  function renderCode() {
    const tabs = codeDrawer.tabs(i18n.locale);
    for (const tab of tabs) {
      const btn = els.codeTabs[tab.id];
      if (!btn) continue;
      btn.textContent = tab.label;
      btn.setAttribute('aria-selected', String(tab.active));
    }
    els.codeCopy.textContent = t('copy');
    const input = codeInput();
    els.codeRelNote.textContent = UI.isBuiltinRigSource(input) ? t('builtinCodeNote') : t('relPathNote');
    if (!state.rig) return;
    const snippets = codeDrawer.snippets(input);
    els.codePath.textContent = snippets.src;
    els.codeSnippet.textContent = snippets[codeDrawer.activeTab];
  }

  function renderDetails() {
    els.detailsTitle.textContent = t('details');
    clearNode(els.detailsSpecs);
    clearNode(els.detailsShortcuts);
    if (!state.rig) return;
    const specs = UI.buildDetailsSpecs({
      rig: state.rig,
      source: state.source,
      path: currentWorkspacePath(),
      bytes: state.bytes,
      locale: i18n.locale,
    });
    for (const spec of specs) {
      const item = document.createElement('div');
      item.className = 'spec-item';
      item.setAttribute('data-spec', spec.key);
      const dt = document.createElement('dt');
      dt.className = 'spec-key';
      dt.textContent = spec.label;
      const dd = document.createElement('dd');
      dd.className = 'spec-val';
      dd.textContent = spec.value;
      UI.markUntranslated(dd);
      item.appendChild(dt);
      item.appendChild(dd);
      els.detailsSpecs.appendChild(item);
    }
    const title = document.createElement('div');
    title.className = 'shortcuts-title';
    title.textContent = t('shortcutsTitle');
    els.detailsShortcuts.appendChild(title);
    for (const hint of UI.buildShortcutHints(i18n.locale)) {
      const row = document.createElement('div');
      row.className = 'shortcut-row';
      const keys = document.createElement('span');
      keys.className = 'kbd';
      keys.textContent = hint.keys.join(' ');
      UI.markUntranslated(keys);
      const label = document.createElement('span');
      label.textContent = hint.label;
      row.appendChild(keys);
      row.appendChild(label);
      els.detailsShortcuts.appendChild(row);
    }
  }

  function renderOverlays() {
    const modalOpen = detailsPopover.isOpen || codeDrawer.isOpen;
    els.scrim.hidden = !modalOpen;
    els.detailsPopoverEl.hidden = !detailsPopover.isOpen;
    els.detailsToggle.setAttribute('aria-expanded', String(detailsPopover.isOpen));
    els.codeDrawerEl.hidden = !codeDrawer.isOpen;
    els.codeToggle.setAttribute('aria-expanded', String(codeDrawer.isOpen));
    if (detailsPopover.isOpen) renderDetails();
    if (codeDrawer.isOpen) renderCode();
  }

  function closeMenus() {
    state.actionMenuOpen = false;
    state.switcherMenuOpen = false;
    renderActionMenu();
    els.switcherMenu.hidden = true;
    els.switcherBtn.setAttribute('aria-expanded', 'false');
  }

  function closeFloatingPanels() {
    detailsPopover.close();
    codeDrawer.close();
    closeMenus();
    renderOverlays();
  }

  function renderRefine() {
    els.refineComposerEl.hidden = !composer.isOpen || state.layoutMode !== 'aux_pane';
    els.refineToggle.setAttribute('aria-expanded', String(composer.isOpen && state.layoutMode === 'aux_pane'));
    els.refineInput.placeholder = t('refinePlaceholder');
    els.refineInput.setAttribute('aria-label', t('refinePlaceholder'));
    els.refineSend.textContent = t('send');
    els.refineClose.setAttribute('aria-label', t('close'));
    for (const chip of composer.chips(i18n.locale)) {
      const btn = document.getElementById('refine-tag-' + chip.id);
      if (!btn) continue;
      btn.textContent = chip.label;
      btn.setAttribute('aria-pressed', String(chip.selected));
    }
    if (els.refineInput.value !== composer.text) els.refineInput.value = composer.text;
  }

  function renderText() {
    document.documentElement.lang = i18n.locale;
    els.detailsToggle.textContent = 'ⓘ ' + t('details');
    els.detailsToggle.setAttribute('aria-label', t('details'));
    els.codeToggle.textContent = t('getCode');
    els.codeToggle.setAttribute('aria-label', t('getCode'));
    els.refresh.setAttribute('aria-label', t('refresh'));
    els.refresh.title = t('refresh');
    els.library.setAttribute('aria-label', t('library'));
    els.projectHeading.textContent = t('yourProject');
    els.demoHeading.textContent = t('starterDemos');
    els.switcherBtn.setAttribute('aria-label', t('switchChar'));
    els.useInProject.textContent = t('useInProject');
    els.refineToggle.textContent = t('refine');
    els.timeline.setAttribute('aria-label', t('timelineLabel'));
    els.prevFrame.setAttribute('aria-label', t('prevFrame'));
    els.prevFrame.title = t('prevFrame');
    els.step.setAttribute('aria-label', t('nextFrame'));
    els.step.title = t('nextFrame');
    els.flip.setAttribute('title', t('flip'));
    els.zoomOut.setAttribute('aria-label', t('zoomOut'));
    els.zoomOut.title = t('zoomOut');
    els.zoomIn.setAttribute('aria-label', t('zoomIn'));
    els.zoomIn.title = t('zoomIn');
    els.zoomAuto.setAttribute('aria-label', t('zoomAuto'));
    els.zoomAuto.title = t('zoomAuto');
    applyStageMaterial();
    renderLibrary();
    if (state.rig) {
      renderActionControl();
      renderDirectionControl();
      renderPalette();
      syncOutfitOptions();
      renderLayerToggles();
      updatePlayLabel();
      renderTimelineIfNeeded();
    }
    updateChatAvailability();
    renderRefine();
    renderCode();
    if (detailsPopover.isOpen) renderDetails();
    renderOverlays();
  }

  function renderTimelineIfNeeded() {
    if (!player) return;
    if (els.timeline.children.length !== player.frameCount()) renderTimeline(player.frameCount());
    else {
      for (let index = 0; index < els.timeline.children.length; index++) {
        const frameLabel = t('frameLabel', { n: index + 1 });
        els.timeline.children[index].setAttribute('aria-label', frameLabel);
        els.timeline.children[index].title = frameLabel;
      }
    }
    setTimelineActive(player.currentFrameIndex());
    els.frameLabel.textContent = t('frameOf', { i: player.currentFrameIndex() + 1, n: player.frameCount() });
  }

  function syncFromPlayer() {
    if (!player) return;
    state.actionName = player.actionName;
    state.directionKey = player.directionKey;
    state.lut = player.lut;
  }

  function refreshAfterPlayerChange() {
    syncFromPlayer();
    renderActionControl();
    renderDirectionControl();
    renderPalette();
    syncOutfitOptions();
    renderLayerToggles();
    applyStageMaterial();
    updatePlayLabel();
    renderTimelineIfNeeded();
    renderCode();
    if (detailsPopover.isOpen) renderDetails();
  }

  function applyPlayerChange(fn) {
    if (!player) return;
    try {
      fn();
      refreshAfterPlayerChange();
    } catch (error) {
      setStatus('Error: ' + (error && error.message ? error.message : 'decode failed'), true);
    }
  }

  function computeFitScale(rig) {
    try {
      const vp = UI.computeViewport(rig);
      const rect = els.stage && typeof els.stage.getBoundingClientRect === 'function'
        ? els.stage.getBoundingClientRect()
        : { width: 0, height: 0 };
      const stageW = rect.width && rect.width > 120 ? rect.width : (state.layoutMode === 'global' ? 1036 : 478);
      const stageH = rect.height && rect.height > 120 ? rect.height : 520;
      const byW = Math.floor((stageW - 64) / Math.max(1, vp.viewportW));
      const byH = Math.floor((stageH * 0.68) / Math.max(1, vp.viewportH));
      return Math.max(1, Math.min(8, Math.min(byW, byH) || 1));
    } catch {
      return 2;
    }
  }


  function applyScale(scale) {
    if (!player) return;
    player.setScale(scale);
    els.zoomLabel.textContent = String(player.scale) + '×';
    applyStageMaterial();
    renderCode();
  }

  function paintThumbCanvas(canvasEl, rig, size) {
    if (!canvasEl || !rig || typeof canvasEl.getContext !== 'function') return false;
    const targetSize = size || canvasEl.width || 32;
    const off = UI.renderRigThumbnailCanvas(rig, { size: 32 });
    if (!off) return false;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return false;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, targetSize, targetSize);
    ctx.drawImage(off, 0, 0, targetSize, targetSize);
    canvasEl.setAttribute('data-thumb-rendered', 'true');
    return true;
  }

  function registerThumbCanvas(key, canvasEl) {
    const list = thumbCanvases.get(key) || [];
    list.push(canvasEl);
    thumbCanvases.set(key, list);
    if (thumbRigCache.has(key)) paintThumbCanvas(canvasEl, thumbRigCache.get(key), 32);
  }

  function queueThumbLoads() {
    const all = [...state.workspaceRigs, ...state.builtinRigs];
    for (const entry of all) {
      if (thumbRigCache.has(entry.key) || thumbQueue.includes(entry.key)) continue;
      thumbQueue.push(entry.key);
    }
    if (!thumbPumpRunning && thumbQueue.length > 0) pumpThumbQueue();
  }

  async function pumpThumbQueue() {
    if (thumbPumpRunning) return;
    thumbPumpRunning = true;
    try {
      while (thumbQueue.length > 0) {
        const key = thumbQueue.shift();
        if (!key || thumbRigCache.has(key)) continue;
        const entry = [...state.workspaceRigs, ...state.builtinRigs].find((item) => item.key === key);
        if (!entry) continue;
        const args = entry.kind === 'builtin' ? { rigId: entry.id } : { path: entry.path };
        try {
          const result = await bridge.request('tools/call', { name: 'pxs_read_rig', arguments: args });
          const rig = result && !result.isError && result.structuredContent ? result.structuredContent.rig : null;
          if (rig && typeof rig === 'object' && rig.schemaVersion === 'pxs-rig-character/1') {
            thumbRigCache.set(key, rig);
            for (const canvasEl of thumbCanvases.get(key) || []) paintThumbCanvas(canvasEl, rig, 32);
          }
        } catch {
        }
      }
    } finally {
      thumbPumpRunning = false;
    }
  }

  function paintCurrentAvatar() {
    const rigForThumb = state.rig || (state.activeEntry && thumbRigCache.get(state.activeEntry.key)) || null;
    if (rigForThumb) paintThumbCanvas(els.switcherAvatar, rigForThumb, 24);
  }

  function allEntries() {
    return [...state.workspaceRigs, ...state.builtinRigs];
  }

  function entryDisplayLabel(entry) {
    return UI.rigDisplayTitle({
      entryLabel: entry.label,
      entryPath: entry.kind === 'path' ? entry.path : undefined,
      rigId: entry.kind === 'path' ? undefined : entry.id,
      fallback: 'PXS Rig',
    });
  }

  function currentRigTitle() {
    if (!state.rig) return 'PXS Studio';
    return UI.rigDisplayTitle({
      source: state.source,
      entryLabel: state.activeEntry ? state.activeEntry.label : undefined,
      entryPath: state.activeEntry && state.activeEntry.path ? state.activeEntry.path : undefined,
      rigId: state.rig.id,
      fallback: 'PXS Studio',
    });
  }

  function buildEntryButton(entry, extraClass) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = extraClass || 'rig-item';
    btn.setAttribute('data-rig-key', entry.key);
    btn.setAttribute('aria-selected', String(state.selectedKey === entry.key));
    btn.title = entry.kind === 'path' ? entry.path : entry.id;
    const thumb = document.createElement('canvas');
    thumb.className = 'rig-thumb';
    thumb.width = 32;
    thumb.height = 32;
    thumb.setAttribute('width', '32');
    thumb.setAttribute('height', '32');
    thumb.setAttribute('aria-hidden', 'true');
    registerThumbCanvas(entry.key, thumb);
    btn.appendChild(thumb);
    const name = document.createElement('span');
    name.className = 'rig-item-name pxs-truncate';
    name.textContent = entryDisplayLabel(entry);
    UI.markUntranslated(name);
    btn.appendChild(name);
    btn.addEventListener('click', () => selectEntry(entry));
    return btn;
  }

  function renderListInto(container, items, emptyLabel) {
    container.replaceChildren();
    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'lib-empty';
      empty.textContent = emptyLabel;
      container.appendChild(empty);
      return;
    }
    for (const item of items) container.appendChild(buildEntryButton(item, 'rig-item'));
  }

  function renderSwitcherMenu() {
    els.switcherMenu.hidden = !state.switcherMenuOpen || state.layoutMode !== 'aux_pane';
    els.switcherBtn.setAttribute('aria-expanded', String(state.switcherMenuOpen && state.layoutMode === 'aux_pane'));
    clearNode(els.switcherMenu);
    if (els.switcherMenu.hidden) return;
    els.switcherMenu.setAttribute('aria-label', t('switchChar'));
    const groups = [
      { label: t('yourProject'), items: state.workspaceRigs },
      { label: t('starterDemos'), items: state.builtinRigs },
    ];
    for (const group of groups) {
      const heading = document.createElement('div');
      heading.className = 'menu-group-label';
      heading.textContent = group.label;
      els.switcherMenu.appendChild(heading);
      for (const item of group.items) {
        els.switcherMenu.appendChild(buildEntryButton(item, 'menu-item switcher-item'));
      }
    }
  }

  function renderLibrary() {
    thumbCanvases.clear();
    renderListInto(els.workspaceList, state.workspaceRigs, t('emptyTitle'));
    renderListInto(els.builtinList, state.builtinRigs, i18n.locale === 'zh-CN' ? '暂无内置示例' : 'No demo rigs found.');
    const label = state.rig ? currentRigTitle() : (state.activeEntry ? entryDisplayLabel(state.activeEntry) : 'PXS Studio');
    els.switcherLabel.textContent = label;
    els.switcherLabel.setAttribute('title', label);
    paintCurrentAvatar();
    renderSwitcherMenu();
    queueThumbLoads();
  }

  function normalizeBuiltin(raw) {
    if (!Array.isArray(raw)) return null;
    const out = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      if (typeof item.id !== 'string' || item.id.length === 0) continue;
      out.push({
        kind: 'builtin',
        id: item.id,
        label: typeof item.label === 'string' && item.label.length > 0 ? item.label : item.id,
        default: item.default === true,
        key: 'builtin:' + item.id,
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
      const baseName = item.path.split('/').pop() || item.path;
      out.push({
        kind: 'path',
        id: typeof item.id === 'string' && item.id.length > 0 ? item.id : item.path,
        path: item.path,
        label: UI.rigDisplayTitle({
          entryLabel: typeof item.label === 'string' ? item.label : undefined,
          entryPath: item.path,
          fallback: baseName,
        }),
        key: 'path:' + item.path,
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
      const baseName = state.focusPath.split('/').pop() || state.focusPath;
      const label = UI.rigDisplayTitle({ entryPath: state.focusPath, fallback: baseName });
      state.workspaceRigs = [{ kind: 'path', id: state.focusPath, path: state.focusPath, label, key: 'path:' + state.focusPath }, ...state.workspaceRigs];
    }
    renderLibrary();
    pickSelection();
  }

  function pickSelection() {
    if (state.focusPath) {
      const focusedKey = 'path:' + state.focusPath;
      if (state.selectedKey !== focusedKey || (!state.loading && !state.rig)) {
        const entry = state.workspaceRigs.find((rig) => rig.path === state.focusPath);
        if (entry) {
          selectEntry(entry);
          return;
        }
      }
    }
    if (state.selectedKey && (state.loading || state.rig)) return;
    if (state.builtinRigs.length > 0) {
      const preferred = state.builtinRigs.find((rig) => rig.default)
        || state.builtinRigs.find((rig) => rig.id === DEFAULT_RIG_ID)
        || state.builtinRigs[0];
      selectEntry(preferred);
    } else if (state.workspaceRigs.length > 0) {
      selectEntry(state.workspaceRigs[0]);
    }
  }

  function selectEntry(entry) {
    if (!entry) return;
    if (state.selectedKey === entry.key && (state.loading || state.rig)) return;
    state.selectedKey = entry.key;
    state.activeEntry = entry;
    state.switcherMenuOpen = false;
    renderLibrary();
    loadRig(entry);
  }

  function renderRig(rig, source, entry) {
    state.rig = rig;
    state.source = source || null;
    state.activeEntry = entry || state.activeEntry;
    state.outfit = '';
    state.actionMenuOpen = false;
    state.switcherMenuOpen = false;
    try {
      state.bytes = new TextEncoder().encode(JSON.stringify(rig)).length;
    } catch {
      state.bytes = null;
    }
    const actions = rig.actions && typeof rig.actions === 'object' ? Object.keys(rig.actions) : [];
    if (actions.length === 0) {
      if (player) {
        player.pause();
        player.stop();
        player = null;
      }
      state.loading = false;
      state.rig = null;
      setStatus('Error: rig has no actions', true);
      sendSizeChanged();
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
      } else {
        player.stop();
      }
      player.vfxBank = VFX_BANK;
      player.showWeapon = false;
      player.showHeadgear = false;
      player.showVfx = false;
      player.flipped = false;
      player.setRig(rig, { lutName: 'original' });
      applyScale(computeFitScale(rig));
    } catch (error) {
      if (player) {
        player.stop();
        player = null;
      }
      state.loading = false;
      state.rig = null;
      setStatus('Error: ' + (error && error.message ? error.message : 'decode failed'), true);
      return;
    }
    state.loading = false;
    syncFromPlayer();
    const titleText = currentRigTitle();
    els.title.textContent = titleText;
    els.title.setAttribute('title', titleText);
    els.switcherLabel.setAttribute('title', titleText);
    setStatus(state.dirError ? dirErrorText(state.dirError) : '', Boolean(state.dirError));
    renderLibrary();
    renderActionControl();
    renderDirectionControl();
    renderPalette();
    syncOutfitOptions();
    renderLayerToggles();
    applyStageMaterial();
    renderTimeline(player.frameCount());
    setTimelineActive(player.currentFrameIndex());
    els.frameLabel.textContent = t('frameOf', { i: player.currentFrameIndex() + 1, n: player.frameCount() });
    updatePlayLabel();
    renderRefine();
    renderCode();
    renderOverlays();
    updateChatAvailability();
    player.play();
    updatePlayLabel();
    sendSizeChanged();
  }

  async function loadRig(entry) {
    const token = ++state.loadToken;
    state.loading = true;
    setStatus(i18n.locale === 'zh-CN' ? '载入角色…' : 'Loading rig…', false);
    const args = entry.kind === 'builtin' ? { rigId: entry.id } : { path: entry.path };
    try {
      const result = await bridge.request('tools/call', { name: 'pxs_read_rig', arguments: args });
      if (token !== state.loadToken) return;
      if (!result || result.isError) {
        const text = result && result.content && result.content[0] && typeof result.content[0].text === 'string'
          ? result.content[0].text
          : 'pxs_read_rig failed';
        throw new Error(text);
      }
      const rig = result.structuredContent && result.structuredContent.rig ? result.structuredContent.rig : null;
      if (!rig || typeof rig !== 'object' || rig.schemaVersion !== 'pxs-rig-character/1') {
        throw new Error('Invalid rig payload');
      }
      renderRig(rig, result.structuredContent && result.structuredContent.source ? result.structuredContent.source : null, entry);
    } catch (error) {
      if (token !== state.loadToken) return;
      state.loading = false;
      state.rig = null;
      if (player) {
        player.pause();
        player.stop();
        player = null;
      }
      setStatus('Error: ' + (error && error.message ? error.message : 'failed to load rig'), true);
    }
  }

  function dirErrorText(message) {
    if (i18n.locale === 'zh-CN') return '目录扫描失败：' + message + '，已显示内置示例';
    return 'Directory scan error: ' + message + ' — showing built-in demo rigs';
  }

  async function refreshListings(force) {
    if (state.listRequested && !force) return;
    state.listRequested = true;
    try {
      const args = {};
      if (state.dir) args.dir = state.dir;
      let result = await bridge.request('tools/call', { name: 'pxs_list_rigs', arguments: args });
      let dirError = null;
      if (result && result.isError && args.dir) {
        dirError = result.content && result.content[0] && typeof result.content[0].text === 'string'
          ? result.content[0].text
          : 'directory scan failed';
        result = await bridge.request('tools/call', { name: 'pxs_list_rigs', arguments: {} });
      }
      if (!result || result.isError) return;
      state.dirError = dirError;
      if (dirError) setStatus(dirErrorText(dirError), true);
      else if (!state.loading) setStatus('', false);
      const sc = result.structuredContent && typeof result.structuredContent === 'object' ? result.structuredContent : {};
      applyListings(sc.builtinRigs, sc.workspaceRigs);
    } catch {
    }
  }

  function applyHostContext(context) {
    if (!context || typeof context !== 'object') return;
    if (context.theme === 'dark' || context.theme === 'light') {
      document.documentElement.dataset.theme = context.theme;
      document.documentElement.setAttribute('data-theme', context.theme);
      stageModel.setTheme(context.theme);
    }
    const styles = context.styles;
    const variables = styles && styles.variables && typeof styles.variables === 'object' ? styles.variables : null;
    if (variables) {
      for (const key of Object.keys(variables)) {
        if (key.indexOf('--') === 0) document.documentElement.style.setProperty(key, String(variables[key]));
      }
    }
    if (typeof context.displayMode === 'string') state.displayMode = context.displayMode;
    i18n.applyHostContext(context, navLike);
    renderText();
    applyStageMaterial();
  }

  function onToolInput(params) {
    const args = params && params.arguments && typeof params.arguments === 'object' ? params.arguments : {};
    if (typeof args.dir === 'string' && args.dir.length > 0) state.dir = args.dir;
    if (typeof args.path === 'string' && args.path.length > 0) state.focusPath = args.path;
    if (state.handshakeDone) applyListings(state.builtinRigs, state.workspaceRigs);
  }

  function onToolResult(params) {
    const sc = params && params.structuredContent && typeof params.structuredContent === 'object' ? params.structuredContent : null;
    if (!sc) return;
    if (typeof sc.dir === 'string' && sc.dir.length > 0) state.dir = sc.dir;
    if (typeof sc.path === 'string' && sc.path.length > 0) state.focusPath = sc.path;
    if (sc.focus && typeof sc.focus === 'object' && typeof sc.focus.path === 'string') state.focusPath = sc.focus.path;
    applyListings(sc.builtinRigs, sc.workspaceRigs);
  }

  els.detailsToggle.addEventListener('click', () => {
    detailsPopover.toggle();
    if (detailsPopover.isOpen) {
      codeDrawer.close();
      closeMenus();
    }
    renderOverlays();
  });
  els.detailsClose.addEventListener('click', () => { detailsPopover.close(); renderOverlays(); });
  els.codeToggle.addEventListener('click', () => {
    codeDrawer.toggle();
    if (codeDrawer.isOpen) {
      detailsPopover.close();
      closeMenus();
      els.codeStatus.textContent = '';
    }
    renderOverlays();
  });
  els.codeClose.addEventListener('click', () => { codeDrawer.close(); renderOverlays(); });
  els.scrim.addEventListener('click', () => {
    closeFloatingPanels();
    if (composer.isOpen) composer.close();
    renderRefine();
  });
  for (const tabId of ['html', 'js', 'react']) {
    els.codeTabs[tabId].addEventListener('click', () => {
      codeDrawer.setTab(tabId);
      els.codeStatus.textContent = '';
      renderCode();
    });
  }
  els.codeCopy.addEventListener('click', async () => {
    if (!state.rig) return;
    try {
      await codeDrawer.copy(codeInput());
      els.codeCopy.textContent = t('copied');
      els.codeStatus.textContent = '';
    } catch (error) {
      els.codeStatus.textContent = error && error.message ? error.message : String(error);
    }
  });

  els.switcherBtn.addEventListener('click', () => {
    state.switcherMenuOpen = !state.switcherMenuOpen;
    if (state.switcherMenuOpen) {
      state.actionMenuOpen = false;
      renderActionMenu();
    }
    renderSwitcherMenu();
  });
  els.actionToggle.addEventListener('click', () => {
    state.actionMenuOpen = !state.actionMenuOpen;
    if (state.actionMenuOpen) {
      state.switcherMenuOpen = false;
      renderSwitcherMenu();
    }
    renderActionMenu();
  });
  els.outfit.addEventListener('change', () => {
    if (!player) return;
    const value = els.outfit.value === 'base' || els.outfit.value === '' ? 'base' : els.outfit.value;
    state.outfit = value;
    applyPlayerChange(() => player.selectOutfit(value));
  });

  els.weaponToggle.addEventListener('click', () => {
    if (!player || els.weaponToggle.disabled || els.weaponToggle.hidden) return;
    player.setShowWeapon(!player.showWeapon);
    renderLayerToggles();
    renderCode();
  });
  els.headgearToggle.addEventListener('click', () => {
    if (!player || els.headgearToggle.disabled || els.headgearToggle.hidden) return;
    player.setShowHeadgear(!player.showHeadgear);
    renderLayerToggles();
    renderCode();
  });
  els.vfxToggle.addEventListener('click', () => {
    if (!player || els.vfxToggle.disabled || els.vfxToggle.hidden) return;
    player.setShowVfx(!player.showVfx);
    renderLayerToggles();
  });

  els.backdropDarkroom.addEventListener('click', () => { stageModel.setMaterial('darkroom'); applyStageMaterial(); });
  els.backdropPaper.addEventListener('click', () => { stageModel.setMaterial('paper'); applyStageMaterial(); });
  els.backdropAlpha.addEventListener('click', () => { stageModel.setMaterial('alpha'); applyStageMaterial(); });
  els.zoomOut.addEventListener('click', () => applyScale(Math.max(1, (player ? player.scale : 2) - 1)));
  els.zoomIn.addEventListener('click', () => applyScale(Math.min(8, (player ? player.scale : 2) + 1)));
  els.zoomAuto.addEventListener('click', () => { if (state.rig) applyScale(computeFitScale(state.rig)); });

  els.play.addEventListener('click', () => { if (!player) return; player.toggle(); updatePlayLabel(); });
  els.prevFrame.addEventListener('click', () => { if (!player) return; applyPlayerChange(() => player.stepFrame(-1)); });
  els.step.addEventListener('click', () => { if (!player) return; applyPlayerChange(() => player.stepFrame(1)); });
  els.flip.addEventListener('click', () => { if (!player) return; player.toggleFlip(); updatePlayLabel(); });
  els.refresh.addEventListener('click', () => { refreshListings(true); });

  els.useInProject.addEventListener('click', () => {
    if (!state.canMessage || state.sending || !state.rig || state.layoutMode !== 'aux_pane') return;
    sendPrimaryText(useInProjectMessage());
  });
  els.refineToggle.addEventListener('click', () => {
    if (!state.canMessage || state.layoutMode !== 'aux_pane') return;
    composer.toggle();
    renderRefine();
    sendSizeChanged();
    if (composer.isOpen && typeof els.refineInput.focus === 'function') els.refineInput.focus();
  });
  els.refineClose.addEventListener('click', () => { composer.close(); renderRefine(); });
  els.refineSend.addEventListener('click', () => { submitRefine(); });
  els.refineInput.addEventListener('input', () => {
    composer.setText(els.refineInput.value);
    els.refineInput.setAttribute('aria-invalid', 'false');
  });
  els.refineInput.addEventListener('keydown', (event) => {
    if (event && event.key === 'Enter') {
      if (typeof event.preventDefault === 'function') event.preventDefault();
      submitRefine();
    }
  });

  for (const tagId of ['silhouette', 'motion', 'colors', 'outfit']) {
    const btn = document.getElementById('refine-tag-' + tagId);
    if (btn) btn.addEventListener('click', () => composer.toggleTag(tagId));
  }

  window.addEventListener('keydown', (event) => {
    const action = UI.resolveShortcutAction(event);
    if (!action) return;
    if (action === 'close') {
      if (detailsPopover.isOpen || codeDrawer.isOpen) closeFloatingPanels();
      else if (state.actionMenuOpen || state.switcherMenuOpen) closeMenus();
      else if (composer.isOpen) { composer.close(); renderRefine(); }
      renderOverlays();
      return;
    }
    if (!player) return;
    if (action === 'play-pause') {
      if (typeof event.preventDefault === 'function') event.preventDefault();
      player.toggle();
      updatePlayLabel();
    } else if (action === 'step-prev') {
      if (typeof event.preventDefault === 'function') event.preventDefault();
      applyPlayerChange(() => player.stepFrame(-1));
    } else if (action === 'step-next') {
      if (typeof event.preventDefault === 'function') event.preventDefault();
      applyPlayerChange(() => player.stepFrame(1));
    } else if (action === 'flip') {
      player.toggleFlip();
      updatePlayLabel();
    } else if (action === 'backdrop') {
      stageModel.cycle();
      applyStageMaterial();
    }
  });

  bridge.on('ui/notifications/tool-input', (params) => onToolInput(params));
  bridge.on('ui/notifications/tool-result', (params) => onToolResult(params));
  bridge.onHostContextChanged((context) => applyHostContext(context));
  i18n.subscribe(() => renderText());

  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(() => {
      syncLayoutOnResize();
    });
    observer.observe(els.stage);
  }
  window.addEventListener('resize', () => {
    syncLayoutOnResize();
  });

  applyStageMaterial();
  renderText();
  updateChatAvailability();
  sendSizeChanged();

  const appInfo = { name: 'pxs-studio', version: __PXS_VERSION__ };
  bridge.initialize(appInfo.name, appInfo.version).then((result) => {
    state.hostCapabilities = bridge.hostCapabilities || (result && result.hostCapabilities) || {};
    applyHostContext(bridge.hostContext || {});
    state.handshakeDone = true;
    state.ready = true;
    sendSizeChanged();
    refreshListings(false);
  }).catch((error) => {
    setStatus('Host bridge unavailable: ' + (error && error.message ? error.message : 'unknown error'), true);
  });

  setTimeout(() => {
    if (state.handshakeDone && !state.rig && !state.loading && state.builtinRigs.length === 0 && state.workspaceRigs.length === 0) {
      selectEntry({ kind: 'builtin', id: DEFAULT_RIG_ID, label: DEFAULT_RIG_ID, default: true, key: 'builtin:' + DEFAULT_RIG_ID });
    }
  }, 1500);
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
    description: "Inline PXS-Rig preview card with live Canvas 2D playback, action/direction/palette controls, and chat feedback.",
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
var BUILTIN_RIG_REF_PREFIX = "builtin:";
function parseBuiltinRigRef(value) {
  if (typeof value !== "string" || !value.startsWith(BUILTIN_RIG_REF_PREFIX)) return null;
  const id = value.slice(BUILTIN_RIG_REF_PREFIX.length).trim();
  if (!id || /[\\/]/.test(id) || /[\u0000-\u001f\u007f]/.test(id)) return null;
  return id;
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
  if (hasPath && rawPath.startsWith(BUILTIN_RIG_REF_PREFIX) || hasRigId && rawRigId.startsWith(BUILTIN_RIG_REF_PREFIX)) {
    const builtinId = parseBuiltinRigRef(hasPath ? rawPath : rawRigId);
    if (!builtinId) return failure("INVALID_INPUT", "built-in rig reference must be builtin:<id> without path separators");
    return loadBuiltin(builtinId, pluginRoot);
  }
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
