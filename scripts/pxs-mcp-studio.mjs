// <define:__PXS_UI_HTML__>
var define_PXS_UI_HTML_default = { "file-viewer.html": '<!DOCTYPE html><html lang="en" data-theme="dark"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="color-scheme" content="light dark" /><title>PXS-Rig Viewer</title><style>*{box-sizing:border-box}[hidden]{display:none!important}html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:var(--shell)}body{font-family:var(--font-sans);color:var(--ink);font-size:12px;line-height:1.45}button,select,input{font-family:inherit}button:disabled,select:disabled{cursor:not-allowed;opacity:.42}#viewer{position:relative;display:flex;flex-direction:column;width:100%;height:100vh;margin:0;padding:0;background:var(--shell);color:var(--ink);overflow:hidden}.file-header{height:44px;padding:0 12px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0}.header-left{min-width:0;display:flex;align-items:center;gap:8px;flex:1 1 auto}#file-name{font-size:13px;font-weight:600;min-width:0}#status{font-size:12px;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#status.error{color:var(--danger)}.header-actions{display:flex;align-items:center;gap:4px;flex-shrink:0}.header-btn{height:26px;padding:0 8px;font-size:12px;font-weight:400;white-space:nowrap}#error{margin:16px;padding:12px;border:1px solid var(--danger);border-radius:var(--r-md);background:var(--danger-soft);color:var(--ink);font-size:12px;line-height:1.45;overflow-wrap:anywhere;flex-shrink:0}#conflict-banner{flex-shrink:0;border-bottom:1px solid var(--line)}.conflict-copy{display:flex;align-items:flex-start;gap:8px;min-width:0;flex:1 1 auto}.conflict-copy-text{display:flex;flex-direction:column;gap:4px;min-width:0}#conflict-detail{font-size:11px;color:var(--ink-2);overflow-wrap:anywhere}.reload-btn{flex-shrink:0}.save-bar{min-height:44px;padding:6px 12px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-shrink:0;background:var(--shell)}.save-status-group{display:flex;align-items:center;gap:8px;min-width:0;flex:1 1 auto;font-size:12px;color:var(--ink-2);flex-wrap:wrap}.dirty-dot{width:8px;height:8px;border-radius:50%;background:var(--accent);display:inline-block;flex-shrink:0}#save-status{font-size:11px;color:var(--ink-2);overflow-wrap:anywhere}#save-outfit{flex-shrink:0}#overlay-scrim{position:absolute;inset:0;z-index:18;background:#00000057}.details-popover,.code-drawer{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:min(560px,calc(100% - 32px));z-index:20;display:flex;flex-direction:column;max-height:calc(100% - 64px);overflow:hidden}.code-meta{padding:8px 16px 0;font-size:11px;color:var(--ink-3)}</style><style id="pxs-atelier-shared">:root,[data-theme=dark]{--canvas: #0d0f13;--shell: #13161c;--surface: #1a1e26;--surface-hover: #232833;--surface-active: #2a303d;--line: #ffffff14;--line-strong: #ffffff24;--ink: #eef0f4;--ink-2: #98a1b2;--ink-3: #697386;--accent: #e5a94c;--accent-hover: #f0be6e;--accent-soft: #e5a94c24;--accent-ring: #e5a94c6b;--on-accent: #181207;--ok: #5bbd82;--ok-soft: #5bbd8221;--warn: #e5a94c;--warn-soft: #e5a94c21;--danger: #e06c65;--danger-soft: #e06c6521;--float-bg: #101319cc;--float-line: #ffffff1f;--float-ink: #eef0f4;--onion-prev: #38bdf8;--onion-next: #f59e0b;--inspect-cyan: #38bdf8;--inspect-gold: #e5a94c;--outline-auto: #090b10;--outline-charcoal: #1c1f26;--outline-umber: #3b2616;--outline-chalk: #f1efe9;--darkroom-center: #222735;--darkroom-mid: #141720;--darkroom-edge: #0c0e13;--darkroom-horizon: #ffffff38;--paper-base: #ebe1cd;--paper-center: #f4ecdc;--paper-mid: #e4d6bd;--paper-edge: #d8c7aa;--paper-grid: #5c432224;--paper-horizon: #5c43225c;--alpha-a: #1a1e26;--alpha-b: #252a35;--background-100: #13161c;--background-200: #1a1e26;--background-300: #232833;--gray-1000: #eef0f4;--gray-900: #98a1b2;--amber-700: #e5a94c;--red-700: #e06c65;color-scheme:dark}[data-theme=light]{--canvas: #f6f5f2;--shell: #ffffff;--surface: #efede8;--surface-hover: #e6e3dc;--surface-active: #dcd8cf;--line: #14161c17;--line-strong: #14161c29;--ink: #17191f;--ink-2: #5c6370;--ink-3: #7d8492;--accent: #b87014;--accent-hover: #9c5c0c;--accent-soft: #b870141a;--accent-ring: #b870145c;--on-accent: #ffffff;--ok: #267c4b;--ok-soft: #267c4b1a;--warn: #b87014;--warn-soft: #b870141a;--danger: #c0392b;--danger-soft: #c0392b17;--float-bg: #ffffffdb;--float-line: #14161c1f;--float-ink: #17191f;--onion-prev: #0284c7;--onion-next: #d97706;--inspect-cyan: #0284c7;--inspect-gold: #b87014;--outline-auto: #231a10;--outline-charcoal: #1c1f26;--outline-umber: #3b2616;--outline-chalk: #f1efe9;--darkroom-center: #222735;--darkroom-mid: #141720;--darkroom-edge: #0c0e13;--darkroom-horizon: #ffffff38;--paper-base: #ebe1cd;--paper-center: #f4ecdc;--paper-mid: #e4d6bd;--paper-edge: #d8c7aa;--paper-grid: #5c432224;--paper-horizon: #5c43225c;--alpha-a: #f0eee9;--alpha-b: #dedad1;--background-100: #ffffff;--background-200: #efede8;--background-300: #e6e3dc;--gray-1000: #17191f;--gray-900: #5c6370;--amber-700: #b87014;--red-700: #c0392b;color-scheme:light}:root{--font-sans: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;--font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;--r-xs: 4px;--r-sm: 6px;--r-md: 8px;--r-lg: 12px;--r-pill: 999px;--s-1: 4px;--s-2: 8px;--s-3: 12px;--s-4: 16px;--s-5: 20px;--ease: cubic-bezier(.22, 1, .36, 1);--dur-fast: .11s;--dur-cell: .12s;--dur-btn: .14s;--dur-toast: .16s;--shadow-pop: 0 12px 32px rgba(0, 0, 0, .5), 0 0 0 1px var(--line-strong);--shadow-toast: 0 8px 24px rgba(0, 0, 0, .35)}[data-theme=light]{--shadow-pop: 0 12px 28px rgba(20, 22, 28, .14), 0 0 0 1px var(--line-strong)}:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.pxs-mono{font-family:var(--font-mono);font-variant-numeric:tabular-nums}.pxs-truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pxs-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.pxs-stage{position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;user-select:none}.pxs-stage[data-backdrop=darkroom]{background:radial-gradient(circle at 50% 48%,var(--darkroom-center) 0%,var(--darkroom-mid) 55%,var(--darkroom-edge) 100%)}.pxs-stage[data-backdrop=paper]{background-color:var(--paper-base);background-image:radial-gradient(var(--paper-grid) 1px,transparent 1px),radial-gradient(circle at 50% 46%,var(--paper-center) 0%,var(--paper-mid) 72%,var(--paper-edge) 100%);background-size:12px 12px,100% 100%}.pxs-stage[data-backdrop=alpha]{background-color:var(--alpha-a);background-image:linear-gradient(45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(-45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(45deg,transparent 75%,var(--alpha-b) 75%),linear-gradient(-45deg,transparent 75%,var(--alpha-b) 75%);background-size:16px 16px;background-position:0 0,0 8px,8px -8px,-8px 0}.pxs-ground-line{position:absolute;left:-34%;right:-34%;top:var(--pxs-ground-top, 88%);height:1px;pointer-events:none;z-index:1;background:linear-gradient(90deg,transparent 0%,var(--darkroom-horizon) 22%,var(--darkroom-horizon) 78%,transparent 100%)}[data-backdrop=paper] .pxs-ground-line{height:0;background:none;border-top:1px dashed var(--paper-horizon)}[data-backdrop=alpha] .pxs-ground-line{display:none}.pxs-canvas{image-rendering:pixelated}.pxs-float{position:absolute;z-index:4;display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:var(--r-sm);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.pxs-backdrop-btn{flex:0 0 22px;width:22px;height:22px;padding:0;aspect-ratio:1;border:0;border-radius:50%;background:transparent;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color var(--dur-btn) var(--ease)}.pxs-backdrop-btn[aria-pressed=true]{box-shadow:inset 0 0 0 1.5px var(--accent)}.pxs-backdrop-btn .bd-swatch{flex:0 0 14px;width:14px;height:14px;aspect-ratio:1;border-radius:50%}.pxs-stage-rig-wrap{position:relative;z-index:2;display:inline-flex;align-items:center;justify-content:center;line-height:0}.pxs-swatch-dots{display:inline-flex;align-items:center;padding-left:4px}.pxs-swatch-dots i{width:8px;height:8px;border-radius:50%;display:block;margin-left:-4px;border:1px solid var(--shell)}.pxs-compass{display:inline-grid;grid-template-columns:repeat(3,20px);grid-template-rows:repeat(3,18px);gap:2px;padding:2px;border-radius:var(--r-sm);background:var(--surface);vertical-align:middle}.pxs-compass-cell{width:20px;height:18px;padding:0;border:0;border-radius:3px;font-family:var(--font-mono);font-size:8px;font-weight:600;letter-spacing:-.02em;color:var(--ink-2);background:transparent;display:inline-flex;align-items:center;justify-content:center;transition:background-color var(--dur-cell) var(--ease),color var(--dur-cell) var(--ease)}.pxs-compass-cell:hover:not(:disabled){background:var(--surface-active);color:var(--ink)}.pxs-compass-cell[aria-pressed=true]{background:var(--accent);color:var(--on-accent)}.pxs-compass-cell:disabled{opacity:.22;cursor:not-allowed}.pxs-compass-center{width:20px;height:18px;display:inline-flex;align-items:center;justify-content:center}.pxs-compass-center:after{content:"";width:4px;height:4px;border-radius:50%;background:var(--ink-3)}.pxs-pill{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 8px;border-radius:var(--r-pill);border:1px solid transparent;background:var(--surface);color:var(--ink-2);font:400 11px/1.45 var(--font-sans);cursor:pointer;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.pxs-pill[aria-pressed=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.pxs-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:30px;padding:0 12px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--surface);color:var(--ink);font:500 12px/1.45 var(--font-sans);cursor:pointer;transition:background-color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease)}.pxs-btn:hover:not(:disabled){background:var(--surface-hover);border-color:var(--line-strong)}.pxs-btn-primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600}.pxs-btn-primary:hover:not(:disabled){background:var(--accent-hover);border-color:var(--accent-hover)}.pxs-btn-outline{background:var(--accent-soft);border-color:var(--accent-ring);color:var(--accent)}.pxs-btn-ghost{background:transparent;border-color:transparent;color:var(--ink-2)}.pxs-btn:disabled,.pxs-pill:disabled{opacity:.42;cursor:not-allowed}.pxs-popover{background:var(--shell);color:var(--ink);border-radius:var(--r-lg);box-shadow:var(--shadow-pop);border:1px solid var(--line-strong)}.pxs-code-block{background:var(--canvas);color:var(--ink);border:1px solid var(--line);border-radius:var(--r-md);padding:12px;font:400 11.5px/1.55 var(--font-mono);font-variant-numeric:tabular-nums;white-space:pre-wrap;word-break:break-word;overflow-x:auto}.pxs-refine-input{height:30px;padding:0 8px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--shell);color:var(--ink);font:400 12px/1.45 var(--font-sans)}.pxs-refine-input::placeholder{color:var(--ink-3)}.pxs-conflict-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;background:var(--danger-soft);border-top:1px solid var(--danger);color:var(--ink);font:400 12px/1.45 var(--font-sans)}.pxs-toast{position:fixed;bottom:16px;left:50%;transform:translate(-50%);background:var(--ink);color:var(--canvas);border-radius:var(--r-pill);padding:8px 12px;box-shadow:var(--shadow-toast);pointer-events:none;font:500 12px/1.45 var(--font-sans);transition:opacity var(--dur-toast) var(--ease),transform var(--dur-toast) var(--ease)}.pxs-float-capsule{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 8px;border-radius:var(--r-pill);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink);font:400 11px/1.45 var(--font-sans)}.pxs-appearance-panel{position:absolute;top:12px;left:12px;z-index:5;display:flex;flex-direction:column;gap:8px;width:204px;padding:8px;border-radius:var(--r-md);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.pxs-appearance-panel.is-collapsed{width:auto;padding:0;border:0;background:transparent;backdrop-filter:none}.pxs-rail{flex:0 0 40px;width:40px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 0;background:var(--shell);border-left:1px solid var(--line);z-index:7}.pxs-rail-btn{position:relative;width:30px;height:30px;padding:0;border:1px solid transparent;border-radius:var(--r-sm);background:transparent;color:var(--ink-2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.pxs-rail-btn:hover:not(:disabled){background:var(--surface);color:var(--ink)}.pxs-rail-btn[aria-pressed=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.pxs-rail-btn:disabled{opacity:.42;cursor:not-allowed}.pxs-rail-dot{position:absolute;top:4px;right:4px;width:5px;height:5px;border-radius:50%;background:var(--accent);pointer-events:none}.pxs-drawer{flex:0 0 248px;width:248px;min-height:0;display:flex;flex-direction:column;background:var(--shell);color:var(--ink);border-left:1px solid var(--line);z-index:6}.pxs-drawer.is-floating{position:absolute;top:0;right:40px;bottom:0;width:252px;box-shadow:var(--shadow-pop);z-index:12}.pxs-drawer-head{flex:0 0 40px;height:40px;padding:0 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--line)}.pxs-drawer-title{font:600 12px/1.3 var(--font-sans);color:var(--ink)}.pxs-drawer-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:12px}.pxs-drawer-foot{flex:0 0 auto;padding:8px 12px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:8px}.pxs-drawer-sec{padding:8px;border-radius:var(--r-sm);background:var(--surface);border:1px solid var(--line);display:flex;flex-direction:column;gap:8px}.pxs-drawer-sec-title{font:600 11px/1.3 var(--font-sans);color:var(--ink-2)}.pxs-scrub-bar{position:relative;flex:1 1 auto;height:20px;display:flex;align-items:center;cursor:pointer;touch-action:none}.pxs-scrub-track{position:relative;width:100%;height:4px;border-radius:var(--r-pill);background:var(--line-strong);overflow:hidden}.pxs-scrub-fill{height:100%;background:var(--accent);border-radius:var(--r-pill)}.pxs-scrub-thumb{position:absolute;top:50%;width:10px;height:10px;border-radius:50%;background:var(--accent);border:1px solid var(--shell);transform:translate(-50%,-50%);pointer-events:none}.pxs-seg{display:inline-flex;padding:2px;border-radius:var(--r-sm);background:var(--canvas);border:1px solid var(--line);gap:2px}.pxs-seg button{flex:1 1 0;height:24px;padding:0 8px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink-2);font:500 11px/1.3 var(--font-sans);cursor:pointer;transition:background-color var(--dur-fast) var(--ease),color var(--dur-fast) var(--ease)}.pxs-seg button[aria-pressed=true]{background:var(--accent-soft);color:var(--accent)}.pxs-slider-row{display:flex;align-items:center;gap:4px}.pxs-slider-row input[type=range]{flex:1 1 auto;min-width:0;accent-color:var(--accent)}.pxs-nudge-btn{flex:0 0 24px;width:24px;height:24px;padding:0;border:1px solid var(--line);border-radius:var(--r-xs);background:var(--shell);color:var(--ink);font:500 12px/1 var(--font-mono);cursor:pointer;transition:background-color var(--dur-fast) var(--ease),border-color var(--dur-fast) var(--ease)}.pxs-nudge-btn:hover:not(:disabled){background:var(--surface-hover);border-color:var(--line-strong)}.pxs-json-box{margin:0;padding:8px;border-radius:var(--r-xs);background:var(--canvas);border:1px solid var(--line);color:var(--ink);font:400 10.5px/1.45 var(--font-mono);font-variant-numeric:tabular-nums;white-space:pre-wrap;word-break:break-word;overflow-x:auto;max-height:128px}@media (prefers-reduced-motion: reduce){*,*:before,*:after{transition-duration:.01ms!important;animation-duration:.01ms!important}}</style>\n<style id="pxs-workbench-css">.wb-main{flex:1 1 auto;min-height:0;min-width:0;display:flex;position:relative;overflow:hidden}.wb-stage-col{flex:1 1 auto;min-width:0;min-height:0;display:flex;flex-direction:column;position:relative}.wb-stage{flex:1 1 auto;min-height:0;width:100%;position:relative}#canvas{position:relative;z-index:2;display:block;width:auto;height:auto;image-rendering:pixelated;image-rendering:crisp-edges}#canvas[data-drag=true]{cursor:grab}#canvas[data-dragging=true]{cursor:grabbing}.wb-inspect-canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}.wb-app-head{display:flex;align-items:center;justify-content:space-between;gap:4px}.wb-app-title{font:600 11px/1.3 var(--font-sans);color:var(--float-ink)}.wb-app-collapse{width:22px;height:22px;padding:0;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink-2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer}.wb-app-collapse,.wb-t-btn,.wb-vfx-card,.wb-outline-btn,.code-tab,.menu-item{transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.wb-app-collapse:hover{background:var(--surface-hover);color:var(--float-ink)}.wb-app-chip{cursor:pointer;border:1px solid var(--float-line);font-weight:500;gap:6px;padding:0 10px}.wb-app-chip:hover{background:var(--surface-hover)}.pxs-appearance-panel[data-collapsed=true]{width:auto;padding:0;border:0;background:transparent;backdrop-filter:none}.wb-app-body{display:flex;flex-direction:column;gap:6px}.wb-app-row{display:flex;flex-direction:column;gap:2px;min-width:0}.wb-app-label{font:500 10.5px/1.2 var(--font-sans);color:var(--ink-2)}.wb-pal-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}.wb-pal-btn{height:26px;padding:0 6px;justify-content:center;gap:4px;font-size:10.5px}.wb-app-select{width:100%;height:26px;padding:0 6px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--surface);color:var(--ink);font:400 11px/1.3 var(--font-sans);cursor:pointer;transition:border-color var(--dur-btn) var(--ease),background-color var(--dur-btn) var(--ease)}.wb-app-select:hover:not(:disabled){border-color:var(--line-strong);background:var(--surface-hover)}.wb-headgear-reason{font-size:10px;line-height:1.3;color:var(--ink-2)}.wb-vfx-pill{width:100%;height:26px;justify-content:space-between;font-size:11px}.wb-pill-dot{width:6px;height:6px;border-radius:50%;background:var(--ink-3);flex-shrink:0}.pxs-pill[aria-pressed=true] .wb-pill-dot{background:var(--accent)}.wb-scene-capsule{position:absolute;top:12px;right:12px;z-index:5;gap:4px;padding:2px 4px;height:28px}.wb-sep{width:1px;height:14px;background:var(--float-line);flex-shrink:0}.wb-bd-row,.wb-zoom-row{display:inline-flex;align-items:center;gap:2px}.bd-swatch{width:14px;height:14px;border-radius:50%;display:block;border:1px solid var(--float-line)}.bd-darkroom{background:radial-gradient(circle at 35% 35%,var(--darkroom-center),var(--darkroom-edge))}.bd-paper{background:radial-gradient(circle at 35% 35%,var(--paper-center),var(--paper-edge))}.bd-alpha{background-color:var(--alpha-a);background-image:linear-gradient(45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(-45deg,var(--alpha-b) 25%,transparent 25%);background-size:6px 6px}.zoom-btn{height:22px;min-width:22px;padding:0 4px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--float-ink);font:600 12px/1 var(--font-sans);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background-color var(--dur-btn) var(--ease)}.zoom-btn:hover:not(:disabled){background:var(--surface-hover)}.zoom-readout{font-family:var(--font-mono);font-weight:500;font-size:11px;min-width:26px;font-variant-numeric:tabular-nums}.wb-bottom-stack{position:absolute;left:12px;right:12px;bottom:12px;z-index:5;display:flex;flex-direction:column;align-items:flex-start;gap:6px;pointer-events:none}.wb-bottom-stack>*{pointer-events:auto}.wb-action-compass{display:inline-flex;align-items:flex-end;gap:6px;flex-wrap:wrap;max-width:100%}.wb-motion-item{position:relative;display:inline-flex;align-items:center}.wb-action-btn{height:28px;padding:0 10px;gap:6px;background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink);font:500 11.5px/1.2 var(--font-sans);border-radius:var(--r-sm)}.wb-action-btn:hover:not(:disabled){background:var(--surface-hover)}.wb-action-menu{position:absolute;bottom:calc(100% + 4px);left:0;z-index:35;width:208px;max-height:264px;overflow-y:auto;padding:4px}.wb-compass-wrap{padding:2px;border-radius:var(--r-sm);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px)}.wb-compass-wrap .pxs-compass{background:transparent;padding:0}.wb-transport{width:100%;max-width:560px;display:flex;align-items:center;gap:6px;padding:4px 8px;border-radius:var(--r-md);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.wb-t-btns{display:inline-flex;align-items:center;gap:2px;flex-shrink:0}.wb-t-btn{height:24px;min-width:24px;padding:0 5px;border:1px solid transparent;border-radius:var(--r-xs);background:transparent;color:var(--ink-2);font:500 11px/1 var(--font-sans);cursor:pointer;display:inline-flex;align-items:center;justify-content:center}.wb-t-btn:hover:not(:disabled){background:var(--surface-hover);color:var(--float-ink)}.wb-t-btn[aria-pressed=true]{color:var(--accent);background:var(--accent-soft);border-color:var(--accent-ring)}#play{color:var(--float-ink)}.wb-speed-select{height:24px;padding:0 4px;border:1px solid var(--float-line);border-radius:var(--r-xs);background:var(--surface);color:var(--ink);font:500 10.5px/1 var(--font-mono);font-variant-numeric:tabular-nums;cursor:pointer;flex-shrink:0}.wb-scrub-wrap{flex:1 1 auto;min-width:48px;display:flex;align-items:center;gap:4px}.wb-scrub-bar{position:relative;flex:1 1 auto;height:22px;display:flex;align-items:center;cursor:pointer;touch-action:none}.wb-scrub-ticks{position:absolute;inset:0;display:flex;align-items:center;pointer-events:auto}.wb-tick-btn{flex:1 1 0;height:100%;padding:0;border:0;background:transparent;cursor:pointer}.wb-frame-label{font-size:10.5px;color:var(--ink-2);white-space:nowrap;flex-shrink:0;min-width:52px;text-align:right}.wb-vfx-filters{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.wb-vfx-filters .pxs-pill{height:24px;padding:0 6px;font-size:10.5px}.wb-vfx-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.wb-vfx-card{display:flex;flex-direction:column;padding:0;border-radius:var(--r-xs);background:var(--surface);border:1px solid var(--line);overflow:hidden;cursor:pointer;text-align:left;color:var(--ink)}.wb-vfx-card:hover{border-color:var(--line-strong);background:var(--surface-hover)}.wb-vfx-card[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft)}.wb-vfx-thumb{height:42px;display:flex;align-items:center;justify-content:center;border-bottom:1px solid var(--line)}.wb-vfx-thumb canvas{image-rendering:pixelated}.wb-vfx-name{padding:3px 4px;font-size:9.5px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wb-field-row{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;color:var(--ink-2)}.wb-field-val{font-family:var(--font-mono);font-size:10.5px;color:var(--ink);font-variant-numeric:tabular-nums;min-width:30px;text-align:right}.wb-btn-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.wb-btn-row .pxs-btn{flex:1 1 0;height:26px;padding:0 8px;font-size:11px;white-space:nowrap}.wb-hint{font-size:10.5px;line-height:1.35;color:var(--ink-3)}.wb-outline-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}.wb-outline-btn{height:24px;padding:0 6px;border:1px solid var(--line);border-radius:var(--r-xs);background:var(--shell);color:var(--ink-2);font:500 10.5px/1 var(--font-sans);cursor:pointer;display:inline-flex;align-items:center;gap:4px}.wb-outline-btn[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}.wb-outline-sw{width:8px;height:8px;border-radius:50%;border:1px solid var(--line-strong);flex-shrink:0}.wb-hair-row{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.wb-hair-row .pxs-pill{height:24px;padding:0 6px;font-size:10.5px}.wb-export-modal{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:25;width:min(520px,calc(100% - 32px));max-height:min(560px,calc(100% - 32px));display:flex;flex-direction:column;overflow:hidden}.wb-export-stage{padding:12px;border-radius:var(--r-md);border:1px solid var(--line);overflow-x:auto;display:flex;align-items:center;justify-content:center;min-height:112px}.wb-export-stage canvas{image-rendering:pixelated;max-width:none}.menu-group-label{padding:4px 8px;font-size:11px;font-weight:600;color:var(--ink-3)}.menu-item{display:flex;width:100%;align-items:center;justify-content:space-between;gap:8px;padding:4px 8px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink);font-size:12px;text-align:left;cursor:pointer}.menu-item:hover{background:var(--surface-hover)}.menu-item[aria-selected=true]{background:var(--accent-soft);color:var(--accent)}.popover-head{min-height:44px;padding:4px 8px 4px 16px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0}.popover-title{font-size:14px;font-weight:600}.popover-close{width:26px;height:26px;padding:0;font-size:14px;font-weight:400}.popover-body{padding:12px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:12px}.spec-grid{margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 16px}.spec-item{display:flex;flex-direction:column;gap:4px;min-width:0;padding:4px 0;border-bottom:1px solid var(--line)}.spec-key{font-size:11px;color:var(--ink-2)}.spec-val{margin:0;font-family:var(--font-mono);font-size:11px;font-variant-numeric:tabular-nums;color:var(--ink);overflow-wrap:anywhere}.shortcuts-title{font-size:11px;font-weight:600;color:var(--ink-2);margin-bottom:4px}.shortcut-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 0;font-size:11px;color:var(--ink-2)}.kbd{font-family:var(--font-mono);color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:var(--r-xs);padding:0 4px}.code-tabs{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.code-tab{height:28px;padding:0 8px;border:1px solid transparent;border-radius:var(--r-sm);background:transparent;color:var(--ink-2);font-size:12px;cursor:pointer}.code-tab[aria-selected=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.code-body{padding:8px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:8px}#code-path{font-size:11px;color:var(--ink-2);font-family:var(--font-mono);overflow-wrap:anywhere;display:block}#code-snippet{display:block;max-height:240px;overflow:auto;margin:0;font-size:11.5px}.code-foot{padding:0 16px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px}#code-status{font-size:11px;color:var(--ink-2)}.wb-p,.wb-pk,.wb-pc{display:inline-flex;align-items:center}.wb-p{position:absolute;bottom:12px;right:12px;z-index:6;gap:4px;padding:3px 6px;border-radius:var(--r-md);background:var(--float-bg);border:1px solid var(--float-line);max-width:94%}.wb-pt,.wb-pc,.wb-pb{border:1px solid var(--line);border-radius:var(--r-xs)}.wb-pt,.wb-pc{height:22px;cursor:pointer;font:500 10px/1 inherit}.wb-pt{padding:0 7px;font-weight:600;flex-shrink:0}.wb-pk{flex-wrap:wrap;gap:3px}.wb-pc{gap:3px;padding:0 5px;background:var(--surface);color:var(--ink-2)}.wb-pc:hover{border-color:var(--line-strong);color:var(--ink)}.wb-pt[aria-pressed=true],.wb-pc[data-on=true]{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}.wb-pb{font:600 9.5px var(--font-mono);color:var(--ink);background:var(--shell);padding:1px 3px}.wb-pc[data-on=true] .wb-pb{color:var(--accent);border-color:var(--accent-ring)}@media(max-width:1080px){.wb-p{bottom:82px;left:12px;right:auto}}#stage[data-play=true] .pxs-ground-line{left:-45vw;right:-45vw}</style>\n</head><body><main id="viewer"><header class="file-header"><div class="header-left"><strong id="file-name" class="pxs-truncate" translate="no">PXS-Rig</strong><span id="status" role="status" aria-live="polite"></span></div><div class="header-actions"><button id="details-toggle" type="button" class="pxs-btn pxs-btn-ghost header-btn" aria-expanded="false" aria-controls="details-popover">ⓘ Details</button><button id="code-toggle" type="button" class="pxs-btn pxs-btn-outline header-btn" aria-expanded="false" aria-controls="code-drawer">Get Code</button></div></header><div id="conflict-banner" class="pxs-conflict-banner" role="alert" hidden><div class="conflict-copy"><div class="conflict-copy-text"><span id="conflict-title">File changed on disk since you opened it.</span><span id="conflict-detail"></span></div></div><button id="reload-file" type="button" class="pxs-btn reload-btn">Reload File</button></div><div id="error" role="alert" hidden></div><div id="wb-main" class="wb-main"><div class="wb-stage-col"><div id="stage" class="pxs-stage wb-stage" data-backdrop="darkroom"><div id="stage-rig-wrap" class="pxs-stage-rig-wrap"><canvas id="canvas" class="pxs-canvas" width="192" height="240" aria-label="PXS-Rig character canvas"></canvas><div class="pxs-ground-line" aria-hidden="true"></div></div><canvas id="inspect-canvas" class="wb-inspect-canvas" width="640" height="560" aria-hidden="true" hidden></canvas><div id="appearance-panel" class="pxs-appearance-panel" data-collapsed="false"><button id="appearance-chip" type="button" class="pxs-float-capsule wb-app-chip" aria-expanded="true" hidden><span id="appearance-chip-label">Appearance</span><span id="appearance-chip-swatches" class="pxs-swatch-dots" aria-hidden="true"></span><span aria-hidden="true">▸</span></button><div id="appearance-body" class="wb-app-body"><div class="wb-app-head"><span id="appearance-title" class="wb-app-title">Appearance</span><button id="appearance-collapse" type="button" class="wb-app-collapse" aria-label="Collapse">‹</button></div><div class="wb-app-row"><span id="palette-label" class="wb-app-label">Palette</span><div id="palette-group" class="wb-pal-grid" role="group"></div></div><div id="outfit-group" class="wb-app-row" hidden><label id="outfit-label" class="wb-app-label" for="outfit">Outfit</label><select id="outfit" class="wb-app-select" aria-label="Outfit"></select></div><div id="weapon-group" class="wb-app-row" hidden><label id="weapon-label" class="wb-app-label" for="weapon-select">Weapon</label><select id="weapon-select" class="wb-app-select" aria-label="Weapon"></select></div><div id="headgear-group" class="wb-app-row" hidden><label id="headgear-label" class="wb-app-label" for="headgear-select">Headgear</label><select id="headgear-select" class="wb-app-select" aria-label="Headgear"></select><span id="headgear-reason" class="wb-headgear-reason" hidden></span></div><button id="vfx-toggle" type="button" class="pxs-pill wb-vfx-pill" aria-pressed="false" hidden><span id="vfx-label">VFX</span><span class="wb-pill-dot" aria-hidden="true"></span></button></div></div><div id="scene-capsule" class="pxs-float wb-scene-capsule"><div id="backdrop-group" class="wb-bd-row" role="group" aria-label="Backdrop"><button id="backdrop-darkroom" type="button" class="pxs-backdrop-btn" data-material="darkroom" aria-pressed="true"><span class="bd-swatch bd-darkroom" aria-hidden="true"></span></button><button id="backdrop-paper" type="button" class="pxs-backdrop-btn" data-material="paper" aria-pressed="false"><span class="bd-swatch bd-paper" aria-hidden="true"></span></button><button id="backdrop-alpha" type="button" class="pxs-backdrop-btn" data-material="alpha" aria-pressed="false"><span class="bd-swatch bd-alpha" aria-hidden="true"></span></button></div><span class="wb-sep" aria-hidden="true"></span><div id="zoom-group" class="wb-zoom-row" role="group" aria-label="Zoom"><button id="zoom-out" type="button" class="zoom-btn" aria-label="Zoom out">−</button><button id="zoom-auto" type="button" class="zoom-btn zoom-readout"><span id="zoom-label" class="pxs-mono" translate="no">2×</span></button><button id="zoom-in" type="button" class="zoom-btn" aria-label="Zoom in">+</button></div></div><div id="wb-bottom-stack" class="wb-bottom-stack"><div id="wb-action-compass" class="wb-action-compass"><div id="motion-group" class="wb-motion-item"><button id="action-toggle" type="button" class="pxs-btn wb-action-btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="action-menu">Idle</button><span id="action-static" class="pxs-float-capsule" translate="no" hidden></span><div id="action-menu" class="pxs-popover wb-action-menu" role="listbox" hidden></div></div><div id="direction-group" class="wb-motion-item" hidden><div id="compass-wrap" class="wb-compass-wrap"><div id="compass" class="pxs-compass" role="group"></div></div></div></div><div id="transport-bar" class="wb-transport" role="group" aria-label="Playback"><div class="wb-t-btns"><button id="play" type="button" class="wb-t-btn">Pause</button><button id="prev-frame" type="button" class="wb-t-btn" aria-label="Previous frame">‹</button><button id="step" type="button" class="wb-t-btn" aria-label="Next frame">›</button><button id="flip" type="button" class="wb-t-btn" aria-pressed="false" aria-label="Flip horizontal">⇄</button><select id="speed-select" class="wb-speed-select" aria-label="Speed"></select><button id="loop-toggle" type="button" class="wb-t-btn" aria-pressed="false" aria-label="Loop">↻</button></div><div class="wb-scrub-wrap"><div id="scrub-bar" class="pxs-scrub-bar wb-scrub-bar" role="slider" aria-valuemin="1" aria-valuemax="1" aria-valuenow="1"><div class="pxs-scrub-track"><div id="scrub-fill" class="pxs-scrub-fill" style="width:0%"></div></div><span id="scrub-thumb" class="pxs-scrub-thumb" style="left:0%"></span><div id="timeline" class="wb-scrub-ticks" role="group"></div></div><span id="frame-label" class="pxs-mono wb-frame-label" translate="no">Frame 1 / 1</span></div></div></div></div><footer id="save-bar" class="save-bar" hidden><div class="save-status-group"><span id="dirty-dot" class="dirty-dot" aria-hidden="true" hidden></span><span id="dirty-label">Matches saved default outfit</span><span id="save-status" role="status" aria-live="polite"></span></div><button id="save-outfit" type="button" class="pxs-btn pxs-btn-primary" hidden disabled>Save as Default Outfit</button></footer></div><aside id="wb-drawer" class="pxs-drawer" data-drawer="none" data-floating="false" hidden><div class="pxs-drawer-head"><strong id="wb-drawer-title" class="pxs-drawer-title"></strong><button id="wb-drawer-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button></div><div id="wb-panel-vfx" class="pxs-drawer-body" hidden><div id="wb-vfx-filters" class="wb-vfx-filters" role="group"></div><div id="wb-vfx-grid" class="wb-vfx-grid"></div><div id="wb-vfx-empty" class="wb-hint"></div><div id="wb-vfx-controls" class="pxs-drawer-sec" hidden><div class="wb-field-row"><label id="wb-vfx-socket-label" for="wb-vfx-socket">Socket</label><select id="wb-vfx-socket" class="wb-app-select" style="width:120px"></select></div><div class="wb-field-row"><span id="wb-vfx-layer-label">Layer</span><div class="pxs-seg" style="width:120px"><button id="wb-vfx-layer-back" type="button" aria-pressed="false">Back</button><button id="wb-vfx-layer-front" type="button" aria-pressed="true">Front</button></div></div><div class="wb-field-row"><span id="wb-vfx-trigger-label">Trigger</span><span id="wb-vfx-trigger-val" class="wb-field-val">0</span></div><div class="pxs-slider-row"><input id="wb-vfx-trigger" type="range" min="0" max="3" step="1" value="0" /></div><div class="wb-field-row"><span>dx</span><span id="wb-vfx-dx-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-vfx-dx-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-vfx-dx" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-vfx-dx-plus" type="button" class="pxs-nudge-btn">+</button></div><div class="wb-field-row"><span>dy</span><span id="wb-vfx-dy-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-vfx-dy-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-vfx-dy" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-vfx-dy-plus" type="button" class="pxs-nudge-btn">+</button></div><button id="wb-vfx-clear" type="button" class="pxs-btn" style="height:26px;font-size:11px">Clear</button><code id="wb-vfx-json" class="pxs-json-box" translate="no"></code><div class="wb-btn-row"><button id="wb-vfx-copy" type="button" class="pxs-btn pxs-btn-outline">Copy JSON</button><button id="wb-vfx-send" type="button" class="pxs-btn pxs-btn-primary" hidden>Send</button><button id="wb-vfx-save" type="button" class="pxs-btn pxs-btn-primary" hidden>Save</button></div><span id="wb-vfx-send-hint" class="wb-hint"></span></div></div><div id="wb-panel-tweak" class="pxs-drawer-body" hidden><div id="wb-tweak-empty" class="wb-hint" hidden></div><div id="wb-tweak-body" style="display:flex;flex-direction:column;gap:8px"><div class="pxs-drawer-sec"><label id="wb-tweak-gear-label" class="wb-app-label" for="wb-tweak-gear">Target gear</label><select id="wb-tweak-gear" class="wb-app-select"></select><span id="wb-tweak-drag-hint" class="wb-hint"></span></div><div class="pxs-drawer-sec"><div class="wb-field-row"><span>dx</span><span id="wb-tweak-dx-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-tweak-dx-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-tweak-dx" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-tweak-dx-plus" type="button" class="pxs-nudge-btn">+</button></div><div class="wb-field-row"><span>dy</span><span id="wb-tweak-dy-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-tweak-dy-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-tweak-dy" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-tweak-dy-plus" type="button" class="pxs-nudge-btn">+</button></div><div class="wb-field-row"><span id="wb-tweak-layer-label">Layer</span><div class="pxs-seg" style="width:120px"><button id="wb-tweak-layer-back" type="button" aria-pressed="false">Back</button><button id="wb-tweak-layer-front" type="button" aria-pressed="false">Front</button></div></div></div><div class="pxs-drawer-sec"><div class="wb-field-row"><span id="wb-tweak-outline-title">1px Outline</span><button id="wb-tweak-outline-toggle" type="button" class="pxs-pill" style="height:22px;font-size:10.5px" aria-pressed="false">Off</button></div><div id="wb-tweak-outline-presets" class="wb-outline-grid" role="group"></div></div><div class="pxs-drawer-sec"><span id="wb-tweak-hair-title" class="wb-app-label">Hair Layers</span><span id="wb-tweak-hair-empty" class="wb-hint"></span><div id="wb-tweak-hair-row" class="wb-hair-row" hidden></div></div><div class="wb-btn-row"><button id="wb-tweak-compare" type="button" class="pxs-btn" aria-pressed="false">Compare</button><button id="wb-tweak-reset" type="button" class="pxs-btn">Reset</button></div><code id="wb-tweak-json" class="pxs-json-box" translate="no"></code><div class="wb-btn-row"><button id="wb-tweak-copy" type="button" class="pxs-btn pxs-btn-outline">Copy Delta</button><button id="wb-tweak-send" type="button" class="pxs-btn pxs-btn-primary" hidden>Send</button><button id="wb-tweak-save" type="button" class="pxs-btn pxs-btn-primary" hidden>Save</button></div><span id="wb-tweak-send-hint" class="wb-hint"></span></div></div></aside><nav id="wb-rail" class="pxs-rail" aria-label="Workbench tools"><button id="rail-vfx" type="button" class="pxs-rail-btn" aria-pressed="false" aria-label="Shared VFX Library"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2 9.2 6.2 13.2 7.4 9.2 8.6 8 12.6 6.8 8.6 2.8 7.4 6.8 6.2Z"></path><circle cx="12.5" cy="3.5" r="0.7" fill="currentColor" stroke="none"></circle></svg><span id="rail-vfx-dot" class="pxs-rail-dot" hidden></span></button><button id="rail-tweak" type="button" class="pxs-rail-btn" aria-pressed="false" aria-label="Socket &amp; Layer Tweak"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2.5" y1="4.5" x2="13.5" y2="4.5"></line><circle cx="6" cy="4.5" r="1.5" fill="var(--shell)"></circle><line x1="2.5" y1="8" x2="13.5" y2="8"></line><circle cx="10.5" cy="8" r="1.5" fill="var(--shell)"></circle><line x1="2.5" y1="11.5" x2="13.5" y2="11.5"></line><circle cx="5" cy="11.5" r="1.5" fill="var(--shell)"></circle></svg><span id="rail-tweak-dot" class="pxs-rail-dot" hidden></span></button><button id="rail-onion" type="button" class="pxs-rail-btn" aria-pressed="false" aria-label="Onion Skin"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6.2" cy="8" r="4"></circle><circle cx="9.8" cy="8" r="4"></circle></svg></button><button id="rail-inspect" type="button" class="pxs-rail-btn" aria-pressed="false" aria-label="Inspect Overlay"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="4.5"></circle><line x1="8" y1="1.8" x2="8" y2="4"></line><line x1="8" y1="12" x2="8" y2="14.2"></line><line x1="1.8" y1="8" x2="4" y2="8"></line><line x1="12" y1="8" x2="14.2" y2="8"></line></svg></button><button id="rail-export" type="button" class="pxs-rail-btn" aria-pressed="false" aria-label="PNG Export"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 5.5h2l1.2-2h4.6l1.2 2h2a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z"></path><circle cx="8" cy="9" r="2.2"></circle></svg></button></nav></div><div id="overlay-scrim" hidden></div><div id="export-modal" class="pxs-popover wb-export-modal" role="dialog" aria-labelledby="export-title" hidden><div class="popover-head"><strong id="export-title" class="popover-title">PNG Snapshot &amp; Sprite Strip</strong><button id="export-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button></div><div class="popover-body"><div class="wb-field-row"><span id="export-format-label"></span><div class="pxs-seg" style="width:176px"><button id="export-fmt-png" type="button" aria-pressed="true">PNG</button><button id="export-fmt-gif" type="button" aria-pressed="false">GIF</button></div></div><div class="wb-field-row"><span id="export-scale-label">Scale</span><div class="pxs-seg" style="width:140px"><button id="export-scale-1" type="button" aria-pressed="false">1×</button><button id="export-scale-2" type="button" aria-pressed="true">2×</button><button id="export-scale-4" type="button" aria-pressed="false">4×</button></div></div><div id="export-stage" class="pxs-stage wb-export-stage" data-backdrop="darkroom"><canvas id="export-canvas" class="pxs-canvas" width="128" height="64" aria-label="Sprite strip preview"></canvas></div><div class="wb-field-row"><span id="export-meta" class="pxs-mono" translate="no"></span><button id="export-download" type="button" class="pxs-btn pxs-btn-primary">Download PNG Strip</button></div></div></div><div id="details-popover" class="pxs-popover details-popover" role="dialog" aria-labelledby="details-title" hidden><div class="popover-head"><strong id="details-title" class="popover-title">Details</strong><button id="details-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button></div><div class="popover-body"><dl id="details-specs" class="spec-grid"></dl><div id="details-shortcuts"></div></div></div><div id="code-drawer" class="pxs-popover code-drawer" role="dialog" aria-label="Get Code" hidden><div class="popover-head"><div id="code-tabs" class="code-tabs" role="tablist"><button id="code-tab-html" type="button" class="code-tab" role="tab" data-code-tab="html" aria-selected="true">HTML &lt;pxs-rig&gt;</button><button id="code-tab-js" type="button" class="code-tab" role="tab" data-code-tab="js" aria-selected="false">JavaScript</button><button id="code-tab-react" type="button" class="code-tab" role="tab" data-code-tab="react" aria-selected="false">React</button></div><button id="code-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button></div><div class="code-meta"><span id="code-path" class="pxs-truncate" translate="no"></span></div><div class="code-body"><code id="code-snippet" class="pxs-code-block" translate="no"></code></div><div class="code-foot"><span id="code-status" role="status" aria-live="polite"></span><button id="code-copy" type="button" class="pxs-btn" style="height:26px;padding:0 8px">Copy</button></div></div><div id="toast" class="pxs-toast" role="status" aria-live="polite" hidden></div></main><script>var PXSStudioUI=(()=>{var xn=Object.defineProperty;var Wi=Object.getOwnPropertyDescriptor;var $i=Object.getOwnPropertyNames;var Ui=Object.prototype.hasOwnProperty;var zi=(n,t,e)=>t in n?xn(n,t,{enumerable:!0,configurable:!0,writable:!0,value:e}):n[t]=e;var Ki=(n,t)=>{for(var e in t)xn(n,e,{get:t[e],enumerable:!0})},ji=(n,t,e,r)=>{if(t&&typeof t=="object"||typeof t=="function")for(let a of $i(t))!Ui.call(n,a)&&a!==e&&xn(n,a,{get:()=>t[a],enumerable:!(r=Wi(t,a))||r.enumerable});return n};var Yi=n=>ji(xn({},"__esModule",{value:!0}),n);var M=(n,t,e)=>zi(n,typeof t!="symbol"?t+"":t,e);var Go={};Ki(Go,{RigPlayer:()=>_t,STARTER_TEMPLATE_SPECS:()=>ii,buildDetailsSpecs:()=>$a,buildShortcutHints:()=>Wa,buildUserMessagePayload:()=>vr,copyTextWithFallback:()=>an,createBridge:()=>Ra,createCodeDrawer:()=>Va,createDetailsPopover:()=>Ua,createI18n:()=>Ha,createStageModel:()=>Ba,createWorkbench:()=>mi,decodeBase64Text:()=>va,defaultStageMaterial:()=>En,isHostWritableContext:()=>wr,markUntranslated:()=>Ln,renderRigThumbnailCanvas:()=>Qa,resolveLocale:()=>In,sanitizeIdentifier:()=>Le,translate:()=>W});var fr=["S","SE","E","NE","N","NW","W","SW"],we="original";var pr=[.25,.5,1,1.5,2],ya=["auto","charcoal","umber","chalk"],nt=4096,Ye=16*1024*1024,kn=4096,vn=4096,Xi={charcoal:"#1c1f26",umber:"#3b2616",chalk:"#f1efe9"};function mr(n,t=1,e=6){let r=Number(n);return Number.isFinite(r)?Math.max(t,Math.min(e,Math.round(r))):t}function Ft(n,t){return!n||n==="none"?null:n==="auto"?t==="paper"?"#231a10":"#090b10":Xi[n]??null}function ht(n,t,e,r){let a=typeof n=="number"&&Number.isFinite(n)&&n>0?Math.floor(n):t;if(a>r)throw new Error(`${e} ${a} exceeds the ${r} pixel limit`);return a}function hr(n,t,e,r){let a=typeof t.height=="number"&&Number.isFinite(t.height)&&t.height>0&&t.height<=nt?Math.floor(t.height):e,i=ht(n,a,`${r} cell`,nt),o=ht(t.width,i,`${r} strip width`,Ye),d=ht(t.height,i,`${r} strip height`,nt);if(o*d>Ye)throw new Error(`${r} strip dimensions ${o}x${d} exceed the ${Ye} pixel limit`);let s=Math.max(1,Math.floor(o/i));if(s>kn)throw new Error(`${r} frame count ${s} exceeds the ${kn} frame limit`);return{cell:i,stripWidth:o,stripHeight:d,frameCount:s}}function xa(n){let t=atob(String(n||"")),e=new Uint8Array(t.length);for(let r=0;r<t.length;r++)e[r]=t.charCodeAt(r);return e}function va(n,t){let e=xa(n);if(typeof t=="number"&&e.byteLength>t)throw new Error(`decoded data is ${e.byteLength} bytes, exceeding the ${t} byte limit`);return new TextDecoder("utf-8",{fatal:!0}).decode(e)}function Mn(n,t){let e=typeof n.codec=="string"&&n.codec.length>0?n.codec:"raw-b64/1",r=xa(typeof n.indices=="string"?n.indices:"");if(e==="raw-b64/1"){if(typeof t=="number"&&r.length!==t)throw new Error("raw-b64/1 length mismatch");if(r.length>Ye)throw new Error(`decoded sprite length ${r.length} exceeds the ${Ye} pixel limit`);return r}if(e!=="rle-b64/1")throw new Error("Unsupported indices codec: "+String(e));if(r.length%2!==0)throw new Error("rle-b64/1 truncated run/value pair");let a;if(typeof t=="number"){if(!Number.isInteger(t)||t<0||t>Ye)throw new Error(`declared sprite length ${t} exceeds the ${Ye} pixel limit`);a=t}else if(a=Zi(r),a>Ye)throw new Error(`RLE decoded length ${a} exceeds the ${Ye} pixel limit`);let i=new Uint8Array(a),o=0;for(let d=0;d<r.length;d+=2){let s=r[d],f=r[d+1];if(s===0)throw new Error("rle-b64/1 invalid zero run");if(o+s>a)throw new Error("rle-b64/1 overrun");i.fill(f,o,o+s),o+=s}if(o!==a)throw new Error("rle-b64/1 decoded length mismatch");return i}function Zi(n){let t=0;for(let e=0;e<n.length;e+=2)t+=n[e];return t}function Tt(n){if(!n||!n.directions||typeof n.directions!="object")return[];let t=Object.keys(n.directions),e=fr.filter(r=>t.includes(r));for(let r of t)e.includes(r)||e.push(r);return e}function Ze(n){return n&&n.actions&&typeof n.actions=="object"?Object.keys(n.actions):[]}function rt(n,t,e){let r=Ze(n);if(r.length===0)return null;let a=t&&r.includes(t)?t:r.includes("idle")?"idle":r[0],i=n.actions[a];if(!i||typeof i!="object")return null;if(i.strip&&typeof i.strip.indices=="string")return{action:i,actionName:a,directionKey:null,entry:i,strip:i.strip,outfitSource:i.outfits&&typeof i.outfits=="object"?i.outfits:{}};if(i.directions&&typeof i.directions=="object"){let o=Object.keys(i.directions);if(o.length===0)return null;let d=e&&i.directions[e]?e:o.includes("S")?"S":o[0],s=[d,...o.filter(f=>f!==d)];for(let f of s){let p=i.directions[f];if(p&&p.strip&&typeof p.strip.indices=="string")return{action:i,actionName:a,directionKey:f,entry:p,strip:p.strip,outfitSource:p.outfits&&typeof p.outfits=="object"?p.outfits:i.outfits||{}}}}return null}function Ji(n,t,e){let r=Object.keys(t.outfitSource||{}),a=typeof e=="string"?e.trim():"",i="";a==="base"||a==="none"?i="":a&&r.includes(a)?i=a:typeof n.defaultOutfit=="string"&&r.includes(n.defaultOutfit)&&(i=n.defaultOutfit);let o=i&&t.outfitSource[i]||null;i&&!o&&(i="");let d=i&&n.outfits?n.outfits[i]:void 0,s=d&&d.composition==="complete"?"complete":"layered";return{id:i,composition:s,set:o}}function Xe(n,t,e){let r=typeof n=="string"&&n.length>0?n:we,a=t&&t.luts?t.luts[r]:void 0;if(Array.isArray(a))return a;let i=e&&e.luts?e.luts[r]:void 0;return Array.isArray(i)?i:t&&Array.isArray(t.palette)?t.palette:e&&Array.isArray(e.palette)?e.palette:[]}function wn(n,t){let e=ht(n.width,0,"sprite width",nt),r=ht(n.height,0,"sprite height",nt);if(!e||!r)throw new Error("indexed sprite is missing width or height");if(typeof n.indices!="string")throw new Error("indexed sprite is missing indices");let a=Mn(n,e*r),i=typeof n.transparentIndex=="number"?n.transparentIndex:t;return{width:e,height:r,indices:a,transparentIndex:i}}function gr(n,t,e,r,a){let i=new Uint8Array(r*a);for(let o=0;o<a;o++)for(let d=0;d<r;d++){let s=e+d;i[o*r+d]=s>=0&&s<t?n[o*t+s]??0:0}return i}function wa(n,t,e){let r=Array.isArray(n.sockets)&&n.sockets.length>0?n.sockets:Array.isArray(t.sockets)?t.sockets:[];if(r.length===0)return{};let a=r.find(i=>i&&i.frame===e+1)||r.find(i=>i&&i.frame===e)||r[e]||r[0];return a&&a.sockets&&typeof a.sockets=="object"?a.sockets:{}}function br(n,t){if(!n||typeof n!="object")return[];let e=[];for(let r of Object.keys(n)){let a=n[r];if(!a||!a.sprite||typeof a.sprite.indices!="string")continue;let i=typeof a.id=="string"&&a.id.length>0?a.id:r,o=typeof a.label=="string"&&a.label.trim().length>0?a.label:i,d=typeof a.socket=="string"?a.socket:"";e.push({id:i,label:o,socket:d,kind:t,item:a})}return e}function at(n){return br(n?.weapons,"weapon")}function Pt(n){return br(n?.hats,"hat")}function ka(n,t,e){if(!n)return[];let a=rt(n,t,e)?.entry.hairLayers?.frames;if(!Array.isArray(a)||a.length===0)return[];let i=[];for(let o of["hair_back","hair_bangs","hair_top"])a.some(d=>!!(d&&d[o]&&typeof d[o].indices=="string"))&&i.push(o);return i}function Cn(n,t,e,r,a){let i=br(e,r);if(i.length===0)return null;if(typeof a=="string"&&a.length>0){let o=i.find(d=>d.id===a||d.item===e?.[a]);if(o)return o}if(r==="weapon"){let o=typeof t.weaponSocket=="string"?t.weaponSocket:null;if(o){let f=i.find(p=>p.socket===o);if(f)return f}let d=n.slotSchema,s=d&&typeof d.primaryWeaponSlot=="string"?d.primaryWeaponSlot:null;if(s){let f=i.find(p=>p.socket===s);if(f)return f}}return i[0]}var Ca=n=>{let t=n?.slotOverrides;return t&&typeof t=="object"&&t.schemaVersion==="pxs-slot-overrides/1"?t:null},At=n=>typeof n=="number"&&Number.isFinite(n)?n:0,Sn=n=>n==="back"||n==="front"?n:void 0;function ur(n,t){if(!n)return{dx:0,dy:0};let e=t.kind==="hat"?"headgear":t.socket==="hand_R"?"hand_R":t.socket||"weapon",r=n.slots?.[e]?.all??(t.kind==="weapon"&&e==="hand_R"?n.slots?.weapon?.all:void 0),a=n.items?.[t.id]?.all;return{dx:At(r?.offset?.x)+At(a?.offset?.x),dy:At(r?.offset?.y)+At(a?.offset?.y),ax:typeof a?.anchor?.x=="number"?a.anchor.x:typeof r?.anchor?.x=="number"?r.anchor.x:void 0,ay:typeof a?.anchor?.y=="number"?a.anchor.y:typeof r?.anchor?.y=="number"?r.anchor.y:void 0,layer:Sn(a?.layer)??Sn(r?.layer)}}function qi(n,t,e,r,a,i){let o=n.sprite;if(!o||typeof o.indices!="string")return null;let d=typeof n.socket=="string"?n.socket:"",s=d?t[d]:void 0;if(!s)return null;let f=wn(o,typeof o.transparentIndex=="number"?o.transparentIndex:-1),p=i?.ax??(n.anchor&&typeof n.anchor.x=="number"?n.anchor.x:0),v=i?.ay??(n.anchor&&typeof n.anchor.y=="number"?n.anchor.y:0),y=(n.offset&&typeof n.offset.x=="number"?n.offset.x:0)+(i?.dx??0),O=(n.offset&&typeof n.offset.y=="number"?n.offset.y:0)+(i?.dy??0),w=At(a?.dx),I=At(a?.dy),F=Sn(a?.layer)??i?.layer??s.layer??(n.mount==="headwear"?"front":"back");return{kind:"gear",width:f.width,height:f.height,indices:f.indices,palette:Xe(e,o,r),transparentIndex:f.transparentIndex,x:Math.round(s.x+y+w-p),y:Math.round(s.y+O+I-v),z:F}}function Qi(n,t,e,r){if(typeof n=="string"){if(n==="origin"||n==="center")return{x:e/2,y:r/2};if(n==="head_top")return t.head_top?{x:t.head_top.x,y:t.head_top.y}:{x:e/2,y:r*.22};if(n==="feet")return t.feet?{x:t.feet.x,y:t.feet.y}:{x:e/2,y:r*.88};let a=t[n];if(a)return{x:a.x,y:a.y};if(n==="weapon_tip"){let i=t.hand_main||t.main_hand||t.weapon||t.back;return i?{x:i.x,y:i.y}:{x:e*.65,y:r*.52}}return null}if(n&&typeof n=="object"){let a=n;return{x:typeof a.x=="number"?a.x:e/2,y:typeof a.y=="number"?a.y:r/2}}return{x:e/2,y:r/2}}function Sa(n,t,e,r,a,i,o,d){if(!n||!n.assets)return null;let s=n.assets[t.vfxId],f=s&&s.strip;if(!s||!f||typeof f.indices!="string")return null;let{cell:p,stripWidth:v,stripHeight:y,frameCount:O}=hr(s.cell,f,32,"VFX"),w=typeof t.triggerFrame=="number"?t.triggerFrame:0,I=typeof d=="number"&&Number.isFinite(d)?Math.floor(d)-w:e-w,F=s.loop!==!1?(I%O+O)%O:Math.max(0,Math.min(O-1,I)),B=Qi(t.anchor,r,i,o);if(!B)return null;let D=t.offset&&typeof t.offset.x=="number"?t.offset.x:0,R=t.offset&&typeof t.offset.y=="number"?t.offset.y:0,P=Mn(f,v*y);return{kind:"vfx",width:p,height:y,indices:gr(P,v,F*p,p,y),palette:Xe(a,f,null),transparentIndex:typeof f.transparentIndex=="number"?f.transparentIndex:-1,x:Math.round(B.x-p/2+D),y:Math.round(B.y-y/2+R),z:t.layer==="front"?"front":"back"}}function eo(n,t,e,r,a,i,o,d,s,f){if(!n||!n.assets)return[];let p=[];for(let v of ao(t,e,s,d)){if(f&&v.vfxId===f)continue;let y=Sa(n,v,e,r,a,i,o);y&&p.push(y)}return p}function gt(n,t={}){let e=rt(n,t.actionName,t.directionName);if(!e)throw new Error(\'Action "\'+(t.actionName||"idle")+\'" has no decodable strip\');let r=e.action,a=e.strip,i=typeof t.lutName=="string"&&t.lutName.length>0?t.lutName:we,o=Ji(n,e,t.outfitName),{cell:d,stripWidth:s,stripHeight:f,frameCount:p}=hr(n.cell,a,64,"rig"),v=Object.keys(e.outfitSource||{}),y=typeof r.frameDurationMs=="number"&&r.frameDurationMs>0?r.frameDurationMs:180,O=r.loop!==!1,w=Ca(n),I=t.showWeapon===!0?Cn(n,r,n.weapons,"weapon",t.weaponId):null,F=t.showHeadgear===!0?Cn(n,r,n.hats,"hat",t.hatId):null,B=t.showVfx===!0&&!!t.vfxBank,D=t.vfxOverlay&&t.vfxOverlay.vfxId&&t.vfxBank?t.vfxOverlay:null,R=t.hairVisibility||null,P=(J,q,ce)=>{let oe=wa(e.entry,r,J),he=[],U=[];if(B)for(let z of eo(t.vfxBank,r,J,oe,i,q,ce,e.actionName,w,D?.vfxId))(z.z==="front"?U:he).push(z);if(D){let z=Sa(t.vfxBank,{vfxId:D.vfxId,layer:D.layer==="back"?"back":"front",triggerFrame:typeof D.triggerFrame=="number"?D.triggerFrame:0,anchor:D.socket||"center",offset:{x:D.dx??0,y:D.dy??0}},J,oe,i,q,ce,t.vfxOverlayFrame);z&&(z.z==="front"?U:he).push(z)}for(let z of[I,F]){if(!z)continue;let ee=t.gearTweaks?t.gearTweaks[z.id]:null,V=qi(z.item,oe,i,a,ee,ur(w,z));V&&(V.z==="front"?U:he).push(V)}return{back:he,front:U}};if(o.id&&o.composition==="complete"&&o.set&&Array.isArray(o.set.frames)&&o.set.frames.length>0){if(o.set.frames.length>kn)throw new Error(`rig frame count ${o.set.frames.length} exceeds the ${kn} frame limit`);let J=Xe(i,o.set,a),q=[],ce=d,oe=f,he=typeof o.set.transparentIndex=="number"?o.set.transparentIndex:-1,U=0;for(let z of o.set.frames){if(!z||typeof z.indices!="string")continue;let ee=wn(z,he);ce=ee.width,oe=ee.height;let V=P(U,ee.width,ee.height);q.push({width:ee.width,height:ee.height,layers:[...V.back,{kind:"outfit",width:ee.width,height:ee.height,indices:ee.indices,palette:J,transparentIndex:ee.transparentIndex},...V.front]}),U++}if(q.length>0)return{actionName:e.actionName,directionKey:e.directionKey,outfit:o.id,composition:"complete",lut:i,frameCount:q.length,frameDuration:y,loop:O,frameW:ce,frameH:oe,source:"outfit",outfitIds:v,frames:q}}let Y=Mn(a,s*f),X=Xe(i,a,null),L=typeof a.transparentIndex=="number"?a.transparentIndex:-1,G=o.set,te=G?Xe(i,G,a):[],Q=e.entry.hairLayers,ne=Q?Xe(i,Q,a):[],Pe=Q&&Array.isArray(Q.frames)?Q.frames:[],ae=G&&Array.isArray(G.frames)?G.frames:[],Ee=typeof Q?.transparentIndex=="number"?Q.transparentIndex:-1,j=typeof G?.transparentIndex=="number"?G.transparentIndex:-1,ke=[],pe=d,Ce=f;for(let J=0;J<p;J++){let q=[],ce=d,oe=f,he=P(J,d,f),U=(V,Ne)=>{V>ce&&(ce=V),Ne>oe&&(oe=Ne)},z=Pe[J]||Pe.find(V=>V&&V.frame===J+1),ee=(V,Ne)=>{if(!Ne||typeof Ne.indices!="string"||R&&R[V]===!1)return;let re=wn(Ne,Ee);q.push({kind:V,width:re.width,height:re.height,indices:re.indices,palette:ne,transparentIndex:re.transparentIndex}),U(re.width,re.height)};for(let V of he.back)q.push(V);if(z&&ee("hair_back",z.hair_back),q.push({kind:"base",width:d,height:f,indices:gr(Y,s,J*d,d,f),palette:X,transparentIndex:L}),o.id&&G&&ae[J]&&typeof ae[J].indices=="string"){let V=wn(ae[J],j);q.push({kind:"outfit",width:V.width,height:V.height,indices:V.indices,palette:te,transparentIndex:V.transparentIndex}),U(V.width,V.height)}z&&(ee("hair_bangs",z.hair_bangs),ee("hair_top",z.hair_top));for(let V of he.front)q.push(V);ce>pe&&(pe=ce),oe>Ce&&(Ce=oe),ke.push({width:ce,height:oe,layers:q})}return{actionName:e.actionName,directionKey:e.directionKey,outfit:o.id,composition:"layered",lut:i,frameCount:ke.length,frameDuration:y,loop:O,frameW:pe,frameH:Ce,source:o.id?"composite":"base",outfitIds:v,frames:ke}}function Dt(n){return(t,e)=>{let r=n||(typeof document<"u"?document:void 0);if(!r)throw new Error("document is unavailable for canvas creation");let a=r.createElement("canvas");return a.width=t,a.height=e,a}}function On(n,t){return n.frames.map(e=>{ht(e.width,0,"frame width",nt),ht(e.height,0,"frame height",nt);let r=t(e.width,e.height);r.width=e.width,r.height=e.height;let a=r.getContext("2d");if(!a)throw new Error("2D canvas context is unavailable");let i=new Uint8ClampedArray(e.width*e.height*4);for(let d of e.layers){let{indices:s,width:f,height:p,palette:v,transparentIndex:y}=d,O=typeof d.x=="number"?Math.round(d.x):0,w=typeof d.y=="number"?Math.round(d.y):0,I=Math.max(0,-w),F=Math.min(p,e.height-w),B=Math.max(0,-O),D=Math.min(f,e.width-O);for(let R=I;R<F;R++)for(let P=B;P<D;P++){let Y=s[R*f+P];if(Y===y||Y>=v.length)continue;let X=v[Y];if(!X)continue;let L=((R+w)*e.width+(P+O))*4;i[L]=X[0],i[L+1]=X[1],i[L+2]=X[2],i[L+3]=255}}let o=a.createImageData(e.width,e.height);return o.data.set(i),a.putImageData(o,0,0),r})}function Ma(n){let t=n.startsWith("#")?n.slice(1):n;return t.length<6?[9,11,16]:[parseInt(t.slice(0,2),16)||0,parseInt(t.slice(2,4),16)||0,parseInt(t.slice(4,6),16)||0]}function Ht(n,t,e){let r=n.getContext("2d");if(!r||typeof r.getImageData!="function")return n;let a=n.width,i=n.height,o=r.getImageData(0,0,a,i).data,d=e(a,i);d.width=a,d.height=i;let s=d.getContext("2d");if(!s)return n;let f=s.createImageData(a,i),p=f.data,[v,y,O]=Ma(t);for(let w=0;w<i;w++)for(let I=0;I<a;I++){let F=(w*a+I)*4;o[F+3]>0?(p[F]=o[F],p[F+1]=o[F+1],p[F+2]=o[F+2],p[F+3]=o[F+3]):(I>0&&o[F-4+3]>0||I<a-1&&o[F+4+3]>0||w>0&&o[F-a*4+3]>0||w<i-1&&o[F+a*4+3]>0)&&(p[F]=v,p[F+1]=y,p[F+2]=O,p[F+3]=255)}return s.putImageData(f,0,0),d}function to(n,t,e){let r=n.getContext("2d");if(!r||typeof r.getImageData!="function")return n;let a=n.width,i=n.height,o=r.getImageData(0,0,a,i).data,d=e(a,i);d.width=a,d.height=i;let s=d.getContext("2d");if(!s)return n;let f=s.createImageData(a,i),p=f.data,[v,y,O]=Ma(t);for(let w=0;w<o.length;w+=4)o[w+3]>0&&(p[w]=v,p[w+1]=y,p[w+2]=O,p[w+3]=o[w+3]);return s.putImageData(f,0,0),d}function Oa(n){let t={};n.gearId&&(t.gear=n.gearId);let e=typeof n.dx=="number"&&Number.isFinite(n.dx)?Math.round(n.dx):0,r=typeof n.dy=="number"&&Number.isFinite(n.dy)?Math.round(n.dy):0;if(e!==0&&(t.dx=e),r!==0&&(t.dy=r),(n.layer==="back"||n.layer==="front")&&(t.layer=n.layer),n.outline&&n.outline!=="none"&&n.outline!=="auto"&&(t.outline=n.outline),n.hairLayers){let a=["hair_back","hair_bangs","hair_top"].filter(i=>n.hairLayers[i]===!1);a.length>0&&(t.hiddenHairLayers=a)}return t}function tn(n){let t=typeof n.dx=="number"&&Number.isFinite(n.dx)?Math.round(n.dx):0,e=typeof n.dy=="number"&&Number.isFinite(n.dy)?Math.round(n.dy):0,r={vfxId:n.vfxId,anchor:n.socket||"center",layer:n.layer==="back"?"back":"front",triggerFrame:typeof n.triggerFrame=="number"&&Number.isFinite(n.triggerFrame)?Math.max(0,Math.floor(n.triggerFrame)):0};return(t!==0||e!==0)&&(r.offset={x:t,y:e}),r}function no(n,t={}){let e=rt(n,t.actionName,t.directionName);if(!e)return[];let r=wa(e.entry,e.action,t.frameIndex??0),a=Ca(n),i=new Map;if(t.showWeapon){let d=Cn(n,e.action,n.weapons,"weapon",t.weaponId);d&&d.socket&&i.set(d.socket,{gearId:d.id,ov:ur(a,d),tweak:t.gearTweaks?.[d.id]})}if(t.showHeadgear){let d=Cn(n,e.action,n.hats,"hat",t.hatId);d&&d.socket&&i.set(d.socket,{gearId:d.id,ov:ur(a,d),tweak:t.gearTweaks?.[d.id]})}let o=[];for(let d of Object.keys(r)){let s=r[d];if(!s)continue;let f=i.get(d),p=(f?.ov.dx??0)+(f?.tweak?.dx??0),v=(f?.ov.dy??0)+(f?.tweak?.dy??0);o.push({id:d,label:d,x:s.x+p,y:s.y+v,layer:Sn(f?.tweak?.layer)??f?.ov.layer??(s.layer==="back"?"back":"front"),isGear:!!f})}return o}function Ia(n,t){let e=Math.max(.1,t.scale),r=t.frameW??t.viewportW,a=t.frameH??t.viewportH,i=Na(t.viewportW,t.viewportH,t.offsetY,e,r,a),o=t.canvasW??i.canvasW,d=t.canvasH??i.canvasH,s=Math.round((o-i.drawW)/2),f=Math.round((d-i.canvasH)/2)+i.drawY,p=t.pillHeight??16,v=t.minGap??20,y=t.minTop??48,O=Math.max(y+40,t.maxBottom??d-96),w=t.margin??8,I=Math.round(f+(t.footPixelY??a)*e),F=t.measureLabel??(R=>Math.round(R.length*6+10)),B=n.map(R=>{let P=t.flipped?r-R.x:R.x,Y=Math.round(s+P*e),X=Math.round(f+R.y*e),L=`${R.label} (${Math.round(R.x)},${Math.round(R.y)})`,G=Math.max(24,Math.round(F(L))),te=P<r/2?"left":"right";return{pt:R,crossX:Y,crossY:X,tag:L,pillW:G,side:te,centerY:X}}),D=[];for(let R of["left","right"]){let P=B.filter(L=>L.side===R).sort((L,G)=>L.crossY-G.crossY);if(P.length===0)continue;let Y=y-v;for(let L of P)L.centerY=Math.max(y,Math.max(Y+v,L.crossY)),Y=L.centerY;let X=O+v;for(let L=P.length-1;L>=0;L--)P[L].centerY=Math.min(O,Math.min(X-v,P[L].centerY)),X=P[L].centerY;for(let L of P){let G=Math.round(L.centerY-p/2),te=R==="left"?Math.max(w,s-14-L.pillW):Math.min(o-w-L.pillW,s+i.drawW+14),Q=R==="left"?te+L.pillW:te,ne=R==="left"?Math.max(Q+3,L.crossX-6):Math.min(Q-3,L.crossX+6);D.push({id:L.pt.id,tag:L.tag,side:R,isGear:L.pt.isGear,crossX:L.crossX,crossY:L.crossY,elbowX:ne,anchorX:Q,pillX:te,pillY:G,pillW:L.pillW,pillH:p,centerY:L.centerY})}}return{pixelGrid:e>=4,baselineY:I,frameX:s,frameY:f,frameW:i.drawW,frameH:i.drawH,labels:D}}function nn(n,t={}){if(n.length===0)throw new Error("No frames available to export");let e=Math.max(1,Math.min(4,Math.round(t.scale??1))),r=t.createCanvas||Dt(),a=t.outlineHex?n.map(f=>Ht(f,t.outlineHex,r)):n,i=Math.max(...a.map(f=>f.width)),o=Math.max(...a.map(f=>f.height)),d=r(i*a.length*e,o*e);d.width=i*a.length*e,d.height=o*e;let s=d.getContext("2d");if(!s)throw new Error("2D canvas context is unavailable");s.imageSmoothingEnabled=!1,s.clearRect(0,0,d.width,d.height);for(let f=0;f<a.length;f++){let p=a[f],v=f*i*e;t.flipped&&typeof s.save=="function"&&typeof s.translate=="function"&&typeof s.scale=="function"&&typeof s.restore=="function"?(s.save(),s.translate(v+i*e,0),s.scale(-1,1),s.drawImage(p,0,0,p.width*e,p.height*e),s.restore()):s.drawImage(p,v,0,p.width*e,p.height*e)}return d}function ro(n,t={}){let e=nn(n,t);if(typeof e.toDataURL!="function")throw new Error("Canvas toDataURL is unavailable");return e.toDataURL("image/png")}function La(n,t,e){let r=n.strip;if(!r||typeof r.indices!="string")throw new Error("VFX asset is missing strip");let{cell:a,stripWidth:i,stripHeight:o,frameCount:d}=hr(n.cell,r,32,"VFX"),s=Mn(r,i*o),f=Xe(t||we,r,null),p=typeof r.transparentIndex=="number"?r.transparentIndex:-1,v=[];for(let O=0;O<d;O++)v.push({width:a,height:o,layers:[{kind:"vfx",width:a,height:o,indices:gr(s,i,O*a,a,o),palette:f,transparentIndex:p}]});let y={actionName:"vfx",directionKey:null,outfit:"",composition:"layered",lut:t||we,frameCount:d,frameDuration:typeof n.frameDurationMs=="number"&&n.frameDurationMs>0?n.frameDurationMs:70,loop:n.loop!==!1,frameW:a,frameH:o,source:"base",outfitIds:[],frames:v};return{id:typeof n.id=="string"?n.id:"",label:typeof n.label=="string"?n.label:typeof n.id=="string"?n.id:"",frames:On(y,e),frameDuration:y.frameDuration,loop:y.loop,cell:a,frameW:a,frameH:o,frameCount:d}}function ao(n,t,e,r){let a=e?.vfx;return(r&&a&&Object.hasOwn(a,r)&&Array.isArray(a[r])?a[r]:n&&n.taxonomy&&Array.isArray(n.taxonomy.vfxRefs)?n.taxonomy.vfxRefs:[]).filter(o=>!(!o||typeof o.vfxId!="string"||typeof o.triggerFrame=="number"&&t<o.triggerFrame||typeof o.endFrame=="number"&&t>o.endFrame))}function mt(n){return String(n).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}function Ea(n){let t=String(n.id??"rig"),e=n.src||`/api/rigs/${encodeURIComponent(t)}`,r=`pxs-rig-${t.replace(/[^a-zA-Z0-9_-]/g,"_")}`,a=Number.isFinite(Number(n.scale))&&Number(n.scale)>0?Number(n.scale):4,i=String(n.action??"idle"),o=String(n.direction??"S"),d=String(n.palette??we),s=String(n.outfit??"none"),f=[`id="${mt(r)}"`,`src="${mt(e)}"`,`action="${mt(i)}"`,`direction="${mt(o)}"`,`palette="${mt(d)}"`,`outfit="${mt(s)}"`,`scale="${mt(a)}"`].join(" "),p=[`action: ${JSON.stringify(i)}`,`direction: ${JSON.stringify(o)}`,`palette: ${JSON.stringify(d)}`,`outfit: ${JSON.stringify(s)}`,`scale: ${a}`].join(", "),v=["import { loadRig, mountRig } from \'pxs-gen\';",`const bundle = await loadRig(${JSON.stringify(e)});`,"const canvas = document.createElement(\'canvas\');",`canvas.id = ${JSON.stringify(`${r}-canvas`)};`,"document.body.append(canvas);",`mountRig(canvas, bundle, { ${p} });`].join(`\n`);return{html:`<pxs-rig ${f}></pxs-rig>`,js:v}}function io(n,t,e,r){if(e<=0)return 0;let a=Math.max(1,t),i=Math.floor(n/a);return r?(i%e+e)%e:Math.max(0,Math.min(i,e-1))}function oo(n,t,e,r,a,i){if(!i||r<=0)return{elapsed:n,playing:i};let o=n+t,d=i;if(!a){let s=Math.max(0,r-1)*e;o>=s+e&&(o=s,d=!1)}return{elapsed:o,playing:d}}function bt(n){let t=n.viewport&&typeof n.viewport=="object"?n.viewport:{},e=typeof n.cell=="number"&&Number.isFinite(n.cell)&&n.cell>0?Math.min(nt,Math.floor(n.cell)):64,r=typeof t.width=="number"&&Number.isFinite(t.width)&&t.width>0?t.width:e,a=typeof t.height=="number"&&Number.isFinite(t.height)&&t.height>0?t.height:r,i=Math.min(vn,r),o=Math.min(vn,a),d=typeof t.baseOffsetY=="number"&&Number.isFinite(t.baseOffsetY)?t.baseOffsetY:0,s=Math.max(-vn,Math.min(vn,d));return{viewportW:i,viewportH:o,offsetY:s}}function so(n,t,e=240,r=6){return Math.max(1,Math.min(r,Math.floor(e/Math.max(1,n,t))))}function Na(n,t,e,r,a,i){let o=Math.max(.1,r);return{viewportW:n,viewportH:t,offsetY:e,scale:o,canvasW:Math.max(1,Math.round(n*o)),canvasH:Math.max(1,Math.round(t*o)),frameW:a,frameH:i,drawX:Math.max(0,Math.round((n-a)/2*o)),drawY:Math.round(e*o),drawW:Math.max(1,Math.round(a*o)),drawH:Math.max(1,Math.round(i*o))}}var _t=class{constructor(t,e={}){M(this,"canvas");M(this,"ctx");M(this,"createCanvas");M(this,"maxScale");M(this,"minScale");M(this,"onFrame");M(this,"rig",null);M(this,"actionName",null);M(this,"directionKey",null);M(this,"requestedOutfit","");M(this,"lut",we);M(this,"scale",1);M(this,"playing",!0);M(this,"flipped",!1);M(this,"playbackSpeed",1);M(this,"forceLoop",!1);M(this,"showWeapon",!1);M(this,"showHeadgear",!1);M(this,"showVfx",!1);M(this,"weaponId",null);M(this,"hatId",null);M(this,"onionSkin",!1);M(this,"onionPrevColor","#38bdf8");M(this,"onionNextColor","#f59e0b");M(this,"outlinePreset","none");M(this,"outlineBackdrop","darkroom");M(this,"gearTweaks",{});M(this,"comparingOriginal",!1);M(this,"hairVisibility",{});M(this,"vfxOverlay",null);M(this,"vfxOverlayFrame",null);M(this,"vfxBank",null);M(this,"elapsed",0);M(this,"lastTs",0);M(this,"raf",0);M(this,"plan",null);M(this,"frames",[]);M(this,"frameDuration",180);M(this,"loop",!0);M(this,"frameW",0);M(this,"frameH",0);M(this,"viewportW",64);M(this,"viewportH",64);M(this,"offsetY",0);M(this,"cache",new Map);M(this,"postCache",new Map);this.canvas=t;let r=t.getContext("2d");if(!r)throw new Error("2D canvas context is unavailable");this.ctx=r,this.createCanvas=e.createCanvas||Dt(e.document),this.maxScale=typeof e.maxScale=="number"&&e.maxScale>0?e.maxScale:6,this.minScale=typeof e.minScale=="number"&&e.minScale>0?e.minScale:1,this.scale=typeof e.scale=="number"&&e.scale>0?e.scale:1,this.vfxBank=e.vfxBank??null,this.onFrame=e.onFrame}setRig(t,e={}){let r=Ze(t);if(r.length===0)throw new Error("rig has no actions");this.stop(),this.rig=t,this.cache.clear(),this.postCache.clear(),this.weaponId=null,this.hatId=null,this.gearTweaks={},this.comparingOriginal=!1,this.hairVisibility={},this.vfxOverlay=null,this.vfxOverlayFrame=null;let a=e.actionName&&r.includes(e.actionName)?e.actionName:r.includes("idle")?"idle":r[0],i=bt(t);this.viewportW=i.viewportW,this.viewportH=i.viewportH,this.offsetY=i.offsetY,this.lut=e.lutName||we,this.requestedOutfit=e.outfitName||"",this.actionName=a,this.directionKey=this.pickDirection(a,e.directionName||null),e.keepScale||(this.scale=Math.max(this.minScale,Math.min(this.maxScale,so(this.viewportW,this.viewportH,240,this.maxScale)))),this.elapsed=0,this.lastTs=0,this.playing=!0,this.applyFrames(),this.draw()}pickDirection(t,e){let r=this.rig&&this.rig.actions?this.rig.actions[t]:void 0,a=Tt(r);return a.length===0?null:e&&a.includes(e)?e:a.includes("S")?"S":a[0]}actions(){return Ze(this.rig)}directions(){let t=this.rig&&this.rig.actions&&this.actionName?this.rig.actions[this.actionName]:void 0;return Tt(t)}outfits(){return this.plan?this.plan.outfitIds.slice():[]}resolvedOutfit(){return this.plan?this.plan.outfit:""}resolvedComposition(){return this.plan?this.plan.composition:"layered"}frameCount(){return this.frames.length}selectAction(t){this.rig&&this.actions().includes(t)&&(this.actionName=t,this.directionKey=this.pickDirection(t,this.directionKey),this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectDirection(t){!this.rig||!this.actionName||this.directions().includes(t)&&(this.directionKey=t,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectOutfit(t){this.requestedOutfit=t||"",this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}selectLut(t){this.lut=t||we,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}setScale(t){let e=Number(t);!Number.isFinite(e)||e<this.minScale||(this.scale=Math.min(this.maxScale,e),this.draw())}setShowWeapon(t){this.showWeapon=!!t,this.refreshFrames()}setShowHeadgear(t){this.showHeadgear=!!t,this.refreshFrames()}setShowVfx(t){this.showVfx=!!t,this.refreshFrames()}listWeapons(){return at(this.rig)}setWeaponId(t){this.weaponId=t&&t.length>0?t:null,this.showWeapon=!!this.weaponId,this.refreshFrames(!0)}setHatId(t){this.hatId=t&&t.length>0?t:null,this.showHeadgear=!!this.hatId,this.refreshFrames(!0)}setPlaybackSpeed(t){let e=Number(t);!Number.isFinite(e)||e<=0||(this.playbackSpeed=Math.max(.1,Math.min(4,e)))}setForceLoop(t){this.forceLoop=!!t}effectiveLoop(){return this.loop||this.forceLoop}setOnionSkin(t){this.onionSkin=!!t,this.draw()}setOnionColors(t,e){t&&(this.onionPrevColor=t),e&&(this.onionNextColor=e),this.postCache.clear(),this.onionSkin&&this.draw()}setOutlinePreset(t,e){this.outlinePreset=t,e&&(this.outlineBackdrop=e),this.postCache.clear(),this.draw()}setOutlineBackdrop(t){this.outlineBackdrop!==t&&(this.outlineBackdrop=t,this.outlinePreset==="auto"&&(this.postCache.clear(),this.draw()))}setGearTweak(t,e){let r=this.gearTweaks[t]||{dx:0,dy:0,layer:null};this.gearTweaks[t]={dx:typeof e.dx=="number"&&Number.isFinite(e.dx)?Math.round(e.dx):r.dx,dy:typeof e.dy=="number"&&Number.isFinite(e.dy)?Math.round(e.dy):r.dy,layer:e.layer!==void 0?e.layer:r.layer},this.refreshFrames(!0)}resetGearTweak(t){delete this.gearTweaks[t],this.refreshFrames(!0)}clearGearTweaks(){this.gearTweaks={},this.refreshFrames(!0)}setComparingOriginal(t){let e=!!t;this.comparingOriginal!==e&&(this.comparingOriginal=e,this.refreshFrames(!0))}setHairLayerVisibility(t,e){this.hairVisibility[t]=!!e,this.refreshFrames(!0)}setVfxOverlay(t){this.vfxOverlay=t&&t.vfxId?{...t}:null,this.refreshFrames(!0)}setVfxOverlayFrame(t){this.vfxOverlayFrame=typeof t=="number"&&Number.isFinite(t)?Math.floor(t):null,this.vfxOverlay&&this.refreshFrames(!0)}getInspectPoints(){return this.rig?no(this.rig,{actionName:this.actionName,directionName:this.directionKey,frameIndex:this.currentFrameIndex(),weaponId:this.weaponId,hatId:this.hatId,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,gearTweaks:this.comparingOriginal?null:this.gearTweaks}):[]}exportSpriteStrip(t=1){let e=this.comparingOriginal?null:Ft(this.outlinePreset,this.outlineBackdrop);return nn(this.frames,{scale:t,outlineHex:e,flipped:this.flipped,createCanvas:this.createCanvas})}exportSpriteStripDataUrl(t=1){let e=this.comparingOriginal?null:Ft(this.outlinePreset,this.outlineBackdrop);return ro(this.frames,{scale:t,outlineHex:e,flipped:this.flipped,createCanvas:this.createCanvas})}setFlip(t){this.flipped=!!t,this.draw()}toggleFlip(){return this.flipped=!this.flipped,this.draw(),this.flipped}refreshFrames(t=!1){t||(this.elapsed=0,this.lastTs=0),this.postCache.clear(),this.applyFrames(),this.draw()}currentCacheKey(){let t=this.comparingOriginal?"orig":JSON.stringify(this.gearTweaks),e=JSON.stringify(this.hairVisibility),r=this.vfxOverlay?`${this.vfxOverlay.vfxId}:${this.vfxOverlay.socket||""}:${this.vfxOverlay.layer||""}:${this.vfxOverlay.triggerFrame||0}:${this.vfxOverlay.dx||0}:${this.vfxOverlay.dy||0}:${this.vfxOverlayFrame??""}`:"-";return[this.actionName,this.directionKey||"-",this.lut,this.requestedOutfit||"-",this.showWeapon?`w:${this.weaponId||"*"}`:"-",this.showHeadgear?`h:${this.hatId||"*"}`:"-",this.showVfx?"v":"-",t,e,r].join("|")}applyFrames(){if(!this.rig||!this.actionName)return;let t=this.currentCacheKey(),e=this.cache.get(t);if(!e){this.cache.size>24&&this.cache.clear();let r=gt(this.rig,{actionName:this.actionName,directionName:this.directionKey,outfitName:this.requestedOutfit,lutName:this.lut,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,showVfx:this.showVfx,vfxBank:this.vfxBank,weaponId:this.weaponId,hatId:this.hatId,gearTweaks:this.comparingOriginal?null:this.gearTweaks,hairVisibility:this.hairVisibility,vfxOverlay:this.vfxOverlay,vfxOverlayFrame:this.vfxOverlayFrame}),a=On(r,this.createCanvas);e={plan:r,frames:a},this.cache.set(t,e)}this.plan=e.plan,this.frames=e.frames,this.frameDuration=e.plan.frameDuration,this.loop=e.plan.loop,this.frameW=e.plan.frameW,this.frameH=e.plan.frameH,e.plan.directionKey&&e.plan.directionKey!==this.directionKey&&(this.directionKey=e.plan.directionKey)}currentFrameIndex(){return io(this.elapsed,this.frameDuration,this.frames.length,this.effectiveLoop())}postFrame(t,e,r,a){let i=`${t}|${this.currentCacheKey()}|${e}|${a}`,o=this.postCache.get(i);if(o)return o;this.postCache.size>48&&this.postCache.clear();let d=t==="outline"?Ht(r,a,this.createCanvas):to(r,a,this.createCanvas);return this.postCache.set(i,d),d}draw(){if(this.frames.length===0)return;let t=this.frames.length,e=Math.max(0,Math.min(t-1,this.currentFrameIndex())),r=this.frames[e],a=this.comparingOriginal?null:Ft(this.outlinePreset,this.outlineBackdrop),i=a?this.postFrame("outline",e,r,a):r,o=Na(this.viewportW,this.viewportH,this.offsetY,this.scale,this.frameW,this.frameH);(this.canvas.width!==o.canvasW||this.canvas.height!==o.canvasH)&&(this.canvas.width=o.canvasW,this.canvas.height=o.canvasH),this.ctx.imageSmoothingEnabled=!1,this.ctx.clearRect(0,0,o.canvasW,o.canvasH);let d=this.flipped&&typeof this.ctx.save=="function"&&typeof this.ctx.translate=="function"&&typeof this.ctx.scale=="function"&&typeof this.ctx.restore=="function";d&&(this.ctx.save(),this.ctx.translate(o.canvasW,0),this.ctx.scale(-1,1));let s=typeof this.ctx.globalAlpha=="number";if(this.onionSkin&&t>1){let f=(e-1+t)%t,p=(e+1)%t,v=this.postFrame("prev",f,this.frames[f],this.onionPrevColor),y=this.postFrame("next",p,this.frames[p],this.onionNextColor);s&&(this.ctx.globalAlpha=.34),this.ctx.drawImage(v,o.drawX,o.drawY,o.drawW,o.drawH),s&&(this.ctx.globalAlpha=.28),this.ctx.drawImage(y,o.drawX,o.drawY,o.drawW,o.drawH),s&&(this.ctx.globalAlpha=1)}this.ctx.drawImage(i,o.drawX,o.drawY,o.drawW,o.drawH),d&&this.ctx.restore(),this.onFrame&&this.onFrame(e,t)}play(){if(!this.playing){let t=this.frames.length;!this.effectiveLoop()&&this.elapsed>=this.frameDuration*Math.max(0,t-1)&&(this.elapsed=0),this.lastTs=0}return this.playing=!0,this.startLoop(),!0}pause(){return this.playing=!1,!1}toggle(){return this.playing?this.pause():this.play()}stepFrame(t=1){this.playing=!1;let e=this.frames.length;if(e===0)return;let a=((this.currentFrameIndex()+t)%e+e)%e;this.elapsed=a*this.frameDuration,this.lastTs=0,this.draw()}seekFrame(t,e=!1){e||(this.playing=!1);let r=this.frames.length;if(r===0)return;let a=Math.max(0,Math.min(r-1,Math.floor(t)));this.elapsed=a*this.frameDuration,this.lastTs=0,this.draw()}setFrameIndex(t,e=!1){this.seekFrame(t,e)}startLoop(){this.raf||!this.rig||typeof requestAnimationFrame=="function"&&(this.raf=requestAnimationFrame(t=>this.tick(t)))}tick(t){this.raf=0,this.lastTs===0&&(this.lastTs=t);let e=Math.min(250,Math.max(0,t-this.lastTs));if(this.lastTs=t,this.playing&&this.frames.length>0){let r=this.currentFrameIndex(),a=oo(this.elapsed,e*this.playbackSpeed,this.frameDuration,this.frames.length,this.effectiveLoop(),this.playing);this.elapsed=a.elapsed,this.playing=a.playing,(this.currentFrameIndex()!==r||!this.playing)&&this.draw()}this.rig&&this.playing&&(this.raf=requestAnimationFrame(r=>this.tick(r)))}stop(){this.raf&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(this.raf),this.raf=0}};function fe(n){return n!==null&&typeof n=="object"&&!Array.isArray(n)}var lo="2026-01-26",co="ui/message",yr="ui/notifications/host-context-changed",uo="com.google.antigravity/resources";function vr(n){return{role:"user",content:[{type:"text",text:String(n)}]}}function Le(n,t=64){let e=String(n??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim();return e.length>t?e.slice(0,Math.max(1,t-3))+"...":e}function wr(n){if(!fe(n))return!1;let t=n[uo];return fe(t)&&!!t.write}var xr=class{constructor(t={}){M(this,"pending",new Map);M(this,"handlers",new Map);M(this,"win");M(this,"postFn");M(this,"timeoutMs");M(this,"setTimer");M(this,"clearTimer");M(this,"seq",0);M(this,"closed",!1);M(this,"hostCapabilities",{});M(this,"hostContext",{});M(this,"hostWritable",!1);M(this,"onMessageBound");this.win=t.window!==void 0?t.window:typeof window<"u"?window:null,this.postFn=t.postMessage,this.timeoutMs=typeof t.timeoutMs=="number"&&t.timeoutMs>0?t.timeoutMs:15e3;let e=typeof setTimeout=="function"?setTimeout:void 0,r=typeof clearTimeout=="function"?clearTimeout:void 0;this.setTimer=t.setTimer||(e?(i,o)=>e(i,o):()=>{});let a=r?i=>r(i):()=>{};this.clearTimer=t.clearTimer||a,this.onMessageBound=i=>this.handleIncoming(i&&i.data),this.win&&typeof this.win.addEventListener=="function"&&this.win.addEventListener("message",this.onMessageBound)}post(t){if(this.postFn){this.postFn(t);return}this.win?.parent&&typeof this.win.parent.postMessage=="function"&&this.win.parent.postMessage(t,"*")}handleIncoming(t){if(!fe(t)||t.jsonrpc!=="2.0")return;let e=typeof t.id=="string"||typeof t.id=="number"||t.id===null?t.id:void 0;if(e!=null&&this.pending.has(e)){let r=this.pending.get(e);this.pending.delete(e),r.timer!==void 0&&this.clearTimer(r.timer),fe(t.error)?r.reject(new Error(String(t.error.message||"Host error"))):r.resolve(t.result);return}if(typeof t.method=="string"&&t.method.length>0){let r=fe(t.params)?t.params:{};t.method===yr&&this.adoptHostContext(r);let a=t.method===yr?{...this.hostContext}:r,i=this.handlers.get(t.method);if(i)for(let d of[...i])d(a);let o=this.handlers.get("*");if(o)for(let d of[...o])d({method:t.method,params:a})}}adoptHostContext(t){this.hostContext={...this.hostContext,...t},typeof t.theme=="string"&&typeof document<"u"&&document.documentElement&&(document.documentElement.dataset.theme=t.theme),this.hostWritable=wr(this.hostContext)}request(t,e,r){if(this.closed)return Promise.reject(new Error("Bridge is closed"));let a=++this.seq;return new Promise((i,o)=>{let d=typeof r=="number"&&r>0?r:this.timeoutMs,s=this.setTimer(()=>{this.pending.has(a)&&(this.pending.delete(a),o(new Error(`Host request timed out: ${t}`)))},d);this.pending.set(a,{resolve:p=>i(p),reject:o,timer:s});let f={jsonrpc:"2.0",id:a,method:t};e!==void 0&&(f.params=e),this.post(f)})}notify(t,e){if(this.closed)return;let r={jsonrpc:"2.0",method:t};e!==void 0&&(r.params=e),this.post(r)}on(t,e){let r=this.handlers.get(t);return r||(r=new Set,this.handlers.set(t,r)),r.add(e),()=>{r.delete(e)}}onHostContextChanged(t){return this.on(yr,e=>t(e))}async initialize(t,e,r){let a=await this.request("ui/initialize",{protocolVersion:lo,appInfo:{name:t,version:e},appCapabilities:{availableDisplayModes:r||["inline","fullscreen","pip"]}}),i=fe(a)?a:{};return fe(i.hostCapabilities)&&(this.hostCapabilities=i.hostCapabilities),fe(i.hostContext)&&this.adoptHostContext(i.hostContext),this.notify("ui/notifications/initialized",{}),a}sendMessage(t){return this.request(co,vr(t))}sendSizeChanged(t,e){this.notify("ui/notifications/size-changed",{width:Math.max(1,Math.ceil(t)||360),height:Math.max(1,Math.ceil(e)||240)})}pendingCount(){return this.pending.size}close(){if(!this.closed){this.closed=!0,this.win&&typeof this.win.removeEventListener=="function"&&this.win.removeEventListener("message",this.onMessageBound);for(let[,t]of this.pending)t.timer!==void 0&&this.clearTimer(t.timer),t.reject(new Error("Bridge closed"));this.pending.clear(),this.handlers.clear()}}};function Ra(n){return new xr(n)}var Ta="en-US";function In(n,t){let e=t!==void 0?t:typeof navigator<"u"?navigator:void 0,r=[n];e&&(Array.isArray(e.languages)&&e.languages.length>0&&r.push(e.languages[0]),r.push(e.language));for(let a of r){if(typeof a!="string")continue;let i=a.trim();if(i)return/^zh/i.test(i)?"zh-CN":"en-US"}return Ta}function Aa(n,t){let e=fe(n)?n:{};return In(e.locale,t)}var _a={useInProject:"Use in Project",refine:"Refine…",getCode:"Get Code",details:"Details",send:"Send",cancel:"Cancel",copy:"Copy",copied:"Copied",close:"Close",play:"Play",pause:"Pause",prevFrame:"Previous frame",nextFrame:"Next frame",flip:"Flip horizontal",zoomOut:"Zoom out",zoomIn:"Zoom in",zoomAuto:"Auto fit",backdrop:"Backdrop",bdDarkroom:"Darkroom backdrop",bdPaper:"Warm paper backdrop",bdAlpha:"Alpha grid backdrop",motion:"Motion",direction:"Direction",palette:"Palette",outfit:"Outfit",baseOutfit:"Base body",layers:"Layers",weapon:"Weapon",headgear:"Headgear",vfx:"VFX",vfxHintOn:"VFX overlay enabled",vfxHintIdle:"Visible on run, skid, roll, exhaust, attack, cast",fullHeadHint:"Full-head outfit covers standard headgear slot",frameOf:"Frame {i} / {n}",defaultOutfitClean:"Matches saved default outfit",dirtyOutfitLabel:"Unsaved default outfit change",baseBodyCannotSave:"Base body cannot be saved as default",readOnlySaveHint:"Host is read-only — cannot save",timelineLabel:"Frame timeline",frameLabel:"Frame {n}",saveDefaultOutfit:"Save as Default Outfit",saving:"Saving…",savedDefaultOutfit:"Saved as default outfit",saveOverrides:"Save",savedOverrides:"Saved overrides",saveReadOnlyBuiltin:"Built-in demo is read-only",saveConflict:"File changed on disk — reload first",conflictTitle:"File changed on disk since you opened it.",reloadFile:"Reload File",conflictReloaded:"Reloaded latest file from disk",emptyTitle:"No project characters yet",emptyDesc:"Ask the agent to generate a character, or browse a Starter Demo to test playback right away.",emptyCta:"Open Starter Demo",refinePlaceholder:"Describe what to adjust…",chipSilhouette:"Silhouette",chipMotion:"Motion",chipColors:"Colors",chipOutfit:"Outfit",catLocomotion:"Locomotion",catCombat:"Combat",catDefense:"Defense",catReaction:"Reaction",catOther:"Other",palOriginal:"Original",palEmber:"Ember",palFrost:"Frost",palForest:"Forest",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"Relative path from workspace",builtinCodeNote:"Built-in demo (not a workspace file)",specTitle:"Specs",specId:"ID",specPipeline:"Pipeline",pipelineModular:"Zero-AIGC Modular 64×64",pipelineNb3:"PXS-Rig (AIGC-Native / Starter)",specProfile:"Profile",specCell:"Cell",specViewport:"Viewport",specActions:"Actions",specOutfits:"Outfits",specFrameDuration:"Frame Duration",specSchema:"Format",specSize:"File Size",specPath:"Path",shortcutsTitle:"Shortcuts",kbSpace:"Play / Pause",kbArrows:"Step frames",kbFlip:"Flip",kbBg:"Backdrop",kbEsc:"Close panel",kbEnter:"Send note",yourProject:"Your Project",starterDemos:"Starter Demos",refresh:"Refresh list",switchChar:"Switch character",switchAction:"Switch motion",projectRigs:"Project Rigs",library:"Library",open1to1:"Inspect 1:1",openInWorkbench:"Playtest in Workbench",backToHub:"← Global Hub",modularRefBadge:"Zero-AIGC Modular 64",modularGroupLabel:"Zero-AIGC Modular 64×64",hubTitle:"PXS Global Hub",hubSubtitle:"Cross-project shared assets & skills · no workspace needed",secPipelines:"Two Creation Pipelines · One PXS-Rig Protocol",secPipelinesDesc:"Both pipelines emit identical .pxsrig bundles for Studio and runtime",secModular:"Zero-AIGC 64×64 Modular Recipes",secModularDesc:"Compiled live · 11 listed → 13 compiled actions · zero AIGC calls",secSkills:"Skills Quick Start",secSkillsDesc:"One-click starter prompts to paste into chat",copyPrompt:"Copy Prompt",secVfx:"Shared VFX Library",secVfxDesc:"19 public pxs-vfx assets · animated grid",vfxFilterAll:"All",vfxFilterLoop:"Loop",vfxFilterOnce:"Once",vfxFilterCombat:"Combat",vfxFilterMove:"Move & Env",secProfiles:"AIGC-Native Starter Templates",secProfilesDesc:"8 built-in specs · loaded on demand",starterRefBadge:"Starter reference",starterCliLabel:"CLI command",copyCliCmd:"Copy CLI Command",secRef:"Shared Reference",secActions:"Action Categories (14)",secPalettes:"Shared Palettes (4)",vfxLoop:"Loop",vfxOnce:"One-shot",vfxFrames:"{n} frames",vfxDuration:"{ms} ms/frame",vfxCopyId:"Copy VFX ID",vfxCopyBind:"Copy Binding JSON",appearance:"Appearance",appearanceCollapse:"Collapse appearance panel",appearanceExpand:"Expand appearance panel",speed:"Playback speed",loopToggle:"Loop playback",scrubTimeline:"Scrub frame timeline",railVfx:"Shared VFX Library",railTweak:"Socket & Layer Tweak",railOnion:"Onion Skin",railInspect:"Inspect Overlay",railExport:"Export PNG & GIF",vfxDrawerEmpty:"Select a VFX card to overlay it live on the character.",vfxSocket:"Socket",vfxLayer:"Layer",vfxTriggerFrame:"Trigger frame",vfxClear:"Clear Overlay",vfxSendBind:"Send Binding JSON",tweakTargetGear:"Target gear",tweakDragHint:"Drag on canvas or use Arrow keys (±1px / Shift ±5px)",tweakLayer:"Layer",layerBack:"Back",layerFront:"Front",tweakOutline:"1px Outline",outlineNone:"None",outlineAuto:"Auto",outlineCharcoal:"Charcoal",outlineUmber:"Umber",outlineChalk:"Chalk",hairLayersTitle:"Hair Layers",hairLayersEmpty:"No separate hairLayers in this rig.",hairBack:"Back hair",hairBangs:"Bangs",hairTop:"Top hair",tweakCompare:"Hold to Compare",tweakComparing:"Showing original",tweakReset:"Reset",tweakCopyDelta:"Copy Delta JSON",tweakSendDelta:"Send Delta JSON",tweakNoGear:"No equipped gear to tweak on this rig.",exportTitle:"Export PNG & GIF",exportFormat:"Format",exportFmtPng:"PNG Strip",exportFmtGif:"Transparent GIF",exportScale:"Export scale",exportDownload:"Download PNG Strip",exportDownloadGif:"Download GIF",inspectBase:"base y={y}",inspectGridHint:"Pixel grid enabled at ≥4×",kbNudge:"Nudge gear ±1px (Tweak open)",kbNudgeFast:"Nudge gear ±5px",copiedItem:"Copied {item}",sentToChat:"Sent to chat",slotAll:"None"},fo={useInProject:"集成到项目",refine:"微调…",getCode:"获取代码",details:"详情",send:"发送",cancel:"取消",copy:"复制",copied:"已复制",close:"关闭",play:"播放",pause:"暂停",prevFrame:"上一帧",nextFrame:"下一帧",flip:"水平翻转",zoomOut:"缩小",zoomIn:"放大",zoomAuto:"自适应",backdrop:"背景",bdDarkroom:"暗房背景",bdPaper:"暖纸草稿背景",bdAlpha:"透明棋盘格",motion:"动作",direction:"方向",palette:"配色",outfit:"装扮",baseOutfit:"基础素体",layers:"图层",weapon:"武器",headgear:"头饰",vfx:"特效",vfxHintOn:"已开启特效叠加",vfxHintIdle:"在奔跑、急停、翻滚、力竭、攻击、施法动作中生效",fullHeadHint:"当前为全头盔装扮，会覆盖常规头饰槽位",frameOf:"帧 {i} / {n}",defaultOutfitClean:"当前与默认装扮一致",dirtyOutfitLabel:"默认装扮尚未保存",baseBodyCannotSave:"基础素体不可设为默认装扮",readOnlySaveHint:"宿主为只读，无法保存",timelineLabel:"帧时间轴",frameLabel:"第 {n} 帧",saveDefaultOutfit:"设为默认装扮",saving:"保存中…",savedDefaultOutfit:"已设为默认装扮",saveOverrides:"保存",savedOverrides:"已保存配置",saveReadOnlyBuiltin:"内置示例只读",saveConflict:"文件已被修改，请先重新加载",conflictTitle:"文件在打开后已被磁盘上的其他修改更新。",reloadFile:"重新加载",conflictReloaded:"已重新加载最新文件",emptyTitle:"当前项目还没有角色",emptyDesc:"可以在对话中让 Agent 生成角色，或先打开内置示例体验播放效果。",emptyCta:"打开内置示例",refinePlaceholder:"输入你想调整的细节…",chipSilhouette:"轮廓",chipMotion:"动作",chipColors:"配色",chipOutfit:"装扮",catLocomotion:"移动",catCombat:"战斗",catDefense:"防御",catReaction:"受击",catOther:"其他",palOriginal:"原色",palEmber:"余烬",palFrost:"霜蓝",palForest:"林绿",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"相对工作区路径",builtinCodeNote:"内置示例（非工作区文件）",specTitle:"技术规格",specId:"标识 ID",specPipeline:"生产管线",pipelineModular:"零 AIGC 模块化 64×64",pipelineNb3:"PXS-Rig（AIGC 原生 / 内置模板）",specProfile:"规格档位",specCell:"单格尺寸",specViewport:"视口尺寸",specActions:"动作数量",specOutfits:"装扮数量",specFrameDuration:"帧间隔",specSchema:"格式版本",specSize:"文件大小",specPath:"文件路径",shortcutsTitle:"键盘快捷键",kbSpace:"播放 / 暂停",kbArrows:"逐帧",kbFlip:"翻转",kbBg:"背景",kbEsc:"关闭浮层",kbEnter:"发送微调",yourProject:"项目角色",starterDemos:"内置示例",refresh:"刷新列表",switchChar:"切换角色",switchAction:"切换动作",projectRigs:"项目角色",library:"角色库",open1to1:"1:1 查看",openInWorkbench:"在工作台试玩",backToHub:"← 返回总控台",modularRefBadge:"零 AIGC 模块化 64",modularGroupLabel:"零 AIGC 模块化 64×64",hubTitle:"PXS 全局工具箱",hubSubtitle:"跨项目共享资产与技能 · 无需打开工作区",secPipelines:"两条创作管线 · 同一 PXS-Rig 协议",secPipelinesDesc:"两条管线输出完全相同的 .pxsrig 包，共用同一 Studio 与运行时",secModular:"零 AIGC 64×64 模块化配方",secModularDesc:"实时编译 · 配方 11 项 → 编译 13 动作 · 零 AIGC 调用",secSkills:"技能速查",secSkillsDesc:"一键复制起手 Prompt 粘贴至对话",copyPrompt:"复制 Prompt",secVfx:"公共特效库",secVfxDesc:"19 个公共特效 · 实时动画预览",vfxFilterAll:"全部",vfxFilterLoop:"循环",vfxFilterOnce:"单次",vfxFilterCombat:"战斗斩击",vfxFilterMove:"移动与环境",secProfiles:"AIGC 原生内置模板",secProfilesDesc:"8 套内置规格 · 按需加载",starterRefBadge:"选型参考模板",starterCliLabel:"CLI 命令",copyCliCmd:"复制 CLI 命令",secRef:"共享参考",secActions:"动作分类 (14)",secPalettes:"共享配色 (4)",vfxLoop:"循环",vfxOnce:"单次",vfxFrames:"{n} 帧",vfxDuration:"{ms} ms/帧",vfxCopyId:"复制 ID",vfxCopyBind:"复制绑定 JSON",appearance:"外观",appearanceCollapse:"收起外观面板",appearanceExpand:"展开外观面板",speed:"播放倍速",loopToggle:"循环播放",scrubTimeline:"拖拽搓帧时间轴",railVfx:"公共特效库",railTweak:"组件微调",railOnion:"洋葱皮",railInspect:"审片辅助",railExport:"导出 PNG 与透明 GIF",vfxDrawerEmpty:"点击任意特效卡片即可实时试挂到当前角色。",vfxSocket:"挂点",vfxLayer:"层级",vfxTriggerFrame:"触发帧",vfxClear:"清除试挂",vfxSendBind:"发送绑定 JSON",tweakTargetGear:"目标组件",tweakDragHint:"画布直接拖拽，或方向键微调（±1px / Shift ±5px）",tweakLayer:"前后层级",layerBack:"后层",layerFront:"前层",tweakOutline:"1px 外描边",outlineNone:"无",outlineAuto:"自适应深色",outlineCharcoal:"炭黑",outlineUmber:"深褐",outlineChalk:"浅粉笔色",hairLayersTitle:"头发三层显隐",hairLayersEmpty:"当前角色无独立 hairLayers。",hairBack:"后发",hairBangs:"刘海",hairTop:"头顶",tweakCompare:"按住对比原态",tweakComparing:"正在显示原态",tweakReset:"复位",tweakCopyDelta:"复制 Delta JSON",tweakSendDelta:"发送 Delta JSON",tweakNoGear:"当前未佩戴可微调组件。",exportTitle:"导出 PNG 与透明 GIF",exportFormat:"格式",exportFmtPng:"PNG 条带",exportFmtGif:"透明 GIF",exportScale:"导出倍率",exportDownload:"下载 PNG 条带",exportDownloadGif:"下载透明 GIF",inspectBase:"基准 y={y}",inspectGridHint:"≥4× 缩放自动开启像素网格",kbNudge:"微调挂点 ±1px（微调抽屉打开时）",kbNudgeFast:"微调挂点 ±5px",copiedItem:"已复制 {item}",sentToChat:"已发送至对话",slotAll:"无"},Fa={"en-US":_a,"zh-CN":fo};function W(n,t,e){let r=Fa[n]||Fa[Ta],a=_a,i=r[t]??a[t]??t;if(e)for(let o of Object.keys(e))i=i.split(`{${o}}`).join(String(e[o]));return i}var po={idle:{en:"Idle",zh:"待机"},walk:{en:"Walk",zh:"行走"},run:{en:"Run",zh:"奔跑"},walk_exhausted:{en:"Exhausted Walk",zh:"力竭慢走"},skid:{en:"Skid",zh:"急停"},jump:{en:"Jump",zh:"跳跃"},fall:{en:"Fall",zh:"下落"},roll:{en:"Roll",zh:"翻滚"},guard:{en:"Guard",zh:"防御"},parry_recoil:{en:"Parry Recoil",zh:"格挡后仰"},hit:{en:"Hit",zh:"受击"},death:{en:"KO",zh:"倒下"},attack_unarmed:{en:"Unarmed Strike",zh:"空手攻击"},cast:{en:"Cast",zh:"施法"}},mo={adventurer_tunic:{en:"Adventurer Tunic",zh:"冒险者外衣"},adventure_bandana:{en:"Adventure Bandana",zh:"冒险头巾"},paladin_armor:{en:"Paladin Armor",zh:"圣骑士铠甲"},paladin_helm_armor:{en:"Paladin Helm Armor",zh:"圣骑士全盔甲"}};function Bt(n,t){let e=po[n];return e?t==="zh-CN"?e.zh:e.en:String(n).replace(/_/g," ").replace(/\\b\\w/g,r=>r.toUpperCase())}function Pa(n,t,e="en-US"){if(!n)return W(e,"baseOutfit");let r=mo[n];if(r)return e==="zh-CN"?r.zh:r.en;let a=t?.outfits?.[n]?.label;return typeof a=="string"&&a.trim()?a:n.replace(/_/g," ")}function Da(n,t){let r={original:"palOriginal",ember:"palEmber",frost:"palFrost",forest:"palForest"}[n];return r?W(t,r):n}function Ln(n){if(!n||typeof n!="object")return;let t=n;typeof t.setAttribute=="function"&&t.setAttribute("translate","no"),t.translate=!1}function Ha(n={}){let t=n.navigatorLike,e=n.locale??(n.hostContext!==void 0?Aa(n.hostContext,t):In(void 0,t)),r=new Set,a={get locale(){return e},t(i,o){return W(e,i,o)},setLocale(i){if(i!=="zh-CN"&&i!=="en-US")return;let o=e!==i;if(e=i,typeof document<"u"&&document.documentElement&&(document.documentElement.lang=i,document.documentElement.dataset.locale=i),o)for(let d of[...r])d(e,a.t)},applyHostContext(i,o){let d=Aa(i,o!==void 0?o:t);return a.setLocale(d),e},subscribe(i){return r.add(i),()=>r.delete(i)},applyToDom(i){let o=i??(typeof document<"u"?document:void 0);if(!o||typeof o.querySelectorAll!="function")return;let d=(s,f,p)=>{let v=o.querySelectorAll(s);for(let y=0;y<v.length;y++){let O=v[y];if(typeof O.getAttribute=="function"&&O.getAttribute("translate")==="no")continue;let w=O.getAttribute(f);if(!w)continue;let I=W(e,w);p==="text"?O.textContent=I:f==="data-i18n-placeholder"?O.setAttribute("placeholder",I):f==="data-i18n-title"?O.setAttribute("title",I):f==="data-i18n-aria"&&O.setAttribute("aria-label",I)}};d("[data-i18n]","data-i18n","text"),d("[data-i18n-placeholder]","data-i18n-placeholder","attr"),d("[data-i18n-title]","data-i18n-title","attr"),d("[data-i18n-aria]","data-i18n-aria","attr"),typeof document<"u"&&document.documentElement&&(document.documentElement.lang=e,document.documentElement.dataset.locale=e)}};return a}var kr=["darkroom","paper","alpha"];function ho(n){return n==="darkroom"||n==="paper"||n==="alpha"}function En(n){return n==="light"?"paper":"darkroom"}function go(n){let t=kr.indexOf(n);return kr[(t+1)%kr.length]}function Ba(n={}){let t=n.theme||"dark",e=n.material||En(t),r=n.material!==void 0;return{get material(){return e},get theme(){return t},get pinned(){return r},setTheme(a){return t=a,r||(e=En(t)),e},setMaterial(a){return ho(a)&&(e=a,r=!0),e},cycle(){return this.setMaterial(go(e))}}}function Cr(n,t={}){let e=bt(n);try{let a=gt(n,{actionName:t.actionName??void 0,directionName:t.directionName??void 0,outfitName:t.outfitName??void 0,lutName:t.lutName??void 0}).frames[0],i=-1;if(a){let o=a.layers.filter(s=>s.kind==="outfit"||s.kind==="base"),d=o.length>0?o:a.layers;for(let s of d){let f=typeof s.y=="number"?s.y:0;for(let p=0;p<s.height;p++)for(let v=0;v<s.width;v++){let y=s.indices[p*s.width+v];if(y===s.transparentIndex||y>=s.palette.length)continue;let O=p+f;O>i&&(i=O)}}}if(i>=0&&e.viewportH>0){let o=e.offsetY+i+1;return{footPct:Math.max(40,Math.min(98,o/e.viewportH*100)),footY:o,maxPixelY:i,viewportH:e.viewportH}}}catch{}return{footPct:88,footY:Math.round(e.viewportH*.88),maxPixelY:-1,viewportH:e.viewportH}}var bo=[{id:"html",labelKey:"tabHtml"},{id:"js",labelKey:"tabJs"},{id:"react",labelKey:"tabReact"}];function Ga(n){let t="";for(let e=0;e<n.length;e++){let r=n.charCodeAt(e);r>=32&&r!==127&&(t+=n[e])}return t}function Mr(n){let e=Ga(n).split("\\\\").join("/").split("/").filter(Boolean);return e.length>0?e[e.length-1]:""}function yo(n){return Ga(n).trim().split("\\\\").join("/").split("/").filter(r=>r.length>0&&r!=="."&&r!=="..").join("/")}function xo(n={}){let t=n.source&&n.source.kind==="path"?n.source.path||n.source.id:n.source?.path,e=n.path||t;return e&&e.trim()||n.fileName||(fe(n.file)&&typeof n.file.name=="string"?n.file.name:"")?!1:!!(n.source&&n.source.kind==="builtin")}function vo(n={}){let t=n.source&&n.source.kind==="path"?n.source.path||n.source.id:n.source?.path,e=n.path||t;if(e&&e.trim()){let o=yo(e);if(o)return`./${o}`}let r=n.fileName||"";if(!r&&fe(n.file)&&typeof n.file.name=="string"&&(r=n.file.name),r){let o=Mr(r);if(o)return`./${o}`}let a=n.rigId||n.source?.id||"rig",i=Mr(a)||"rig";return`./${/\\.(pxsrig|json)$/i.test(i)?i:`${i}.pxsrig`}`}function Or(n={}){return xo(n)?`builtin:${Le(Mr(n.rigId||n.source?.id||"rig"),64)||"rig"}`:vo(n)}function Sr(n){let t=Or(n),e=Le(n.id||n.rig?.id||"rig",64)||"rig",r=Le(n.action||"idle",64)||"idle",a=n.direction&&Le(n.direction,16)||"S",i=Le(n.palette||we,64)||we,o=n.outfit&&Le(n.outfit,64)||"none",d=Number(n.scale),s=Number.isFinite(d)&&d>0?d:4,f=Ea({id:e,action:r,direction:a,palette:i,outfit:o,scale:s,src:t}),p=["import { definePxsRig } from \'pxs-gen/render-canvas2d\';","","definePxsRig();","","export function CharacterPreview() {","  return (","    <pxs-rig",`      src=${JSON.stringify(t)}`,`      action=${JSON.stringify(r)}`,...n.direction?[`      direction=${JSON.stringify(a)}`]:[],`      palette=${JSON.stringify(i)}`,`      outfit=${JSON.stringify(o)}`,`      scale={${s}}`,"    />","  );","}"].join(`\n`);return{html:f.html,js:f.js,react:p,src:t}}function Va(n={}){let t=!1,e="html";return{get isOpen(){return t},get activeTab(){return e},openDrawer(){t=!0},close(){t=!1},toggle(){return t=!t,t},setTab(r){(r==="html"||r==="js"||r==="react")&&(e=r)},tabs(r="en-US"){return bo.map(a=>({id:a.id,label:W(r,a.labelKey),active:a.id===e}))},snippets(r){return Sr(r)},activeSnippet(r){return Sr(r)[e]},async copy(r){let a=Sr(r)[e],i=n.writeText||(typeof navigator<"u"&&navigator.clipboard?o=>navigator.clipboard.writeText(o):null);if(!i)throw new Error("Clipboard access is blocked by the host");return await i(a),a}}}function wo(n){return!Number.isFinite(n)||n<0?"":n<1024?`${Math.round(n)} B`:`${(n/1024).toFixed(1)} KB`}function Wa(n="en-US"){return[{keys:["Space"],label:W(n,"kbSpace")},{keys:["←","→"],label:W(n,"kbArrows")},{keys:["F"],label:W(n,"kbFlip")},{keys:["B"],label:W(n,"kbBg")},{keys:["Esc"],label:W(n,"kbEsc")}]}function $a(n){let t=n.locale||"en-US",e=n.rig,r=[],a=(s,f,p)=>{p==null||p===""||r.push({key:s,label:f,value:String(p),translate:"no"})},i=e?rt(e,null,null):null,o=Tt(i?.action||null);a("id",W(t,"specId"),Le(e?.id||n.source?.id||n.rigId||"rig",80));let d=[n.rigId,n.source?.id,e?.id].some(s=>typeof s=="string"&&s.startsWith("modular:"));if(a("pipeline",W(t,"specPipeline"),W(t,d?"pipelineModular":"pipelineNb3")),a("profile",W(t,"specProfile"),Le(e?.profile||"",64)),a("cell",W(t,"specCell"),e?.cell?`${e.cell}×${e.cell}`:""),e){let s=bt(e);a("viewport",W(t,"specViewport"),`${s.viewportW}×${s.viewportH}`),a("actions",W(t,"specActions"),e.actions?Object.keys(e.actions).length:0),a("outfits",W(t,"specOutfits"),e.outfits?Object.keys(e.outfits).length:0);let f=i?.action.frameDurationMs;typeof f=="number"&&f>0&&a("frameDuration",W(t,"specFrameDuration"),`${f} ms`)}return o.length>1&&a("directions",W(t,"direction"),o.join(" ")),a("schema",W(t,"specSchema"),Le(e?.schemaVersion||"pxs-rig-character/1",64)),typeof n.bytes=="number"&&n.bytes>0&&a("bytes",W(t,"specSize"),wo(n.bytes)),a("path",W(t,"specPath"),Or({...n,rigId:n.rigId||n.rig?.id})),r}function Ua(){let n=!1;return{get isOpen(){return n},openPopover(){n=!0},close(){n=!1},toggle(){return n=!n,n}}}var Nn="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";function ko(n){if(typeof btoa=="function"){let e="";for(let r=0;r<n.length;r+=8192)e+=String.fromCharCode(...n.subarray(r,r+8192));return btoa(e)}let t="";for(let e=0;e<n.length;e+=3){let r=n[e],a=e+1<n.length?n[e+1]:0,i=e+2<n.length?n[e+2]:0,o=r<<16|a<<8|i;t+=Nn[o>>18&63]+Nn[o>>12&63]+(e+1<n.length?Nn[o>>6&63]:"=")+(e+2<n.length?Nn[o&63]:"=")}return t}function za(n){return`data:image/gif;base64,${ko(n)}`}function Co(n,t){let e=1<<t,r=e+1,a=t+1,i=r+1,o=new Map,d=[],s=0,f=0,p=v=>{for(s|=v<<f,f+=a;f>=8;)d.push(s&255),s>>>=8,f-=8};if(p(e),n.length>0){let v=n[0];for(let y=1;y<n.length;y++){let O=n[y],w=v<<8|O,I=o.get(w);I!==void 0?v=I:(p(v),i<4096?(o.set(w,i++),i>1<<a&&a<12&&a++):(p(e),o.clear(),a=t+1,i=r+1),v=O)}p(v)}return p(r),f>0&&d.push(s&255),d}function So(n,t,e,r={}){if(n.length===0)throw new Error("No frames available to encode");let a=Math.max(1,Math.floor(t)),i=Math.max(1,Math.floor(e)),o=a*i,d=[0],s=[0],f=[0],p=new Map,v=[];for(let I of n){let F=I.rgba,B=new Uint8Array(o);for(let D=0;D<o;D++){let R=D*4;if((F[R+3]??0)<128)continue;let P=F[R]??0,Y=F[R+1]??0,X=F[R+2]??0,L=P<<16|Y<<8|X,G=p.get(L);if(G===void 0){if(d.length<256)G=d.length,d.push(P),s.push(Y),f.push(X);else{let te=1,Q=1/0;for(let ne=1;ne<256;ne++){let Pe=P-d[ne],ae=Y-s[ne],Ee=X-f[ne],j=Pe*Pe+ae*ae+Ee*Ee;if(j<Q&&(Q=j,te=ne,j===0))break}G=te}p.set(L,G)}B[D]=G}v.push(B)}let y=2;for(;1<<y<d.length&&y<8;)y++;let O=1<<y,w=[71,73,70,56,57,97,a&255,a>>8&255,i&255,i>>8&255,240|y-1,0,0];for(let I=0;I<O;I++)w.push(d[I]??0,s[I]??0,f[I]??0);r.loop!=="once"&&w.push(33,255,11,78,69,84,83,67,65,80,69,50,46,48,3,1,0,0,0);for(let I=0;I<n.length;I++){let F=Math.min(65535,Math.max(2,Math.round(n[I].delayMs/10)));w.push(33,249,4,9,F&255,F>>8&255,0,0),w.push(44,0,0,0,0,a&255,a>>8&255,i&255,i>>8&255,0),w.push(y);let B=Co(v[I],y);for(let D=0;D<B.length;D+=255){let R=Math.min(B.length,D+255);w.push(R-D);for(let P=D;P<R;P++)w.push(B[P])}w.push(0)}return w.push(59),new Uint8Array(w)}function Ka(n,t){if(n.length===0)throw new Error("No frames available to export");let e=Math.max(1,Math.min(4,Math.round(t.scale??1))),r=t.createCanvas||Dt(),a=t.outlineHex?n.map(y=>Ht(y,t.outlineHex,r)):n,i=Math.max(...a.map(y=>y.width)),o=Math.max(...a.map(y=>y.height));if(i<=0||o<=0)throw new Error("GIF frame dimensions must be positive");let d=i*e,s=o*e,f=Math.max(20,Math.round(t.frameDurationMs)),p=!!t.flipped,v=a.map(y=>{let O=y.width,w=y.height,I=new Uint8Array(d*s*4);if(O<=0||w<=0)return{rgba:I,delayMs:f};let F=y.getContext("2d");if(!F||typeof F.getImageData!="function")throw new Error("2D canvas getImageData is unavailable for GIF export");let B=F.getImageData(0,0,O,w).data;for(let D=0;D<s;D++){let R=Math.floor(D/e);if(!(R>=w))for(let P=0;P<d;P++){let Y=Math.floor(P/e),X=p?i-1-Y:Y;if(X<0||X>=O)continue;let L=(R*O+X)*4,G=(D*d+P)*4;I[G]=B[L],I[G+1]=B[L+1],I[G+2]=B[L+2],I[G+3]=B[L+3]}}return{rgba:I,delayMs:f}});return{bytes:So(v,d,s,{loop:t.loop}),width:d,height:s,delayMs:f,frameCount:v.length}}var ja=520;function Ya(n,t){return n<ja||t}function Ir(n){return n<ja?"floating":"docked"}function rn(n){return JSON.stringify(n,null,2)}function Xa(n,t){let e=JSON.stringify(tn(n));return t?`Bind VFX for ${t}: ${e}`:`Bind VFX: ${e}`}function Za(n,t){let e=JSON.stringify(n);return t?`Apply socket/layer tweak for ${t}: ${e}`:`Apply socket/layer tweak: ${e}`}async function an(n){if(typeof navigator<"u"&&navigator.clipboard&&typeof navigator.clipboard.writeText=="function")try{return await navigator.clipboard.writeText(n),"clipboard"}catch{}if(typeof document<"u"&&document.body&&typeof document.execCommand=="function"){let t=document.createElement("textarea");t.value=n,t.setAttribute("readonly",""),t.style.position="fixed",t.style.left="-9999px",document.body.appendChild(t),t.select();try{return document.execCommand("copy")?"execCommand":"unavailable"}finally{t.remove()}}return"unavailable"}function Ja(n,t){if(typeof document>"u"||typeof n.toDataURL!="function")return!1;let e=n.toDataURL("image/png");if(!e)return!1;let r=document.createElement("a");return r.href=e,r.download=t.endsWith(".png")?t:`${t}.png`,r.style.display="none",document.body?(document.body.appendChild(r),r.click(),r.remove(),!0):!1}function qa(n,t){if(typeof document>"u"||!n.length)return!1;let e=za(n);if(!e)return!1;let r=document.createElement("a");return r.href=e,r.download=t.endsWith(".gif")?t:`${t}.gif`,r.style.display="none",document.body?(document.body.appendChild(r),r.click(),r.remove(),!0):!1}function Mo(n,t,e=32,r=2){let a=Math.max(1,n),i=Math.max(1,t),o=Math.max(1,e-r*2),d=Math.min(o/a,o/i),s=Math.max(1,Math.round(a*d)),f=Math.max(1,Math.round(i*d));return{scale:d,dx:Math.max(0,Math.round((e-s)/2)),dy:Math.max(0,Math.round(e-r-f)),dw:s,dh:f}}function Qa(n,t={}){let e=Math.max(1,Math.round(t.size||32)),r=t.createCanvas||Dt(t.document),a=Ze(n);if(a.length===0)return null;let i=t.actionName&&a.includes(t.actionName)?t.actionName:a.includes("idle")?"idle":a[0];try{let o=gt(n,{actionName:i,directionName:t.directionName??"S",outfitName:t.outfitName??n.defaultOutfit,lutName:t.lutName||we}),d=On(o,r);if(d.length===0)return null;let s=r(e,e);s.width=e,s.height=e;let f=s.getContext("2d");if(!f)return null;f.imageSmoothingEnabled=!1,f.clearRect(0,0,e,e);let p=Mo(o.frameW,o.frameH,e),v=d[0];return f.drawImage(v,p.dx,p.dy,p.dw,p.dh),s}catch{return null}}var ni=["all","loop","once","combat","move"],ei=new Set(["vfx_slash_arc","vfx_slash_after","vfx_cast_charge","vfx_cast_burst","vfx_arrow_shot","vfx_dual_cross","vfx_heavy_smash","vfx_lance_thrust","vfx_punch_burst","vfx_silver_rapier_thrust","vfx_silver_scythe_cleave","vfx_silver_whip_arc","vfx_silver_reabsorb"]),ti={vfx_slash_arc:"斩击弧光",vfx_slash_after:"斩击残影",vfx_cast_charge:"施法蓄力",vfx_cast_burst:"施法迸发",vfx_roll_ball:"翻滚气团",vfx_skid_dust:"急停扬尘",vfx_arrow_shot:"风矢拖尾",vfx_dual_cross:"双刃十字斩",vfx_exhaust_sweat:"力竭喘息汗珠",vfx_heavy_smash:"重劈冲击",vfx_lance_thrust:"螺旋突刺",vfx_punch_burst:"疾拳爆点",vfx_sprint_legs:"疾跑风火轮",vfx_sprint_wind:"冲刺速度线",vfx_torch_flame_stk:"贴纸火炬焰",vfx_silver_rapier_thrust:"银镜刺剑流",vfx_silver_scythe_cleave:"银月镰刃波",vfx_silver_whip_arc:"银鞭离心弧",vfx_silver_reabsorb:"银丝回收"};function ri(n,t,e="en-US"){return e==="zh-CN"&&ti[n]?ti[n]:typeof t?.label=="string"&&t.label.trim()?t.label:n}function ai(n,t,e){return e==="all"?!0:e==="loop"?t?.loop!==!1:e==="once"?t?.loop===!1:e==="combat"?ei.has(n):!ei.has(n)}var ii=[{id:"side_chibi_64_mvp",profile:"side_chibi_64",persp:"side",labelEn:"Side Chibi 64",labelZh:"横版 Q 版 64",descEn:"14-action full MVP starter",descZh:"14 动作完整 MVP 示例",cell:64,viewportW:64,viewportH:80,actionCount:14,directions:[],weapons:["spirit_grimoire"],hats:[],outfits:["adventurer_tunic"],cliCommand:"npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx"},{id:"cozy_48_pilot",profile:"cozy_48",persp:"side",labelEn:"Cozy 48",labelZh:"舒适横版 48",descEn:"Compact side-scroller pixel sprite",descZh:"轻量横版像素角色",cell:48,viewportW:48,viewportH:60,actionCount:1,directions:["S","E","N"],weapons:[],hats:["cozy_hat"],outfits:["cozy_tunic"],cliCommand:"npx -y @pxs-gen/cli rig starter --id cozy_48_pilot --out public/rigs/cozy_48_pilot --with-vfx"},{id:"studio_64_pilot",profile:"studio_64",persp:"side",labelEn:"Studio 64",labelZh:"工作室横版 64",descEn:"Detailed 64px side-view proportions",descZh:"精细横版比例",cell:64,viewportW:64,viewportH:80,actionCount:1,directions:["S","E","N"],weapons:["jade_sword"],hats:["jade_crown"],outfits:["xianxia_robe"],cliCommand:"npx -y @pxs-gen/cli rig starter --id studio_64_pilot --out public/rigs/studio_64_pilot --with-vfx"},{id:"cozy_48_iso8",profile:"cozy_48_iso8",persp:"iso8",labelEn:"Cozy 48 Iso8",labelZh:"舒适等距 48",descEn:"8-way isometric RPG starter",descZh:"8 向等距视角 RPG",cell:48,viewportW:48,viewportH:60,actionCount:1,directions:["S","SE","E","NE","N"],weapons:[],hats:["cozy_hat"],outfits:["cozy_tunic"],cliCommand:"npx -y @pxs-gen/cli rig starter --id cozy_48_iso8 --out public/rigs/cozy_48_iso8 --with-vfx"},{id:"studio_64_iso8",profile:"studio_64_iso8",persp:"iso8",labelEn:"Studio 64 Iso8",labelZh:"工作室等距 64",descEn:"8-way detailed isometric fighter",descZh:"8 向精细等距角色",cell:64,viewportW:64,viewportH:80,actionCount:1,directions:["S","SE","E","NE","N"],weapons:["jade_sword"],hats:["jade_crown"],outfits:["xianxia_robe"],cliCommand:"npx -y @pxs-gen/cli rig starter --id studio_64_iso8 --out public/rigs/studio_64_iso8 --with-vfx"},{id:"chibi_32_iso8",profile:"chibi_32_iso8",persp:"iso8",labelEn:"Chibi 32 Iso8",labelZh:"迷你等距 32",descEn:"Retro 32px 8-way sprite",descZh:"复古 32px 8 向精灵",cell:32,viewportW:32,viewportH:40,actionCount:1,directions:["S","SE","E","NE","N"],weapons:["chibi_wand"],hats:["chibi_beret"],outfits:["urban_jacket"],cliCommand:"npx -y @pxs-gen/cli rig starter --id chibi_32_iso8 --out public/rigs/chibi_32_iso8 --with-vfx"},{id:"heroic_128_pilot",profile:"heroic_128",persp:"heroic",labelEn:"Heroic 128",labelZh:"高精立绘 128",descEn:"Two outfits + full-helm slot cover",descZh:"双装扮 + 全头盔覆盖槽位",cell:128,viewportW:128,viewportH:148,actionCount:1,directions:["S","E","N"],weapons:[],hats:["paladin_circlet"],outfits:["paladin_armor","paladin_helm_armor"],cliCommand:"npx -y @pxs-gen/cli rig starter --id heroic_128_pilot --out public/rigs/heroic_128_pilot --with-vfx"},{id:"quad_pet_64_shiba",profile:"quad_pet_64",persp:"quad",labelEn:"Quad Pet 64 Shiba",labelZh:"四足柴犬 64",descEn:"5-way quadruped + dual weapon slots",descZh:"5 向四足 + 双武器挂点",cell:64,viewportW:64,viewportH:72,actionCount:1,directions:["S","SE","E","NE","N"],weapons:["mini_pack","spirit_bell"],hats:["tiny_crown"],outfits:["adventure_bandana"],cliCommand:"npx -y @pxs-gen/cli rig starter --id quad_pet_64_shiba --out public/rigs/quad_pet_64_shiba --with-vfx"}];var Oo=["NW","N","NE","W",null,"E","SW","S","SE"];function Rn(n,t){let e=[];if(Array.isArray(n))for(let o of n)typeof o=="string"&&o.length>0&&!e.includes(o)&&e.push(o);let r=fr.filter(o=>!e.includes(o)),a=e.length<=1,i=Oo.map(o=>{if(o===null)return{key:null,center:!0,available:!1,disabled:!1,selected:!1,translucent:!1};let d=e.includes(o);return{key:o,center:!1,available:d,disabled:!d,selected:d&&o===t,translucent:!d}});return{hidden:a,available:e,missing:[...r],cells:i}}var Lr=["original","ember","frost","forest"],Er=[[102,102,102],[153,153,153],[204,204,204]];function Io(n){return .2126*n[0]+.7152*n[1]+.0722*n[2]}function Lo(n,t){return Math.hypot(n[0]-t[0],n[1]-t[1],n[2]-t[2])}function Nr(n){return`rgb(${n[0]}, ${n[1]}, ${n[2]})`}function An(n){if(!n)return[...Lr];let e=rt(n,null,null)?.strip.luts;if(e&&typeof e=="object"){let r=Object.keys(e),a=Lr.filter(d=>r.includes(d)),i=r.filter(d=>!a.includes(d)),o=[...a,...i];if(o.length>0)return o}return[...Lr]}function Eo(n,t,e,r=3){let a=new Map;for(let d=0;d<n.length;d++){let s=n[d];s===e||s<0||s>=t.length||a.set(s,(a.get(s)||0)+1)}let i=[...a.entries()].sort((d,s)=>s[1]-d[1]||d[0]-s[0]).map(([d])=>d),o=[];for(let d of[0,1]){for(let s of i){if(o.length>=r)break;if(o.includes(s))continue;let f=t[s];!f||f.length<3||d===0&&(Io(f)<28||o.some(p=>t[p]&&Lo(t[p],f)<42))||o.push(s)}if(o.length>=r)break}return o}function Rr(n,t={}){let e=Math.max(1,t.limit??3),r=t.lutName||we,a=()=>{try{let i=rt(n,t.actionName??null,t.directionName??null),o=t.outfitName&&i?i.outfitSource[t.outfitName]:null,d=Xe(r,o,i?i.strip:null),s=d.length>=e?d:[...d,...Er];return Array.from({length:e},(f,p)=>[...s[p]||Er[p%3]])}catch{return Array.from({length:e},(i,o)=>[...Er[o%3]])}};try{let o=gt(n,{actionName:t.actionName??void 0,directionName:t.directionName??void 0,outfitName:t.outfitName??void 0,lutName:r}).frames[0];if(!o||o.layers.length===0)return a();let d=o.layers.find(p=>p.kind==="outfit")||o.layers.find(p=>p.kind==="base")||o.layers[o.layers.length-1],f=Eo(d.indices,d.palette,d.transparentIndex,e).map(p=>d.palette[p]).filter(p=>Array.isArray(p)&&p.length>=3).map(p=>[p[0],p[1],p[2]]);if(f.length===0)return a();for(;f.length<e;)f.push([...f[f.length-1]]);return f.slice(0,e)}catch{return a()}}var Ar=["locomotion","combat","defense","reaction","other"],No={idle:"locomotion",walk:"locomotion",run:"locomotion",walk_exhausted:"locomotion",skid:"locomotion",jump:"locomotion",fall:"locomotion",roll:"locomotion",guard:"defense",parry_recoil:"defense",hit:"reaction",death:"reaction",attack_unarmed:"combat",cast:"combat"},oi={locomotion:"catLocomotion",combat:"catCombat",defense:"catDefense",reaction:"catReaction",other:"catOther"};function Fr(n,t){let e=n?.actions?.[t];return!!(e?.taxonomy&&Array.isArray(e.taxonomy.vfxRefs)&&e.taxonomy.vfxRefs.length>0)}function Ro(n){return!n||!n.actions?!1:Object.values(n.actions).some(t=>!!(t?.taxonomy?.vfxRefs&&t.taxonomy.vfxRefs.length>0))}function Ao(n,t){let e=No[t];if(e)return e;let r=n?.actions?.[t]?.taxonomy,a=fe(r)&&typeof r.category=="string"?r.category:void 0;return a&&Ar.includes(a)&&Ar.includes(a)?a:"other"}function Fo(n,t,e="en-US"){let r=fe(n)?n:null,a=Array.isArray(n)?n.filter(d=>typeof d=="string"):Ze(r),i=new Map;for(let d of a){let s=Ao(r,d),f=i.get(s)||[];f.push(d),i.set(s,f)}let o=[];for(let d of Ar){let s=i.get(d);!s||s.length===0||o.push({id:d,label:W(e,oi[d]),labelKey:oi[d],items:s.map(f=>({id:f,label:Bt(f,e),selected:f===t,hasVfx:r?Fr(r,f):!1}))})}return o}function Tr(n,t={}){let e=t.locale||"en-US",r=Ze(n);if(r.length===0)return{kind:"hidden",visible:!1};let a=t.actionName&&r.includes(t.actionName)?t.actionName:r.includes("idle")?"idle":r[0];return r.length===1?{kind:"static",visible:!0,action:r[0],label:Bt(r[0],e)}:r.length>6?{kind:"menu",visible:!0,grouped:!0,groups:Fo(n,a,e)}:{kind:"menu",visible:!0,grouped:!1,groups:[{id:"all",label:W(e,"motion"),labelKey:"motion",items:r.map(i=>({id:i,label:Bt(i,e),selected:i===a,hasVfx:n?Fr(n,i):!1}))}]}}function To(n){return!n||typeof n!="object"?!1:Object.values(n).some(t=>!!(t&&t.sprite&&typeof t.sprite.indices=="string"))}function _o(n,t={}){let e=To(n?.hats),r=t.locale||"en-US",a=t.outfitName!==void 0?t.outfitName==="base"||t.outfitName==="none"?"":t.outfitName||"":n?.defaultOutfit||"",i=a&&n?.outfits?n.outfits[a]:void 0,o=!!(i&&(i.coverage==="full_head"||i.suppressesHeadgear===!0)),d=e&&o?W(r,"fullHeadHint"):"";return{visible:e,disabled:e&&o,suppressedByOutfit:o,forceOff:e&&o,reason:o?"helm-over-gear":null,tip:d,reasonText:d}}function _r(n,t={}){let e=n&&n.outfits&&typeof n.outfits=="object"?Object.keys(n.outfits):[],r=t.locale||"en-US",a=t.outfitName,i="";a&&a!=="base"&&a!=="none"&&e.includes(a)?i=a:a===void 0&&n?.defaultOutfit&&e.includes(n.defaultOutfit)&&(i=n.defaultOutfit);let o=[{id:"",label:W(r,"baseOutfit"),selected:i===""}];for(let d of e)o.push({id:d,label:Pa(d,n,r),selected:i===d});return{visible:e.length>0,selected:i,options:e.length>0?o:[]}}var si={spirit_grimoire:"灵能法典",mini_pack:"迷你背包",spirit_bell:"灵铃",tiny_crown:"迷你王冠",paladin_circlet:"圣骑头环",jade_sword:"玉剑",jade_crown:"玉冠",chibi_wand:"Q版法杖",chibi_beret:"贝雷帽",cozy_hat:"暖绒帽"};function on(n,t,e="en-US"){return e==="zh-CN"&&si[n]?si[n]:t&&typeof t.label=="string"&&t.label.trim().length>0?t.label:n.replace(/_/g," ").replace(/\\b\\w/g,r=>r.toUpperCase())}function Po(n,t={}){let e=t.locale||"en-US";return at(n).map(r=>({id:r.id,label:on(r.id,r.item,e),socket:r.socket,selected:t.selectedId===r.id}))}function li(n,t,e){return ka(n,t,e)}function Pr(n,t={}){let e=t.locale||"en-US",r=Ze(n),a=t.actionName&&r.includes(t.actionName)?t.actionName:r.includes("idle")?"idle":r[0]||null,i=Tt(a&&n?.actions?n.actions[a]:void 0),o=i.includes(t.directionName||"")?t.directionName:i.includes("S")?"S":i[0]??null,d=Rn(i,o),s=_r(n,{outfitName:t.outfitName,locale:e}),f=_o(n,{outfitName:s.selected||null,locale:e}),p=Po(n,{locale:e}),v=a?Fr(n,a):!1;return{motion:Tr(n,{actionName:a,locale:e}),direction:{visible:!d.hidden,available:i},compass:d,palette:{visible:!0,keys:An(n)},outfit:s,weapon:{visible:p.length>0,options:p,count:p.length},headgear:f,vfx:{visible:Ro(n),actionHasVfx:v,tip:v?W(e,"vfxHintOn"):W(e,"vfxHintIdle")}}}var Do="E SE S SW W NW N NE".split(" "),[Gt,sn,Fn,Dr,Vt,Tn,_n,Wt]="idle,walk,run,skid,jump,fall,roll,guard".split(","),Ho="unarmed,,sword_1,dual,polearm,heavy,staff,bow".split(",").map(n=>"attack"+(n?"_"+n:"")),Bo={L:"a",R:"d",U:"w",D:"s"},Br=(n,t)=>Object.prototype.hasOwnProperty.call(n,t),ci=(n,t)=>n<-t?-t:n>t?t:n;function di(n){let t=n.code||n.key||"";return t===" "||t[0]==="S"&&t[2]==="a"?" ":t[0]==="S"&&t[1]==="h"?"h":t[0]==="C"&&t[1]==="o"?"c":t[0]==="A"&&t[5]?Bo[t[5]]||"":t[0]==="K"&&t[2]==="y"&&t[3]?t[3].toLowerCase():t.length===1?t.toLowerCase():""}function ui(n){for(let e of["sword","heavy","bow"]){let r=[1,2,3,4].map(a=>`attack_${e}_${a}`).filter(a=>Br(n,a));if(r.length>1)return r}let t=Ho.find(e=>Br(n,e))||Object.keys(n).find(e=>e.startsWith("attack"));return t?[t]:[]}function Hr(n,t,e){let r=n?.actions?.[t];if(!r)return e;let a=r.strip||Object.values(r.directions||{})[0]?.strip,i=a?.width&&n?.cell?Math.max(1,Math.round(a.width/n.cell)):4;return Math.max(180,i*Math.max(40,Number(r.frameDurationMs)||100))}function fi(n){let{doc:t,stage:e,rigWrap:r,getPlayer:a,getRig:i}=n,o=!1,d=0,s=0,f=1,p=0,v=0,y=0,O=0,w=0,I=0,F=1,B=0,D=1,R=0,P=0,Y=0,X=null,L=null,G=null,te=null,Q=[],ne=new Set,Pe=()=>(n.isChinese()?"操控|操控关|移动|疾跑|攻击|翻滚|跳跃|防御|操控模式：开|已切回逐帧检视":"Play|Play Off|Move|Run|Attack|Roll|Jump|Guard|Play Mode: ON|Inspect Mode").split("|"),ae=k=>ne.has(k),Ee=()=>i()?.actions,j=k=>{let S=Ee();return!!(S&&Br(S,k))},ke=()=>Object.keys(Object.values(Ee()||{})[0]?.directions||{}),pe=()=>ke().length>=4,Ce=(k,S,_)=>k.setAttribute(S,String(_)),J=(k,S)=>k.appendChild(S),q=(k,S,_)=>k?.addEventListener?.(S,_),ce=k=>typeof requestAnimationFrame=="function"?requestAnimationFrame(k):0,oe=()=>{r&&(r.style.transform=o?`translate3d(${Math.round(p)}px,${Math.round(v+y)}px,0)`:"")},he=k=>{f=k;let S=a();S&&!pe()&&S.flipped!==k<0&&S.setFlip(k<0)};function U(k,S=!1){let _=a();!_||!k||!j(k)||(_.actionName!==k||S?(_.selectAction(k),_.playing||_.play(),X=k,n.onSyncActionUi()):_.playing||_.play())}function z(){let k=Ee();if(!k||B>0)return;let S=ui(k);if(!S.length)return;Y<=0&&(P=0);let _=S[P++%S.length];Y=750,R=Hr(i(),_,360),I=w=0,U(_,!0)}function ee(){B>0||y<-1||!j(Vt)&&!j(Tn)||(O=-340,y=-1,R=I=0,U(j(Vt)?Vt:Tn,!0))}function V(){if(!(!Ee()||B>0)){if(!j(_n))return ee();B=Hr(i(),_n,360),D=f,R=I=w=0,U(_n,!0)}}function Ne(){p=v=y=O=w=I=B=R=0,oe(),o&&j(Gt)&&U(Gt,!0)}let re=()=>{for(let[k,S]of Q)Ce(k,"data-on",[...S].some(ae)||S==="j"&&R>0||S===" l"&&B>0||S==="kw"&&y<-.5)},Je=()=>{o&&re()};function De(k){if(!o){d=0;return}let S=Math.min(50,Math.max(1,k-(s||k))),_=S/1e3,Se=ge=>ge>S?ge-S:0;s=k;let Te=a(),Me=i(),yt=Me?.actions;if(Te&&yt){Y=Se(Y);let ge=+ae("d")-+ae("a"),Qe=pe()?+ae("s")-+ae("w"):0,st=ge!==0||Qe!==0,cn=ae("c"),He=y>=-.5,xt=j(Wt);if(B>0)B=Se(B),p+=D*290*_;else if(R>0)R=Se(R),cn&&xt&&(R=0,U(Wt));else if(cn&&xt&&He)w=I=0,U(Wt);else{if(ge&&he(ge>0?1:-1),pe()&&st){let $e=ke(),ct=Do[Math.round(Math.atan2(Qe,ge)*4/Math.PI)+8&7],$t=Math.abs(ge)>=Math.abs(Qe)?ge>0?"E":"W":Qe>0?"S":"N",Ut=$e.includes(ct)?ct:$e.includes($t)?$t:0;Ut&&Te.directionKey!==Ut&&Te.selectDirection(Ut)}let lt=ae("h")&&st&&j(Fn)&&He;if(lt?(w+=S,I=0,F=f):(w>=260&&He&&j(Dr)&&(I=Hr(Me,Dr,280)),w=0),I>0)I=Se(I),p+=F*110*_,He&&U(Dr);else if(st){let $e=ge&&Qe?1.4142:1,ct=lt?245:140;p+=ge/$e*ct*_,v+=Qe/$e*ct*_,He&&U(lt?Fn:j(sn)?sn:Gt)}else He&&U(j(Gt)?Gt:X||Object.keys(yt)[0]||null)}(y<0||O<0)&&(O+=1180*_,y+=O*_,y>=0?y=O=0:B<=0&&R<=0&&U(O<0&&j(Vt)?Vt:j(Tn)?Tn:null)),p=ci(p,e?Math.max(120,e.clientWidth-120>>1):240),v=ci(v,pe()&&e?Math.max(60,e.clientHeight-160>>1):0),oe(),re()}d=ce(De)}let ln=()=>{d&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(d),d=0},Fe=(k,S,_)=>{let Se=t.createElement(k);return k==="button"&&(Se.type="button"),S&&(Se.className=S),_&&(Se.textContent=_),Se};function Re(k,S,_,Se){let Te=Fe("button","wb-pc"),Me=Fe("span","wb-pb",k);Ce(Me,"translate","no"),J(Te,Me),J(Te,Fe("span","",S)),q(Te,"click",yt=>{yt.stopPropagation(),Se()}),J(te,Te),Q.push([Te,_])}function it(){if(!e)return;L||(L=Fe("div","wb-p"),G=Fe("button","pxs-pill wb-pt"),q(G,"click",()=>qe(!o)),te=Fe("div","wb-pk"),J(L,G),J(L,te),J(e,L));let k=Ee()||{},S=Pe();L.hidden=!Object.keys(k).length,Ce(e,"data-play",o),G&&(Ce(G,"aria-pressed",o),G.textContent=S[o?0:1]+" (P)"),te&&(te.hidden=!o,te.replaceChildren?te.replaceChildren():te.textContent="",Q=[],o&&((j(sn)||pe())&&Re("A/D",S[2],"ad",()=>{he(f>0?-1:1),U(j(sn)?sn:Gt)}),j(Fn)&&Re("Shift",S[3],"h",()=>U(Fn,!0)),ui(k).length&&Re("J",S[4],"j",z),j(_n)&&Re("Space",S[5]," l",V),j(Vt)&&!pe()&&Re("W/K",S[6],"kw",ee),j(Wt)&&Re("Ctrl",S[7],"c",()=>U(Wt,!0))))}function qe(k,S=!1){let _=!!k;if(o===_)return it();o=_,ne.clear(),o?d||(s=0,d=ce(De)):(ln(),Ne()),!S&&n.onToast&&n.onToast(Pe()[o?8:9]),it()}let ot=k=>{let S=k?di(k):"";S&&(ne.delete(S),Je())};return typeof window<"u"&&(q(window,"keyup",ot),q(window,"blur",()=>{ne.clear(),Je()}),q(window,"pointerup",k=>{k.button===2&&(ne.delete("c"),Je())})),q(e,"pointerdown",k=>{if(!o||n.isBlocked()||k.target?.closest?.("button,select,input,.wb-bottom-stack,.pxs-appearance-panel,.wb-scene-capsule,.wb-p"))return;let _=k.button;_?_===2&&j(Wt)&&(ne.add("c"),re()):z()}),q(e,"contextmenu",k=>{o&&k.preventDefault()}),{get enabled(){return o},setEnabled:qe,toggle:()=>qe(!o),onRigChanged:()=>{Ne(),it()},handleKeydown:k=>{if(!k||k.metaKey||k.altKey||n.isBlocked())return!1;let S=di(k);return S==="p"&&!k.ctrlKey&&!k.repeat?(k.preventDefault?.(),qe(!o),!0):!o||!S||k.ctrlKey&&!(k.code||k.key||"").startsWith("Control")||!"adwshc jkl".includes(S)?!1:(k.preventDefault?.(),ne.add(S),k.repeat||(S==="j"?z():S===" "||S==="l"?V():(S==="k"||!pe()&&S==="w")&&ee()),re(),!0)},handleKeyup:ot,resetPosition:Ne,stop:()=>{ln(),ne.clear()}}}var pi={dark:["#38bdf8","#f59e0b","#38bdf8","#e5a94c"],light:["#0284c7","#d97706","#0284c7","#b87014"]},b=(n,t,e)=>{n&&n.setAttribute(t,String(e))},We=n=>{n&&n.replaceChildren&&n.replaceChildren()},x=(n,t,e)=>{n&&n.addEventListener(t,e)};function mi(n){let t=n.doc||document,e=c=>t.getElementById(c),r=(c,u="",g="")=>{let h=t.createElement(c);return u&&(h.className=u),g&&(h.textContent=g),h},a=(c,u)=>{let g=t.createElement("canvas");return g.width=c,g.height=u,g},{i18n:i,stageModel:o}=n,d=n.vfxBank,s=(c,u)=>i.t(c,u),f=()=>i.locale==="zh-CN",p=c=>n.onToast&&n.onToast(c),v=c=>n.onError&&n.onError(c),y=e("stage"),O=e("canvas"),w=e("inspect-canvas"),I=e("appearance-panel"),F=e("appearance-chip"),B=e("appearance-chip-swatches"),D=e("appearance-chip-label"),R=e("appearance-body"),P=e("appearance-title"),Y=e("appearance-collapse"),X=e("palette-label"),L=e("palette-group"),G=e("outfit-group"),te=e("outfit-label"),Q=e("outfit"),ne=e("weapon-group"),Pe=e("weapon-label"),ae=e("weapon-select"),Ee=e("headgear-group"),j=e("headgear-label"),ke=e("headgear-select"),pe=e("headgear-reason"),Ce=e("vfx-toggle"),J=e("vfx-label"),q=e("backdrop-group"),ce=e("backdrop-darkroom"),oe=e("backdrop-paper"),he=e("backdrop-alpha"),U=e("zoom-out"),z=e("zoom-auto"),ee=e("zoom-label"),V=e("zoom-in"),Ne=e("motion-group"),re=e("action-toggle"),Je=e("action-static"),De=e("action-menu"),ln=e("direction-group"),Fe=e("compass"),Re=e("play"),it=e("prev-frame"),qe=e("step"),ot=e("flip"),k=e("speed-select"),S=e("loop-toggle"),_=e("scrub-bar"),Se=e("scrub-fill"),Te=e("scrub-thumb"),Me=e("timeline"),yt=e("frame-label"),ge=e("rail-vfx"),Qe=e("rail-vfx-dot"),st=e("rail-tweak"),cn=e("rail-tweak-dot"),He=e("rail-onion"),xt=e("rail-inspect"),lt=e("rail-export"),$e=e("wb-drawer"),ct=e("wb-drawer-title"),$t=e("wb-drawer-close"),Ut=e("wb-panel-vfx"),Gr=e("wb-vfx-filters"),Vr=e("wb-vfx-grid"),hi=e("wb-vfx-controls"),Wr=e("wb-vfx-empty"),gi=e("wb-vfx-socket-label"),Dn=e("wb-vfx-socket"),bi=e("wb-vfx-layer-label"),Hn=e("wb-vfx-layer-back"),Bn=e("wb-vfx-layer-front"),yi=e("wb-vfx-trigger-label"),xi=e("wb-vfx-trigger-val"),dn=e("wb-vfx-trigger"),vi=e("wb-vfx-dx-val"),Gn=e("wb-vfx-dx"),wi=e("wb-vfx-dy-val"),Vn=e("wb-vfx-dy"),$r=e("wb-vfx-clear"),ki=e("wb-vfx-json"),Ur=e("wb-vfx-copy"),un=e("wb-vfx-send"),zr=e("wb-vfx-save"),Ci=e("wb-vfx-send-hint"),Si=e("wb-panel-tweak"),Kr=e("wb-tweak-empty"),Mi=e("wb-tweak-body"),Oi=e("wb-tweak-gear-label"),Wn=e("wb-tweak-gear"),Ii=e("wb-tweak-drag-hint"),Li=e("wb-tweak-dx-val"),$n=e("wb-tweak-dx"),Ei=e("wb-tweak-dy-val"),Un=e("wb-tweak-dy"),Ni=e("wb-tweak-layer-label"),zn=e("wb-tweak-layer-back"),Kn=e("wb-tweak-layer-front"),Ri=e("wb-tweak-outline-title"),jn=e("wb-tweak-outline-toggle"),jr=e("wb-tweak-outline-presets"),Ai=e("wb-tweak-hair-title"),Yr=e("wb-tweak-hair-empty"),Yn=e("wb-tweak-hair-row"),fn=e("wb-tweak-compare"),Xr=e("wb-tweak-reset"),Fi=e("wb-tweak-json"),Zr=e("wb-tweak-copy"),pn=e("wb-tweak-send"),Jr=e("wb-tweak-save"),Ti=e("wb-tweak-send-hint"),Xn=e("export-modal"),_i=e("export-title"),qr=e("export-close"),Pi=e("export-scale-label"),Di=e("export-format-label"),Zn=e("export-fmt-png"),Jn=e("export-fmt-gif"),Qr=e("export-stage"),vt=e("export-canvas"),qn=e("export-meta"),Qn=e("export-download"),l=null,T=null,be="",$="none",me=!1,Ue="png",ye=2,wt=0,Oe=!1,zt=null,ea=null,dt=!1,Kt=!1,_e=!1,ut="auto",er="all",ie="",ze="center",Ke="front",Be=0,xe=0,ve=0,Z="",jt={index:0,count:1},tr=null,kt=!1,ta=0,na=0,ra=0,aa=0,mn=!1,Yt=!1,Xt=!1,Ct=0,Zt=new Map,nr=[],St=()=>(l&&Z?l.gearTweaks[Z]:null)||{dx:0,dy:0,layer:null},ia=()=>!!(l&&(_e||Object.values(l.gearTweaks).some(c=>c.dx||c.dy||c.layer)||Object.values(l.hairVisibility).some(c=>c===!1))),oa=()=>{let c=Ya(n.getViewportWidth()||760,$!=="none");return ea!==c&&(ea=c,zt=null),zt!==null?zt:c},sa=()=>{let c=y&&y.getBoundingClientRect?y.getBoundingClientRect():{width:0,height:0};return{width:Math.round(c.width>80?c.width:n.getViewportWidth()||720),height:Math.round(c.height>80?c.height:560)}},rr=()=>T?[...at(T),...Pt(T)]:[],ar=()=>{try{return!!(typeof window<"u"&&window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)}catch{return!1}};function Jt(c){let u=c||T;if(!u)return 2;try{let g=bt(u),{width:h,height:m}=sa(),C=$!=="none"&&Ir(n.getViewportWidth()||760)==="docked"?24:0;return mr(Math.min(Math.floor(Math.max(64,h-96-C)/Math.max(1,g.viewportW)),Math.floor(Math.max(64,m*.62)/Math.max(1,g.viewportH)))||1,1,6)}catch{return 2}}function et(c){l&&(l.setScale(mr(c,1,6)),ee.textContent=`${l.scale}×`,U.disabled=l.scale<=1,V.disabled=l.scale>=6,de(),n.onStateChange&&n.onStateChange())}function de(){if(!Kt||!T||!l){w.hidden=!0,tr=null,b(w,"data-label-count",0),b(w,"data-pixel-grid",!1);return}w.hidden=!1;let{width:c,height:u}=sa();w.width!==c&&(w.width=c),w.height!==u&&(w.height=u);let g=Cr(T,{actionName:l.actionName,directionName:l.directionKey,outfitName:l.requestedOutfit,lutName:l.lut}),h=Ia(l.getInspectPoints(),{viewportW:l.viewportW,viewportH:l.viewportH,offsetY:l.offsetY,scale:l.scale,canvasW:c,canvasH:u,frameW:l.frameW,frameH:l.frameH,footPixelY:g&&g.maxPixelY>=0?g.maxPixelY+1:l.frameH,flipped:l.flipped,minTop:48,maxBottom:Math.max(88,u-108)});tr=h,b(w,"data-label-count",h.labels.length),b(w,"data-pixel-grid",h.pixelGrid),b(w,"data-baseline-y",h.baselineY);let m=w.getContext("2d");if(!m||!m.beginPath)return;m.clearRect(0,0,c,u);let[,,C,N]=pi[o.theme==="light"?"light":"dark"],E=o.material==="paper";if(h.pixelGrid){m.save(),m.strokeStyle=E?"rgba(92,67,34,0.16)":"rgba(255,255,255,0.08)",m.lineWidth=1,m.beginPath();let A=Math.max(4,l.scale);for(let K=h.frameX;K<=h.frameX+h.frameW;K+=A)m.moveTo(K+.5,h.frameY),m.lineTo(K+.5,h.frameY+h.frameH);for(let K=h.frameY;K<=h.frameY+h.frameH;K+=A)m.moveTo(h.frameX,K+.5),m.lineTo(h.frameX+h.frameW,K+.5);m.stroke(),m.restore()}m.save(),m.strokeStyle=C,m.globalAlpha=.7,m.setLineDash&&m.setLineDash([4,3]),m.beginPath(),m.moveTo(Math.max(12,h.frameX-24),h.baselineY+.5),m.lineTo(Math.min(c-12,h.frameX+h.frameW+24),h.baselineY+.5),m.stroke(),m.restore();let H=E?"rgba(255,255,255,0.92)":"rgba(16,19,25,0.9)";for(let A of h.labels)m.save(),m.strokeStyle=A.isGear?N:C,m.lineWidth=1,m.beginPath(),m.moveTo(A.crossX-4,A.crossY+.5),m.lineTo(A.crossX+4,A.crossY+.5),m.moveTo(A.crossX+.5,A.crossY-4),m.lineTo(A.crossX+.5,A.crossY+4),m.stroke(),m.beginPath(),m.globalAlpha=.72,m.moveTo(A.crossX,A.crossY),m.lineTo(A.elbowX,A.centerY),m.lineTo(A.anchorX,A.centerY),m.stroke(),m.globalAlpha=1,m.fillStyle=H,m.fillRect(A.pillX,A.pillY,A.pillW,A.pillH),m.strokeRect(A.pillX+.5,A.pillY+.5,A.pillW-1,A.pillH-1),m.fillText&&(m.fillStyle=E?"#17191f":"#eef0f4",m.font="500 10px ui-monospace,monospace",m.textBaseline="middle",m.fillText(A.tag,A.pillX+5,A.centerY+.5)),m.restore()}function ft(){let c=T&&l?Cr(T,{actionName:l.actionName,directionName:l.directionKey,outfitName:l.requestedOutfit,lutName:l.lut}):void 0,u=o.material;if(b(y,"data-backdrop",u),y.dataset&&(y.dataset.backdrop=u),c&&y.style&&y.style.setProperty("--pxs-ground-top",`${c.footPct.toFixed(2)}%`),l){let[g,h]=pi[o.theme==="light"?"light":"dark"];l.setOnionColors(g,h),l.setOutlineBackdrop(u)}for(let[g,h,m]of[[ce,"darkroom","bdDarkroom"],[oe,"paper","bdPaper"],[he,"alpha","bdAlpha"]])b(g,"aria-pressed",u===h),b(g,"aria-label",s(m)),g.title=s(m);b(q,"aria-label",s("backdrop")),b(z,"aria-label",s("zoomAuto")),z.title=s("zoomAuto"),de()}function Mt(c,u,g){We(c);for(let[h,m]of u){let C=t.createElement("option");C.value=h,C.textContent=m,c.appendChild(C)}c.value=g}function Ge(){let c=oa();if(b(I,"data-collapsed",c),F.hidden=!c,R.hidden=c,P.textContent=D.textContent=s("appearance"),b(Y,"aria-label",s("appearanceCollapse")),Y.title=s("appearanceCollapse"),b(F,"aria-label",s("appearanceExpand")),b(F,"aria-expanded",!c),!T||!l)return;We(B);for(let C of Rr(T,{actionName:l.actionName,directionName:l.directionKey,outfitName:l.requestedOutfit,lutName:l.lut})){let N=r("i");N.style.background=Nr(C),B.appendChild(N)}X.textContent=s("palette"),We(L);for(let C of An(T)){let N=r("button","pxs-pill wb-pal-btn");N.type="button",N.id=`palette-btn-${C}`;let E=Da(C,i.locale);b(N,"data-palette",C),b(N,"aria-pressed",l.lut===C),b(N,"aria-label",`${s("palette")}: ${E}`),N.title=E;let H=r("span","pxs-swatch-dots");b(H,"aria-hidden",!0);for(let A of Rr(T,{actionName:l.actionName,directionName:l.directionKey,outfitName:l.requestedOutfit,lutName:C})){let K=r("i");K.style.background=Nr(A),b(K,"data-rgb",A.join(",")),H.appendChild(K)}N.appendChild(H),N.appendChild(r("span","",E)),x(N,"click",()=>Ve(()=>l.selectLut(C))),L.appendChild(N)}let u=_r(T,{outfitName:be||void 0,locale:i.locale});if(G.hidden=!u.visible,te.textContent=s("outfit"),b(Q,"aria-label",s("outfit")),u.visible){let C=l.resolvedOutfit();be=be==="base"?"base":be&&u.options.some(N=>N.id===be)?be:C||"base",Mt(Q,u.options.map(N=>[N.id||"base",N.label]),be)}else be="";let g=Pr(T,{actionName:l.actionName,directionName:l.directionKey,outfitName:be||void 0,locale:i.locale}),h=at(T),m=Pt(T);ne.hidden=h.length===0,Pe.textContent=s("weapon"),b(ae,"aria-label",s("weapon")),h.length&&Mt(ae,[["",s("slotAll")],...h.map(C=>[C.id,on(C.id,C.item,i.locale)])],l.showWeapon&&l.weaponId?l.weaponId:""),Ee.hidden=m.length===0,j.textContent=s("headgear"),b(ke,"aria-label",s("headgear")),m.length?(g.headgear.forceOff&&(l.showHeadgear||l.hatId)&&l.setHatId(null),ke.disabled=g.headgear.disabled,ke.title=g.headgear.tip||s("headgear"),Mt(ke,[["",s("slotAll")],...m.map(C=>[C.id,on(C.id,C.item,i.locale)])],!g.headgear.forceOff&&l.showHeadgear&&l.hatId?l.hatId:""),pe.hidden=!g.headgear.disabled,pe.textContent=g.headgear.disabled?g.headgear.reasonText:""):(pe.hidden=!0,pe.textContent=""),Ce.hidden=!g.vfx.visible,J.textContent=s("vfx"),b(Ce,"aria-pressed",l.showVfx),b(Ce,"aria-label",s("vfx")),Ce.title=g.vfx.tip}function Ot(){let c=Tr(T,{actionName:l?l.actionName:null,locale:i.locale});c.kind==="static"?(re.hidden=!0,Je.hidden=!1,Je.textContent=c.label,Oe=!1):c.kind==="menu"?(re.hidden=!1,Je.hidden=!0,re.textContent=Bt(l&&l.actionName||c.groups[0].items[0].id,i.locale),b(re,"aria-label",s("switchAction")),re.title=s("switchAction")):(re.hidden=!0,Je.hidden=!0,Oe=!1),Ne.hidden=c.kind==="hidden";let u=Oe&&c.kind==="menu";if(De.hidden=!u,b(re,"aria-expanded",u),We(De),!(!u||c.kind!=="menu")){b(De,"aria-label",s("motion"));for(let g of c.groups){if(c.grouped){let h=r("div","menu-group-label",g.label);b(h,"data-group",g.id),De.appendChild(h)}for(let h of g.items){let m=r("button","menu-item",h.label);m.type="button",b(m,"role","option"),b(m,"data-action",h.id),b(m,"aria-selected",!!(l&&h.id===l.actionName)),x(m,"click",()=>{Oe=!1,Ve(()=>l.selectAction(h.id))}),De.appendChild(m)}}}}function la(){let c=Rn(l?l.directions():[],l?l.directionKey:null);if(ln.hidden=c.hidden,b(Fe,"aria-label",s("direction")),We(Fe),!c.hidden)for(let u of c.cells){if(u.center||!u.key){let m=r("span","pxs-compass-center");b(m,"aria-hidden",!0),Fe.appendChild(m);continue}let g=r("button","pxs-compass-cell",u.key);g.type="button",Ln(g),b(g,"data-dir",u.key),g.disabled=u.disabled,b(g,"aria-pressed",!!(u.available&&l&&u.key===l.directionKey)),b(g,"aria-label",u.available?`${s("direction")} ${u.key}`:u.key);let h=u.key;x(g,"click",()=>{!g.disabled&&l&&Ve(()=>l.selectDirection(h))}),Fe.appendChild(g)}}function Ie(){let c=!!(l&&l.playing);Re.textContent=s(c?"pause":"play"),b(Re,"aria-label",Re.textContent),b(it,"aria-label",s("prevFrame")),it.title=s("prevFrame"),b(qe,"aria-label",s("nextFrame")),qe.title=s("nextFrame"),b(ot,"aria-pressed",!!(l&&l.flipped)),b(ot,"aria-label",s("flip")),ot.title=s("flip"),b(S,"aria-pressed",!!(l&&l.forceLoop)),b(S,"aria-label",s("loopToggle")),S.title=s("loopToggle"),b(k,"aria-label",s("speed")),k.title=s("speed")}function hn(c,u){let g=Math.max(1,u),h=g<=1?100:Math.round(c/(g-1)*100);Se.style.width=`${h}%`,Te.style.left=`${h}%`,yt.textContent=s("frameOf",{i:c+1,n:g}),b(_,"aria-label",s("scrubTimeline")),b(_,"aria-valuemax",g),b(_,"aria-valuenow",c+1);for(let m=0;m<Me.children.length;m++){let C=Me.children[m];m===c?b(C,"aria-current","step"):C.removeAttribute("aria-current")}}function ir(c){We(Me),b(Me,"aria-label",s("timelineLabel"));for(let u=0;u<c;u++){let g=r("button","wb-tick-btn");g.type="button",b(g,"data-frame-index",u),b(g,"aria-label",s("frameLabel",{n:u+1})),x(g,"click",()=>{l&&(l.seekFrame(u),Ie())}),Me.appendChild(g)}hn(jt.index,c)}function ca(c){if(!l||l.frameCount()<=1)return;let u=_.getBoundingClientRect?_.getBoundingClientRect():{width:100,left:0},g=Math.max(0,Math.min(1,(c-(Number(u.left)||0))/Math.max(1,u.width||100)));l.seekFrame(Math.round(g*(l.frameCount()-1))),Ie()}function se(){let c=$!=="none"&&Ir(n.getViewportWidth()||760)==="floating";$e.hidden=$==="none",b($e,"data-drawer",$),b($e,"data-floating",c),Ut.hidden=$!=="vfx",Si.hidden=$!=="tweak",b(ge,"aria-pressed",$==="vfx"),b(st,"aria-pressed",$==="tweak"),b(He,"aria-pressed",dt),b(xt,"aria-pressed",Kt),b(lt,"aria-pressed",me),Qe.hidden=!ie,cn.hidden=!ia();for(let[u,g]of[[ge,"railVfx"],[st,"railTweak"],[He,"railOnion"],[xt,"railInspect"],[lt,"railExport"],[$t,"close"]])b(u,"aria-label",s(g)),u.title=s(g);ct.textContent=$==="vfx"?s("railVfx"):$==="tweak"?s("railTweak"):"",b(O,"data-drag",$==="tweak"&&!!Z),b(O,"data-dragging",kt)}function da(c){let u=ar();for(let g of nr){if(!g.d.frames.length)continue;let h=g.d.frames[u?0:Math.floor(c/g.d.frameDuration)%g.d.frames.length],m=Math.max(1,Math.min(2,Math.floor(Math.min(48/Math.max(1,h.width),36/Math.max(1,h.height)))||1)),C=h.width*m,N=h.height*m;g.c.width!==C&&(g.c.width=C),g.c.height!==N&&(g.c.height=N);let E=g.c.getContext("2d");E&&(E.imageSmoothingEnabled=!1,E.clearRect(0,0,C,N),E.drawImage(h,0,0,C,N))}}let gn=()=>{Ct&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(Ct),Ct=0};function Hi(){if(gn(),$!=="vfx"||(da(Date.now()),ar()||typeof requestAnimationFrame!="function"))return;let c=u=>{if($!=="vfx"){Ct=0;return}da(u),Ct=requestAnimationFrame(c)};Ct=requestAnimationFrame(c)}let bn=c=>Math.max(-128,Math.min(128,Number.isFinite(c)?Math.round(c):0)),pt=c=>c&&typeof c=="object"&&!Array.isArray(c)?JSON.parse(JSON.stringify(c)):{};function ua(){let c=T&&T.slotOverrides&&T.slotOverrides.schemaVersion==="pxs-slot-overrides/1"?pt(T.slotOverrides):{},u={schemaVersion:"pxs-slot-overrides/1",slots:pt(c.slots)},g=pt(c.items);if(l)for(let[m,C]of Object.entries(l.gearTweaks)){if(!C||!C.dx&&!C.dy&&!C.layer)continue;let N=pt(g[m]),E=pt(N.all),H=pt(E.offset);(C.dx||C.dy)&&(E.offset={x:bn((Number(H.x)||0)+C.dx),y:bn((Number(H.y)||0)+C.dy)}),(C.layer==="back"||C.layer==="front")&&(E.layer=C.layer),N.all=E,g[m]=N}Object.keys(g).length&&(u.items=g);let h=pt(c.vfx);if(ie&&l){let m=l.actionName||"idle",C=Array.isArray(h[m])?[...h[m]].filter(E=>E&&E.vfxId!==ie):[],N={vfxId:ie,layer:Ke==="back"?"back":"front",triggerFrame:Math.max(0,Math.floor(Be)),anchor:ze||"center"};(xe||ve)&&(N.offset={x:bn(xe),y:bn(ve)}),C.push(N),h[m]=C}return Object.keys(h).length&&(u.vfx=h),u}let fa=(c,u,g,h,m)=>{let C=!!n.onSaveOverrides,N=C&&(!n.canSaveOverrides||n.canSaveOverrides());if(c&&(c.hidden=!C,c.disabled=!N||!u||Xt,c.textContent=s(Xt?"saving":"saveOverrides")),g){let E=[];if(C&&!N&&n.getSaveReadOnlyHint){let H=n.getSaveReadOnlyHint();H&&E.push(H)}h||E.push(m),g.hidden=E.length===0,g.textContent=E.join(" · ")}};async function pa(){if(!(Xt||!n.onSaveOverrides||!T||n.canSaveOverrides&&!n.canSaveOverrides())){Xt=!0,tt(),ue();try{await n.onSaveOverrides(ua())}catch(c){let u=c instanceof Error?c.message:String(c||"save failed");v(u),p(u)}finally{Xt=!1,tt(),ue()}}}function tt(){let c=!!ie;Wr.hidden=c,hi.hidden=!c,Wr.textContent=s("vfxDrawerEmpty"),gi.textContent=s("vfxSocket"),bi.textContent=s("vfxLayer"),Hn.textContent=s("layerBack"),Bn.textContent=s("layerFront"),b(Hn,"aria-pressed",Ke==="back"),b(Bn,"aria-pressed",Ke==="front"),yi.textContent=s("vfxTriggerFrame"),xi.textContent=String(Be),dn.value=String(Be),b(dn,"max",Math.max(0,(l?l.frameCount():4)-1)),vi.textContent=`${xe}px`,Gn.value=String(xe),wi.textContent=`${ve}px`,Vn.value=String(ve),$r.textContent=s("vfxClear"),Ur.textContent=s("vfxCopyBind"),un.textContent=s("vfxSendBind"),ki.textContent=c?rn(tn({vfxId:ie,socket:ze,layer:Ke,triggerFrame:Be,dx:xe,dy:ve})):"";let u=n.canSendChat();un.hidden=!u,un.disabled=!u||!c||Yt,fa(zr,c,Ci,u,f()?"可复制 JSON 粘贴到对话中使用。":"Copy JSON to paste into chat.")}let Ae=()=>{l&&l.setVfxOverlay(ie?{vfxId:ie,socket:ze,layer:Ke,triggerFrame:Be,dx:xe,dy:ve}:null),se(),tt()};function It(){let c=d&&d.assets||{},u=Object.keys(c);We(Gr);for(let h of ni){let m=r("button","pxs-pill",h==="all"?`${s("vfxFilterAll")} ${u.length}`:s(h==="loop"?"vfxFilterLoop":h==="once"?"vfxFilterOnce":h==="combat"?"vfxFilterCombat":"vfxFilterMove"));m.type="button",b(m,"data-wb-vfx-filter",h),b(m,"aria-pressed",er===h),x(m,"click",()=>{er=h,It()}),Gr.appendChild(m)}We(Vr),nr.length=0;for(let h of u){let m=c[h];if(!ai(h,m,er))continue;if(!Zt.has(h))try{Zt.set(h,La(m,"original",a))}catch{Zt.set(h,null)}let C=Zt.get(h)||null,N=r("button","wb-vfx-card");N.type="button",b(N,"data-wb-vfx-id",h),b(N,"aria-pressed",ie===h);let E=r("div","pxs-stage wb-vfx-thumb");b(E,"data-backdrop","darkroom");let H=a(48,36);b(H,"aria-hidden",!0),E.appendChild(H),N.appendChild(E),N.appendChild(r("span","wb-vfx-name",ri(h,m,i.locale))),x(N,"click",()=>{ie=ie===h?"":h,Ae(),It()}),Vr.appendChild(N),C&&nr.push({d:C,c:H})}let g=[...new Set(["center","head_top","feet","weapon_tip",...l?l.getInspectPoints().map(h=>h.id):[]])];g.includes(ze)||(ze="center"),Mt(Dn,g.map(h=>[h,h]),ze),tt(),Hi()}function or(c){if(!(!l||!T||!c)){if(at(T).some(u=>u.id===c)){(!l.showWeapon||l.weaponId!==c)&&l.setWeaponId(c);return}Pt(T).some(u=>u.id===c)&&!Pr(T,{actionName:l.actionName,directionName:l.directionKey,outfitName:be||void 0,locale:i.locale}).headgear.forceOff&&(!l.showHeadgear||l.hatId!==c)&&l.setHatId(c)}}let Lt=c=>{!l||!Z||(or(Z),l.setGearTweak(Z,c),de(),Ge(),ue(),se(),n.onStateChange&&n.onStateChange())},qt=(c,u)=>{let g=St();Lt({dx:Math.max(-32,Math.min(32,g.dx+c)),dy:Math.max(-32,Math.min(32,g.dy+u))})},sr=()=>{let c=St();return Oa({gearId:Z||void 0,dx:c.dx,dy:c.dy,layer:c.layer,outline:_e?ut:"none",hairLayers:l?l.hairVisibility:null})};function ue(){let c=rr();Kr.hidden=c.length>0,Mi.hidden=c.length===0,Kr.textContent=s("tweakNoGear"),c.length&&(!Z||!c.some(E=>E.id===Z))&&(Z=c[0].id),Oi.textContent=s("tweakTargetGear"),Mt(Wn,c.map(E=>[E.id,`${on(E.id,E.item,i.locale)} (${E.socket||E.kind})`]),Z),Ii.textContent=s("tweakDragHint");let u=St();Li.textContent=`${u.dx}px`,$n.value=String(u.dx),Ei.textContent=`${u.dy}px`,Un.value=String(u.dy),Ni.textContent=s("tweakLayer"),zn.textContent=s("layerBack"),Kn.textContent=s("layerFront"),b(zn,"aria-pressed",u.layer==="back"),b(Kn,"aria-pressed",u.layer==="front"),Ri.textContent=s("tweakOutline"),jn.textContent=_e?f()?"已开启":"On":f()?"已关闭":"Off",b(jn,"aria-pressed",_e),We(jr);let g={auto:s("outlineAuto"),charcoal:s("outlineCharcoal"),umber:s("outlineUmber"),chalk:s("outlineChalk")};for(let E of ya){let H=r("button","wb-outline-btn");H.type="button",b(H,"data-outline-preset",E),b(H,"aria-pressed",ut===E);let A=r("span","wb-outline-sw");A.style.background=Ft(E,o.material)||"#090b10",H.appendChild(A),H.appendChild(r("span","",g[E]||E)),x(H,"click",()=>{ut=E,_e=!0,l&&l.setOutlinePreset(E,o.material),ue(),se(),n.onStateChange&&n.onStateChange()}),jr.appendChild(H)}Ai.textContent=s("hairLayersTitle");let h=T&&l?li(T,l.actionName,l.directionKey):[];Yr.hidden=h.length>0,Yn.hidden=h.length===0,Yr.textContent=s("hairLayersEmpty"),We(Yn);let m={hair_back:s("hairBack"),hair_bangs:s("hairBangs"),hair_top:s("hairTop")};for(let E of h){let H=r("button","pxs-pill",m[E]);H.type="button",b(H,"data-hair-layer",E),b(H,"aria-pressed",l?l.hairVisibility[E]!==!1:!0),x(H,"click",()=>{l&&(l.setHairLayerVisibility(E,l.hairVisibility[E]===!1),ue(),se(),n.onStateChange&&n.onStateChange())}),Yn.appendChild(H)}let C=!!(l&&l.comparingOriginal);fn.textContent=s(C?"tweakComparing":"tweakCompare"),b(fn,"aria-pressed",C),Xr.textContent=s("tweakReset"),Fi.textContent=rn(sr()),Zr.textContent=s("tweakCopyDelta"),pn.textContent=s("tweakSendDelta");let N=n.canSendChat();pn.hidden=!N,pn.disabled=!N||Yt,fa(Jr,!!T,Ti,N,f()?"可复制 Delta JSON 粘贴到对话中使用。":"Copy Delta JSON to paste into chat.")}let lr=()=>{wt&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(wt),wt=0},ma=()=>l?Math.max(20,Math.round(l.frameDuration/Math.max(.1,l.playbackSpeed))):100,yn=()=>l&&!l.comparingOriginal?Ft(l.outlinePreset,o.material):null;function je(){if(lr(),Xn.hidden=!me,!(!me||!l||!T)){_i.textContent=s("exportTitle"),Pi.textContent=s("exportScale"),Di.textContent=s("exportFormat"),Zn.textContent=s("exportFmtPng"),Jn.textContent=s("exportFmtGif"),b(Zn,"aria-pressed",Ue==="png"),b(Jn,"aria-pressed",Ue==="gif"),b(qr,"aria-label",s("close"));for(let c of["1","2","4"])b(e(`export-scale-${c}`),"aria-pressed",String(ye)===c);try{if(Ue==="gif"){if(!l.frames.length)throw new Error("No frames available to export");Qn.textContent=s("exportDownloadGif"),b(Qr,"data-backdrop","alpha");let c=yn(),u=c?l.frames.map(A=>Ht(A,c,a)):l.frames,g=Math.max(...u.map(A=>A.width)),h=Math.max(...u.map(A=>A.height)),m=g*ye,C=h*ye,N=ma(),E=l.flipped;vt.width=m,vt.height=C;let H=A=>{let K=u[A];if(!K)return;let le=vt.getContext("2d");if(!le)return;le.imageSmoothingEnabled=!1,le.clearRect(0,0,m,C),E&&typeof le.save=="function"&&typeof le.translate=="function"&&typeof le.scale=="function"&&typeof le.restore=="function"?(le.save(),le.translate(m,0),le.scale(-1,1),le.drawImage(K,0,0,K.width*ye,K.height*ye),le.restore()):le.drawImage(K,0,0,K.width*ye,K.height*ye)};if(H(0),!ar()&&u.length>1&&typeof requestAnimationFrame=="function"){let A=0,K=0,le=Nt=>{if(!me||Ue!=="gif"||!l){wt=0;return}A||(A=Nt);let Rt=Math.floor(Math.max(0,Nt-A)/N)%u.length;Rt!==K&&(K=Rt,H(Rt)),wt=requestAnimationFrame(le)};wt=requestAnimationFrame(le)}qn.textContent=`${l.frameCount()}f · ${m}×${C} px @ ${ye}× · ${N}ms`}else{Qn.textContent=s("exportDownload"),b(Qr,"data-backdrop",o.material);let c=nn(l.frames,{scale:ye,outlineHex:yn(),flipped:l.flipped,createCanvas:a});vt.width=c.width,vt.height=c.height;let u=vt.getContext("2d");u&&(u.imageSmoothingEnabled=!1,u.clearRect(0,0,c.width,c.height),u.drawImage(c,0,0,c.width,c.height)),qn.textContent=`${l.frameCount()}f · ${c.width}×${c.height} px @ ${ye}×`}}catch(c){qn.textContent=c instanceof Error?c.message:String(c)}}}function Ve(c){if(l)try{c(),Ge(),Ot(),la(),ft(),Ie(),Me.children.length!==l.frameCount()&&ir(l.frameCount()),hn(l.currentFrameIndex(),l.frameCount()),$==="vfx"&&tt(),$==="tweak"&&ue(),me&&je(),de(),n.onStateChange&&n.onStateChange()}catch(u){v("Error: "+(u instanceof Error?u.message:"decode failed"))}}function cr(){k.children.length!==pr.length&&Mt(k,pr.map(c=>[String(c),`${c}×`]),String(l?l.playbackSpeed:1)),k.value=String(l?l.playbackSpeed:1),b(U,"aria-label",s("zoomOut")),U.title=s("zoomOut"),b(V,"aria-label",s("zoomIn")),V.title=s("zoomIn"),ft(),Ge(),Ot(),la(),Ie(),l?ir(l.frameCount()):hn(jt.index,jt.count),se(),$==="vfx"&&It(),$==="tweak"&&ue(),me&&je(),de()}function Et(c){$=$===c&&c!=="none"?"none":c,$!=="tweak"&&l&&l.comparingOriginal&&l.setComparingOriginal(!1),$==="tweak"&&Z&&or(Z),$==="vfx"?It():gn(),$==="tweak"&&ue(),se(),Ge(),de(),n.onOverlayChange&&n.onOverlayChange()}function ha(c,u={}){T=c,be="",Z="",ie="",xe=0,ve=0,Be=0,_e=!1,ut="auto",l?(l.stop(),l.vfxBank=d):l=new _t(O,{maxScale:6,minScale:1,vfxBank:d,onFrame:(h,m)=>{jt={index:h,count:m},Me.children.length!==m&&ir(m),hn(h,m),l&&(Re.textContent=l.playing?s("pause"):s("play")),de()}}),l.showWeapon=!1,l.showHeadgear=!1,l.showVfx=!1,l.flipped=!1,l.setOutlinePreset("none",o.material),l.setOnionSkin(dt),l.setRig(c,{lutName:"original",keepScale:u.keepScale});let g=rr();Z=g.length?g[0].id:"",et(u.keepScale?l.scale:Jt(c)),cr(),l.play(),Ie(),Qt.onRigChanged(c)}function Bi(c,u={}){if(!l){ha(c,{keepScale:u.keepScale});return}let g=u.actionName!==void 0?u.actionName:l.actionName,h=u.directionName!==void 0?u.directionName:l.directionKey,m=u.lutName!==void 0?u.lutName:l.lut,C=u.outfitName!==void 0?u.outfitName:be,N=u.keepScale!==void 0?u.keepScale:!0,E=l.showWeapon,H=l.weaponId,A=l.showHeadgear,K=l.hatId,le=l.showVfx;T=c,be=C,ie="",xe=0,ve=0,Be=0,_e=!1,ut="auto",l.stop(),l.vfxBank=d,l.showWeapon=!1,l.showHeadgear=!1,l.showVfx=!1,l.setOutlinePreset("none",o.material),l.setOnionSkin(dt),l.setRig(c,{actionName:g,directionName:h,outfitName:C,lutName:m,keepScale:N});let Nt=at(c),Rt=Pt(c);H&&Nt.some(en=>en.id===H)?l.setWeaponId(H):E&&!H&&Nt.length>0&&l.setShowWeapon(!0),K&&Rt.some(en=>en.id===K)?l.setHatId(K):A&&!K&&Rt.length>0&&l.setShowHeadgear(!0),le&&l.setShowVfx(!0);let dr=rr();(!Z||!dr.some(en=>en.id===Z))&&(Z=dr.length?dr[0].id:""),et(N?l.scale:Jt(c)),cr(),l.play(),Ie()}async function ga(c){if(!(Yt||!n.canSendChat()||!n.onSendChat)){Yt=!0,tt(),ue();try{await n.onSendChat(c),p(s("sentToChat"))}catch(u){let g=(f()?"发送失败：":"Failed to send: ")+(u instanceof Error?u.message:String(u||"unknown error"));v(g),p(g)}finally{Yt=!1,tt(),ue()}}}let Qt=fi({doc:t,stage:y,rigWrap:O,getPlayer:()=>l,getRig:()=>T,isChinese:f,isBlocked:()=>$!=="none"||me||Oe,onSyncActionUi:()=>{Ot(),Ie(),de()},onToast:p});function Gi(c){if(!c||typeof c.key!="string"||c.metaKey||c.altKey)return!1;let u=c.target,g=u&&u.tagName?u.tagName.toUpperCase():"";if(c.key==="Escape")return me?(me=!1,je(),se(),n.onOverlayChange&&n.onOverlayChange(),!0):Oe?(Oe=!1,Ot(),!0):$!=="none"?(Et("none"),!0):!1;if(u&&(u.isContentEditable||g==="INPUT"||g==="TEXTAREA"||g==="SELECT")||!l)return!1;if(Qt.handleKeydown(c))return!0;if(c.ctrlKey)return!1;if($==="tweak"&&Z&&/^Arrow/.test(c.key)){c.preventDefault&&c.preventDefault();let h=c.shiftKey?5:1;return qt(c.key==="ArrowLeft"?-h:c.key==="ArrowRight"?h:0,c.key==="ArrowUp"?-h:c.key==="ArrowDown"?h:0),!0}return c.key===" "||c.key==="Spacebar"?(c.preventDefault&&c.preventDefault(),l.toggle(),Ie(),!0):c.key==="ArrowLeft"?(c.preventDefault&&c.preventDefault(),Ve(()=>l.stepFrame(-1)),!0):c.key==="ArrowRight"?(c.preventDefault&&c.preventDefault(),Ve(()=>l.stepFrame(1)),!0):c.key==="f"||c.key==="F"?(l.toggleFlip(),Ie(),de(),!0):c.key==="b"||c.key==="B"?(o.cycle(),ft(),!0):!1}x(Y,"click",()=>{zt=!0,Ge(),de()}),x(F,"click",()=>{zt=!1,Ge(),de()}),x(Q,"change",()=>{l&&(be=Q.value||"base",Ve(()=>l.selectOutfit(be)))}),x(ae,"change",()=>{if(l){let c=ae.value||null;Ve(()=>{l.setWeaponId(c),c&&(Z=c)})}}),x(ke,"change",()=>{if(l&&!ke.disabled){let c=ke.value||null;Ve(()=>{l.setHatId(c),c&&(Z=c)})}}),x(Ce,"click",()=>{l&&(l.setShowVfx(!l.showVfx),Ge())}),x(ce,"click",()=>{o.setMaterial("darkroom"),ft()}),x(oe,"click",()=>{o.setMaterial("paper"),ft()}),x(he,"click",()=>{o.setMaterial("alpha"),ft()}),x(U,"click",()=>l&&et(l.scale-1)),x(V,"click",()=>l&&et(l.scale+1)),x(z,"click",()=>T&&et(Jt(T))),x(y,"wheel",c=>{l&&(c.preventDefault&&c.preventDefault(),et(l.scale+(c.deltaY<0?1:-1)))}),x(y,"dblclick",()=>T&&et(Jt(T))),x(re,"click",()=>{Oe=!Oe,Ot(),n.onOverlayChange&&n.onOverlayChange()}),x(Re,"click",()=>{l&&(l.toggle(),Ie())}),x(it,"click",()=>l&&Ve(()=>l.stepFrame(-1))),x(qe,"click",()=>l&&Ve(()=>l.stepFrame(1))),x(ot,"click",()=>{l&&(l.toggleFlip(),Ie(),de())}),x(k,"change",()=>{let c=Number(k.value);l&&Number.isFinite(c)&&c>0&&l.setPlaybackSpeed(c)}),x(S,"click",()=>{l&&(l.setForceLoop(!l.forceLoop),Ie())}),x(_,"pointerdown",c=>{let u=c;typeof u.button=="number"&&u.button!==0||(mn=!0,ca(u.clientX))}),x(O,"pointerdown",c=>{if($!=="tweak"||!Z||!l)return;let u=c;if(typeof u.button=="number"&&u.button!==0)return;let g=St();kt=!0,ta=u.clientX,na=u.clientY,ra=g.dx,aa=g.dy,se()});let ba=()=>{mn=!1,kt&&(kt=!1,se()),l&&l.comparingOriginal&&(l.setComparingOriginal(!1),ue())};typeof window<"u"&&(x(window,"pointermove",c=>{let u=c;mn&&ca(u.clientX),kt&&l&&Z&&Lt({dx:Math.max(-32,Math.min(32,ra+Math.round((u.clientX-ta)/Math.max(1,l.scale)*(l.flipped?-1:1)))),dy:Math.max(-32,Math.min(32,aa+Math.round((u.clientY-na)/Math.max(1,l.scale))))})}),x(window,"pointerup",ba),x(window,"pointercancel",ba)),x(ge,"click",()=>Et("vfx")),x(st,"click",()=>Et("tweak")),x(He,"click",()=>{dt=!dt,l&&l.setOnionSkin(dt),se()}),x(xt,"click",()=>{Kt=!Kt,de(),se()}),x(lt,"click",()=>{me=!me,je(),se(),n.onOverlayChange&&n.onOverlayChange()}),x($t,"click",()=>Et("none")),x(Dn,"change",()=>{ze=Dn.value||"center",Ae()}),x(Hn,"click",()=>{Ke="back",Ae()}),x(Bn,"click",()=>{Ke="front",Ae()}),x(dn,"input",()=>{Be=Math.max(0,Math.floor(Number(dn.value)||0)),Ae()}),x(Gn,"input",()=>{xe=Math.round(Number(Gn.value)||0),Ae()}),x(e("wb-vfx-dx-minus"),"click",()=>{xe=Math.max(-32,xe-1),Ae()}),x(e("wb-vfx-dx-plus"),"click",()=>{xe=Math.min(32,xe+1),Ae()}),x(Vn,"input",()=>{ve=Math.round(Number(Vn.value)||0),Ae()}),x(e("wb-vfx-dy-minus"),"click",()=>{ve=Math.max(-32,ve-1),Ae()}),x(e("wb-vfx-dy-plus"),"click",()=>{ve=Math.min(32,ve+1),Ae()}),x($r,"click",()=>{ie="",Ae(),It()}),x(Ur,"click",async()=>{if(!ie)return;let c=rn(tn({vfxId:ie,socket:ze,layer:Ke,triggerFrame:Be,dx:xe,dy:ve})),u=await an(c);p(u==="unavailable"?c:s("copiedItem",{item:ie}))}),x(un,"click",()=>{ie&&ga(Xa({vfxId:ie,socket:ze,layer:Ke,triggerFrame:Be,dx:xe,dy:ve},n.getRigLabel()))}),x(zr,"click",()=>{pa()}),x(Wn,"change",()=>{Z=Wn.value,or(Z),Ge(),ue(),de()}),x($n,"input",()=>Lt({dx:Math.round(Number($n.value)||0)})),x(e("wb-tweak-dx-minus"),"click",()=>qt(-1,0)),x(e("wb-tweak-dx-plus"),"click",()=>qt(1,0)),x(Un,"input",()=>Lt({dy:Math.round(Number(Un.value)||0)})),x(e("wb-tweak-dy-minus"),"click",()=>qt(0,-1)),x(e("wb-tweak-dy-plus"),"click",()=>qt(0,1)),x(zn,"click",()=>Lt({layer:St().layer==="back"?null:"back"})),x(Kn,"click",()=>Lt({layer:St().layer==="front"?null:"front"})),x(jn,"click",()=>{_e=!_e,l&&l.setOutlinePreset(_e?ut:"none",o.material),ue(),se(),n.onStateChange&&n.onStateChange()});let Vi=()=>{l&&l.comparingOriginal&&(l.setComparingOriginal(!1),ue())};x(fn,"pointerdown",()=>{l&&(l.setComparingOriginal(!0),ue())});for(let c of["pointerup","pointerleave","pointercancel"])x(fn,c,Vi);x(Xr,"click",()=>{l&&(l.clearGearTweaks(),_e=!1,ut="auto",l.setOutlinePreset("none",o.material),l.hairVisibility={},l.setComparingOriginal(!1),l.setVfxOverlay(l.vfxOverlay),de(),ue(),se(),n.onStateChange&&n.onStateChange())}),x(Zr,"click",async()=>{let c=rn(sr()),u=await an(c);p(u==="unavailable"?c:s("copiedItem",{item:"Delta JSON"}))}),x(pn,"click",()=>{ga(Za(sr(),n.getRigLabel()))}),x(Jr,"click",()=>{pa()}),x(qr,"click",()=>{me=!1,je(),se(),n.onOverlayChange&&n.onOverlayChange()}),x(Zn,"click",()=>{Ue!=="png"&&(Ue="png",je())}),x(Jn,"click",()=>{Ue!=="gif"&&(Ue="gif",je())});for(let c of["1","2","4"])x(e(`export-scale-${c}`),"click",()=>{ye=Number(c),je()});return x(Qn,"click",()=>{if(!(!l||!T))try{if(Ue==="gif"){let c=Ka(l.frames,{scale:ye,frameDurationMs:ma(),loop:l.effectiveLoop()?"infinite":"once",outlineHex:yn(),flipped:l.flipped,createCanvas:a}),u=`${T.id||"rig"}-${l.actionName||"idle"}${l.directionKey?"-"+l.directionKey:""}-${ye}x.gif`;p(qa(c.bytes,u)?u:s("copied"))}else{let c=nn(l.frames,{scale:ye,outlineHex:yn(),flipped:l.flipped,createCanvas:a}),u=`${T.id||"rig"}-${l.actionName||"idle"}-${ye}x.png`;p(Ja(c,u)?u:s("copied"))}}catch(c){v(c instanceof Error?c.message:String(c))}}),{get player(){return l},get drawer(){return $},get exportOpen(){return me},get actionMenuOpen(){return Oe},get appearanceCollapsed(){return oa()},get inspectEnabled(){return Kt},get onionEnabled(){return dt},get tweakDirty(){return ia()},get lastInspectLayout(){return tr},get lastFrame(){return jt},buildSlotOverrides:ua,setVfxBank:c=>{d=c,Zt.clear(),l&&(l.vfxBank=c),$==="vfx"&&It(),Ge()},setPlayEnabled:(c,u)=>{Qt.setEnabled(c,u)},setRig:ha,reloadRig:Bi,clearRig:()=>{l&&(l.pause(),l.stop()),T=null,kt=!1,mn=!1,me=!1,Oe=!1,Qt.setEnabled(!1,!0),gn(),lr(),Xn&&(Xn.hidden=!0),De&&(De.hidden=!0),b(re,"aria-expanded",!1),de(),se()},setDrawer:Et,closeDrawer:()=>{$!=="none"&&Et("none")},closeExport:()=>{me&&(me=!1,je(),se(),n.onOverlayChange&&n.onOverlayChange())},closeActionMenu:()=>{Oe&&(Oe=!1,Ot())},handleKeydown:Gi,applyScale:et,computeFitScale:Jt,applyStageMaterial:ft,syncLayout:()=>{se(),Ge(),de()},syncPlayback:()=>{Ie()},renderAll:cr,updateChatHint:()=>{tt(),ue()},stop:()=>{Qt.stop(),gn(),lr(),l&&l.stop()}}}return Yi(Go);})();\nglobalThis.PXSPlayer = PXSStudioUI;\n</script><script>(()=>{"use strict";const u=PXSStudioUI,C="pxs-rig-character/1",S="antigravity-file://",G="com.google.antigravity/resources/write",U=10*1024*1024,B={"schemaVersion":"vfx-bank/1","assets":{"vfx_slash_arc":{"id":"vfx_slash_arc","label":"Slash Arc","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"BgAOARIABgEIAwYBDAAGAQgDBgEMAAQBDgMGAQgADgESAAYBCAMGAQwABgEIAwYBDAAEAQ4DBgEGAAQBCgMEAQ4ABAEEAwgGBAMEAQgABAEEAwgGBAMEAQgABAECAw4GBAMEAQQABAEKAwQBDgAEAQQDCAYEAwQBCAAEAQQDCAYEAwQBCAAEAQIDDgYEAwQBAgAEAQIDCgYCAwIBDAAEAQIDBgYEAwYGAgMCAQYABAECAwYGBgMEBgIDBAEEAAQBAgMEBgoDBgYCAwIBAgAEAQIDCgYCAwIBDAAEAQIDBgYEAwYGAgMCAQYABAECAwYGBgMEBgIDBAEEAAQBAgMEBgoDBgYCAwYBAgMEBggDBAEKAAQBAgMEBgQDBAEEAwIGAgMCAQQABAECAwQGBAMGAQIDBAYCAwgBAgMCBgQDCgEEAwIGAgMGAQIDBAYIAwQBCgAEAQIDBAYEAwQBBAMCBgIDAgEEAAQBAgMEBgQDBgECAwQGAgMIAQIDAgYEAwoBBAMCBgIDBAECAwQGAgMKAQwAAgECAwQGAgMMAQIDBAEEAAIBAgMEBgIDBgECAAQBBAMCBgIDBAECAwQGAgMEAQYABgECAwIGAgMCAQIDBAYCAwoBDAACAQIDBAYCAwwBAgMEAQQAAgECAwQGAgMGAQIABAEEAwIGAgMEAQIDBAYCAwQBBgAGAQIDAgYCAwIBAgMCBgIDBAEUAAIDBAYCAwQBCAAGAQYAAgECAwIGAgMEAQgABgECAwYBAgMCBgIDBAEMAAIBAgMCBgIDAgECAwIGAgMEARQAAgMEBgIDBAEIAAYBBgACAQIDAgYCAwQBCAAGAQIDBgECAwIGAgMEAQwAAgECAwIGBAMCBgIDBAEWAAIDAgYCAwQBFgACAwIGAgMEAQ4ABgECAAIBAgMCBgIDAgEOAAIBAgMCBgQDAgYCAwQBFgACAwIGAgMEARYAAgMCBgIDBAEOAAYBAgACAQIDAgYCAwIBDgACAQIDAgYEAwIGAgMCARgAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBDgAEAQIDAgECAwIGAgMCARgAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBDgAEAQIDAgECAwIGAgMEARYAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBEAAGAQIDAgYCAwQBFgACAwIGAgMCARgAAgMCBgIDAgEYAAIBAgMCBgIDAgEQAAYBAgMEBgIDAgEWAAIDAgYCAwQBFgACAwIGAgMEARYAAgECAwIGAgMCARYAAgMEBgIDAgEWAAIDAgYCAwQBFgACAwIGAgMEARYAAgECAwIGAgMCARYAAgECAwIGAgMEARQAAgMEBgIDBAEUAAIDBAYCAwIBFgACAQIDAgYCAwQBFAACAQIDAgYCAwQBFAACAwQGAgMEARQAAgMEBgIDAgEWAAIBAgMCBgIDBAEUAAIHAgMEBgIDAgEUAAIBAgMCBgQDBAESAAIBAgMCBgIDBgESAAIBAgMEBgIDBgEQAAIHAgMEBgIDAgEUAAIBAgMCBgQDBAESAAIBAgMCBgIDBgESAAIBAgMEBgIDBgEQAAIBAgcEAwQBFAAEAQIDBAYCAwIBEgACAQIDBAYEAwYBDgAEAQIDBAYEAwoBCAACAQIHBAMEARQABAECAwQGAgMCARIAAgECAwQGBAMGAQ4ABAECAwQGBAMKAQgABAECBwQBGAAEAQIDAgYCAwIBEgAEAQIDBgYEAwQBDgAEAQIDBgYIAwQBBgAEAQIHBAEYAAQBAgMCBgIDAgESAAQBAgMGBgQDBAEOAAQBAgMGBggDBAEIAAYBHAACAQQHBAEUAAQBBAMGBgIDAgEQAAQBBAMKBgIDAgEIAAYBHAACAQQHBAEUAAQBBAMGBgIDAgEQAAQBBAMKBgIDAgEqAAgBGAAGAQQDAgcEARIABgEIAwIHBAEqAAgBGAAGAQQDAgcEARIABgEIAwIHBAEGAA==","codec":"rle-b64/1","palette":[[0,0,0],[8,16,34],[16,67,92],[32,183,208],[93,238,242],[170,248,250],[255,255,255],[77,116,255]],"luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_slash_after":{"id":"vfx_slash_after","label":"Slash Afterimage","frameDurationMs":60,"loop":false,"cell":32,"strip":{"width":96,"height":32,"transparentIndex":0,"indices":"DAAMARQADAEUAAwBFAAMARQADAEUAAwBEAAGAQgDBgEMAAYBCAMGAQwABgEIAwYBDAAGAQgDBgEMAAYBCAMGAQwABgEIAwYBCgAEAQQDCAYEAwQBCAAEAQQDCAYCAwIHAgEKAAQBAgcCAwgGAgMCBwQBCAAEAQQDCAYEAwQBCAAEAQQDCAYCAwIHAgEKAAQBAgcCAwgGAgMCBwQBBgAEAQIDBgYEAwYGAgMCAQYABAECAwYGBAMCBgIDBAEIAAQBAgMCBgIDAgYEAwYGAgMCAQYABAECAwYGBAMGBgIDAgEGAAQBAgMGBgQDAgYCAwQBCAAEAQIDAgYCAwIGBAMGBgIDAgEEAAQBAgMEBgQDBAEGAwQBBAAEAQIDAgcCBgQDBAECAwQBCAAEAQIDAgYCAwIBAgMEAQYDBAEEAAQBAgMEBgQDBAEGAwQBBAAEAQIDAgcCBgQDBAECAwQBCAAEAQIDAgYCAwIBAgMEAQYDBAECAAQBAgMCBgQDEAEEAAQBCAMMAQgABAECBwIGAgMUAQIABAECAwIGBAMQAQQABAEIAwwBCAAEAQIHAgYCAxQBAgACAQIDBAYCAwQBEgACAQIDBAYCAwQBEgACAQIDBAYCAwIBDAACAQIHAgECAAIBAgMEBgIDBAESAAIBAgMEBgIDBAESAAIBAgMEBgIDAgEMAAIBAgcCAQIAAgECAwIGAgMEARQAAgECAwIHAgMEARQAAgECAwIGAgMEAQwABgECAAIBAgMCBgIDBAEUAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEMAAYBAgACAQIDAgYCAwIBFgACAQIDAgYCAwIBFgAEAQIDBAEWAAIBAgMCBgIDAgEWAAIBAgMCBgIDAgEWAAQBAgMEARYAAgECAwIGAgMCARYAAgECAwIGAgMCARYABAECAwQBFgACAQIDAgYCAwIBFgACAQIDAgYCAwIBFgAEAQIDBAEWAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIHAgMCARQAAgECAwQGAgMCARQAAgECAwQGAgMCARQAAgECAwIGAgcCAwIBFAACAQIDBAYCAwIBFAACAQIDBAYCAwIBFAAEAQIDAgYCAwIBFAAEAQIDAgYCAwQBEgAEAQIDAgYCAwQBEgAEAQIDAgYCAwIBFAAEAQIDAgYCAwQBEgAEAQIDAgYCAwQBFAAEAQIDBAEWAAQBAgMCBgIDAgEUAAQBAgMCBgIDBAESAAQBAgMEARYABAECAwIGAgMCARQABAECAwIGAgMEARQABgEaAAQBAgMEARYABAECAwIGAgMCARQABgEaAAQBAgMEARYABAECAwIGAgMCATYABgEaAAQBAgMEATYABgEaAAQBAgMEARAA","codec":"rle-b64/1","palette":[[0,0,0],[15,17,38],[38,45,89],[70,83,148],[112,148,190],[190,225,238],[250,253,255],[93,201,225]],"luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_cast_charge":{"id":"vfx_cast_charge","label":"Cast Charge","frameDurationMs":90,"loop":true,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"indices":"/wBLAAgBFgAQARIADgEUAAoBGAAKARIACAEWABABEgAOARQACgEYAAoBDgAGAQQCCAEOAAQBDAICAQ4ABgEKAgYBEAACAQYCBgEMAAoBBgIGAQoABgEEAggBDgAEAQwCAgEOAAYBCgIGARAAAgEGAgYBDAAKAQYCBgEIAAQBBAIKBAIBDAAEAQICAgEKBAQBCgAEAQQCAgECBAIHBAQEAgQBDgAGAQIEAgcCAgQBCAAEAQQCBAMGAQQCBAEGAAQBBAIKBAIBDAAEAQICAgEKBAQBCgAEAQQCAgECBAIHBAQEAgQBDgAGAQIEAgcCAgQBCAAEAQQCBAMGAQQCBAEGAAIBAgICAQIEDAEKAAQBAgICAQIHCgECBAIBCgACAQICBgECAwIBAgMCAQIEAgECAgIBBgAMAQIDBAECBAICBAEGAAIBAgICAQIDDgECAgIBBgACAQICAgECBAwBCgAEAQICAgECBwoBAgQCAQoAAgECAgYBAgMCAQIDAgECBAIBAgICAQYADAECAwQBAgQCAgQBBgACAQICAgECAw4BAgICAQQABAECBwIEBgECAwIBAgMGAQYAAgECAgwBAgMGAQoAFAECBAQBBgACAQQDAgECAwYBAgMCAQIEAgICAQQABAECAgIDBAECAwIBBAMCAQIHAgIEAQIABAECBwIEBgECAwIBAgMGAQYAAgECAgwBAgMGAQoAFAECBAQBBgACAQQDAgECAwYBAgMCAQIEAgICAQQABAECAgIDBAECAwIBBAMCAQIHAgIEAQIAAgECAgIEBgECAwIFBgECAwIBBgACAQICAgECAwYBAgMCAQIDBAEKAAYBAgMEAQQDBgECBAIBBAAEAQIDEAECAwIEBAECAAIBAgICAxIBAgQCAgIBAgACAQICAgQGAQIDAgUGAQIDAgEGAAIBAgICAQIDBgECAwIBAgMEAQoABgECAwQBBAMGAQIEAgEEAAQBAgMQAQIDAgQEAQIAAgECAgIDEgECBAICAgECAAIBAgIGAQIDAgUCBgIFCAEGAAIBAgIIAQIFAgYCBQIBAgMCAQgABAECAwYBAgUCBgIFAgMIAQQAAgECAgIDBAECAwIFAgYCBQYBAgQCAgIBAgACAQICBAMCAQIDAgUCBgIFBAECAwIEAgICAQIAAgECAgYBAgMCBQIGAgUIAQYAAgECAggBAgUCBgIFAgECAwIBCAAEAQIDBgECBQIGAgUCAwgBBAACAQICAgMEAQIDAgUCBgIFBgECBAICAgECAAIBAgIEAwIBAgMCBQIGAgUEAQIDAgQCAgIBAgACAQICAgECAwIBAgUGBgIFAgECAwIBBgAMAQYGBgEIAAIBAgICAwIBAgMCAQYGAgECAwIBCAACAQICAgMEAQIDBgYCAwQBAgQEAQIAAgECAgIDBAECAwYGAgMEAQIEAgICAQIAAgECAgIBAgMCAQIFBgYCBQIBAgMCAQYADAEGBgYBCAACAQICAgMCAQIDAgEGBgIBAgMCAQgAAgECAgIDBAECAwYGAgMEAQIEBAECAAIBAgICAwQBAgMGBgIDBAECBAICAgECAAIBAgIIAQIFAgYCBQIDCgEEAAIBAgMCAQIDAgECBQIGAgUIAQYAAgECAgIDBAECAwIFAgYCBQYBCAACAQICAgMGAQIFAgYCBQIDBAECBAIBBAACAQICBAMEAQIFAgYCBQIDAgECAwIEAgICAQIAAgECAggBAgUCBgIFAgMKAQQAAgECAwIBAgMCAQIFAgYCBQgBBgACAQICAgMEAQIDAgUCBgIFBgEIAAIBAgICAwYBAgUCBgIFAgMEAQIEAgEEAAIBAgIEAwQBAgUCBgIFAgMCAQIDAgQCAgIBAgACAQICAgECAwYBAgUCAwgBAgcCAQIABAECAwQBAgMCAQIDBgECAwIBBgACAQICAgMGAQQDBAECAwIBCAAEAQQDFAEEAAIBAgICAxIBAgQCAgIBAgACAQICAgECAwYBAgUCAwgBAgcCAQIABAECAwQBAgMCAQIDBgECAwIBBgACAQICAgMGAQQDBAECAwIBCAAEAQQDFAEEAAIBAgICAxIBAgQCAgIBAgAKAQIDAgECAwYBAgMCAgQBAgACAQICAgECAwQBAgMMAQYABAECAgIDEAEKAAIBAgICAwIBAgMGAQIDBAECAwIBBAAEAQICAgMCAQQDAgECAwQBAgQGAQIACgECAwIBAgMGAQIDAgIEAQIAAgECAgIBAgMEAQIDDAEGAAQBAgICAxABCgACAQICAgMCAQIDBgECAwQBAgMCAQQABAECAgIDAgEEAwIBAgMEAQIEBgEIAAIBAgMKAQIDAgECAgIBBAAEAQICAgECAwoBAgMEAQgAAgECAgIBAgMCAQIDAgECAwIBDgAEAQICAgMEAQIDDAEGAAIBAgIOAQIDBAEMAAIBAgMKAQIDAgECAgIBBAAEAQICAgECAwoBAgMEAQgAAgECAgIBAgMCAQIDAgECAwIBDgAEAQICAgMEAQIDDAEGAAIBAgIOAQIDBAEMAAIBAgIKAwQCBAEGAAQBAgICAQoDAgECBwIBCAAEAQQCBgMGAQ4ABAECAggBEAAEAQIHAgEEAAIBAgMGAQ4AAgECAgoDBAIEAQYABAECAgIBCgMCAQIHAgEIAAQBBAIGAwYBDgAEAQICCAEQAAQBAgcCAQQAAgECAwYBDgAEAQoCBgEKAAQBDgIEAQoABgEGAgIHAgICARAABgECBwIBFAAGAQQABgESAAQBCgIGAQoABAEOAgQBCgAGAQYCAgcCAgIBEAAGAQIHAgEUAAYBBAAGARQADgEQABIBEAAOARQABgE4AA4BEAASARAADgEUAAYBLgA=","codec":"rle-b64/1","palette":[[0,0,0],[18,10,35],[55,26,91],[120,55,178],[49,174,202],[153,231,240],[255,255,255],[224,112,250]],"luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_cast_burst":{"id":"vfx_cast_burst","label":"Cast Burst","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"indices":"TgAGAZoABgF6AAYBGgACAQIHAgEeAAYBVgAGARoAAgECBwIBHgAGAVYAAgECBwIBGgACAQIDAgEeAAIBAgcCAQoABgFGAAIBAgcCARoAAgECAwIBHgACAQIHAgEKAAYBRgACAQIDAgESAAYBAgACAQIEAgECAAYBDgAKAQIDAgEKAAIBAgcCAQYABgEEAAYBMAACAQIDAgESAAYBAgACAQIEAgECAAYBDgAKAQIDAgEKAAIBAgcCAQYABgEEAAYBMAACAQIEAgESAAIBAgcGAQIEBgECBwIBBgAKAQIHBAECAwIEAgEKAAYBBgACAQIDAgEEAAIBAgcCATAAAgECBAIBEgACAQIHBgECBAYBAgcCAQYACgECBwQBAgMCBAIBCgAGAQYAAgECAwIBBAACAQIHAgEQAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBBgACAQIHAgMEAQIDBAECAwIEBgESAAIBAgMCAQQABgEQAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBBgACAQIHAgMEAQIDBAECAwIEBgESAAIBAgMCAQQABgEOAAQBAgcEARQAAgECBwIBAgUCAQIHAgEQAAQBAgQGBQIEBAEIAAQBBAQCAwIBAgQCBQIEAgECAwIHAgESAAIBAgMCARgABAECBwQBFAACAQIHAgECBQIBAgcCARAABAECBAYFAgQEAQgABAEEBAIDAgECBAIFAgQCAQIDAgcCARIAAgECAwIBFgAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBAAGAQQEAgUCBgIFAgQGAQgADAECBQwBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBAAGAQQEAgUCBgIFAgQGAQgADAECBQwBDAACAQIHAgUCBgIFAgcCAQwAAgECBwIDAgQCBQYGAgUCBAIDAgcCAQIAAgECBwIDBgQCBQYGAgUGBAIDAgcIAAQBAgUGBgIFBAEKAAIBCAMCBQIGAgUIAwIBDAACAQIHAgUCBgIFAgcCAQwAAgECBwIDAgQCBQYGAgUCBAIDAgcCAQIAAgECBwIDBgQCBQYGAgUGBAIDAgcIAAQBAgUGBgIFBAEKAAIBCAMCBQIGAgUIAwIBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBgAGAQIEAgUCBgIFBAQGAQYADAECBQwBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBgAGAQIEAgUCBgIFBAQGAQYADAECBQwBDgAEAQIHBAEUAAIBAgcCAQIFAgECBwIBEAAEAQIEBgUCBAQBDAACAQIHAgMCAQIEAgUCBAIBAgMEBAQBDgACAQIDAgEYAAQBAgcEARQAAgECBwIBAgUCAQIHAgEQAAQBAgQGBQIEBAEMAAIBAgcCAwIBAgQCBQIEAgECAwQEBAEOAAIBAgMCARoABgEWAAYBAgQGAQ4ABAECAwQBAgQEAQIDBAEKAAYBAgQCAwQBAgMEAQIDAgcCAQQABgEEAAIBAgMCAQIABgESAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBCgAGAQIEAgMEAQIDBAECAwIHAgEEAAYBBAACAQIDAgECAAYBMgACAQIEAgESAAIBAgcGAQIEBgECBwIBDgACAQIEAgMEAQIHCgEEAAIBAgcCAQQAAgECAwIBAgACAQIHAgEyAAIBAgQCARIAAgECBwYBAgQGAQIHAgEOAAIBAgQCAwQBAgcKAQQAAgECBwIBBAACAQIDAgECAAIBAgcCATIAAgECAwIBEgAGAQIAAgECBAIBAgAGAQ4AAgECAwoBDAAGAQQABgECAAYBMgACAQIDAgESAAYBAgACAQIEAgECAAYBDgACAQIDCgEMAAYBBAAGAQIABgEyAAIBAgcCARoAAgECAwIBFgACAQIHAgFeAAIBAgcCARoAAgECAwIBFgACAQIHAgFeAAYBGgACAQIHAgEWAAYBXgAGARoAAgECBwIBFgAGATAA","codec":"rle-b64/1","palette":[[0,0,0],[24,12,36],[76,32,110],[161,64,196],[59,196,214],[255,221,128],[255,255,255],[255,143,92]],"luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_roll_ball":{"id":"vfx_roll_ball","label":"Roll Ball","frameDurationMs":80,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"/wD/ABAACgEWAAoBFgAKARYACgEWAAoBFgAKARYACgEWAAoBEgAGAQYCBgEOAAYBBgIGAQ4ABgEGAgYBDgAGAQYCBgEOAAYBBgIGAQ4ABgEGAgYBDgAGAQYCBgEOAAYBBgIGAQwABAECAgQEAgMCBAIDAgIEAQoABAECAgQEAgMEBAICBAEKAAQBBgICAwQEAgIEAQoABAECAgQDCAIEAQoABAECAgQEAgMCBAIDAgIEAQoABAECAgQEAgMEBAICBAEKAAQBBgICAwQEAgIEAQoABAECAgQDCAIEAQoAAgECAgIEAgIGBQICAgMCAgIBCgACAQICAgMCAgYFAgICBAICAgEKAAIBCgICBQICAgQCAgIBCgACAQICAgMKAgIDAgICAQoAAgECAgIEAgIGBQICAgMCAgIBCgACAQICAgMCAgYFAgICBAICAgEKAAIBCgICBQICAgQCAgIBCgACAQICAgMKAgIDAgICAQIACgECBAICAgUCBgoCDgEGAgIGAgIEBQICAgMOAQIDBAICBgICBAUCAgIEDgECAwQCAgYIAgIEDgECBAICAgUCBgoCDgEGAgIGAgIEBQICAgMOAQIDBAICBgICBAUCAgIEDgECAwQCAgYIAgIEBgECBwQBAgICAwICBgYKAgQBAgcEAQYCBgYGAgIDAgIEAQIHBAECAgIDAgIGBgICBAUCBAICBAECBwQBAgICAwICBgYCAgQFAgQCAgQBAgcEAQICAgMCAgYGCgIEAQIHBAEGAgYGBgICAwICBAECBwQBAgICAwICBgYCAgQFAgQCAgQBAgcEAQICAgMCAgYGAgIEBQIEAgIGAQIHAgEIAgIGDAIGAQIHAgECAgIDBAICBgwCBgECBwIBAgICAwQCAgYGAgIFAgMCAgYBAgcCAQICAgMEAgIGBgICBQIDAgIGAQIHAgEIAgIGDAIGAQIHAgECAgIDBAICBgwCBgECBwIBAgICAwQCAgYGAgIFAgMCAgYBAgcCAQICAgMEAgIGBgICBQIDAgICAQIABgEWAgIBAgACAQIHAgECAgIDEgIKAQICAgMOAgIDAgICAQIAAgECBwIBAgICAwoCBAUCBAICAgECAAYBFgICAQIAAgECBwIBAgICAxICCgECAgIDDgICAwICAgECAAIBAgcCAQICAgMKAgQFAgQCAgIBBAACAQIHAgEQAgIDBAECAAYBBAcQAgYBAgcGAQIDDgICAwgBAgcEAQIDAgICBwYCAgUCAgIEBAEEAAIBAgcCARACAgMEAQIABgEEBxACBgECBwYBAgMOAgIDCAECBwQBAgMCAgIHBgICBQICAgQEAQIABAECBwIBAgICBwoCAgMCAgIBBgACAQgHDgICAQIABgECBwIBAgICBw4CAgECAAIBCAcCAgIDCgICAwICAgEEAAQBAgcCAQICAgcKAgIDAgICAQYAAgEIBw4CAgECAAYBAgcCAQICAgcOAgIBAgACAQgHAgICAwoCAgMCAgIBBAACAQYHAgECBwoDAgIEAQYABAEIBwgDAgIEAQQAAgEGBwIBAgIEAwgCBAECAAQBCAcKAgIDAgIEAQQAAgEGBwIBAgcKAwICBAEGAAQBCAcIAwICBAEEAAIBBgcCAQICBAMIAgQBAgAEAQgHCgICAwICBAEEAAQBAgcCAQYHBgIGAQoABgECBwIBBgIGAQYABAEGBwQBBgIGAQYABgECBwYBBgIGAQYABAECBwIBBgcGAgYBCgAGAQIHAgEGAgYBBgAEAQYHBAEGAgYBBgAGAQIHBgEGAgYBCAAIAQIHCgESAA4BDAAEAQIHDgEOAAYBAgAKAQwACAECBwoBEgAOAQwABAECBw4BDgAGAQIACgESAAYBNgAGAT4ABgE2AAYBNAA=","codec":"rle-b64/1","palette":[[0,0,0],[13,24,38],[28,65,89],[44,130,153],[99,202,203],[190,235,220],[255,255,255],[235,170,94]],"luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_skid_dust":{"id":"vfx_skid_dust","label":"Skid Dust","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"/wD/AP8A/wD/AP8A/wARAA4BUAAOARQADgFQAA4BEgAEAQQDAgUEAwgBDAAKAQIACgECABABFAAEAQQDAgUEAwQBEAAEAQQDAgUEAwgBDAAKAQIACgECABABFAAEAQQDAgUEAwQBDgAEAQIDAgUEBwQFBgMEAQIACgECAwIFAgMGAQYDBgECAwQBAgMCBQIDDgEEAAYBAgMCBQQHBAUCAwYBCgAEAQIDAgUEBwQFBgMEAQIACgECAwIFAgMGAQYDBgECAwQBAgMCBQIDDgEEAAYBAgMCBQQHBAUCAwYBCAAEAQQDCAcCBQQGAgUCAwYBAgMEAQIDBAcCBQIDAgECAwQGAgUEAwYFAgMEBwIFAgMEAQYDBAECAAIBAgMEBQgHAgUGAwQBBgAEAQQDCAcCBQQGAgUCAwYBAgMEAQIDBAcCBQIDAgECAwQGAgUEAwYFAgMEBwIFAgMEAQYDBAECAAIBAgMEBQgHAgUGAwQBBAAEAQIDBAUQBwIFAgMCAQIDAgUCAwIBAgUGBwIFAgMCBQYHBAUEBwQFBgcCBQIBAgMEBQIHAgMGAQIFDgcGBQIHBAECAAQBAgMEBRAHAgUCAwIBAgMCBQIDAgECBQYHAgUCAwIFBgcEBQQHBAUGBwIFAgECAwQFAgcCAwYBAgUOBwYFAgcIAQIDBAcCBRIHBAMEBwIFBAMEBwIFBAMIBwIFCAcCBQQHAgUCAwIBAgMEBwIFAgcEAQIDFAcCBQIDAgcGAQIDBAcCBRIHBAMEBwIFBAMEBwIFBAMIBwIFCAcCBQQHAgUCAwIBAgMEBwIFAgcEAQIDFAcCBQIDAgcEAQYEAgcCBBAHAgUCAwIBAgQCBwgEAgUGBAgHAgUIBwIFAgQCBQgEBAcCBQIDBAECBA4HAgUEBwIFAgQGAQYEAgcCBBAHAgUCAwIBAgQCBwgEAgUGBAgHAgUIBwIFAgQCBQgEBAcCBQIDBAECBA4HAgUEBwIFAgQMAQIDAgEEAwIFBAMEBwIFAgMGAQIDEAECAwQHAgUEAwQHAgUCAwwBBgMIAQIDBAcCBQIDAgUKAwQBAgAIAQIDAgEEAwIFBAMEBwIFAgMGAQIDEAECAwQHAgUEAwQHAgUCAwwBBgMIAQIDBAcCBQIDAgUKAwQBCAAQAQYDBAECAAYBDAAEAQYDBgECAwYBCAAKAQQABgECAxIBCgAQAQYDBAECAAYBDAAEAQYDBgECAwYBCAAKAQQABgECAxIBBAA=","codec":"rle-b64/1","palette":[[0,0,0],[25,34,54],[55,82,111],[104,140,164],[166,195,205],[246,222,182],[255,249,227],[230,149,82]],"luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_arrow_shot":{"id":"vfx_arrow_shot","label":"Wind Arrow Trail","frameDurationMs":60,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AP8A/wAaAAQBHQAEAR0ABAE5AAEBAgICAwEBGwABAQICAgMBARsAAQECAgIDAQEaAAQBEAALAQICAgMCARAACwECAgIDAgEQAAsBAgICAwIBGAABAQICAgMBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ0ACwECAgIDAgEHAAcBAgIEAwQGAQQCAQIDAQYBBAIBBwAHAQICBAMEBgEEAgECAwEGAQQCAQcABwECAgQDBAYBBAIBAgMBBgEEAgELAAEBAgIEAwUEAgECAwIEAQEFAAEBAgIFAwsGAgQEBgIEAQEFAAEBAgIFAwsGAgQEBgIEAQEFAAEBAgIFAwsGAgQEBgIEBQAHAQICBAMEBgEEAgECAwEGAQQCAQEABAECAgUDEgYBBAEBAgAEAQICBQMSBgEEAQECAAQBAgIFAxIGAQQEAAEBAgIFAwsGAgQEBgIEAQECAgcDFAYBBAEBAQABAQICBwMUBgEEAQEBAAEBAgIHAxQGAQQBAAQBAgIFAxIGAQQBAQICBwMUBgEEAQEBAAEBAgIHAxQGAQQBAQEAAQECAgcDFAYBBAEBAgIHAxQGAQQFAQICBQMSBgEEAQECAAQBAgIFAxIGAQQBAQIABAECAgUDEgYBBAEBAgIHAxQGAQQBAQMAAQECAgUDCwYCBAQGAgQBAQUAAQECAgUDCwYCBAQGAgQBAQUAAQECAgUDCwYCBAQGAgQBAAQBAgIFAxIGAQQBAQQABwECAgQDBAYBBAIBAgMBBgEEAgEHAAcBAgIEAwQGAQQCAQIDAQYBBAIBBwAHAQICBAMEBgEEAgECAwEGAQQCAQQAAQECAgUDCwYCBAQGAgQBAQoAAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQYABwECAgQDBAYBBAIBAgMBBgEEAgEMAAsBAgICAwIBEAALAQICAgMCARAACwECAgIDAgENAAEBAgIEAwUEAgECAwIEAQEXAAEBAgICAwEBGwABAQICAgMBARsAAQECAgIDAQEPAAsBAgICAwIBGQAEAR0ABAEdAAQBGgABAQICAgMBAXsABAH/AP8A/wCIAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_dual_cross":{"id":"vfx_dual_cross","label":"Twin Cross Slash","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AAcAAwEPAAQBaQABAQICAQMBAQ0AAQECAgIDAQEKAAMBDwAEASgAAwEPAAQBCgABAQICAQMEAQgAAwECAgIDAQEJAAEBAgIBAwEBDQABAQICAgMBAQgAAwEPAAQBCAABAQICAQMBAQ0AAQECAgIDAQEKAAIBAQMEBAIBBAACAQMEAgMCAQoAAQECAgEDBAEIAAMBAgICAwEBBwABAQICAQMBAQ0AAQECAgIDAQEHAAEBAgIBAwQBCAADAQICAgMBAQwAAQECAwIGAgQBAQIAAQECBAIGAQMCAQ0AAgEBAwQEAgEEAAIBAwQCAwIBCAABAQICAQMEAQgAAwECAgIDAQEIAAIBAQMEBAIBBAACAQMEAgMCAQ0AAQECAwMGAQQEAQEEAwYBAwEBEAABAQIDAgYCBAEBAgABAQIEAgYBAwIBCwACAQEDBAQCAQQAAgEDBAIDAgELAAEBAgMCBgIEAQECAAEBAgQCBgEDAgEQAAIBAgMCBgQEAgYCAwEBEQABAQIDAwYBBAQBAQQDBgEDAQEOAAEBAgMCBgIEAQECAAEBAgQCBgEDAgENAAEBAgMDBgEEBAEBBAMGAQMBARIAAQECAwgGAgMBARIAAgECAwIGBAQCBgIDAQEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAgECAwIGBAQCBgIDAQEUAAIBAQQGBgEEAgEUAAEBAgMIBgIDAQEQAAIBAgMCBgQEAgYCAwEBEQABAQIDCAYCAwEBFAACAQEEBgYBBAIBFQACAQEEBgYBBAIBEgABAQIDCAYCAwEBEgACAQEEBgYBBAIBFAABAQIDCAYCAwEBFAACAQEEBgYBBAIBEwACAQEEBgYBBAIBEwACAQEEBgYBBAIBEwACAQIDAgYEBAIGAgMBARMAAQECAwgGAgMBARIAAgEBBAYGAQQCARIAAQECAwgGAgMBAREAAQECAwMGAQQEAQEEAwYBAwEBEQACAQIDAgYEBAIGAgMBAREAAQECAwgGAgMBARAAAgECAwIGBAQCBgIDAQERAAEBAgMCBgIEAQECAAEBAgQCBgEDAgEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAgECAwIGBAQCBgIDAQEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAQEBAwMGAQQCAQQAAgEBBAIGAgMBAQ4AAQECAwIGAgQBAQIAAQECBAIGAQMCAQ0AAQECAwMGAQQEAQEEAwYBAwEBDgABAQIDAgYCBAEBAgABAQIEAgYBAwIBDQACAQEDAgYCBAEBBgABAQIEAQYCAwIBDAABAQEDAwYBBAIBBAACAQEEAgYCAwEBDAABAQIDAgYCBAEBAgABAQIEAgYBAwIBDAABAQEDAwYBBAIBBAACAQEEAgYCAwEBCwABAQICAQMBBgEEAgEIAAIBAQQCAwICAQEKAAIBAQMCBgIEAQEGAAEBAgQBBgIDAgEKAAEBAQMDBgEEAgEEAAIBAQQCBgIDAQEKAAIBAQMCBgIEAQEGAAEBAgQBBgIDAgEJAAIBAgIBAwIEAQEKAAEBAQQCAwICAgEIAAEBAgIBAwEGAQQCAQgAAgEBBAIDAgIBAQgAAgEBAwIGAgQBAQYAAQECBAEGAgMCAQgAAQECAgEDAQYBBAIBCAACAQEEAgMCAgEBBgACAQICAgMDAQwAAwECAwICAgEFAAIBAgIBAwIEAQEKAAEBAQQCAwICAgEGAAEBAgIBAwEGAQQCAQgAAgEBBAIDAgIBAQYAAgECAgEDAgQBAQoAAQEBBAIDAgICAQQAAQECAgQBEgAEAQICAQECAAIBAgICAwMBDAADAQIDAgICAQMAAgECAgEDAgQBAQoAAQEBBAIDAgICAQMAAgECAgIDAwEMAAMBAgMCAgIBAgABAQICAQEYAAEBAgIBAQEAAQECAgQBEgAEAQICAQACAQICAgMDAQwAAwECAwICAgEBAAICBAESAAQBAgIBAQIAAgEaAAIBAgABAQICAQEYAAEBAgIBAQICBAESAAQBAgIBAQICAQEYAAEBAgIBASMAAgEaAAMBAgIBARgAAQECAgMBGgACAUMAAgEaAAIB/wD/ACMA","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_exhaust_sweat":{"id":"vfx_exhaust_sweat","label":"Exhausted Sweat & Puff","frameDurationMs":90,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[20,26,44],[54,82,130],[110,150,200],[170,205,240],[220,240,255],[255,255,255],[255,190,120]],"indices":"/wD/AAcABwE3AAcBOgABAQMCBAQBATUAAQEEAgMEAQE5AAEBAwIDBgEEAQE1AAEBBAICBgEEAQE2AAQBAwIDBgEEBAEVAAcBFAADAQQCAgYBBAQBFQAHARYABQEHBgUBEwABAQMCBAQBARMAAwEHBgUBEwABAQQCAwQBARUABQEHBgUBEwABAQMCAwYBBAEBEwADAQcGBQETAAEBBAICBgEEAQEVAAUBBwYFARMAAQEDAgMGAQQBARMAAwEHBgUBEwABAQQCAgYBBAEBFQAFAQcGBQEQAAQBAwIDBgEEBAEQAAMBBwYFAREAAwEEAgIGAQQEARMADwEQAAUBBwYFAQ8ADgESAAMBBwYFARUACQETAAUBBwYFAREACQEVAAMBBwYFARUACQETAAUBBwYFAREACQEVAAMBBwYFARUACQEHAAcBBQAFAQcGBQEGAAgBAwAJAQsABwEDAAMBBwYFARYABwEHAAEBAwIEBAEBBQAPAQYAAQEEAgQDAQEDAAcBCwABAQMCBAQBAQIADgElAAEBAwIDBgEEAQEIAAkBCQABAQQCBAMBARUAAQEDAgMGAQQBAQQACQEoAAEBAwIDBgEEAQEIAAkBCQABAQQCBAMBARUAAQEDAgMGAQQBAQQACQElAAQBAwIDBgEEBAEFAAkBCQABAQQCBAMBARIABAEDAgMGAQQDAQIACQEOAAcBDwABAQQCBwYEAgEBBQAHAQoAAQEIAgEBEQABAQQCBwYDAgMABwEOAAEBBAIDAw8AAQEEAgcGBAIBARYAAQEIAgEBEQABAQQCBwYDAhgAAQEEAgMDDwABAQQCBwYEAgEBFgABAQgCAQERAAEBBAIHBgMCGAABAQQCAwMQAAQBBwIEARgACAETAAQBBwIDARkABwETAAEBBwIBATkAAQEHAgEBNQABAQcCAQE5AAEBBwIBATUAAQEHAgEBOQABAQcCAQE2AAcBOwAHAf8A/wAlAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_heavy_smash":{"id":"vfx_heavy_smash","label":"Heavy Cleave Impact","frameDurationMs":70,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"indices":"hQAHARoABwFXAAEBAgIFAwEBGAABAQICBQMBARgABwEYAAcBGAABAQICBQMGARMAAQECAgUDBgESAAEBAgIFAwEBFgABAQICBQMBARgAAwECAgQDBAQBARMAAwECAgQDBAQBAREAAQECAgUDBgERAAEBAgIFAwYBFQABAQICBAMDBgEEBQERAAEBAgIEAwMGAQQFAQ4AAwECAgQDBAQBAREAAwECAgQDBAQBARUABAECAgQDBQQBAREABAECAgQDBQQBAQ8AAQECAgQDAwYBBAUBDwABAQICBAMDBgEEBQEUAAEBAgIEAwQGAQQEAREAAQECAgQDBAYBBAQBDQAEAQICBAMFBAEBDwAEAQICBAMFBAEBFAACAQICBAMDBgQEAgEQAAIBAgIEAwMGBAQCAQ4AAQECAgQDBAYBBAQBDwABAQICBAMEBgEEBAETAAIBBAMHBgIEAQERAAIBBAMHBgIEAQEOAAIBAgIEAwMGBAQCAQ4AAgECAgQDAwYEBAIBEgABAQQDCAYBBAIBEQABAQQDCAYBBAIBDwACAQQDBwYCBAEBDwACAQQDBwYCBAEBEgACAQQDBwYCBAEBEQACAQQDBwYCBBAAAQEEAwgGAQQCAQ8AAQEEAwgGAQQCARIAAQEEAwgGAQQBARIAAQEEAwgGAQQRAAIBBAMHBgIEEAACAQQDBwYCBAEBEQABAQQDCAYBBAEBEgABAQQDCAYBBBIAAQEEAwgGAQQRAAEBBAMIBgEEAQERAAEBBAMIBgEEAQESAAEBBAMIBgEEEgABAQQDCAYBBBEAAQEEAwgGAQQBAREAAQEEAwgGAQQBARIAAQEEAwgGAQQSAAEBBAMIBgEEEQABAQQDCAYBBAEBEAACAQQDCAYBBAEBEQACAQQDCAYBBBIAAQEEAwgGAQQRAAEBBAMIBgEEAQEPAAEBBAMKBgEEAQEQAAEBBAMKBgEEEQACAQQDCAYBBBAAAgEEAwgGAQQBAQ4AAgEEAwkGAgQBAQ8AAgEEAwkGAgQQAAEBBAMKBgEEDwABAQQDCgYBBAEBDQABAQICBAMIBgEEAgEPAAEBAgIEAwgGAQQCAQ8AAgEEAwkGAgQOAAIBBAMJBgIEAQEMAAIBAgIEAwcGAgQBAQ8AAgECAgQDBwYCBAEBDwABAQICBAMIBgEEAgENAAEBAgIEAwgGAQQCAQwAAQECAgQDCAYBBAIBDwABAQICBAMIBgEEAgEPAAIBAgIEAwcGAgQBAQ0AAgECAgQDBwYCBAEBCgAEAQICBAMFBgQEAQENAAQBAgIEAwUGBAQBAQ8AAQECAgQDCAYBBAIBDQABAQICBAMIBgEEAgEIAAMBBAIEAwQGAwQGAQkAAwEEAgQDBAYDBAYBCwAEAQICBAMFBgQEAQELAAQBAgIEAwUGBAQBAQgAAQEDAgYDBQYBBAMBAQABAQICAgMBAQcAAQEDAgYDBQYBBAMBAQABAQICAgMBAQcAAwEEAgQDBAYDBAYBBwADAQQCBAMEBgMEBgEGAAIBAwIGAwYEAQEBAAMBAgICAwEBBgACAQMCBgMGBAEBAQADAQICAgMBAQYAAQEDAgYDBQYBBAMBAQABAQICAgMBAQUAAQEDAgYDBQYBBAMBAQABAQICAgMBAQQAAQECAgMDAwYBBAgBAQABAQECAgMDBgEEAQEFAAEBAgIDAwMGAQQIAQEAAQEBAgIDAwYBBAEBBQACAQMCBgMGBAEBAQADAQICAgMBAQQAAgEDAgYDBgQBAQEAAwECAgIDAQEDAAIBAgIDAwQEAQEHAAIBAQICAwQEAQEEAAIBAgIDAwQEAQEHAAIBAQICAwQEAQEEAAEBAgIDAwMGAQQIAQEAAQEBAgIDAwYBBAEBAwABAQICAwMDBgEECAEBAAEBAQICAwMGAQQBAQIAAQECAgMGAQQFAQcAAQEDAwEGAQQEAQQAAQECAgMGAQQFAQcAAQEDAwEGAQQEAQQAAgECAgMDBAQBAQcAAgEBAgIDBAQBAQIAAgECAgMDBAQBAQcAAgEBAgIDBAQBAQIAAQECAgQEAQELAAEBAwMCBAEBBwABAQICBAQBAQsAAQEDAwIEAQEGAAEBAgIDBgEEBQEHAAEBAwMBBgEEBAECAAEBAgIDBgEEBQEHAAEBAwMBBgEEBAEEAAYBDQAFAQkABgENAAUBBwABAQICBAQBAQsAAQEDAwIEAQEFAAEBAgIEBAEBCwABAQMDAgQBAUgABgENAAUBBwAGAQ0ABQEHAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_lance_thrust":{"id":"vfx_lance_thrust","label":"Piercing Lance Spiral","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AP8A/wAPAAMBHgADAR4AAwE4AAMBAgIBAwIBGQADAQICAQMCARkAAwECAgEDAgEaAAMBGAABAQECBAMBBgIEAQEXAAEBAQIEAwEGAgQBARcAAQEBAgQDAQYCBAEBFgADAQICAQMCARIABQEBAgQDAgYBBAUBDwAFAQECBAMCBgEEBQEPAAUBAQIEAwIGAQQFAREAAQEBAgQDAQYCBAEBEAABAQICBAMFBgMDBAQBAQ0AAQECAgQDBQYDAwQEAQENAAEBAgIEAwUGAwMEBAEBDAAFAQECBAMCBgEEBQEKAAMBAgIEAwUGAwMDBgEEBAEIAAMBAgIEAwUGAwMDBgEEBAEIAAMBAgIEAwUGAwMDBgEEBAEIAAEBAgIEAwUGAwMEBAEBCQACAgMDEAYEBAUBAgABAQICAwMQBgQEBQECAAEBAgIDAxAGBAQFAQEAAwECAgQDBQYDAwMGAQQEAQYAAwMWBgUEAQEBAAEBAwMWBgUEAQEBAAEBAwMWBgUEAQECAgMDEAYEBAUBAQADAxYGBQQBAQEAAQEDAxYGBQQBAQEAAQEDAxYGBQQBAQMDFgYFBAEBAgIDAxAGBAQFAQIAAQECAgMDEAYEBAUBAgABAQICAwMQBgQEBgEDAxYGBQQEAQICBAMFBgMDAwYBBAQBCAADAQICBAMFBgMDAwYBBAQBCAADAQICBAMFBgMDAwYBBAQBBQABAQICAwMQBgQEBQEDAAEBAgIEAwUGAwMEBAEBDQABAQICBAMFBgMDBAQBAQ0AAQECAgQDBQYDAwQEAQEJAAMBAgIEAwUGAwMDBgEEBAEJAAUBAQIEAwIGAQQFAQ8ABQEBAgQDAgYBBAUBDwAFAQECBAMCBgEEBQEMAAEBAgIEAwUGAwMEBAEBEAABAQECBAMBBgIEAQEXAAEBAQIEAwEGAgQBARcAAQEBAgQDAQYCBAEBEQAFAQECBAMCBgEEBQESAAMBAgIBAwIBGQADAQICAQMCARkAAwECAgEDAgEWAAEBAQIEAwEGAgQBARkAAwEeAAMBHgADARkAAwECAgEDAgF7AAMB/wD/AP8AlAA=","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_punch_burst":{"id":"vfx_punch_burst","label":"Quick Punch Impact","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"indices":"CAAHARoABwEaAAcBNgABAQQCAwMBARgAAQEEAgMDAQEYAAEBBAIDAwEBFwAHARcAAQEEAgMDAQEYAAEBBAIDAwEBGAABAQQCAwMBARYAAQEEAgMDAQEWAAEBBAIDAwMBFgABAQQCAwMDARYAAQEEAgMDAwEUAAEBBAIDAwEBFwAEAQMDAwQBARYABAEDAwMEAQEWAAQBAwMDBAEBEwABAQQCAwMDARgAAQEDAwIGAQQBARkAAQEDAwIGAQQBARkAAQEDAwIGAQQBARQABAEDAwMEAQEXAAEBAwMCBgEEAQEZAAEBAwMCBgEEAQEZAAEBAwMCBgEEAQEXAAEBAwMCBgEEAQEOAAYBAwABAQMDAgYBBAQBDQAGAQMAAQEDAwIGAQQEAQ0ABgEDAAEBAwMCBgEEBAEUAAEBAwMCBgEEAQENAAEBAwIDAwEBAwADAQEEAgYEBAEBCwABAQMCAwMBAQMAAwEBBAIGBAQBAQsAAQEDAgMDAQEDAAMBAQQCBgQEAQEKAAYBAwABAQMDAgYBBAQBCgABAQMCAwMBAQUAAQEBBAUGAQQBAQsAAQEDAgMDAQEFAAEBAQQFBgEEAQELAAEBAwIDAwEBBQABAQEEBQYBBAEBCQABAQMCAwMBAQMAAwEBBAIGBAQBAQkAAQEDAgMDAQEFAAEBAwQDBgEEAwEJAAEBAwIDAwEBBQABAQMEAwYBBAMBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQcAAQEDAgMDAQEFAAEBAQQFBgEEAQEKAAMBAwMBAQYAAwEBBAMGAwQBAQkAAwEDAwEBBgADAQEEAwYDBAEBCQADAQMDAQEGAAMBAQQDBgMEAQEGAAEBAwIDAwEBBQABAQMEAwYBBAMBCgABAQMDAQEIAAEBAQQFBgEEAQELAAEBAwMBAQgAAQEBBAUGAQQBAQsAAQEDAwEBCAABAQEEBQYBBAEBBwADAQMDAQEGAAMBAQQDBgMEAQEJAAEBAwMBAQgAAQEBBAUGAQQDAQkAAQEDAwEBCAABAQEEBQYBBAMBCQABAQMDAQEIAAEBAQQFBgEEAwEHAAEBAwMBAQgAAQEBBAUGAQQBAQkAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQgAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQgAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQYAAQEDAwEBCAABAQEEBQYBBAMBBwABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEEBgYDBAEBCAABAQEEAQYBBAEBCAABAQEEBgYDBAEBCAABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQMDAQEIAAEBAQQFBgEEAwEJAAEBAwMBAQgAAQEBBAUGAQQDAQkAAQEDAwEBCAABAQEEBQYBBAMBBwABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQMDAQEIAAEBAQQFBgEEAQELAAEBAwMBAQgAAQEBBAUGAQQBAQsAAQEDAwEBCAABAQEEBQYBBAEBCQABAQMDAQEIAAEBAQQFBgEEAwEFAAMBAwMBAQYAAwEBBAMGAwQBAQkAAwEDAwEBBgADAQEEAwYDBAEBCQADAQMDAQEGAAMBAQQDBgMEAQEJAAEBAwMBAQgAAQEBBAUGAQQBAQYAAQEDAgMDAQEFAAEBAwQDBgEEAwEJAAEBAwIDAwEBBQABAQMEAwYBBAMBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQgAAwEDAwEBBgADAQEEAwYDBAEBBgABAQMCAwMBAQUAAQEBBAUGAQQBAQsAAQEDAgMDAQEFAAEBAQQFBgEEAQELAAEBAwIDAwEBBQABAQEEBQYBBAEBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQcAAQEDAgMDAQEDAAMBAQQCBgQEAQELAAEBAwIDAwEBAwADAQEEAgYEBAEBCwABAQMCAwMBAQMAAwEBBAIGBAQBAQkAAQEDAgMDAQEFAAEBAQQFBgEEAQEKAAYBAwABAQMDAgYBBAQBDQAGAQMAAQEDAwIGAQQEAQ0ABgEDAAEBAwMCBgEEBAEKAAEBAwIDAwEBAwADAQEEAgYEBAEBEwABAQMDAgYBBAEBGQABAQMDAgYBBAEBGQABAQMDAgYBBAEBDgAGAQMAAQEDAwIGAQQEARQAAQEDAwIGAQQBARkAAQEDAwIGAQQBARkAAQEDAwIGAQQBARcAAQEDAwIGAQQBARQABAEDAwMEAQEWAAQBAwMDBAEBFgAEAQMDAwQBARcAAQEDAwIGAQQBARMAAQEEAgMDAwEWAAEBBAIDAwMBFgABAQQCAwMDARUABAEDAwMEAQETAAEBBAIDAwEBGAABAQQCAwMBARgAAQEEAgMDAQEWAAEBBAIDAwMBFAABAQQCAwMBARgAAQEEAgMDAQEYAAEBBAIDAwEBFgABAQQCAwMBARcABwEaAAcBGgAHARcAAQEEAgMDAQEPAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_sprint_legs":{"id":"vfx_sprint_legs","label":"Cartoon Speed-Legs Wheel","frameDurationMs":80,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,20,38],[22,70,110],[42,140,190],[110,210,240],[190,240,255],[255,255,255],[255,225,120]],"indices":"/wD/AP8A/wALABIBDgASAQ4AEgEOABIBDQAFAQkEBgEMAAEBAwIMAQMCAQEMAAUBCQQGAQwAAQEDAgMBAQIDAwUBAwIBAQoABwEJBggBCAADAQMCDAEDAgMBCAAHAQMGAwQDBggBCAADAQMCAwEBAgMDBQEDAgMBBgAFAQEGAgQBAQICAwMBAQMCBQYEAQUABQEBBgIEBAIFAQECAwMCAQMEAQEFAAUBBAYDAgMBAwIFBgQBBQAFAQEGAgQBAgIBAQICAwEGAgIBAQICAwQEAQQAAwEDBgECAwECAgEDAgYBAgMBAgIBAwUGAgEDAAMBAwYBAgUBAQICAwEEAgEBAgIDAQYCAwEBAgYCAQMAAwEDBgEBAgIDAwEBAgIBAwMBAgIBAwUGAgEDAAMBAwYBAgYBAgIBAwIBAQICAwMBAQICBgIBAwADAQMGAQIDAQICAQMCBgECAwECAgEDBQYDAQIAAwEDBgECAgECAAEBAQICAwEGAgEBAgIDAQYCAwEBAgYDAQIAAwEDBgEBAgIDAwEBAgIBAwMBAgIBAwUGAwECAAMBAwYBAgEBAQAEAQICAQMCAQECAgMBAQEAAQEBAgIGAwEBAAIBAwYCAgEBAgAEAQICAQMCAgEDAwECAgQGBQEDBgIEAwIDAQECAgYBAwICAQMGAQICAQYFAQMGAgIBAQICAQMCBgECAgEBBgIDAQIDAQICBAYEAQEEAwYCAgEBAQABAQECAgMBBgIEAQIDAQMCAwECBAEGAgQDAQIGAwIBAQMAAgEBAgIDAwYBAgEBAgACAQMCAQYEAQEEAgYBAgMBAgIBAwMBAgIDBgECAwEDAgQGAQQDAQIGAwIGAQECAgMDBgEBAgIBAwIGAQECAgEGBAEBAgIGAQICAQIAAQEBBAIDAQIDAQICAQMDBgICAwEBAgEGAQQDAQIGAwIBAQIAAwEBAgIDAwYBAgEBAgACAQMCAQYEAQEEAgYBAgMBAgIBAwMBAgIDBgECAQEBAAEBAwIEBgEEAwECBgMCAQEBAAQBAQICAwMGAQECAgEDAgYBAQICAQYEAQECAgYBAgMBAQABAQEEAgMBAgEBAQABAQICAQMCBgEEAgIDAQECAQYBBAMBAwYCAgMBAQICAwECAgMEAQIAAQECAgQGBQECBgECAgEBAgIDAQYCAgEBAgIBAwIEAQIDAQMCAwYFAQMGAgIEAQICAQMCAgEDAwECAgMDAQEDBgUBAwYDAgMBAwIDAQICAQMFAQECAgQBBgMBAQADAQMGAQQCAwMBAQICAwEGAgMDAQECBQYDAQIAAwEBBgMBAwICAQECAgMDAQECAgMBBAMGBQECAAMBAwYBBAIDAwEBAgIDAQECAgEDAwECAgMGAwECAAMBBAYCAwYBAQICAwEGAgMBAQICAwYDAQIAAwEEBgIDAwEBAgIDAQYCAwMBAQIFBgIBAwADAQEGAwEDAgIBAQICAwEBAQABAQECAgMEBgQBAwADAQQGAgMDAQECAgMBAQICAQMDAQICAwYCAQMAAwEEBgIDBgEBAgIDAQYCAwEBAgIDBgIBBAAFAQMGAQQDAgIBAwMBAgIBAwYEAQUABQEGBgMCAwEDAgMGBAEFAAUBAwYBBAkCAgYBBAIGBAEFAAUBAwYBBAMCAgEBAgMDAgEDBgQBBwAHAQkGCAEIAAMBAwIMAQMCAwEIAAcBCQYIAQgAAwEDAgwBAwIDAQoABQEJBAYBDAABAQMCDAEDAgEBDAAFAQkEBgEMAAEBAwIMAQMCAQENABIBDgASAQ4AEgEOABIB/wD/AP8A/wALAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_sprint_wind":{"id":"vfx_sprint_wind","label":"Cartoon Sprint Speed Lines","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wCJABcBAgAUARYAFAECABcBDwABAQMCBwMNBAIBAwIHAwoEAQEUAAEBAwIEAw0EAgEDAgcDDQQBAQ4AAQEDAgcDDAYBBAIBAwIHAwkGAQQBARQAAQEDAgQDDAYBBAIBAwIHAwwGAQQBAQ4AAQEDAgcDDAYBBAIBAwIHAwkGAQQBARQAAQEDAgQDDAYBBAIBAwIHAwwGAQQBAQ4AAQEDAgcDDQQCAQMCBwMKBAEBFAABAQMCBAMNBAIBAwIHAw0EAQEPABcBAgAUARYAFAECABcB/wD/AAsAGwEMABcBBQAYAQ8AFAEBAAEBAwIHAxEEAQEKAAEBAwIHAw0EAQEDAAEBBAIGAw4EAQENAAEBAwIEAw0EAgEDAgcDEAYBBAEBCgABAQMCBwMMBgEEAQEDAAEBBAIGAw0GAQQBAQ0AAQEDAgQDDAYBBAIBAwIHAxAGAQQBAQoAAQEDAgcDDAYBBAEBAwABAQQCBgMNBgEEAQENAAEBAwIEAwwGAQQCAQMCBwMRBAEBCgABAQMCBwMNBAEBAwABAQQCBgMOBAEBDQABAQMCBAMNBAEBAQAbAQwAFwEFABgBDwAUAf8A/wAOABEBBQAUAQwAFAEPABQBEgABAQMCBAMKBAEBAwABAQMCBAMNBAEBCgABAQMCBwMKBAEBDQABAQQCBgMKBAEBEQABAQMCBAMJBgEEAQEDAAEBAwIEAwwGAQQBAQoAAQEDAgcDCQYBBAEBDQABAQQCBgMJBgEEAQERAAEBAwIEAwkGAQQBAQMAAQEDAgQDDAYBBAEBCgABAQMCBwMJBgEEAQENAAEBBAIGAwkGAQQBAREAAQEDAgQDCgQBAQMAAQEDAgQDDQQBAQoAAQEDAgcDCgQBAQ0AAQEEAgYDCgQBARIAEQEFABQBDAAUAQ8AFAH/AIkA","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_torch_flame_stk":{"id":"vfx_torch_flame_stk","label":"Sticker Torch Flame (No Outline)","kind":"sticker-prop-flame","tags":["sticker","prop-flame","torch","emissive"],"frameDurationMs":100,"loop":true,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"palette":[[0,0,0],[34,14,14],[110,30,20],[200,70,20],[250,150,40],[255,220,120],[255,252,230],[255,80,60]],"indices":"DAAEASAABAEUAAQBIAAEATsAAQEEAwEBHgABAQQDAQESAAEBBAMBAR4AAQEEAwEBOgABAQQDAQEeAAEBBAMBARIAAQEEAwEBHgABAQQDAQE6AAEBBAMBAR4AAQEEAwEBEgABAQQDAQEeAAEBBAMBAToAAQEEAwQBFAAEAQMAAQEEAwEBEgABAQQDBAEbAAEBBAMEATgABAEEAwEBEgABAQQDAQEDAAQBFAAEAQQDAQEbAAQBBAMBAToAAQEEAwEBEgABAQQDAQEeAAEBBAMBAR4AAQEEAwEBMwAEAQMAAQEEAwEBEgABAQQDAQEDAAQBFAAEAQQDAQEbAAQBBAMBARMADwEQAAEBBAMBAQMABAEUAAQBAwABAQQDAQESAAEBBAMEARsAAQEEAwQBEwABAQQCCAMDAgEBDwABAQQDAQEiAAEBBAMBARIAAQEEAwEBHgABAQQDAQEWAAEBBAIIAwMCAQEPAAEBBAMBASIAAQEEAwEBEgABAQQDAQEeAAEBBAMBARYAAQEEAggDAwIBAQ8AAQEEAwQBHAAEAQQDAQESAAEBBAMEARsAAQEEAwQBEQADAQQCCAMDAgQBDQAEAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDBAEUAAQBCAMBARIAAQEIAwQBFwABAQgDAwENAAEBAwIEAwgGAwMEAgEBDwABAQgDAQESAAEBCAMDBgEEAQESAAEBCAMEBAEBFgABAQQDBAYDAgEBDAABAQMDDwYEAwEBDwABAQgDAQESAAEBCAMDBgEEAQESAAEBCAMDBgEEAQEWAAEBBAMEBgMCAQEMAAEBAwMPBgQDAQEPAAEBCAMBARIAAQEIAwMGAQQBARIAAQEIAwMGAQQBARYAAQEEAwQGAwIBAQwAAQEDAw8GBAMBAQwABAEIAwMBEAABAQgDAwYBBAMBEAABAQgDAwYBBAMBEQAEAQQDBAYDAgEBDAABAQMDDwYEAwEBCwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDQADAQQCCAMDAgQBDAABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQQCCAMDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQQCCAMDAgEBDwABAQgDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAQ8AAQEEAgQDBAYDAgEBEAAPARAAAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBATAADwERAA8BEQAPAREADwEpAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_rapier_thrust":{"id":"vfx_silver_rapier_thrust","label":"Silver Mirror Rapier Thrust Jet","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"/wD/AP8A/wCNAAUBHAAFARwABQEzAAYBAgICAwEEAQEIAAMBCgAGAQICAgMBBAEBCAADAQoABgECAgIDAQQBAQgAAwEOAAUBEwABAQMCAwMBBgEECAEDAAEBAQICAwEBCAABAQMCAwMBBgEECAEDAAEBAQICAwEBCAABAQMCAwMBBgEECAEDAAEBAQICAwEBBwAGAQICAgMBBAEBCAADAQgABgECAgMDBQQBAQMAAwEKAAYBAgIDAwUEAQEDAAMBCgAGAQICAwMFBAEBAwADAQcAAQEDAgMDAQYBBAgBAwABAQECAgMBAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUABgECAgMDBQQBAQMAAwEFAAEBAwIFAwoGAgQDAQICAQMCBAEBAwABAQMCBQMKBgIEAwECAgEDAgQBAQMAAQEDAgUDCgYCBAMBAgIBAwIEAQECAAgBAgIDAwQGAQQCAQMABQECAAMCAwMPBgMEAwECAgEEAQEBAAEBAwIDAw8GAwQDAQICAQQBAQEAAQEDAgMDDwYDBAMBAgIBBAEAAQEDAgUDCgYCBAMBAgIBAwIEAQEBAAMCAwMPBgMEAwECAgEEAQEBAAEBAwIDAw8GAwQDAQICAQQBAQEAAQEDAgMDDwYDBAMBAgIBBAEBAwIDAw8GAwQDAQICAQQCAQMCBQMKBgIEAwECAgEDAgQBAQMAAQEDAgUDCgYCBAMBAgIBAwIEAQEDAAEBAwIFAwoGAgQDAQICAQMCBAIBAwIDAw8GAwQDAQICAQQBAQEACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQIAAQEDAgUDCgYCBAMBAgIBAwIEAQEEAAYBAgIDAwUEAQEDAAMBCgAGAQICAwMFBAEBAwADAQoABgECAgMDBQQBAQMAAwEGAAgBAgIDAwQGAQQCAQMABQEEAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEIAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEIAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEHAAYBAgIDAwUEAQEDAAMBCAAGAQICAgMBBAEBCAADAQoABgECAgIDAQQBAQgAAwEKAAYBAgICAwEEAQEIAAMBBwABAQMCAwMBBgEECAEDAAEBAQICAwEBDQAFARwABQEcAAUBFAAGAQICAgMBBAEBCAADAW8ABQH/AP8A/wD/ABUA","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_scythe_cleave":{"id":"vfx_silver_scythe_cleave","label":"Silver Crescent Scythe Cleave Wave","frameDurationMs":70,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"hgADAXwAAQEBAgIEBQEZAAMBHgADATsAAwECAgMEAwEVAAEBAQICBAUBGAABAQECAgQFARgAAwEeAAIBAwIBAwIEAQEVAAMBAgIDBAMBFgADAQICAwQDARQAAQEBAgIEBQEaAAEBAwIBAwEGAQQDAQIAAwERAAIBAwIBAwIEAQEYAAIBAwIBAwIEAQEUAAMBAgIDBAMBGAADAQECAgMDBAIBAgIBBAEBEQABAQMCAQMBBgEEAwECAAMBEgABAQMCAQMBBgEEAwECAAMBEAACAQMCAQMCBAEBGgABAQECAwMBBgIEAwETAAMBAQICAwMEAgECAgEEAQESAAMBAQICAwMEAgECAgEEAQEQAAEBAwIBAwEGAQQDAQIAAwEUAAEBAQIEAwEGAwQBARUAAQEBAgMDAQYCBAMBFgABAQECAwMBBgIEAwESAAMBAQICAwMEAgECAgEEAQEUAAEBAgIDAwMGAQQBARUAAQEBAgQDAQYDBAEBFgABAQECBAMBBgMEAQEUAAEBAQIDAwEGAgQDARUAAQECAgMDAwYBBAEBFgABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARQAAQEBAgQDAQYDBAEBFQACAQECBAMCBgEEAQEBAAEBEwABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARUAAQECAgMDAwYBBAEBFQABAQECBAMCBgEEAgEBBAEBEwACAQECBAMCBgEEAQEBAAEBFAACAQECBAMCBgEEAQEBAAEBEgABAQICAwMDBgEEAQEUAAIBAQIEAwIGAQQBAQEAAQEVAAEBAQIEAwIGAQQCAQEEAQEUAAEBAQIEAwIGAQQCAQEEEwACAQECBAMCBgEEAQEBAAEBEAABAQICAwMDBgEEAQEXAAIBAQIEAwIGAQQBAQEAAQEUAAIBAQIEAwIGAQQBAQEAAQEUAAEBAQIEAwIGAQQCAQEEEAABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARYAAQECAgMDAwYBBAEBFgACAQECBAMCBgEEAQEBAAEBDwABAQECBAMDBgEEBAEUAAEBAgIDAwMGAQQBARYAAQECAgMDAwYBBAEBFQABAQICAwMDBgEEAQERAAEBAQIEAwIGAgQCAQECAgMBARIAAQEBAgQDAwYBBAQBEwABAQECBAMDBgEEBAETAAEBAgIDAwMGAQQBAQ4AAwEBAgQDAgYBBAIBAgADARIAAQEBAgQDAgYCBAIBAQICAwEBEQABAQECBAMCBgIEAgEBAgIDAQERAAEBAQIEAwMGAQQEAQsAAQEDAgMDAwYBBAEBFgADAQECBAMCBgEEAgECAAMBDwADAQECBAMCBgEEAgECAAMBEQABAQECBAMCBgIEAgEBAgIDAQEJAAIBAwIDAwIGAgQBARUAAQEDAgMDAwYBBAEBFQABAQMCAwMDBgEEAQEVAAMBAQIEAwIGAQQCAQIAAwEHAAMBAQIFAwEGAwQCARUAAgEDAgMDAgYCBAEBFAACAQMCAwMCBgIEAQEUAAEBAwIDAwMGAQQBAQoABAEDAgMDBAQDARQAAwEBAgUDAQYDBAIBEgADAQECBQMBBgMEAgEUAAIBAwIDAwIGAgQBAQgAAgECAgUDAwQEAQEAAwEPAAQBAwIDAwQEAwEQAAQBAwIDAwQEAwETAAMBAQIFAwEGAwQCAQkAAgICAwIGAQQFAQQAAQECAgEEAQEMAAIBAgIFAwMEBAEBAAMBDQACAQICBQMDBAQBAQADAQ4ABAEDAgMDBAQDAQsAAgICAwMEAQEIAAEBAgIBBAEBCwABAQICAgMCBgEEBQEEAAEBAgIBBAEBCwABAQICAgMCBgEEBQEEAAEBAgIBBAEBCwACAQICBQMDBAQBAQADAQoAAQIDBAMBCgADAQwAAQECAgIDAwQBAQgAAQECAgEEAQELAAEBAgICAwMEAQEIAAEBAgIBBAEBCgABAQICAgMCBgEEBQEEAAEBAgIBBAEBCQAFAQECAQMBARgAAQEBAgMEAwEKAAMBDAABAQECAwQDAQoAAwELAAEBAgICAwMEAQEIAAEBAgIBBAEBDgACARoABQEBAgEDAQEZAAUBAQIBAwEBFwABAQECAwQDAQoAAwEwAAIBHwACARkABQEBAgEDAQF9AAIBlwA=","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_whip_arc":{"id":"vfx_silver_whip_arc","label":"Silver Centrifugal Whip Ribbon Arc","frameDurationMs":65,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"/wD/AP8A/wA+AAEBXgABAQoAAgERAAMBAQQBAR8AAQEnAAIBEQADAQEEAQEHAAIBAQIBAwEBDwABAQECAQMCAQMAAQEGAAIBEQADAQEEAQEdAAEBBgACAQECAQMBAQ8AAQEBAgEDAgEDAAEBAwABAQEEAwERAAIBBAABAQEEAQEDAAIBAQIBAwEBDwABAQECAQMCAQMAAQEEAAIBEQADAQEEAQEEAAEBAQQDAREAAgEEAAEBAQQBAQEAAQEBAwEBGwABAQMAAQEBBAMBEQACAQQAAQEBBAIAAgEBAgEDAQEPAAEBAQIBAwIBAwABAQEAAQMBARsAAQECAAEBAQMBAR4AAQEBAwEBGwABAQEAAQEBBAMBEQACAQQAAQEBBAEBAQMBAR4AAQEBAgIBHQABAQEDAQEcAAEBAQMBARsAAQEBAAECAgEeAAIBAQQCAREAAQEJAAEBAQICARsAAQEBAwEBHQACAQEEAgERAAEBDAABAQEDAQQBAQ8AAQEBAgEBCQACAQEEAgERAAEBBwABAQECAgEeAAEBAQMBBAEBDwABAQECAQEMAAIBAQMCAQoAAwEBBAEBDAABAQEDAQQBAQ8AAQEBAgEBBwACAQEEAgERAAEBCwACAQEDAgEKAAMBAQQBAQ8AAQEBAwEEAQEBAAYBAQABAQECAQMBBAEBDgACAQEDAgEKAAMBAQQBAQoAAQEBAwEEAQEPAAEBAQIBAQwAAQEBAwEEAQEBAAYBAQABAQECAQMBBAEBDQABAQMAAgEBAAEBAQMEBAEDAQEBAAMBEQABAQEDAQQBAQEABgEBAAEBAQIBAwEEAQEMAAIBAQMCAQoAAwEBBAEBCgABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDQABAQEEAQEGAAYBEwABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDwABAQEDAQQBAQEABgEBAAEBAQIBAwEEAQEKAAEBAQQBAQYABgETAAEBHwABAQEEAQEGAAYBEQABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDAABAUEAAQEdAAEBAQQBAQYABgFyAAEB/wD/AP8A/wAgAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_reabsorb":{"id":"vfx_silver_reabsorb","label":"Silver Reabsorb Filaments","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"1gAEAVsABAEcAAEBAgICBAEBHAAEARsABAEaAAEBAgICBAEBGwABAQICAQYBBAEBGwABAQICAgQBARkAAQECAgIEAQEZAAEBAgIBBgEEAQEJAAMBDQADAQICAQYBBAEBGwABAQICAQYBBAEBGQABAQICAQYBBAEBBwADAQ0AAwECAgEGAQQBAQgAAQEDAgEBCwABAQUCAQYBBAEBCQADAQ0AAwECAgEGAQQBAQcAAwENAAMBAgIBBgEEAQEGAAEBAwIBAQsAAQEFAgEGAQQBAQgAAQEDAgQBBwACAQUCAgQBAQgAAQEDAgEBCwABAQUCAQYBBAEBBgABAQMCAQELAAEBBQIBBgEEAQEGAAEBAwIEAQcAAgEFAgIEAQEJAAMBAgMCBAEBBQABAQUCAgMCAQkAAQEDAgQBBwACAQUCAgQBAQYAAQEDAgQBBwACAQUCAgQBAQcAAwECAwIEAQEFAAEBBQICAwIBDAABAQIDAQYBBAMBAgACAQUCAgMBAQsAAwECAwIEAQEFAAEBBQICAwIBCAADAQIDAgQBAQUAAQEFAgIDAgEKAAEBAgMBBgEEAwECAAIBBQICAwEBDgACAQICAwQCAQICBQMCAQ4AAQECAwEGAQQDAQIAAgEFAgIDAQELAAEBAgMBBgEEAwECAAIBBQICAwEBDAACAQICAwQCAQICBQMCARAAAQECAgIGAQQCAQICBQMBARAAAgECAgMEAgECAgUDAgENAAIBAgIDBAIBAgIFAwIBDgABAQICAgYBBAIBAgIFAwEBEQABAQICAgYBBAIBAgIFAwEBEQABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBEgACAQUDAQYBBAUBEgABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBEAACAQUDAQYBBAUBDAAFAQMAAQEFAwIEAQEBAAwBCgACAQUDAQYBBAUBEQACAQUDAQYBBAUBCgAFAQMAAQEFAwIEAQEBAAwBAgABAQUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQECAAUBAwABAQUDAgQBAQEADAEBAAUBAwABAQUDAgQBAQEADAEBAAUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQEBAAEBBQIBAQEAAgEBBAMGAQQEAQUCAgMFBAEBAQABAQUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQEFAgEBAgABAQEEAwYBBAIBAQABAQUCAgMFBAEBBQIBAQEAAgEBBAMGAQQEAQUCAgMFBAEBAgAFAQEAAQECAgUGBAQMAQIAAQEFAgEBAQACAQEEAwYBBAQBBQICAwUEAQEFAgEBAQACAQEEAwYBBAQBBQICAwUEBgEBAAEBAgIFBgQEDAEJAAEBAgIHBgIEAQEOAAUBAQABAQICBQYEBAwBAQAFAQEAAQECAgUGBAQMAQcAAQECAgcGAgQBARUAAgEDAgIDAQYBBAIBFQABAQICBwYCBAEBEgABAQICBwYCBAEBEwACAQMCAgMBBgEEAgEXAAEBAwICAwEGAQQBARcAAgEDAgIDAQYBBAIBFAACAQMCAgMBBgEEAgEVAAEBAwICAwEGAQQBARUABAEDAgIDAgQFARQAAQEDAgIDAQYBBAEBFgABAQMCAgMBBgEEAQETAAQBAwICAwIEBQEQAAEBBAIDAwQBAgIDBAEBEAAEAQMCAgMCBAUBDwAEAQMCAgMCBAUBDgABAQQCAwMEAQICAwQBAQ0AAwEEAgMDAQECAAEBAgICBgEEAgEOAAEBBAIDAwQBAgIDBAEBDQABAQQCAwMEAQICAwQBAQsAAwEEAgMDAQECAAEBAgICBgEEAgELAAEBAwIBBgEEBQEDAAEBBQICAwEBCwADAQQCAwMBAQIAAQECAgIGAQQCAQoAAwEEAgMDAQECAAEBAgICBgEEAgEJAAEBAwIBBgEEBQEDAAEBBQICAwEBCgABAQMCAgQBAQcAAQEFAgIDAgEJAAEBAwIBBgEEBQEDAAEBBQICAwEBCAABAQMCAQYBBAUBAwABAQUCAgMBAQgAAQEDAgIEAQEHAAEBBQICAwIBCgAFAQkABQECAgIEAQEIAAEBAwICBAEBBwABAQUCAgMCAQcAAQEDAgIEAQEHAAEBBQICAwIBCAAFAQkABQECAgIEAQEbAAEBAgIBBgEEAQEJAAUBCQAFAQICAgQBAQcABQEJAAUBAgICBAEBGQABAQICAQYBBAEBGwABAQICAgQBARsAAQECAgEGAQQBARkAAQECAgEGAQQBARkAAQECAgIEAQEcAAQBHAABAQICAgQBARkAAQECAgIEAQEaAAQBPgAEARsABAHmAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}}}},Y=B&&typeof B=="object"&&B.schemaVersion==="vfx-bank/1"?B:null,n={viewer:document.getElementById("viewer"),wbMain:document.getElementById("wb-main"),fileName:document.getElementById("file-name"),status:document.getElementById("status"),error:document.getElementById("error"),conflictBanner:document.getElementById("conflict-banner"),conflictTitle:document.getElementById("conflict-title"),conflictDetail:document.getElementById("conflict-detail"),reloadFile:document.getElementById("reload-file"),saveBar:document.getElementById("save-bar"),dirtyDot:document.getElementById("dirty-dot"),dirtyLabel:document.getElementById("dirty-label"),save:document.getElementById("save-outfit"),saveStatus:document.getElementById("save-status"),scrim:document.getElementById("overlay-scrim"),detailsToggle:document.getElementById("details-toggle"),detailsPopover:document.getElementById("details-popover"),detailsTitle:document.getElementById("details-title"),detailsClose:document.getElementById("details-close"),detailsSpecs:document.getElementById("details-specs"),detailsShortcuts:document.getElementById("details-shortcuts"),codeToggle:document.getElementById("code-toggle"),codeDrawerEl:document.getElementById("code-drawer"),codeTabs:{html:document.getElementById("code-tab-html"),js:document.getElementById("code-tab-js"),react:document.getElementById("code-tab-react")},codeClose:document.getElementById("code-close"),codePath:document.getElementById("code-path"),codeSnippet:document.getElementById("code-snippet"),codeStatus:document.getElementById("code-status"),codeCopy:document.getElementById("code-copy"),toast:document.getElementById("toast")},_=typeof navigator<"u"?navigator:void 0,p=u.createI18n({navigatorLike:_}),s=(e,i)=>p.t(e,i),w=()=>p.locale==="zh-CN",j=u.createStageModel({theme:"dark"}),c=u.createCodeDrawer(),g=u.createDetailsPopover(),m=u.createBridge({window});let F=0;const t={pendingFile:null,loadToken:0,ready:!1,loading:!1,loaded:!1,errored:!1,rig:null,rawText:null,writeCapable:!1,fileBytes:0,conflict:!1,saving:!1,reloading:!1};function Q(){if(typeof window.innerWidth=="number"&&Number.isFinite(window.innerWidth)&&window.innerWidth>0)return window.innerWidth;const e=document&&document.documentElement;return e&&typeof e.clientWidth=="number"&&e.clientWidth>0?e.clientWidth:720}function O(e){n.toast.textContent=e,n.toast.hidden=!1,F&&typeof clearTimeout=="function"&&clearTimeout(F),typeof setTimeout=="function"&&(F=setTimeout(()=>{n.toast.hidden=!0},2200))}function I(e,i){n.status.textContent=e||"",n.status.classList.toggle("error",!!i)}const a=u.createWorkbench({doc:document,i18n:p,stageModel:j,vfxBank:Y,getViewportWidth:Q,getRigLabel:()=>t.pendingFile&&t.pendingFile.name||t.rig&&t.rig.id||"PXS-Rig",canSendChat:()=>!1,canSaveOverrides:()=>!!(t.writeCapable&&!t.conflict&&!t.saving&&t.rig&&t.loaded),getSaveReadOnlyHint:()=>s("readOnlySaveHint"),onSaveOverrides:e=>K(e),onToast:O,onError:e=>I(e,!0),onStateChange:()=>{x(),g.isOpen&&A(),h(),y()},onOverlayChange:()=>v()});function T(){const e=n.viewer&&typeof n.viewer.getBoundingClientRect=="function"?n.viewer.getBoundingClientRect():{width:720,height:760};m.sendSizeChanged(e.width||720,e.height||760)}let N=0;function y(){N||typeof requestAnimationFrame!="function"||(N=requestAnimationFrame(()=>{N=0,T()}))}function b(e){t.errored=!0,t.loaded=!1,t.conflict=!1,n.wbMain.hidden=!0,document.getElementById("stage").hidden=!0,n.error.hidden=!1,n.error.textContent=e,I("",!1),h(),y()}function L(){t.errored=!1,n.error.hidden=!0,n.error.textContent="",n.wbMain.hidden=!1,document.getElementById("stage").hidden=!1}function E(e){return e&&e!=="base"&&e!=="none"?String(e):""}function Z(){if(!t.rig||!a.player)return!1;const e=E(a.player.resolvedOutfit()),i=E(typeof t.rig.defaultOutfit=="string"?t.rig.defaultOutfit:"");return!!e&&e!==i}function h(){const e=!!(t.rig&&t.loaded&&!t.errored),i=e&&a.player?E(a.player.resolvedOutfit()):"",o=e&&Z(),r=e&&i==="";n.conflictBanner.hidden=!t.conflict,n.conflictTitle.textContent=s("conflictTitle"),n.reloadFile.textContent=s("reloadFile"),n.reloadFile.disabled=t.reloading,n.saveBar.hidden=!e||t.conflict,n.dirtyDot.hidden=!o||t.conflict;const l=e&&!t.conflict&&t.writeCapable&&o&&!!i;n.save.hidden=!l,n.save.disabled=!l||t.saving,n.save.textContent=t.saving?s("saving"):s("saveDefaultOutfit"),t.conflict?(n.dirtyLabel.textContent=s(o?"dirtyOutfitLabel":"defaultOutfitClean"),n.saveStatus.textContent="",delete n.saveStatus.dataset.readOnlyHint):r?(n.dirtyLabel.textContent=s("baseBodyCannotSave"),n.saveStatus.textContent="",delete n.saveStatus.dataset.readOnlyHint):(n.dirtyLabel.textContent=s(o?"dirtyOutfitLabel":"defaultOutfitClean"),o&&!t.writeCapable?(n.saveStatus.textContent=s("readOnlySaveHint"),n.saveStatus.dataset.readOnlyHint="1"):n.saveStatus.dataset.readOnlyHint&&(n.saveStatus.textContent="",delete n.saveStatus.dataset.readOnlyHint))}function P(){const e=t.rig,i=t.pendingFile&&typeof t.pendingFile.name=="string"?t.pendingFile.name:void 0;return{rig:e,id:e&&e.id?u.sanitizeIdentifier(e.id,64):void 0,action:a.player&&a.player.actionName||"idle",direction:a.player&&a.player.directionKey||void 0,palette:a.player&&a.player.lut||"original",outfit:a.player?a.player.resolvedOutfit()||"none":void 0,scale:a.player&&Number.isFinite(Number(a.player.scale))?a.player.scale:1,fileName:i,file:t.pendingFile||void 0,rigId:i||e&&e.id||"rig"}}function x(){for(const i of c.tabs(p.locale)){const o=n.codeTabs[i.id];o&&(o.textContent=i.label,o.setAttribute("aria-selected",String(i.active)))}if(n.codeCopy.textContent=s("copy"),!t.rig){n.codePath.textContent="",n.codeSnippet.textContent="";return}const e=c.snippets(P());n.codePath.textContent=e.src,n.codeSnippet.textContent=e[c.activeTab]}function A(){if(n.detailsTitle.textContent=s("details"),n.detailsSpecs.replaceChildren(),n.detailsShortcuts.replaceChildren(),!t.rig)return;const e=u.buildDetailsSpecs({rig:t.rig,fileName:t.pendingFile?t.pendingFile.name:void 0,file:t.pendingFile||void 0,bytes:t.fileBytes,locale:p.locale});for(const r of e){const l=document.createElement("div");l.className="spec-item",l.setAttribute("data-spec",r.key);const d=document.createElement("dt");d.className="spec-key",d.textContent=r.label;const f=document.createElement("dd");f.className="spec-val",f.style.margin="0",f.textContent=r.value,u.markUntranslated(f),l.appendChild(d),l.appendChild(f),n.detailsSpecs.appendChild(l)}const i=document.createElement("div");i.className="shortcuts-title",i.textContent=s("shortcutsTitle"),n.detailsShortcuts.appendChild(i);const o=[...u.buildShortcutHints(p.locale),{keys:["↑↓←→"],label:s("kbNudge")},{keys:["Shift","↑↓←→"],label:s("kbNudgeFast")}];for(const r of o){const l=document.createElement("div");l.className="shortcut-row";const d=document.createElement("span");d.className="kbd",d.textContent=r.keys.join(" "),u.markUntranslated(d);const f=document.createElement("span");f.textContent=r.label,l.appendChild(d),l.appendChild(f),n.detailsShortcuts.appendChild(l)}}function v(){n.scrim.hidden=!(g.isOpen||c.isOpen||a.actionMenuOpen||a.exportOpen),n.detailsPopover.hidden=!g.isOpen,n.detailsToggle.setAttribute("aria-expanded",String(g.isOpen)),n.codeDrawerEl.hidden=!c.isOpen,n.codeToggle.setAttribute("aria-expanded",String(c.isOpen)),g.isOpen&&A(),x(),y()}function H(){g.close(),c.close(),a.closeActionMenu(),a.closeExport(),v()}function k(){document.documentElement.lang=p.locale,n.detailsToggle.textContent="ⓘ "+s("details"),n.detailsToggle.setAttribute("aria-label",s("details")),n.codeToggle.textContent=s("getCode"),n.codeToggle.setAttribute("aria-label",s("getCode")),n.detailsClose.setAttribute("aria-label",s("close")),n.codeClose.setAttribute("aria-label",s("close")),a.renderAll(),x(),A(),h(),v()}function W(e,i){if(t.rig=e,t.loaded=!0,t.loading=!1,t.conflict=!1,L(),(e.actions&&typeof e.actions=="object"?Object.keys(e.actions):[]).length===0){a.clearRig(),t.loaded=!1,b("Invalid rig schema: rig has no actions.");return}try{a.setRig(e)}catch(r){a.clearRig(),t.loaded=!1,b("Failed to render "+i.name+": "+(r&&r.message?r.message:"decode failed"));return}n.fileName.textContent=i.name,I("",!1),n.saveStatus.textContent="",n.conflictDetail.textContent="",n.toast.hidden=!0,k(),T(),y()}async function D(e){const i=await m.request("resources/read",{uri:e}),o=i&&Array.isArray(i.contents)?i.contents:null;if(!o||o.length===0)throw new Error("Missing file contents in resources/read response.");const r=o[0];if(!r||typeof r!="object")throw new Error("Missing file contents in resources/read response.");if(typeof r.mimeType=="string"&&!r.mimeType.toLowerCase().startsWith("application/octet-stream"))throw new Error("Unsupported file MIME type: "+r.mimeType);if(typeof r.blob!="string"||r.blob.length===0)throw new Error("Missing base64 blob in file resource (expected application/octet-stream).");try{return PXSPlayer.decodeBase64Text(r.blob,U)}catch(l){throw new Error("Invalid base64 file data: "+(l&&l.message?l.message:"decode failed"))}}function z(e){let i;try{i=JSON.parse(e)}catch(o){throw new Error("Invalid JSON: "+(o&&o.message?o.message:"parse failed"))}if(!i||typeof i!="object"||Array.isArray(i))throw new Error("Invalid rig schema: expected a JSON object.");if(i.schemaVersion!==C)throw new Error("Invalid rig schema: schemaVersion must be "+C+".");return i}async function V(){if(!t.ready||t.loading||t.loaded||!t.pendingFile)return;const e=t.pendingFile;if(!e.resourceUri.startsWith(S)||e.resourceUri.length<=S.length){b("Missing file: invalid "+S+" resourceUri.");return}const i=t.loadToken;t.loading=!0,L(),I(w()?"载入 "+e.name+"…":"Loading "+e.name+"…",!1);try{const o=await D(e.resourceUri);if(t.loadToken!==i||t.pendingFile!==e)return;const r=z(o);t.loading=!1,t.rawText=o,t.fileBytes=new TextEncoder().encode(o).byteLength,W(r,e)}catch(o){if(t.loadToken!==i||t.pendingFile!==e)return;t.loading=!1,b("Failed to open "+e.name+": "+(o&&o.message?o.message:"unknown error"))}}function X(e,i){if(!e||typeof e!="object")return;if(typeof e.name!="string"||e.name.length===0||typeof e.resourceUri!="string"||e.resourceUri.length===0){b("Missing file: file name and "+S+" resourceUri are required.");return}const o={name:e.name,resourceUri:e.resourceUri};t.pendingFile&&t.pendingFile.resourceUri===o.resourceUri&&(t.loading||i==="result"&&t.loaded&&!t.errored&&t.rawText!==null)||(t.loadToken+=1,t.pendingFile=o,t.loading=!1,t.loaded=!1,t.conflict=!1,t.saving=!1,t.rig=null,t.rawText=null,t.fileBytes=0,n.fileName.textContent=o.name,n.saveStatus.textContent="",n.conflictDetail.textContent="",n.toast.hidden=!0,L(),h(),V())}async function K(e){if(!t.rig||!a.player||!t.pendingFile||!t.writeCapable||t.conflict||t.saving)return;const i=e!==void 0,o=E(a.player.resolvedOutfit());if(!i&&(!o||n.save.disabled))return;const r=t.pendingFile;t.saving=!0,h(),n.saveStatus.textContent=s("saving");try{if(t.rig.schemaVersion!==C)throw new Error("Invalid rig schema: schemaVersion must be "+C+".");let l;try{l=await D(r.resourceUri)}catch(M){throw new Error((w()?"重新读取文件失败：":"unable to re-read file: ")+(M&&M.message?M.message:"read failed"))}if(t.rawText!==null&&l!==t.rawText){t.conflict=!0,n.saveStatus.textContent="",n.conflictDetail.textContent=w()?"文件自打开后已在磁盘上更改，请先重新加载再保存。":"File changed on disk since it was opened; reload the latest version before saving.";return}const d=JSON.parse(JSON.stringify(t.rig));if(!d||typeof d!="object"||Array.isArray(d)||d.schemaVersion!==C)throw new Error("Invalid rig schema: schemaVersion must be "+C+".");o&&(!i||o!==E(t.rig.defaultOutfit))&&(d.defaultOutfit=o),i&&(d.slotOverrides=e);const f=JSON.stringify(d),R=new TextEncoder().encode(f).byteLength;if(R>U)throw new Error("rig exceeds the 10 MiB limit ("+R+" bytes).");await m.request(G,{uri:r.resourceUri,text:f}),t.rig=d,t.rawText=f,t.fileBytes=R,a.player&&a.reloadRig(d,{actionName:a.player.actionName,directionName:a.player.directionKey,outfitName:o||(a.player.requestedOutfit==="base"?"base":void 0),lutName:a.player.lut,keepScale:!0}),n.saveStatus.textContent=s(i?"savedOverrides":"savedDefaultOutfit"),i&&O(s("savedOverrides")),x()}catch(l){n.saveStatus.textContent=(w()?"保存失败：":"Failed to save: ")+(l&&l.message?l.message:String(l||"unknown error")),i&&O(n.saveStatus.textContent)}finally{t.saving=!1,h(),y()}}const $=()=>K(void 0);async function ee(){if(!t.pendingFile||t.reloading)return;const e=t.pendingFile;t.reloading=!0,h();try{const i=await D(e.resourceUri),o=z(i);t.rawText=i,t.fileBytes=new TextEncoder().encode(i).byteLength,t.conflict=!1,W(o,e),O(s("conflictReloaded"))}catch(i){const o=i&&i.message?i.message:String(i);t.conflict?n.conflictDetail.textContent=o:n.saveStatus.textContent=o}finally{t.reloading=!1,h(),y()}}function q(e){if(!e||typeof e!="object")return;(e.theme==="dark"||e.theme==="light")&&(document.documentElement.dataset.theme=e.theme,j.setTheme(e.theme));const i=e.styles,o=i&&i.variables&&typeof i.variables=="object"?i.variables:null;if(o)for(const r of Object.keys(o))r.indexOf("--")===0&&document.documentElement.style.setProperty(r,String(o[r]));t.writeCapable=u.isHostWritableContext(m.hostContext&&Object.keys(m.hostContext).length>0?m.hostContext:e),p.applyHostContext(e,_),k()}n.detailsToggle.addEventListener("click",()=>{g.toggle(),g.isOpen&&(c.close(),a.closeActionMenu(),a.closeExport()),v()}),n.detailsClose.addEventListener("click",()=>{g.close(),v()}),n.codeToggle.addEventListener("click",()=>{c.toggle(),c.isOpen&&(g.close(),a.closeActionMenu(),a.closeExport(),n.codeStatus.textContent=""),v()}),n.codeClose.addEventListener("click",()=>{c.close(),v()}),n.scrim.addEventListener("click",()=>H());for(const e of["html","js","react"])n.codeTabs[e].addEventListener("click",()=>{c.setTab(e),n.codeStatus.textContent="",x()});n.codeCopy.addEventListener("click",async()=>{if(t.rig)try{await c.copy(P()),n.codeCopy.textContent=s("copied"),n.codeStatus.textContent=""}catch(e){n.codeStatus.textContent=e&&e.message?e.message:String(e)}}),n.save.addEventListener("click",()=>{$()}),n.reloadFile.addEventListener("click",()=>{ee()}),window.addEventListener("keydown",e=>{if(e&&e.key==="Escape"){if(g.isOpen||c.isOpen){H();return}if(a.handleKeydown(e)){v();return}return}a.handleKeydown(e)}),m.on("ui/notifications/tool-input",e=>{const i=e.arguments&&typeof e.arguments=="object"?e.arguments:{};X(i.file,"input")}),m.on("ui/notifications/tool-result",e=>{const i=e.structuredContent&&typeof e.structuredContent=="object"?e.structuredContent:{};X(i.file,"result")}),m.onHostContextChanged(e=>q(e)),p.subscribe(()=>k()),typeof ResizeObserver=="function"&&new ResizeObserver(()=>{a.syncLayout(),y()}).observe(document.getElementById("stage")),window.addEventListener("resize",()=>{a.syncLayout(),y()}),k(),T();const J={name:"pxs-file-viewer",version:__PXS_VERSION__};m.initialize(J.name,J.version,["inline","fullscreen","pip"]).then(()=>{q(m.hostContext||{}),t.ready=!0,T(),V()}).catch(e=>{b("Host bridge unavailable: "+(e&&e.message?e.message:"unknown error"))}),setTimeout(()=>{t.ready&&!t.pendingFile&&!t.loading&&!t.loaded&&!t.errored&&b(w()?"未收到宿主提供的 .pxsrig 文件。":"Missing file: no file information was provided by the host.")},1500)})();</script></body></html>', "preview-card.html": '<!DOCTYPE html>\n<html lang="en" data-theme="dark">\n<head>\n<meta charset="utf-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1" />\n<meta name="color-scheme" content="light dark" />\n<title>PXS Studio</title>\n<style>*{box-sizing:border-box}\n[hidden]{display:none!important}\nhtml,body{margin:0;padding:0;width:100%;height:100%;background:transparent;overflow:hidden}\nbody{font-family:var(--font-sans);color:var(--ink);background:var(--shell);font-size:12px;line-height:1.45}\nbutton,input{font-family:inherit}\nbutton:disabled,input:disabled{cursor:not-allowed;opacity:.42}\n#card{position:relative;display:flex;flex-direction:column;width:100%;max-width:420px;height:346px;margin:0;background:var(--shell);color:var(--ink);border:1px solid var(--line-strong);border-radius:var(--r-lg);overflow:hidden}\n.inline-header{height:36px;flex:0 0 36px;padding:0 8px 0 12px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px}\n.header-left{min-width:0;flex:1 1 auto;display:flex;align-items:center;gap:8px}\n#rig-title{font-size:12.5px;font-weight:600;min-width:0}\n#status{font-size:11px;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#status.error{color:var(--danger)}\n.motion-wrap{position:relative;display:inline-flex;align-items:center;flex-shrink:0}\n.action-pill{height:24px;padding:0 8px;font-size:11px;font-weight:500;gap:4px;border-radius:var(--r-pill)}\n.action-static{cursor:default;color:var(--ink-2)}\n.action-menu{position:absolute;top:calc(100% + 4px);left:0;z-index:30;width:204px;max-height:232px;overflow-y:auto;padding:4px}\n.menu-group-label{padding:4px 8px;font-size:11px;font-weight:600;color:var(--ink-3)}\n.menu-item{display:flex;width:100%;align-items:center;justify-content:space-between;padding:4px 8px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink);font-size:12px;text-align:left;cursor:pointer;transition:background-color var(--dur-fast) var(--ease),color var(--dur-fast) var(--ease)}\n.menu-item:hover{background:var(--surface-hover)}\n.menu-item[aria-selected=true]{background:var(--accent-soft);color:var(--accent)}\n.code-btn{height:26px;padding:0 8px;font-size:11.5px;font-weight:500;color:var(--ink-2);flex-shrink:0;white-space:nowrap}\n.code-btn:hover:not(:disabled){background:var(--surface);color:var(--ink)}\n.inline-stage{height:264px;flex:0 0 264px;position:relative;padding:0 12px 40px}\n#stage-rig-wrap{flex:0 0 auto}\n#canvas{position:relative;z-index:2;display:block;width:auto;height:auto;image-rendering:pixelated;image-rendering:crisp-edges}\n.bd-cycle{position:absolute;top:8px;right:8px;z-index:6;width:28px;height:28px;padding:0;border-radius:var(--r-pill);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:border-color var(--dur-btn) var(--ease),background-color var(--dur-btn) var(--ease)}\n.bd-cycle:hover{border-color:var(--accent-ring)}\n.bd-swatch{width:14px;height:14px;border-radius:50%;display:block;border:1px solid var(--float-line)}\n.bd-darkroom{background:radial-gradient(circle at 35% 35%,var(--darkroom-center),var(--darkroom-edge))}\n.bd-paper{background:radial-gradient(circle at 35% 35%,var(--paper-center),var(--paper-edge))}\n.bd-alpha{background-color:var(--alpha-a);background-image:linear-gradient(45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(-45deg,var(--alpha-b) 25%,transparent 25%);background-size:6px 6px}\n.stage-transport{position:absolute;left:8px;bottom:8px;z-index:6;height:28px;padding:0 4px;border-radius:var(--r-pill);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink);display:inline-flex;align-items:center;gap:2px;opacity:0;pointer-events:none;transition:opacity var(--dur-btn) var(--ease)}\n.inline-stage:hover .stage-transport,.inline-stage:focus-within .stage-transport,.inline-stage.is-controls-visible .stage-transport,.stage-transport:focus-within{opacity:1;pointer-events:auto}\n.t-btn{height:22px;min-width:24px;padding:0 6px;border:0;border-radius:var(--r-pill);background:transparent;color:var(--float-ink);font-size:11px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease)}\n.t-btn:hover{background:var(--surface-hover)}\n#flip[aria-pressed=true]{color:var(--accent);background:var(--accent-soft)}\n#dir-cycle{font-family:var(--font-mono);font-size:10px;font-weight:600;min-width:26px}\n.frame-badge{position:absolute;right:8px;bottom:8px;z-index:5;height:22px;padding:0 8px;border-radius:var(--r-pill);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink);font-size:10.5px;display:inline-flex;align-items:center;pointer-events:none;opacity:.85}\n.inline-footer{height:44px;flex:0 0 44px;padding:0 10px;border-top:1px solid var(--line);display:flex;align-items:center;gap:8px;position:relative;background:var(--shell)}\n.inline-footer .pxs-btn{height:28px;flex-shrink:0;padding:0 10px}\n#feedback-status{flex:1 1 auto;min-width:0;font-size:10.5px;color:var(--ok);text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#feedback-status.error{color:var(--danger)}\n.refine-composer{position:absolute;left:10px;right:10px;bottom:calc(100% + 6px);z-index:20;padding:6px 8px;display:flex;flex-direction:column;gap:6px}\n.refine-chips{display:flex;align-items:center;flex-wrap:nowrap;gap:4px}\n.refine-chip{height:20px;padding:0 8px;font-size:10.5px;line-height:1}\n.refine-input-row{display:flex;align-items:center;gap:4px}\n#refine-input{flex:1 1 auto;min-width:0;height:26px;font-size:11.5px}\n#refine-input.invalid{border-color:var(--danger)}\n#refine-send{height:26px;padding:0 10px;font-size:11.5px}\n#refine-close{width:24px;height:24px;padding:0}\n#overlay-scrim{position:absolute;inset:0;z-index:18;background:transparent}\n.code-drawer{position:absolute;left:8px;right:8px;top:40px;z-index:20;display:flex;flex-direction:column;max-height:294px;overflow:hidden}\n.popover-head{min-height:40px;padding:4px 8px 4px 12px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0}\n.popover-close{width:26px;height:26px;padding:0;font-size:14px;font-weight:400}\n.code-tabs{display:flex;align-items:center;gap:4px;flex-wrap:wrap}\n.code-tab{height:26px;padding:0 8px;border:1px solid transparent;border-radius:var(--r-sm);background:transparent;color:var(--ink-2);font-size:11.5px;cursor:pointer;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}\n.code-tab[aria-selected=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}\n.code-meta{padding:4px 12px 0;font-size:11px;color:var(--ink-3)}\n#code-path{font-size:11px;color:var(--ink-2);display:block}\n.code-body{padding:8px 12px;overflow-y:auto}\n#code-snippet{display:block;max-height:132px;overflow:auto;margin:0;font-size:11px}\n.code-foot{padding:0 12px 8px;display:flex;align-items:center;justify-content:space-between;gap:8px}\n#code-status{font-size:11px;color:var(--ink-2)}</style>\n<style id="pxs-atelier-shared">:root,[data-theme=dark]{--canvas: #0d0f13;--shell: #13161c;--surface: #1a1e26;--surface-hover: #232833;--surface-active: #2a303d;--line: #ffffff14;--line-strong: #ffffff24;--ink: #eef0f4;--ink-2: #98a1b2;--ink-3: #697386;--accent: #e5a94c;--accent-hover: #f0be6e;--accent-soft: #e5a94c24;--accent-ring: #e5a94c6b;--on-accent: #181207;--ok: #5bbd82;--ok-soft: #5bbd8221;--warn: #e5a94c;--warn-soft: #e5a94c21;--danger: #e06c65;--danger-soft: #e06c6521;--float-bg: #101319cc;--float-line: #ffffff1f;--float-ink: #eef0f4;--onion-prev: #38bdf8;--onion-next: #f59e0b;--inspect-cyan: #38bdf8;--inspect-gold: #e5a94c;--outline-auto: #090b10;--outline-charcoal: #1c1f26;--outline-umber: #3b2616;--outline-chalk: #f1efe9;--darkroom-center: #222735;--darkroom-mid: #141720;--darkroom-edge: #0c0e13;--darkroom-horizon: #ffffff38;--paper-base: #ebe1cd;--paper-center: #f4ecdc;--paper-mid: #e4d6bd;--paper-edge: #d8c7aa;--paper-grid: #5c432224;--paper-horizon: #5c43225c;--alpha-a: #1a1e26;--alpha-b: #252a35;--background-100: #13161c;--background-200: #1a1e26;--background-300: #232833;--gray-1000: #eef0f4;--gray-900: #98a1b2;--amber-700: #e5a94c;--red-700: #e06c65;color-scheme:dark}[data-theme=light]{--canvas: #f6f5f2;--shell: #ffffff;--surface: #efede8;--surface-hover: #e6e3dc;--surface-active: #dcd8cf;--line: #14161c17;--line-strong: #14161c29;--ink: #17191f;--ink-2: #5c6370;--ink-3: #7d8492;--accent: #b87014;--accent-hover: #9c5c0c;--accent-soft: #b870141a;--accent-ring: #b870145c;--on-accent: #ffffff;--ok: #267c4b;--ok-soft: #267c4b1a;--warn: #b87014;--warn-soft: #b870141a;--danger: #c0392b;--danger-soft: #c0392b17;--float-bg: #ffffffdb;--float-line: #14161c1f;--float-ink: #17191f;--onion-prev: #0284c7;--onion-next: #d97706;--inspect-cyan: #0284c7;--inspect-gold: #b87014;--outline-auto: #231a10;--outline-charcoal: #1c1f26;--outline-umber: #3b2616;--outline-chalk: #f1efe9;--darkroom-center: #222735;--darkroom-mid: #141720;--darkroom-edge: #0c0e13;--darkroom-horizon: #ffffff38;--paper-base: #ebe1cd;--paper-center: #f4ecdc;--paper-mid: #e4d6bd;--paper-edge: #d8c7aa;--paper-grid: #5c432224;--paper-horizon: #5c43225c;--alpha-a: #f0eee9;--alpha-b: #dedad1;--background-100: #ffffff;--background-200: #efede8;--background-300: #e6e3dc;--gray-1000: #17191f;--gray-900: #5c6370;--amber-700: #b87014;--red-700: #c0392b;color-scheme:light}:root{--font-sans: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;--font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;--r-xs: 4px;--r-sm: 6px;--r-md: 8px;--r-lg: 12px;--r-pill: 999px;--s-1: 4px;--s-2: 8px;--s-3: 12px;--s-4: 16px;--s-5: 20px;--ease: cubic-bezier(.22, 1, .36, 1);--dur-fast: .11s;--dur-cell: .12s;--dur-btn: .14s;--dur-toast: .16s;--shadow-pop: 0 12px 32px rgba(0, 0, 0, .5), 0 0 0 1px var(--line-strong);--shadow-toast: 0 8px 24px rgba(0, 0, 0, .35)}[data-theme=light]{--shadow-pop: 0 12px 28px rgba(20, 22, 28, .14), 0 0 0 1px var(--line-strong)}:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.pxs-mono{font-family:var(--font-mono);font-variant-numeric:tabular-nums}.pxs-truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pxs-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.pxs-stage{position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;user-select:none}.pxs-stage[data-backdrop=darkroom]{background:radial-gradient(circle at 50% 48%,var(--darkroom-center) 0%,var(--darkroom-mid) 55%,var(--darkroom-edge) 100%)}.pxs-stage[data-backdrop=paper]{background-color:var(--paper-base);background-image:radial-gradient(var(--paper-grid) 1px,transparent 1px),radial-gradient(circle at 50% 46%,var(--paper-center) 0%,var(--paper-mid) 72%,var(--paper-edge) 100%);background-size:12px 12px,100% 100%}.pxs-stage[data-backdrop=alpha]{background-color:var(--alpha-a);background-image:linear-gradient(45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(-45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(45deg,transparent 75%,var(--alpha-b) 75%),linear-gradient(-45deg,transparent 75%,var(--alpha-b) 75%);background-size:16px 16px;background-position:0 0,0 8px,8px -8px,-8px 0}.pxs-ground-line{position:absolute;left:-34%;right:-34%;top:var(--pxs-ground-top, 88%);height:1px;pointer-events:none;z-index:1;background:linear-gradient(90deg,transparent 0%,var(--darkroom-horizon) 22%,var(--darkroom-horizon) 78%,transparent 100%)}[data-backdrop=paper] .pxs-ground-line{height:0;background:none;border-top:1px dashed var(--paper-horizon)}[data-backdrop=alpha] .pxs-ground-line{display:none}.pxs-canvas{image-rendering:pixelated}.pxs-float{position:absolute;z-index:4;display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:var(--r-sm);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.pxs-backdrop-btn{flex:0 0 22px;width:22px;height:22px;padding:0;aspect-ratio:1;border:0;border-radius:50%;background:transparent;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color var(--dur-btn) var(--ease)}.pxs-backdrop-btn[aria-pressed=true]{box-shadow:inset 0 0 0 1.5px var(--accent)}.pxs-backdrop-btn .bd-swatch{flex:0 0 14px;width:14px;height:14px;aspect-ratio:1;border-radius:50%}.pxs-stage-rig-wrap{position:relative;z-index:2;display:inline-flex;align-items:center;justify-content:center;line-height:0}.pxs-swatch-dots{display:inline-flex;align-items:center;padding-left:4px}.pxs-swatch-dots i{width:8px;height:8px;border-radius:50%;display:block;margin-left:-4px;border:1px solid var(--shell)}.pxs-compass{display:inline-grid;grid-template-columns:repeat(3,20px);grid-template-rows:repeat(3,18px);gap:2px;padding:2px;border-radius:var(--r-sm);background:var(--surface);vertical-align:middle}.pxs-compass-cell{width:20px;height:18px;padding:0;border:0;border-radius:3px;font-family:var(--font-mono);font-size:8px;font-weight:600;letter-spacing:-.02em;color:var(--ink-2);background:transparent;display:inline-flex;align-items:center;justify-content:center;transition:background-color var(--dur-cell) var(--ease),color var(--dur-cell) var(--ease)}.pxs-compass-cell:hover:not(:disabled){background:var(--surface-active);color:var(--ink)}.pxs-compass-cell[aria-pressed=true]{background:var(--accent);color:var(--on-accent)}.pxs-compass-cell:disabled{opacity:.22;cursor:not-allowed}.pxs-compass-center{width:20px;height:18px;display:inline-flex;align-items:center;justify-content:center}.pxs-compass-center:after{content:"";width:4px;height:4px;border-radius:50%;background:var(--ink-3)}.pxs-pill{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 8px;border-radius:var(--r-pill);border:1px solid transparent;background:var(--surface);color:var(--ink-2);font:400 11px/1.45 var(--font-sans);cursor:pointer;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.pxs-pill[aria-pressed=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.pxs-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:30px;padding:0 12px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--surface);color:var(--ink);font:500 12px/1.45 var(--font-sans);cursor:pointer;transition:background-color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease)}.pxs-btn:hover:not(:disabled){background:var(--surface-hover);border-color:var(--line-strong)}.pxs-btn-primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600}.pxs-btn-primary:hover:not(:disabled){background:var(--accent-hover);border-color:var(--accent-hover)}.pxs-btn-outline{background:var(--accent-soft);border-color:var(--accent-ring);color:var(--accent)}.pxs-btn-ghost{background:transparent;border-color:transparent;color:var(--ink-2)}.pxs-btn:disabled,.pxs-pill:disabled{opacity:.42;cursor:not-allowed}.pxs-popover{background:var(--shell);color:var(--ink);border-radius:var(--r-lg);box-shadow:var(--shadow-pop);border:1px solid var(--line-strong)}.pxs-code-block{background:var(--canvas);color:var(--ink);border:1px solid var(--line);border-radius:var(--r-md);padding:12px;font:400 11.5px/1.55 var(--font-mono);font-variant-numeric:tabular-nums;white-space:pre-wrap;word-break:break-word;overflow-x:auto}.pxs-refine-input{height:30px;padding:0 8px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--shell);color:var(--ink);font:400 12px/1.45 var(--font-sans)}.pxs-refine-input::placeholder{color:var(--ink-3)}.pxs-conflict-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;background:var(--danger-soft);border-top:1px solid var(--danger);color:var(--ink);font:400 12px/1.45 var(--font-sans)}.pxs-toast{position:fixed;bottom:16px;left:50%;transform:translate(-50%);background:var(--ink);color:var(--canvas);border-radius:var(--r-pill);padding:8px 12px;box-shadow:var(--shadow-toast);pointer-events:none;font:500 12px/1.45 var(--font-sans);transition:opacity var(--dur-toast) var(--ease),transform var(--dur-toast) var(--ease)}.pxs-float-capsule{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 8px;border-radius:var(--r-pill);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink);font:400 11px/1.45 var(--font-sans)}.pxs-appearance-panel{position:absolute;top:12px;left:12px;z-index:5;display:flex;flex-direction:column;gap:8px;width:204px;padding:8px;border-radius:var(--r-md);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.pxs-appearance-panel.is-collapsed{width:auto;padding:0;border:0;background:transparent;backdrop-filter:none}.pxs-rail{flex:0 0 40px;width:40px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 0;background:var(--shell);border-left:1px solid var(--line);z-index:7}.pxs-rail-btn{position:relative;width:30px;height:30px;padding:0;border:1px solid transparent;border-radius:var(--r-sm);background:transparent;color:var(--ink-2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.pxs-rail-btn:hover:not(:disabled){background:var(--surface);color:var(--ink)}.pxs-rail-btn[aria-pressed=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.pxs-rail-btn:disabled{opacity:.42;cursor:not-allowed}.pxs-rail-dot{position:absolute;top:4px;right:4px;width:5px;height:5px;border-radius:50%;background:var(--accent);pointer-events:none}.pxs-drawer{flex:0 0 248px;width:248px;min-height:0;display:flex;flex-direction:column;background:var(--shell);color:var(--ink);border-left:1px solid var(--line);z-index:6}.pxs-drawer.is-floating{position:absolute;top:0;right:40px;bottom:0;width:252px;box-shadow:var(--shadow-pop);z-index:12}.pxs-drawer-head{flex:0 0 40px;height:40px;padding:0 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--line)}.pxs-drawer-title{font:600 12px/1.3 var(--font-sans);color:var(--ink)}.pxs-drawer-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:12px}.pxs-drawer-foot{flex:0 0 auto;padding:8px 12px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:8px}.pxs-drawer-sec{padding:8px;border-radius:var(--r-sm);background:var(--surface);border:1px solid var(--line);display:flex;flex-direction:column;gap:8px}.pxs-drawer-sec-title{font:600 11px/1.3 var(--font-sans);color:var(--ink-2)}.pxs-scrub-bar{position:relative;flex:1 1 auto;height:20px;display:flex;align-items:center;cursor:pointer;touch-action:none}.pxs-scrub-track{position:relative;width:100%;height:4px;border-radius:var(--r-pill);background:var(--line-strong);overflow:hidden}.pxs-scrub-fill{height:100%;background:var(--accent);border-radius:var(--r-pill)}.pxs-scrub-thumb{position:absolute;top:50%;width:10px;height:10px;border-radius:50%;background:var(--accent);border:1px solid var(--shell);transform:translate(-50%,-50%);pointer-events:none}.pxs-seg{display:inline-flex;padding:2px;border-radius:var(--r-sm);background:var(--canvas);border:1px solid var(--line);gap:2px}.pxs-seg button{flex:1 1 0;height:24px;padding:0 8px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink-2);font:500 11px/1.3 var(--font-sans);cursor:pointer;transition:background-color var(--dur-fast) var(--ease),color var(--dur-fast) var(--ease)}.pxs-seg button[aria-pressed=true]{background:var(--accent-soft);color:var(--accent)}.pxs-slider-row{display:flex;align-items:center;gap:4px}.pxs-slider-row input[type=range]{flex:1 1 auto;min-width:0;accent-color:var(--accent)}.pxs-nudge-btn{flex:0 0 24px;width:24px;height:24px;padding:0;border:1px solid var(--line);border-radius:var(--r-xs);background:var(--shell);color:var(--ink);font:500 12px/1 var(--font-mono);cursor:pointer;transition:background-color var(--dur-fast) var(--ease),border-color var(--dur-fast) var(--ease)}.pxs-nudge-btn:hover:not(:disabled){background:var(--surface-hover);border-color:var(--line-strong)}.pxs-json-box{margin:0;padding:8px;border-radius:var(--r-xs);background:var(--canvas);border:1px solid var(--line);color:var(--ink);font:400 10.5px/1.45 var(--font-mono);font-variant-numeric:tabular-nums;white-space:pre-wrap;word-break:break-word;overflow-x:auto;max-height:128px}@media (prefers-reduced-motion: reduce){*,*:before,*:after{transition-duration:.01ms!important;animation-duration:.01ms!important}}</style>\n</head>\n<body>\n<main id="card">\n  <header class="inline-header">\n    <div class="header-left">\n      <strong id="rig-title" class="pxs-truncate" translate="no">PXS Rig</strong>\n      <div id="motion-group" class="motion-wrap" hidden>\n        <button id="action-toggle" type="button" class="pxs-btn action-pill" aria-haspopup="listbox" aria-expanded="false" aria-controls="action-menu">Idle</button>\n        <span id="action-static" class="pxs-pill action-pill action-static" translate="no" hidden></span>\n        <div id="action-menu" class="pxs-popover action-menu" role="listbox" hidden></div>\n      </div>\n      <span id="status" role="status" aria-live="polite"></span>\n    </div>\n    <button id="code-toggle" type="button" class="pxs-btn pxs-btn-ghost code-btn" aria-expanded="false" aria-controls="code-drawer">Get Code</button>\n  </header>\n\n  <div id="stage" class="pxs-stage inline-stage" data-backdrop="darkroom">\n    <div id="stage-rig-wrap" class="pxs-stage-rig-wrap">\n      <canvas id="canvas" class="pxs-canvas" width="192" height="240" aria-label="PXS-Rig character canvas"></canvas>\n      <div class="pxs-ground-line" aria-hidden="true"></div>\n    </div>\n    <button id="backdrop-cycle" type="button" class="bd-cycle" data-material="darkroom" aria-label="Darkroom backdrop" title="Darkroom backdrop">\n      <span id="backdrop-swatch" class="bd-swatch bd-darkroom" aria-hidden="true"></span>\n    </button>\n    <div id="transport-capsule" class="stage-transport" role="group" aria-label="Playback">\n      <button id="play" type="button" class="t-btn" aria-label="Pause">Pause</button>\n      <button id="flip" type="button" class="t-btn" aria-pressed="false" aria-label="Flip horizontal">⇋</button>\n      <button id="dir-cycle" type="button" class="t-btn" translate="no" hidden>S</button>\n    </div>\n    <span id="frame-label" class="frame-badge pxs-mono" translate="no">Frame 1 / 1</span>\n  </div>\n\n  <footer class="inline-footer">\n    <div id="refine-composer" class="pxs-popover refine-composer" hidden>\n      <div id="refine-tags" class="refine-chips" role="group">\n        <button id="refine-tag-silhouette" type="button" class="pxs-pill refine-chip" data-tag="silhouette" aria-pressed="false">Silhouette</button>\n        <button id="refine-tag-motion" type="button" class="pxs-pill refine-chip" data-tag="motion" aria-pressed="false">Motion</button>\n        <button id="refine-tag-colors" type="button" class="pxs-pill refine-chip" data-tag="colors" aria-pressed="false">Colors</button>\n        <button id="refine-tag-outfit" type="button" class="pxs-pill refine-chip" data-tag="outfit" aria-pressed="false">Outfit</button>\n      </div>\n      <div class="refine-input-row">\n        <input id="refine-input" type="text" class="pxs-refine-input" autocomplete="off" placeholder="Describe what to adjust…" />\n        <button id="refine-send" type="button" class="pxs-btn pxs-btn-primary">Send</button>\n        <button id="refine-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button>\n      </div>\n    </div>\n    <button id="use-in-project" type="button" class="pxs-btn pxs-btn-primary">Use in Project</button>\n    <button id="refine-toggle" type="button" class="pxs-btn" aria-expanded="false" aria-controls="refine-composer">Refine…</button>\n    <span id="feedback-status" role="status" aria-live="polite"></span>\n  </footer>\n\n  <div id="overlay-scrim" hidden></div>\n\n  <div id="code-drawer" class="pxs-popover code-drawer" role="dialog" aria-label="Get Code" hidden>\n    <div class="popover-head">\n      <div id="code-tabs" class="code-tabs" role="tablist">\n        <button id="code-tab-html" type="button" class="code-tab" role="tab" data-code-tab="html" aria-selected="true">HTML &lt;pxs-rig&gt;</button>\n        <button id="code-tab-js" type="button" class="code-tab" role="tab" data-code-tab="js" aria-selected="false">JavaScript</button>\n        <button id="code-tab-react" type="button" class="code-tab" role="tab" data-code-tab="react" aria-selected="false">React</button>\n      </div>\n      <button id="code-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button>\n    </div>\n    <div class="code-meta"><span id="code-path" class="pxs-truncate" translate="no"></span></div>\n    <div class="code-body"><code id="code-snippet" class="pxs-code-block" translate="no"></code></div>\n    <div class="code-foot">\n      <span id="code-status" role="status" aria-live="polite"></span>\n      <button id="code-copy" type="button" class="pxs-btn" style="height:26px;padding:0 8px">Copy</button>\n    </div>\n  </div>\n</main>\n<script>var PXSStudioUI=(()=>{var Z=Object.defineProperty;var ht=Object.getOwnPropertyDescriptor;var gt=Object.getOwnPropertyNames;var bt=Object.prototype.hasOwnProperty;var yt=(t,e,n)=>e in t?Z(t,e,{enumerable:!0,configurable:!0,writable:!0,value:n}):t[e]=n;var xt=(t,e)=>{for(var n in e)Z(t,n,{get:e[n],enumerable:!0})},vt=(t,e,n,r)=>{if(e&&typeof e=="object"||typeof e=="function")for(let i of gt(e))!bt.call(t,i)&&i!==n&&Z(t,i,{get:()=>e[i],enumerable:!(r=ht(e,i))||r.enumerable});return t};var wt=t=>vt(Z({},"__esModule",{value:!0}),t);var d=(t,e,n)=>yt(t,typeof e!="symbol"?e+"":e,n);var Qt={};xt(Qt,{MAX_ZOOM:()=>Me,RigPlayer:()=>ie,actionDisplayName:()=>Y,applyStageToElement:()=>tt,buildMotionModel:()=>it,buildRigSourceRef:()=>Re,buildUserMessagePayload:()=>q,canSendChatMessage:()=>je,clampZoom:()=>Fe,computeShoeSoleBaseline:()=>et,computeViewport:()=>J,createBridge:()=>ze,createCodeDrawer:()=>ot,createI18n:()=>qe,createRefineComposer:()=>ct,createStageModel:()=>Qe,defaultStageMaterial:()=>se,isBuiltinRigSource:()=>Ie,resolveLocale:()=>oe,resolveShortcutAction:()=>ut,rigDisplayTitle:()=>Je,sanitizeIdentifier:()=>S,translate:()=>L});var Ne=["S","SE","E","NE","N","NW","W","SW"],M="original",Me=6;var H=4096,P=16*1024*1024,te=4096,Q=4096,kt={charcoal:"#1c1f26",umber:"#3b2616",chalk:"#f1efe9"};function Fe(t,e=1,n=6){let r=Number(t);return Number.isFinite(r)?Math.max(e,Math.min(n,Math.round(r))):e}function fe(t,e){return!t||t==="none"?null:t==="auto"?e==="paper"?"#231a10":"#090b10":kt[t]??null}function $(t,e,n,r){let i=typeof t=="number"&&Number.isFinite(t)&&t>0?Math.floor(t):e;if(i>r)throw new Error(`${n} ${i} exceeds the ${r} pixel limit`);return i}function Ae(t,e,n,r){let i=typeof e.height=="number"&&Number.isFinite(e.height)&&e.height>0&&e.height<=H?Math.floor(e.height):n,a=$(t,i,`${r} cell`,H),o=$(e.width,a,`${r} strip width`,P),s=$(e.height,a,`${r} strip height`,H);if(o*s>P)throw new Error(`${r} strip dimensions ${o}x${s} exceed the ${P} pixel limit`);let c=Math.max(1,Math.floor(o/a));if(c>te)throw new Error(`${r} frame count ${c} exceeds the ${te} frame limit`);return{cell:a,stripWidth:o,stripHeight:s,frameCount:c}}function St(t){let e=atob(String(t||"")),n=new Uint8Array(e.length);for(let r=0;r<e.length;r++)n[r]=e.charCodeAt(r);return n}function he(t,e){let n=typeof t.codec=="string"&&t.codec.length>0?t.codec:"raw-b64/1",r=St(typeof t.indices=="string"?t.indices:"");if(n==="raw-b64/1"){if(typeof e=="number"&&r.length!==e)throw new Error("raw-b64/1 length mismatch");if(r.length>P)throw new Error(`decoded sprite length ${r.length} exceeds the ${P} pixel limit`);return r}if(n!=="rle-b64/1")throw new Error("Unsupported indices codec: "+String(n));if(r.length%2!==0)throw new Error("rle-b64/1 truncated run/value pair");let i;if(typeof e=="number"){if(!Number.isInteger(e)||e<0||e>P)throw new Error(`declared sprite length ${e} exceeds the ${P} pixel limit`);i=e}else if(i=Ct(r),i>P)throw new Error(`RLE decoded length ${i} exceeds the ${P} pixel limit`);let a=new Uint8Array(i),o=0;for(let s=0;s<r.length;s+=2){let c=r[s],l=r[s+1];if(c===0)throw new Error("rle-b64/1 invalid zero run");if(o+c>i)throw new Error("rle-b64/1 overrun");a.fill(l,o,o+c),o+=c}if(o!==i)throw new Error("rle-b64/1 decoded length mismatch");return a}function Ct(t){let e=0;for(let n=0;n<t.length;n+=2)e+=t[n];return e}function pe(t){if(!t||!t.directions||typeof t.directions!="object")return[];let e=Object.keys(t.directions),n=Ne.filter(r=>e.includes(r));for(let r of e)n.includes(r)||n.push(r);return n}function K(t){return t&&t.actions&&typeof t.actions=="object"?Object.keys(t.actions):[]}function ge(t,e,n){let r=K(t);if(r.length===0)return null;let i=e&&r.includes(e)?e:r.includes("idle")?"idle":r[0],a=t.actions[i];if(!a||typeof a!="object")return null;if(a.strip&&typeof a.strip.indices=="string")return{action:a,actionName:i,directionKey:null,entry:a,strip:a.strip,outfitSource:a.outfits&&typeof a.outfits=="object"?a.outfits:{}};if(a.directions&&typeof a.directions=="object"){let o=Object.keys(a.directions);if(o.length===0)return null;let s=n&&a.directions[n]?n:o.includes("S")?"S":o[0],c=[s,...o.filter(l=>l!==s)];for(let l of c){let u=a.directions[l];if(u&&u.strip&&typeof u.strip.indices=="string")return{action:a,actionName:i,directionKey:l,entry:u,strip:u.strip,outfitSource:u.outfits&&typeof u.outfits=="object"?u.outfits:a.outfits||{}}}}return null}function It(t,e,n){let r=Object.keys(e.outfitSource||{}),i=typeof n=="string"?n.trim():"",a="";i==="base"||i==="none"?a="":i&&r.includes(i)?a=i:typeof t.defaultOutfit=="string"&&r.includes(t.defaultOutfit)&&(a=t.defaultOutfit);let o=a&&e.outfitSource[a]||null;a&&!o&&(a="");let s=a&&t.outfits?t.outfits[a]:void 0,c=s&&s.composition==="complete"?"complete":"layered";return{id:a,composition:c,set:o}}function _(t,e,n){let r=typeof t=="string"&&t.length>0?t:M,i=e&&e.luts?e.luts[r]:void 0;if(Array.isArray(i))return i;let a=n&&n.luts?n.luts[r]:void 0;return Array.isArray(a)?a:e&&Array.isArray(e.palette)?e.palette:n&&Array.isArray(n.palette)?n.palette:[]}function ee(t,e){let n=$(t.width,0,"sprite width",H),r=$(t.height,0,"sprite height",H);if(!n||!r)throw new Error("indexed sprite is missing width or height");if(typeof t.indices!="string")throw new Error("indexed sprite is missing indices");let i=he(t,n*r),a=typeof t.transparentIndex=="number"?t.transparentIndex:e;return{width:n,height:r,indices:i,transparentIndex:a}}function Te(t,e,n,r,i){let a=new Uint8Array(r*i);for(let o=0;o<i;o++)for(let s=0;s<r;s++){let c=n+s;a[o*r+s]=c>=0&&c<e?t[o*e+c]??0:0}return a}function Pe(t,e,n){let r=Array.isArray(t.sockets)&&t.sockets.length>0?t.sockets:Array.isArray(e.sockets)?e.sockets:[];if(r.length===0)return{};let i=r.find(a=>a&&a.frame===n+1)||r.find(a=>a&&a.frame===n)||r[n]||r[0];return i&&i.sockets&&typeof i.sockets=="object"?i.sockets:{}}function Ee(t,e){if(!t||typeof t!="object")return[];let n=[];for(let r of Object.keys(t)){let i=t[r];if(!i||!i.sprite||typeof i.sprite.indices!="string")continue;let a=typeof i.id=="string"&&i.id.length>0?i.id:r,o=typeof i.label=="string"&&i.label.trim().length>0?i.label:a,s=typeof i.socket=="string"?i.socket:"";n.push({id:a,label:o,socket:s,kind:e,item:i})}return n}function De(t){return Ee(t?.weapons,"weapon")}function ne(t,e,n,r,i){let a=Ee(n,r);if(a.length===0)return null;if(typeof i=="string"&&i.length>0){let o=a.find(s=>s.id===i||s.item===n?.[i]);if(o)return o}if(r==="weapon"){let o=typeof e.weaponSocket=="string"?e.weaponSocket:null;if(o){let l=a.find(u=>u.socket===o);if(l)return l}let s=t.slotSchema,c=s&&typeof s.primaryWeaponSlot=="string"?s.primaryWeaponSlot:null;if(c){let l=a.find(u=>u.socket===c);if(l)return l}}return a[0]}var He=t=>{let e=t?.slotOverrides;return e&&typeof e=="object"&&e.schemaVersion==="pxs-slot-overrides/1"?e:null},U=t=>typeof t=="number"&&Number.isFinite(t)?t:0,re=t=>t==="back"||t==="front"?t:void 0;function me(t,e){if(!t)return{dx:0,dy:0};let n=e.kind==="hat"?"headgear":e.socket==="hand_R"?"hand_R":e.socket||"weapon",r=t.slots?.[n]?.all??(e.kind==="weapon"&&n==="hand_R"?t.slots?.weapon?.all:void 0),i=t.items?.[e.id]?.all;return{dx:U(r?.offset?.x)+U(i?.offset?.x),dy:U(r?.offset?.y)+U(i?.offset?.y),ax:typeof i?.anchor?.x=="number"?i.anchor.x:typeof r?.anchor?.x=="number"?r.anchor.x:void 0,ay:typeof i?.anchor?.y=="number"?i.anchor.y:typeof r?.anchor?.y=="number"?r.anchor.y:void 0,layer:re(i?.layer)??re(r?.layer)}}function Rt(t,e,n,r,i,a){let o=t.sprite;if(!o||typeof o.indices!="string")return null;let s=typeof t.socket=="string"?t.socket:"",c=s?e[s]:void 0;if(!c)return null;let l=ee(o,typeof o.transparentIndex=="number"?o.transparentIndex:-1),u=a?.ax??(t.anchor&&typeof t.anchor.x=="number"?t.anchor.x:0),f=a?.ay??(t.anchor&&typeof t.anchor.y=="number"?t.anchor.y:0),p=(t.offset&&typeof t.offset.x=="number"?t.offset.x:0)+(a?.dx??0),m=(t.offset&&typeof t.offset.y=="number"?t.offset.y:0)+(a?.dy??0),h=U(i?.dx),x=U(i?.dy),b=re(i?.layer)??a?.layer??c.layer??(t.mount==="headwear"?"front":"back");return{kind:"gear",width:l.width,height:l.height,indices:l.indices,palette:_(n,o,r),transparentIndex:l.transparentIndex,x:Math.round(c.x+p+h-u),y:Math.round(c.y+m+x-f),z:b}}function Ot(t,e,n,r){if(typeof t=="string"){if(t==="origin"||t==="center")return{x:n/2,y:r/2};if(t==="head_top")return e.head_top?{x:e.head_top.x,y:e.head_top.y}:{x:n/2,y:r*.22};if(t==="feet")return e.feet?{x:e.feet.x,y:e.feet.y}:{x:n/2,y:r*.88};let i=e[t];if(i)return{x:i.x,y:i.y};if(t==="weapon_tip"){let a=e.hand_main||e.main_hand||e.weapon||e.back;return a?{x:a.x,y:a.y}:{x:n*.65,y:r*.52}}return null}if(t&&typeof t=="object"){let i=t;return{x:typeof i.x=="number"?i.x:n/2,y:typeof i.y=="number"?i.y:r/2}}return{x:n/2,y:r/2}}function Be(t,e,n,r,i,a,o,s){if(!t||!t.assets)return null;let c=t.assets[e.vfxId],l=c&&c.strip;if(!c||!l||typeof l.indices!="string")return null;let{cell:u,stripWidth:f,stripHeight:p,frameCount:m}=Ae(c.cell,l,32,"VFX"),h=typeof e.triggerFrame=="number"?e.triggerFrame:0,x=typeof s=="number"&&Number.isFinite(s)?Math.floor(s)-h:n-h,b=c.loop!==!1?(x%m+m)%m:Math.max(0,Math.min(m-1,x)),E=Ot(e.anchor,r,a,o);if(!E)return null;let I=e.offset&&typeof e.offset.x=="number"?e.offset.x:0,F=e.offset&&typeof e.offset.y=="number"?e.offset.y:0,A=he(l,f*p);return{kind:"vfx",width:u,height:p,indices:Te(A,f,b*u,u,p),palette:_(i,l,null),transparentIndex:typeof l.transparentIndex=="number"?l.transparentIndex:-1,x:Math.round(E.x-u/2+I),y:Math.round(E.y-p/2+F),z:e.layer==="front"?"front":"back"}}function Lt(t,e,n,r,i,a,o,s,c,l){if(!t||!t.assets)return[];let u=[];for(let f of Tt(e,n,c,s)){if(l&&f.vfxId===l)continue;let p=Be(t,f,n,r,i,a,o);p&&u.push(p)}return u}function ae(t,e={}){let n=ge(t,e.actionName,e.directionName);if(!n)throw new Error(\'Action "\'+(e.actionName||"idle")+\'" has no decodable strip\');let r=n.action,i=n.strip,a=typeof e.lutName=="string"&&e.lutName.length>0?e.lutName:M,o=It(t,n,e.outfitName),{cell:s,stripWidth:c,stripHeight:l,frameCount:u}=Ae(t.cell,i,64,"rig"),f=Object.keys(n.outfitSource||{}),p=typeof r.frameDurationMs=="number"&&r.frameDurationMs>0?r.frameDurationMs:180,m=r.loop!==!1,h=He(t),x=e.showWeapon===!0?ne(t,r,t.weapons,"weapon",e.weaponId):null,b=e.showHeadgear===!0?ne(t,r,t.hats,"hat",e.hatId):null,E=e.showVfx===!0&&!!e.vfxBank,I=e.vfxOverlay&&e.vfxOverlay.vfxId&&e.vfxBank?e.vfxOverlay:null,F=e.hairVisibility||null,A=(k,C,O)=>{let R=Pe(n.entry,r,k),T=[],N=[];if(E)for(let y of Lt(e.vfxBank,r,k,R,a,C,O,n.actionName,h,I?.vfxId))(y.z==="front"?N:T).push(y);if(I){let y=Be(e.vfxBank,{vfxId:I.vfxId,layer:I.layer==="back"?"back":"front",triggerFrame:typeof I.triggerFrame=="number"?I.triggerFrame:0,anchor:I.socket||"center",offset:{x:I.dx??0,y:I.dy??0}},k,R,a,C,O,e.vfxOverlayFrame);y&&(y.z==="front"?N:T).push(y)}for(let y of[x,b]){if(!y)continue;let w=e.gearTweaks?e.gearTweaks[y.id]:null,g=Rt(y.item,R,a,i,w,me(h,y));g&&(g.z==="front"?N:T).push(g)}return{back:T,front:N}};if(o.id&&o.composition==="complete"&&o.set&&Array.isArray(o.set.frames)&&o.set.frames.length>0){if(o.set.frames.length>te)throw new Error(`rig frame count ${o.set.frames.length} exceeds the ${te} frame limit`);let k=_(a,o.set,i),C=[],O=s,R=l,T=typeof o.set.transparentIndex=="number"?o.set.transparentIndex:-1,N=0;for(let y of o.set.frames){if(!y||typeof y.indices!="string")continue;let w=ee(y,T);O=w.width,R=w.height;let g=A(N,w.width,w.height);C.push({width:w.width,height:w.height,layers:[...g.back,{kind:"outfit",width:w.width,height:w.height,indices:w.indices,palette:k,transparentIndex:w.transparentIndex},...g.front]}),N++}if(C.length>0)return{actionName:n.actionName,directionKey:n.directionKey,outfit:o.id,composition:"complete",lut:a,frameCount:C.length,frameDuration:p,loop:m,frameW:O,frameH:R,source:"outfit",outfitIds:f,frames:C}}let X=he(i,c*l),V=_(a,i,null),W=typeof i.transparentIndex=="number"?i.transparentIndex:-1,D=o.set,dt=D?_(a,D,i):[],B=n.entry.hairLayers,ft=B?_(a,B,i):[],Le=B&&Array.isArray(B.frames)?B.frames:[],le=D&&Array.isArray(D.frames)?D.frames:[],pt=typeof B?.transparentIndex=="number"?B.transparentIndex:-1,mt=typeof D?.transparentIndex=="number"?D.transparentIndex:-1,ce=[],ue=s,de=l;for(let k=0;k<u;k++){let C=[],O=s,R=l,T=A(k,s,l),N=(g,j)=>{g>O&&(O=g),j>R&&(R=j)},y=Le[k]||Le.find(g=>g&&g.frame===k+1),w=(g,j)=>{if(!j||typeof j.indices!="string"||F&&F[g]===!1)return;let z=ee(j,pt);C.push({kind:g,width:z.width,height:z.height,indices:z.indices,palette:ft,transparentIndex:z.transparentIndex}),N(z.width,z.height)};for(let g of T.back)C.push(g);if(y&&w("hair_back",y.hair_back),C.push({kind:"base",width:s,height:l,indices:Te(X,c,k*s,s,l),palette:V,transparentIndex:W}),o.id&&D&&le[k]&&typeof le[k].indices=="string"){let g=ee(le[k],mt);C.push({kind:"outfit",width:g.width,height:g.height,indices:g.indices,palette:dt,transparentIndex:g.transparentIndex}),N(g.width,g.height)}y&&(w("hair_bangs",y.hair_bangs),w("hair_top",y.hair_top));for(let g of T.front)C.push(g);O>ue&&(ue=O),R>de&&(de=R),ce.push({width:O,height:R,layers:C})}return{actionName:n.actionName,directionKey:n.directionKey,outfit:o.id,composition:"layered",lut:a,frameCount:ce.length,frameDuration:p,loop:m,frameW:ue,frameH:de,source:o.id?"composite":"base",outfitIds:f,frames:ce}}function Ge(t){return(e,n)=>{let r=t||(typeof document<"u"?document:void 0);if(!r)throw new Error("document is unavailable for canvas creation");let i=r.createElement("canvas");return i.width=e,i.height=n,i}}function Nt(t,e){return t.frames.map(n=>{$(n.width,0,"frame width",H),$(n.height,0,"frame height",H);let r=e(n.width,n.height);r.width=n.width,r.height=n.height;let i=r.getContext("2d");if(!i)throw new Error("2D canvas context is unavailable");let a=new Uint8ClampedArray(n.width*n.height*4);for(let s of n.layers){let{indices:c,width:l,height:u,palette:f,transparentIndex:p}=s,m=typeof s.x=="number"?Math.round(s.x):0,h=typeof s.y=="number"?Math.round(s.y):0,x=Math.max(0,-h),b=Math.min(u,n.height-h),E=Math.max(0,-m),I=Math.min(l,n.width-m);for(let F=x;F<b;F++)for(let A=E;A<I;A++){let X=c[F*l+A];if(X===p||X>=f.length)continue;let V=f[X];if(!V)continue;let W=((F+h)*n.width+(A+m))*4;a[W]=V[0],a[W+1]=V[1],a[W+2]=V[2],a[W+3]=255}}let o=i.createImageData(n.width,n.height);return o.data.set(a),i.putImageData(o,0,0),r})}function _e(t){let e=t.startsWith("#")?t.slice(1):t;return e.length<6?[9,11,16]:[parseInt(e.slice(0,2),16)||0,parseInt(e.slice(2,4),16)||0,parseInt(e.slice(4,6),16)||0]}function $e(t,e,n){let r=t.getContext("2d");if(!r||typeof r.getImageData!="function")return t;let i=t.width,a=t.height,o=r.getImageData(0,0,i,a).data,s=n(i,a);s.width=i,s.height=a;let c=s.getContext("2d");if(!c)return t;let l=c.createImageData(i,a),u=l.data,[f,p,m]=_e(e);for(let h=0;h<a;h++)for(let x=0;x<i;x++){let b=(h*i+x)*4;o[b+3]>0?(u[b]=o[b],u[b+1]=o[b+1],u[b+2]=o[b+2],u[b+3]=o[b+3]):(x>0&&o[b-4+3]>0||x<i-1&&o[b+4+3]>0||h>0&&o[b-i*4+3]>0||h<a-1&&o[b+i*4+3]>0)&&(u[b]=f,u[b+1]=p,u[b+2]=m,u[b+3]=255)}return c.putImageData(l,0,0),s}function Mt(t,e,n){let r=t.getContext("2d");if(!r||typeof r.getImageData!="function")return t;let i=t.width,a=t.height,o=r.getImageData(0,0,i,a).data,s=n(i,a);s.width=i,s.height=a;let c=s.getContext("2d");if(!c)return t;let l=c.createImageData(i,a),u=l.data,[f,p,m]=_e(e);for(let h=0;h<o.length;h+=4)o[h+3]>0&&(u[h]=f,u[h+1]=p,u[h+2]=m,u[h+3]=o[h+3]);return c.putImageData(l,0,0),s}function Ft(t,e={}){let n=ge(t,e.actionName,e.directionName);if(!n)return[];let r=Pe(n.entry,n.action,e.frameIndex??0),i=He(t),a=new Map;if(e.showWeapon){let s=ne(t,n.action,t.weapons,"weapon",e.weaponId);s&&s.socket&&a.set(s.socket,{gearId:s.id,ov:me(i,s),tweak:e.gearTweaks?.[s.id]})}if(e.showHeadgear){let s=ne(t,n.action,t.hats,"hat",e.hatId);s&&s.socket&&a.set(s.socket,{gearId:s.id,ov:me(i,s),tweak:e.gearTweaks?.[s.id]})}let o=[];for(let s of Object.keys(r)){let c=r[s];if(!c)continue;let l=a.get(s),u=(l?.ov.dx??0)+(l?.tweak?.dx??0),f=(l?.ov.dy??0)+(l?.tweak?.dy??0);o.push({id:s,label:s,x:c.x+u,y:c.y+f,layer:re(l?.tweak?.layer)??l?.ov.layer??(c.layer==="back"?"back":"front"),isGear:!!l})}return o}function Ve(t,e={}){if(t.length===0)throw new Error("No frames available to export");let n=Math.max(1,Math.min(4,Math.round(e.scale??1))),r=e.createCanvas||Ge(),i=e.outlineHex?t.map(l=>$e(l,e.outlineHex,r)):t,a=Math.max(...i.map(l=>l.width)),o=Math.max(...i.map(l=>l.height)),s=r(a*i.length*n,o*n);s.width=a*i.length*n,s.height=o*n;let c=s.getContext("2d");if(!c)throw new Error("2D canvas context is unavailable");c.imageSmoothingEnabled=!1,c.clearRect(0,0,s.width,s.height);for(let l=0;l<i.length;l++){let u=i[l],f=l*a*n;e.flipped&&typeof c.save=="function"&&typeof c.translate=="function"&&typeof c.scale=="function"&&typeof c.restore=="function"?(c.save(),c.translate(f+a*n,0),c.scale(-1,1),c.drawImage(u,0,0,u.width*n,u.height*n),c.restore()):c.drawImage(u,f,0,u.width*n,u.height*n)}return s}function At(t,e={}){let n=Ve(t,e);if(typeof n.toDataURL!="function")throw new Error("Canvas toDataURL is unavailable");return n.toDataURL("image/png")}function Tt(t,e,n,r){let i=n?.vfx;return(r&&i&&Object.hasOwn(i,r)&&Array.isArray(i[r])?i[r]:t&&t.taxonomy&&Array.isArray(t.taxonomy.vfxRefs)?t.taxonomy.vfxRefs:[]).filter(o=>!(!o||typeof o.vfxId!="string"||typeof o.triggerFrame=="number"&&e<o.triggerFrame||typeof o.endFrame=="number"&&e>o.endFrame))}function G(t){return String(t).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}function We(t){let e=String(t.id??"rig"),n=t.src||`/api/rigs/${encodeURIComponent(e)}`,r=`pxs-rig-${e.replace(/[^a-zA-Z0-9_-]/g,"_")}`,i=Number.isFinite(Number(t.scale))&&Number(t.scale)>0?Number(t.scale):4,a=String(t.action??"idle"),o=String(t.direction??"S"),s=String(t.palette??M),c=String(t.outfit??"none"),l=[`id="${G(r)}"`,`src="${G(n)}"`,`action="${G(a)}"`,`direction="${G(o)}"`,`palette="${G(s)}"`,`outfit="${G(c)}"`,`scale="${G(i)}"`].join(" "),u=[`action: ${JSON.stringify(a)}`,`direction: ${JSON.stringify(o)}`,`palette: ${JSON.stringify(s)}`,`outfit: ${JSON.stringify(c)}`,`scale: ${i}`].join(", "),f=["import { loadRig, mountRig } from \'pxs-gen\';",`const bundle = await loadRig(${JSON.stringify(n)});`,"const canvas = document.createElement(\'canvas\');",`canvas.id = ${JSON.stringify(`${r}-canvas`)};`,"document.body.append(canvas);",`mountRig(canvas, bundle, { ${u} });`].join(`\n`);return{html:`<pxs-rig ${l}></pxs-rig>`,js:f}}function Pt(t,e,n,r){if(n<=0)return 0;let i=Math.max(1,e),a=Math.floor(t/i);return r?(a%n+n)%n:Math.max(0,Math.min(a,n-1))}function Et(t,e,n,r,i,a){if(!a||r<=0)return{elapsed:t,playing:a};let o=t+e,s=a;if(!i){let c=Math.max(0,r-1)*n;o>=c+n&&(o=c,s=!1)}return{elapsed:o,playing:s}}function J(t){let e=t.viewport&&typeof t.viewport=="object"?t.viewport:{},n=typeof t.cell=="number"&&Number.isFinite(t.cell)&&t.cell>0?Math.min(H,Math.floor(t.cell)):64,r=typeof e.width=="number"&&Number.isFinite(e.width)&&e.width>0?e.width:n,i=typeof e.height=="number"&&Number.isFinite(e.height)&&e.height>0?e.height:r,a=Math.min(Q,r),o=Math.min(Q,i),s=typeof e.baseOffsetY=="number"&&Number.isFinite(e.baseOffsetY)?e.baseOffsetY:0,c=Math.max(-Q,Math.min(Q,s));return{viewportW:a,viewportH:o,offsetY:c}}function Dt(t,e,n=240,r=6){return Math.max(1,Math.min(r,Math.floor(n/Math.max(1,t,e))))}function Ht(t,e,n,r,i,a){let o=Math.max(.1,r);return{viewportW:t,viewportH:e,offsetY:n,scale:o,canvasW:Math.max(1,Math.round(t*o)),canvasH:Math.max(1,Math.round(e*o)),frameW:i,frameH:a,drawX:Math.max(0,Math.round((t-i)/2*o)),drawY:Math.round(n*o),drawW:Math.max(1,Math.round(i*o)),drawH:Math.max(1,Math.round(a*o))}}var ie=class{constructor(e,n={}){d(this,"canvas");d(this,"ctx");d(this,"createCanvas");d(this,"maxScale");d(this,"minScale");d(this,"onFrame");d(this,"rig",null);d(this,"actionName",null);d(this,"directionKey",null);d(this,"requestedOutfit","");d(this,"lut",M);d(this,"scale",1);d(this,"playing",!0);d(this,"flipped",!1);d(this,"playbackSpeed",1);d(this,"forceLoop",!1);d(this,"showWeapon",!1);d(this,"showHeadgear",!1);d(this,"showVfx",!1);d(this,"weaponId",null);d(this,"hatId",null);d(this,"onionSkin",!1);d(this,"onionPrevColor","#38bdf8");d(this,"onionNextColor","#f59e0b");d(this,"outlinePreset","none");d(this,"outlineBackdrop","darkroom");d(this,"gearTweaks",{});d(this,"comparingOriginal",!1);d(this,"hairVisibility",{});d(this,"vfxOverlay",null);d(this,"vfxOverlayFrame",null);d(this,"vfxBank",null);d(this,"elapsed",0);d(this,"lastTs",0);d(this,"raf",0);d(this,"plan",null);d(this,"frames",[]);d(this,"frameDuration",180);d(this,"loop",!0);d(this,"frameW",0);d(this,"frameH",0);d(this,"viewportW",64);d(this,"viewportH",64);d(this,"offsetY",0);d(this,"cache",new Map);d(this,"postCache",new Map);this.canvas=e;let r=e.getContext("2d");if(!r)throw new Error("2D canvas context is unavailable");this.ctx=r,this.createCanvas=n.createCanvas||Ge(n.document),this.maxScale=typeof n.maxScale=="number"&&n.maxScale>0?n.maxScale:6,this.minScale=typeof n.minScale=="number"&&n.minScale>0?n.minScale:1,this.scale=typeof n.scale=="number"&&n.scale>0?n.scale:1,this.vfxBank=n.vfxBank??null,this.onFrame=n.onFrame}setRig(e,n={}){let r=K(e);if(r.length===0)throw new Error("rig has no actions");this.stop(),this.rig=e,this.cache.clear(),this.postCache.clear(),this.weaponId=null,this.hatId=null,this.gearTweaks={},this.comparingOriginal=!1,this.hairVisibility={},this.vfxOverlay=null,this.vfxOverlayFrame=null;let i=n.actionName&&r.includes(n.actionName)?n.actionName:r.includes("idle")?"idle":r[0],a=J(e);this.viewportW=a.viewportW,this.viewportH=a.viewportH,this.offsetY=a.offsetY,this.lut=n.lutName||M,this.requestedOutfit=n.outfitName||"",this.actionName=i,this.directionKey=this.pickDirection(i,n.directionName||null),n.keepScale||(this.scale=Math.max(this.minScale,Math.min(this.maxScale,Dt(this.viewportW,this.viewportH,240,this.maxScale)))),this.elapsed=0,this.lastTs=0,this.playing=!0,this.applyFrames(),this.draw()}pickDirection(e,n){let r=this.rig&&this.rig.actions?this.rig.actions[e]:void 0,i=pe(r);return i.length===0?null:n&&i.includes(n)?n:i.includes("S")?"S":i[0]}actions(){return K(this.rig)}directions(){let e=this.rig&&this.rig.actions&&this.actionName?this.rig.actions[this.actionName]:void 0;return pe(e)}outfits(){return this.plan?this.plan.outfitIds.slice():[]}resolvedOutfit(){return this.plan?this.plan.outfit:""}resolvedComposition(){return this.plan?this.plan.composition:"layered"}frameCount(){return this.frames.length}selectAction(e){this.rig&&this.actions().includes(e)&&(this.actionName=e,this.directionKey=this.pickDirection(e,this.directionKey),this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectDirection(e){!this.rig||!this.actionName||this.directions().includes(e)&&(this.directionKey=e,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectOutfit(e){this.requestedOutfit=e||"",this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}selectLut(e){this.lut=e||M,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}setScale(e){let n=Number(e);!Number.isFinite(n)||n<this.minScale||(this.scale=Math.min(this.maxScale,n),this.draw())}setShowWeapon(e){this.showWeapon=!!e,this.refreshFrames()}setShowHeadgear(e){this.showHeadgear=!!e,this.refreshFrames()}setShowVfx(e){this.showVfx=!!e,this.refreshFrames()}listWeapons(){return De(this.rig)}setWeaponId(e){this.weaponId=e&&e.length>0?e:null,this.showWeapon=!!this.weaponId,this.refreshFrames(!0)}setHatId(e){this.hatId=e&&e.length>0?e:null,this.showHeadgear=!!this.hatId,this.refreshFrames(!0)}setPlaybackSpeed(e){let n=Number(e);!Number.isFinite(n)||n<=0||(this.playbackSpeed=Math.max(.1,Math.min(4,n)))}setForceLoop(e){this.forceLoop=!!e}effectiveLoop(){return this.loop||this.forceLoop}setOnionSkin(e){this.onionSkin=!!e,this.draw()}setOnionColors(e,n){e&&(this.onionPrevColor=e),n&&(this.onionNextColor=n),this.postCache.clear(),this.onionSkin&&this.draw()}setOutlinePreset(e,n){this.outlinePreset=e,n&&(this.outlineBackdrop=n),this.postCache.clear(),this.draw()}setOutlineBackdrop(e){this.outlineBackdrop!==e&&(this.outlineBackdrop=e,this.outlinePreset==="auto"&&(this.postCache.clear(),this.draw()))}setGearTweak(e,n){let r=this.gearTweaks[e]||{dx:0,dy:0,layer:null};this.gearTweaks[e]={dx:typeof n.dx=="number"&&Number.isFinite(n.dx)?Math.round(n.dx):r.dx,dy:typeof n.dy=="number"&&Number.isFinite(n.dy)?Math.round(n.dy):r.dy,layer:n.layer!==void 0?n.layer:r.layer},this.refreshFrames(!0)}resetGearTweak(e){delete this.gearTweaks[e],this.refreshFrames(!0)}clearGearTweaks(){this.gearTweaks={},this.refreshFrames(!0)}setComparingOriginal(e){let n=!!e;this.comparingOriginal!==n&&(this.comparingOriginal=n,this.refreshFrames(!0))}setHairLayerVisibility(e,n){this.hairVisibility[e]=!!n,this.refreshFrames(!0)}setVfxOverlay(e){this.vfxOverlay=e&&e.vfxId?{...e}:null,this.refreshFrames(!0)}setVfxOverlayFrame(e){this.vfxOverlayFrame=typeof e=="number"&&Number.isFinite(e)?Math.floor(e):null,this.vfxOverlay&&this.refreshFrames(!0)}getInspectPoints(){return this.rig?Ft(this.rig,{actionName:this.actionName,directionName:this.directionKey,frameIndex:this.currentFrameIndex(),weaponId:this.weaponId,hatId:this.hatId,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,gearTweaks:this.comparingOriginal?null:this.gearTweaks}):[]}exportSpriteStrip(e=1){let n=this.comparingOriginal?null:fe(this.outlinePreset,this.outlineBackdrop);return Ve(this.frames,{scale:e,outlineHex:n,flipped:this.flipped,createCanvas:this.createCanvas})}exportSpriteStripDataUrl(e=1){let n=this.comparingOriginal?null:fe(this.outlinePreset,this.outlineBackdrop);return At(this.frames,{scale:e,outlineHex:n,flipped:this.flipped,createCanvas:this.createCanvas})}setFlip(e){this.flipped=!!e,this.draw()}toggleFlip(){return this.flipped=!this.flipped,this.draw(),this.flipped}refreshFrames(e=!1){e||(this.elapsed=0,this.lastTs=0),this.postCache.clear(),this.applyFrames(),this.draw()}currentCacheKey(){let e=this.comparingOriginal?"orig":JSON.stringify(this.gearTweaks),n=JSON.stringify(this.hairVisibility),r=this.vfxOverlay?`${this.vfxOverlay.vfxId}:${this.vfxOverlay.socket||""}:${this.vfxOverlay.layer||""}:${this.vfxOverlay.triggerFrame||0}:${this.vfxOverlay.dx||0}:${this.vfxOverlay.dy||0}:${this.vfxOverlayFrame??""}`:"-";return[this.actionName,this.directionKey||"-",this.lut,this.requestedOutfit||"-",this.showWeapon?`w:${this.weaponId||"*"}`:"-",this.showHeadgear?`h:${this.hatId||"*"}`:"-",this.showVfx?"v":"-",e,n,r].join("|")}applyFrames(){if(!this.rig||!this.actionName)return;let e=this.currentCacheKey(),n=this.cache.get(e);if(!n){this.cache.size>24&&this.cache.clear();let r=ae(this.rig,{actionName:this.actionName,directionName:this.directionKey,outfitName:this.requestedOutfit,lutName:this.lut,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,showVfx:this.showVfx,vfxBank:this.vfxBank,weaponId:this.weaponId,hatId:this.hatId,gearTweaks:this.comparingOriginal?null:this.gearTweaks,hairVisibility:this.hairVisibility,vfxOverlay:this.vfxOverlay,vfxOverlayFrame:this.vfxOverlayFrame}),i=Nt(r,this.createCanvas);n={plan:r,frames:i},this.cache.set(e,n)}this.plan=n.plan,this.frames=n.frames,this.frameDuration=n.plan.frameDuration,this.loop=n.plan.loop,this.frameW=n.plan.frameW,this.frameH=n.plan.frameH,n.plan.directionKey&&n.plan.directionKey!==this.directionKey&&(this.directionKey=n.plan.directionKey)}currentFrameIndex(){return Pt(this.elapsed,this.frameDuration,this.frames.length,this.effectiveLoop())}postFrame(e,n,r,i){let a=`${e}|${this.currentCacheKey()}|${n}|${i}`,o=this.postCache.get(a);if(o)return o;this.postCache.size>48&&this.postCache.clear();let s=e==="outline"?$e(r,i,this.createCanvas):Mt(r,i,this.createCanvas);return this.postCache.set(a,s),s}draw(){if(this.frames.length===0)return;let e=this.frames.length,n=Math.max(0,Math.min(e-1,this.currentFrameIndex())),r=this.frames[n],i=this.comparingOriginal?null:fe(this.outlinePreset,this.outlineBackdrop),a=i?this.postFrame("outline",n,r,i):r,o=Ht(this.viewportW,this.viewportH,this.offsetY,this.scale,this.frameW,this.frameH);(this.canvas.width!==o.canvasW||this.canvas.height!==o.canvasH)&&(this.canvas.width=o.canvasW,this.canvas.height=o.canvasH),this.ctx.imageSmoothingEnabled=!1,this.ctx.clearRect(0,0,o.canvasW,o.canvasH);let s=this.flipped&&typeof this.ctx.save=="function"&&typeof this.ctx.translate=="function"&&typeof this.ctx.scale=="function"&&typeof this.ctx.restore=="function";s&&(this.ctx.save(),this.ctx.translate(o.canvasW,0),this.ctx.scale(-1,1));let c=typeof this.ctx.globalAlpha=="number";if(this.onionSkin&&e>1){let l=(n-1+e)%e,u=(n+1)%e,f=this.postFrame("prev",l,this.frames[l],this.onionPrevColor),p=this.postFrame("next",u,this.frames[u],this.onionNextColor);c&&(this.ctx.globalAlpha=.34),this.ctx.drawImage(f,o.drawX,o.drawY,o.drawW,o.drawH),c&&(this.ctx.globalAlpha=.28),this.ctx.drawImage(p,o.drawX,o.drawY,o.drawW,o.drawH),c&&(this.ctx.globalAlpha=1)}this.ctx.drawImage(a,o.drawX,o.drawY,o.drawW,o.drawH),s&&this.ctx.restore(),this.onFrame&&this.onFrame(n,e)}play(){if(!this.playing){let e=this.frames.length;!this.effectiveLoop()&&this.elapsed>=this.frameDuration*Math.max(0,e-1)&&(this.elapsed=0),this.lastTs=0}return this.playing=!0,this.startLoop(),!0}pause(){return this.playing=!1,!1}toggle(){return this.playing?this.pause():this.play()}stepFrame(e=1){this.playing=!1;let n=this.frames.length;if(n===0)return;let i=((this.currentFrameIndex()+e)%n+n)%n;this.elapsed=i*this.frameDuration,this.lastTs=0,this.draw()}seekFrame(e,n=!1){n||(this.playing=!1);let r=this.frames.length;if(r===0)return;let i=Math.max(0,Math.min(r-1,Math.floor(e)));this.elapsed=i*this.frameDuration,this.lastTs=0,this.draw()}setFrameIndex(e,n=!1){this.seekFrame(e,n)}startLoop(){this.raf||!this.rig||typeof requestAnimationFrame=="function"&&(this.raf=requestAnimationFrame(e=>this.tick(e)))}tick(e){this.raf=0,this.lastTs===0&&(this.lastTs=e);let n=Math.min(250,Math.max(0,e-this.lastTs));if(this.lastTs=e,this.playing&&this.frames.length>0){let r=this.currentFrameIndex(),i=Et(this.elapsed,n*this.playbackSpeed,this.frameDuration,this.frames.length,this.effectiveLoop(),this.playing);this.elapsed=i.elapsed,this.playing=i.playing,(this.currentFrameIndex()!==r||!this.playing)&&this.draw()}this.rig&&this.playing&&(this.raf=requestAnimationFrame(r=>this.tick(r)))}stop(){this.raf&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(this.raf),this.raf=0}};function v(t){return t!==null&&typeof t=="object"&&!Array.isArray(t)}var Bt="2026-01-26",xe="ui/message",be="ui/notifications/host-context-changed",Gt="com.google.antigravity/resources";function q(t){return{role:"user",content:[{type:"text",text:String(t)}]}}function S(t,e=64){let n=String(t??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim();return n.length>e?n.slice(0,Math.max(1,e-3))+"...":n}function je(t,e){if(!v(t))return!1;let n=t.message;return v(n)&&e!=="global"}function _t(t){if(!v(t))return!1;let e=t[Gt];return v(e)&&!!e.write}var ye=class{constructor(e={}){d(this,"pending",new Map);d(this,"handlers",new Map);d(this,"win");d(this,"postFn");d(this,"timeoutMs");d(this,"setTimer");d(this,"clearTimer");d(this,"seq",0);d(this,"closed",!1);d(this,"hostCapabilities",{});d(this,"hostContext",{});d(this,"hostWritable",!1);d(this,"onMessageBound");this.win=e.window!==void 0?e.window:typeof window<"u"?window:null,this.postFn=e.postMessage,this.timeoutMs=typeof e.timeoutMs=="number"&&e.timeoutMs>0?e.timeoutMs:15e3;let n=typeof setTimeout=="function"?setTimeout:void 0,r=typeof clearTimeout=="function"?clearTimeout:void 0;this.setTimer=e.setTimer||(n?(a,o)=>n(a,o):()=>{});let i=r?a=>r(a):()=>{};this.clearTimer=e.clearTimer||i,this.onMessageBound=a=>this.handleIncoming(a&&a.data),this.win&&typeof this.win.addEventListener=="function"&&this.win.addEventListener("message",this.onMessageBound)}post(e){if(this.postFn){this.postFn(e);return}this.win?.parent&&typeof this.win.parent.postMessage=="function"&&this.win.parent.postMessage(e,"*")}handleIncoming(e){if(!v(e)||e.jsonrpc!=="2.0")return;let n=typeof e.id=="string"||typeof e.id=="number"||e.id===null?e.id:void 0;if(n!=null&&this.pending.has(n)){let r=this.pending.get(n);this.pending.delete(n),r.timer!==void 0&&this.clearTimer(r.timer),v(e.error)?r.reject(new Error(String(e.error.message||"Host error"))):r.resolve(e.result);return}if(typeof e.method=="string"&&e.method.length>0){let r=v(e.params)?e.params:{};e.method===be&&this.adoptHostContext(r);let i=e.method===be?{...this.hostContext}:r,a=this.handlers.get(e.method);if(a)for(let s of[...a])s(i);let o=this.handlers.get("*");if(o)for(let s of[...o])s({method:e.method,params:i})}}adoptHostContext(e){this.hostContext={...this.hostContext,...e},typeof e.theme=="string"&&typeof document<"u"&&document.documentElement&&(document.documentElement.dataset.theme=e.theme),this.hostWritable=_t(this.hostContext)}request(e,n,r){if(this.closed)return Promise.reject(new Error("Bridge is closed"));let i=++this.seq;return new Promise((a,o)=>{let s=typeof r=="number"&&r>0?r:this.timeoutMs,c=this.setTimer(()=>{this.pending.has(i)&&(this.pending.delete(i),o(new Error(`Host request timed out: ${e}`)))},s);this.pending.set(i,{resolve:u=>a(u),reject:o,timer:c});let l={jsonrpc:"2.0",id:i,method:e};n!==void 0&&(l.params=n),this.post(l)})}notify(e,n){if(this.closed)return;let r={jsonrpc:"2.0",method:e};n!==void 0&&(r.params=n),this.post(r)}on(e,n){let r=this.handlers.get(e);return r||(r=new Set,this.handlers.set(e,r)),r.add(n),()=>{r.delete(n)}}onHostContextChanged(e){return this.on(be,n=>e(n))}async initialize(e,n,r){let i=await this.request("ui/initialize",{protocolVersion:Bt,appInfo:{name:e,version:n},appCapabilities:{availableDisplayModes:r||["inline","fullscreen","pip"]}}),a=v(i)?i:{};return v(a.hostCapabilities)&&(this.hostCapabilities=a.hostCapabilities),v(a.hostContext)&&this.adoptHostContext(a.hostContext),this.notify("ui/notifications/initialized",{}),i}sendMessage(e){return this.request(xe,q(e))}sendSizeChanged(e,n){this.notify("ui/notifications/size-changed",{width:Math.max(1,Math.ceil(e)||360),height:Math.max(1,Math.ceil(n)||240)})}pendingCount(){return this.pending.size}close(){if(!this.closed){this.closed=!0,this.win&&typeof this.win.removeEventListener=="function"&&this.win.removeEventListener("message",this.onMessageBound);for(let[,e]of this.pending)e.timer!==void 0&&this.clearTimer(e.timer),e.reject(new Error("Bridge closed"));this.pending.clear(),this.handlers.clear()}}};function ze(t){return new ye(t)}var Ye="en-US";function oe(t,e){let n=e!==void 0?e:typeof navigator<"u"?navigator:void 0,r=[t];n&&(Array.isArray(n.languages)&&n.languages.length>0&&r.push(n.languages[0]),r.push(n.language));for(let i of r){if(typeof i!="string")continue;let a=i.trim();if(a)return/^zh/i.test(a)?"zh-CN":"en-US"}return Ye}function Ue(t,e){let n=v(t)?t:{};return oe(n.locale,e)}var Xe={useInProject:"Use in Project",refine:"Refine…",getCode:"Get Code",details:"Details",send:"Send",cancel:"Cancel",copy:"Copy",copied:"Copied",close:"Close",play:"Play",pause:"Pause",prevFrame:"Previous frame",nextFrame:"Next frame",flip:"Flip horizontal",zoomOut:"Zoom out",zoomIn:"Zoom in",zoomAuto:"Auto fit",backdrop:"Backdrop",bdDarkroom:"Darkroom backdrop",bdPaper:"Warm paper backdrop",bdAlpha:"Alpha grid backdrop",motion:"Motion",direction:"Direction",palette:"Palette",outfit:"Outfit",baseOutfit:"Base body",layers:"Layers",weapon:"Weapon",headgear:"Headgear",vfx:"VFX",vfxHintOn:"VFX overlay enabled",vfxHintIdle:"Visible on run, skid, roll, exhaust, attack, cast",fullHeadHint:"Full-head outfit covers standard headgear slot",frameOf:"Frame {i} / {n}",defaultOutfitClean:"Matches saved default outfit",dirtyOutfitLabel:"Unsaved default outfit change",baseBodyCannotSave:"Base body cannot be saved as default",readOnlySaveHint:"Host is read-only — cannot save",timelineLabel:"Frame timeline",frameLabel:"Frame {n}",saveDefaultOutfit:"Save as Default Outfit",saving:"Saving…",savedDefaultOutfit:"Saved as default outfit",saveOverrides:"Save",savedOverrides:"Saved overrides",saveReadOnlyBuiltin:"Built-in demo is read-only",saveConflict:"File changed on disk — reload first",conflictTitle:"File changed on disk since you opened it.",reloadFile:"Reload File",conflictReloaded:"Reloaded latest file from disk",emptyTitle:"No project characters yet",emptyDesc:"Ask the agent to generate a character, or browse a Starter Demo to test playback right away.",emptyCta:"Open Starter Demo",refinePlaceholder:"Describe what to adjust…",chipSilhouette:"Silhouette",chipMotion:"Motion",chipColors:"Colors",chipOutfit:"Outfit",catLocomotion:"Locomotion",catCombat:"Combat",catDefense:"Defense",catReaction:"Reaction",catOther:"Other",palOriginal:"Original",palEmber:"Ember",palFrost:"Frost",palForest:"Forest",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"Relative path from workspace",builtinCodeNote:"Built-in demo (not a workspace file)",specTitle:"Specs",specId:"ID",specPipeline:"Pipeline",pipelineModular:"Zero-AIGC Modular 64×64",pipelineNb3:"PXS-Rig (AIGC-Native / Starter)",specProfile:"Profile",specCell:"Cell",specViewport:"Viewport",specActions:"Actions",specOutfits:"Outfits",specFrameDuration:"Frame Duration",specSchema:"Format",specSize:"File Size",specPath:"Path",shortcutsTitle:"Shortcuts",kbSpace:"Play / Pause",kbArrows:"Step frames",kbFlip:"Flip",kbBg:"Backdrop",kbEsc:"Close panel",kbEnter:"Send note",yourProject:"Your Project",starterDemos:"Starter Demos",refresh:"Refresh list",switchChar:"Switch character",switchAction:"Switch motion",projectRigs:"Project Rigs",library:"Library",open1to1:"Inspect 1:1",openInWorkbench:"Playtest in Workbench",backToHub:"← Global Hub",modularRefBadge:"Zero-AIGC Modular 64",modularGroupLabel:"Zero-AIGC Modular 64×64",hubTitle:"PXS Global Hub",hubSubtitle:"Cross-project shared assets & skills · no workspace needed",secPipelines:"Two Creation Pipelines · One PXS-Rig Protocol",secPipelinesDesc:"Both pipelines emit identical .pxsrig bundles for Studio and runtime",secModular:"Zero-AIGC 64×64 Modular Recipes",secModularDesc:"Compiled live · 11 listed → 13 compiled actions · zero AIGC calls",secSkills:"Skills Quick Start",secSkillsDesc:"One-click starter prompts to paste into chat",copyPrompt:"Copy Prompt",secVfx:"Shared VFX Library",secVfxDesc:"19 public pxs-vfx assets · animated grid",vfxFilterAll:"All",vfxFilterLoop:"Loop",vfxFilterOnce:"Once",vfxFilterCombat:"Combat",vfxFilterMove:"Move & Env",secProfiles:"AIGC-Native Starter Templates",secProfilesDesc:"8 built-in specs · loaded on demand",starterRefBadge:"Starter reference",starterCliLabel:"CLI command",copyCliCmd:"Copy CLI Command",secRef:"Shared Reference",secActions:"Action Categories (14)",secPalettes:"Shared Palettes (4)",vfxLoop:"Loop",vfxOnce:"One-shot",vfxFrames:"{n} frames",vfxDuration:"{ms} ms/frame",vfxCopyId:"Copy VFX ID",vfxCopyBind:"Copy Binding JSON",appearance:"Appearance",appearanceCollapse:"Collapse appearance panel",appearanceExpand:"Expand appearance panel",speed:"Playback speed",loopToggle:"Loop playback",scrubTimeline:"Scrub frame timeline",railVfx:"Shared VFX Library",railTweak:"Socket & Layer Tweak",railOnion:"Onion Skin",railInspect:"Inspect Overlay",railExport:"Export PNG & GIF",vfxDrawerEmpty:"Select a VFX card to overlay it live on the character.",vfxSocket:"Socket",vfxLayer:"Layer",vfxTriggerFrame:"Trigger frame",vfxClear:"Clear Overlay",vfxSendBind:"Send Binding JSON",tweakTargetGear:"Target gear",tweakDragHint:"Drag on canvas or use Arrow keys (±1px / Shift ±5px)",tweakLayer:"Layer",layerBack:"Back",layerFront:"Front",tweakOutline:"1px Outline",outlineNone:"None",outlineAuto:"Auto",outlineCharcoal:"Charcoal",outlineUmber:"Umber",outlineChalk:"Chalk",hairLayersTitle:"Hair Layers",hairLayersEmpty:"No separate hairLayers in this rig.",hairBack:"Back hair",hairBangs:"Bangs",hairTop:"Top hair",tweakCompare:"Hold to Compare",tweakComparing:"Showing original",tweakReset:"Reset",tweakCopyDelta:"Copy Delta JSON",tweakSendDelta:"Send Delta JSON",tweakNoGear:"No equipped gear to tweak on this rig.",exportTitle:"Export PNG & GIF",exportFormat:"Format",exportFmtPng:"PNG Strip",exportFmtGif:"Transparent GIF",exportScale:"Export scale",exportDownload:"Download PNG Strip",exportDownloadGif:"Download GIF",inspectBase:"base y={y}",inspectGridHint:"Pixel grid enabled at ≥4×",kbNudge:"Nudge gear ±1px (Tweak open)",kbNudgeFast:"Nudge gear ±5px",copiedItem:"Copied {item}",sentToChat:"Sent to chat",slotAll:"None"},$t={useInProject:"集成到项目",refine:"微调…",getCode:"获取代码",details:"详情",send:"发送",cancel:"取消",copy:"复制",copied:"已复制",close:"关闭",play:"播放",pause:"暂停",prevFrame:"上一帧",nextFrame:"下一帧",flip:"水平翻转",zoomOut:"缩小",zoomIn:"放大",zoomAuto:"自适应",backdrop:"背景",bdDarkroom:"暗房背景",bdPaper:"暖纸草稿背景",bdAlpha:"透明棋盘格",motion:"动作",direction:"方向",palette:"配色",outfit:"装扮",baseOutfit:"基础素体",layers:"图层",weapon:"武器",headgear:"头饰",vfx:"特效",vfxHintOn:"已开启特效叠加",vfxHintIdle:"在奔跑、急停、翻滚、力竭、攻击、施法动作中生效",fullHeadHint:"当前为全头盔装扮，会覆盖常规头饰槽位",frameOf:"帧 {i} / {n}",defaultOutfitClean:"当前与默认装扮一致",dirtyOutfitLabel:"默认装扮尚未保存",baseBodyCannotSave:"基础素体不可设为默认装扮",readOnlySaveHint:"宿主为只读，无法保存",timelineLabel:"帧时间轴",frameLabel:"第 {n} 帧",saveDefaultOutfit:"设为默认装扮",saving:"保存中…",savedDefaultOutfit:"已设为默认装扮",saveOverrides:"保存",savedOverrides:"已保存配置",saveReadOnlyBuiltin:"内置示例只读",saveConflict:"文件已被修改，请先重新加载",conflictTitle:"文件在打开后已被磁盘上的其他修改更新。",reloadFile:"重新加载",conflictReloaded:"已重新加载最新文件",emptyTitle:"当前项目还没有角色",emptyDesc:"可以在对话中让 Agent 生成角色，或先打开内置示例体验播放效果。",emptyCta:"打开内置示例",refinePlaceholder:"输入你想调整的细节…",chipSilhouette:"轮廓",chipMotion:"动作",chipColors:"配色",chipOutfit:"装扮",catLocomotion:"移动",catCombat:"战斗",catDefense:"防御",catReaction:"受击",catOther:"其他",palOriginal:"原色",palEmber:"余烬",palFrost:"霜蓝",palForest:"林绿",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"相对工作区路径",builtinCodeNote:"内置示例（非工作区文件）",specTitle:"技术规格",specId:"标识 ID",specPipeline:"生产管线",pipelineModular:"零 AIGC 模块化 64×64",pipelineNb3:"PXS-Rig（AIGC 原生 / 内置模板）",specProfile:"规格档位",specCell:"单格尺寸",specViewport:"视口尺寸",specActions:"动作数量",specOutfits:"装扮数量",specFrameDuration:"帧间隔",specSchema:"格式版本",specSize:"文件大小",specPath:"文件路径",shortcutsTitle:"键盘快捷键",kbSpace:"播放 / 暂停",kbArrows:"逐帧",kbFlip:"翻转",kbBg:"背景",kbEsc:"关闭浮层",kbEnter:"发送微调",yourProject:"项目角色",starterDemos:"内置示例",refresh:"刷新列表",switchChar:"切换角色",switchAction:"切换动作",projectRigs:"项目角色",library:"角色库",open1to1:"1:1 查看",openInWorkbench:"在工作台试玩",backToHub:"← 返回总控台",modularRefBadge:"零 AIGC 模块化 64",modularGroupLabel:"零 AIGC 模块化 64×64",hubTitle:"PXS 全局工具箱",hubSubtitle:"跨项目共享资产与技能 · 无需打开工作区",secPipelines:"两条创作管线 · 同一 PXS-Rig 协议",secPipelinesDesc:"两条管线输出完全相同的 .pxsrig 包，共用同一 Studio 与运行时",secModular:"零 AIGC 64×64 模块化配方",secModularDesc:"实时编译 · 配方 11 项 → 编译 13 动作 · 零 AIGC 调用",secSkills:"技能速查",secSkillsDesc:"一键复制起手 Prompt 粘贴至对话",copyPrompt:"复制 Prompt",secVfx:"公共特效库",secVfxDesc:"19 个公共特效 · 实时动画预览",vfxFilterAll:"全部",vfxFilterLoop:"循环",vfxFilterOnce:"单次",vfxFilterCombat:"战斗斩击",vfxFilterMove:"移动与环境",secProfiles:"AIGC 原生内置模板",secProfilesDesc:"8 套内置规格 · 按需加载",starterRefBadge:"选型参考模板",starterCliLabel:"CLI 命令",copyCliCmd:"复制 CLI 命令",secRef:"共享参考",secActions:"动作分类 (14)",secPalettes:"共享配色 (4)",vfxLoop:"循环",vfxOnce:"单次",vfxFrames:"{n} 帧",vfxDuration:"{ms} ms/帧",vfxCopyId:"复制 ID",vfxCopyBind:"复制绑定 JSON",appearance:"外观",appearanceCollapse:"收起外观面板",appearanceExpand:"展开外观面板",speed:"播放倍速",loopToggle:"循环播放",scrubTimeline:"拖拽搓帧时间轴",railVfx:"公共特效库",railTweak:"组件微调",railOnion:"洋葱皮",railInspect:"审片辅助",railExport:"导出 PNG 与透明 GIF",vfxDrawerEmpty:"点击任意特效卡片即可实时试挂到当前角色。",vfxSocket:"挂点",vfxLayer:"层级",vfxTriggerFrame:"触发帧",vfxClear:"清除试挂",vfxSendBind:"发送绑定 JSON",tweakTargetGear:"目标组件",tweakDragHint:"画布直接拖拽，或方向键微调（±1px / Shift ±5px）",tweakLayer:"前后层级",layerBack:"后层",layerFront:"前层",tweakOutline:"1px 外描边",outlineNone:"无",outlineAuto:"自适应深色",outlineCharcoal:"炭黑",outlineUmber:"深褐",outlineChalk:"浅粉笔色",hairLayersTitle:"头发三层显隐",hairLayersEmpty:"当前角色无独立 hairLayers。",hairBack:"后发",hairBangs:"刘海",hairTop:"头顶",tweakCompare:"按住对比原态",tweakComparing:"正在显示原态",tweakReset:"复位",tweakCopyDelta:"复制 Delta JSON",tweakSendDelta:"发送 Delta JSON",tweakNoGear:"当前未佩戴可微调组件。",exportTitle:"导出 PNG 与透明 GIF",exportFormat:"格式",exportFmtPng:"PNG 条带",exportFmtGif:"透明 GIF",exportScale:"导出倍率",exportDownload:"下载 PNG 条带",exportDownloadGif:"下载透明 GIF",inspectBase:"基准 y={y}",inspectGridHint:"≥4× 缩放自动开启像素网格",kbNudge:"微调挂点 ±1px（微调抽屉打开时）",kbNudgeFast:"微调挂点 ±5px",copiedItem:"已复制 {item}",sentToChat:"已发送至对话",slotAll:"无"},Ke={"en-US":Xe,"zh-CN":$t};function L(t,e,n){let r=Ke[t]||Ke[Ye],i=Xe,a=r[e]??i[e]??e;if(n)for(let o of Object.keys(n))a=a.split(`{${o}}`).join(String(n[o]));return a}var Vt={idle:{en:"Idle",zh:"待机"},walk:{en:"Walk",zh:"行走"},run:{en:"Run",zh:"奔跑"},walk_exhausted:{en:"Exhausted Walk",zh:"力竭慢走"},skid:{en:"Skid",zh:"急停"},jump:{en:"Jump",zh:"跳跃"},fall:{en:"Fall",zh:"下落"},roll:{en:"Roll",zh:"翻滚"},guard:{en:"Guard",zh:"防御"},parry_recoil:{en:"Parry Recoil",zh:"格挡后仰"},hit:{en:"Hit",zh:"受击"},death:{en:"KO",zh:"倒下"},attack_unarmed:{en:"Unarmed Strike",zh:"空手攻击"},cast:{en:"Cast",zh:"施法"}};function Y(t,e){let n=Vt[t];return n?e==="zh-CN"?n.zh:n.en:String(t).replace(/_/g," ").replace(/\\b\\w/g,r=>r.toUpperCase())}function ve(t){return t.replace(/(?:\\.pxsrig|\\.rig\\.json|\\.json)$/i,"").replace(/[_-]+/g," ").replace(/\\b\\w/g,e=>e.toUpperCase()).replace(/\\s+/g," ").trim()}function Wt(t,e){return e.includes(t)||/\\.(?:pxsrig|rig\\.json|json)$/i.test(t)?!0:/^[^\\s/]+(?:_[^\\s/]+)+$/.test(t)}function Je(t){let e=l=>String(l??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim(),n=e(t.source&&t.source.label),r=e(t.entryLabel),i=e(t.rigId)||e(t.source&&t.source.id),a=e(t.source&&t.source.path),o=e(t.entryPath),s=a||o||e(t.path),c=[i,a,o].filter(l=>l.length>0);for(let l of[n,r])if(l&&!Wt(l,c))return l;if(s){let l=s.split(/[\\\\/]/).filter(Boolean),u=l[l.length-1]||s;if(/^rig\\.json$/i.test(u)){let p=l.length>=2?l[l.length-2]:"",m=p&&p!=="."&&p!==".."?ve(p):"";if(m)return m}let f=ve(u);if(f)return f}if(i){let l=ve(i);if(l)return l}return t.fallback||"PXS Rig"}function qe(t={}){let e=t.navigatorLike,n=t.locale??(t.hostContext!==void 0?Ue(t.hostContext,e):oe(void 0,e)),r=new Set,i={get locale(){return n},t(a,o){return L(n,a,o)},setLocale(a){if(a!=="zh-CN"&&a!=="en-US")return;let o=n!==a;if(n=a,typeof document<"u"&&document.documentElement&&(document.documentElement.lang=a,document.documentElement.dataset.locale=a),o)for(let s of[...r])s(n,i.t)},applyHostContext(a,o){let s=Ue(a,o!==void 0?o:e);return i.setLocale(s),n},subscribe(a){return r.add(a),()=>r.delete(a)},applyToDom(a){let o=a??(typeof document<"u"?document:void 0);if(!o||typeof o.querySelectorAll!="function")return;let s=(c,l,u)=>{let f=o.querySelectorAll(c);for(let p=0;p<f.length;p++){let m=f[p];if(typeof m.getAttribute=="function"&&m.getAttribute("translate")==="no")continue;let h=m.getAttribute(l);if(!h)continue;let x=L(n,h);u==="text"?m.textContent=x:l==="data-i18n-placeholder"?m.setAttribute("placeholder",x):l==="data-i18n-title"?m.setAttribute("title",x):l==="data-i18n-aria"&&m.setAttribute("aria-label",x)}};s("[data-i18n]","data-i18n","text"),s("[data-i18n-placeholder]","data-i18n-placeholder","attr"),s("[data-i18n-title]","data-i18n-title","attr"),s("[data-i18n-aria]","data-i18n-aria","attr"),typeof document<"u"&&document.documentElement&&(document.documentElement.lang=n,document.documentElement.dataset.locale=n)}};return i}var we=["darkroom","paper","alpha"];function Ze(t){return t==="darkroom"||t==="paper"||t==="alpha"}function se(t){return t==="light"?"paper":"darkroom"}function jt(t){let e=we.indexOf(t);return we[(e+1)%we.length]}function Qe(t={}){let e=t.theme||"dark",n=t.material||se(e),r=t.material!==void 0;return{get material(){return n},get theme(){return e},get pinned(){return r},setTheme(i){return e=i,r||(n=se(e)),n},setMaterial(i){return Ze(i)&&(n=i,r=!0),n},cycle(){return this.setMaterial(jt(n))}}}function et(t,e={}){let n=J(t);try{let i=ae(t,{actionName:e.actionName??void 0,directionName:e.directionName??void 0,outfitName:e.outfitName??void 0,lutName:e.lutName??void 0}).frames[0],a=-1;if(i){let o=i.layers.filter(c=>c.kind==="outfit"||c.kind==="base"),s=o.length>0?o:i.layers;for(let c of s){let l=typeof c.y=="number"?c.y:0;for(let u=0;u<c.height;u++)for(let f=0;f<c.width;f++){let p=c.indices[u*c.width+f];if(p===c.transparentIndex||p>=c.palette.length)continue;let m=u+l;m>a&&(a=m)}}}if(a>=0&&n.viewportH>0){let o=n.offsetY+a+1;return{footPct:Math.max(40,Math.min(98,o/n.viewportH*100)),footY:o,maxPixelY:a,viewportH:n.viewportH}}}catch{}return{footPct:88,footY:Math.round(n.viewportH*.88),maxPixelY:-1,viewportH:n.viewportH}}function tt(t,e,n){!t||!Ze(e)||(t.dataset&&(t.dataset.backdrop=e),typeof t.setAttribute=="function"&&t.setAttribute("data-backdrop",e),t.classList&&typeof t.classList.add=="function"&&t.classList.add("pxs-stage"),n&&t.style&&typeof t.style.setProperty=="function"&&t.style.setProperty("--pxs-ground-top",`${n.footPct.toFixed(2)}%`))}var ke=["locomotion","combat","defense","reaction","other"],zt={idle:"locomotion",walk:"locomotion",run:"locomotion",walk_exhausted:"locomotion",skid:"locomotion",jump:"locomotion",fall:"locomotion",roll:"locomotion",guard:"defense",parry_recoil:"defense",hit:"reaction",death:"reaction",attack_unarmed:"combat",cast:"combat"},nt={locomotion:"catLocomotion",combat:"catCombat",defense:"catDefense",reaction:"catReaction",other:"catOther"};function rt(t,e){let n=t?.actions?.[e];return!!(n?.taxonomy&&Array.isArray(n.taxonomy.vfxRefs)&&n.taxonomy.vfxRefs.length>0)}function Ut(t,e){let n=zt[e];if(n)return n;let r=t?.actions?.[e]?.taxonomy,i=v(r)&&typeof r.category=="string"?r.category:void 0;return i&&ke.includes(i)&&ke.includes(i)?i:"other"}function Kt(t,e,n="en-US"){let r=v(t)?t:null,i=Array.isArray(t)?t.filter(s=>typeof s=="string"):K(r),a=new Map;for(let s of i){let c=Ut(r,s),l=a.get(c)||[];l.push(s),a.set(c,l)}let o=[];for(let s of ke){let c=a.get(s);!c||c.length===0||o.push({id:s,label:L(n,nt[s]),labelKey:nt[s],items:c.map(l=>({id:l,label:Y(l,n),selected:l===e,hasVfx:r?rt(r,l):!1}))})}return o}function it(t,e={}){let n=e.locale||"en-US",r=K(t);if(r.length===0)return{kind:"hidden",visible:!1};let i=e.actionName&&r.includes(e.actionName)?e.actionName:r.includes("idle")?"idle":r[0];return r.length===1?{kind:"static",visible:!0,action:r[0],label:Y(r[0],n)}:r.length>6?{kind:"menu",visible:!0,grouped:!0,groups:Kt(t,i,n)}:{kind:"menu",visible:!0,grouped:!1,groups:[{id:"all",label:L(n,"motion"),labelKey:"motion",items:r.map(a=>({id:a,label:Y(a,n),selected:a===i,hasVfx:t?rt(t,a):!1}))}]}}var Yt=[{id:"html",labelKey:"tabHtml"},{id:"js",labelKey:"tabJs"},{id:"react",labelKey:"tabReact"}];function at(t){let e="";for(let n=0;n<t.length;n++){let r=t.charCodeAt(n);r>=32&&r!==127&&(e+=t[n])}return e}function Ce(t){let n=at(t).split("\\\\").join("/").split("/").filter(Boolean);return n.length>0?n[n.length-1]:""}function Xt(t){return at(t).trim().split("\\\\").join("/").split("/").filter(r=>r.length>0&&r!=="."&&r!=="..").join("/")}function Ie(t={}){let e=t.source&&t.source.kind==="path"?t.source.path||t.source.id:t.source?.path,n=t.path||e;return n&&n.trim()||t.fileName||(v(t.file)&&typeof t.file.name=="string"?t.file.name:"")?!1:!!(t.source&&t.source.kind==="builtin")}function Jt(t={}){let e=t.source&&t.source.kind==="path"?t.source.path||t.source.id:t.source?.path,n=t.path||e;if(n&&n.trim()){let o=Xt(n);if(o)return`./${o}`}let r=t.fileName||"";if(!r&&v(t.file)&&typeof t.file.name=="string"&&(r=t.file.name),r){let o=Ce(r);if(o)return`./${o}`}let i=t.rigId||t.source?.id||"rig",a=Ce(i)||"rig";return`./${/\\.(pxsrig|json)$/i.test(a)?a:`${a}.pxsrig`}`}function Re(t={}){return Ie(t)?`builtin:${S(Ce(t.rigId||t.source?.id||"rig"),64)||"rig"}`:Jt(t)}function Se(t){let e=Re(t),n=S(t.id||t.rig?.id||"rig",64)||"rig",r=S(t.action||"idle",64)||"idle",i=t.direction&&S(t.direction,16)||"S",a=S(t.palette||M,64)||M,o=t.outfit&&S(t.outfit,64)||"none",s=Number(t.scale),c=Number.isFinite(s)&&s>0?s:4,l=We({id:n,action:r,direction:i,palette:a,outfit:o,scale:c,src:e}),u=["import { definePxsRig } from \'pxs-gen/render-canvas2d\';","","definePxsRig();","","export function CharacterPreview() {","  return (","    <pxs-rig",`      src=${JSON.stringify(e)}`,`      action=${JSON.stringify(r)}`,...t.direction?[`      direction=${JSON.stringify(i)}`]:[],`      palette=${JSON.stringify(a)}`,`      outfit=${JSON.stringify(o)}`,`      scale={${c}}`,"    />","  );","}"].join(`\n`);return{html:l.html,js:l.js,react:u,src:e}}function ot(t={}){let e=!1,n="html";return{get isOpen(){return e},get activeTab(){return n},openDrawer(){e=!0},close(){e=!1},toggle(){return e=!e,e},setTab(r){(r==="html"||r==="js"||r==="react")&&(n=r)},tabs(r="en-US"){return Yt.map(i=>({id:i.id,label:L(r,i.labelKey),active:i.id===n}))},snippets(r){return Se(r)},activeSnippet(r){return Se(r)[n]},async copy(r){let i=Se(r)[n],a=t.writeText||(typeof navigator<"u"&&navigator.clipboard?o=>navigator.clipboard.writeText(o):null);if(!a)throw new Error("Clipboard access is blocked by the host");return await a(i),i}}}var Oe=[{id:"silhouette",labelKey:"chipSilhouette",tag:"Silhouette"},{id:"motion",labelKey:"chipMotion",tag:"Motion"},{id:"colors",labelKey:"chipColors",tag:"Colors"},{id:"outfit",labelKey:"chipOutfit",tag:"Outfit"}];function lt(t){return Oe.some(e=>e.id===t)}function st(t,e,n={}){let r=qt(String(t||"")).trim();if(!r)return null;let i=S(n.fileName||n.rigLabel||n.rigId||"character",80)||"character",a=e&&lt(e)?Oe.find(l=>l.id===e):void 0,o=a?`[${a.tag}] `:"",s=[];n.action&&s.push(`action=${S(n.action,64)}`),n.direction&&s.push(`dir=${S(n.direction,16)}`),n.palette&&s.push(`palette=${S(n.palette,64)}`),n.outfit&&s.push(`outfit=${S(n.outfit,64)}`);let c=s.length>0?` (${s.join(", ")})`:"";return`Refine ${i}${c}: ${o}${r}`}function qt(t){let e="";for(let n=0;n<t.length;n++){let r=t.charCodeAt(n);(r>=32&&r!==127||r===10)&&(e+=t[n])}return e}function ct(t={}){let e=!1,n="",r=null,i=()=>{t.onStateChange&&t.onStateChange()};return{get isOpen(){return e},get text(){return n},get tag(){return r},open(){e=!0,i()},close(){e=!1,i()},toggle(){return e=!e,i(),e},setText(a){n=String(a??""),i()},selectTag(a){r=a!==null&&lt(a)?a:null,i()},toggleTag(a){return r=r===a?null:a,i(),r},chips(a="en-US"){return Oe.map(o=>({id:o.id,tag:o.tag,selected:r===o.id,label:L(a,o.labelKey)}))},buildMessage(a={}){return st(n,r,a)},async submit(a={}){let o=st(n,r,a);if(!o)return null;let s;if(t.sendMessage)s=await t.sendMessage(o);else if(t.bridge)s=await t.bridge.request(xe,q(o));else throw new Error("Refine composer has no bridge configured");return n="",r=null,e=!1,i(),s}}}function Zt(t){if(!t||typeof t!="object")return!1;if("isContentEditable"in t&&t.isContentEditable)return!0;let e="tagName"in t&&typeof t.tagName=="string"?t.tagName.toUpperCase():"";if(e==="INPUT"||e==="TEXTAREA"||e==="SELECT")return!0;if("getAttribute"in t&&typeof t.getAttribute=="function"){let n=t.getAttribute.call(t,"contenteditable");if(n===""||n==="true"||n==="plaintext-only")return!0}return!1}function ut(t){if(!t||typeof t.key!="string"||t.ctrlKey||t.metaKey||t.altKey)return null;if(t.key==="Escape")return"close";if(Zt(t.target))return null;switch(t.key){case" ":case"Spacebar":return"play-pause";case"ArrowLeft":return"step-prev";case"ArrowRight":return"step-next";case"f":case"F":return"flip";case"b":case"B":return"backdrop";default:return null}}return wt(Qt);})();\nglobalThis.PXSPlayer = PXSStudioUI;\n</script>\n<script>(()=>{"use strict";const r=PXSStudioUI,y="side_chibi_64_mvp",R=346,n={card:document.getElementById("card"),canvas:document.getElementById("canvas"),title:document.getElementById("rig-title"),status:document.getElementById("status"),stage:document.getElementById("stage"),backdropCycle:document.getElementById("backdrop-cycle"),backdropSwatch:document.getElementById("backdrop-swatch"),play:document.getElementById("play"),flip:document.getElementById("flip"),dirCycle:document.getElementById("dir-cycle"),frameLabel:document.getElementById("frame-label"),motionGroup:document.getElementById("motion-group"),actionToggle:document.getElementById("action-toggle"),actionStatic:document.getElementById("action-static"),actionMenu:document.getElementById("action-menu"),refineComposerEl:document.getElementById("refine-composer"),refineInput:document.getElementById("refine-input"),refineSend:document.getElementById("refine-send"),refineClose:document.getElementById("refine-close"),useInProject:document.getElementById("use-in-project"),refineToggle:document.getElementById("refine-toggle"),feedbackStatus:document.getElementById("feedback-status"),scrim:document.getElementById("overlay-scrim"),codeToggle:document.getElementById("code-toggle"),codeDrawerEl:document.getElementById("code-drawer"),codeTabs:{html:document.getElementById("code-tab-html"),js:document.getElementById("code-tab-js"),react:document.getElementById("code-tab-react")},codeClose:document.getElementById("code-close"),codePath:document.getElementById("code-path"),codeSnippet:document.getElementById("code-snippet"),codeStatus:document.getElementById("code-status"),codeCopy:document.getElementById("code-copy")},P=typeof navigator<"u"?navigator:void 0,g=r.createI18n({navigatorLike:P}),c=(e,t)=>g.t(e,t),v=r.createStageModel({theme:"dark"}),u=r.createCodeDrawer(),p=r.createBridge({window});let o=null,A={index:0,count:1};const i={rig:null,source:null,fileName:null,actionName:null,directionKey:null,lut:"original",actionMenuOpen:!1,canMessage:!1,sending:!1,hostCapabilities:{},displayMode:"inline",handshakeDone:!1,pendingArgs:null,pendingResult:null,loadStarted:!1,loaded:!1};function x(){const e=n.card&&typeof n.card.getBoundingClientRect=="function"?n.card.getBoundingClientRect():{width:420,height:R},t=document.documentElement&&typeof document.documentElement.clientHeight=="number"?document.documentElement.clientHeight:0;p.sendSizeChanged(e.width||420,Math.max(e.height||0,t)||R)}let L=0;function m(){L||typeof requestAnimationFrame!="function"||(L=requestAnimationFrame(()=>{L=0,x()}))}function h(e,t){n.status.textContent=e||"",n.status.classList.toggle("error",!!t)}function T(){return o&&o.resolvedOutfit?o.resolvedOutfit():""}function N(){const e=i.rig,t=e&&e.id?r.sanitizeIdentifier(e.id,64):void 0;return{rig:e,id:t,action:i.actionName||"idle",direction:i.directionKey||void 0,palette:i.lut||"original",outfit:T()||void 0,scale:o&&Number.isFinite(Number(o.scale))?o.scale:1,path:i.source&&typeof i.source.path=="string"?i.source.path:void 0,fileName:i.fileName,source:i.source,rigId:t||y}}function W(){const e=i.rig&&i.rig.id?r.sanitizeIdentifier(i.rig.id,80):y;return{rigLabel:r.rigDisplayTitle({source:i.source,path:i.source&&typeof i.source.path=="string"?i.source.path:i.fileName||void 0,rigId:i.rig&&i.rig.id,fallback:e})||e,rigId:e,action:i.actionName||"idle",direction:i.directionKey||void 0,palette:i.lut||"original",outfit:T()||"base"}}function Z(){const e=N(),t=r.sanitizeIdentifier(e.id||e.rigId||y,64)||y,a=r.buildRigSourceRef(e),s=r.sanitizeIdentifier(e.action,64)||"idle",l=e.direction?" direction="+r.sanitizeIdentifier(e.direction,16):"",f=r.sanitizeIdentifier(e.palette,64)||"original",te=r.sanitizeIdentifier(T()||"none",64)||"none",ne=r.clampZoom(Number(e.scale)||1);return"Use in Project: rigId="+t+" path="+a+" action="+s+l+" palette="+f+" outfit="+te+" scale="+ne+\' — embed a <pxs-rig> element with src="\'+a+\'" or call mountRig(canvas, bundle, options) with these settings.\'}function C(){i.canMessage=r.canSendChatMessage(i.hostCapabilities,i.displayMode);const e=!i.canMessage||i.sending;n.useInProject.disabled=e,n.refineToggle.disabled=e,n.refineSend.disabled=e,n.refineInput.disabled=!i.canMessage}function j(e){return p.request("ui/message",r.buildUserMessagePayload(e))}function I(e,t){n.feedbackStatus.textContent=e,n.feedbackStatus.title=e,n.feedbackStatus.classList.toggle("error",!!t)}const D=()=>g.locale==="zh-CN"?"已发送到对话":"Sent to chat.",z=()=>g.locale==="zh-CN"?"发送中…":"Sending…",_=e=>(g.locale==="zh-CN"?"发送失败：":"Failed to send: ")+(e&&e.message?e.message:String(e||"unknown error"));async function $(e){if(!(!i.canMessage||i.sending||!e)){i.sending=!0,C(),I(z(),!1);try{await j(e),I(D(),!1)}catch(t){I(_(t),!0)}finally{i.sending=!1,C(),m()}}}const d=r.createRefineComposer({sendMessage:e=>j(e),onStateChange:()=>{S(),m()}});async function F(){if(!i.canMessage||i.sending)return;d.setText(n.refineInput.value);const e=W();if(!d.buildMessage(e)){n.refineInput.classList.toggle("invalid",!0),typeof n.refineInput.focus=="function"&&n.refineInput.focus();return}n.refineInput.classList.toggle("invalid",!1),i.sending=!0,C(),I(z(),!1);try{await d.submit(e),I(D(),!1)}catch(t){I(_(t),!0)}finally{i.sending=!1,C(),S(),m()}}function E(){if(!o)return;const e=o.playing?c("pause"):c("play");n.play.textContent=e,n.play.setAttribute("aria-label",e),n.flip.setAttribute("aria-pressed",String(!!o.flipped)),n.flip.setAttribute("aria-label",c("flip")),n.flip.title=c("flip");const t=o.directions?o.directions():[],a=t.length>1;if(n.dirCycle.hidden=!a,a){const s=o.directionKey||t[0];n.dirCycle.textContent=s,n.dirCycle.setAttribute("aria-label",c("direction")+" "+s),n.dirCycle.title=c("direction")+": "+s}}function J(e,t){A={index:e,count:t},n.frameLabel.textContent=c("frameOf",{i:e+1,n:t}),o&&(n.play.textContent=o.playing?c("pause"):c("play"))}function k(){const e=i.rig?r.computeShoeSoleBaseline(i.rig,{actionName:i.actionName,directionName:i.directionKey,outfitName:o?o.requestedOutfit:void 0,lutName:i.lut}):void 0;r.applyStageToElement(n.stage,v.material,e);const t=v.material,s=c(t==="paper"?"bdPaper":t==="alpha"?"bdAlpha":"bdDarkroom");n.backdropCycle.setAttribute("data-material",t),n.backdropCycle.setAttribute("aria-label",s),n.backdropCycle.title=s+" (B)",n.backdropSwatch.className="bd-swatch bd-"+t}function H(){const e=r.buildMotionModel(i.rig,{actionName:i.actionName,locale:g.locale});e.kind==="static"?(n.actionToggle.hidden=!0,n.actionStatic.hidden=!1,n.actionStatic.textContent=e.label,i.actionMenuOpen=!1):e.kind==="menu"?(n.actionToggle.hidden=!1,n.actionStatic.hidden=!0,n.actionToggle.textContent=r.actionDisplayName(i.actionName||e.groups[0].items[0].id,g.locale),n.actionToggle.setAttribute("aria-label",c("switchAction")),n.actionToggle.title=c("switchAction")):(n.actionToggle.hidden=!0,n.actionStatic.hidden=!0,i.actionMenuOpen=!1),n.motionGroup.hidden=e.kind==="hidden",M(e)}function M(e){const t=e||r.buildMotionModel(i.rig,{actionName:i.actionName,locale:g.locale}),a=i.actionMenuOpen&&t.kind==="menu";if(n.actionMenu.hidden=!a,n.actionToggle.setAttribute("aria-expanded",String(a)),n.actionMenu.replaceChildren(),!(!a||t.kind!=="menu")){n.actionMenu.setAttribute("aria-label",c("motion"));for(const s of t.groups){if(t.grouped){const l=document.createElement("div");l.className="menu-group-label",l.setAttribute("data-group",s.id),l.textContent=s.label,n.actionMenu.appendChild(l)}for(const l of s.items){const f=document.createElement("button");f.type="button",f.className="menu-item",f.setAttribute("role","option"),f.setAttribute("data-action",l.id),f.setAttribute("aria-selected",String(l.id===i.actionName)),f.textContent=l.label,f.addEventListener("click",()=>{i.actionMenuOpen=!1,U(()=>o.selectAction(l.id))}),n.actionMenu.appendChild(f)}}}}function w(){const e=u.tabs(g.locale);for(const l of e){const f=n.codeTabs[l.id];f&&(f.textContent=l.label,f.setAttribute("aria-selected",String(l.active)))}if(n.codeCopy.textContent=c("copy"),!i.rig)return;const t=N(),a=u.snippets(t),s=r.isBuiltinRigSource(t)?`${c("builtinCodeNote")} · ${a.src}`:a.src;n.codePath.textContent=s,n.codePath.title=s,n.codeSnippet.textContent=a[u.activeTab]}function b(){const e=u.isOpen||i.actionMenuOpen||d.isOpen;n.scrim.hidden=!e,n.codeDrawerEl.hidden=!u.isOpen,n.codeToggle.setAttribute("aria-expanded",String(u.isOpen)),u.isOpen&&w(),m()}function K(){u.close(),i.actionMenuOpen&&(i.actionMenuOpen=!1,M()),b()}function S(){n.refineComposerEl.hidden=!d.isOpen,n.refineToggle.setAttribute("aria-expanded",String(d.isOpen)),n.refineInput.placeholder=c("refinePlaceholder"),n.refineInput.setAttribute("aria-label",c("refinePlaceholder")),n.refineSend.textContent=c("send"),n.refineClose.setAttribute("aria-label",c("close"));for(const e of d.chips(g.locale)){const t=document.getElementById("refine-tag-"+e.id);t&&(t.textContent=e.label,t.setAttribute("aria-pressed",String(e.selected)))}n.refineInput.value!==d.text&&(n.refineInput.value=d.text),n.scrim.hidden=!(u.isOpen||i.actionMenuOpen||d.isOpen)}function B(){document.documentElement.lang=g.locale,n.codeToggle.textContent=c("getCode"),n.codeToggle.setAttribute("aria-label",c("getCode")),n.useInProject.textContent=c("useInProject"),n.refineToggle.textContent=c("refine"),n.canvas.setAttribute("aria-label","PXS-Rig canvas"),n.frameLabel.textContent=c("frameOf",{i:A.index+1,n:A.count}),k(),i.rig&&H(),E(),S(),w(),b()}function q(){o&&(i.actionName=o.actionName,i.directionKey=o.directionKey,i.lut=o.lut)}function U(e){if(o)try{e(),q(),H(),k(),E(),w(),m()}catch(t){h("Error: "+(t&&t.message?t.message:"decode failed"),!0)}}function Q(e){try{const t=r.computeViewport(e),a=Math.floor(380/Math.max(1,t.viewportW)),s=Math.floor(240/Math.max(1,t.viewportH));return r.clampZoom(Math.min(a,s)||1)}catch{return 3}}function V(e,t,a){if(i.rig=e,i.source=t||null,i.fileName=t&&typeof t.fileName=="string"?t.fileName:typeof a=="string"&&a?a:null,i.loaded=!0,i.loadStarted=!0,(e.actions&&typeof e.actions=="object"?Object.keys(e.actions):[]).length===0){h("Error: rig has no actions",!0);return}try{o?o.stop():o=new PXSPlayer.RigPlayer(n.canvas,{maxScale:r.MAX_ZOOM,minScale:1,vfxBank:null,onFrame:J}),o.vfxBank=null,o.setRig(e,{lutName:"original"}),o.setScale(Q(e)),o.showWeapon&&o.setShowWeapon(!1),o.showHeadgear&&o.setShowHeadgear(!1),o.showVfx&&o.setShowVfx(!1)}catch(l){h("Error: "+(l&&l.message?l.message:"decode failed"),!0);return}q(),n.title.textContent=r.rigDisplayTitle({source:t,path:t&&typeof t.path=="string"?t.path:i.fileName||void 0,rigId:e&&e.id,fallback:"PXS Rig"}),n.title.setAttribute("title",n.title.textContent),h("",!1),I("",!1),C(),B(),o.play(),E(),x(),m()}function X(e){if(!e||typeof e!="object")return;(e.theme==="dark"||e.theme==="light")&&(document.documentElement.dataset.theme=e.theme,v.setTheme(e.theme));const t=e.styles,a=t&&t.variables&&typeof t.variables=="object"?t.variables:null;if(a)for(const s of Object.keys(a))s.indexOf("--")===0&&document.documentElement.style.setProperty(s,String(a[s]));typeof e.displayMode=="string"&&(i.displayMode=e.displayMode),g.applyHostContext(e,P),C(),B()}function Y(e){const t=e.arguments&&typeof e.arguments=="object"?e.arguments:{};i.pendingArgs=t,O()}function ee(e){i.pendingResult=e;const t=e.structuredContent&&typeof e.structuredContent=="object"?e.structuredContent:null;if(t){const a=t.file&&typeof t.file=="object"&&typeof t.file.name=="string"?t.file.name:null;if(t.rig&&typeof t.rig=="object"){V(t.rig,t.source||i.source||null,a);return}t.source&&typeof t.source=="object"&&(i.pendingArgs=t.source.kind==="path"&&typeof t.source.path=="string"?{path:t.source.path}:{rigId:typeof t.source.id=="string"?t.source.id:y})}O()}async function O(){if(i.loaded||i.loadStarted||!i.handshakeDone)return;i.loadStarted=!0;let e=i.pendingArgs;if(!e){const t=i.pendingResult&&i.pendingResult.structuredContent?i.pendingResult.structuredContent:null;t&&t.source&&typeof t.source=="object"&&(e=t.source.kind==="path"&&typeof t.source.path=="string"?{path:t.source.path}:{rigId:typeof t.source.id=="string"?t.source.id:y})}e||(e={rigId:y}),h(g.locale==="zh-CN"?"载入中…":"Loading…",!1);try{const t=await p.request("tools/call",{name:"pxs_read_rig",arguments:e});if(!t||t.isError){const l=t&&t.content&&t.content[0]&&typeof t.content[0].text=="string"?t.content[0].text:"pxs_read_rig failed";throw new Error(l)}let a=t.structuredContent&&t.structuredContent.rig?t.structuredContent.rig:null;if(!a&&t.content&&t.content[0]&&typeof t.content[0].text=="string")try{a=JSON.parse(t.content[0].text)}catch{a=null}if(!a||typeof a!="object"||a.schemaVersion!=="pxs-rig-character/1")throw new Error("Invalid rig payload: schemaVersion pxs-rig-character/1 required");const s=t.structuredContent&&t.structuredContent.file&&typeof t.structuredContent.file.name=="string"?t.structuredContent.file.name:null;V(a,t.structuredContent&&t.structuredContent.source?t.structuredContent.source:null,s)}catch(t){i.loadStarted=!1,h("Error: "+(t&&t.message?t.message:"failed to load rig"),!0)}}n.codeToggle.addEventListener("click",()=>{u.toggle(),u.isOpen&&(i.actionMenuOpen=!1,M(),n.codeStatus.textContent=""),b()}),n.codeClose.addEventListener("click",()=>{u.close(),b()}),n.scrim.addEventListener("click",()=>{K(),d.isOpen&&(d.close(),S())});for(const e of["html","js","react"])n.codeTabs[e].addEventListener("click",()=>{u.setTab(e),n.codeStatus.textContent="",w()});n.codeCopy.addEventListener("click",async()=>{if(i.rig)try{await u.copy(N()),n.codeCopy.textContent=c("copied"),n.codeStatus.textContent=""}catch(e){n.codeStatus.textContent=e&&e.message?e.message:String(e)}}),n.actionToggle.addEventListener("click",()=>{i.actionMenuOpen=!i.actionMenuOpen,M(),b()}),n.backdropCycle.addEventListener("click",()=>{v.cycle(),k()}),n.play.addEventListener("click",()=>{o&&(o.toggle(),E())}),n.flip.addEventListener("click",()=>{o&&(o.toggleFlip(),E())}),n.dirCycle.addEventListener("click",()=>{if(!o||!o.directions)return;const e=o.directions();if(e.length<=1)return;const t=e.indexOf(o.directionKey),a=e[(t+1)%e.length];U(()=>o.selectDirection(a))}),n.useInProject.addEventListener("click",()=>{!i.canMessage||i.sending||!i.rig||$(Z())}),n.refineToggle.addEventListener("click",()=>{i.canMessage&&(d.toggle(),S(),b(),d.isOpen&&typeof n.refineInput.focus=="function"&&n.refineInput.focus())}),n.refineClose.addEventListener("click",()=>{d.close(),S(),b()}),n.refineSend.addEventListener("click",()=>{F()}),n.refineInput.addEventListener("input",()=>{d.setText(n.refineInput.value),n.refineInput.classList.toggle("invalid",!1)}),n.refineInput.addEventListener("keydown",e=>{e&&e.key==="Enter"&&(typeof e.preventDefault=="function"&&e.preventDefault(),F())});for(const e of["silhouette","motion","colors","outfit"]){const t=document.getElementById("refine-tag-"+e);t&&t.addEventListener("click",()=>d.toggleTag(e))}window.addEventListener("keydown",e=>{const t=r.resolveShortcutAction(e);if(t){if(t==="close"){u.isOpen||i.actionMenuOpen?K():d.isOpen&&(d.close(),S()),b();return}o&&(t==="play-pause"?(typeof e.preventDefault=="function"&&e.preventDefault(),o.toggle(),E()):t==="flip"?(o.toggleFlip(),E()):t==="backdrop"&&(v.cycle(),k(),m()))}}),p.on("ui/notifications/tool-input",e=>Y(e)),p.on("ui/notifications/tool-result",e=>ee(e)),p.onHostContextChanged(e=>X(e)),g.subscribe(()=>B()),typeof ResizeObserver=="function"&&new ResizeObserver(()=>m()).observe(n.card),window.addEventListener("resize",m),k(),B(),C(),x();const G={name:"pxs-preview-card",version:__PXS_VERSION__};p.initialize(G.name,G.version,["inline","fullscreen","pip"]).then(e=>(i.hostCapabilities=p.hostCapabilities||e&&e.hostCapabilities||{},X(p.hostContext||{}),i.handshakeDone=!0,x(),O(),e)).catch(e=>(h("Host bridge unavailable: "+(e&&e.message?e.message:"unknown error"),!0),null)),setTimeout(()=>{i.handshakeDone&&!i.pendingArgs&&!i.pendingResult&&!i.loaded&&!i.loadStarted&&(i.pendingArgs={rigId:y},O())},1200)})();</script>\n</body>\n</html>\n', "studio.html": '<!DOCTYPE html><html lang="en" data-theme="dark"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="color-scheme" content="light dark" /><title>PXS Studio</title><style>*{box-sizing:border-box}[hidden]{display:none!important}html,body{margin:0;padding:0;width:100%;height:100%;background:var(--shell);overflow:hidden}body{font-family:var(--font-sans);font-size:12px;line-height:1.45;color:var(--ink)}button,select,input{font-family:inherit}button:disabled,select:disabled{cursor:not-allowed;opacity:.42}#app{position:relative;display:flex;flex-direction:column;width:100%;height:100vh;min-height:0;background:var(--shell);color:var(--ink);overflow:hidden}.topbar{height:44px;flex:0 0 44px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 12px;border-bottom:1px solid var(--line);background:var(--shell)}.topbar-left{min-width:0;flex:1 1 auto;display:flex;align-items:center;gap:8px;position:relative}.topbar-right{display:flex;align-items:center;gap:4px;flex-shrink:0}#status{font-size:11px;color:var(--ink-2);max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#status.error{color:var(--danger)}.header-btn{height:26px;padding:0 8px;font-size:12px;font-weight:400;white-space:nowrap}.pxs-btn.icon-btn{width:26px;height:26px;padding:0;flex-shrink:0}.aux-switcher{position:relative;min-width:0}.switcher-btn{display:inline-flex;align-items:center;gap:8px;max-width:240px;height:30px;padding:0 8px;border:1px solid var(--line);border-radius:var(--r-sm);background:var(--surface);color:var(--ink);font-size:12px;font-weight:500;cursor:pointer}.switcher-btn:hover{background:var(--surface-hover);border-color:var(--line-strong)}#switcher-avatar{width:22px;height:22px;flex-shrink:0;image-rendering:pixelated;background:var(--shell);border-radius:var(--r-xs)}#switcher-label{min-width:0;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.switcher-chevron{display:inline-flex;color:var(--ink-3);flex-shrink:0}.switcher-menu{position:absolute;top:calc(100% + 4px);left:0;z-index:40;width:272px;max-height:400px;overflow-y:auto;padding:4px}.switcher-item{justify-content:flex-start}.rig-thumb{width:24px;height:24px;flex-shrink:0;border-radius:var(--r-xs);background:var(--surface);image-rendering:pixelated}.rig-item-name{min-width:0;flex:1 1 auto;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.copilot-footer{flex:0 0 auto;padding:8px 12px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:8px;background:var(--shell)}#app[data-mode=global] .copilot-footer,#app[data-mode=global] #body-wrap,#app[data-mode=global] #aux-switcher,#app[data-mode=global] #refresh,#app[data-mode=global] #details-toggle,#app[data-mode=global] #code-toggle,#app[data-mode=global] #back-to-hub{display:none}.copilot-actions,.refine-chips,.refine-input-row,.hub-filters,.hub-modal-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.refine-chips,.refine-input-row,.hub-filters{gap:4px}#feedback-status{font-size:11px;color:var(--ink-2);min-width:0;overflow-wrap:anywhere}.refine-composer{display:flex;flex-direction:column;gap:4px}.refine-chip{height:24px;font-size:11px}#refine-input{flex:1 1 auto;min-width:0}#refine-input[aria-invalid=true]{border-color:var(--danger)}#overlay-scrim{position:fixed;inset:0;z-index:18;background:#00000057}.details-popover,.code-drawer,.hub-modal{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:26;display:flex;flex-direction:column;width:min(480px,calc(100% - 32px));max-height:min(580px,calc(100% - 32px));overflow:hidden}#code-drawer{width:min(560px,calc(100% - 32px))}.rel-note{font-size:11px;color:var(--ink-3)}.hub-brand{display:flex;align-items:center;gap:8px;min-width:0}.hub-mark{width:24px;height:24px;flex:0 0 24px;border-radius:var(--r-sm);background:var(--accent-soft);border:1px solid var(--accent-ring);color:var(--accent);display:inline-flex;align-items:center;justify-content:center}.hub-title{font-size:14px;font-weight:600;white-space:nowrap}.hub-ver{padding:0 6px;height:20px;border-radius:var(--r-pill);background:var(--surface);border:1px solid var(--line);color:var(--ink-2);font-size:10.5px;display:inline-flex;align-items:center;flex-shrink:0}.hub-subtitle{font-size:11px;color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hub-view{flex:1 1 auto;min-height:0;overflow-y:auto;padding:20px 24px 28px;display:flex;flex-direction:column;gap:24px;background:var(--canvas)}.hub-sec{display:flex;flex-direction:column;gap:12px;max-width:1240px;width:100%;margin:0 auto}.hub-sec-head,.hub-modal-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.hub-sec-title{display:flex;align-items:baseline;gap:8px}.hub-sec-title h2{margin:0;font-size:13px;font-weight:600}.hub-sec-desc{font-size:11px;color:var(--ink-3)}.hub-pipelines-grid,.hub-modular-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.hub-skills-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.hub-vfx-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}.hub-tmpl-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.hub-ref-grid{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:12px}.hub-pipe-card,.hub-skill-card,.hub-vfx-card,.hub-tmpl-card,.hub-ref-card{display:flex;flex-direction:column;border-radius:var(--r-md);background:var(--surface);border:1px solid var(--line);color:var(--ink);text-align:left}.hub-pipe-card,.hub-skill-card,.hub-vfx-card,.hub-tmpl-card,.switcher-btn{transition:border-color var(--dur-btn) var(--ease),background-color var(--dur-btn) var(--ease)}.hub-pipe-card{gap:8px;padding:12px 14px}.hub-pipe-card[data-pipeline-id=modular-64]{border-color:var(--accent-ring)}.hub-pipe-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.hub-pipe-title{font-size:13px;font-weight:600}.hub-pipe-badge{height:18px;padding:0 7px;border-radius:var(--r-pill);font-size:10px;font-weight:600;display:inline-flex;align-items:center;background:var(--canvas);border:1px solid var(--line-strong);color:var(--ink-2)}.hub-pipe-card[data-pipeline-id=modular-64] .hub-pipe-badge{background:var(--accent-soft);border-color:var(--accent-ring);color:var(--accent)}.hub-pipe-desc{font-size:11px;color:var(--ink-2);line-height:1.45;flex:1 1 auto}.hub-pipe-actions{display:flex;gap:6px;flex-wrap:wrap}.hub-pipe-actions .pxs-btn{height:26px;font-size:11px;padding:0 10px}.hub-skill-card,.hub-ref-card{gap:8px;padding:12px}.hub-vfx-card,.hub-tmpl-card{padding:0;overflow:hidden;cursor:pointer}.hub-skill-card:hover{border-color:var(--line-strong);background:var(--surface-hover)}.hub-vfx-card:hover,.hub-tmpl-card:hover{border-color:var(--accent-ring);background:var(--surface-hover)}.hub-skill-id{font-size:11.5px;font-weight:600}.hub-skill-desc{font-size:11px;color:var(--ink-2);line-height:1.4;flex:1 1 auto}.hub-copy-sm{width:100%;height:26px;font-size:11px;padding:0 8px}.hub-vfx-stage{height:64px;position:relative;display:flex;align-items:center;justify-content:center;border-bottom:1px solid var(--line)}.hub-tmpl-stage{height:112px;position:relative;display:flex;align-items:flex-end;justify-content:center;padding-bottom:12px;border-bottom:1px solid var(--line)}.hub-vfx-stage canvas,.hub-tmpl-stage canvas,.hub-modal-stage canvas{image-rendering:pixelated;position:relative;z-index:2}.hub-pill-tag,.hub-tmpl-badge,.hub-tmpl-ph{position:absolute;z-index:3;background:var(--float-bg);border:1px solid var(--float-line);color:var(--float-ink);font-size:10px;display:inline-flex;align-items:center;gap:4px}.hub-pill-tag{top:4px;right:4px;height:18px;padding:0 6px;border-radius:var(--r-pill)}.hub-tmpl-badge{top:8px;left:8px;height:20px;padding:0 6px;border-radius:var(--r-xs)}.hub-tmpl-ph{position:relative;padding:4px 8px;border-radius:var(--r-xs);font-size:11px;margin-bottom:24px}.hub-dot{width:5px;height:5px;border-radius:50%;background:var(--ok)}.hub-dot.once{background:var(--accent)}.hub-card-meta{padding:8px;display:flex;flex-direction:column;gap:2px;min-width:0}.hub-card-name{font-size:11.5px;font-weight:500}.hub-card-sub{font-size:10.5px;color:var(--ink-3);display:flex;justify-content:space-between;gap:4px}.hub-ref-card h3{margin:0;font-size:12px;font-weight:600}.hub-actions-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px}.hub-act-row{display:flex;align-items:center;gap:8px;min-width:0;padding:4px 0;border-bottom:1px solid var(--line);font-size:11px}.hub-act-id{font-weight:500;flex-shrink:0}.hub-act-desc{color:var(--ink-3);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hub-lut-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;border-radius:var(--r-sm);background:var(--canvas);border:1px solid var(--line)}.hub-lut-swatches{display:inline-flex;border-radius:var(--r-xs);overflow:hidden;border:1px solid var(--line);flex-shrink:0}.hub-lut-swatches i{width:16px;height:16px;display:block}.hub-lut-meta{display:flex;flex-direction:column;min-width:0;flex:1 1 auto}.hub-lut-name{font-size:12px;font-weight:500}.hub-lut-desc{font-size:10.5px;color:var(--ink-3)}.hub-modal-stage{height:168px;border-radius:var(--r-md);border:1px solid var(--line)}.hub-ref-pill{height:22px;padding:0 8px;border-radius:var(--r-pill);background:var(--accent-soft);border:1px solid var(--accent-ring);color:var(--accent);font-size:10.5px;font-weight:600;display:inline-flex;align-items:center}.hub-toast{z-index:60}</style><style id="pxs-atelier-shared">:root,[data-theme=dark]{--canvas: #0d0f13;--shell: #13161c;--surface: #1a1e26;--surface-hover: #232833;--surface-active: #2a303d;--line: #ffffff14;--line-strong: #ffffff24;--ink: #eef0f4;--ink-2: #98a1b2;--ink-3: #697386;--accent: #e5a94c;--accent-hover: #f0be6e;--accent-soft: #e5a94c24;--accent-ring: #e5a94c6b;--on-accent: #181207;--ok: #5bbd82;--ok-soft: #5bbd8221;--warn: #e5a94c;--warn-soft: #e5a94c21;--danger: #e06c65;--danger-soft: #e06c6521;--float-bg: #101319cc;--float-line: #ffffff1f;--float-ink: #eef0f4;--onion-prev: #38bdf8;--onion-next: #f59e0b;--inspect-cyan: #38bdf8;--inspect-gold: #e5a94c;--outline-auto: #090b10;--outline-charcoal: #1c1f26;--outline-umber: #3b2616;--outline-chalk: #f1efe9;--darkroom-center: #222735;--darkroom-mid: #141720;--darkroom-edge: #0c0e13;--darkroom-horizon: #ffffff38;--paper-base: #ebe1cd;--paper-center: #f4ecdc;--paper-mid: #e4d6bd;--paper-edge: #d8c7aa;--paper-grid: #5c432224;--paper-horizon: #5c43225c;--alpha-a: #1a1e26;--alpha-b: #252a35;--background-100: #13161c;--background-200: #1a1e26;--background-300: #232833;--gray-1000: #eef0f4;--gray-900: #98a1b2;--amber-700: #e5a94c;--red-700: #e06c65;color-scheme:dark}[data-theme=light]{--canvas: #f6f5f2;--shell: #ffffff;--surface: #efede8;--surface-hover: #e6e3dc;--surface-active: #dcd8cf;--line: #14161c17;--line-strong: #14161c29;--ink: #17191f;--ink-2: #5c6370;--ink-3: #7d8492;--accent: #b87014;--accent-hover: #9c5c0c;--accent-soft: #b870141a;--accent-ring: #b870145c;--on-accent: #ffffff;--ok: #267c4b;--ok-soft: #267c4b1a;--warn: #b87014;--warn-soft: #b870141a;--danger: #c0392b;--danger-soft: #c0392b17;--float-bg: #ffffffdb;--float-line: #14161c1f;--float-ink: #17191f;--onion-prev: #0284c7;--onion-next: #d97706;--inspect-cyan: #0284c7;--inspect-gold: #b87014;--outline-auto: #231a10;--outline-charcoal: #1c1f26;--outline-umber: #3b2616;--outline-chalk: #f1efe9;--darkroom-center: #222735;--darkroom-mid: #141720;--darkroom-edge: #0c0e13;--darkroom-horizon: #ffffff38;--paper-base: #ebe1cd;--paper-center: #f4ecdc;--paper-mid: #e4d6bd;--paper-edge: #d8c7aa;--paper-grid: #5c432224;--paper-horizon: #5c43225c;--alpha-a: #f0eee9;--alpha-b: #dedad1;--background-100: #ffffff;--background-200: #efede8;--background-300: #e6e3dc;--gray-1000: #17191f;--gray-900: #5c6370;--amber-700: #b87014;--red-700: #c0392b;color-scheme:light}:root{--font-sans: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;--font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;--r-xs: 4px;--r-sm: 6px;--r-md: 8px;--r-lg: 12px;--r-pill: 999px;--s-1: 4px;--s-2: 8px;--s-3: 12px;--s-4: 16px;--s-5: 20px;--ease: cubic-bezier(.22, 1, .36, 1);--dur-fast: .11s;--dur-cell: .12s;--dur-btn: .14s;--dur-toast: .16s;--shadow-pop: 0 12px 32px rgba(0, 0, 0, .5), 0 0 0 1px var(--line-strong);--shadow-toast: 0 8px 24px rgba(0, 0, 0, .35)}[data-theme=light]{--shadow-pop: 0 12px 28px rgba(20, 22, 28, .14), 0 0 0 1px var(--line-strong)}:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.pxs-mono{font-family:var(--font-mono);font-variant-numeric:tabular-nums}.pxs-truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pxs-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.pxs-stage{position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;user-select:none}.pxs-stage[data-backdrop=darkroom]{background:radial-gradient(circle at 50% 48%,var(--darkroom-center) 0%,var(--darkroom-mid) 55%,var(--darkroom-edge) 100%)}.pxs-stage[data-backdrop=paper]{background-color:var(--paper-base);background-image:radial-gradient(var(--paper-grid) 1px,transparent 1px),radial-gradient(circle at 50% 46%,var(--paper-center) 0%,var(--paper-mid) 72%,var(--paper-edge) 100%);background-size:12px 12px,100% 100%}.pxs-stage[data-backdrop=alpha]{background-color:var(--alpha-a);background-image:linear-gradient(45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(-45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(45deg,transparent 75%,var(--alpha-b) 75%),linear-gradient(-45deg,transparent 75%,var(--alpha-b) 75%);background-size:16px 16px;background-position:0 0,0 8px,8px -8px,-8px 0}.pxs-ground-line{position:absolute;left:-34%;right:-34%;top:var(--pxs-ground-top, 88%);height:1px;pointer-events:none;z-index:1;background:linear-gradient(90deg,transparent 0%,var(--darkroom-horizon) 22%,var(--darkroom-horizon) 78%,transparent 100%)}[data-backdrop=paper] .pxs-ground-line{height:0;background:none;border-top:1px dashed var(--paper-horizon)}[data-backdrop=alpha] .pxs-ground-line{display:none}.pxs-canvas{image-rendering:pixelated}.pxs-float{position:absolute;z-index:4;display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:var(--r-sm);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.pxs-backdrop-btn{flex:0 0 22px;width:22px;height:22px;padding:0;aspect-ratio:1;border:0;border-radius:50%;background:transparent;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color var(--dur-btn) var(--ease)}.pxs-backdrop-btn[aria-pressed=true]{box-shadow:inset 0 0 0 1.5px var(--accent)}.pxs-backdrop-btn .bd-swatch{flex:0 0 14px;width:14px;height:14px;aspect-ratio:1;border-radius:50%}.pxs-stage-rig-wrap{position:relative;z-index:2;display:inline-flex;align-items:center;justify-content:center;line-height:0}.pxs-swatch-dots{display:inline-flex;align-items:center;padding-left:4px}.pxs-swatch-dots i{width:8px;height:8px;border-radius:50%;display:block;margin-left:-4px;border:1px solid var(--shell)}.pxs-compass{display:inline-grid;grid-template-columns:repeat(3,20px);grid-template-rows:repeat(3,18px);gap:2px;padding:2px;border-radius:var(--r-sm);background:var(--surface);vertical-align:middle}.pxs-compass-cell{width:20px;height:18px;padding:0;border:0;border-radius:3px;font-family:var(--font-mono);font-size:8px;font-weight:600;letter-spacing:-.02em;color:var(--ink-2);background:transparent;display:inline-flex;align-items:center;justify-content:center;transition:background-color var(--dur-cell) var(--ease),color var(--dur-cell) var(--ease)}.pxs-compass-cell:hover:not(:disabled){background:var(--surface-active);color:var(--ink)}.pxs-compass-cell[aria-pressed=true]{background:var(--accent);color:var(--on-accent)}.pxs-compass-cell:disabled{opacity:.22;cursor:not-allowed}.pxs-compass-center{width:20px;height:18px;display:inline-flex;align-items:center;justify-content:center}.pxs-compass-center:after{content:"";width:4px;height:4px;border-radius:50%;background:var(--ink-3)}.pxs-pill{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 8px;border-radius:var(--r-pill);border:1px solid transparent;background:var(--surface);color:var(--ink-2);font:400 11px/1.45 var(--font-sans);cursor:pointer;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.pxs-pill[aria-pressed=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.pxs-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:30px;padding:0 12px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--surface);color:var(--ink);font:500 12px/1.45 var(--font-sans);cursor:pointer;transition:background-color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease)}.pxs-btn:hover:not(:disabled){background:var(--surface-hover);border-color:var(--line-strong)}.pxs-btn-primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600}.pxs-btn-primary:hover:not(:disabled){background:var(--accent-hover);border-color:var(--accent-hover)}.pxs-btn-outline{background:var(--accent-soft);border-color:var(--accent-ring);color:var(--accent)}.pxs-btn-ghost{background:transparent;border-color:transparent;color:var(--ink-2)}.pxs-btn:disabled,.pxs-pill:disabled{opacity:.42;cursor:not-allowed}.pxs-popover{background:var(--shell);color:var(--ink);border-radius:var(--r-lg);box-shadow:var(--shadow-pop);border:1px solid var(--line-strong)}.pxs-code-block{background:var(--canvas);color:var(--ink);border:1px solid var(--line);border-radius:var(--r-md);padding:12px;font:400 11.5px/1.55 var(--font-mono);font-variant-numeric:tabular-nums;white-space:pre-wrap;word-break:break-word;overflow-x:auto}.pxs-refine-input{height:30px;padding:0 8px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--shell);color:var(--ink);font:400 12px/1.45 var(--font-sans)}.pxs-refine-input::placeholder{color:var(--ink-3)}.pxs-conflict-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;background:var(--danger-soft);border-top:1px solid var(--danger);color:var(--ink);font:400 12px/1.45 var(--font-sans)}.pxs-toast{position:fixed;bottom:16px;left:50%;transform:translate(-50%);background:var(--ink);color:var(--canvas);border-radius:var(--r-pill);padding:8px 12px;box-shadow:var(--shadow-toast);pointer-events:none;font:500 12px/1.45 var(--font-sans);transition:opacity var(--dur-toast) var(--ease),transform var(--dur-toast) var(--ease)}.pxs-float-capsule{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 8px;border-radius:var(--r-pill);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink);font:400 11px/1.45 var(--font-sans)}.pxs-appearance-panel{position:absolute;top:12px;left:12px;z-index:5;display:flex;flex-direction:column;gap:8px;width:204px;padding:8px;border-radius:var(--r-md);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.pxs-appearance-panel.is-collapsed{width:auto;padding:0;border:0;background:transparent;backdrop-filter:none}.pxs-rail{flex:0 0 40px;width:40px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 0;background:var(--shell);border-left:1px solid var(--line);z-index:7}.pxs-rail-btn{position:relative;width:30px;height:30px;padding:0;border:1px solid transparent;border-radius:var(--r-sm);background:transparent;color:var(--ink-2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.pxs-rail-btn:hover:not(:disabled){background:var(--surface);color:var(--ink)}.pxs-rail-btn[aria-pressed=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.pxs-rail-btn:disabled{opacity:.42;cursor:not-allowed}.pxs-rail-dot{position:absolute;top:4px;right:4px;width:5px;height:5px;border-radius:50%;background:var(--accent);pointer-events:none}.pxs-drawer{flex:0 0 248px;width:248px;min-height:0;display:flex;flex-direction:column;background:var(--shell);color:var(--ink);border-left:1px solid var(--line);z-index:6}.pxs-drawer.is-floating{position:absolute;top:0;right:40px;bottom:0;width:252px;box-shadow:var(--shadow-pop);z-index:12}.pxs-drawer-head{flex:0 0 40px;height:40px;padding:0 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--line)}.pxs-drawer-title{font:600 12px/1.3 var(--font-sans);color:var(--ink)}.pxs-drawer-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:12px}.pxs-drawer-foot{flex:0 0 auto;padding:8px 12px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:8px}.pxs-drawer-sec{padding:8px;border-radius:var(--r-sm);background:var(--surface);border:1px solid var(--line);display:flex;flex-direction:column;gap:8px}.pxs-drawer-sec-title{font:600 11px/1.3 var(--font-sans);color:var(--ink-2)}.pxs-scrub-bar{position:relative;flex:1 1 auto;height:20px;display:flex;align-items:center;cursor:pointer;touch-action:none}.pxs-scrub-track{position:relative;width:100%;height:4px;border-radius:var(--r-pill);background:var(--line-strong);overflow:hidden}.pxs-scrub-fill{height:100%;background:var(--accent);border-radius:var(--r-pill)}.pxs-scrub-thumb{position:absolute;top:50%;width:10px;height:10px;border-radius:50%;background:var(--accent);border:1px solid var(--shell);transform:translate(-50%,-50%);pointer-events:none}.pxs-seg{display:inline-flex;padding:2px;border-radius:var(--r-sm);background:var(--canvas);border:1px solid var(--line);gap:2px}.pxs-seg button{flex:1 1 0;height:24px;padding:0 8px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink-2);font:500 11px/1.3 var(--font-sans);cursor:pointer;transition:background-color var(--dur-fast) var(--ease),color var(--dur-fast) var(--ease)}.pxs-seg button[aria-pressed=true]{background:var(--accent-soft);color:var(--accent)}.pxs-slider-row{display:flex;align-items:center;gap:4px}.pxs-slider-row input[type=range]{flex:1 1 auto;min-width:0;accent-color:var(--accent)}.pxs-nudge-btn{flex:0 0 24px;width:24px;height:24px;padding:0;border:1px solid var(--line);border-radius:var(--r-xs);background:var(--shell);color:var(--ink);font:500 12px/1 var(--font-mono);cursor:pointer;transition:background-color var(--dur-fast) var(--ease),border-color var(--dur-fast) var(--ease)}.pxs-nudge-btn:hover:not(:disabled){background:var(--surface-hover);border-color:var(--line-strong)}.pxs-json-box{margin:0;padding:8px;border-radius:var(--r-xs);background:var(--canvas);border:1px solid var(--line);color:var(--ink);font:400 10.5px/1.45 var(--font-mono);font-variant-numeric:tabular-nums;white-space:pre-wrap;word-break:break-word;overflow-x:auto;max-height:128px}@media (prefers-reduced-motion: reduce){*,*:before,*:after{transition-duration:.01ms!important;animation-duration:.01ms!important}}</style>\n<style id="pxs-workbench-css">.wb-main{flex:1 1 auto;min-height:0;min-width:0;display:flex;position:relative;overflow:hidden}.wb-stage-col{flex:1 1 auto;min-width:0;min-height:0;display:flex;flex-direction:column;position:relative}.wb-stage{flex:1 1 auto;min-height:0;width:100%;position:relative}#canvas{position:relative;z-index:2;display:block;width:auto;height:auto;image-rendering:pixelated;image-rendering:crisp-edges}#canvas[data-drag=true]{cursor:grab}#canvas[data-dragging=true]{cursor:grabbing}.wb-inspect-canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}.wb-app-head{display:flex;align-items:center;justify-content:space-between;gap:4px}.wb-app-title{font:600 11px/1.3 var(--font-sans);color:var(--float-ink)}.wb-app-collapse{width:22px;height:22px;padding:0;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink-2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer}.wb-app-collapse,.wb-t-btn,.wb-vfx-card,.wb-outline-btn,.code-tab,.menu-item{transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.wb-app-collapse:hover{background:var(--surface-hover);color:var(--float-ink)}.wb-app-chip{cursor:pointer;border:1px solid var(--float-line);font-weight:500;gap:6px;padding:0 10px}.wb-app-chip:hover{background:var(--surface-hover)}.pxs-appearance-panel[data-collapsed=true]{width:auto;padding:0;border:0;background:transparent;backdrop-filter:none}.wb-app-body{display:flex;flex-direction:column;gap:6px}.wb-app-row{display:flex;flex-direction:column;gap:2px;min-width:0}.wb-app-label{font:500 10.5px/1.2 var(--font-sans);color:var(--ink-2)}.wb-pal-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}.wb-pal-btn{height:26px;padding:0 6px;justify-content:center;gap:4px;font-size:10.5px}.wb-app-select{width:100%;height:26px;padding:0 6px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--surface);color:var(--ink);font:400 11px/1.3 var(--font-sans);cursor:pointer;transition:border-color var(--dur-btn) var(--ease),background-color var(--dur-btn) var(--ease)}.wb-app-select:hover:not(:disabled){border-color:var(--line-strong);background:var(--surface-hover)}.wb-headgear-reason{font-size:10px;line-height:1.3;color:var(--ink-2)}.wb-vfx-pill{width:100%;height:26px;justify-content:space-between;font-size:11px}.wb-pill-dot{width:6px;height:6px;border-radius:50%;background:var(--ink-3);flex-shrink:0}.pxs-pill[aria-pressed=true] .wb-pill-dot{background:var(--accent)}.wb-scene-capsule{position:absolute;top:12px;right:12px;z-index:5;gap:4px;padding:2px 4px;height:28px}.wb-sep{width:1px;height:14px;background:var(--float-line);flex-shrink:0}.wb-bd-row,.wb-zoom-row{display:inline-flex;align-items:center;gap:2px}.bd-swatch{width:14px;height:14px;border-radius:50%;display:block;border:1px solid var(--float-line)}.bd-darkroom{background:radial-gradient(circle at 35% 35%,var(--darkroom-center),var(--darkroom-edge))}.bd-paper{background:radial-gradient(circle at 35% 35%,var(--paper-center),var(--paper-edge))}.bd-alpha{background-color:var(--alpha-a);background-image:linear-gradient(45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(-45deg,var(--alpha-b) 25%,transparent 25%);background-size:6px 6px}.zoom-btn{height:22px;min-width:22px;padding:0 4px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--float-ink);font:600 12px/1 var(--font-sans);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background-color var(--dur-btn) var(--ease)}.zoom-btn:hover:not(:disabled){background:var(--surface-hover)}.zoom-readout{font-family:var(--font-mono);font-weight:500;font-size:11px;min-width:26px;font-variant-numeric:tabular-nums}.wb-bottom-stack{position:absolute;left:12px;right:12px;bottom:12px;z-index:5;display:flex;flex-direction:column;align-items:flex-start;gap:6px;pointer-events:none}.wb-bottom-stack>*{pointer-events:auto}.wb-action-compass{display:inline-flex;align-items:flex-end;gap:6px;flex-wrap:wrap;max-width:100%}.wb-motion-item{position:relative;display:inline-flex;align-items:center}.wb-action-btn{height:28px;padding:0 10px;gap:6px;background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink);font:500 11.5px/1.2 var(--font-sans);border-radius:var(--r-sm)}.wb-action-btn:hover:not(:disabled){background:var(--surface-hover)}.wb-action-menu{position:absolute;bottom:calc(100% + 4px);left:0;z-index:35;width:208px;max-height:264px;overflow-y:auto;padding:4px}.wb-compass-wrap{padding:2px;border-radius:var(--r-sm);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px)}.wb-compass-wrap .pxs-compass{background:transparent;padding:0}.wb-transport{width:100%;max-width:560px;display:flex;align-items:center;gap:6px;padding:4px 8px;border-radius:var(--r-md);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.wb-t-btns{display:inline-flex;align-items:center;gap:2px;flex-shrink:0}.wb-t-btn{height:24px;min-width:24px;padding:0 5px;border:1px solid transparent;border-radius:var(--r-xs);background:transparent;color:var(--ink-2);font:500 11px/1 var(--font-sans);cursor:pointer;display:inline-flex;align-items:center;justify-content:center}.wb-t-btn:hover:not(:disabled){background:var(--surface-hover);color:var(--float-ink)}.wb-t-btn[aria-pressed=true]{color:var(--accent);background:var(--accent-soft);border-color:var(--accent-ring)}#play{color:var(--float-ink)}.wb-speed-select{height:24px;padding:0 4px;border:1px solid var(--float-line);border-radius:var(--r-xs);background:var(--surface);color:var(--ink);font:500 10.5px/1 var(--font-mono);font-variant-numeric:tabular-nums;cursor:pointer;flex-shrink:0}.wb-scrub-wrap{flex:1 1 auto;min-width:48px;display:flex;align-items:center;gap:4px}.wb-scrub-bar{position:relative;flex:1 1 auto;height:22px;display:flex;align-items:center;cursor:pointer;touch-action:none}.wb-scrub-ticks{position:absolute;inset:0;display:flex;align-items:center;pointer-events:auto}.wb-tick-btn{flex:1 1 0;height:100%;padding:0;border:0;background:transparent;cursor:pointer}.wb-frame-label{font-size:10.5px;color:var(--ink-2);white-space:nowrap;flex-shrink:0;min-width:52px;text-align:right}.wb-vfx-filters{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.wb-vfx-filters .pxs-pill{height:24px;padding:0 6px;font-size:10.5px}.wb-vfx-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.wb-vfx-card{display:flex;flex-direction:column;padding:0;border-radius:var(--r-xs);background:var(--surface);border:1px solid var(--line);overflow:hidden;cursor:pointer;text-align:left;color:var(--ink)}.wb-vfx-card:hover{border-color:var(--line-strong);background:var(--surface-hover)}.wb-vfx-card[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft)}.wb-vfx-thumb{height:42px;display:flex;align-items:center;justify-content:center;border-bottom:1px solid var(--line)}.wb-vfx-thumb canvas{image-rendering:pixelated}.wb-vfx-name{padding:3px 4px;font-size:9.5px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wb-field-row{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;color:var(--ink-2)}.wb-field-val{font-family:var(--font-mono);font-size:10.5px;color:var(--ink);font-variant-numeric:tabular-nums;min-width:30px;text-align:right}.wb-btn-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.wb-btn-row .pxs-btn{flex:1 1 0;height:26px;padding:0 8px;font-size:11px;white-space:nowrap}.wb-hint{font-size:10.5px;line-height:1.35;color:var(--ink-3)}.wb-outline-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}.wb-outline-btn{height:24px;padding:0 6px;border:1px solid var(--line);border-radius:var(--r-xs);background:var(--shell);color:var(--ink-2);font:500 10.5px/1 var(--font-sans);cursor:pointer;display:inline-flex;align-items:center;gap:4px}.wb-outline-btn[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}.wb-outline-sw{width:8px;height:8px;border-radius:50%;border:1px solid var(--line-strong);flex-shrink:0}.wb-hair-row{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.wb-hair-row .pxs-pill{height:24px;padding:0 6px;font-size:10.5px}.wb-export-modal{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:25;width:min(520px,calc(100% - 32px));max-height:min(560px,calc(100% - 32px));display:flex;flex-direction:column;overflow:hidden}.wb-export-stage{padding:12px;border-radius:var(--r-md);border:1px solid var(--line);overflow-x:auto;display:flex;align-items:center;justify-content:center;min-height:112px}.wb-export-stage canvas{image-rendering:pixelated;max-width:none}.menu-group-label{padding:4px 8px;font-size:11px;font-weight:600;color:var(--ink-3)}.menu-item{display:flex;width:100%;align-items:center;justify-content:space-between;gap:8px;padding:4px 8px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink);font-size:12px;text-align:left;cursor:pointer}.menu-item:hover{background:var(--surface-hover)}.menu-item[aria-selected=true]{background:var(--accent-soft);color:var(--accent)}.popover-head{min-height:44px;padding:4px 8px 4px 16px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0}.popover-title{font-size:14px;font-weight:600}.popover-close{width:26px;height:26px;padding:0;font-size:14px;font-weight:400}.popover-body{padding:12px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:12px}.spec-grid{margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 16px}.spec-item{display:flex;flex-direction:column;gap:4px;min-width:0;padding:4px 0;border-bottom:1px solid var(--line)}.spec-key{font-size:11px;color:var(--ink-2)}.spec-val{margin:0;font-family:var(--font-mono);font-size:11px;font-variant-numeric:tabular-nums;color:var(--ink);overflow-wrap:anywhere}.shortcuts-title{font-size:11px;font-weight:600;color:var(--ink-2);margin-bottom:4px}.shortcut-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 0;font-size:11px;color:var(--ink-2)}.kbd{font-family:var(--font-mono);color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:var(--r-xs);padding:0 4px}.code-tabs{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.code-tab{height:28px;padding:0 8px;border:1px solid transparent;border-radius:var(--r-sm);background:transparent;color:var(--ink-2);font-size:12px;cursor:pointer}.code-tab[aria-selected=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.code-body{padding:8px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:8px}#code-path{font-size:11px;color:var(--ink-2);font-family:var(--font-mono);overflow-wrap:anywhere;display:block}#code-snippet{display:block;max-height:240px;overflow:auto;margin:0;font-size:11.5px}.code-foot{padding:0 16px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px}#code-status{font-size:11px;color:var(--ink-2)}.wb-p,.wb-pk,.wb-pc{display:inline-flex;align-items:center}.wb-p{position:absolute;bottom:12px;right:12px;z-index:6;gap:4px;padding:3px 6px;border-radius:var(--r-md);background:var(--float-bg);border:1px solid var(--float-line);max-width:94%}.wb-pt,.wb-pc,.wb-pb{border:1px solid var(--line);border-radius:var(--r-xs)}.wb-pt,.wb-pc{height:22px;cursor:pointer;font:500 10px/1 inherit}.wb-pt{padding:0 7px;font-weight:600;flex-shrink:0}.wb-pk{flex-wrap:wrap;gap:3px}.wb-pc{gap:3px;padding:0 5px;background:var(--surface);color:var(--ink-2)}.wb-pc:hover{border-color:var(--line-strong);color:var(--ink)}.wb-pt[aria-pressed=true],.wb-pc[data-on=true]{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}.wb-pb{font:600 9.5px var(--font-mono);color:var(--ink);background:var(--shell);padding:1px 3px}.wb-pc[data-on=true] .wb-pb{color:var(--accent);border-color:var(--accent-ring)}@media(max-width:1080px){.wb-p{bottom:82px;left:12px;right:auto}}#stage[data-play=true] .pxs-ground-line{left:-45vw;right:-45vw}</style>\n</head><body><main id="app" data-mode="aux_pane"><header id="topbar" class="topbar"><div class="topbar-left"><button id="back-to-hub" type="button" class="pxs-btn pxs-btn-ghost header-btn" hidden>← Global Hub</button><div id="aux-switcher" class="aux-switcher"><button id="rig-switcher-btn" type="button" class="switcher-btn" aria-haspopup="listbox" aria-expanded="false"><canvas id="switcher-avatar" width="24" height="24" aria-hidden="true"></canvas><span id="switcher-label">PXS Studio</span><span class="switcher-chevron"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 6 8 10 12 6"></polyline></svg></span></button><div id="rig-switcher-menu" class="pxs-popover switcher-menu" role="listbox" hidden></div></div><div id="hub-brand" class="hub-brand" hidden><span class="hub-mark" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="4" height="4" rx="0.5"></rect><rect x="9" y="3" width="4" height="4" rx="0.5"></rect><rect x="3" y="9" width="4" height="4" rx="0.5"></rect><rect x="9" y="9" width="4" height="4" rx="0.5"></rect></svg></span><strong id="hub-title" class="hub-title">PXS Global Hub</strong><span id="hub-version" class="hub-ver pxs-mono" translate="no"></span><span id="hub-subtitle" class="hub-subtitle"></span></div><span id="status" role="status" aria-live="polite"></span></div><div class="topbar-right"><button id="refresh" type="button" class="pxs-btn pxs-btn-ghost icon-btn"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.3-3.4"></path><polyline points="13 2.5 13 5.5 10 5.5"></polyline></svg></button><button id="details-toggle" type="button" class="pxs-btn pxs-btn-ghost header-btn" aria-expanded="false">ⓘ Details</button><button id="code-toggle" type="button" class="pxs-btn header-btn" aria-expanded="false">Get Code</button></div></header><div id="body-wrap" class="wb-main"><div class="wb-stage-col"><div id="save-conflict" class="pxs-conflict-banner" role="alert" hidden><span id="save-conflict-msg"></span><button id="save-conflict-reload" type="button" class="pxs-btn" style="flex-shrink:0"></button></div><div id="stage" class="pxs-stage wb-stage" data-backdrop="darkroom"><div id="stage-rig-wrap" class="pxs-stage-rig-wrap"><canvas id="canvas" class="pxs-canvas" width="192" height="240"></canvas><div class="pxs-ground-line" aria-hidden="true"></div></div><canvas id="inspect-canvas" class="wb-inspect-canvas" width="640" height="560" aria-hidden="true" hidden></canvas><div id="appearance-panel" class="pxs-appearance-panel" data-collapsed="false"><button id="appearance-chip" type="button" class="pxs-float-capsule wb-app-chip" aria-expanded="true" hidden><span id="appearance-chip-label">Appearance</span><span id="appearance-chip-swatches" class="pxs-swatch-dots" aria-hidden="true"></span><span aria-hidden="true">▸</span></button><div id="appearance-body" class="wb-app-body"><div class="wb-app-head"><span id="appearance-title" class="wb-app-title">Appearance</span><button id="appearance-collapse" type="button" class="wb-app-collapse">‹</button></div><div class="wb-app-row"><span id="palette-label" class="wb-app-label">Palette</span><div id="palette-group" class="wb-pal-grid" role="group"></div></div><div id="outfit-group" class="wb-app-row" hidden><label id="outfit-label" class="wb-app-label" for="outfit">Outfit</label><select id="outfit" class="wb-app-select"></select></div><div id="weapon-group" class="wb-app-row" hidden><label id="weapon-label" class="wb-app-label" for="weapon-select">Weapon</label><select id="weapon-select" class="wb-app-select"></select></div><div id="headgear-group" class="wb-app-row" hidden><label id="headgear-label" class="wb-app-label" for="headgear-select">Headgear</label><select id="headgear-select" class="wb-app-select"></select><span id="headgear-reason" class="wb-headgear-reason" hidden></span></div><button id="vfx-toggle" type="button" class="pxs-pill wb-vfx-pill" aria-pressed="false" hidden><span id="vfx-label">VFX</span><span class="wb-pill-dot" aria-hidden="true"></span></button></div></div><div id="scene-capsule" class="pxs-float wb-scene-capsule"><div id="backdrop-group" class="wb-bd-row" role="group"><button id="backdrop-darkroom" type="button" class="pxs-backdrop-btn" aria-pressed="true"><span class="bd-swatch bd-darkroom"></span></button><button id="backdrop-paper" type="button" class="pxs-backdrop-btn" aria-pressed="false"><span class="bd-swatch bd-paper"></span></button><button id="backdrop-alpha" type="button" class="pxs-backdrop-btn" aria-pressed="false"><span class="bd-swatch bd-alpha"></span></button></div><span class="wb-sep" aria-hidden="true"></span><div id="zoom-group" class="wb-zoom-row" role="group"><button id="zoom-out" type="button" class="zoom-btn">−</button><button id="zoom-auto" type="button" class="zoom-btn zoom-readout"><span id="zoom-label" class="pxs-mono" translate="no">2×</span></button><button id="zoom-in" type="button" class="zoom-btn">+</button></div></div><div id="wb-bottom-stack" class="wb-bottom-stack"><div id="wb-action-compass" class="wb-action-compass"><div id="motion-group" class="wb-motion-item"><button id="action-toggle" type="button" class="pxs-btn wb-action-btn" aria-haspopup="listbox" aria-expanded="false">Idle</button><span id="action-static" class="pxs-float-capsule" translate="no" hidden></span><div id="action-menu" class="pxs-popover wb-action-menu" role="listbox" hidden></div></div><div id="direction-group" class="wb-motion-item" hidden><div id="compass-wrap" class="wb-compass-wrap"><div id="compass" class="pxs-compass" role="group"></div></div></div></div><div id="transport-bar" class="wb-transport" role="group"><div class="wb-t-btns"><button id="play" type="button" class="wb-t-btn">Pause</button><button id="prev-frame" type="button" class="wb-t-btn">‹</button><button id="step" type="button" class="wb-t-btn">›</button><button id="flip" type="button" class="wb-t-btn" aria-pressed="false">⇄</button><select id="speed-select" class="wb-speed-select"></select><button id="loop-toggle" type="button" class="wb-t-btn" aria-pressed="false">↻</button></div><div class="wb-scrub-wrap"><div id="scrub-bar" class="pxs-scrub-bar wb-scrub-bar" role="slider" aria-valuemin="1" aria-valuemax="1" aria-valuenow="1"><div class="pxs-scrub-track"><div id="scrub-fill" class="pxs-scrub-fill" style="width:0%"></div></div><span id="scrub-thumb" class="pxs-scrub-thumb" style="left:0%"></span><div id="timeline" class="wb-scrub-ticks" role="group"></div></div><span id="frame-label" class="pxs-mono wb-frame-label" translate="no">Frame 1 / 1</span></div></div></div></div><footer id="copilot-footer" class="copilot-footer"><div id="refine-composer" class="refine-composer" hidden><div id="refine-tags" class="refine-chips" role="group"><button type="button" id="refine-tag-silhouette" class="pxs-pill refine-chip" aria-pressed="false"></button><button type="button" id="refine-tag-motion" class="pxs-pill refine-chip" aria-pressed="false"></button><button type="button" id="refine-tag-colors" class="pxs-pill refine-chip" aria-pressed="false"></button><button type="button" id="refine-tag-outfit" class="pxs-pill refine-chip" aria-pressed="false"></button></div><div class="refine-input-row"><input id="refine-input" class="pxs-refine-input" type="text" maxlength="300" aria-invalid="false" /><button id="refine-send" type="button" class="pxs-btn pxs-btn-primary">Send</button><button id="refine-close" type="button" class="pxs-btn pxs-btn-ghost icon-btn">×</button></div></div><div class="copilot-actions"><button id="use-in-project" type="button" class="pxs-btn pxs-btn-primary">Use in Project</button><button id="refine-toggle" type="button" class="pxs-btn" aria-expanded="false">Refine…</button><span id="feedback-status" role="status" aria-live="polite"></span></div></footer></div><aside id="wb-drawer" class="pxs-drawer" data-drawer="none" data-floating="false" hidden><div class="pxs-drawer-head"><strong id="wb-drawer-title" class="pxs-drawer-title"></strong><button id="wb-drawer-close" type="button" class="pxs-btn pxs-btn-ghost popover-close">×</button></div><div id="wb-panel-vfx" class="pxs-drawer-body" hidden><div id="wb-vfx-filters" class="wb-vfx-filters" role="group"></div><div id="wb-vfx-grid" class="wb-vfx-grid"></div><div id="wb-vfx-empty" class="wb-hint"></div><div id="wb-vfx-controls" class="pxs-drawer-sec" hidden><div class="wb-field-row"><label id="wb-vfx-socket-label" for="wb-vfx-socket">Socket</label><select id="wb-vfx-socket" class="wb-app-select" style="width:120px"></select></div><div class="wb-field-row"><span id="wb-vfx-layer-label">Layer</span><div class="pxs-seg" style="width:120px"><button id="wb-vfx-layer-back" type="button" aria-pressed="false">Back</button><button id="wb-vfx-layer-front" type="button" aria-pressed="true">Front</button></div></div><div class="wb-field-row"><span id="wb-vfx-trigger-label">Trigger</span><span id="wb-vfx-trigger-val" class="wb-field-val">0</span></div><div class="pxs-slider-row"><input id="wb-vfx-trigger" type="range" min="0" max="3" step="1" value="0" /></div><div class="wb-field-row"><span>dx</span><span id="wb-vfx-dx-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-vfx-dx-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-vfx-dx" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-vfx-dx-plus" type="button" class="pxs-nudge-btn">+</button></div><div class="wb-field-row"><span>dy</span><span id="wb-vfx-dy-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-vfx-dy-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-vfx-dy" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-vfx-dy-plus" type="button" class="pxs-nudge-btn">+</button></div><button id="wb-vfx-clear" type="button" class="pxs-btn" style="height:26px;font-size:11px">Clear</button><code id="wb-vfx-json" class="pxs-json-box" translate="no"></code><div class="wb-btn-row"><button id="wb-vfx-copy" type="button" class="pxs-btn pxs-btn-outline">Copy JSON</button><button id="wb-vfx-send" type="button" class="pxs-btn pxs-btn-primary" hidden>Send</button><button id="wb-vfx-save" type="button" class="pxs-btn pxs-btn-primary" hidden>Save</button></div><span id="wb-vfx-send-hint" class="wb-hint"></span></div></div><div id="wb-panel-tweak" class="pxs-drawer-body" hidden><div id="wb-tweak-empty" class="wb-hint" hidden></div><div id="wb-tweak-body" style="display:flex;flex-direction:column;gap:8px"><div class="pxs-drawer-sec"><label id="wb-tweak-gear-label" class="wb-app-label" for="wb-tweak-gear">Target gear</label><select id="wb-tweak-gear" class="wb-app-select"></select><span id="wb-tweak-drag-hint" class="wb-hint"></span></div><div class="pxs-drawer-sec"><div class="wb-field-row"><span>dx</span><span id="wb-tweak-dx-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-tweak-dx-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-tweak-dx" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-tweak-dx-plus" type="button" class="pxs-nudge-btn">+</button></div><div class="wb-field-row"><span>dy</span><span id="wb-tweak-dy-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-tweak-dy-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-tweak-dy" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-tweak-dy-plus" type="button" class="pxs-nudge-btn">+</button></div><div class="wb-field-row"><span id="wb-tweak-layer-label">Layer</span><div class="pxs-seg" style="width:120px"><button id="wb-tweak-layer-back" type="button" aria-pressed="false">Back</button><button id="wb-tweak-layer-front" type="button" aria-pressed="false">Front</button></div></div></div><div class="pxs-drawer-sec"><div class="wb-field-row"><span id="wb-tweak-outline-title">1px Outline</span><button id="wb-tweak-outline-toggle" type="button" class="pxs-pill" style="height:22px;font-size:10.5px" aria-pressed="false">Off</button></div><div id="wb-tweak-outline-presets" class="wb-outline-grid" role="group"></div></div><div class="pxs-drawer-sec"><span id="wb-tweak-hair-title" class="wb-app-label">Hair Layers</span><span id="wb-tweak-hair-empty" class="wb-hint"></span><div id="wb-tweak-hair-row" class="wb-hair-row" hidden></div></div><div class="wb-btn-row"><button id="wb-tweak-compare" type="button" class="pxs-btn" aria-pressed="false">Compare</button><button id="wb-tweak-reset" type="button" class="pxs-btn">Reset</button></div><code id="wb-tweak-json" class="pxs-json-box" translate="no"></code><div class="wb-btn-row"><button id="wb-tweak-copy" type="button" class="pxs-btn pxs-btn-outline">Copy Delta</button><button id="wb-tweak-send" type="button" class="pxs-btn pxs-btn-primary" hidden>Send</button><button id="wb-tweak-save" type="button" class="pxs-btn pxs-btn-primary" hidden>Save</button></div><span id="wb-tweak-send-hint" class="wb-hint"></span></div></div></aside><nav id="wb-rail" class="pxs-rail"><button id="rail-vfx" type="button" class="pxs-rail-btn" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2 9.2 6.2 13.2 7.4 9.2 8.6 8 12.6 6.8 8.6 2.8 7.4 6.8 6.2Z"></path><circle cx="12.5" cy="3.5" r="0.7" fill="currentColor" stroke="none"></circle></svg><span id="rail-vfx-dot" class="pxs-rail-dot" hidden></span></button><button id="rail-tweak" type="button" class="pxs-rail-btn" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2.5" y1="4.5" x2="13.5" y2="4.5"></line><circle cx="6" cy="4.5" r="1.5" fill="var(--shell)"></circle><line x1="2.5" y1="8" x2="13.5" y2="8"></line><circle cx="10.5" cy="8" r="1.5" fill="var(--shell)"></circle><line x1="2.5" y1="11.5" x2="13.5" y2="11.5"></line><circle cx="5" cy="11.5" r="1.5" fill="var(--shell)"></circle></svg><span id="rail-tweak-dot" class="pxs-rail-dot" hidden></span></button><button id="rail-onion" type="button" class="pxs-rail-btn" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6.2" cy="8" r="4"></circle><circle cx="9.8" cy="8" r="4"></circle></svg></button><button id="rail-inspect" type="button" class="pxs-rail-btn" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="4.5"></circle><line x1="8" y1="1.8" x2="8" y2="4"></line><line x1="8" y1="12" x2="8" y2="14.2"></line><line x1="1.8" y1="8" x2="4" y2="8"></line><line x1="12" y1="8" x2="14.2" y2="8"></line></svg></button><button id="rail-export" type="button" class="pxs-rail-btn" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 5.5h2l1.2-2h4.6l1.2 2h2a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z"></path><circle cx="8" cy="9" r="2.2"></circle></svg></button></nav></div><section id="hub" class="hub-view" hidden><div class="hub-sec"><div class="hub-sec-head"><div class="hub-sec-title"><h2 id="hub-pipelines-title"></h2><span id="hub-pipelines-desc" class="hub-sec-desc"></span></div></div><div id="hub-pipelines-grid" class="hub-pipelines-grid"></div></div><div class="hub-sec"><div class="hub-sec-head"><div class="hub-sec-title"><h2 id="hub-modular-title"></h2><span id="hub-modular-desc" class="hub-sec-desc"></span></div></div><div id="hub-modular-grid" class="hub-modular-grid"></div></div><div class="hub-sec"><div class="hub-sec-head"><div class="hub-sec-title"><h2 id="hub-tmpl-title"></h2><span id="hub-tmpl-desc" class="hub-sec-desc"></span></div></div><div id="hub-tmpl-grid" class="hub-tmpl-grid"></div></div><div class="hub-sec"><div class="hub-sec-head"><div class="hub-sec-title"><h2 id="hub-skills-title"></h2><span id="hub-skills-desc" class="hub-sec-desc"></span></div></div><div id="hub-skills-grid" class="hub-skills-grid"></div></div><div class="hub-sec"><div class="hub-sec-head"><div class="hub-sec-title"><h2 id="hub-vfx-title"></h2><span id="hub-vfx-desc" class="hub-sec-desc"></span></div><div id="hub-vfx-filters" class="hub-filters" role="group"></div></div><div id="hub-vfx-grid" class="hub-vfx-grid"></div></div><div class="hub-sec"><div class="hub-sec-head"><div class="hub-sec-title"><h2 id="hub-ref-title"></h2></div></div><div class="hub-ref-grid"><div class="hub-ref-card"><h3 id="hub-actions-title"></h3><div id="hub-actions-list" class="hub-actions-grid"></div></div><div class="hub-ref-card"><h3 id="hub-luts-title"></h3><div id="hub-luts-list" style="display:flex;flex-direction:column;gap:8px"></div></div></div></div></section><div id="overlay-scrim" hidden></div><div id="export-modal" class="pxs-popover wb-export-modal" role="dialog" hidden><div class="popover-head"><strong id="export-title" class="popover-title"></strong><button id="export-close" type="button" class="pxs-btn pxs-btn-ghost popover-close">×</button></div><div class="popover-body"><div class="wb-field-row"><span id="export-format-label"></span><div class="pxs-seg" style="width:176px"><button id="export-fmt-png" type="button" aria-pressed="true">PNG</button><button id="export-fmt-gif" type="button" aria-pressed="false">GIF</button></div></div><div class="wb-field-row"><span id="export-scale-label"></span><div class="pxs-seg" style="width:140px"><button id="export-scale-1" type="button" aria-pressed="false">1×</button><button id="export-scale-2" type="button" aria-pressed="true">2×</button><button id="export-scale-4" type="button" aria-pressed="false">4×</button></div></div><div id="export-stage" class="pxs-stage wb-export-stage" data-backdrop="darkroom"><canvas id="export-canvas" class="pxs-canvas" width="128" height="64"></canvas></div><div class="wb-field-row"><span id="export-meta" class="pxs-mono" translate="no"></span><button id="export-download" type="button" class="pxs-btn pxs-btn-primary"></button></div></div></div><div id="vfx-modal" class="pxs-popover hub-modal" role="dialog" hidden><div class="popover-head"><span id="vfx-modal-title" class="popover-title"></span><button id="vfx-modal-close" type="button" class="pxs-btn pxs-btn-ghost popover-close">×</button></div><div class="popover-body"><div id="vfx-modal-stage" class="pxs-stage hub-modal-stage" data-backdrop="darkroom"><canvas id="vfx-modal-canvas" class="pxs-canvas" width="128" height="128"></canvas></div><div class="hub-modal-row"><span id="vfx-modal-meta" class="pxs-mono" style="font-size:11px;color:var(--ink-2)" translate="no"></span><div class="hub-modal-actions"><button id="vfx-speed-toggle" type="button" class="pxs-pill" aria-pressed="false">0.5×</button><button id="vfx-bd-toggle" type="button" class="pxs-pill" aria-pressed="false"></button></div></div><code id="vfx-modal-json" class="pxs-json-box" style="display:block" translate="no"></code><div class="hub-modal-actions"><button id="vfx-copy-id" type="button" class="pxs-btn"></button><button id="vfx-copy-bind" type="button" class="pxs-btn pxs-btn-primary"></button></div></div></div><div id="tmpl-modal" class="pxs-popover hub-modal" role="dialog" hidden><div class="popover-head"><div style="display:flex;align-items:center;gap:8px;min-width:0"><span id="tmpl-modal-title" class="popover-title pxs-truncate"></span><span id="tmpl-modal-badge" class="hub-ref-pill"></span></div><button id="tmpl-modal-close" type="button" class="pxs-btn pxs-btn-ghost popover-close">×</button></div><div class="popover-body"><div id="tmpl-modal-stage" class="pxs-stage hub-modal-stage" data-backdrop="darkroom"><canvas id="tmpl-modal-canvas" class="pxs-canvas" width="128" height="148"></canvas><div class="pxs-ground-line" aria-hidden="true"></div></div><div id="tmpl-modal-caps" style="font-size:11.5px;color:var(--ink-2)"></div><code id="tmpl-modal-cli" class="pxs-code-block" translate="no" style="padding:8px;font-size:11px"></code><div class="hub-modal-actions"><button id="tmpl-open-wb" type="button" class="pxs-btn pxs-btn-primary"></button><button id="tmpl-copy-prompt" type="button" class="pxs-btn"></button><button id="tmpl-copy-cli" type="button" class="pxs-btn"></button></div></div></div><div id="hub-toast" class="pxs-toast hub-toast" role="status" aria-live="polite" hidden></div><div id="details-popover" class="pxs-popover details-popover" role="dialog" hidden><div class="popover-head"><span id="details-title" class="popover-title">Details</span><button id="details-close" type="button" class="pxs-btn pxs-btn-ghost popover-close">×</button></div><div class="popover-body"><dl id="details-specs" class="spec-grid"></dl><div id="details-shortcuts"></div></div></div><div id="code-drawer" class="pxs-popover code-drawer" role="dialog" hidden><div class="popover-head"><div class="code-tabs" role="tablist"><button id="code-tab-html" type="button" class="code-tab" role="tab" aria-selected="true">HTML &lt;pxs-rig&gt;</button><button id="code-tab-js" type="button" class="code-tab" role="tab" aria-selected="false">JavaScript</button><button id="code-tab-react" type="button" class="code-tab" role="tab" aria-selected="false">React</button></div><button id="code-close" type="button" class="pxs-btn pxs-btn-ghost popover-close">×</button></div><div class="code-body"><span id="code-path" translate="no"></span><code id="code-snippet" class="pxs-code-block" translate="no"></code></div><div class="code-foot"><span class="rel-note" id="code-rel-note"></span><span id="code-status" role="status" aria-live="polite"></span><button id="code-copy" type="button" class="pxs-btn pxs-btn-outline header-btn">Copy</button></div></div></main><script>var PXSStudioUI=(()=>{var Cn=Object.defineProperty;var no=Object.getOwnPropertyDescriptor;var ro=Object.getOwnPropertyNames;var ao=Object.prototype.hasOwnProperty;var io=(e,t,n)=>t in e?Cn(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n;var oo=(e,t)=>{for(var n in t)Cn(e,n,{get:t[n],enumerable:!0})},so=(e,t,n,r)=>{if(t&&typeof t=="object"||typeof t=="function")for(let a of ro(t))!ao.call(e,a)&&a!==n&&Cn(e,a,{get:()=>t[a],enumerable:!(r=no(t,a))||r.enumerable});return e};var lo=e=>so(Cn({},"__esModule",{value:!0}),e);var I=(e,t,n)=>io(e,typeof t!="symbol"?t+"":t,n);var ns={};oo(ns,{ACTION_CATEGORY_SPECS:()=>mi,HUB_SKILLS:()=>fi,MAX_ZOOM:()=>bt,MODULAR_RECIPE_SPECS:()=>bi,PERSPECTIVE_LABELS:()=>Pr,PIPELINE_SPECS:()=>gi,RigPlayer:()=>Ht,SHARED_LUT_STRIPS:()=>hi,STARTER_TEMPLATE_SPECS:()=>pi,VFX_FILTER_KEYS:()=>Dn,buildDetailsSpecs:()=>Za,buildFramePlan:()=>Je,buildModularPrompt:()=>yi,buildRigSourceRef:()=>cn,buildShortcutHints:()=>Xa,buildStarterPrompt:()=>xi,buildUserMessagePayload:()=>ln,buildVfxBindJson:()=>yt,canSendChatMessage:()=>Da,clampZoom:()=>on,copyTextWithFallback:()=>dn,createBridge:()=>Ha,createCodeDrawer:()=>Ya,createDetailsPopover:()=>Ja,createI18n:()=>Ka,createRefineComposer:()=>ei,createStageModel:()=>za,createWorkbench:()=>Ei,decodeVfxAsset:()=>Nn,defaultStageMaterial:()=>_n,formatJsonCompact:()=>vt,isBuiltinRigSource:()=>Ar,markUntranslated:()=>Fn,paletteDisplayName:()=>An,renderFramePlan:()=>Vt,renderRigThumbnailCanvas:()=>ci,resolveLocale:()=>Tn,rigDisplayTitle:()=>Ua,sanitizeIdentifier:()=>se,translate:()=>G,vfxDisplayName:()=>Hn,vfxMatchesFilter:()=>Bn});var vr=["S","SE","E","NE","N","NW","W","SW"],ke="original",bt=6,wr=[.25,.5,1,1.5,2],Oa=["auto","charcoal","umber","chalk"],rt=4096,Ye=16*1024*1024,On=4096,Mn=4096,co={charcoal:"#1c1f26",umber:"#3b2616",chalk:"#f1efe9"};function on(e,t=1,n=6){let r=Number(e);return Number.isFinite(r)?Math.max(t,Math.min(n,Math.round(r))):t}function Pt(e,t){return!e||e==="none"?null:e==="auto"?t==="paper"?"#231a10":"#090b10":co[e]??null}function gt(e,t,n,r){let a=typeof e=="number"&&Number.isFinite(e)&&e>0?Math.floor(e):t;if(a>r)throw new Error(`${n} ${a} exceeds the ${r} pixel limit`);return a}function kr(e,t,n,r){let a=typeof t.height=="number"&&Number.isFinite(t.height)&&t.height>0&&t.height<=rt?Math.floor(t.height):n,i=gt(e,a,`${r} cell`,rt),o=gt(t.width,i,`${r} strip width`,Ye),d=gt(t.height,i,`${r} strip height`,rt);if(o*d>Ye)throw new Error(`${r} strip dimensions ${o}x${d} exceed the ${Ye} pixel limit`);let s=Math.max(1,Math.floor(o/i));if(s>On)throw new Error(`${r} frame count ${s} exceeds the ${On} frame limit`);return{cell:i,stripWidth:o,stripHeight:d,frameCount:s}}function uo(e){let t=atob(String(e||"")),n=new Uint8Array(t.length);for(let r=0;r<t.length;r++)n[r]=t.charCodeAt(r);return n}function Ln(e,t){let n=typeof e.codec=="string"&&e.codec.length>0?e.codec:"raw-b64/1",r=uo(typeof e.indices=="string"?e.indices:"");if(n==="raw-b64/1"){if(typeof t=="number"&&r.length!==t)throw new Error("raw-b64/1 length mismatch");if(r.length>Ye)throw new Error(`decoded sprite length ${r.length} exceeds the ${Ye} pixel limit`);return r}if(n!=="rle-b64/1")throw new Error("Unsupported indices codec: "+String(n));if(r.length%2!==0)throw new Error("rle-b64/1 truncated run/value pair");let a;if(typeof t=="number"){if(!Number.isInteger(t)||t<0||t>Ye)throw new Error(`declared sprite length ${t} exceeds the ${Ye} pixel limit`);a=t}else if(a=fo(r),a>Ye)throw new Error(`RLE decoded length ${a} exceeds the ${Ye} pixel limit`);let i=new Uint8Array(a),o=0;for(let d=0;d<r.length;d+=2){let s=r[d],u=r[d+1];if(s===0)throw new Error("rle-b64/1 invalid zero run");if(o+s>a)throw new Error("rle-b64/1 overrun");i.fill(u,o,o+s),o+=s}if(o!==a)throw new Error("rle-b64/1 decoded length mismatch");return i}function fo(e){let t=0;for(let n=0;n<e.length;n+=2)t+=e[n];return t}function Dt(e){if(!e||!e.directions||typeof e.directions!="object")return[];let t=Object.keys(e.directions),n=vr.filter(r=>t.includes(r));for(let r of t)n.includes(r)||n.push(r);return n}function Ze(e){return e&&e.actions&&typeof e.actions=="object"?Object.keys(e.actions):[]}function at(e,t,n){let r=Ze(e);if(r.length===0)return null;let a=t&&r.includes(t)?t:r.includes("idle")?"idle":r[0],i=e.actions[a];if(!i||typeof i!="object")return null;if(i.strip&&typeof i.strip.indices=="string")return{action:i,actionName:a,directionKey:null,entry:i,strip:i.strip,outfitSource:i.outfits&&typeof i.outfits=="object"?i.outfits:{}};if(i.directions&&typeof i.directions=="object"){let o=Object.keys(i.directions);if(o.length===0)return null;let d=n&&i.directions[n]?n:o.includes("S")?"S":o[0],s=[d,...o.filter(u=>u!==d)];for(let u of s){let p=i.directions[u];if(p&&p.strip&&typeof p.strip.indices=="string")return{action:i,actionName:a,directionKey:u,entry:p,strip:p.strip,outfitSource:p.outfits&&typeof p.outfits=="object"?p.outfits:i.outfits||{}}}}return null}function po(e,t,n){let r=Object.keys(t.outfitSource||{}),a=typeof n=="string"?n.trim():"",i="";a==="base"||a==="none"?i="":a&&r.includes(a)?i=a:typeof e.defaultOutfit=="string"&&r.includes(e.defaultOutfit)&&(i=e.defaultOutfit);let o=i&&t.outfitSource[i]||null;i&&!o&&(i="");let d=i&&e.outfits?e.outfits[i]:void 0,s=d&&d.composition==="complete"?"complete":"layered";return{id:i,composition:s,set:o}}function Xe(e,t,n){let r=typeof e=="string"&&e.length>0?e:ke,a=t&&t.luts?t.luts[r]:void 0;if(Array.isArray(a))return a;let i=n&&n.luts?n.luts[r]:void 0;return Array.isArray(i)?i:t&&Array.isArray(t.palette)?t.palette:n&&Array.isArray(n.palette)?n.palette:[]}function In(e,t){let n=gt(e.width,0,"sprite width",rt),r=gt(e.height,0,"sprite height",rt);if(!n||!r)throw new Error("indexed sprite is missing width or height");if(typeof e.indices!="string")throw new Error("indexed sprite is missing indices");let a=Ln(e,n*r),i=typeof e.transparentIndex=="number"?e.transparentIndex:t;return{width:n,height:r,indices:a,transparentIndex:i}}function Sr(e,t,n,r,a){let i=new Uint8Array(r*a);for(let o=0;o<a;o++)for(let d=0;d<r;d++){let s=n+d;i[o*r+d]=s>=0&&s<t?e[o*t+s]??0:0}return i}function Ea(e,t,n){let r=Array.isArray(e.sockets)&&e.sockets.length>0?e.sockets:Array.isArray(t.sockets)?t.sockets:[];if(r.length===0)return{};let a=r.find(i=>i&&i.frame===n+1)||r.find(i=>i&&i.frame===n)||r[n]||r[0];return a&&a.sockets&&typeof a.sockets=="object"?a.sockets:{}}function Cr(e,t){if(!e||typeof e!="object")return[];let n=[];for(let r of Object.keys(e)){let a=e[r];if(!a||!a.sprite||typeof a.sprite.indices!="string")continue;let i=typeof a.id=="string"&&a.id.length>0?a.id:r,o=typeof a.label=="string"&&a.label.trim().length>0?a.label:i,d=typeof a.socket=="string"?a.socket:"";n.push({id:i,label:o,socket:d,kind:t,item:a})}return n}function it(e){return Cr(e?.weapons,"weapon")}function Bt(e){return Cr(e?.hats,"hat")}function Ra(e,t,n){if(!e)return[];let a=at(e,t,n)?.entry.hairLayers?.frames;if(!Array.isArray(a)||a.length===0)return[];let i=[];for(let o of["hair_back","hair_bangs","hair_top"])a.some(d=>!!(d&&d[o]&&typeof d[o].indices=="string"))&&i.push(o);return i}function En(e,t,n,r,a){let i=Cr(n,r);if(i.length===0)return null;if(typeof a=="string"&&a.length>0){let o=i.find(d=>d.id===a||d.item===n?.[a]);if(o)return o}if(r==="weapon"){let o=typeof t.weaponSocket=="string"?t.weaponSocket:null;if(o){let u=i.find(p=>p.socket===o);if(u)return u}let d=e.slotSchema,s=d&&typeof d.primaryWeaponSlot=="string"?d.primaryWeaponSlot:null;if(s){let u=i.find(p=>p.socket===s);if(u)return u}}return i[0]}var La=e=>{let t=e?.slotOverrides;return t&&typeof t=="object"&&t.schemaVersion==="pxs-slot-overrides/1"?t:null},_t=e=>typeof e=="number"&&Number.isFinite(e)?e:0,Rn=e=>e==="back"||e==="front"?e:void 0;function xr(e,t){if(!e)return{dx:0,dy:0};let n=t.kind==="hat"?"headgear":t.socket==="hand_R"?"hand_R":t.socket||"weapon",r=e.slots?.[n]?.all??(t.kind==="weapon"&&n==="hand_R"?e.slots?.weapon?.all:void 0),a=e.items?.[t.id]?.all;return{dx:_t(r?.offset?.x)+_t(a?.offset?.x),dy:_t(r?.offset?.y)+_t(a?.offset?.y),ax:typeof a?.anchor?.x=="number"?a.anchor.x:typeof r?.anchor?.x=="number"?r.anchor.x:void 0,ay:typeof a?.anchor?.y=="number"?a.anchor.y:typeof r?.anchor?.y=="number"?r.anchor.y:void 0,layer:Rn(a?.layer)??Rn(r?.layer)}}function mo(e,t,n,r,a,i){let o=e.sprite;if(!o||typeof o.indices!="string")return null;let d=typeof e.socket=="string"?e.socket:"",s=d?t[d]:void 0;if(!s)return null;let u=In(o,typeof o.transparentIndex=="number"?o.transparentIndex:-1),p=i?.ax??(e.anchor&&typeof e.anchor.x=="number"?e.anchor.x:0),v=i?.ay??(e.anchor&&typeof e.anchor.y=="number"?e.anchor.y:0),y=(e.offset&&typeof e.offset.x=="number"?e.offset.x:0)+(i?.dx??0),C=(e.offset&&typeof e.offset.y=="number"?e.offset.y:0)+(i?.dy??0),w=_t(a?.dx),O=_t(a?.dy),A=Rn(a?.layer)??i?.layer??s.layer??(e.mount==="headwear"?"front":"back");return{kind:"gear",width:u.width,height:u.height,indices:u.indices,palette:Xe(n,o,r),transparentIndex:u.transparentIndex,x:Math.round(s.x+y+w-p),y:Math.round(s.y+C+O-v),z:A}}function ho(e,t,n,r){if(typeof e=="string"){if(e==="origin"||e==="center")return{x:n/2,y:r/2};if(e==="head_top")return t.head_top?{x:t.head_top.x,y:t.head_top.y}:{x:n/2,y:r*.22};if(e==="feet")return t.feet?{x:t.feet.x,y:t.feet.y}:{x:n/2,y:r*.88};let a=t[e];if(a)return{x:a.x,y:a.y};if(e==="weapon_tip"){let i=t.hand_main||t.main_hand||t.weapon||t.back;return i?{x:i.x,y:i.y}:{x:n*.65,y:r*.52}}return null}if(e&&typeof e=="object"){let a=e;return{x:typeof a.x=="number"?a.x:n/2,y:typeof a.y=="number"?a.y:r/2}}return{x:n/2,y:r/2}}function Na(e,t,n,r,a,i,o,d){if(!e||!e.assets)return null;let s=e.assets[t.vfxId],u=s&&s.strip;if(!s||!u||typeof u.indices!="string")return null;let{cell:p,stripWidth:v,stripHeight:y,frameCount:C}=kr(s.cell,u,32,"VFX"),w=typeof t.triggerFrame=="number"?t.triggerFrame:0,O=typeof d=="number"&&Number.isFinite(d)?Math.floor(d)-w:n-w,A=s.loop!==!1?(O%C+C)%C:Math.max(0,Math.min(C-1,O)),B=ho(t.anchor,r,i,o);if(!B)return null;let D=t.offset&&typeof t.offset.x=="number"?t.offset.x:0,N=t.offset&&typeof t.offset.y=="number"?t.offset.y:0,P=Ln(u,v*y);return{kind:"vfx",width:p,height:y,indices:Sr(P,v,A*p,p,y),palette:Xe(a,u,null),transparentIndex:typeof u.transparentIndex=="number"?u.transparentIndex:-1,x:Math.round(B.x-p/2+D),y:Math.round(B.y-y/2+N),z:t.layer==="front"?"front":"back"}}function go(e,t,n,r,a,i,o,d,s,u){if(!e||!e.assets)return[];let p=[];for(let v of vo(t,n,s,d)){if(u&&v.vfxId===u)continue;let y=Na(e,v,n,r,a,i,o);y&&p.push(y)}return p}function Je(e,t={}){let n=at(e,t.actionName,t.directionName);if(!n)throw new Error(\'Action "\'+(t.actionName||"idle")+\'" has no decodable strip\');let r=n.action,a=n.strip,i=typeof t.lutName=="string"&&t.lutName.length>0?t.lutName:ke,o=po(e,n,t.outfitName),{cell:d,stripWidth:s,stripHeight:u,frameCount:p}=kr(e.cell,a,64,"rig"),v=Object.keys(n.outfitSource||{}),y=typeof r.frameDurationMs=="number"&&r.frameDurationMs>0?r.frameDurationMs:180,C=r.loop!==!1,w=La(e),O=t.showWeapon===!0?En(e,r,e.weapons,"weapon",t.weaponId):null,A=t.showHeadgear===!0?En(e,r,e.hats,"hat",t.hatId):null,B=t.showVfx===!0&&!!t.vfxBank,D=t.vfxOverlay&&t.vfxOverlay.vfxId&&t.vfxBank?t.vfxOverlay:null,N=t.hairVisibility||null,P=(J,q,ue)=>{let le=Ea(n.entry,r,J),ge=[],U=[];if(B)for(let K of go(t.vfxBank,r,J,le,i,q,ue,n.actionName,w,D?.vfxId))(K.z==="front"?U:ge).push(K);if(D){let K=Na(t.vfxBank,{vfxId:D.vfxId,layer:D.layer==="back"?"back":"front",triggerFrame:typeof D.triggerFrame=="number"?D.triggerFrame:0,anchor:D.socket||"center",offset:{x:D.dx??0,y:D.dy??0}},J,le,i,q,ue,t.vfxOverlayFrame);K&&(K.z==="front"?U:ge).push(K)}for(let K of[O,A]){if(!K)continue;let ee=t.gearTweaks?t.gearTweaks[K.id]:null,W=mo(K.item,le,i,a,ee,xr(w,K));W&&(W.z==="front"?U:ge).push(W)}return{back:ge,front:U}};if(o.id&&o.composition==="complete"&&o.set&&Array.isArray(o.set.frames)&&o.set.frames.length>0){if(o.set.frames.length>On)throw new Error(`rig frame count ${o.set.frames.length} exceeds the ${On} frame limit`);let J=Xe(i,o.set,a),q=[],ue=d,le=u,ge=typeof o.set.transparentIndex=="number"?o.set.transparentIndex:-1,U=0;for(let K of o.set.frames){if(!K||typeof K.indices!="string")continue;let ee=In(K,ge);ue=ee.width,le=ee.height;let W=P(U,ee.width,ee.height);q.push({width:ee.width,height:ee.height,layers:[...W.back,{kind:"outfit",width:ee.width,height:ee.height,indices:ee.indices,palette:J,transparentIndex:ee.transparentIndex},...W.front]}),U++}if(q.length>0)return{actionName:n.actionName,directionKey:n.directionKey,outfit:o.id,composition:"complete",lut:i,frameCount:q.length,frameDuration:y,loop:C,frameW:ue,frameH:le,source:"outfit",outfitIds:v,frames:q}}let Y=Ln(a,s*u),X=Xe(i,a,null),E=typeof a.transparentIndex=="number"?a.transparentIndex:-1,V=o.set,te=V?Xe(i,V,a):[],Q=n.entry.hairLayers,ne=Q?Xe(i,Q,a):[],Pe=Q&&Array.isArray(Q.frames)?Q.frames:[],ae=V&&Array.isArray(V.frames)?V.frames:[],Re=typeof Q?.transparentIndex=="number"?Q.transparentIndex:-1,j=typeof V?.transparentIndex=="number"?V.transparentIndex:-1,Se=[],me=d,Ce=u;for(let J=0;J<p;J++){let q=[],ue=d,le=u,ge=P(J,d,u),U=(W,Le)=>{W>ue&&(ue=W),Le>le&&(le=Le)},K=Pe[J]||Pe.find(W=>W&&W.frame===J+1),ee=(W,Le)=>{if(!Le||typeof Le.indices!="string"||N&&N[W]===!1)return;let re=In(Le,Re);q.push({kind:W,width:re.width,height:re.height,indices:re.indices,palette:ne,transparentIndex:re.transparentIndex}),U(re.width,re.height)};for(let W of ge.back)q.push(W);if(K&&ee("hair_back",K.hair_back),q.push({kind:"base",width:d,height:u,indices:Sr(Y,s,J*d,d,u),palette:X,transparentIndex:E}),o.id&&V&&ae[J]&&typeof ae[J].indices=="string"){let W=In(ae[J],j);q.push({kind:"outfit",width:W.width,height:W.height,indices:W.indices,palette:te,transparentIndex:W.transparentIndex}),U(W.width,W.height)}K&&(ee("hair_bangs",K.hair_bangs),ee("hair_top",K.hair_top));for(let W of ge.front)q.push(W);ue>me&&(me=ue),le>Ce&&(Ce=le),Se.push({width:ue,height:le,layers:q})}return{actionName:n.actionName,directionKey:n.directionKey,outfit:o.id,composition:"layered",lut:i,frameCount:Se.length,frameDuration:y,loop:C,frameW:me,frameH:Ce,source:o.id?"composite":"base",outfitIds:v,frames:Se}}function Gt(e){return(t,n)=>{let r=e||(typeof document<"u"?document:void 0);if(!r)throw new Error("document is unavailable for canvas creation");let a=r.createElement("canvas");return a.width=t,a.height=n,a}}function Vt(e,t){return e.frames.map(n=>{gt(n.width,0,"frame width",rt),gt(n.height,0,"frame height",rt);let r=t(n.width,n.height);r.width=n.width,r.height=n.height;let a=r.getContext("2d");if(!a)throw new Error("2D canvas context is unavailable");let i=new Uint8ClampedArray(n.width*n.height*4);for(let d of n.layers){let{indices:s,width:u,height:p,palette:v,transparentIndex:y}=d,C=typeof d.x=="number"?Math.round(d.x):0,w=typeof d.y=="number"?Math.round(d.y):0,O=Math.max(0,-w),A=Math.min(p,n.height-w),B=Math.max(0,-C),D=Math.min(u,n.width-C);for(let N=O;N<A;N++)for(let P=B;P<D;P++){let Y=s[N*u+P];if(Y===y||Y>=v.length)continue;let X=v[Y];if(!X)continue;let E=((N+w)*n.width+(P+C))*4;i[E]=X[0],i[E+1]=X[1],i[E+2]=X[2],i[E+3]=255}}let o=a.createImageData(n.width,n.height);return o.data.set(i),a.putImageData(o,0,0),r})}function Ta(e){let t=e.startsWith("#")?e.slice(1):e;return t.length<6?[9,11,16]:[parseInt(t.slice(0,2),16)||0,parseInt(t.slice(2,4),16)||0,parseInt(t.slice(4,6),16)||0]}function Wt(e,t,n){let r=e.getContext("2d");if(!r||typeof r.getImageData!="function")return e;let a=e.width,i=e.height,o=r.getImageData(0,0,a,i).data,d=n(a,i);d.width=a,d.height=i;let s=d.getContext("2d");if(!s)return e;let u=s.createImageData(a,i),p=u.data,[v,y,C]=Ta(t);for(let w=0;w<i;w++)for(let O=0;O<a;O++){let A=(w*a+O)*4;o[A+3]>0?(p[A]=o[A],p[A+1]=o[A+1],p[A+2]=o[A+2],p[A+3]=o[A+3]):(O>0&&o[A-4+3]>0||O<a-1&&o[A+4+3]>0||w>0&&o[A-a*4+3]>0||w<i-1&&o[A+a*4+3]>0)&&(p[A]=v,p[A+1]=y,p[A+2]=C,p[A+3]=255)}return s.putImageData(u,0,0),d}function bo(e,t,n){let r=e.getContext("2d");if(!r||typeof r.getImageData!="function")return e;let a=e.width,i=e.height,o=r.getImageData(0,0,a,i).data,d=n(a,i);d.width=a,d.height=i;let s=d.getContext("2d");if(!s)return e;let u=s.createImageData(a,i),p=u.data,[v,y,C]=Ta(t);for(let w=0;w<o.length;w+=4)o[w+3]>0&&(p[w]=v,p[w+1]=y,p[w+2]=C,p[w+3]=o[w+3]);return s.putImageData(u,0,0),d}function Aa(e){let t={};e.gearId&&(t.gear=e.gearId);let n=typeof e.dx=="number"&&Number.isFinite(e.dx)?Math.round(e.dx):0,r=typeof e.dy=="number"&&Number.isFinite(e.dy)?Math.round(e.dy):0;if(n!==0&&(t.dx=n),r!==0&&(t.dy=r),(e.layer==="back"||e.layer==="front")&&(t.layer=e.layer),e.outline&&e.outline!=="none"&&e.outline!=="auto"&&(t.outline=e.outline),e.hairLayers){let a=["hair_back","hair_bangs","hair_top"].filter(i=>e.hairLayers[i]===!1);a.length>0&&(t.hiddenHairLayers=a)}return t}function yt(e){let t=typeof e.dx=="number"&&Number.isFinite(e.dx)?Math.round(e.dx):0,n=typeof e.dy=="number"&&Number.isFinite(e.dy)?Math.round(e.dy):0,r={vfxId:e.vfxId,anchor:e.socket||"center",layer:e.layer==="back"?"back":"front",triggerFrame:typeof e.triggerFrame=="number"&&Number.isFinite(e.triggerFrame)?Math.max(0,Math.floor(e.triggerFrame)):0};return(t!==0||n!==0)&&(r.offset={x:t,y:n}),r}function yo(e,t={}){let n=at(e,t.actionName,t.directionName);if(!n)return[];let r=Ea(n.entry,n.action,t.frameIndex??0),a=La(e),i=new Map;if(t.showWeapon){let d=En(e,n.action,e.weapons,"weapon",t.weaponId);d&&d.socket&&i.set(d.socket,{gearId:d.id,ov:xr(a,d),tweak:t.gearTweaks?.[d.id]})}if(t.showHeadgear){let d=En(e,n.action,e.hats,"hat",t.hatId);d&&d.socket&&i.set(d.socket,{gearId:d.id,ov:xr(a,d),tweak:t.gearTweaks?.[d.id]})}let o=[];for(let d of Object.keys(r)){let s=r[d];if(!s)continue;let u=i.get(d),p=(u?.ov.dx??0)+(u?.tweak?.dx??0),v=(u?.ov.dy??0)+(u?.tweak?.dy??0);o.push({id:d,label:d,x:s.x+p,y:s.y+v,layer:Rn(u?.tweak?.layer)??u?.ov.layer??(s.layer==="back"?"back":"front"),isGear:!!u})}return o}function Fa(e,t){let n=Math.max(.1,t.scale),r=t.frameW??t.viewportW,a=t.frameH??t.viewportH,i=Pa(t.viewportW,t.viewportH,t.offsetY,n,r,a),o=t.canvasW??i.canvasW,d=t.canvasH??i.canvasH,s=Math.round((o-i.drawW)/2),u=Math.round((d-i.canvasH)/2)+i.drawY,p=t.pillHeight??16,v=t.minGap??20,y=t.minTop??48,C=Math.max(y+40,t.maxBottom??d-96),w=t.margin??8,O=Math.round(u+(t.footPixelY??a)*n),A=t.measureLabel??(N=>Math.round(N.length*6+10)),B=e.map(N=>{let P=t.flipped?r-N.x:N.x,Y=Math.round(s+P*n),X=Math.round(u+N.y*n),E=`${N.label} (${Math.round(N.x)},${Math.round(N.y)})`,V=Math.max(24,Math.round(A(E))),te=P<r/2?"left":"right";return{pt:N,crossX:Y,crossY:X,tag:E,pillW:V,side:te,centerY:X}}),D=[];for(let N of["left","right"]){let P=B.filter(E=>E.side===N).sort((E,V)=>E.crossY-V.crossY);if(P.length===0)continue;let Y=y-v;for(let E of P)E.centerY=Math.max(y,Math.max(Y+v,E.crossY)),Y=E.centerY;let X=C+v;for(let E=P.length-1;E>=0;E--)P[E].centerY=Math.min(C,Math.min(X-v,P[E].centerY)),X=P[E].centerY;for(let E of P){let V=Math.round(E.centerY-p/2),te=N==="left"?Math.max(w,s-14-E.pillW):Math.min(o-w-E.pillW,s+i.drawW+14),Q=N==="left"?te+E.pillW:te,ne=N==="left"?Math.max(Q+3,E.crossX-6):Math.min(Q-3,E.crossX+6);D.push({id:E.pt.id,tag:E.tag,side:N,isGear:E.pt.isGear,crossX:E.crossX,crossY:E.crossY,elbowX:ne,anchorX:Q,pillX:te,pillY:V,pillW:E.pillW,pillH:p,centerY:E.centerY})}}return{pixelGrid:n>=4,baselineY:O,frameX:s,frameY:u,frameW:i.drawW,frameH:i.drawH,labels:D}}function sn(e,t={}){if(e.length===0)throw new Error("No frames available to export");let n=Math.max(1,Math.min(4,Math.round(t.scale??1))),r=t.createCanvas||Gt(),a=t.outlineHex?e.map(u=>Wt(u,t.outlineHex,r)):e,i=Math.max(...a.map(u=>u.width)),o=Math.max(...a.map(u=>u.height)),d=r(i*a.length*n,o*n);d.width=i*a.length*n,d.height=o*n;let s=d.getContext("2d");if(!s)throw new Error("2D canvas context is unavailable");s.imageSmoothingEnabled=!1,s.clearRect(0,0,d.width,d.height);for(let u=0;u<a.length;u++){let p=a[u],v=u*i*n;t.flipped&&typeof s.save=="function"&&typeof s.translate=="function"&&typeof s.scale=="function"&&typeof s.restore=="function"?(s.save(),s.translate(v+i*n,0),s.scale(-1,1),s.drawImage(p,0,0,p.width*n,p.height*n),s.restore()):s.drawImage(p,v,0,p.width*n,p.height*n)}return d}function xo(e,t={}){let n=sn(e,t);if(typeof n.toDataURL!="function")throw new Error("Canvas toDataURL is unavailable");return n.toDataURL("image/png")}function Nn(e,t,n){let r=e.strip;if(!r||typeof r.indices!="string")throw new Error("VFX asset is missing strip");let{cell:a,stripWidth:i,stripHeight:o,frameCount:d}=kr(e.cell,r,32,"VFX"),s=Ln(r,i*o),u=Xe(t||ke,r,null),p=typeof r.transparentIndex=="number"?r.transparentIndex:-1,v=[];for(let C=0;C<d;C++)v.push({width:a,height:o,layers:[{kind:"vfx",width:a,height:o,indices:Sr(s,i,C*a,a,o),palette:u,transparentIndex:p}]});let y={actionName:"vfx",directionKey:null,outfit:"",composition:"layered",lut:t||ke,frameCount:d,frameDuration:typeof e.frameDurationMs=="number"&&e.frameDurationMs>0?e.frameDurationMs:70,loop:e.loop!==!1,frameW:a,frameH:o,source:"base",outfitIds:[],frames:v};return{id:typeof e.id=="string"?e.id:"",label:typeof e.label=="string"?e.label:typeof e.id=="string"?e.id:"",frames:Vt(y,n),frameDuration:y.frameDuration,loop:y.loop,cell:a,frameW:a,frameH:o,frameCount:d}}function vo(e,t,n,r){let a=n?.vfx;return(r&&a&&Object.hasOwn(a,r)&&Array.isArray(a[r])?a[r]:e&&e.taxonomy&&Array.isArray(e.taxonomy.vfxRefs)?e.taxonomy.vfxRefs:[]).filter(o=>!(!o||typeof o.vfxId!="string"||typeof o.triggerFrame=="number"&&t<o.triggerFrame||typeof o.endFrame=="number"&&t>o.endFrame))}function ht(e){return String(e).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}function _a(e){let t=String(e.id??"rig"),n=e.src||`/api/rigs/${encodeURIComponent(t)}`,r=`pxs-rig-${t.replace(/[^a-zA-Z0-9_-]/g,"_")}`,a=Number.isFinite(Number(e.scale))&&Number(e.scale)>0?Number(e.scale):4,i=String(e.action??"idle"),o=String(e.direction??"S"),d=String(e.palette??ke),s=String(e.outfit??"none"),u=[`id="${ht(r)}"`,`src="${ht(n)}"`,`action="${ht(i)}"`,`direction="${ht(o)}"`,`palette="${ht(d)}"`,`outfit="${ht(s)}"`,`scale="${ht(a)}"`].join(" "),p=[`action: ${JSON.stringify(i)}`,`direction: ${JSON.stringify(o)}`,`palette: ${JSON.stringify(d)}`,`outfit: ${JSON.stringify(s)}`,`scale: ${a}`].join(", "),v=["import { loadRig, mountRig } from \'pxs-gen\';",`const bundle = await loadRig(${JSON.stringify(n)});`,"const canvas = document.createElement(\'canvas\');",`canvas.id = ${JSON.stringify(`${r}-canvas`)};`,"document.body.append(canvas);",`mountRig(canvas, bundle, { ${p} });`].join(`\n`);return{html:`<pxs-rig ${u}></pxs-rig>`,js:v}}function wo(e,t,n,r){if(n<=0)return 0;let a=Math.max(1,t),i=Math.floor(e/a);return r?(i%n+n)%n:Math.max(0,Math.min(i,n-1))}function ko(e,t,n,r,a,i){if(!i||r<=0)return{elapsed:e,playing:i};let o=e+t,d=i;if(!a){let s=Math.max(0,r-1)*n;o>=s+n&&(o=s,d=!1)}return{elapsed:o,playing:d}}function xt(e){let t=e.viewport&&typeof e.viewport=="object"?e.viewport:{},n=typeof e.cell=="number"&&Number.isFinite(e.cell)&&e.cell>0?Math.min(rt,Math.floor(e.cell)):64,r=typeof t.width=="number"&&Number.isFinite(t.width)&&t.width>0?t.width:n,a=typeof t.height=="number"&&Number.isFinite(t.height)&&t.height>0?t.height:r,i=Math.min(Mn,r),o=Math.min(Mn,a),d=typeof t.baseOffsetY=="number"&&Number.isFinite(t.baseOffsetY)?t.baseOffsetY:0,s=Math.max(-Mn,Math.min(Mn,d));return{viewportW:i,viewportH:o,offsetY:s}}function So(e,t,n=240,r=6){return Math.max(1,Math.min(r,Math.floor(n/Math.max(1,e,t))))}function Pa(e,t,n,r,a,i){let o=Math.max(.1,r);return{viewportW:e,viewportH:t,offsetY:n,scale:o,canvasW:Math.max(1,Math.round(e*o)),canvasH:Math.max(1,Math.round(t*o)),frameW:a,frameH:i,drawX:Math.max(0,Math.round((e-a)/2*o)),drawY:Math.round(n*o),drawW:Math.max(1,Math.round(a*o)),drawH:Math.max(1,Math.round(i*o))}}var Ht=class{constructor(t,n={}){I(this,"canvas");I(this,"ctx");I(this,"createCanvas");I(this,"maxScale");I(this,"minScale");I(this,"onFrame");I(this,"rig",null);I(this,"actionName",null);I(this,"directionKey",null);I(this,"requestedOutfit","");I(this,"lut",ke);I(this,"scale",1);I(this,"playing",!0);I(this,"flipped",!1);I(this,"playbackSpeed",1);I(this,"forceLoop",!1);I(this,"showWeapon",!1);I(this,"showHeadgear",!1);I(this,"showVfx",!1);I(this,"weaponId",null);I(this,"hatId",null);I(this,"onionSkin",!1);I(this,"onionPrevColor","#38bdf8");I(this,"onionNextColor","#f59e0b");I(this,"outlinePreset","none");I(this,"outlineBackdrop","darkroom");I(this,"gearTweaks",{});I(this,"comparingOriginal",!1);I(this,"hairVisibility",{});I(this,"vfxOverlay",null);I(this,"vfxOverlayFrame",null);I(this,"vfxBank",null);I(this,"elapsed",0);I(this,"lastTs",0);I(this,"raf",0);I(this,"plan",null);I(this,"frames",[]);I(this,"frameDuration",180);I(this,"loop",!0);I(this,"frameW",0);I(this,"frameH",0);I(this,"viewportW",64);I(this,"viewportH",64);I(this,"offsetY",0);I(this,"cache",new Map);I(this,"postCache",new Map);this.canvas=t;let r=t.getContext("2d");if(!r)throw new Error("2D canvas context is unavailable");this.ctx=r,this.createCanvas=n.createCanvas||Gt(n.document),this.maxScale=typeof n.maxScale=="number"&&n.maxScale>0?n.maxScale:6,this.minScale=typeof n.minScale=="number"&&n.minScale>0?n.minScale:1,this.scale=typeof n.scale=="number"&&n.scale>0?n.scale:1,this.vfxBank=n.vfxBank??null,this.onFrame=n.onFrame}setRig(t,n={}){let r=Ze(t);if(r.length===0)throw new Error("rig has no actions");this.stop(),this.rig=t,this.cache.clear(),this.postCache.clear(),this.weaponId=null,this.hatId=null,this.gearTweaks={},this.comparingOriginal=!1,this.hairVisibility={},this.vfxOverlay=null,this.vfxOverlayFrame=null;let a=n.actionName&&r.includes(n.actionName)?n.actionName:r.includes("idle")?"idle":r[0],i=xt(t);this.viewportW=i.viewportW,this.viewportH=i.viewportH,this.offsetY=i.offsetY,this.lut=n.lutName||ke,this.requestedOutfit=n.outfitName||"",this.actionName=a,this.directionKey=this.pickDirection(a,n.directionName||null),n.keepScale||(this.scale=Math.max(this.minScale,Math.min(this.maxScale,So(this.viewportW,this.viewportH,240,this.maxScale)))),this.elapsed=0,this.lastTs=0,this.playing=!0,this.applyFrames(),this.draw()}pickDirection(t,n){let r=this.rig&&this.rig.actions?this.rig.actions[t]:void 0,a=Dt(r);return a.length===0?null:n&&a.includes(n)?n:a.includes("S")?"S":a[0]}actions(){return Ze(this.rig)}directions(){let t=this.rig&&this.rig.actions&&this.actionName?this.rig.actions[this.actionName]:void 0;return Dt(t)}outfits(){return this.plan?this.plan.outfitIds.slice():[]}resolvedOutfit(){return this.plan?this.plan.outfit:""}resolvedComposition(){return this.plan?this.plan.composition:"layered"}frameCount(){return this.frames.length}selectAction(t){this.rig&&this.actions().includes(t)&&(this.actionName=t,this.directionKey=this.pickDirection(t,this.directionKey),this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectDirection(t){!this.rig||!this.actionName||this.directions().includes(t)&&(this.directionKey=t,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectOutfit(t){this.requestedOutfit=t||"",this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}selectLut(t){this.lut=t||ke,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}setScale(t){let n=Number(t);!Number.isFinite(n)||n<this.minScale||(this.scale=Math.min(this.maxScale,n),this.draw())}setShowWeapon(t){this.showWeapon=!!t,this.refreshFrames()}setShowHeadgear(t){this.showHeadgear=!!t,this.refreshFrames()}setShowVfx(t){this.showVfx=!!t,this.refreshFrames()}listWeapons(){return it(this.rig)}setWeaponId(t){this.weaponId=t&&t.length>0?t:null,this.showWeapon=!!this.weaponId,this.refreshFrames(!0)}setHatId(t){this.hatId=t&&t.length>0?t:null,this.showHeadgear=!!this.hatId,this.refreshFrames(!0)}setPlaybackSpeed(t){let n=Number(t);!Number.isFinite(n)||n<=0||(this.playbackSpeed=Math.max(.1,Math.min(4,n)))}setForceLoop(t){this.forceLoop=!!t}effectiveLoop(){return this.loop||this.forceLoop}setOnionSkin(t){this.onionSkin=!!t,this.draw()}setOnionColors(t,n){t&&(this.onionPrevColor=t),n&&(this.onionNextColor=n),this.postCache.clear(),this.onionSkin&&this.draw()}setOutlinePreset(t,n){this.outlinePreset=t,n&&(this.outlineBackdrop=n),this.postCache.clear(),this.draw()}setOutlineBackdrop(t){this.outlineBackdrop!==t&&(this.outlineBackdrop=t,this.outlinePreset==="auto"&&(this.postCache.clear(),this.draw()))}setGearTweak(t,n){let r=this.gearTweaks[t]||{dx:0,dy:0,layer:null};this.gearTweaks[t]={dx:typeof n.dx=="number"&&Number.isFinite(n.dx)?Math.round(n.dx):r.dx,dy:typeof n.dy=="number"&&Number.isFinite(n.dy)?Math.round(n.dy):r.dy,layer:n.layer!==void 0?n.layer:r.layer},this.refreshFrames(!0)}resetGearTweak(t){delete this.gearTweaks[t],this.refreshFrames(!0)}clearGearTweaks(){this.gearTweaks={},this.refreshFrames(!0)}setComparingOriginal(t){let n=!!t;this.comparingOriginal!==n&&(this.comparingOriginal=n,this.refreshFrames(!0))}setHairLayerVisibility(t,n){this.hairVisibility[t]=!!n,this.refreshFrames(!0)}setVfxOverlay(t){this.vfxOverlay=t&&t.vfxId?{...t}:null,this.refreshFrames(!0)}setVfxOverlayFrame(t){this.vfxOverlayFrame=typeof t=="number"&&Number.isFinite(t)?Math.floor(t):null,this.vfxOverlay&&this.refreshFrames(!0)}getInspectPoints(){return this.rig?yo(this.rig,{actionName:this.actionName,directionName:this.directionKey,frameIndex:this.currentFrameIndex(),weaponId:this.weaponId,hatId:this.hatId,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,gearTweaks:this.comparingOriginal?null:this.gearTweaks}):[]}exportSpriteStrip(t=1){let n=this.comparingOriginal?null:Pt(this.outlinePreset,this.outlineBackdrop);return sn(this.frames,{scale:t,outlineHex:n,flipped:this.flipped,createCanvas:this.createCanvas})}exportSpriteStripDataUrl(t=1){let n=this.comparingOriginal?null:Pt(this.outlinePreset,this.outlineBackdrop);return xo(this.frames,{scale:t,outlineHex:n,flipped:this.flipped,createCanvas:this.createCanvas})}setFlip(t){this.flipped=!!t,this.draw()}toggleFlip(){return this.flipped=!this.flipped,this.draw(),this.flipped}refreshFrames(t=!1){t||(this.elapsed=0,this.lastTs=0),this.postCache.clear(),this.applyFrames(),this.draw()}currentCacheKey(){let t=this.comparingOriginal?"orig":JSON.stringify(this.gearTweaks),n=JSON.stringify(this.hairVisibility),r=this.vfxOverlay?`${this.vfxOverlay.vfxId}:${this.vfxOverlay.socket||""}:${this.vfxOverlay.layer||""}:${this.vfxOverlay.triggerFrame||0}:${this.vfxOverlay.dx||0}:${this.vfxOverlay.dy||0}:${this.vfxOverlayFrame??""}`:"-";return[this.actionName,this.directionKey||"-",this.lut,this.requestedOutfit||"-",this.showWeapon?`w:${this.weaponId||"*"}`:"-",this.showHeadgear?`h:${this.hatId||"*"}`:"-",this.showVfx?"v":"-",t,n,r].join("|")}applyFrames(){if(!this.rig||!this.actionName)return;let t=this.currentCacheKey(),n=this.cache.get(t);if(!n){this.cache.size>24&&this.cache.clear();let r=Je(this.rig,{actionName:this.actionName,directionName:this.directionKey,outfitName:this.requestedOutfit,lutName:this.lut,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,showVfx:this.showVfx,vfxBank:this.vfxBank,weaponId:this.weaponId,hatId:this.hatId,gearTweaks:this.comparingOriginal?null:this.gearTweaks,hairVisibility:this.hairVisibility,vfxOverlay:this.vfxOverlay,vfxOverlayFrame:this.vfxOverlayFrame}),a=Vt(r,this.createCanvas);n={plan:r,frames:a},this.cache.set(t,n)}this.plan=n.plan,this.frames=n.frames,this.frameDuration=n.plan.frameDuration,this.loop=n.plan.loop,this.frameW=n.plan.frameW,this.frameH=n.plan.frameH,n.plan.directionKey&&n.plan.directionKey!==this.directionKey&&(this.directionKey=n.plan.directionKey)}currentFrameIndex(){return wo(this.elapsed,this.frameDuration,this.frames.length,this.effectiveLoop())}postFrame(t,n,r,a){let i=`${t}|${this.currentCacheKey()}|${n}|${a}`,o=this.postCache.get(i);if(o)return o;this.postCache.size>48&&this.postCache.clear();let d=t==="outline"?Wt(r,a,this.createCanvas):bo(r,a,this.createCanvas);return this.postCache.set(i,d),d}draw(){if(this.frames.length===0)return;let t=this.frames.length,n=Math.max(0,Math.min(t-1,this.currentFrameIndex())),r=this.frames[n],a=this.comparingOriginal?null:Pt(this.outlinePreset,this.outlineBackdrop),i=a?this.postFrame("outline",n,r,a):r,o=Pa(this.viewportW,this.viewportH,this.offsetY,this.scale,this.frameW,this.frameH);(this.canvas.width!==o.canvasW||this.canvas.height!==o.canvasH)&&(this.canvas.width=o.canvasW,this.canvas.height=o.canvasH),this.ctx.imageSmoothingEnabled=!1,this.ctx.clearRect(0,0,o.canvasW,o.canvasH);let d=this.flipped&&typeof this.ctx.save=="function"&&typeof this.ctx.translate=="function"&&typeof this.ctx.scale=="function"&&typeof this.ctx.restore=="function";d&&(this.ctx.save(),this.ctx.translate(o.canvasW,0),this.ctx.scale(-1,1));let s=typeof this.ctx.globalAlpha=="number";if(this.onionSkin&&t>1){let u=(n-1+t)%t,p=(n+1)%t,v=this.postFrame("prev",u,this.frames[u],this.onionPrevColor),y=this.postFrame("next",p,this.frames[p],this.onionNextColor);s&&(this.ctx.globalAlpha=.34),this.ctx.drawImage(v,o.drawX,o.drawY,o.drawW,o.drawH),s&&(this.ctx.globalAlpha=.28),this.ctx.drawImage(y,o.drawX,o.drawY,o.drawW,o.drawH),s&&(this.ctx.globalAlpha=1)}this.ctx.drawImage(i,o.drawX,o.drawY,o.drawW,o.drawH),d&&this.ctx.restore(),this.onFrame&&this.onFrame(n,t)}play(){if(!this.playing){let t=this.frames.length;!this.effectiveLoop()&&this.elapsed>=this.frameDuration*Math.max(0,t-1)&&(this.elapsed=0),this.lastTs=0}return this.playing=!0,this.startLoop(),!0}pause(){return this.playing=!1,!1}toggle(){return this.playing?this.pause():this.play()}stepFrame(t=1){this.playing=!1;let n=this.frames.length;if(n===0)return;let a=((this.currentFrameIndex()+t)%n+n)%n;this.elapsed=a*this.frameDuration,this.lastTs=0,this.draw()}seekFrame(t,n=!1){n||(this.playing=!1);let r=this.frames.length;if(r===0)return;let a=Math.max(0,Math.min(r-1,Math.floor(t)));this.elapsed=a*this.frameDuration,this.lastTs=0,this.draw()}setFrameIndex(t,n=!1){this.seekFrame(t,n)}startLoop(){this.raf||!this.rig||typeof requestAnimationFrame=="function"&&(this.raf=requestAnimationFrame(t=>this.tick(t)))}tick(t){this.raf=0,this.lastTs===0&&(this.lastTs=t);let n=Math.min(250,Math.max(0,t-this.lastTs));if(this.lastTs=t,this.playing&&this.frames.length>0){let r=this.currentFrameIndex(),a=ko(this.elapsed,n*this.playbackSpeed,this.frameDuration,this.frames.length,this.effectiveLoop(),this.playing);this.elapsed=a.elapsed,this.playing=a.playing,(this.currentFrameIndex()!==r||!this.playing)&&this.draw()}this.rig&&this.playing&&(this.raf=requestAnimationFrame(r=>this.tick(r)))}stop(){this.raf&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(this.raf),this.raf=0}};function oe(e){return e!==null&&typeof e=="object"&&!Array.isArray(e)}var Co="2026-01-26",Or="ui/message",Mr="ui/notifications/host-context-changed",Mo="com.google.antigravity/resources";function ln(e){return{role:"user",content:[{type:"text",text:String(e)}]}}function se(e,t=64){let n=String(e??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim();return n.length>t?n.slice(0,Math.max(1,t-3))+"...":n}function Da(e,t){if(!oe(e))return!1;let n=e.message;return oe(n)&&t!=="global"}function Io(e){if(!oe(e))return!1;let t=e[Mo];return oe(t)&&!!t.write}var Ir=class{constructor(t={}){I(this,"pending",new Map);I(this,"handlers",new Map);I(this,"win");I(this,"postFn");I(this,"timeoutMs");I(this,"setTimer");I(this,"clearTimer");I(this,"seq",0);I(this,"closed",!1);I(this,"hostCapabilities",{});I(this,"hostContext",{});I(this,"hostWritable",!1);I(this,"onMessageBound");this.win=t.window!==void 0?t.window:typeof window<"u"?window:null,this.postFn=t.postMessage,this.timeoutMs=typeof t.timeoutMs=="number"&&t.timeoutMs>0?t.timeoutMs:15e3;let n=typeof setTimeout=="function"?setTimeout:void 0,r=typeof clearTimeout=="function"?clearTimeout:void 0;this.setTimer=t.setTimer||(n?(i,o)=>n(i,o):()=>{});let a=r?i=>r(i):()=>{};this.clearTimer=t.clearTimer||a,this.onMessageBound=i=>this.handleIncoming(i&&i.data),this.win&&typeof this.win.addEventListener=="function"&&this.win.addEventListener("message",this.onMessageBound)}post(t){if(this.postFn){this.postFn(t);return}this.win?.parent&&typeof this.win.parent.postMessage=="function"&&this.win.parent.postMessage(t,"*")}handleIncoming(t){if(!oe(t)||t.jsonrpc!=="2.0")return;let n=typeof t.id=="string"||typeof t.id=="number"||t.id===null?t.id:void 0;if(n!=null&&this.pending.has(n)){let r=this.pending.get(n);this.pending.delete(n),r.timer!==void 0&&this.clearTimer(r.timer),oe(t.error)?r.reject(new Error(String(t.error.message||"Host error"))):r.resolve(t.result);return}if(typeof t.method=="string"&&t.method.length>0){let r=oe(t.params)?t.params:{};t.method===Mr&&this.adoptHostContext(r);let a=t.method===Mr?{...this.hostContext}:r,i=this.handlers.get(t.method);if(i)for(let d of[...i])d(a);let o=this.handlers.get("*");if(o)for(let d of[...o])d({method:t.method,params:a})}}adoptHostContext(t){this.hostContext={...this.hostContext,...t},typeof t.theme=="string"&&typeof document<"u"&&document.documentElement&&(document.documentElement.dataset.theme=t.theme),this.hostWritable=Io(this.hostContext)}request(t,n,r){if(this.closed)return Promise.reject(new Error("Bridge is closed"));let a=++this.seq;return new Promise((i,o)=>{let d=typeof r=="number"&&r>0?r:this.timeoutMs,s=this.setTimer(()=>{this.pending.has(a)&&(this.pending.delete(a),o(new Error(`Host request timed out: ${t}`)))},d);this.pending.set(a,{resolve:p=>i(p),reject:o,timer:s});let u={jsonrpc:"2.0",id:a,method:t};n!==void 0&&(u.params=n),this.post(u)})}notify(t,n){if(this.closed)return;let r={jsonrpc:"2.0",method:t};n!==void 0&&(r.params=n),this.post(r)}on(t,n){let r=this.handlers.get(t);return r||(r=new Set,this.handlers.set(t,r)),r.add(n),()=>{r.delete(n)}}onHostContextChanged(t){return this.on(Mr,n=>t(n))}async initialize(t,n,r){let a=await this.request("ui/initialize",{protocolVersion:Co,appInfo:{name:t,version:n},appCapabilities:{availableDisplayModes:r||["inline","fullscreen","pip"]}}),i=oe(a)?a:{};return oe(i.hostCapabilities)&&(this.hostCapabilities=i.hostCapabilities),oe(i.hostContext)&&this.adoptHostContext(i.hostContext),this.notify("ui/notifications/initialized",{}),a}sendMessage(t){return this.request(Or,ln(t))}sendSizeChanged(t,n){this.notify("ui/notifications/size-changed",{width:Math.max(1,Math.ceil(t)||360),height:Math.max(1,Math.ceil(n)||240)})}pendingCount(){return this.pending.size}close(){if(!this.closed){this.closed=!0,this.win&&typeof this.win.removeEventListener=="function"&&this.win.removeEventListener("message",this.onMessageBound);for(let[,t]of this.pending)t.timer!==void 0&&this.clearTimer(t.timer),t.reject(new Error("Bridge closed"));this.pending.clear(),this.handlers.clear()}}};function Ha(e){return new Ir(e)}var Va="en-US";function Tn(e,t){let n=t!==void 0?t:typeof navigator<"u"?navigator:void 0,r=[e];n&&(Array.isArray(n.languages)&&n.languages.length>0&&r.push(n.languages[0]),r.push(n.language));for(let a of r){if(typeof a!="string")continue;let i=a.trim();if(i)return/^zh/i.test(i)?"zh-CN":"en-US"}return Va}function Ba(e,t){let n=oe(e)?e:{};return Tn(n.locale,t)}var Wa={useInProject:"Use in Project",refine:"Refine…",getCode:"Get Code",details:"Details",send:"Send",cancel:"Cancel",copy:"Copy",copied:"Copied",close:"Close",play:"Play",pause:"Pause",prevFrame:"Previous frame",nextFrame:"Next frame",flip:"Flip horizontal",zoomOut:"Zoom out",zoomIn:"Zoom in",zoomAuto:"Auto fit",backdrop:"Backdrop",bdDarkroom:"Darkroom backdrop",bdPaper:"Warm paper backdrop",bdAlpha:"Alpha grid backdrop",motion:"Motion",direction:"Direction",palette:"Palette",outfit:"Outfit",baseOutfit:"Base body",layers:"Layers",weapon:"Weapon",headgear:"Headgear",vfx:"VFX",vfxHintOn:"VFX overlay enabled",vfxHintIdle:"Visible on run, skid, roll, exhaust, attack, cast",fullHeadHint:"Full-head outfit covers standard headgear slot",frameOf:"Frame {i} / {n}",defaultOutfitClean:"Matches saved default outfit",dirtyOutfitLabel:"Unsaved default outfit change",baseBodyCannotSave:"Base body cannot be saved as default",readOnlySaveHint:"Host is read-only — cannot save",timelineLabel:"Frame timeline",frameLabel:"Frame {n}",saveDefaultOutfit:"Save as Default Outfit",saving:"Saving…",savedDefaultOutfit:"Saved as default outfit",saveOverrides:"Save",savedOverrides:"Saved overrides",saveReadOnlyBuiltin:"Built-in demo is read-only",saveConflict:"File changed on disk — reload first",conflictTitle:"File changed on disk since you opened it.",reloadFile:"Reload File",conflictReloaded:"Reloaded latest file from disk",emptyTitle:"No project characters yet",emptyDesc:"Ask the agent to generate a character, or browse a Starter Demo to test playback right away.",emptyCta:"Open Starter Demo",refinePlaceholder:"Describe what to adjust…",chipSilhouette:"Silhouette",chipMotion:"Motion",chipColors:"Colors",chipOutfit:"Outfit",catLocomotion:"Locomotion",catCombat:"Combat",catDefense:"Defense",catReaction:"Reaction",catOther:"Other",palOriginal:"Original",palEmber:"Ember",palFrost:"Frost",palForest:"Forest",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"Relative path from workspace",builtinCodeNote:"Built-in demo (not a workspace file)",specTitle:"Specs",specId:"ID",specPipeline:"Pipeline",pipelineModular:"Zero-AIGC Modular 64×64",pipelineNb3:"PXS-Rig (AIGC-Native / Starter)",specProfile:"Profile",specCell:"Cell",specViewport:"Viewport",specActions:"Actions",specOutfits:"Outfits",specFrameDuration:"Frame Duration",specSchema:"Format",specSize:"File Size",specPath:"Path",shortcutsTitle:"Shortcuts",kbSpace:"Play / Pause",kbArrows:"Step frames",kbFlip:"Flip",kbBg:"Backdrop",kbEsc:"Close panel",kbEnter:"Send note",yourProject:"Your Project",starterDemos:"Starter Demos",refresh:"Refresh list",switchChar:"Switch character",switchAction:"Switch motion",projectRigs:"Project Rigs",library:"Library",open1to1:"Inspect 1:1",openInWorkbench:"Playtest in Workbench",backToHub:"← Global Hub",modularRefBadge:"Zero-AIGC Modular 64",modularGroupLabel:"Zero-AIGC Modular 64×64",hubTitle:"PXS Global Hub",hubSubtitle:"Cross-project shared assets & skills · no workspace needed",secPipelines:"Two Creation Pipelines · One PXS-Rig Protocol",secPipelinesDesc:"Both pipelines emit identical .pxsrig bundles for Studio and runtime",secModular:"Zero-AIGC 64×64 Modular Recipes",secModularDesc:"Compiled live · 11 listed → 13 compiled actions · zero AIGC calls",secSkills:"Skills Quick Start",secSkillsDesc:"One-click starter prompts to paste into chat",copyPrompt:"Copy Prompt",secVfx:"Shared VFX Library",secVfxDesc:"19 public pxs-vfx assets · animated grid",vfxFilterAll:"All",vfxFilterLoop:"Loop",vfxFilterOnce:"Once",vfxFilterCombat:"Combat",vfxFilterMove:"Move & Env",secProfiles:"AIGC-Native Starter Templates",secProfilesDesc:"8 built-in specs · loaded on demand",starterRefBadge:"Starter reference",starterCliLabel:"CLI command",copyCliCmd:"Copy CLI Command",secRef:"Shared Reference",secActions:"Action Categories (14)",secPalettes:"Shared Palettes (4)",vfxLoop:"Loop",vfxOnce:"One-shot",vfxFrames:"{n} frames",vfxDuration:"{ms} ms/frame",vfxCopyId:"Copy VFX ID",vfxCopyBind:"Copy Binding JSON",appearance:"Appearance",appearanceCollapse:"Collapse appearance panel",appearanceExpand:"Expand appearance panel",speed:"Playback speed",loopToggle:"Loop playback",scrubTimeline:"Scrub frame timeline",railVfx:"Shared VFX Library",railTweak:"Socket & Layer Tweak",railOnion:"Onion Skin",railInspect:"Inspect Overlay",railExport:"Export PNG & GIF",vfxDrawerEmpty:"Select a VFX card to overlay it live on the character.",vfxSocket:"Socket",vfxLayer:"Layer",vfxTriggerFrame:"Trigger frame",vfxClear:"Clear Overlay",vfxSendBind:"Send Binding JSON",tweakTargetGear:"Target gear",tweakDragHint:"Drag on canvas or use Arrow keys (±1px / Shift ±5px)",tweakLayer:"Layer",layerBack:"Back",layerFront:"Front",tweakOutline:"1px Outline",outlineNone:"None",outlineAuto:"Auto",outlineCharcoal:"Charcoal",outlineUmber:"Umber",outlineChalk:"Chalk",hairLayersTitle:"Hair Layers",hairLayersEmpty:"No separate hairLayers in this rig.",hairBack:"Back hair",hairBangs:"Bangs",hairTop:"Top hair",tweakCompare:"Hold to Compare",tweakComparing:"Showing original",tweakReset:"Reset",tweakCopyDelta:"Copy Delta JSON",tweakSendDelta:"Send Delta JSON",tweakNoGear:"No equipped gear to tweak on this rig.",exportTitle:"Export PNG & GIF",exportFormat:"Format",exportFmtPng:"PNG Strip",exportFmtGif:"Transparent GIF",exportScale:"Export scale",exportDownload:"Download PNG Strip",exportDownloadGif:"Download GIF",inspectBase:"base y={y}",inspectGridHint:"Pixel grid enabled at ≥4×",kbNudge:"Nudge gear ±1px (Tweak open)",kbNudgeFast:"Nudge gear ±5px",copiedItem:"Copied {item}",sentToChat:"Sent to chat",slotAll:"None"},Oo={useInProject:"集成到项目",refine:"微调…",getCode:"获取代码",details:"详情",send:"发送",cancel:"取消",copy:"复制",copied:"已复制",close:"关闭",play:"播放",pause:"暂停",prevFrame:"上一帧",nextFrame:"下一帧",flip:"水平翻转",zoomOut:"缩小",zoomIn:"放大",zoomAuto:"自适应",backdrop:"背景",bdDarkroom:"暗房背景",bdPaper:"暖纸草稿背景",bdAlpha:"透明棋盘格",motion:"动作",direction:"方向",palette:"配色",outfit:"装扮",baseOutfit:"基础素体",layers:"图层",weapon:"武器",headgear:"头饰",vfx:"特效",vfxHintOn:"已开启特效叠加",vfxHintIdle:"在奔跑、急停、翻滚、力竭、攻击、施法动作中生效",fullHeadHint:"当前为全头盔装扮，会覆盖常规头饰槽位",frameOf:"帧 {i} / {n}",defaultOutfitClean:"当前与默认装扮一致",dirtyOutfitLabel:"默认装扮尚未保存",baseBodyCannotSave:"基础素体不可设为默认装扮",readOnlySaveHint:"宿主为只读，无法保存",timelineLabel:"帧时间轴",frameLabel:"第 {n} 帧",saveDefaultOutfit:"设为默认装扮",saving:"保存中…",savedDefaultOutfit:"已设为默认装扮",saveOverrides:"保存",savedOverrides:"已保存配置",saveReadOnlyBuiltin:"内置示例只读",saveConflict:"文件已被修改，请先重新加载",conflictTitle:"文件在打开后已被磁盘上的其他修改更新。",reloadFile:"重新加载",conflictReloaded:"已重新加载最新文件",emptyTitle:"当前项目还没有角色",emptyDesc:"可以在对话中让 Agent 生成角色，或先打开内置示例体验播放效果。",emptyCta:"打开内置示例",refinePlaceholder:"输入你想调整的细节…",chipSilhouette:"轮廓",chipMotion:"动作",chipColors:"配色",chipOutfit:"装扮",catLocomotion:"移动",catCombat:"战斗",catDefense:"防御",catReaction:"受击",catOther:"其他",palOriginal:"原色",palEmber:"余烬",palFrost:"霜蓝",palForest:"林绿",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"相对工作区路径",builtinCodeNote:"内置示例（非工作区文件）",specTitle:"技术规格",specId:"标识 ID",specPipeline:"生产管线",pipelineModular:"零 AIGC 模块化 64×64",pipelineNb3:"PXS-Rig（AIGC 原生 / 内置模板）",specProfile:"规格档位",specCell:"单格尺寸",specViewport:"视口尺寸",specActions:"动作数量",specOutfits:"装扮数量",specFrameDuration:"帧间隔",specSchema:"格式版本",specSize:"文件大小",specPath:"文件路径",shortcutsTitle:"键盘快捷键",kbSpace:"播放 / 暂停",kbArrows:"逐帧",kbFlip:"翻转",kbBg:"背景",kbEsc:"关闭浮层",kbEnter:"发送微调",yourProject:"项目角色",starterDemos:"内置示例",refresh:"刷新列表",switchChar:"切换角色",switchAction:"切换动作",projectRigs:"项目角色",library:"角色库",open1to1:"1:1 查看",openInWorkbench:"在工作台试玩",backToHub:"← 返回总控台",modularRefBadge:"零 AIGC 模块化 64",modularGroupLabel:"零 AIGC 模块化 64×64",hubTitle:"PXS 全局工具箱",hubSubtitle:"跨项目共享资产与技能 · 无需打开工作区",secPipelines:"两条创作管线 · 同一 PXS-Rig 协议",secPipelinesDesc:"两条管线输出完全相同的 .pxsrig 包，共用同一 Studio 与运行时",secModular:"零 AIGC 64×64 模块化配方",secModularDesc:"实时编译 · 配方 11 项 → 编译 13 动作 · 零 AIGC 调用",secSkills:"技能速查",secSkillsDesc:"一键复制起手 Prompt 粘贴至对话",copyPrompt:"复制 Prompt",secVfx:"公共特效库",secVfxDesc:"19 个公共特效 · 实时动画预览",vfxFilterAll:"全部",vfxFilterLoop:"循环",vfxFilterOnce:"单次",vfxFilterCombat:"战斗斩击",vfxFilterMove:"移动与环境",secProfiles:"AIGC 原生内置模板",secProfilesDesc:"8 套内置规格 · 按需加载",starterRefBadge:"选型参考模板",starterCliLabel:"CLI 命令",copyCliCmd:"复制 CLI 命令",secRef:"共享参考",secActions:"动作分类 (14)",secPalettes:"共享配色 (4)",vfxLoop:"循环",vfxOnce:"单次",vfxFrames:"{n} 帧",vfxDuration:"{ms} ms/帧",vfxCopyId:"复制 ID",vfxCopyBind:"复制绑定 JSON",appearance:"外观",appearanceCollapse:"收起外观面板",appearanceExpand:"展开外观面板",speed:"播放倍速",loopToggle:"循环播放",scrubTimeline:"拖拽搓帧时间轴",railVfx:"公共特效库",railTweak:"组件微调",railOnion:"洋葱皮",railInspect:"审片辅助",railExport:"导出 PNG 与透明 GIF",vfxDrawerEmpty:"点击任意特效卡片即可实时试挂到当前角色。",vfxSocket:"挂点",vfxLayer:"层级",vfxTriggerFrame:"触发帧",vfxClear:"清除试挂",vfxSendBind:"发送绑定 JSON",tweakTargetGear:"目标组件",tweakDragHint:"画布直接拖拽，或方向键微调（±1px / Shift ±5px）",tweakLayer:"前后层级",layerBack:"后层",layerFront:"前层",tweakOutline:"1px 外描边",outlineNone:"无",outlineAuto:"自适应深色",outlineCharcoal:"炭黑",outlineUmber:"深褐",outlineChalk:"浅粉笔色",hairLayersTitle:"头发三层显隐",hairLayersEmpty:"当前角色无独立 hairLayers。",hairBack:"后发",hairBangs:"刘海",hairTop:"头顶",tweakCompare:"按住对比原态",tweakComparing:"正在显示原态",tweakReset:"复位",tweakCopyDelta:"复制 Delta JSON",tweakSendDelta:"发送 Delta JSON",tweakNoGear:"当前未佩戴可微调组件。",exportTitle:"导出 PNG 与透明 GIF",exportFormat:"格式",exportFmtPng:"PNG 条带",exportFmtGif:"透明 GIF",exportScale:"导出倍率",exportDownload:"下载 PNG 条带",exportDownloadGif:"下载透明 GIF",inspectBase:"基准 y={y}",inspectGridHint:"≥4× 缩放自动开启像素网格",kbNudge:"微调挂点 ±1px（微调抽屉打开时）",kbNudgeFast:"微调挂点 ±5px",copiedItem:"已复制 {item}",sentToChat:"已发送至对话",slotAll:"无"},Ga={"en-US":Wa,"zh-CN":Oo};function G(e,t,n){let r=Ga[e]||Ga[Va],a=Wa,i=r[t]??a[t]??t;if(n)for(let o of Object.keys(n))i=i.split(`{${o}}`).join(String(n[o]));return i}var Eo={idle:{en:"Idle",zh:"待机"},walk:{en:"Walk",zh:"行走"},run:{en:"Run",zh:"奔跑"},walk_exhausted:{en:"Exhausted Walk",zh:"力竭慢走"},skid:{en:"Skid",zh:"急停"},jump:{en:"Jump",zh:"跳跃"},fall:{en:"Fall",zh:"下落"},roll:{en:"Roll",zh:"翻滚"},guard:{en:"Guard",zh:"防御"},parry_recoil:{en:"Parry Recoil",zh:"格挡后仰"},hit:{en:"Hit",zh:"受击"},death:{en:"KO",zh:"倒下"},attack_unarmed:{en:"Unarmed Strike",zh:"空手攻击"},cast:{en:"Cast",zh:"施法"}},Ro={adventurer_tunic:{en:"Adventurer Tunic",zh:"冒险者外衣"},adventure_bandana:{en:"Adventure Bandana",zh:"冒险头巾"},paladin_armor:{en:"Paladin Armor",zh:"圣骑士铠甲"},paladin_helm_armor:{en:"Paladin Helm Armor",zh:"圣骑士全盔甲"}};function $t(e,t){let n=Eo[e];return n?t==="zh-CN"?n.zh:n.en:String(e).replace(/_/g," ").replace(/\\b\\w/g,r=>r.toUpperCase())}function $a(e,t,n="en-US"){if(!e)return G(n,"baseOutfit");let r=Ro[e];if(r)return n==="zh-CN"?r.zh:r.en;let a=t?.outfits?.[e]?.label;return typeof a=="string"&&a.trim()?a:e.replace(/_/g," ")}function An(e,t){let r={original:"palOriginal",ember:"palEmber",frost:"palFrost",forest:"palForest"}[e];return r?G(t,r):e}function Er(e){return e.replace(/(?:\\.pxsrig|\\.rig\\.json|\\.json)$/i,"").replace(/[_-]+/g," ").replace(/\\b\\w/g,t=>t.toUpperCase()).replace(/\\s+/g," ").trim()}function Lo(e,t){return t.includes(e)||/\\.(?:pxsrig|rig\\.json|json)$/i.test(e)?!0:/^[^\\s/]+(?:_[^\\s/]+)+$/.test(e)}function Ua(e){let t=u=>String(u??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim(),n=t(e.source&&e.source.label),r=t(e.entryLabel),a=t(e.rigId)||t(e.source&&e.source.id),i=t(e.source&&e.source.path),o=t(e.entryPath),d=i||o||t(e.path),s=[a,i,o].filter(u=>u.length>0);for(let u of[n,r])if(u&&!Lo(u,s))return u;if(d){let u=d.split(/[\\\\/]/).filter(Boolean),p=u[u.length-1]||d;if(/^rig\\.json$/i.test(p)){let y=u.length>=2?u[u.length-2]:"",C=y&&y!=="."&&y!==".."?Er(y):"";if(C)return C}let v=Er(p);if(v)return v}if(a){let u=Er(a);if(u)return u}return e.fallback||"PXS Rig"}function Fn(e){if(!e||typeof e!="object")return;let t=e;typeof t.setAttribute=="function"&&t.setAttribute("translate","no"),t.translate=!1}function Ka(e={}){let t=e.navigatorLike,n=e.locale??(e.hostContext!==void 0?Ba(e.hostContext,t):Tn(void 0,t)),r=new Set,a={get locale(){return n},t(i,o){return G(n,i,o)},setLocale(i){if(i!=="zh-CN"&&i!=="en-US")return;let o=n!==i;if(n=i,typeof document<"u"&&document.documentElement&&(document.documentElement.lang=i,document.documentElement.dataset.locale=i),o)for(let d of[...r])d(n,a.t)},applyHostContext(i,o){let d=Ba(i,o!==void 0?o:t);return a.setLocale(d),n},subscribe(i){return r.add(i),()=>r.delete(i)},applyToDom(i){let o=i??(typeof document<"u"?document:void 0);if(!o||typeof o.querySelectorAll!="function")return;let d=(s,u,p)=>{let v=o.querySelectorAll(s);for(let y=0;y<v.length;y++){let C=v[y];if(typeof C.getAttribute=="function"&&C.getAttribute("translate")==="no")continue;let w=C.getAttribute(u);if(!w)continue;let O=G(n,w);p==="text"?C.textContent=O:u==="data-i18n-placeholder"?C.setAttribute("placeholder",O):u==="data-i18n-title"?C.setAttribute("title",O):u==="data-i18n-aria"&&C.setAttribute("aria-label",O)}};d("[data-i18n]","data-i18n","text"),d("[data-i18n-placeholder]","data-i18n-placeholder","attr"),d("[data-i18n-title]","data-i18n-title","attr"),d("[data-i18n-aria]","data-i18n-aria","attr"),typeof document<"u"&&document.documentElement&&(document.documentElement.lang=n,document.documentElement.dataset.locale=n)}};return a}var Rr=["darkroom","paper","alpha"];function No(e){return e==="darkroom"||e==="paper"||e==="alpha"}function _n(e){return e==="light"?"paper":"darkroom"}function To(e){let t=Rr.indexOf(e);return Rr[(t+1)%Rr.length]}function za(e={}){let t=e.theme||"dark",n=e.material||_n(t),r=e.material!==void 0;return{get material(){return n},get theme(){return t},get pinned(){return r},setTheme(a){return t=a,r||(n=_n(t)),n},setMaterial(a){return No(a)&&(n=a,r=!0),n},cycle(){return this.setMaterial(To(n))}}}function Lr(e,t={}){let n=xt(e);try{let a=Je(e,{actionName:t.actionName??void 0,directionName:t.directionName??void 0,outfitName:t.outfitName??void 0,lutName:t.lutName??void 0}).frames[0],i=-1;if(a){let o=a.layers.filter(s=>s.kind==="outfit"||s.kind==="base"),d=o.length>0?o:a.layers;for(let s of d){let u=typeof s.y=="number"?s.y:0;for(let p=0;p<s.height;p++)for(let v=0;v<s.width;v++){let y=s.indices[p*s.width+v];if(y===s.transparentIndex||y>=s.palette.length)continue;let C=p+u;C>i&&(i=C)}}}if(i>=0&&n.viewportH>0){let o=n.offsetY+i+1;return{footPct:Math.max(40,Math.min(98,o/n.viewportH*100)),footY:o,maxPixelY:i,viewportH:n.viewportH}}}catch{}return{footPct:88,footY:Math.round(n.viewportH*.88),maxPixelY:-1,viewportH:n.viewportH}}var Ao=[{id:"html",labelKey:"tabHtml"},{id:"js",labelKey:"tabJs"},{id:"react",labelKey:"tabReact"}];function ja(e){let t="";for(let n=0;n<e.length;n++){let r=e.charCodeAt(n);r>=32&&r!==127&&(t+=e[n])}return t}function Tr(e){let n=ja(e).split("\\\\").join("/").split("/").filter(Boolean);return n.length>0?n[n.length-1]:""}function Fo(e){return ja(e).trim().split("\\\\").join("/").split("/").filter(r=>r.length>0&&r!=="."&&r!=="..").join("/")}function Ar(e={}){let t=e.source&&e.source.kind==="path"?e.source.path||e.source.id:e.source?.path,n=e.path||t;return n&&n.trim()||e.fileName||(oe(e.file)&&typeof e.file.name=="string"?e.file.name:"")?!1:!!(e.source&&e.source.kind==="builtin")}function _o(e={}){let t=e.source&&e.source.kind==="path"?e.source.path||e.source.id:e.source?.path,n=e.path||t;if(n&&n.trim()){let o=Fo(n);if(o)return`./${o}`}let r=e.fileName||"";if(!r&&oe(e.file)&&typeof e.file.name=="string"&&(r=e.file.name),r){let o=Tr(r);if(o)return`./${o}`}let a=e.rigId||e.source?.id||"rig",i=Tr(a)||"rig";return`./${/\\.(pxsrig|json)$/i.test(i)?i:`${i}.pxsrig`}`}function cn(e={}){return Ar(e)?`builtin:${se(Tr(e.rigId||e.source?.id||"rig"),64)||"rig"}`:_o(e)}function Nr(e){let t=cn(e),n=se(e.id||e.rig?.id||"rig",64)||"rig",r=se(e.action||"idle",64)||"idle",a=e.direction&&se(e.direction,16)||"S",i=se(e.palette||ke,64)||ke,o=e.outfit&&se(e.outfit,64)||"none",d=Number(e.scale),s=Number.isFinite(d)&&d>0?d:4,u=_a({id:n,action:r,direction:a,palette:i,outfit:o,scale:s,src:t}),p=["import { definePxsRig } from \'pxs-gen/render-canvas2d\';","","definePxsRig();","","export function CharacterPreview() {","  return (","    <pxs-rig",`      src=${JSON.stringify(t)}`,`      action=${JSON.stringify(r)}`,...e.direction?[`      direction=${JSON.stringify(a)}`]:[],`      palette=${JSON.stringify(i)}`,`      outfit=${JSON.stringify(o)}`,`      scale={${s}}`,"    />","  );","}"].join(`\n`);return{html:u.html,js:u.js,react:p,src:t}}function Ya(e={}){let t=!1,n="html";return{get isOpen(){return t},get activeTab(){return n},openDrawer(){t=!0},close(){t=!1},toggle(){return t=!t,t},setTab(r){(r==="html"||r==="js"||r==="react")&&(n=r)},tabs(r="en-US"){return Ao.map(a=>({id:a.id,label:G(r,a.labelKey),active:a.id===n}))},snippets(r){return Nr(r)},activeSnippet(r){return Nr(r)[n]},async copy(r){let a=Nr(r)[n],i=e.writeText||(typeof navigator<"u"&&navigator.clipboard?o=>navigator.clipboard.writeText(o):null);if(!i)throw new Error("Clipboard access is blocked by the host");return await i(a),a}}}function Po(e){return!Number.isFinite(e)||e<0?"":e<1024?`${Math.round(e)} B`:`${(e/1024).toFixed(1)} KB`}function Xa(e="en-US"){return[{keys:["Space"],label:G(e,"kbSpace")},{keys:["←","→"],label:G(e,"kbArrows")},{keys:["F"],label:G(e,"kbFlip")},{keys:["B"],label:G(e,"kbBg")},{keys:["Esc"],label:G(e,"kbEsc")}]}function Za(e){let t=e.locale||"en-US",n=e.rig,r=[],a=(s,u,p)=>{p==null||p===""||r.push({key:s,label:u,value:String(p),translate:"no"})},i=n?at(n,null,null):null,o=Dt(i?.action||null);a("id",G(t,"specId"),se(n?.id||e.source?.id||e.rigId||"rig",80));let d=[e.rigId,e.source?.id,n?.id].some(s=>typeof s=="string"&&s.startsWith("modular:"));if(a("pipeline",G(t,"specPipeline"),G(t,d?"pipelineModular":"pipelineNb3")),a("profile",G(t,"specProfile"),se(n?.profile||"",64)),a("cell",G(t,"specCell"),n?.cell?`${n.cell}×${n.cell}`:""),n){let s=xt(n);a("viewport",G(t,"specViewport"),`${s.viewportW}×${s.viewportH}`),a("actions",G(t,"specActions"),n.actions?Object.keys(n.actions).length:0),a("outfits",G(t,"specOutfits"),n.outfits?Object.keys(n.outfits).length:0);let u=i?.action.frameDurationMs;typeof u=="number"&&u>0&&a("frameDuration",G(t,"specFrameDuration"),`${u} ms`)}return o.length>1&&a("directions",G(t,"direction"),o.join(" ")),a("schema",G(t,"specSchema"),se(n?.schemaVersion||"pxs-rig-character/1",64)),typeof e.bytes=="number"&&e.bytes>0&&a("bytes",G(t,"specSize"),Po(e.bytes)),a("path",G(t,"specPath"),cn({...e,rigId:e.rigId||e.rig?.id})),r}function Ja(){let e=!1;return{get isOpen(){return e},openPopover(){e=!0},close(){e=!1},toggle(){return e=!e,e}}}var Fr=[{id:"silhouette",labelKey:"chipSilhouette",tag:"Silhouette"},{id:"motion",labelKey:"chipMotion",tag:"Motion"},{id:"colors",labelKey:"chipColors",tag:"Colors"},{id:"outfit",labelKey:"chipOutfit",tag:"Outfit"}];function Qa(e){return Fr.some(t=>t.id===e)}function qa(e,t,n={}){let r=Do(String(e||"")).trim();if(!r)return null;let a=se(n.fileName||n.rigLabel||n.rigId||"character",80)||"character",i=t&&Qa(t)?Fr.find(u=>u.id===t):void 0,o=i?`[${i.tag}] `:"",d=[];n.action&&d.push(`action=${se(n.action,64)}`),n.direction&&d.push(`dir=${se(n.direction,16)}`),n.palette&&d.push(`palette=${se(n.palette,64)}`),n.outfit&&d.push(`outfit=${se(n.outfit,64)}`);let s=d.length>0?` (${d.join(", ")})`:"";return`Refine ${a}${s}: ${o}${r}`}function Do(e){let t="";for(let n=0;n<e.length;n++){let r=e.charCodeAt(n);(r>=32&&r!==127||r===10)&&(t+=e[n])}return t}function ei(e={}){let t=!1,n="",r=null,a=()=>{e.onStateChange&&e.onStateChange()};return{get isOpen(){return t},get text(){return n},get tag(){return r},open(){t=!0,a()},close(){t=!1,a()},toggle(){return t=!t,a(),t},setText(i){n=String(i??""),a()},selectTag(i){r=i!==null&&Qa(i)?i:null,a()},toggleTag(i){return r=r===i?null:i,a(),r},chips(i="en-US"){return Fr.map(o=>({id:o.id,tag:o.tag,selected:r===o.id,label:G(i,o.labelKey)}))},buildMessage(i={}){return qa(n,r,i)},async submit(i={}){let o=qa(n,r,i);if(!o)return null;let d;if(e.sendMessage)d=await e.sendMessage(o);else if(e.bridge)d=await e.bridge.request(Or,ln(o));else throw new Error("Refine composer has no bridge configured");return n="",r=null,t=!1,a(),d}}}var Pn="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";function Ho(e){if(typeof btoa=="function"){let n="";for(let r=0;r<e.length;r+=8192)n+=String.fromCharCode(...e.subarray(r,r+8192));return btoa(n)}let t="";for(let n=0;n<e.length;n+=3){let r=e[n],a=n+1<e.length?e[n+1]:0,i=n+2<e.length?e[n+2]:0,o=r<<16|a<<8|i;t+=Pn[o>>18&63]+Pn[o>>12&63]+(n+1<e.length?Pn[o>>6&63]:"=")+(n+2<e.length?Pn[o&63]:"=")}return t}function ti(e){return`data:image/gif;base64,${Ho(e)}`}function Bo(e,t){let n=1<<t,r=n+1,a=t+1,i=r+1,o=new Map,d=[],s=0,u=0,p=v=>{for(s|=v<<u,u+=a;u>=8;)d.push(s&255),s>>>=8,u-=8};if(p(n),e.length>0){let v=e[0];for(let y=1;y<e.length;y++){let C=e[y],w=v<<8|C,O=o.get(w);O!==void 0?v=O:(p(v),i<4096?(o.set(w,i++),i>1<<a&&a<12&&a++):(p(n),o.clear(),a=t+1,i=r+1),v=C)}p(v)}return p(r),u>0&&d.push(s&255),d}function Go(e,t,n,r={}){if(e.length===0)throw new Error("No frames available to encode");let a=Math.max(1,Math.floor(t)),i=Math.max(1,Math.floor(n)),o=a*i,d=[0],s=[0],u=[0],p=new Map,v=[];for(let O of e){let A=O.rgba,B=new Uint8Array(o);for(let D=0;D<o;D++){let N=D*4;if((A[N+3]??0)<128)continue;let P=A[N]??0,Y=A[N+1]??0,X=A[N+2]??0,E=P<<16|Y<<8|X,V=p.get(E);if(V===void 0){if(d.length<256)V=d.length,d.push(P),s.push(Y),u.push(X);else{let te=1,Q=1/0;for(let ne=1;ne<256;ne++){let Pe=P-d[ne],ae=Y-s[ne],Re=X-u[ne],j=Pe*Pe+ae*ae+Re*Re;if(j<Q&&(Q=j,te=ne,j===0))break}V=te}p.set(E,V)}B[D]=V}v.push(B)}let y=2;for(;1<<y<d.length&&y<8;)y++;let C=1<<y,w=[71,73,70,56,57,97,a&255,a>>8&255,i&255,i>>8&255,240|y-1,0,0];for(let O=0;O<C;O++)w.push(d[O]??0,s[O]??0,u[O]??0);r.loop!=="once"&&w.push(33,255,11,78,69,84,83,67,65,80,69,50,46,48,3,1,0,0,0);for(let O=0;O<e.length;O++){let A=Math.min(65535,Math.max(2,Math.round(e[O].delayMs/10)));w.push(33,249,4,9,A&255,A>>8&255,0,0),w.push(44,0,0,0,0,a&255,a>>8&255,i&255,i>>8&255,0),w.push(y);let B=Bo(v[O],y);for(let D=0;D<B.length;D+=255){let N=Math.min(B.length,D+255);w.push(N-D);for(let P=D;P<N;P++)w.push(B[P])}w.push(0)}return w.push(59),new Uint8Array(w)}function ni(e,t){if(e.length===0)throw new Error("No frames available to export");let n=Math.max(1,Math.min(4,Math.round(t.scale??1))),r=t.createCanvas||Gt(),a=t.outlineHex?e.map(y=>Wt(y,t.outlineHex,r)):e,i=Math.max(...a.map(y=>y.width)),o=Math.max(...a.map(y=>y.height));if(i<=0||o<=0)throw new Error("GIF frame dimensions must be positive");let d=i*n,s=o*n,u=Math.max(20,Math.round(t.frameDurationMs)),p=!!t.flipped,v=a.map(y=>{let C=y.width,w=y.height,O=new Uint8Array(d*s*4);if(C<=0||w<=0)return{rgba:O,delayMs:u};let A=y.getContext("2d");if(!A||typeof A.getImageData!="function")throw new Error("2D canvas getImageData is unavailable for GIF export");let B=A.getImageData(0,0,C,w).data;for(let D=0;D<s;D++){let N=Math.floor(D/n);if(!(N>=w))for(let P=0;P<d;P++){let Y=Math.floor(P/n),X=p?i-1-Y:Y;if(X<0||X>=C)continue;let E=(N*C+X)*4,V=(D*d+P)*4;O[V]=B[E],O[V+1]=B[E+1],O[V+2]=B[E+2],O[V+3]=B[E+3]}}return{rgba:O,delayMs:u}});return{bytes:Go(v,d,s,{loop:t.loop}),width:d,height:s,delayMs:u,frameCount:v.length}}var ri=520;function ai(e,t){return e<ri||t}function _r(e){return e<ri?"floating":"docked"}function vt(e){return JSON.stringify(e,null,2)}function ii(e,t){let n=JSON.stringify(yt(e));return t?`Bind VFX for ${t}: ${n}`:`Bind VFX: ${n}`}function oi(e,t){let n=JSON.stringify(e);return t?`Apply socket/layer tweak for ${t}: ${n}`:`Apply socket/layer tweak: ${n}`}async function dn(e){if(typeof navigator<"u"&&navigator.clipboard&&typeof navigator.clipboard.writeText=="function")try{return await navigator.clipboard.writeText(e),"clipboard"}catch{}if(typeof document<"u"&&document.body&&typeof document.execCommand=="function"){let t=document.createElement("textarea");t.value=e,t.setAttribute("readonly",""),t.style.position="fixed",t.style.left="-9999px",document.body.appendChild(t),t.select();try{return document.execCommand("copy")?"execCommand":"unavailable"}finally{t.remove()}}return"unavailable"}function si(e,t){if(typeof document>"u"||typeof e.toDataURL!="function")return!1;let n=e.toDataURL("image/png");if(!n)return!1;let r=document.createElement("a");return r.href=n,r.download=t.endsWith(".png")?t:`${t}.png`,r.style.display="none",document.body?(document.body.appendChild(r),r.click(),r.remove(),!0):!1}function li(e,t){if(typeof document>"u"||!e.length)return!1;let n=ti(e);if(!n)return!1;let r=document.createElement("a");return r.href=n,r.download=t.endsWith(".gif")?t:`${t}.gif`,r.style.display="none",document.body?(document.body.appendChild(r),r.click(),r.remove(),!0):!1}function Vo(e,t,n=32,r=2){let a=Math.max(1,e),i=Math.max(1,t),o=Math.max(1,n-r*2),d=Math.min(o/a,o/i),s=Math.max(1,Math.round(a*d)),u=Math.max(1,Math.round(i*d));return{scale:d,dx:Math.max(0,Math.round((n-s)/2)),dy:Math.max(0,Math.round(n-r-u)),dw:s,dh:u}}function ci(e,t={}){let n=Math.max(1,Math.round(t.size||32)),r=t.createCanvas||Gt(t.document),a=Ze(e);if(a.length===0)return null;let i=t.actionName&&a.includes(t.actionName)?t.actionName:a.includes("idle")?"idle":a[0];try{let o=Je(e,{actionName:i,directionName:t.directionName??"S",outfitName:t.outfitName??e.defaultOutfit,lutName:t.lutName||ke}),d=Vt(o,r);if(d.length===0)return null;let s=r(n,n);s.width=n,s.height=n;let u=s.getContext("2d");if(!u)return null;u.imageSmoothingEnabled=!1,u.clearRect(0,0,n,n);let p=Vo(o.frameW,o.frameH,n),v=d[0];return u.drawImage(v,p.dx,p.dy,p.dw,p.dh),s}catch{return null}}var fi=[{id:"pxs-create",descEn:"AIGC-Native or Zero-AIGC modular creation, CLI authoring & integration",descZh:"AIGC 原生与零 AIGC 模块化创作、分步 CLI 及项目接入",promptEn:"Use pxs-create to generate a 64px side-view adventurer with idle, run and attack actions and wire it into this web app.",promptZh:"用 pxs-create 帮我生成一个横版 64px 像素冒险者角色，含待机、跑动、攻击动作并接入当前网页项目。"},{id:"pxs-action-create",descEn:"Author & compile custom pxs-action/1 keyframe specs",descZh:"编写并编译自定义关键帧动作",promptEn:"Use pxs-action-create to add a double-slash combat action bound to vfx_dual_cross.",promptZh:"用 pxs-action-create 为当前角色新增一个二连斩 combat 动作并绑定 vfx_dual_cross 特效。"},{id:"pxs-character-export",descEn:"Export PNG sequences, sprite sheets, GIF & engine metadata",descZh:"导出 PNG、图集、GIF 与引擎数据",promptEn:"Use pxs-character-export to export this .pxsrig as 2x sprite sheets, GIF previews and Godot metadata.",promptZh:"用 pxs-character-export 把当前 .pxsrig 导出为 2× 精灵图集、GIF 预览和 Godot 元数据。"},{id:"pxs-use",descEn:"60-second starter integration into React, Vue or Phaser",descZh:"60 秒接入 React、Vue 或 Phaser",promptEn:"Use pxs-use to embed builtin side_chibi_64_mvp into a playable React Canvas component.",promptZh:"用 pxs-use 把内置示例 side_chibi_64_mvp 接入到一个带方向键移动的 React Canvas 组件。"}],Dn=["all","loop","once","combat","move"],di=new Set(["vfx_slash_arc","vfx_slash_after","vfx_cast_charge","vfx_cast_burst","vfx_arrow_shot","vfx_dual_cross","vfx_heavy_smash","vfx_lance_thrust","vfx_punch_burst","vfx_silver_rapier_thrust","vfx_silver_scythe_cleave","vfx_silver_whip_arc","vfx_silver_reabsorb"]),ui={vfx_slash_arc:"斩击弧光",vfx_slash_after:"斩击残影",vfx_cast_charge:"施法蓄力",vfx_cast_burst:"施法迸发",vfx_roll_ball:"翻滚气团",vfx_skid_dust:"急停扬尘",vfx_arrow_shot:"风矢拖尾",vfx_dual_cross:"双刃十字斩",vfx_exhaust_sweat:"力竭喘息汗珠",vfx_heavy_smash:"重劈冲击",vfx_lance_thrust:"螺旋突刺",vfx_punch_burst:"疾拳爆点",vfx_sprint_legs:"疾跑风火轮",vfx_sprint_wind:"冲刺速度线",vfx_torch_flame_stk:"贴纸火炬焰",vfx_silver_rapier_thrust:"银镜刺剑流",vfx_silver_scythe_cleave:"银月镰刃波",vfx_silver_whip_arc:"银鞭离心弧",vfx_silver_reabsorb:"银丝回收"};function Hn(e,t,n="en-US"){return n==="zh-CN"&&ui[e]?ui[e]:typeof t?.label=="string"&&t.label.trim()?t.label:e}function Bn(e,t,n){return n==="all"?!0:n==="loop"?t?.loop!==!1:n==="once"?t?.loop===!1:n==="combat"?di.has(e):!di.has(e)}var pi=[{id:"side_chibi_64_mvp",profile:"side_chibi_64",persp:"side",labelEn:"Side Chibi 64",labelZh:"横版 Q 版 64",descEn:"14-action full MVP starter",descZh:"14 动作完整 MVP 示例",cell:64,viewportW:64,viewportH:80,actionCount:14,directions:[],weapons:["spirit_grimoire"],hats:[],outfits:["adventurer_tunic"],cliCommand:"npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx"},{id:"cozy_48_pilot",profile:"cozy_48",persp:"side",labelEn:"Cozy 48",labelZh:"舒适横版 48",descEn:"Compact side-scroller pixel sprite",descZh:"轻量横版像素角色",cell:48,viewportW:48,viewportH:60,actionCount:1,directions:["S","E","N"],weapons:[],hats:["cozy_hat"],outfits:["cozy_tunic"],cliCommand:"npx -y @pxs-gen/cli rig starter --id cozy_48_pilot --out public/rigs/cozy_48_pilot --with-vfx"},{id:"studio_64_pilot",profile:"studio_64",persp:"side",labelEn:"Studio 64",labelZh:"工作室横版 64",descEn:"Detailed 64px side-view proportions",descZh:"精细横版比例",cell:64,viewportW:64,viewportH:80,actionCount:1,directions:["S","E","N"],weapons:["jade_sword"],hats:["jade_crown"],outfits:["xianxia_robe"],cliCommand:"npx -y @pxs-gen/cli rig starter --id studio_64_pilot --out public/rigs/studio_64_pilot --with-vfx"},{id:"cozy_48_iso8",profile:"cozy_48_iso8",persp:"iso8",labelEn:"Cozy 48 Iso8",labelZh:"舒适等距 48",descEn:"8-way isometric RPG starter",descZh:"8 向等距视角 RPG",cell:48,viewportW:48,viewportH:60,actionCount:1,directions:["S","SE","E","NE","N"],weapons:[],hats:["cozy_hat"],outfits:["cozy_tunic"],cliCommand:"npx -y @pxs-gen/cli rig starter --id cozy_48_iso8 --out public/rigs/cozy_48_iso8 --with-vfx"},{id:"studio_64_iso8",profile:"studio_64_iso8",persp:"iso8",labelEn:"Studio 64 Iso8",labelZh:"工作室等距 64",descEn:"8-way detailed isometric fighter",descZh:"8 向精细等距角色",cell:64,viewportW:64,viewportH:80,actionCount:1,directions:["S","SE","E","NE","N"],weapons:["jade_sword"],hats:["jade_crown"],outfits:["xianxia_robe"],cliCommand:"npx -y @pxs-gen/cli rig starter --id studio_64_iso8 --out public/rigs/studio_64_iso8 --with-vfx"},{id:"chibi_32_iso8",profile:"chibi_32_iso8",persp:"iso8",labelEn:"Chibi 32 Iso8",labelZh:"迷你等距 32",descEn:"Retro 32px 8-way sprite",descZh:"复古 32px 8 向精灵",cell:32,viewportW:32,viewportH:40,actionCount:1,directions:["S","SE","E","NE","N"],weapons:["chibi_wand"],hats:["chibi_beret"],outfits:["urban_jacket"],cliCommand:"npx -y @pxs-gen/cli rig starter --id chibi_32_iso8 --out public/rigs/chibi_32_iso8 --with-vfx"},{id:"heroic_128_pilot",profile:"heroic_128",persp:"heroic",labelEn:"Heroic 128",labelZh:"高精立绘 128",descEn:"Two outfits + full-helm slot cover",descZh:"双装扮 + 全头盔覆盖槽位",cell:128,viewportW:128,viewportH:148,actionCount:1,directions:["S","E","N"],weapons:[],hats:["paladin_circlet"],outfits:["paladin_armor","paladin_helm_armor"],cliCommand:"npx -y @pxs-gen/cli rig starter --id heroic_128_pilot --out public/rigs/heroic_128_pilot --with-vfx"},{id:"quad_pet_64_shiba",profile:"quad_pet_64",persp:"quad",labelEn:"Quad Pet 64 Shiba",labelZh:"四足柴犬 64",descEn:"5-way quadruped + dual weapon slots",descZh:"5 向四足 + 双武器挂点",cell:64,viewportW:64,viewportH:72,actionCount:1,directions:["S","SE","E","NE","N"],weapons:["mini_pack","spirit_bell"],hats:["tiny_crown"],outfits:["adventure_bandana"],cliCommand:"npx -y @pxs-gen/cli rig starter --id quad_pet_64_shiba --out public/rigs/quad_pet_64_shiba --with-vfx"}],Pr={side:{en:"Side",zh:"横版"},iso8:{en:"Iso 8-way",zh:"等距 8 向"},quad:{en:"Quadruped",zh:"四足"},heroic:{en:"Heroic",zh:"高精立绘"}},mi=[{id:"idle",category:"locomotion",descEn:"Looping breathing pose",descZh:"循环呼吸待机"},{id:"walk",category:"locomotion",descEn:"Steady walk cycle",descZh:"匀速行走循环"},{id:"run",category:"locomotion",descEn:"Fast sprint stride",descZh:"快速奔跑循环"},{id:"walk_exhausted",category:"locomotion",descEn:"Fatigued slow walk",descZh:"力竭慢走循环"},{id:"skid",category:"locomotion",descEn:"Stop-slide brake",descZh:"急停滑步刹车"},{id:"jump",category:"locomotion",descEn:"Upward launch arc",descZh:"起跳上升帧"},{id:"fall",category:"locomotion",descEn:"Airborne descent",descZh:"空中下落帧"},{id:"roll",category:"locomotion",descEn:"Dodge roll burst",descZh:"翻滚闪避动作"},{id:"attack_unarmed",category:"combat",descEn:"Quick melee strike",descZh:"空手近战打击"},{id:"cast",category:"combat",descEn:"Charge & spell release",descZh:"施法蓄力释放"},{id:"guard",category:"defense",descEn:"Sustained block stance",descZh:"持盾/架势格挡"},{id:"parry_recoil",category:"defense",descEn:"Block knockback",descZh:"弹反后仰硬直"},{id:"hit",category:"reaction",descEn:"Damage flinch frame",descZh:"受击闪避反应"},{id:"death",category:"reaction",descEn:"Defeat collapse pose",descZh:"倒地终结姿态"}],hi=[{key:"original",swatches:["#9f4b45","#ca685a","#c8ab93","#fdb495","#fdbea4"],descEn:"Default balanced ramp",descZh:"默认原始色阶"},{key:"ember",swatches:["#703119","#e9aa7f","#8e2826","#f7d0b0","#f9d4b5"],descEn:"Warm forged amber",descZh:"暖炽余烬色阶"},{key:"frost",swatches:["#517596","#e3bab0","#366da2","#f5ded4","#f7e2d8"],descEn:"Cool slate & glacier",descZh:"清冷霜蓝色阶"},{key:"forest",swatches:["#5c391c","#e3b487","#4a7c41","#f2d0ae","#f4d4b3"],descEn:"Earthy moss & bark",descZh:"自然林绿色阶"}],gi=[{id:"ai-nb3",badgeEn:"AIGC-Native",badgeZh:"AIGC 原生",titleEn:"NB3 Native-Alpha Pipeline",titleZh:"NB3 原生透明管线",descEn:"10 profiles, multi-direction (iso8 / topdown4 / 128px / quadruped), default transparent RGBA cards, Pilot Gate.",descZh:"10 档规格、多视角（等距 8 向 / 俯视 4 向 / 128px 高精 / 四足）、默认原生透明底卡与 Pilot Gate 审核。",cliCommand:"npx -y @pxs-gen/cli ref --ref1 --profile side_chibi_64 --out ./.pxs-gen/hero/ref1",promptEn:"Use pxs-create to generate a custom pixel character via NB3 native-alpha cards and integrate it into this project.",promptZh:"用 pxs-create 走 NB3 原生透明管线生成一个自定义像素角色，并接入当前项目。"},{id:"modular-64",badgeEn:"Zero-AIGC · 64×64",badgeZh:"零 AIGC · 64×64",titleEn:"Modular 64×64 & base-dress",titleZh:"64×64 模块化与非破坏叠穿",descEn:"Deterministic local compiler (28 animations, 2 palettes, zero image generation) plus non-destructive base-dress overlays.",descZh:"确定性本地编译（28 套内置动画、2 套调色板、零图像生成调用），支持在素体上非破坏性叠穿换装。",cliCommand:"npx -y @pxs-gen/cli modular compile --recipe base_female --out base_female.pxsrig",promptEn:"Use pxs-create with the Zero-AIGC base-dress / modular 64x64 pipeline to compile a deterministic character into .pxsrig.",promptZh:"用 pxs-create 走零 AIGC 的 64×64 模块化 / base-dress 管线编译一个确定性像素角色并输出为 .pxsrig。"}],bi=[{id:"modular:base_female",recipeId:"base_female",profile:"side_chibi_64",paletteId:"crimson_valkyrie",labelEn:"Base Female",labelZh:"女性素体",cell:64,viewportW:64,viewportH:80,actionCount:13,listedActions:11,cliCommand:"npx -y @pxs-gen/cli modular compile --recipe base_female --out base_female.pxsrig"},{id:"modular:base_male",recipeId:"base_male",profile:"side_chibi_64",paletteId:"dungeon_knight",labelEn:"Base Male",labelZh:"男性素体",cell:64,viewportW:64,viewportH:80,actionCount:13,listedActions:11,cliCommand:"npx -y @pxs-gen/cli modular compile --recipe base_male --out base_male.pxsrig"}];function yi(e,t="en-US"){return t==="zh-CN"?`用 pxs-create 走零 AIGC 64×64 模块化管线编译配方 ${e.recipeId}（${e.paletteId}，${e.listedActions}→${e.actionCount} 动作）为 .pxsrig，或在此素体上执行 base-dress 叠穿换装。`:`Use pxs-create with the Zero-AIGC modular 64x64 pipeline to compile recipe ${e.recipeId} (${e.paletteId}, ${e.listedActions}→${e.actionCount} actions) to .pxsrig, or layer gear on it with base-dress.`}function xi(e,t="en-US"){let n=Pr[e.persp];return t==="zh-CN"?`用 pxs-create 基于 ${e.profile} (${e.viewportW}×${e.viewportH} ${n.zh}) 规格生成一个像素角色，包含待机与行走动作。`:`Use pxs-create with profile ${e.profile} (${e.viewportW}×${e.viewportH} ${n.en}) to generate a pixel character with idle and walk actions.`}var Wo=["NW","N","NE","W",null,"E","SW","S","SE"];function Gn(e,t){let n=[];if(Array.isArray(e))for(let o of e)typeof o=="string"&&o.length>0&&!n.includes(o)&&n.push(o);let r=vr.filter(o=>!n.includes(o)),a=n.length<=1,i=Wo.map(o=>{if(o===null)return{key:null,center:!0,available:!1,disabled:!1,selected:!1,translucent:!1};let d=n.includes(o);return{key:o,center:!1,available:d,disabled:!d,selected:d&&o===t,translucent:!d}});return{hidden:a,available:n,missing:[...r],cells:i}}var Dr=["original","ember","frost","forest"],Hr=[[102,102,102],[153,153,153],[204,204,204]];function $o(e){return .2126*e[0]+.7152*e[1]+.0722*e[2]}function Uo(e,t){return Math.hypot(e[0]-t[0],e[1]-t[1],e[2]-t[2])}function Br(e){return`rgb(${e[0]}, ${e[1]}, ${e[2]})`}function Vn(e){if(!e)return[...Dr];let n=at(e,null,null)?.strip.luts;if(n&&typeof n=="object"){let r=Object.keys(n),a=Dr.filter(d=>r.includes(d)),i=r.filter(d=>!a.includes(d)),o=[...a,...i];if(o.length>0)return o}return[...Dr]}function Ko(e,t,n,r=3){let a=new Map;for(let d=0;d<e.length;d++){let s=e[d];s===n||s<0||s>=t.length||a.set(s,(a.get(s)||0)+1)}let i=[...a.entries()].sort((d,s)=>s[1]-d[1]||d[0]-s[0]).map(([d])=>d),o=[];for(let d of[0,1]){for(let s of i){if(o.length>=r)break;if(o.includes(s))continue;let u=t[s];!u||u.length<3||d===0&&($o(u)<28||o.some(p=>t[p]&&Uo(t[p],u)<42))||o.push(s)}if(o.length>=r)break}return o}function Gr(e,t={}){let n=Math.max(1,t.limit??3),r=t.lutName||ke,a=()=>{try{let i=at(e,t.actionName??null,t.directionName??null),o=t.outfitName&&i?i.outfitSource[t.outfitName]:null,d=Xe(r,o,i?i.strip:null),s=d.length>=n?d:[...d,...Hr];return Array.from({length:n},(u,p)=>[...s[p]||Hr[p%3]])}catch{return Array.from({length:n},(i,o)=>[...Hr[o%3]])}};try{let o=Je(e,{actionName:t.actionName??void 0,directionName:t.directionName??void 0,outfitName:t.outfitName??void 0,lutName:r}).frames[0];if(!o||o.layers.length===0)return a();let d=o.layers.find(p=>p.kind==="outfit")||o.layers.find(p=>p.kind==="base")||o.layers[o.layers.length-1],u=Ko(d.indices,d.palette,d.transparentIndex,n).map(p=>d.palette[p]).filter(p=>Array.isArray(p)&&p.length>=3).map(p=>[p[0],p[1],p[2]]);if(u.length===0)return a();for(;u.length<n;)u.push([...u[u.length-1]]);return u.slice(0,n)}catch{return a()}}var Vr=["locomotion","combat","defense","reaction","other"],zo={idle:"locomotion",walk:"locomotion",run:"locomotion",walk_exhausted:"locomotion",skid:"locomotion",jump:"locomotion",fall:"locomotion",roll:"locomotion",guard:"defense",parry_recoil:"defense",hit:"reaction",death:"reaction",attack_unarmed:"combat",cast:"combat"},vi={locomotion:"catLocomotion",combat:"catCombat",defense:"catDefense",reaction:"catReaction",other:"catOther"};function Wr(e,t){let n=e?.actions?.[t];return!!(n?.taxonomy&&Array.isArray(n.taxonomy.vfxRefs)&&n.taxonomy.vfxRefs.length>0)}function jo(e){return!e||!e.actions?!1:Object.values(e.actions).some(t=>!!(t?.taxonomy?.vfxRefs&&t.taxonomy.vfxRefs.length>0))}function Yo(e,t){let n=zo[t];if(n)return n;let r=e?.actions?.[t]?.taxonomy,a=oe(r)&&typeof r.category=="string"?r.category:void 0;return a&&Vr.includes(a)&&Vr.includes(a)?a:"other"}function Xo(e,t,n="en-US"){let r=oe(e)?e:null,a=Array.isArray(e)?e.filter(d=>typeof d=="string"):Ze(r),i=new Map;for(let d of a){let s=Yo(r,d),u=i.get(s)||[];u.push(d),i.set(s,u)}let o=[];for(let d of Vr){let s=i.get(d);!s||s.length===0||o.push({id:d,label:G(n,vi[d]),labelKey:vi[d],items:s.map(u=>({id:u,label:$t(u,n),selected:u===t,hasVfx:r?Wr(r,u):!1}))})}return o}function $r(e,t={}){let n=t.locale||"en-US",r=Ze(e);if(r.length===0)return{kind:"hidden",visible:!1};let a=t.actionName&&r.includes(t.actionName)?t.actionName:r.includes("idle")?"idle":r[0];return r.length===1?{kind:"static",visible:!0,action:r[0],label:$t(r[0],n)}:r.length>6?{kind:"menu",visible:!0,grouped:!0,groups:Xo(e,a,n)}:{kind:"menu",visible:!0,grouped:!1,groups:[{id:"all",label:G(n,"motion"),labelKey:"motion",items:r.map(i=>({id:i,label:$t(i,n),selected:i===a,hasVfx:e?Wr(e,i):!1}))}]}}function Zo(e){return!e||typeof e!="object"?!1:Object.values(e).some(t=>!!(t&&t.sprite&&typeof t.sprite.indices=="string"))}function Jo(e,t={}){let n=Zo(e?.hats),r=t.locale||"en-US",a=t.outfitName!==void 0?t.outfitName==="base"||t.outfitName==="none"?"":t.outfitName||"":e?.defaultOutfit||"",i=a&&e?.outfits?e.outfits[a]:void 0,o=!!(i&&(i.coverage==="full_head"||i.suppressesHeadgear===!0)),d=n&&o?G(r,"fullHeadHint"):"";return{visible:n,disabled:n&&o,suppressedByOutfit:o,forceOff:n&&o,reason:o?"helm-over-gear":null,tip:d,reasonText:d}}function Ur(e,t={}){let n=e&&e.outfits&&typeof e.outfits=="object"?Object.keys(e.outfits):[],r=t.locale||"en-US",a=t.outfitName,i="";a&&a!=="base"&&a!=="none"&&n.includes(a)?i=a:a===void 0&&e?.defaultOutfit&&n.includes(e.defaultOutfit)&&(i=e.defaultOutfit);let o=[{id:"",label:G(r,"baseOutfit"),selected:i===""}];for(let d of n)o.push({id:d,label:$a(d,e,r),selected:i===d});return{visible:n.length>0,selected:i,options:n.length>0?o:[]}}var wi={spirit_grimoire:"灵能法典",mini_pack:"迷你背包",spirit_bell:"灵铃",tiny_crown:"迷你王冠",paladin_circlet:"圣骑头环",jade_sword:"玉剑",jade_crown:"玉冠",chibi_wand:"Q版法杖",chibi_beret:"贝雷帽",cozy_hat:"暖绒帽"};function un(e,t,n="en-US"){return n==="zh-CN"&&wi[e]?wi[e]:t&&typeof t.label=="string"&&t.label.trim().length>0?t.label:e.replace(/_/g," ").replace(/\\b\\w/g,r=>r.toUpperCase())}function qo(e,t={}){let n=t.locale||"en-US";return it(e).map(r=>({id:r.id,label:un(r.id,r.item,n),socket:r.socket,selected:t.selectedId===r.id}))}function ki(e,t,n){return Ra(e,t,n)}function Kr(e,t={}){let n=t.locale||"en-US",r=Ze(e),a=t.actionName&&r.includes(t.actionName)?t.actionName:r.includes("idle")?"idle":r[0]||null,i=Dt(a&&e?.actions?e.actions[a]:void 0),o=i.includes(t.directionName||"")?t.directionName:i.includes("S")?"S":i[0]??null,d=Gn(i,o),s=Ur(e,{outfitName:t.outfitName,locale:n}),u=Jo(e,{outfitName:s.selected||null,locale:n}),p=qo(e,{locale:n}),v=a?Wr(e,a):!1;return{motion:$r(e,{actionName:a,locale:n}),direction:{visible:!d.hidden,available:i},compass:d,palette:{visible:!0,keys:Vn(e)},outfit:s,weapon:{visible:p.length>0,options:p,count:p.length},headgear:u,vfx:{visible:jo(e),actionHasVfx:v,tip:v?G(n,"vfxHintOn"):G(n,"vfxHintIdle")}}}var Qo="E SE S SW W NW N NE".split(" "),[Ut,fn,Wn,zr,Kt,$n,Un,zt]="idle,walk,run,skid,jump,fall,roll,guard".split(","),es="unarmed,,sword_1,dual,polearm,heavy,staff,bow".split(",").map(e=>"attack"+(e?"_"+e:"")),ts={L:"a",R:"d",U:"w",D:"s"},Yr=(e,t)=>Object.prototype.hasOwnProperty.call(e,t),Si=(e,t)=>e<-t?-t:e>t?t:e;function Ci(e){let t=e.code||e.key||"";return t===" "||t[0]==="S"&&t[2]==="a"?" ":t[0]==="S"&&t[1]==="h"?"h":t[0]==="C"&&t[1]==="o"?"c":t[0]==="A"&&t[5]?ts[t[5]]||"":t[0]==="K"&&t[2]==="y"&&t[3]?t[3].toLowerCase():t.length===1?t.toLowerCase():""}function Mi(e){for(let n of["sword","heavy","bow"]){let r=[1,2,3,4].map(a=>`attack_${n}_${a}`).filter(a=>Yr(e,a));if(r.length>1)return r}let t=es.find(n=>Yr(e,n))||Object.keys(e).find(n=>n.startsWith("attack"));return t?[t]:[]}function jr(e,t,n){let r=e?.actions?.[t];if(!r)return n;let a=r.strip||Object.values(r.directions||{})[0]?.strip,i=a?.width&&e?.cell?Math.max(1,Math.round(a.width/e.cell)):4;return Math.max(180,i*Math.max(40,Number(r.frameDurationMs)||100))}function Ii(e){let{doc:t,stage:n,rigWrap:r,getPlayer:a,getRig:i}=e,o=!1,d=0,s=0,u=1,p=0,v=0,y=0,C=0,w=0,O=0,A=1,B=0,D=1,N=0,P=0,Y=0,X=null,E=null,V=null,te=null,Q=[],ne=new Set,Pe=()=>(e.isChinese()?"操控|操控关|移动|疾跑|攻击|翻滚|跳跃|防御|操控模式：开|已切回逐帧检视":"Play|Play Off|Move|Run|Attack|Roll|Jump|Guard|Play Mode: ON|Inspect Mode").split("|"),ae=k=>ne.has(k),Re=()=>i()?.actions,j=k=>{let M=Re();return!!(M&&Yr(M,k))},Se=()=>Object.keys(Object.values(Re()||{})[0]?.directions||{}),me=()=>Se().length>=4,Ce=(k,M,_)=>k.setAttribute(M,String(_)),J=(k,M)=>k.appendChild(M),q=(k,M,_)=>k?.addEventListener?.(M,_),ue=k=>typeof requestAnimationFrame=="function"?requestAnimationFrame(k):0,le=()=>{r&&(r.style.transform=o?`translate3d(${Math.round(p)}px,${Math.round(v+y)}px,0)`:"")},ge=k=>{u=k;let M=a();M&&!me()&&M.flipped!==k<0&&M.setFlip(k<0)};function U(k,M=!1){let _=a();!_||!k||!j(k)||(_.actionName!==k||M?(_.selectAction(k),_.playing||_.play(),X=k,e.onSyncActionUi()):_.playing||_.play())}function K(){let k=Re();if(!k||B>0)return;let M=Mi(k);if(!M.length)return;Y<=0&&(P=0);let _=M[P++%M.length];Y=750,N=jr(i(),_,360),O=w=0,U(_,!0)}function ee(){B>0||y<-1||!j(Kt)&&!j($n)||(C=-340,y=-1,N=O=0,U(j(Kt)?Kt:$n,!0))}function W(){if(!(!Re()||B>0)){if(!j(Un))return ee();B=jr(i(),Un,360),D=u,N=O=w=0,U(Un,!0)}}function Le(){p=v=y=C=w=O=B=N=0,le(),o&&j(Ut)&&U(Ut,!0)}let re=()=>{for(let[k,M]of Q)Ce(k,"data-on",[...M].some(ae)||M==="j"&&N>0||M===" l"&&B>0||M==="kw"&&y<-.5)},qe=()=>{o&&re()};function De(k){if(!o){d=0;return}let M=Math.min(50,Math.max(1,k-(s||k))),_=M/1e3,Me=be=>be>M?be-M:0;s=k;let Fe=a(),Ie=i(),wt=Ie?.actions;if(Fe&&wt){Y=Me(Y);let be=+ae("d")-+ae("a"),et=me()?+ae("s")-+ae("w"):0,lt=be!==0||et!==0,mn=ae("c"),He=y>=-.5,kt=j(zt);if(B>0)B=Me(B),p+=D*290*_;else if(N>0)N=Me(N),mn&&kt&&(N=0,U(zt));else if(mn&&kt&&He)w=O=0,U(zt);else{if(be&&ge(be>0?1:-1),me()&&lt){let $e=Se(),dt=Qo[Math.round(Math.atan2(et,be)*4/Math.PI)+8&7],jt=Math.abs(be)>=Math.abs(et)?be>0?"E":"W":et>0?"S":"N",Yt=$e.includes(dt)?dt:$e.includes(jt)?jt:0;Yt&&Fe.directionKey!==Yt&&Fe.selectDirection(Yt)}let ct=ae("h")&&lt&&j(Wn)&&He;if(ct?(w+=M,O=0,A=u):(w>=260&&He&&j(zr)&&(O=jr(Ie,zr,280)),w=0),O>0)O=Me(O),p+=A*110*_,He&&U(zr);else if(lt){let $e=be&&et?1.4142:1,dt=ct?245:140;p+=be/$e*dt*_,v+=et/$e*dt*_,He&&U(ct?Wn:j(fn)?fn:Ut)}else He&&U(j(Ut)?Ut:X||Object.keys(wt)[0]||null)}(y<0||C<0)&&(C+=1180*_,y+=C*_,y>=0?y=C=0:B<=0&&N<=0&&U(C<0&&j(Kt)?Kt:j($n)?$n:null)),p=Si(p,n?Math.max(120,n.clientWidth-120>>1):240),v=Si(v,me()&&n?Math.max(60,n.clientHeight-160>>1):0),le(),re()}d=ue(De)}let pn=()=>{d&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(d),d=0},Ae=(k,M,_)=>{let Me=t.createElement(k);return k==="button"&&(Me.type="button"),M&&(Me.className=M),_&&(Me.textContent=_),Me};function Ne(k,M,_,Me){let Fe=Ae("button","wb-pc"),Ie=Ae("span","wb-pb",k);Ce(Ie,"translate","no"),J(Fe,Ie),J(Fe,Ae("span","",M)),q(Fe,"click",wt=>{wt.stopPropagation(),Me()}),J(te,Fe),Q.push([Fe,_])}function ot(){if(!n)return;E||(E=Ae("div","wb-p"),V=Ae("button","pxs-pill wb-pt"),q(V,"click",()=>Qe(!o)),te=Ae("div","wb-pk"),J(E,V),J(E,te),J(n,E));let k=Re()||{},M=Pe();E.hidden=!Object.keys(k).length,Ce(n,"data-play",o),V&&(Ce(V,"aria-pressed",o),V.textContent=M[o?0:1]+" (P)"),te&&(te.hidden=!o,te.replaceChildren?te.replaceChildren():te.textContent="",Q=[],o&&((j(fn)||me())&&Ne("A/D",M[2],"ad",()=>{ge(u>0?-1:1),U(j(fn)?fn:Ut)}),j(Wn)&&Ne("Shift",M[3],"h",()=>U(Wn,!0)),Mi(k).length&&Ne("J",M[4],"j",K),j(Un)&&Ne("Space",M[5]," l",W),j(Kt)&&!me()&&Ne("W/K",M[6],"kw",ee),j(zt)&&Ne("Ctrl",M[7],"c",()=>U(zt,!0))))}function Qe(k,M=!1){let _=!!k;if(o===_)return ot();o=_,ne.clear(),o?d||(s=0,d=ue(De)):(pn(),Le()),!M&&e.onToast&&e.onToast(Pe()[o?8:9]),ot()}let st=k=>{let M=k?Ci(k):"";M&&(ne.delete(M),qe())};return typeof window<"u"&&(q(window,"keyup",st),q(window,"blur",()=>{ne.clear(),qe()}),q(window,"pointerup",k=>{k.button===2&&(ne.delete("c"),qe())})),q(n,"pointerdown",k=>{if(!o||e.isBlocked()||k.target?.closest?.("button,select,input,.wb-bottom-stack,.pxs-appearance-panel,.wb-scene-capsule,.wb-p"))return;let _=k.button;_?_===2&&j(zt)&&(ne.add("c"),re()):K()}),q(n,"contextmenu",k=>{o&&k.preventDefault()}),{get enabled(){return o},setEnabled:Qe,toggle:()=>Qe(!o),onRigChanged:()=>{Le(),ot()},handleKeydown:k=>{if(!k||k.metaKey||k.altKey||e.isBlocked())return!1;let M=Ci(k);return M==="p"&&!k.ctrlKey&&!k.repeat?(k.preventDefault?.(),Qe(!o),!0):!o||!M||k.ctrlKey&&!(k.code||k.key||"").startsWith("Control")||!"adwshc jkl".includes(M)?!1:(k.preventDefault?.(),ne.add(M),k.repeat||(M==="j"?K():M===" "||M==="l"?W():(M==="k"||!me()&&M==="w")&&ee()),re(),!0)},handleKeyup:st,resetPosition:Le,stop:()=>{pn(),ne.clear()}}}var Oi={dark:["#38bdf8","#f59e0b","#38bdf8","#e5a94c"],light:["#0284c7","#d97706","#0284c7","#b87014"]},b=(e,t,n)=>{e&&e.setAttribute(t,String(n))},We=e=>{e&&e.replaceChildren&&e.replaceChildren()},x=(e,t,n)=>{e&&e.addEventListener(t,n)};function Ei(e){let t=e.doc||document,n=c=>t.getElementById(c),r=(c,f="",g="")=>{let h=t.createElement(c);return f&&(h.className=f),g&&(h.textContent=g),h},a=(c,f)=>{let g=t.createElement("canvas");return g.width=c,g.height=f,g},{i18n:i,stageModel:o}=e,d=e.vfxBank,s=(c,f)=>i.t(c,f),u=()=>i.locale==="zh-CN",p=c=>e.onToast&&e.onToast(c),v=c=>e.onError&&e.onError(c),y=n("stage"),C=n("canvas"),w=n("inspect-canvas"),O=n("appearance-panel"),A=n("appearance-chip"),B=n("appearance-chip-swatches"),D=n("appearance-chip-label"),N=n("appearance-body"),P=n("appearance-title"),Y=n("appearance-collapse"),X=n("palette-label"),E=n("palette-group"),V=n("outfit-group"),te=n("outfit-label"),Q=n("outfit"),ne=n("weapon-group"),Pe=n("weapon-label"),ae=n("weapon-select"),Re=n("headgear-group"),j=n("headgear-label"),Se=n("headgear-select"),me=n("headgear-reason"),Ce=n("vfx-toggle"),J=n("vfx-label"),q=n("backdrop-group"),ue=n("backdrop-darkroom"),le=n("backdrop-paper"),ge=n("backdrop-alpha"),U=n("zoom-out"),K=n("zoom-auto"),ee=n("zoom-label"),W=n("zoom-in"),Le=n("motion-group"),re=n("action-toggle"),qe=n("action-static"),De=n("action-menu"),pn=n("direction-group"),Ae=n("compass"),Ne=n("play"),ot=n("prev-frame"),Qe=n("step"),st=n("flip"),k=n("speed-select"),M=n("loop-toggle"),_=n("scrub-bar"),Me=n("scrub-fill"),Fe=n("scrub-thumb"),Ie=n("timeline"),wt=n("frame-label"),be=n("rail-vfx"),et=n("rail-vfx-dot"),lt=n("rail-tweak"),mn=n("rail-tweak-dot"),He=n("rail-onion"),kt=n("rail-inspect"),ct=n("rail-export"),$e=n("wb-drawer"),dt=n("wb-drawer-title"),jt=n("wb-drawer-close"),Yt=n("wb-panel-vfx"),Xr=n("wb-vfx-filters"),Zr=n("wb-vfx-grid"),Ri=n("wb-vfx-controls"),Jr=n("wb-vfx-empty"),Li=n("wb-vfx-socket-label"),Kn=n("wb-vfx-socket"),Ni=n("wb-vfx-layer-label"),zn=n("wb-vfx-layer-back"),jn=n("wb-vfx-layer-front"),Ti=n("wb-vfx-trigger-label"),Ai=n("wb-vfx-trigger-val"),hn=n("wb-vfx-trigger"),Fi=n("wb-vfx-dx-val"),Yn=n("wb-vfx-dx"),_i=n("wb-vfx-dy-val"),Xn=n("wb-vfx-dy"),qr=n("wb-vfx-clear"),Pi=n("wb-vfx-json"),Qr=n("wb-vfx-copy"),gn=n("wb-vfx-send"),ea=n("wb-vfx-save"),Di=n("wb-vfx-send-hint"),Hi=n("wb-panel-tweak"),ta=n("wb-tweak-empty"),Bi=n("wb-tweak-body"),Gi=n("wb-tweak-gear-label"),Zn=n("wb-tweak-gear"),Vi=n("wb-tweak-drag-hint"),Wi=n("wb-tweak-dx-val"),Jn=n("wb-tweak-dx"),$i=n("wb-tweak-dy-val"),qn=n("wb-tweak-dy"),Ui=n("wb-tweak-layer-label"),Qn=n("wb-tweak-layer-back"),er=n("wb-tweak-layer-front"),Ki=n("wb-tweak-outline-title"),tr=n("wb-tweak-outline-toggle"),na=n("wb-tweak-outline-presets"),zi=n("wb-tweak-hair-title"),ra=n("wb-tweak-hair-empty"),nr=n("wb-tweak-hair-row"),bn=n("wb-tweak-compare"),aa=n("wb-tweak-reset"),ji=n("wb-tweak-json"),ia=n("wb-tweak-copy"),yn=n("wb-tweak-send"),oa=n("wb-tweak-save"),Yi=n("wb-tweak-send-hint"),rr=n("export-modal"),Xi=n("export-title"),sa=n("export-close"),Zi=n("export-scale-label"),Ji=n("export-format-label"),ar=n("export-fmt-png"),ir=n("export-fmt-gif"),la=n("export-stage"),St=n("export-canvas"),or=n("export-meta"),sr=n("export-download"),l=null,F=null,ye="",$="none",he=!1,Ue="png",xe=2,Ct=0,Oe=!1,Xt=null,ca=null,ut=!1,Zt=!1,_e=!1,ft="auto",lr="all",ie="",Ke="center",ze="front",Be=0,ve=0,we=0,Z="",Jt={index:0,count:1},cr=null,Mt=!1,da=0,ua=0,fa=0,pa=0,xn=!1,qt=!1,Qt=!1,It=0,en=new Map,dr=[],Ot=()=>(l&&Z?l.gearTweaks[Z]:null)||{dx:0,dy:0,layer:null},ma=()=>!!(l&&(_e||Object.values(l.gearTweaks).some(c=>c.dx||c.dy||c.layer)||Object.values(l.hairVisibility).some(c=>c===!1))),ha=()=>{let c=ai(e.getViewportWidth()||760,$!=="none");return ca!==c&&(ca=c,Xt=null),Xt!==null?Xt:c},ga=()=>{let c=y&&y.getBoundingClientRect?y.getBoundingClientRect():{width:0,height:0};return{width:Math.round(c.width>80?c.width:e.getViewportWidth()||720),height:Math.round(c.height>80?c.height:560)}},ur=()=>F?[...it(F),...Bt(F)]:[],fr=()=>{try{return!!(typeof window<"u"&&window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)}catch{return!1}};function tn(c){let f=c||F;if(!f)return 2;try{let g=xt(f),{width:h,height:m}=ga(),S=$!=="none"&&_r(e.getViewportWidth()||760)==="docked"?24:0;return on(Math.min(Math.floor(Math.max(64,h-96-S)/Math.max(1,g.viewportW)),Math.floor(Math.max(64,m*.62)/Math.max(1,g.viewportH)))||1,1,6)}catch{return 2}}function tt(c){l&&(l.setScale(on(c,1,6)),ee.textContent=`${l.scale}×`,U.disabled=l.scale<=1,W.disabled=l.scale>=6,fe(),e.onStateChange&&e.onStateChange())}function fe(){if(!Zt||!F||!l){w.hidden=!0,cr=null,b(w,"data-label-count",0),b(w,"data-pixel-grid",!1);return}w.hidden=!1;let{width:c,height:f}=ga();w.width!==c&&(w.width=c),w.height!==f&&(w.height=f);let g=Lr(F,{actionName:l.actionName,directionName:l.directionKey,outfitName:l.requestedOutfit,lutName:l.lut}),h=Fa(l.getInspectPoints(),{viewportW:l.viewportW,viewportH:l.viewportH,offsetY:l.offsetY,scale:l.scale,canvasW:c,canvasH:f,frameW:l.frameW,frameH:l.frameH,footPixelY:g&&g.maxPixelY>=0?g.maxPixelY+1:l.frameH,flipped:l.flipped,minTop:48,maxBottom:Math.max(88,f-108)});cr=h,b(w,"data-label-count",h.labels.length),b(w,"data-pixel-grid",h.pixelGrid),b(w,"data-baseline-y",h.baselineY);let m=w.getContext("2d");if(!m||!m.beginPath)return;m.clearRect(0,0,c,f);let[,,S,L]=Oi[o.theme==="light"?"light":"dark"],R=o.material==="paper";if(h.pixelGrid){m.save(),m.strokeStyle=R?"rgba(92,67,34,0.16)":"rgba(255,255,255,0.08)",m.lineWidth=1,m.beginPath();let T=Math.max(4,l.scale);for(let z=h.frameX;z<=h.frameX+h.frameW;z+=T)m.moveTo(z+.5,h.frameY),m.lineTo(z+.5,h.frameY+h.frameH);for(let z=h.frameY;z<=h.frameY+h.frameH;z+=T)m.moveTo(h.frameX,z+.5),m.lineTo(h.frameX+h.frameW,z+.5);m.stroke(),m.restore()}m.save(),m.strokeStyle=S,m.globalAlpha=.7,m.setLineDash&&m.setLineDash([4,3]),m.beginPath(),m.moveTo(Math.max(12,h.frameX-24),h.baselineY+.5),m.lineTo(Math.min(c-12,h.frameX+h.frameW+24),h.baselineY+.5),m.stroke(),m.restore();let H=R?"rgba(255,255,255,0.92)":"rgba(16,19,25,0.9)";for(let T of h.labels)m.save(),m.strokeStyle=T.isGear?L:S,m.lineWidth=1,m.beginPath(),m.moveTo(T.crossX-4,T.crossY+.5),m.lineTo(T.crossX+4,T.crossY+.5),m.moveTo(T.crossX+.5,T.crossY-4),m.lineTo(T.crossX+.5,T.crossY+4),m.stroke(),m.beginPath(),m.globalAlpha=.72,m.moveTo(T.crossX,T.crossY),m.lineTo(T.elbowX,T.centerY),m.lineTo(T.anchorX,T.centerY),m.stroke(),m.globalAlpha=1,m.fillStyle=H,m.fillRect(T.pillX,T.pillY,T.pillW,T.pillH),m.strokeRect(T.pillX+.5,T.pillY+.5,T.pillW-1,T.pillH-1),m.fillText&&(m.fillStyle=R?"#17191f":"#eef0f4",m.font="500 10px ui-monospace,monospace",m.textBaseline="middle",m.fillText(T.tag,T.pillX+5,T.centerY+.5)),m.restore()}function pt(){let c=F&&l?Lr(F,{actionName:l.actionName,directionName:l.directionKey,outfitName:l.requestedOutfit,lutName:l.lut}):void 0,f=o.material;if(b(y,"data-backdrop",f),y.dataset&&(y.dataset.backdrop=f),c&&y.style&&y.style.setProperty("--pxs-ground-top",`${c.footPct.toFixed(2)}%`),l){let[g,h]=Oi[o.theme==="light"?"light":"dark"];l.setOnionColors(g,h),l.setOutlineBackdrop(f)}for(let[g,h,m]of[[ue,"darkroom","bdDarkroom"],[le,"paper","bdPaper"],[ge,"alpha","bdAlpha"]])b(g,"aria-pressed",f===h),b(g,"aria-label",s(m)),g.title=s(m);b(q,"aria-label",s("backdrop")),b(K,"aria-label",s("zoomAuto")),K.title=s("zoomAuto"),fe()}function Et(c,f,g){We(c);for(let[h,m]of f){let S=t.createElement("option");S.value=h,S.textContent=m,c.appendChild(S)}c.value=g}function Ge(){let c=ha();if(b(O,"data-collapsed",c),A.hidden=!c,N.hidden=c,P.textContent=D.textContent=s("appearance"),b(Y,"aria-label",s("appearanceCollapse")),Y.title=s("appearanceCollapse"),b(A,"aria-label",s("appearanceExpand")),b(A,"aria-expanded",!c),!F||!l)return;We(B);for(let S of Gr(F,{actionName:l.actionName,directionName:l.directionKey,outfitName:l.requestedOutfit,lutName:l.lut})){let L=r("i");L.style.background=Br(S),B.appendChild(L)}X.textContent=s("palette"),We(E);for(let S of Vn(F)){let L=r("button","pxs-pill wb-pal-btn");L.type="button",L.id=`palette-btn-${S}`;let R=An(S,i.locale);b(L,"data-palette",S),b(L,"aria-pressed",l.lut===S),b(L,"aria-label",`${s("palette")}: ${R}`),L.title=R;let H=r("span","pxs-swatch-dots");b(H,"aria-hidden",!0);for(let T of Gr(F,{actionName:l.actionName,directionName:l.directionKey,outfitName:l.requestedOutfit,lutName:S})){let z=r("i");z.style.background=Br(T),b(z,"data-rgb",T.join(",")),H.appendChild(z)}L.appendChild(H),L.appendChild(r("span","",R)),x(L,"click",()=>Ve(()=>l.selectLut(S))),E.appendChild(L)}let f=Ur(F,{outfitName:ye||void 0,locale:i.locale});if(V.hidden=!f.visible,te.textContent=s("outfit"),b(Q,"aria-label",s("outfit")),f.visible){let S=l.resolvedOutfit();ye=ye==="base"?"base":ye&&f.options.some(L=>L.id===ye)?ye:S||"base",Et(Q,f.options.map(L=>[L.id||"base",L.label]),ye)}else ye="";let g=Kr(F,{actionName:l.actionName,directionName:l.directionKey,outfitName:ye||void 0,locale:i.locale}),h=it(F),m=Bt(F);ne.hidden=h.length===0,Pe.textContent=s("weapon"),b(ae,"aria-label",s("weapon")),h.length&&Et(ae,[["",s("slotAll")],...h.map(S=>[S.id,un(S.id,S.item,i.locale)])],l.showWeapon&&l.weaponId?l.weaponId:""),Re.hidden=m.length===0,j.textContent=s("headgear"),b(Se,"aria-label",s("headgear")),m.length?(g.headgear.forceOff&&(l.showHeadgear||l.hatId)&&l.setHatId(null),Se.disabled=g.headgear.disabled,Se.title=g.headgear.tip||s("headgear"),Et(Se,[["",s("slotAll")],...m.map(S=>[S.id,un(S.id,S.item,i.locale)])],!g.headgear.forceOff&&l.showHeadgear&&l.hatId?l.hatId:""),me.hidden=!g.headgear.disabled,me.textContent=g.headgear.disabled?g.headgear.reasonText:""):(me.hidden=!0,me.textContent=""),Ce.hidden=!g.vfx.visible,J.textContent=s("vfx"),b(Ce,"aria-pressed",l.showVfx),b(Ce,"aria-label",s("vfx")),Ce.title=g.vfx.tip}function Rt(){let c=$r(F,{actionName:l?l.actionName:null,locale:i.locale});c.kind==="static"?(re.hidden=!0,qe.hidden=!1,qe.textContent=c.label,Oe=!1):c.kind==="menu"?(re.hidden=!1,qe.hidden=!0,re.textContent=$t(l&&l.actionName||c.groups[0].items[0].id,i.locale),b(re,"aria-label",s("switchAction")),re.title=s("switchAction")):(re.hidden=!0,qe.hidden=!0,Oe=!1),Le.hidden=c.kind==="hidden";let f=Oe&&c.kind==="menu";if(De.hidden=!f,b(re,"aria-expanded",f),We(De),!(!f||c.kind!=="menu")){b(De,"aria-label",s("motion"));for(let g of c.groups){if(c.grouped){let h=r("div","menu-group-label",g.label);b(h,"data-group",g.id),De.appendChild(h)}for(let h of g.items){let m=r("button","menu-item",h.label);m.type="button",b(m,"role","option"),b(m,"data-action",h.id),b(m,"aria-selected",!!(l&&h.id===l.actionName)),x(m,"click",()=>{Oe=!1,Ve(()=>l.selectAction(h.id))}),De.appendChild(m)}}}}function ba(){let c=Gn(l?l.directions():[],l?l.directionKey:null);if(pn.hidden=c.hidden,b(Ae,"aria-label",s("direction")),We(Ae),!c.hidden)for(let f of c.cells){if(f.center||!f.key){let m=r("span","pxs-compass-center");b(m,"aria-hidden",!0),Ae.appendChild(m);continue}let g=r("button","pxs-compass-cell",f.key);g.type="button",Fn(g),b(g,"data-dir",f.key),g.disabled=f.disabled,b(g,"aria-pressed",!!(f.available&&l&&f.key===l.directionKey)),b(g,"aria-label",f.available?`${s("direction")} ${f.key}`:f.key);let h=f.key;x(g,"click",()=>{!g.disabled&&l&&Ve(()=>l.selectDirection(h))}),Ae.appendChild(g)}}function Ee(){let c=!!(l&&l.playing);Ne.textContent=s(c?"pause":"play"),b(Ne,"aria-label",Ne.textContent),b(ot,"aria-label",s("prevFrame")),ot.title=s("prevFrame"),b(Qe,"aria-label",s("nextFrame")),Qe.title=s("nextFrame"),b(st,"aria-pressed",!!(l&&l.flipped)),b(st,"aria-label",s("flip")),st.title=s("flip"),b(M,"aria-pressed",!!(l&&l.forceLoop)),b(M,"aria-label",s("loopToggle")),M.title=s("loopToggle"),b(k,"aria-label",s("speed")),k.title=s("speed")}function vn(c,f){let g=Math.max(1,f),h=g<=1?100:Math.round(c/(g-1)*100);Me.style.width=`${h}%`,Fe.style.left=`${h}%`,wt.textContent=s("frameOf",{i:c+1,n:g}),b(_,"aria-label",s("scrubTimeline")),b(_,"aria-valuemax",g),b(_,"aria-valuenow",c+1);for(let m=0;m<Ie.children.length;m++){let S=Ie.children[m];m===c?b(S,"aria-current","step"):S.removeAttribute("aria-current")}}function pr(c){We(Ie),b(Ie,"aria-label",s("timelineLabel"));for(let f=0;f<c;f++){let g=r("button","wb-tick-btn");g.type="button",b(g,"data-frame-index",f),b(g,"aria-label",s("frameLabel",{n:f+1})),x(g,"click",()=>{l&&(l.seekFrame(f),Ee())}),Ie.appendChild(g)}vn(Jt.index,c)}function ya(c){if(!l||l.frameCount()<=1)return;let f=_.getBoundingClientRect?_.getBoundingClientRect():{width:100,left:0},g=Math.max(0,Math.min(1,(c-(Number(f.left)||0))/Math.max(1,f.width||100)));l.seekFrame(Math.round(g*(l.frameCount()-1))),Ee()}function ce(){let c=$!=="none"&&_r(e.getViewportWidth()||760)==="floating";$e.hidden=$==="none",b($e,"data-drawer",$),b($e,"data-floating",c),Yt.hidden=$!=="vfx",Hi.hidden=$!=="tweak",b(be,"aria-pressed",$==="vfx"),b(lt,"aria-pressed",$==="tweak"),b(He,"aria-pressed",ut),b(kt,"aria-pressed",Zt),b(ct,"aria-pressed",he),et.hidden=!ie,mn.hidden=!ma();for(let[f,g]of[[be,"railVfx"],[lt,"railTweak"],[He,"railOnion"],[kt,"railInspect"],[ct,"railExport"],[jt,"close"]])b(f,"aria-label",s(g)),f.title=s(g);dt.textContent=$==="vfx"?s("railVfx"):$==="tweak"?s("railTweak"):"",b(C,"data-drag",$==="tweak"&&!!Z),b(C,"data-dragging",Mt)}function xa(c){let f=fr();for(let g of dr){if(!g.d.frames.length)continue;let h=g.d.frames[f?0:Math.floor(c/g.d.frameDuration)%g.d.frames.length],m=Math.max(1,Math.min(2,Math.floor(Math.min(48/Math.max(1,h.width),36/Math.max(1,h.height)))||1)),S=h.width*m,L=h.height*m;g.c.width!==S&&(g.c.width=S),g.c.height!==L&&(g.c.height=L);let R=g.c.getContext("2d");R&&(R.imageSmoothingEnabled=!1,R.clearRect(0,0,S,L),R.drawImage(h,0,0,S,L))}}let wn=()=>{It&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(It),It=0};function qi(){if(wn(),$!=="vfx"||(xa(Date.now()),fr()||typeof requestAnimationFrame!="function"))return;let c=f=>{if($!=="vfx"){It=0;return}xa(f),It=requestAnimationFrame(c)};It=requestAnimationFrame(c)}let kn=c=>Math.max(-128,Math.min(128,Number.isFinite(c)?Math.round(c):0)),mt=c=>c&&typeof c=="object"&&!Array.isArray(c)?JSON.parse(JSON.stringify(c)):{};function va(){let c=F&&F.slotOverrides&&F.slotOverrides.schemaVersion==="pxs-slot-overrides/1"?mt(F.slotOverrides):{},f={schemaVersion:"pxs-slot-overrides/1",slots:mt(c.slots)},g=mt(c.items);if(l)for(let[m,S]of Object.entries(l.gearTweaks)){if(!S||!S.dx&&!S.dy&&!S.layer)continue;let L=mt(g[m]),R=mt(L.all),H=mt(R.offset);(S.dx||S.dy)&&(R.offset={x:kn((Number(H.x)||0)+S.dx),y:kn((Number(H.y)||0)+S.dy)}),(S.layer==="back"||S.layer==="front")&&(R.layer=S.layer),L.all=R,g[m]=L}Object.keys(g).length&&(f.items=g);let h=mt(c.vfx);if(ie&&l){let m=l.actionName||"idle",S=Array.isArray(h[m])?[...h[m]].filter(R=>R&&R.vfxId!==ie):[],L={vfxId:ie,layer:ze==="back"?"back":"front",triggerFrame:Math.max(0,Math.floor(Be)),anchor:Ke||"center"};(ve||we)&&(L.offset={x:kn(ve),y:kn(we)}),S.push(L),h[m]=S}return Object.keys(h).length&&(f.vfx=h),f}let wa=(c,f,g,h,m)=>{let S=!!e.onSaveOverrides,L=S&&(!e.canSaveOverrides||e.canSaveOverrides());if(c&&(c.hidden=!S,c.disabled=!L||!f||Qt,c.textContent=s(Qt?"saving":"saveOverrides")),g){let R=[];if(S&&!L&&e.getSaveReadOnlyHint){let H=e.getSaveReadOnlyHint();H&&R.push(H)}h||R.push(m),g.hidden=R.length===0,g.textContent=R.join(" · ")}};async function ka(){if(!(Qt||!e.onSaveOverrides||!F||e.canSaveOverrides&&!e.canSaveOverrides())){Qt=!0,nt(),pe();try{await e.onSaveOverrides(va())}catch(c){let f=c instanceof Error?c.message:String(c||"save failed");v(f),p(f)}finally{Qt=!1,nt(),pe()}}}function nt(){let c=!!ie;Jr.hidden=c,Ri.hidden=!c,Jr.textContent=s("vfxDrawerEmpty"),Li.textContent=s("vfxSocket"),Ni.textContent=s("vfxLayer"),zn.textContent=s("layerBack"),jn.textContent=s("layerFront"),b(zn,"aria-pressed",ze==="back"),b(jn,"aria-pressed",ze==="front"),Ti.textContent=s("vfxTriggerFrame"),Ai.textContent=String(Be),hn.value=String(Be),b(hn,"max",Math.max(0,(l?l.frameCount():4)-1)),Fi.textContent=`${ve}px`,Yn.value=String(ve),_i.textContent=`${we}px`,Xn.value=String(we),qr.textContent=s("vfxClear"),Qr.textContent=s("vfxCopyBind"),gn.textContent=s("vfxSendBind"),Pi.textContent=c?vt(yt({vfxId:ie,socket:Ke,layer:ze,triggerFrame:Be,dx:ve,dy:we})):"";let f=e.canSendChat();gn.hidden=!f,gn.disabled=!f||!c||qt,wa(ea,c,Di,f,u()?"可复制 JSON 粘贴到对话中使用。":"Copy JSON to paste into chat.")}let Te=()=>{l&&l.setVfxOverlay(ie?{vfxId:ie,socket:Ke,layer:ze,triggerFrame:Be,dx:ve,dy:we}:null),ce(),nt()};function Lt(){let c=d&&d.assets||{},f=Object.keys(c);We(Xr);for(let h of Dn){let m=r("button","pxs-pill",h==="all"?`${s("vfxFilterAll")} ${f.length}`:s(h==="loop"?"vfxFilterLoop":h==="once"?"vfxFilterOnce":h==="combat"?"vfxFilterCombat":"vfxFilterMove"));m.type="button",b(m,"data-wb-vfx-filter",h),b(m,"aria-pressed",lr===h),x(m,"click",()=>{lr=h,Lt()}),Xr.appendChild(m)}We(Zr),dr.length=0;for(let h of f){let m=c[h];if(!Bn(h,m,lr))continue;if(!en.has(h))try{en.set(h,Nn(m,"original",a))}catch{en.set(h,null)}let S=en.get(h)||null,L=r("button","wb-vfx-card");L.type="button",b(L,"data-wb-vfx-id",h),b(L,"aria-pressed",ie===h);let R=r("div","pxs-stage wb-vfx-thumb");b(R,"data-backdrop","darkroom");let H=a(48,36);b(H,"aria-hidden",!0),R.appendChild(H),L.appendChild(R),L.appendChild(r("span","wb-vfx-name",Hn(h,m,i.locale))),x(L,"click",()=>{ie=ie===h?"":h,Te(),Lt()}),Zr.appendChild(L),S&&dr.push({d:S,c:H})}let g=[...new Set(["center","head_top","feet","weapon_tip",...l?l.getInspectPoints().map(h=>h.id):[]])];g.includes(Ke)||(Ke="center"),Et(Kn,g.map(h=>[h,h]),Ke),nt(),qi()}function mr(c){if(!(!l||!F||!c)){if(it(F).some(f=>f.id===c)){(!l.showWeapon||l.weaponId!==c)&&l.setWeaponId(c);return}Bt(F).some(f=>f.id===c)&&!Kr(F,{actionName:l.actionName,directionName:l.directionKey,outfitName:ye||void 0,locale:i.locale}).headgear.forceOff&&(!l.showHeadgear||l.hatId!==c)&&l.setHatId(c)}}let Nt=c=>{!l||!Z||(mr(Z),l.setGearTweak(Z,c),fe(),Ge(),pe(),ce(),e.onStateChange&&e.onStateChange())},nn=(c,f)=>{let g=Ot();Nt({dx:Math.max(-32,Math.min(32,g.dx+c)),dy:Math.max(-32,Math.min(32,g.dy+f))})},hr=()=>{let c=Ot();return Aa({gearId:Z||void 0,dx:c.dx,dy:c.dy,layer:c.layer,outline:_e?ft:"none",hairLayers:l?l.hairVisibility:null})};function pe(){let c=ur();ta.hidden=c.length>0,Bi.hidden=c.length===0,ta.textContent=s("tweakNoGear"),c.length&&(!Z||!c.some(R=>R.id===Z))&&(Z=c[0].id),Gi.textContent=s("tweakTargetGear"),Et(Zn,c.map(R=>[R.id,`${un(R.id,R.item,i.locale)} (${R.socket||R.kind})`]),Z),Vi.textContent=s("tweakDragHint");let f=Ot();Wi.textContent=`${f.dx}px`,Jn.value=String(f.dx),$i.textContent=`${f.dy}px`,qn.value=String(f.dy),Ui.textContent=s("tweakLayer"),Qn.textContent=s("layerBack"),er.textContent=s("layerFront"),b(Qn,"aria-pressed",f.layer==="back"),b(er,"aria-pressed",f.layer==="front"),Ki.textContent=s("tweakOutline"),tr.textContent=_e?u()?"已开启":"On":u()?"已关闭":"Off",b(tr,"aria-pressed",_e),We(na);let g={auto:s("outlineAuto"),charcoal:s("outlineCharcoal"),umber:s("outlineUmber"),chalk:s("outlineChalk")};for(let R of Oa){let H=r("button","wb-outline-btn");H.type="button",b(H,"data-outline-preset",R),b(H,"aria-pressed",ft===R);let T=r("span","wb-outline-sw");T.style.background=Pt(R,o.material)||"#090b10",H.appendChild(T),H.appendChild(r("span","",g[R]||R)),x(H,"click",()=>{ft=R,_e=!0,l&&l.setOutlinePreset(R,o.material),pe(),ce(),e.onStateChange&&e.onStateChange()}),na.appendChild(H)}zi.textContent=s("hairLayersTitle");let h=F&&l?ki(F,l.actionName,l.directionKey):[];ra.hidden=h.length>0,nr.hidden=h.length===0,ra.textContent=s("hairLayersEmpty"),We(nr);let m={hair_back:s("hairBack"),hair_bangs:s("hairBangs"),hair_top:s("hairTop")};for(let R of h){let H=r("button","pxs-pill",m[R]);H.type="button",b(H,"data-hair-layer",R),b(H,"aria-pressed",l?l.hairVisibility[R]!==!1:!0),x(H,"click",()=>{l&&(l.setHairLayerVisibility(R,l.hairVisibility[R]===!1),pe(),ce(),e.onStateChange&&e.onStateChange())}),nr.appendChild(H)}let S=!!(l&&l.comparingOriginal);bn.textContent=s(S?"tweakComparing":"tweakCompare"),b(bn,"aria-pressed",S),aa.textContent=s("tweakReset"),ji.textContent=vt(hr()),ia.textContent=s("tweakCopyDelta"),yn.textContent=s("tweakSendDelta");let L=e.canSendChat();yn.hidden=!L,yn.disabled=!L||qt,wa(oa,!!F,Yi,L,u()?"可复制 Delta JSON 粘贴到对话中使用。":"Copy Delta JSON to paste into chat.")}let gr=()=>{Ct&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(Ct),Ct=0},Sa=()=>l?Math.max(20,Math.round(l.frameDuration/Math.max(.1,l.playbackSpeed))):100,Sn=()=>l&&!l.comparingOriginal?Pt(l.outlinePreset,o.material):null;function je(){if(gr(),rr.hidden=!he,!(!he||!l||!F)){Xi.textContent=s("exportTitle"),Zi.textContent=s("exportScale"),Ji.textContent=s("exportFormat"),ar.textContent=s("exportFmtPng"),ir.textContent=s("exportFmtGif"),b(ar,"aria-pressed",Ue==="png"),b(ir,"aria-pressed",Ue==="gif"),b(sa,"aria-label",s("close"));for(let c of["1","2","4"])b(n(`export-scale-${c}`),"aria-pressed",String(xe)===c);try{if(Ue==="gif"){if(!l.frames.length)throw new Error("No frames available to export");sr.textContent=s("exportDownloadGif"),b(la,"data-backdrop","alpha");let c=Sn(),f=c?l.frames.map(T=>Wt(T,c,a)):l.frames,g=Math.max(...f.map(T=>T.width)),h=Math.max(...f.map(T=>T.height)),m=g*xe,S=h*xe,L=Sa(),R=l.flipped;St.width=m,St.height=S;let H=T=>{let z=f[T];if(!z)return;let de=St.getContext("2d");if(!de)return;de.imageSmoothingEnabled=!1,de.clearRect(0,0,m,S),R&&typeof de.save=="function"&&typeof de.translate=="function"&&typeof de.scale=="function"&&typeof de.restore=="function"?(de.save(),de.translate(m,0),de.scale(-1,1),de.drawImage(z,0,0,z.width*xe,z.height*xe),de.restore()):de.drawImage(z,0,0,z.width*xe,z.height*xe)};if(H(0),!fr()&&f.length>1&&typeof requestAnimationFrame=="function"){let T=0,z=0,de=At=>{if(!he||Ue!=="gif"||!l){Ct=0;return}T||(T=At);let Ft=Math.floor(Math.max(0,At-T)/L)%f.length;Ft!==z&&(z=Ft,H(Ft)),Ct=requestAnimationFrame(de)};Ct=requestAnimationFrame(de)}or.textContent=`${l.frameCount()}f · ${m}×${S} px @ ${xe}× · ${L}ms`}else{sr.textContent=s("exportDownload"),b(la,"data-backdrop",o.material);let c=sn(l.frames,{scale:xe,outlineHex:Sn(),flipped:l.flipped,createCanvas:a});St.width=c.width,St.height=c.height;let f=St.getContext("2d");f&&(f.imageSmoothingEnabled=!1,f.clearRect(0,0,c.width,c.height),f.drawImage(c,0,0,c.width,c.height)),or.textContent=`${l.frameCount()}f · ${c.width}×${c.height} px @ ${xe}×`}}catch(c){or.textContent=c instanceof Error?c.message:String(c)}}}function Ve(c){if(l)try{c(),Ge(),Rt(),ba(),pt(),Ee(),Ie.children.length!==l.frameCount()&&pr(l.frameCount()),vn(l.currentFrameIndex(),l.frameCount()),$==="vfx"&&nt(),$==="tweak"&&pe(),he&&je(),fe(),e.onStateChange&&e.onStateChange()}catch(f){v("Error: "+(f instanceof Error?f.message:"decode failed"))}}function br(){k.children.length!==wr.length&&Et(k,wr.map(c=>[String(c),`${c}×`]),String(l?l.playbackSpeed:1)),k.value=String(l?l.playbackSpeed:1),b(U,"aria-label",s("zoomOut")),U.title=s("zoomOut"),b(W,"aria-label",s("zoomIn")),W.title=s("zoomIn"),pt(),Ge(),Rt(),ba(),Ee(),l?pr(l.frameCount()):vn(Jt.index,Jt.count),ce(),$==="vfx"&&Lt(),$==="tweak"&&pe(),he&&je(),fe()}function Tt(c){$=$===c&&c!=="none"?"none":c,$!=="tweak"&&l&&l.comparingOriginal&&l.setComparingOriginal(!1),$==="tweak"&&Z&&mr(Z),$==="vfx"?Lt():wn(),$==="tweak"&&pe(),ce(),Ge(),fe(),e.onOverlayChange&&e.onOverlayChange()}function Ca(c,f={}){F=c,ye="",Z="",ie="",ve=0,we=0,Be=0,_e=!1,ft="auto",l?(l.stop(),l.vfxBank=d):l=new Ht(C,{maxScale:6,minScale:1,vfxBank:d,onFrame:(h,m)=>{Jt={index:h,count:m},Ie.children.length!==m&&pr(m),vn(h,m),l&&(Ne.textContent=l.playing?s("pause"):s("play")),fe()}}),l.showWeapon=!1,l.showHeadgear=!1,l.showVfx=!1,l.flipped=!1,l.setOutlinePreset("none",o.material),l.setOnionSkin(ut),l.setRig(c,{lutName:"original",keepScale:f.keepScale});let g=ur();Z=g.length?g[0].id:"",tt(f.keepScale?l.scale:tn(c)),br(),l.play(),Ee(),rn.onRigChanged(c)}function Qi(c,f={}){if(!l){Ca(c,{keepScale:f.keepScale});return}let g=f.actionName!==void 0?f.actionName:l.actionName,h=f.directionName!==void 0?f.directionName:l.directionKey,m=f.lutName!==void 0?f.lutName:l.lut,S=f.outfitName!==void 0?f.outfitName:ye,L=f.keepScale!==void 0?f.keepScale:!0,R=l.showWeapon,H=l.weaponId,T=l.showHeadgear,z=l.hatId,de=l.showVfx;F=c,ye=S,ie="",ve=0,we=0,Be=0,_e=!1,ft="auto",l.stop(),l.vfxBank=d,l.showWeapon=!1,l.showHeadgear=!1,l.showVfx=!1,l.setOutlinePreset("none",o.material),l.setOnionSkin(ut),l.setRig(c,{actionName:g,directionName:h,outfitName:S,lutName:m,keepScale:L});let At=it(c),Ft=Bt(c);H&&At.some(an=>an.id===H)?l.setWeaponId(H):R&&!H&&At.length>0&&l.setShowWeapon(!0),z&&Ft.some(an=>an.id===z)?l.setHatId(z):T&&!z&&Ft.length>0&&l.setShowHeadgear(!0),de&&l.setShowVfx(!0);let yr=ur();(!Z||!yr.some(an=>an.id===Z))&&(Z=yr.length?yr[0].id:""),tt(L?l.scale:tn(c)),br(),l.play(),Ee()}async function Ma(c){if(!(qt||!e.canSendChat()||!e.onSendChat)){qt=!0,nt(),pe();try{await e.onSendChat(c),p(s("sentToChat"))}catch(f){let g=(u()?"发送失败：":"Failed to send: ")+(f instanceof Error?f.message:String(f||"unknown error"));v(g),p(g)}finally{qt=!1,nt(),pe()}}}let rn=Ii({doc:t,stage:y,rigWrap:C,getPlayer:()=>l,getRig:()=>F,isChinese:u,isBlocked:()=>$!=="none"||he||Oe,onSyncActionUi:()=>{Rt(),Ee(),fe()},onToast:p});function eo(c){if(!c||typeof c.key!="string"||c.metaKey||c.altKey)return!1;let f=c.target,g=f&&f.tagName?f.tagName.toUpperCase():"";if(c.key==="Escape")return he?(he=!1,je(),ce(),e.onOverlayChange&&e.onOverlayChange(),!0):Oe?(Oe=!1,Rt(),!0):$!=="none"?(Tt("none"),!0):!1;if(f&&(f.isContentEditable||g==="INPUT"||g==="TEXTAREA"||g==="SELECT")||!l)return!1;if(rn.handleKeydown(c))return!0;if(c.ctrlKey)return!1;if($==="tweak"&&Z&&/^Arrow/.test(c.key)){c.preventDefault&&c.preventDefault();let h=c.shiftKey?5:1;return nn(c.key==="ArrowLeft"?-h:c.key==="ArrowRight"?h:0,c.key==="ArrowUp"?-h:c.key==="ArrowDown"?h:0),!0}return c.key===" "||c.key==="Spacebar"?(c.preventDefault&&c.preventDefault(),l.toggle(),Ee(),!0):c.key==="ArrowLeft"?(c.preventDefault&&c.preventDefault(),Ve(()=>l.stepFrame(-1)),!0):c.key==="ArrowRight"?(c.preventDefault&&c.preventDefault(),Ve(()=>l.stepFrame(1)),!0):c.key==="f"||c.key==="F"?(l.toggleFlip(),Ee(),fe(),!0):c.key==="b"||c.key==="B"?(o.cycle(),pt(),!0):!1}x(Y,"click",()=>{Xt=!0,Ge(),fe()}),x(A,"click",()=>{Xt=!1,Ge(),fe()}),x(Q,"change",()=>{l&&(ye=Q.value||"base",Ve(()=>l.selectOutfit(ye)))}),x(ae,"change",()=>{if(l){let c=ae.value||null;Ve(()=>{l.setWeaponId(c),c&&(Z=c)})}}),x(Se,"change",()=>{if(l&&!Se.disabled){let c=Se.value||null;Ve(()=>{l.setHatId(c),c&&(Z=c)})}}),x(Ce,"click",()=>{l&&(l.setShowVfx(!l.showVfx),Ge())}),x(ue,"click",()=>{o.setMaterial("darkroom"),pt()}),x(le,"click",()=>{o.setMaterial("paper"),pt()}),x(ge,"click",()=>{o.setMaterial("alpha"),pt()}),x(U,"click",()=>l&&tt(l.scale-1)),x(W,"click",()=>l&&tt(l.scale+1)),x(K,"click",()=>F&&tt(tn(F))),x(y,"wheel",c=>{l&&(c.preventDefault&&c.preventDefault(),tt(l.scale+(c.deltaY<0?1:-1)))}),x(y,"dblclick",()=>F&&tt(tn(F))),x(re,"click",()=>{Oe=!Oe,Rt(),e.onOverlayChange&&e.onOverlayChange()}),x(Ne,"click",()=>{l&&(l.toggle(),Ee())}),x(ot,"click",()=>l&&Ve(()=>l.stepFrame(-1))),x(Qe,"click",()=>l&&Ve(()=>l.stepFrame(1))),x(st,"click",()=>{l&&(l.toggleFlip(),Ee(),fe())}),x(k,"change",()=>{let c=Number(k.value);l&&Number.isFinite(c)&&c>0&&l.setPlaybackSpeed(c)}),x(M,"click",()=>{l&&(l.setForceLoop(!l.forceLoop),Ee())}),x(_,"pointerdown",c=>{let f=c;typeof f.button=="number"&&f.button!==0||(xn=!0,ya(f.clientX))}),x(C,"pointerdown",c=>{if($!=="tweak"||!Z||!l)return;let f=c;if(typeof f.button=="number"&&f.button!==0)return;let g=Ot();Mt=!0,da=f.clientX,ua=f.clientY,fa=g.dx,pa=g.dy,ce()});let Ia=()=>{xn=!1,Mt&&(Mt=!1,ce()),l&&l.comparingOriginal&&(l.setComparingOriginal(!1),pe())};typeof window<"u"&&(x(window,"pointermove",c=>{let f=c;xn&&ya(f.clientX),Mt&&l&&Z&&Nt({dx:Math.max(-32,Math.min(32,fa+Math.round((f.clientX-da)/Math.max(1,l.scale)*(l.flipped?-1:1)))),dy:Math.max(-32,Math.min(32,pa+Math.round((f.clientY-ua)/Math.max(1,l.scale))))})}),x(window,"pointerup",Ia),x(window,"pointercancel",Ia)),x(be,"click",()=>Tt("vfx")),x(lt,"click",()=>Tt("tweak")),x(He,"click",()=>{ut=!ut,l&&l.setOnionSkin(ut),ce()}),x(kt,"click",()=>{Zt=!Zt,fe(),ce()}),x(ct,"click",()=>{he=!he,je(),ce(),e.onOverlayChange&&e.onOverlayChange()}),x(jt,"click",()=>Tt("none")),x(Kn,"change",()=>{Ke=Kn.value||"center",Te()}),x(zn,"click",()=>{ze="back",Te()}),x(jn,"click",()=>{ze="front",Te()}),x(hn,"input",()=>{Be=Math.max(0,Math.floor(Number(hn.value)||0)),Te()}),x(Yn,"input",()=>{ve=Math.round(Number(Yn.value)||0),Te()}),x(n("wb-vfx-dx-minus"),"click",()=>{ve=Math.max(-32,ve-1),Te()}),x(n("wb-vfx-dx-plus"),"click",()=>{ve=Math.min(32,ve+1),Te()}),x(Xn,"input",()=>{we=Math.round(Number(Xn.value)||0),Te()}),x(n("wb-vfx-dy-minus"),"click",()=>{we=Math.max(-32,we-1),Te()}),x(n("wb-vfx-dy-plus"),"click",()=>{we=Math.min(32,we+1),Te()}),x(qr,"click",()=>{ie="",Te(),Lt()}),x(Qr,"click",async()=>{if(!ie)return;let c=vt(yt({vfxId:ie,socket:Ke,layer:ze,triggerFrame:Be,dx:ve,dy:we})),f=await dn(c);p(f==="unavailable"?c:s("copiedItem",{item:ie}))}),x(gn,"click",()=>{ie&&Ma(ii({vfxId:ie,socket:Ke,layer:ze,triggerFrame:Be,dx:ve,dy:we},e.getRigLabel()))}),x(ea,"click",()=>{ka()}),x(Zn,"change",()=>{Z=Zn.value,mr(Z),Ge(),pe(),fe()}),x(Jn,"input",()=>Nt({dx:Math.round(Number(Jn.value)||0)})),x(n("wb-tweak-dx-minus"),"click",()=>nn(-1,0)),x(n("wb-tweak-dx-plus"),"click",()=>nn(1,0)),x(qn,"input",()=>Nt({dy:Math.round(Number(qn.value)||0)})),x(n("wb-tweak-dy-minus"),"click",()=>nn(0,-1)),x(n("wb-tweak-dy-plus"),"click",()=>nn(0,1)),x(Qn,"click",()=>Nt({layer:Ot().layer==="back"?null:"back"})),x(er,"click",()=>Nt({layer:Ot().layer==="front"?null:"front"})),x(tr,"click",()=>{_e=!_e,l&&l.setOutlinePreset(_e?ft:"none",o.material),pe(),ce(),e.onStateChange&&e.onStateChange()});let to=()=>{l&&l.comparingOriginal&&(l.setComparingOriginal(!1),pe())};x(bn,"pointerdown",()=>{l&&(l.setComparingOriginal(!0),pe())});for(let c of["pointerup","pointerleave","pointercancel"])x(bn,c,to);x(aa,"click",()=>{l&&(l.clearGearTweaks(),_e=!1,ft="auto",l.setOutlinePreset("none",o.material),l.hairVisibility={},l.setComparingOriginal(!1),l.setVfxOverlay(l.vfxOverlay),fe(),pe(),ce(),e.onStateChange&&e.onStateChange())}),x(ia,"click",async()=>{let c=vt(hr()),f=await dn(c);p(f==="unavailable"?c:s("copiedItem",{item:"Delta JSON"}))}),x(yn,"click",()=>{Ma(oi(hr(),e.getRigLabel()))}),x(oa,"click",()=>{ka()}),x(sa,"click",()=>{he=!1,je(),ce(),e.onOverlayChange&&e.onOverlayChange()}),x(ar,"click",()=>{Ue!=="png"&&(Ue="png",je())}),x(ir,"click",()=>{Ue!=="gif"&&(Ue="gif",je())});for(let c of["1","2","4"])x(n(`export-scale-${c}`),"click",()=>{xe=Number(c),je()});return x(sr,"click",()=>{if(!(!l||!F))try{if(Ue==="gif"){let c=ni(l.frames,{scale:xe,frameDurationMs:Sa(),loop:l.effectiveLoop()?"infinite":"once",outlineHex:Sn(),flipped:l.flipped,createCanvas:a}),f=`${F.id||"rig"}-${l.actionName||"idle"}${l.directionKey?"-"+l.directionKey:""}-${xe}x.gif`;p(li(c.bytes,f)?f:s("copied"))}else{let c=sn(l.frames,{scale:xe,outlineHex:Sn(),flipped:l.flipped,createCanvas:a}),f=`${F.id||"rig"}-${l.actionName||"idle"}-${xe}x.png`;p(si(c,f)?f:s("copied"))}}catch(c){v(c instanceof Error?c.message:String(c))}}),{get player(){return l},get drawer(){return $},get exportOpen(){return he},get actionMenuOpen(){return Oe},get appearanceCollapsed(){return ha()},get inspectEnabled(){return Zt},get onionEnabled(){return ut},get tweakDirty(){return ma()},get lastInspectLayout(){return cr},get lastFrame(){return Jt},buildSlotOverrides:va,setVfxBank:c=>{d=c,en.clear(),l&&(l.vfxBank=c),$==="vfx"&&Lt(),Ge()},setPlayEnabled:(c,f)=>{rn.setEnabled(c,f)},setRig:Ca,reloadRig:Qi,clearRig:()=>{l&&(l.pause(),l.stop()),F=null,Mt=!1,xn=!1,he=!1,Oe=!1,rn.setEnabled(!1,!0),wn(),gr(),rr&&(rr.hidden=!0),De&&(De.hidden=!0),b(re,"aria-expanded",!1),fe(),ce()},setDrawer:Tt,closeDrawer:()=>{$!=="none"&&Tt("none")},closeExport:()=>{he&&(he=!1,je(),ce(),e.onOverlayChange&&e.onOverlayChange())},closeActionMenu:()=>{Oe&&(Oe=!1,Rt())},handleKeydown:eo,applyScale:tt,computeFitScale:tn,applyStageMaterial:pt,syncLayout:()=>{ce(),Ge(),fe()},syncPlayback:()=>{Ee()},renderAll:br,updateChatHint:()=>{nt(),pe()},stop:()=>{rn.stop(),wn(),gr(),l&&l.stop()}}}return lo(ns);})();\nglobalThis.PXSPlayer = PXSStudioUI;\n</script><script>(()=>{"use strict";const r=PXSStudioUI,P="side_chibi_64_mvp",ge={name:"pxs-studio",version:__PXS_VERSION__};let E=null,ne=null;const o=t=>document.getElementById(t),u=(t,n,i)=>{const a=document.createElement(t);return n&&(a.className=n),i&&(a.textContent=i),a},d=(t,n,i)=>t.setAttribute(n,String(i)),p=(t,...n)=>{for(const i of n)t.appendChild(i)},f=(t,n,i)=>t.addEventListener(n,i),T=t=>t.replaceChildren(),q=(t,n)=>{const i=document.createElement("canvas");return i.width=t,i.height=n,i},K=o("app"),me=o("status"),ye=o("back-to-hub"),Lt=o("aux-switcher"),ie=o("rig-switcher-btn"),Bt=o("switcher-avatar"),qe=o("switcher-label"),O=o("rig-switcher-menu"),ae=o("refresh"),$t=o("body-wrap"),Nt=o("copilot-footer"),Ft=o("refine-composer"),x=o("refine-input"),xe=o("refine-send"),Ke=o("refine-close"),Ce=o("use-in-project"),oe=o("refine-toggle"),$=o("feedback-status"),Ze=o("overlay-scrim"),Z=o("details-toggle"),zt=o("details-popover"),Ht=o("details-title"),jt=o("details-close"),Ue=o("details-specs"),ke=o("details-shortcuts"),U=o("code-toggle"),Wt=o("code-drawer"),qt=o("code-close"),Kt=o("code-rel-note"),Zt=o("code-path"),Ut=o("code-snippet"),ve=o("code-copy"),se=o("code-status"),Ge={html:o("code-tab-html"),js:o("code-tab-js"),react:o("code-tab-react")},Gt=o("hub"),Xt=o("hub-brand"),Jt=o("hub-title"),Yt=o("hub-version"),Qt=o("hub-subtitle"),en=o("hub-pipelines-title"),tn=o("hub-pipelines-desc"),Xe=o("hub-pipelines-grid"),nn=o("hub-modular-title"),an=o("hub-modular-desc"),Je=o("hub-modular-grid"),on=o("hub-skills-title"),sn=o("hub-skills-desc"),we=o("hub-skills-grid"),ln=o("hub-vfx-title"),rn=o("hub-vfx-desc"),Ye=o("hub-vfx-filters"),Qe=o("hub-vfx-grid"),cn=o("hub-tmpl-title"),dn=o("hub-tmpl-desc"),et=o("hub-tmpl-grid"),un=o("hub-ref-title"),fn=o("hub-actions-title"),tt=o("hub-actions-list"),pn=o("hub-luts-title"),nt=o("hub-luts-list"),N=o("vfx-modal"),hn=o("vfx-modal-title"),it=o("vfx-modal-close"),bn=o("vfx-modal-stage"),gn=o("vfx-modal-canvas"),mn=o("vfx-modal-meta"),Me=o("vfx-speed-toggle"),Ee=o("vfx-bd-toggle"),yn=o("vfx-modal-json"),at=o("vfx-copy-id"),ot=o("vfx-copy-bind"),F=o("tmpl-modal"),xn=o("tmpl-modal-title"),Cn=o("tmpl-modal-badge"),st=o("tmpl-modal-close"),Dn=o("tmpl-modal-stage"),kn=o("tmpl-modal-canvas"),lt=o("tmpl-modal-caps"),vn=o("tmpl-modal-cli"),rt=o("tmpl-open-wb"),ct=o("tmpl-copy-prompt"),dt=o("tmpl-copy-cli"),Se=o("hub-toast"),ut=o("save-conflict"),wn=o("save-conflict-msg"),ft=o("save-conflict-reload"),pt=typeof navigator<"u"?navigator:void 0,m=r.createI18n({navigatorLike:pt}),s=(t,n)=>m.t(t,n),Te=r.createStageModel({theme:"dark"}),v=r.createCodeDrawer(),S=r.createDetailsPopover(),C=r.createBridge({window}),e={rig:null,source:null,activeEntry:null,bytes:null,switcherMenuOpen:!1,canMessage:!1,sending:!1,hostCapabilities:{},displayMode:"",layoutMode:"aux_pane",handshakeDone:!1,ready:!1,loading:!1,loadToken:0,selectedKey:null,builtinRigs:[],workspaceRigs:[],modularRigs:[],dir:null,dirError:null,focusPath:null,listRequested:!1,hubFilter:"all",hubVfxId:null,hubVfxSlow:!1,hubVfxPaper:!1,hubTmplId:null,hubInspectMode:!1,resumeOnAuxPane:!1,currentRigSha256:null},G=new Map,z=new Map,Re=new Map,le=new Map,Ie=[],H=new Map,re=new Map,X=[];let j=0,Pe=null,Oe=!1;const ht=()=>{try{return!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)}catch{return!1}},bt=()=>typeof window.innerWidth=="number"&&window.innerWidth>0?window.innerWidth:document.documentElement&&document.documentElement.clientWidth||0,J=t=>{Se.textContent=t,Se.hidden=!1,clearTimeout(Pe),Pe=setTimeout(()=>{Pe=null,Se.hidden=!0},1800)},A=async(t,n)=>{const i=await r.copyTextWithFallback(t);J(i==="unavailable"?t:s("copiedItem",{item:n}))},w=(t,n)=>{me.textContent=t||"",me.classList.toggle("error",!!n),d(me,"data-error",n?"true":"false")},_e=t=>C.request("ui/message",r.buildUserMessagePayload(t)),gt=()=>!!(e.rig&&e.source&&e.source.kind==="path"&&te()&&!String(te()).startsWith("builtin:")),Y=()=>{ut.hidden=!0};async function Mn(t){const n=te();if(!gt()||!n)return;const i={target:"rig",path:n,overrides:t};e.currentRigSha256&&(i.expectedSha256=e.currentRigSha256);const a=await C.request("tools/call",{name:"pxs_save_rig_overrides",arguments:i});if(a&&a.isError){if((a.structuredContent&&a.structuredContent.error&&a.structuredContent.error.code)==="CONFLICT"){wn.textContent=s("saveConflict"),ft.textContent=s("reloadFile"),ut.hidden=!1,w(s("saveConflict"),!0),J(s("saveConflict"));return}const D=a.content&&a.content[0]&&a.content[0].text||"Save failed";w(D,!0),J(D);return}const l=a&&a.structuredContent||{};e.currentRigSha256=typeof l.sha256=="string"?l.sha256:null,Y();const h=c.player?{actionName:c.player.actionName,directionName:c.player.directionKey,outfitName:ue()||(c.player.requestedOutfit==="base"?"base":void 0),lutName:c.player.lut,keepScale:!0}:{},b=await C.request("tools/call",{name:"pxs_read_rig",arguments:{path:n}}),g=b&&!b.isError&&b.structuredContent;g&&g.rig?(e.rig=g.rig,typeof g.sha256=="string"&&(e.currentRigSha256=g.sha256),c.reloadRig(g.rig,h),W()):e.rig&&l.slotOverrides&&(e.rig=Object.assign({},e.rig,{slotOverrides:l.slotOverrides}),c.reloadRig(e.rig,h)),w("",!1),J(s("savedOverrides"))}const c=r.createWorkbench({doc:document,i18n:m,stageModel:Te,vfxBank:E,getViewportWidth:()=>bt()||760,getRigLabel:()=>Le(),canSendChat:()=>e.canMessage&&!e.sending&&e.layoutMode==="aux_pane",onSendChat:async t=>{await _e(t)},canSaveOverrides:()=>gt()&&!e.loading,getSaveReadOnlyHint:()=>s("saveReadOnlyBuiltin"),onSaveOverrides:Mn,onToast:J,onError:t=>w(t,!0),onStateChange:()=>{W(),S.isOpen&&Ne()},onOverlayChange:()=>k()});function Ve(t){if(G.has(t))return G.get(t);const n=E&&E.assets?E.assets[t]:null;if(!n)return null;try{const i=r.decodeVfxAsset(n,"original",q);return G.set(t,i),i}catch{return G.set(t,null),null}}function ce(t,n,i,a,l){if(!t||!n||!t.getContext)return;const h=l||Math.max(1,Math.min(4,Math.floor(Math.min(i/Math.max(1,n.width),a/Math.max(1,n.height)))||1)),b=Math.max(1,n.width)*h,g=Math.max(1,n.height)*h;t.width!==b&&(t.width=b),t.height!==g&&(t.height=g);const M=t.getContext("2d");M&&(M.imageSmoothingEnabled=!1,M.clearRect(0,0,b,g),M.drawImage(n,0,0,b,g))}function _(t){const n=ht();for(const i of Ie)i.d&&i.d.frames.length&&ce(i.c,i.d.frames[n?0:Math.floor(t/i.d.frameDuration)%i.d.frames.length],88,52);for(const[i,a]of le){const l=z.get(i);l&&l.frames.length&&ce(a.c,l.frames[n?0:Math.floor(t/l.duration)%l.frames.length],96,84)}if(e.hubVfxId&&!N.hidden){const i=Ve(e.hubVfxId);i&&i.frames.length&&ce(gn,i.frames[n?0:Math.floor(t/(e.hubVfxSlow?i.frameDuration*2:i.frameDuration))%i.frames.length],160,140,4)}if(e.hubTmplId&&!F.hidden){const i=z.get(e.hubTmplId);i&&i.frames.length&&ce(kn,i.frames[n?0:Math.floor(t/i.duration)%i.frames.length],160,140)}}const mt=()=>{j&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(j),j=0};function yt(){if(mt(),_(Date.now()),e.layoutMode!=="global"||ht()||typeof requestAnimationFrame!="function")return;const t=n=>{if(e.layoutMode!=="global"){j=0;return}_(n),j=requestAnimationFrame(t)};j=requestAnimationFrame(t)}function Q(){const t=e.hubVfxId;if(!t){N.hidden=!0;return}const n=E&&E.assets?E.assets[t]:null,i=Ve(t);hn.textContent=r.vfxDisplayName(t,n,m.locale),d(it,"aria-label",s("close")),d(bn,"data-backdrop",e.hubVfxPaper?"paper":"darkroom"),Me.textContent=e.hubVfxSlow?"0.5×":"1×",d(Me,"aria-pressed",e.hubVfxSlow),Ee.textContent=e.hubVfxPaper?s("bdPaper"):s("bdDarkroom"),d(Ee,"aria-pressed",e.hubVfxPaper),mn.textContent=`${t} · ${n&&n.loop===!1?s("vfxOnce"):s("vfxLoop")} · ${s("vfxFrames",{n:i?i.frameCount:0})} · ${s("vfxDuration",{ms:i?i.frameDuration:0})}`,yn.textContent=r.formatJsonCompact(r.buildVfxBindJson({vfxId:t,socket:"center",layer:"front",triggerFrame:0})),at.textContent=s("vfxCopyId"),ot.textContent=s("vfxCopyBind"),N.hidden=!1,_(Date.now())}function xt(){if(E||ne||!e.handshakeDone)return ne||Promise.resolve();const t=C.request("tools/call",{name:"pxs_read_rig",arguments:{includeVfxBank:!0}}).then(n=>{const i=n&&!n.isError&&n.structuredContent?n.structuredContent.vfxBank:null;!i||typeof i!="object"||i.schemaVersion!==["vfx-bank","1"].join("/")||!i.assets||typeof i.assets!="object"||Array.isArray(i.assets)||(E=i,G.clear(),c.setVfxBank(E),e.layoutMode==="global"&&(De(),e.hubVfxId&&Q(),_(Date.now())))}).catch(()=>{}).finally(()=>{ne=null});return ne=t,t}function de(t){if(!t)return null;const n=r.MODULAR_RECIPE_SPECS.find(a=>a.id===t);if(n)return{kind:"modular",spec:n};const i=r.STARTER_TEMPLATE_SPECS.find(a=>a.id===t);return i?{kind:"starter",spec:i}:null}function Ct(){const t=de(e.hubTmplId);if(!t){F.hidden=!0;return}const n=m.locale==="zh-CN",i=t.spec;if(xn.textContent=n?i.labelZh:i.labelEn,Cn.textContent=t.kind==="modular"?s("modularRefBadge"):s("starterRefBadge"),d(st,"aria-label",s("close")),t.kind==="modular")lt.textContent=[n?"零 AIGC":"Zero-AIGC",`${i.viewportW}×${i.viewportH}`,`${i.listedActions}→${i.actionCount} ${n?"动作":"actions"}`,i.paletteId].join(" · ");else{const a=r.PERSPECTIVE_LABELS[i.persp],l=[n?a.zh:a.en,`${i.viewportW}×${i.viewportH}`,`${i.actionCount} ${n?"动作":"actions"}`];i.directions.length&&l.push(i.directions.join("/")),i.outfits.length&&l.push(`${i.outfits.length} ${n?"装扮":"outfits"}`),i.weapons.length&&l.push(`${i.weapons.length} ${n?"武器":"weapons"}`),i.hats.length&&l.push(`${i.hats.length} ${n?"头饰":"hats"}`),lt.textContent=l.join(" · ")}vn.textContent=i.cliCommand,rt.textContent=s("openInWorkbench"),ct.textContent=s("copyPrompt"),dt.textContent=s("copyCliCmd"),F.hidden=!1,_(Date.now())}async function En(){const t=de(e.hubTmplId);if(!t)return;const n=t.spec,i=m.locale==="zh-CN"?n.labelZh:n.labelEn,a={kind:"builtin",id:n.id,label:i,key:"builtin:"+n.id},l=++e.loadToken;ee(),Y(),e.currentRigSha256=null,e.selectedKey=a.key,e.activeEntry=a,e.hubInspectMode=!0,e.loading=!0,R(),k();const h=z.get(n.id);h&&h.rig?Ot(h.rig,{kind:"builtin",id:n.id,label:i},a):await He(a),l===e.loadToken&&(e.rig&&e.hubInspectMode&&c.setPlayEnabled(!0,!0),k())}const ee=()=>{e.hubVfxId=null,e.hubTmplId=null,N.hidden=!0,F.hidden=!0};function De(){Ie.length=0,T(Ye),T(Qe);const t=E&&E.assets||{},n=Object.keys(t).length;for(const a of r.VFX_FILTER_KEYS){const l=u("button","pxs-pill",a==="all"?s("vfxFilterAll")+" "+n:s(a==="loop"?"vfxFilterLoop":a==="once"?"vfxFilterOnce":a==="combat"?"vfxFilterCombat":"vfxFilterMove"));l.type="button",d(l,"data-vfx-filter",a),d(l,"aria-pressed",e.hubFilter===a),f(l,"click",()=>{e.hubFilter=a,De(),_(Date.now())}),p(Ye,l)}const i=Te.theme==="light"?"paper":"darkroom";for(const a of Object.keys(t)){const l=t[a];if(!r.vfxMatchesFilter(a,l,e.hubFilter))continue;const h=Ve(a),b=u("button","hub-vfx-card");b.type="button",d(b,"data-vfx-id",a);const g=u("div","pxs-stage hub-vfx-stage");d(g,"data-backdrop",i);const M=q(64,48);d(M,"aria-hidden",!0);const D=u("span","hub-pill-tag");p(D,u("i","hub-dot"+(l.loop===!1?" once":"")),u("span","",l.loop===!1?s("vfxOnce"):s("vfxLoop"))),p(g,M,D);const L=u("div","hub-card-meta"),B=u("span","hub-card-sub pxs-mono",h?`${h.frameCount}f · ${h.frameDuration}ms`:a);d(B,"translate","no"),p(L,u("span","hub-card-name pxs-truncate",r.vfxDisplayName(a,l,m.locale)),B),p(b,g,L),f(b,"click",()=>{e.hubTmplId=null,F.hidden=!0,e.hubVfxId=a,Q(),k()}),p(Qe,b),h&&Ie.push({d:h,c:M})}}function Sn(){T(Xe);const t=m.locale==="zh-CN";for(const n of r.PIPELINE_SPECS){const i=u("div","hub-pipe-card");d(i,"data-pipeline-id",n.id);const a=u("div","hub-pipe-head");p(a,u("strong","hub-pipe-title",t?n.titleZh:n.titleEn),u("span","hub-pipe-badge",t?n.badgeZh:n.badgeEn));const l=u("div","hub-pipe-actions"),h=u("button","pxs-btn pxs-btn-primary",s("copyPrompt"));h.type="button",f(h,"click",()=>A(t?n.promptZh:n.promptEn,n.id));const b=u("button","pxs-btn",s("copyCliCmd"));b.type="button",f(b,"click",()=>A(n.cliCommand,s("copyCliCmd"))),p(l,h,b),p(i,a,u("span","hub-pipe-desc",t?n.descZh:n.descEn),l),p(Xe,i)}}function kt(t,n,i,a,l,h,b){const g=u("button","hub-tmpl-card");g.type="button",d(g,b,t);const M=u("div","pxs-stage hub-tmpl-stage");d(M,"data-backdrop","darkroom");const D=z.get(t),L=q(96,84);d(L,"aria-hidden",!0),L.hidden=!D;const B=u("span","hub-tmpl-ph pxs-mono",`${l}×${h}`);d(B,"translate","no"),B.hidden=!!D;const Vt=u("div","pxs-ground-line");d(Vt,"aria-hidden",!0),p(M,u("span","hub-tmpl-badge",n),L,B,Vt);const Dt=u("div","hub-card-meta"),At=u("span","hub-card-sub pxs-mono",a);return d(At,"translate","no"),p(Dt,u("span","hub-card-name pxs-truncate",i),At),p(g,M,Dt),f(g,"click",()=>{e.hubVfxId=null,N.hidden=!0,e.hubTmplId=t,Ct(),k()}),le.set(t,{c:L,ph:B}),g}function Tn(){le.clear(),T(Je),T(et);const t=m.locale==="zh-CN";for(const n of r.MODULAR_RECIPE_SPECS)p(Je,kt(n.id,s("modularRefBadge"),t?n.labelZh:n.labelEn,`${n.viewportW}×${n.viewportH} · ${n.listedActions}→${n.actionCount}a · ${n.paletteId}`,n.viewportW,n.viewportH,"data-modular-id"));for(const n of r.STARTER_TEMPLATE_SPECS)p(et,kt(n.id,t?r.PERSPECTIVE_LABELS[n.persp].zh:r.PERSPECTIVE_LABELS[n.persp].en,t?n.labelZh:n.labelEn,`${n.viewportW}×${n.viewportH} · ${n.actionCount}a · ${n.id}`,n.viewportW,n.viewportH,"data-template-id"))}function Ae(){const t=m.locale==="zh-CN";Jt.textContent=s("hubTitle"),Yt.textContent=ge.version,Qt.textContent=s("hubSubtitle"),en.textContent=s("secPipelines"),tn.textContent=s("secPipelinesDesc"),nn.textContent=s("secModular"),an.textContent=s("secModularDesc"),on.textContent=s("secSkills"),sn.textContent=s("secSkillsDesc"),ln.textContent=s("secVfx"),rn.textContent=s("secVfxDesc"),cn.textContent=s("secProfiles"),dn.textContent=s("secProfilesDesc"),un.textContent=s("secRef"),fn.textContent=s("secActions"),pn.textContent=s("secPalettes"),Sn(),T(we);for(const n of r.HUB_SKILLS){const i=u("div","hub-skill-card");d(i,"data-skill-id",n.id);const a=u("strong","hub-skill-id pxs-mono",n.id);d(a,"translate","no");const l=u("button","pxs-btn hub-copy-sm",s("copyPrompt"));l.type="button",f(l,"click",()=>A(t?n.promptZh:n.promptEn,n.id)),p(i,a,u("span","hub-skill-desc",t?n.descZh:n.descEn),l),p(we,i)}De(),Tn(),T(tt);for(const n of r.ACTION_CATEGORY_SPECS){const i=u("div","hub-act-row");d(i,"data-action-cat",n.id);const a=u("span","hub-act-id pxs-mono",n.id);d(a,"translate","no"),p(i,a,u("span","hub-act-desc",t?n.descZh:n.descEn)),p(tt,i)}T(nt);for(const n of r.SHARED_LUT_STRIPS){const i=u("div","hub-lut-row");d(i,"data-lut-key",n.key);const a=u("span","hub-lut-swatches");for(const h of n.swatches){const b=u("i");b.style.background=h,p(a,b)}const l=u("div","hub-lut-meta");p(l,u("span","hub-lut-name",r.paletteDisplayName(n.key,m.locale)),u("span","hub-lut-desc",t?n.descZh:n.descEn)),p(i,a,l),p(nt,i)}e.hubVfxId&&Q(),e.hubTmplId&&Ct(),_(Date.now())}async function vt(){if(!e.handshakeDone||e.layoutMode!=="global")return;const t=[];for(const n of[...r.MODULAR_RECIPE_SPECS,...r.STARTER_TEMPLATE_SPECS]){if(z.has(n.id)||Re.has(n.id))continue;const i=C.request("tools/call",{name:"pxs_read_rig",arguments:{rigId:n.id}}).then(a=>{const l=a&&!a.isError&&a.structuredContent?a.structuredContent.rig:null;if(!l||l.schemaVersion!=="pxs-rig-character/1")return;const h=r.buildFramePlan(l,{actionName:"idle",directionName:"S",lutName:"original"}),b=r.renderFramePlan(h,q);if(b.length){z.set(n.id,{rig:l,frames:b,duration:h.frameDuration||180});const g=le.get(n.id);g&&(g.c.hidden=!1,g.ph.hidden=!0),e.layoutMode==="global"&&_(Date.now())}}).catch(()=>{}).finally(()=>Re.delete(n.id));Re.set(n.id,i),t.push(i)}t.length&&await Promise.allSettled(t)}function Rn(t,n){if(e.hubInspectMode)return"aux_pane";const i=t&&typeof t.displayMode=="string"?t.displayMode:"";if(i==="global"||i==="fullscreen")return"global";if(i==="pip")return"aux_pane";const a=bt(),l=r.canSendChatMessage(n,"inline");return i==="aux_pane"||i==="inline"?a>=800&&!l?"global":"aux_pane":a>=800?"global":"aux_pane"}const V=()=>{const t=K.getBoundingClientRect?K.getBoundingClientRect():{width:480,height:760};C.sendSizeChanged(t.width||(e.layoutMode==="global"?1240:480),t.height||760)},ue=()=>c.player&&c.player.resolvedOutfit?c.player.resolvedOutfit():"",te=()=>e.activeEntry&&e.activeEntry.kind==="path"?e.activeEntry.path:e.source&&typeof e.source.path=="string"?e.source.path:void 0,Le=()=>e.rig?r.rigDisplayTitle({source:e.source,entryLabel:e.activeEntry&&e.activeEntry.label,entryPath:e.activeEntry&&e.activeEntry.path,rigId:e.rig.id,fallback:"PXS Studio"}):"PXS Studio";function Be(){const t=e.rig&&e.rig.id?r.sanitizeIdentifier(e.rig.id,64):void 0;return{rig:e.rig,id:t,action:c.player&&c.player.actionName||"idle",direction:c.player&&c.player.directionKey||void 0,palette:c.player&&c.player.lut||"original",outfit:ue()||void 0,scale:c.player&&Number.isFinite(Number(c.player.scale))?c.player.scale:1,path:te(),fileName:e.activeEntry&&e.activeEntry.kind==="path"?String(e.activeEntry.path).split("/").pop():void 0,source:e.source,rigId:t||P}}function In(){const t=Be(),n=r.sanitizeIdentifier(t.id||t.rigId||P,64)||P,i=r.buildRigSourceRef(t),a=t.direction?" direction="+r.sanitizeIdentifier(t.direction,16):"";return`Use in Project: rigId=${n} path=${i} action=${r.sanitizeIdentifier(t.action,64)||"idle"}${a} palette=${r.sanitizeIdentifier(t.palette,64)||"original"} outfit=${r.sanitizeIdentifier(ue()||"none",64)||"none"} scale=${r.clampZoom(Number(t.scale)||1,1,r.MAX_ZOOM)} — embed a <pxs-rig> element with src="${i}" or call mountRig(canvas, bundle, options) with these settings.`}function R(){const t=e.layoutMode;e.layoutMode=Rn({displayMode:e.displayMode},e.hostCapabilities);const n=e.layoutMode==="global";d(K,"data-mode",e.layoutMode),K.dataset&&(K.dataset.mode=e.layoutMode),Gt.hidden=!n,Xt.hidden=!n,$t.hidden=n,Lt.hidden=n,Nt.hidden=n,ye.hidden=n||!e.hubInspectMode,ye.textContent=s("backToHub"),ae.hidden=n,Z.hidden=n,U.hidden=n,e.canMessage=r.canSendChatMessage(e.hostCapabilities,e.displayMode)&&!n;const i=!e.canMessage||e.sending;if(Ce.disabled=i,oe.disabled=i,xe.disabled=i,x.disabled=!e.canMessage,c.updateChatHint(),n)c.player?((t!=="global"||c.player.playing)&&(e.resumeOnAuxPane=!!c.player.playing),c.player.pause(),c.syncPlayback()):t!=="global"&&(e.resumeOnAuxPane=!1),e.switcherMenuOpen&&(e.switcherMenuOpen=!1,pe()),Y(),c.closeDrawer(),c.closeExport(),y.close(),I(),w("",!1),(t!=="global"||!we.children.length)&&Ae(),yt(),e.handshakeDone&&(xt(),vt());else{if(mt(),ee(),t==="global"){const a=e.resumeOnAuxPane&&!!(c.player&&e.rig);e.resumeOnAuxPane=!1,a&&c.player.play(),c.syncPlayback()}t==="global"&&e.handshakeDone&&(e.listRequested?!e.rig&&!e.loading&&It():je(!1))}}function $e(){const t=e.layoutMode;R(),c.syncLayout(),e.layoutMode!==t&&(e.rig&&e.layoutMode!=="global"&&c.applyScale(c.computeFitScale(e.rig)),pe()),V()}const wt=()=>m.locale==="zh-CN"?"已发送到对话":"Sent to chat.",Mt=()=>m.locale==="zh-CN"?"发送中…":"Sending…",Et=t=>(m.locale==="zh-CN"?"发送失败：":"Failed to send: ")+(t&&t.message?t.message:String(t||"unknown error"));async function Pn(t){if(!(!e.canMessage||e.sending||!t)){e.sending=!0,R(),$.textContent=Mt();try{await _e(t),$.textContent=wt()}catch(n){$.textContent=Et(n)}finally{e.sending=!1,R(),V()}}}const y=r.createRefineComposer({sendMessage:_e,onStateChange:()=>I()}),On=()=>({rigLabel:Le(),rigId:e.rig&&e.rig.id?r.sanitizeIdentifier(e.rig.id,80):P,action:c.player&&c.player.actionName||"idle",direction:c.player&&c.player.directionKey||void 0,palette:c.player&&c.player.lut||"original",outfit:ue()||"base"});async function St(){if(!e.canMessage||e.sending||e.layoutMode!=="aux_pane")return;y.setText(x.value);const t=On();if(!y.buildMessage(t)){d(x,"aria-invalid",!0),x.focus&&x.focus();return}d(x,"aria-invalid",!1),e.sending=!0,R(),$.textContent=Mt();try{await y.submit(t),$.textContent=wt()}catch(n){$.textContent=Et(n)}finally{e.sending=!1,R(),I(),V()}}function I(){Ft.hidden=!y.isOpen||e.layoutMode!=="aux_pane",d(oe,"aria-expanded",y.isOpen&&e.layoutMode==="aux_pane"),x.placeholder=s("refinePlaceholder"),d(x,"aria-label",s("refinePlaceholder")),xe.textContent=s("send"),d(Ke,"aria-label",s("close"));for(const t of y.chips(m.locale)){const n=o("refine-tag-"+t.id);n&&(n.textContent=t.label,d(n,"aria-pressed",t.selected))}x.value!==y.text&&(x.value=y.text)}function W(){for(const i of v.tabs(m.locale)){const a=Ge[i.id];a&&(a.textContent=i.label,d(a,"aria-selected",i.active))}ve.textContent=s("copy");const t=Be();if(Kt.textContent=r.isBuiltinRigSource(t)?s("builtinCodeNote"):s("relPathNote"),!e.rig)return;const n=v.snippets(t);Zt.textContent=n.src,Ut.textContent=n[v.activeTab]}function Ne(){if(Ht.textContent=s("details"),T(Ue),T(ke),!!e.rig){for(const t of r.buildDetailsSpecs({rig:e.rig,source:e.source,path:te(),bytes:e.bytes,locale:m.locale})){const n=u("div","spec-item"),i=u("dd","spec-val",t.value);d(n,"data-spec",t.key),r.markUntranslated(i),p(n,u("dt","spec-key",t.label),i),p(Ue,n)}p(ke,u("div","shortcuts-title",s("shortcutsTitle")));for(const t of[...r.buildShortcutHints(m.locale),{keys:["↑↓←→"],label:s("kbNudge")},{keys:["Shift","↑↓←→"],label:s("kbNudgeFast")}]){const n=u("div","shortcut-row"),i=u("span","kbd",t.keys.join(" "));r.markUntranslated(i),p(n,i,u("span","",t.label)),p(ke,n)}}}function k(){Ze.hidden=!(S.isOpen||v.isOpen||e.hubVfxId||e.hubTmplId||c.exportOpen),zt.hidden=!S.isOpen,d(Z,"aria-expanded",S.isOpen),Wt.hidden=!v.isOpen,d(U,"aria-expanded",v.isOpen),N.hidden=!e.hubVfxId,F.hidden=!e.hubTmplId,S.isOpen&&Ne(),v.isOpen&&W()}const fe=()=>{e.switcherMenuOpen=!1,c.closeActionMenu(),O.hidden=!0,d(ie,"aria-expanded",!1)},Tt=()=>{S.close(),v.close(),c.closeExport(),ee(),fe(),k()};function Fe(t,n,i){if(!t||!n||!t.getContext)return;const a=r.renderRigThumbnailCanvas(n,{size:32}),l=a&&t.getContext("2d");l&&(l.imageSmoothingEnabled=!1,l.clearRect(0,0,i,i),l.drawImage(a,0,0,i,i),d(t,"data-thumb-rendered",!0))}function _n(){if(e.layoutMode!=="global"){for(const t of[...e.workspaceRigs,...e.builtinRigs,...e.modularRigs])!H.has(t.key)&&!X.includes(t.key)&&X.push(t.key);!Oe&&X.length&&Vn()}}async function Vn(){Oe=!0;try{for(;X.length;){const t=X.shift();if(!t||H.has(t))continue;const n=[...e.workspaceRigs,...e.builtinRigs,...e.modularRigs].find(i=>i.key===t);if(n)try{const i=await C.request("tools/call",{name:"pxs_read_rig",arguments:n.kind==="builtin"?{rigId:n.id}:{path:n.path}}),a=i&&!i.isError&&i.structuredContent?i.structuredContent.rig:null;if(a&&a.schemaVersion==="pxs-rig-character/1"){H.set(t,a);for(const l of re.get(t)||[])Fe(l,a,32)}}catch{}}}finally{Oe=!1}}const Rt=t=>r.rigDisplayTitle({entryLabel:t.label,entryPath:t.kind==="path"?t.path:void 0,rigId:t.kind==="path"?void 0:t.id,fallback:"PXS Rig"});function pe(){if(O.hidden=!e.switcherMenuOpen||e.layoutMode!=="aux_pane",d(ie,"aria-expanded",!O.hidden),T(O),O.hidden)return;d(O,"aria-label",s("switchChar"));const t=[{label:s("yourProject"),items:e.workspaceRigs},{label:s("starterDemos"),items:e.builtinRigs}];e.modularRigs.length&&t.push({label:s("modularGroupLabel"),items:e.modularRigs});for(const n of t){p(O,u("div","menu-group-label",n.label));for(const i of n.items){const a=u("button","menu-item switcher-item");a.type="button",d(a,"data-rig-key",i.key),d(a,"aria-selected",e.selectedKey===i.key);const l=q(32,32);l.className="rig-thumb",d(l,"aria-hidden",!0);const h=re.get(i.key)||[];h.push(l),re.set(i.key,h),H.has(i.key)&&Fe(l,H.get(i.key),32);const b=u("span","rig-item-name pxs-truncate",Rt(i));r.markUntranslated(b),p(a,l,b),f(a,"click",()=>be(i)),p(O,a)}}}function he(){re.clear();const t=e.rig?Le():e.activeEntry?Rt(e.activeEntry):"PXS Studio";qe.textContent=t,d(qe,"title",t);const n=e.rig||e.activeEntry&&H.get(e.activeEntry.key)||null;n&&Fe(Bt,n,24),pe(),_n()}function ze(t,n,i){Array.isArray(t)&&(e.builtinRigs=t.filter(a=>a&&a.id).map(a=>({kind:"builtin",id:a.id,label:a.label||a.id,default:a.default===!0,key:"builtin:"+a.id}))),Array.isArray(n)&&(e.workspaceRigs=n.filter(a=>a&&a.path).map(a=>({kind:"path",id:a.id||a.path,path:a.path,label:r.rigDisplayTitle({entryLabel:a.label,entryPath:a.path,fallback:a.path.split("/").pop()||a.path}),key:"path:"+a.path}))),Array.isArray(i)&&(e.modularRigs=i.filter(a=>a&&a.id).map(a=>({kind:"builtin",id:a.id,label:a.label||a.id,pipeline:a.pipeline||"modular-64",key:"builtin:"+a.id}))),e.focusPath&&!e.workspaceRigs.some(a=>a.path===e.focusPath)&&e.workspaceRigs.unshift({kind:"path",id:e.focusPath,path:e.focusPath,label:r.rigDisplayTitle({entryPath:e.focusPath,fallback:e.focusPath}),key:"path:"+e.focusPath}),he(),e.layoutMode!=="global"&&It()}function It(){if(e.hubInspectMode)return;if(e.focusPath){const n=e.workspaceRigs.find(i=>i.path===e.focusPath);if(n&&(e.selectedKey!==n.key||!e.loading&&!e.rig)){be(n);return}}if(e.selectedKey&&(e.loading||e.rig))return;const t=e.builtinRigs.find(n=>n.default)||e.builtinRigs.find(n=>n.id===P)||e.builtinRigs[0]||e.workspaceRigs[0];t&&be(t)}function be(t){!t||e.selectedKey===t.key&&(e.loading||e.rig)||(e.selectedKey=t.key,e.activeEntry=t,e.switcherMenuOpen=!1,he(),He(t))}const Pt=t=>m.locale==="zh-CN"?"目录扫描失败："+t+"，已显示内置示例":"Directory scan error: "+t+" — showing built-in demo rigs";function Ot(t,n,i){e.rig=t,e.source=n||null,e.activeEntry=i||e.activeEntry,e.switcherMenuOpen=!1;try{e.bytes=new TextEncoder().encode(JSON.stringify(t)).length}catch{e.bytes=null}if(!t.actions||!Object.keys(t.actions).length){c.clearRig(),e.loading=!1,e.rig=null,w("Error: rig has no actions",!0),V();return}try{c.setRig(t)}catch(a){c.clearRig(),e.loading=!1,e.rig=null,w("Error: "+(a&&a.message?a.message:"decode failed"),!0);return}e.loading=!1,w(e.dirError?Pt(e.dirError):"",!!e.dirError),he(),I(),W(),k(),R(),V()}async function He(t){const n=++e.loadToken;e.loading=!0,e.currentRigSha256=null,Y(),w(m.locale==="zh-CN"?"载入角色…":"Loading rig…",!1);try{const i=await C.request("tools/call",{name:"pxs_read_rig",arguments:t.kind==="builtin"?{rigId:t.id}:{path:t.path}});if(n!==e.loadToken)return;if(!i||i.isError)throw new Error(i&&i.content&&i.content[0]&&i.content[0].text||"pxs_read_rig failed");const a=i.structuredContent&&i.structuredContent.rig;if(!a||a.schemaVersion!=="pxs-rig-character/1")throw new Error("Invalid rig payload");e.currentRigSha256=typeof i.structuredContent.sha256=="string"?i.structuredContent.sha256:null,Ot(a,i.structuredContent.source||null,t)}catch(i){if(n!==e.loadToken)return;e.loading=!1,e.rig=null,e.currentRigSha256=null,c.clearRig(),w("Error: "+(i&&i.message?i.message:"failed to load rig"),!0)}}async function je(t){if(!(e.listRequested&&!t)){e.listRequested=!0;try{const n=e.dir?{dir:e.dir}:{};let i=await C.request("tools/call",{name:"pxs_list_rigs",arguments:n}),a=null;if(i&&i.isError&&n.dir&&(a=i.content&&i.content[0]&&i.content[0].text||"directory scan failed",i=await C.request("tools/call",{name:"pxs_list_rigs",arguments:{}})),!i||i.isError)return;e.dirError=a,a?w(Pt(a),!0):e.loading||w("",!1);const l=i.structuredContent||{};ze(l.builtinRigs,l.workspaceRigs,l.modularRigs)}catch{}}}function We(){document.documentElement.lang=m.locale,Z.textContent="ⓘ "+s("details"),d(Z,"aria-label",s("details")),U.textContent=s("getCode"),d(U,"aria-label",s("getCode")),d(ae,"aria-label",s("refresh")),ae.title=s("refresh"),d(ie,"aria-label",s("switchChar")),Ce.textContent=s("useInProject"),oe.textContent=s("refine"),c.renderAll(),he(),R(),e.layoutMode==="global"&&Ae(),I(),W(),S.isOpen&&Ne(),k()}function _t(t){if(!t||typeof t!="object")return;(t.theme==="dark"||t.theme==="light")&&(document.documentElement.dataset.theme=t.theme,d(document.documentElement,"data-theme",t.theme),Te.setTheme(t.theme));const n=t.styles&&t.styles.variables;if(n&&typeof n=="object")for(const i of Object.keys(n))i.startsWith("--")&&document.documentElement.style.setProperty(i,String(n[i]));typeof t.displayMode=="string"&&t.displayMode!==e.displayMode&&(e.hubInspectMode&&c.setPlayEnabled(!1,!0),e.displayMode=t.displayMode,e.hubInspectMode=!1),m.applyHostContext(t,pt),We()}f(Z,"click",()=>{S.toggle(),S.isOpen&&(v.close(),c.closeExport(),fe()),k()}),f(jt,"click",()=>{S.close(),k()}),f(U,"click",()=>{v.toggle(),v.isOpen&&(S.close(),c.closeExport(),fe(),se.textContent=""),k()}),f(qt,"click",()=>{v.close(),k()}),f(it,"click",()=>{ee(),k()}),f(st,"click",()=>{ee(),k()}),f(Me,"click",()=>{e.hubVfxSlow=!e.hubVfxSlow,Q()}),f(Ee,"click",()=>{e.hubVfxPaper=!e.hubVfxPaper,Q()}),f(at,"click",()=>e.hubVfxId&&A(e.hubVfxId,e.hubVfxId)),f(ot,"click",()=>e.hubVfxId&&A(r.formatJsonCompact(r.buildVfxBindJson({vfxId:e.hubVfxId,socket:"center",layer:"front",triggerFrame:0})),s("vfxCopyBind"))),f(rt,"click",()=>{En()}),f(ye,"click",()=>{e.loadToken++,e.loading=!1,c.setPlayEnabled(!1,!0),e.hubInspectMode=!1,R(),k(),$e()}),f(ct,"click",()=>{const t=de(e.hubTmplId);t&&A(t.kind==="modular"?r.buildModularPrompt(t.spec,m.locale):r.buildStarterPrompt(t.spec,m.locale),t.spec.id)}),f(dt,"click",()=>{const t=de(e.hubTmplId);t&&A(t.spec.cliCommand,s("copyCliCmd"))}),f(Ze,"click",()=>{Tt(),y.isOpen&&y.close(),I()});for(const t of["html","js","react"])f(Ge[t],"click",()=>{v.setTab(t),se.textContent="",W()});f(ve,"click",async()=>{if(e.rig)try{await v.copy(Be()),ve.textContent=s("copied"),se.textContent=""}catch(t){se.textContent=t&&t.message?t.message:String(t)}}),f(ie,"click",()=>{e.switcherMenuOpen=!e.switcherMenuOpen,e.switcherMenuOpen&&c.closeActionMenu(),pe()}),f(ft,"click",()=>{Y(),e.activeEntry&&He(e.activeEntry)}),f(ae,"click",()=>je(!0)),f(Ce,"click",()=>e.canMessage&&!e.sending&&e.rig&&e.layoutMode==="aux_pane"&&Pn(In())),f(oe,"click",()=>{!e.canMessage||e.layoutMode!=="aux_pane"||(y.toggle(),I(),V(),y.isOpen&&x.focus&&x.focus())}),f(Ke,"click",()=>{y.close(),I()}),f(xe,"click",St),f(x,"input",()=>{y.setText(x.value),d(x,"aria-invalid",!1)}),f(x,"keydown",t=>{t&&t.key==="Enter"&&(t.preventDefault&&t.preventDefault(),St())});for(const t of["silhouette","motion","colors","outfit"]){const n=o("refine-tag-"+t);n&&f(n,"click",()=>y.toggleTag(t))}f(window,"keydown",t=>{if(t&&t.key==="Escape"){if(S.isOpen||v.isOpen||e.hubVfxId||e.hubTmplId){Tt();return}if(e.switcherMenuOpen){fe();return}if(c.handleKeydown(t)){k();return}y.isOpen&&(y.close(),I());return}e.layoutMode!=="global"&&c.handleKeydown(t)}),C.on("ui/notifications/tool-input",t=>{const n=t&&t.arguments||{};n.dir&&(e.dir=n.dir),n.path&&(e.focusPath=n.path),e.handshakeDone&&ze(e.builtinRigs,e.workspaceRigs,e.modularRigs)}),C.on("ui/notifications/tool-result",t=>{const n=t&&t.structuredContent;n&&(n.dir&&(e.dir=n.dir),n.path&&(e.focusPath=n.path),n.focus&&n.focus.path&&(e.focusPath=n.focus.path),ze(n.builtinRigs,n.workspaceRigs,n.modularRigs))}),C.onHostContextChanged(_t),m.subscribe(We),typeof ResizeObserver=="function"&&new ResizeObserver($e).observe(o("stage")),f(window,"resize",$e),We(),R(),V(),C.initialize(ge.name,ge.version).then(t=>{e.hostCapabilities=C.hostCapabilities||t&&t.hostCapabilities||{},_t(C.hostContext||{}),e.handshakeDone=!0,e.ready=!0,V(),xt(),e.layoutMode==="global"?(Ae(),yt(),vt()):je(!1)}).catch(t=>w("Host bridge unavailable: "+(t&&t.message?t.message:"unknown error"),!0)),setTimeout(()=>{e.layoutMode==="aux_pane"&&e.handshakeDone&&!e.rig&&!e.loading&&!e.builtinRigs.length&&!e.workspaceRigs.length&&be({kind:"builtin",id:P,label:P,default:!0,key:"builtin:"+P})},1500)})();</script></body></html>' };

// packages/studio/src/server.ts
import { statSync as statSync3, realpathSync as realpathSync4 } from "node:fs";
import { delimiter, dirname as dirname6, resolve as resolve5 } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath as fileURLToPath3 } from "node:url";

// packages/studio/src/version.ts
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
        if ((parsed.name === "pxs-gen" || parsed.name === "@pxs-gen/cli") && typeof parsed.version === "string" && parsed.version.length > 0) {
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

// packages/studio/src/resources.ts
var UI_RESOURCE_MIME = "text/html;profile=mcp-app";
var UI_RESOURCE_URIS = {
  previewCard: "ui://pxs-gen/preview-card.html",
  studio: "ui://pxs-gen/studio.html",
  fileViewer: "ui://pxs-gen/file-viewer.html"
};
var STUDIO_FALLBACK_HTML = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>PXS Studio</title></head><body><p>PXS Studio unavailable.</p></body></html>\n';
var FILE_VIEWER_FALLBACK_HTML = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>PXS-Rig Viewer</title></head><body><p>PXS-Rig Viewer unavailable.</p></body></html>\n';
var UI_HTML = typeof define_PXS_UI_HTML_default === "undefined" ? {} : define_PXS_UI_HTML_default;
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
    description: "Inline PXS-Rig preview card with live Canvas 2D playback, action switcher, backdrop cycle, Get Code, and Use in Project / Refine… actions.",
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

// packages/studio/src/tools.ts
import { existsSync as existsSync3, readdirSync as readdirSync2, readFileSync as readFileSync5, realpathSync as realpathSync3, statSync as statSync2 } from "node:fs";
import { isAbsolute as isAbsolute3, join as join6, relative as relative3, resolve as resolve4 } from "node:path";

// packages/studio/src/rig-source.ts
import { createHash } from "node:crypto";
import { existsSync as existsSync2, readFileSync as readFileSync3, realpathSync, statSync } from "node:fs";
import { dirname as dirname4, isAbsolute, join as join4, relative, resolve as resolve2 } from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";

// packages/pipeline/src/png.ts
var SIGNATURE = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);

// packages/pipeline/src/zip.ts
var MAX_ZIP_COMPRESSED = 16 * 1024 * 1024;
var MAX_ZIP_EXPANDED = 64 * 1024 * 1024;
var CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = (value & 1) !== 0 ? value >>> 1 ^ 3988292384 : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

// packages/pipeline/src/ref-card.ts
var HEROIC_128_2X4_SLOTS = {
  grid: [320, 240],
  centers: [40, 120, 200, 280],
  rowBaseY: [108, 228],
  xBounds: [0, 80, 160, 240, 320],
  yBounds: [0, 120, 240]
};
var FACE_BUDGET = {
  chibi_24: { id: "chibi_24", cell: 24, grid1x4: [72, 40], grid2x4: [78, 58], proportions: "~1.7-head micro chibi (~17-19 virtual pixel blocks tall, head ~9 blocks wide on a 72x40 1x4 grid or 78x58 2x4 grid)", faceRule: "Clean 1x2 vertical dark pixel eyes + optional 1px blush. NO white sclera, NO eyebrows, NO mouth." },
  chibi_32: { id: "chibi_32", cell: 32, grid1x4: [96, 54], grid2x4: [104, 78], proportions: "~1.8-head ultra-cute chibi (~23-26 virtual pixel blocks tall, head ~11 blocks wide on a 96x54 1x4 grid or 104x78 2x4 grid)", faceRule: "Clean 1x2 vertical dark pixel eyes + tiny 1px cheek blush only. NO white sclera, NO eyebrows, NO mouth." },
  cozy_48: { id: "cozy_48", cell: 48, grid1x4: [128, 72], grid2x4: [140, 105], proportions: "~2.2-head cozy indie RPG (~34-37 virtual pixel blocks tall, head ~13 blocks wide on a 128x72 1x4 grid or 140x105 2x4 grid)", faceRule: "Clean 1x2 vertical dark pixel eyes (+ optional 1px blush). NO white sclera, NO thick eyebrows, NO cartoon mouth." },
  studio_64: { id: "studio_64", cell: 64, grid1x4: [160, 90], grid2x4: [180, 135], proportions: "~2.7-head lush studio RPG (~54-59 virtual pixel blocks tall, head ~17-19 blocks wide on a 160x90 1x4 grid, 180x135 2x4 grid, or exact 64x64 ref1)", faceRule: "Expressive jewel 2x3 colored pixel eyes (dark top lash + colored iris + crisp 1px white specular catchlight) framed by cheek side-locks, soft colored closed 1px outline; ZERO cartoon mouth line, ZERO heavy eyebrows, NEVER simplify to 1x2 dot eyes." },
  heroic_128: { id: "heroic_128", cell: 128, grid1x4: [256, 144], grid2x4: HEROIC_128_2X4_SLOTS.grid, proportions: "~3.7-head tall heroic HD tactical pixel (~86-90 virtual pixel blocks tall, head ~21 blocks wide on a 256x144 1x4 grid or 320x240 2x4 grid)", faceRule: "Clean HD pixel anime eyes, delicate eyebrows, and subtle composed mouth; crisp armor/garment folds." },
  side_chibi_64: { id: "side_chibi_64", cell: 64, grid1x4: [192, 108], proportions: "~1.8-head super-deformed 2D side-scroller chibi (~54-58 virtual pixel blocks tall, huge wide head = 50% height, slim narrow body, chubby rounded hands, flat horizontal shoes on a 192x108 1x4 grid)", faceRule: "Bright porcelain skin with soft rosy cheeks, big glossy anime eyes with white specular shine, tiny cute 1-2px neutral closed dot mouth (NO wide teeth grin!), glossy horizontal hair highlight band, crisp 1px PURE SOLID BLACK (#000000) outer outline around all hair, head, hands, body & shoes." },
  quad_pet_64: { id: "quad_pet_64", cell: 64, grid1x4: [200, 150], grid2x4: [200, 150], proportions: "~2-head stylized quadruped companion (~30-40 virtual pixel blocks wide, ~24-32 blocks tall on a 200x150 2x4 grid; compact rounded body, snout, four short legs, tail)", faceRule: "Cute animal face: solid dark pixel eyes with 1px white catchlight, small dark nose, optional rosy cheek blush. NO humanoid face proportions, NO hair." }
};
var LIMB_COLORS = { rightNear: [232, 232, 236], leftFar: [70, 78, 92], mid: [150, 150, 156], outline: [0, 0, 0], background: [255, 0, 255] };
var CARD_GEOMETRY = {
  chibi_24: { footY: 20, centers: [10, 27, 44, 61], baseY: 34, centers2x4: [10, 29, 48, 67], rowBaseY: [25, 54] },
  chibi_32: { footY: 27, centers: [13, 36, 59, 82], baseY: 46, centers2x4: [14, 39, 64, 89], rowBaseY: [35, 73] },
  cozy_48: { footY: 40, centers: [17, 48, 79, 110], baseY: 58, centers2x4: [18, 53, 88, 123], rowBaseY: [48, 100] },
  studio_64: { footY: 58, centers: [20, 60, 100, 140], baseY: 75, centers2x4: [23, 68, 113, 158], rowBaseY: [60, 127] },
  heroic_128: { footY: 110, centers: [33, 96, 160, 223], baseY: 127, centers2x4: HEROIC_128_2X4_SLOTS.centers, rowBaseY: HEROIC_128_2X4_SLOTS.rowBaseY },
  side_chibi_64: { footY: 59, centers: [24, 72, 120, 168], baseY: 92 },
  quad_pet_64: { footY: 51, centers: [25, 75, 125, 175], baseY: 62, centers2x4: [25, 75, 125, 175], rowBaseY: [62, 137] }
};
var STYLE_RULES_MAGENTA = [
  "100% flat solid pure magenta (#FF00FF) background.",
  "ZERO ground shadow, ZERO anti-aliasing, ZERO blur, ZERO gradients, ZERO text or labels, ZERO grid lines.",
  "Each virtual pixel must be a crisp solid square block with 1px closed dark outline and 3-4 flat shading tones per material, consistent top-left key light."
].join("\n- ");
var STYLE_RULES_TRANSPARENT = [
  "100% transparent alpha background (RGBA PNG, no solid fill color, no backdrop).",
  "ZERO ground shadow, ZERO anti-aliasing, ZERO blur, ZERO gradients, ZERO text or labels, ZERO grid lines.",
  "Each virtual pixel must be a crisp solid square block with 1px closed dark outline and 3-4 flat shading tones per material, consistent top-left key light."
].join("\n- ");

// packages/pipeline/src/extract.ts
var ARCH_GRID_2X4 = {
  chibi_24: { cell: 24, foot_y: 20, grid: [78, 58], centers: [10, 29, 48, 67], row_base_y: [25, 54], x_bounds: [0, 20, 39, 58, 78], y_bounds: [0, 29, 58] },
  chibi_32: { cell: 32, foot_y: 27, grid: [104, 78], centers: [14, 39, 64, 89], row_base_y: [35, 73], x_bounds: [0, 26, 52, 78, 104], y_bounds: [0, 39, 78] },
  cozy_48: { cell: 48, foot_y: 40, grid: [140, 105], centers: [18, 53, 88, 123], row_base_y: [48, 100], x_bounds: [0, 35, 70, 105, 140], y_bounds: [0, 52, 105] },
  studio_64: { cell: 64, foot_y: 58, grid: [180, 135], centers: [23, 68, 113, 158], row_base_y: [60, 127], x_bounds: [0, 45, 90, 135, 180], y_bounds: [0, 67, 135] },
  heroic_128: {
    cell: 128,
    foot_y: 110,
    grid: HEROIC_128_2X4_SLOTS.grid,
    centers: HEROIC_128_2X4_SLOTS.centers,
    row_base_y: HEROIC_128_2X4_SLOTS.rowBaseY,
    x_bounds: HEROIC_128_2X4_SLOTS.xBounds,
    y_bounds: HEROIC_128_2X4_SLOTS.yBounds
  },
  quad_pet_64: { cell: 64, foot_y: 51, grid: [200, 150], centers: [25, 75, 125, 175], row_base_y: [62, 137], x_bounds: [0, 50, 100, 150, 200], y_bounds: [0, 75, 150] }
};

// packages/pipeline/src/indexed-palette.ts
var SEMANTIC_GROUPS = ["hair", "skin", "outfit", "accent", "outline"];
var DEFAULT_PART_LAYERS = ["bg", "head", "torso", "waist", "arm_R", "arm_L", "leg_R", "leg_L", "outline"];
var DEFAULT_PART_LAYER_GROUPS = {
  bg: "auto",
  head: "auto",
  torso: "outfit",
  waist: "outfit",
  arm_R: "auto",
  arm_L: "auto",
  leg_R: "outfit",
  leg_L: "outfit",
  outline: "outline"
};
function toHex(rgb) {
  return `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
function rgbToHsv(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rn) h = (gn - bn) / d % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}
function luminance(r, g, b) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
function nearestIndex(r, g, b, palette) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < palette.length; i += 1) {
    const p = palette[i];
    const dr = r - p[0];
    const dg = g - p[1];
    const db = b - p[2];
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}
function classifyGroup(rgb) {
  const [r, g, b] = rgb;
  const { h, s } = rgbToHsv(r, g, b);
  const lum = luminance(r, g, b);
  if (lum < 0.16 || lum < 0.24 && s < 0.28) return "outline";
  if (lum >= 0.9 && s <= 0.12) return "accent";
  if (h >= 4 && h <= 50 && lum < 0.5 && s >= 0.18) return "hair";
  if (h >= 5 && h <= 36 && lum >= 0.45 && lum <= 0.72 && s >= 0.35 && s <= 0.78) return "skin";
  if (s >= 0.62 && lum >= 0.3) return "accent";
  if (h >= 38 && h <= 65 && s >= 0.5 && lum >= 0.35) return "accent";
  if (h >= 165 && h <= 255 && s >= 0.5 && lum >= 0.35) return "accent";
  if (h >= 5 && h <= 45 && s >= 0.15 && s <= 0.62 && lum >= 0.45) return "skin";
  if (h <= 50 && lum < 0.55 && s >= 0.18) return "hair";
  return "outfit";
}
function classifyWithPrior(rgb, layer, map) {
  const heuristic = classifyGroup(rgb);
  if (!layer || layer === "bg") return heuristic;
  if (layer === "outline" || heuristic === "outline") return "outline";
  const mapped = map?.[layer] ?? DEFAULT_PART_LAYER_GROUPS[layer];
  if (mapped === void 0 || mapped === "auto") {
    if (layer === "head" && heuristic === "outfit") return "hair";
    return heuristic;
  }
  if (mapped === "outfit" && heuristic === "accent") return "accent";
  return mapped;
}
function partLayerAt(mask, width, height, x, y) {
  const mw = mask.width ?? width;
  const mh = mask.height ?? height;
  if (mw !== width || mh !== height) return void 0;
  const id = mask.ids[y * width + x];
  if (id === void 0) return void 0;
  return (mask.layers ?? DEFAULT_PART_LAYERS)[id];
}
function quantizeToIndexed(rgba, width, height, options = {}) {
  const total = width * height;
  const rawColors = options.colors !== void 0 && Number.isFinite(options.colors) ? options.colors : 16;
  const targetK = Math.max(8, Math.min(24, Math.round(rawColors)));
  const iterations = Math.max(0, Math.min(12, options.iterations ?? 4));
  const sampleLimit = Math.max(256, options.sampleLimit ?? 24e3);
  const opaque = [];
  for (let i = 0; i < total; i += 1) if (rgba[i * 4 + 3] >= 128) opaque.push(i);
  if (opaque.length === 0) {
    const palette2 = Array.from({ length: targetK }, (_, index) => ({
      index,
      rgb: [0, 0, 0],
      hex: "#000000",
      group: "outline",
      count: 0
    }));
    const groups2 = { hair: [], skin: [], outfit: [], accent: [], outline: palette2.map((p) => p.index) };
    return {
      width,
      height,
      indices: new Uint8Array(total).fill(targetK),
      transparentIndex: targetK,
      palette: palette2,
      groups: groups2,
      telemetry: { colors: targetK, mse: 0, maxError: 0, opaquePixels: 0 }
    };
  }
  const step = Math.max(1, Math.floor(opaque.length / sampleLimit));
  const samples = [];
  for (let i = 0; i < opaque.length; i += step) {
    const p = opaque[i] * 4;
    samples.push([rgba[p], rgba[p + 1], rgba[p + 2]]);
  }
  const unique = /* @__PURE__ */ new Map();
  for (const [r, g, b] of samples) unique.set(r << 16 | g << 8 | b, [r, g, b]);
  const uniqueColors = [...unique.values()];
  const k = Math.min(targetK, uniqueColors.length);
  const centroids = [];
  const mean = [0, 0, 0];
  for (const [r, g, b] of samples) {
    mean[0] += r;
    mean[1] += g;
    mean[2] += b;
  }
  centroids.push([Math.round(mean[0] / samples.length), Math.round(mean[1] / samples.length), Math.round(mean[2] / samples.length)]);
  const minDist = new Float64Array(samples.length).fill(Infinity);
  while (centroids.length < k) {
    let farIdx = 0;
    let farDist = -1;
    const last = centroids[centroids.length - 1];
    for (let i = 0; i < samples.length; i += 1) {
      const s = samples[i];
      const d = (s[0] - last[0]) ** 2 + (s[1] - last[1]) ** 2 + (s[2] - last[2]) ** 2;
      if (d < minDist[i]) minDist[i] = d;
      if (minDist[i] > farDist) {
        farDist = minDist[i];
        farIdx = i;
      }
    }
    if (farDist <= 0) break;
    centroids.push([samples[farIdx][0], samples[farIdx][1], samples[farIdx][2]]);
  }
  const sums = new Float64Array(k * 4);
  for (let it = 0; it < iterations && centroids.length > 1; it += 1) {
    sums.fill(0);
    for (const s of samples) {
      const idx = nearestIndex(s[0], s[1], s[2], centroids);
      sums[idx * 4] += s[0];
      sums[idx * 4 + 1] += s[1];
      sums[idx * 4 + 2] += s[2];
      sums[idx * 4 + 3] += 1;
    }
    for (let i = 0; i < centroids.length; i += 1) {
      const count = sums[i * 4 + 3];
      if (count > 0) {
        centroids[i] = [
          Math.round(sums[i * 4] / count),
          Math.round(sums[i * 4 + 1] / count),
          Math.round(sums[i * 4 + 2] / count)
        ];
      }
    }
  }
  while (centroids.length < 8) centroids.push(centroids[centroids.length - 1] ?? [0, 0, 0]);
  centroids.sort((a, b) => luminance(a[0], a[1], a[2]) - luminance(b[0], b[1], b[2]));
  const priorMask = options.partIdMask;
  const indices = new Uint8Array(total);
  const counts = new Array(centroids.length).fill(0);
  const groupVotes = new Int32Array(centroids.length * SEMANTIC_GROUPS.length);
  const cache = /* @__PURE__ */ new Map();
  let sqErrSum = 0;
  let maxError = 0;
  for (let i = 0; i < total; i += 1) {
    if (rgba[i * 4 + 3] < 128) {
      indices[i] = centroids.length;
      continue;
    }
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    const key = r << 16 | g << 8 | b;
    let idx = cache.get(key);
    if (idx === void 0) {
      idx = nearestIndex(r, g, b, centroids);
      cache.set(key, idx);
    }
    indices[i] = idx;
    counts[idx] += 1;
    const x = i % width;
    const y = (i - x) / width;
    const layer = priorMask ? partLayerAt(priorMask, width, height, x, y) : void 0;
    const group = classifyWithPrior([r, g, b], layer, priorMask?.map);
    groupVotes[idx * SEMANTIC_GROUPS.length + SEMANTIC_GROUPS.indexOf(group)] += 1;
    const c = centroids[idx];
    const dr = r - c[0];
    const dg = g - c[1];
    const db = b - c[2];
    const sq = dr * dr + dg * dg + db * db;
    sqErrSum += sq;
    if (sq > maxError) maxError = sq;
  }
  const palette = centroids.map((rgb, index) => {
    let bestGroup = null;
    let bestVotes = 0;
    for (let g = 0; g < SEMANTIC_GROUPS.length; g += 1) {
      const votes = groupVotes[index * SEMANTIC_GROUPS.length + g];
      if (votes > bestVotes) {
        bestVotes = votes;
        bestGroup = SEMANTIC_GROUPS[g];
      }
    }
    return {
      index,
      rgb,
      hex: toHex(rgb),
      group: bestGroup ?? classifyGroup(rgb),
      count: counts[index]
    };
  });
  const groups = { hair: [], skin: [], outfit: [], accent: [], outline: [] };
  for (const entry of palette) groups[entry.group].push(entry.index);
  if (groups.outline.length === 0 && palette.length > 0) {
    const darkest = palette.reduce((best, cur) => luminance(...cur.rgb) < luminance(...best.rgb) ? cur : best, palette[0]);
    for (const g of SEMANTIC_GROUPS) groups[g] = groups[g].filter((i) => i !== darkest.index);
    darkest.group = "outline";
    groups.outline.push(darkest.index);
  }
  return {
    width,
    height,
    indices,
    transparentIndex: palette.length,
    palette,
    groups,
    telemetry: {
      colors: palette.length,
      mse: sqErrSum / Math.max(1, opaque.length),
      maxError: Math.sqrt(maxError),
      opaquePixels: opaque.length
    }
  };
}
var PALETTE_PRESET_NAMES = ["original", "ember", "frost", "forest"];
var PRESET_RAMPS = {
  ember: {
    hair: [[56, 24, 16], [132, 58, 28], [214, 118, 56]],
    skin: [[132, 80, 56], [232, 168, 124], [255, 228, 202]],
    outfit: [[26, 16, 22], [94, 24, 32], [198, 58, 44]],
    accent: [[110, 60, 12], [230, 156, 36], [255, 230, 118]],
    outline: [[18, 8, 8], [24, 12, 10], [38, 18, 14]]
  },
  frost: {
    hair: [[34, 52, 78], [98, 140, 176], [198, 232, 250]],
    skin: [[134, 94, 96], [226, 184, 174], [255, 241, 232]],
    outfit: [[14, 26, 48], [34, 74, 122], [78, 150, 208]],
    accent: [[24, 72, 102], [70, 192, 224], [204, 246, 255]],
    outline: [[10, 16, 28], [14, 22, 38], [26, 40, 62]]
  },
  forest: {
    hair: [[48, 30, 18], [108, 66, 32], [184, 122, 62]],
    skin: [[138, 98, 66], [226, 178, 132], [250, 224, 196]],
    outfit: [[18, 38, 24], [44, 90, 54], [110, 164, 78]],
    accent: [[102, 72, 18], [202, 154, 50], [246, 220, 136]],
    outline: [[10, 16, 10], [16, 24, 14], [30, 42, 28]]
  }
};
function mixRgb(a, b, t) {
  const u = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * u),
    Math.round(a[1] + (b[1] - a[1]) * u),
    Math.round(a[2] + (b[2] - a[2]) * u)
  ];
}
function sampleRamp(ramp, t) {
  return t < 0.5 ? mixRgb(ramp[0], ramp[1], t * 2) : mixRgb(ramp[1], ramp[2], (t - 0.5) * 2);
}
function buildPaletteLuts(indexed) {
  const out = {};
  for (const preset of PALETTE_PRESET_NAMES) {
    out[preset] = indexed.palette.map((entry) => {
      if (preset === "original") return entry.rgb;
      const lum = luminance(entry.rgb[0], entry.rgb[1], entry.rgb[2]);
      const { s } = rgbToHsv(entry.rgb[0], entry.rgb[1], entry.rgb[2]);
      if (lum >= 0.9 && s <= 0.12) {
        return preset === "ember" ? [255, 244, 226] : preset === "frost" ? [244, 251, 255] : [250, 250, 234];
      }
      const tone = Math.max(0, Math.min(1, (lum - 0.08) / 0.84));
      return sampleRamp(PRESET_RAMPS[preset][entry.group], tone);
    });
  }
  return out;
}
var PNG_SIGNATURE = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);

// packages/pipeline/src/rig-profile.ts
var HAIR_OCCLUSION_MODES = ["helmet", "hat", "accessory"];
var WEAPON_CARRY_MODES = ["float", "back", "hand"];
var HUMANOID_EQUIPMENT_SLOTS = [
  { id: "hand_R", label: "Main Hand", socket: "hand_R", kind: "weapon", acceptsGrip: ["1h", "2h"], defaultLayer: "front" },
  { id: "hand_L", label: "Off Hand", socket: "hand_L", kind: "weapon", acceptsGrip: ["1h", "offhand"], reservedByTwoHand: true, defaultLayer: "back" },
  { id: "weapon_float", label: "Float Weapon", socket: "weapon_float", kind: "weapon", acceptsGrip: ["float"], defaultLayer: "back" },
  { id: "headgear", label: "Headgear", socket: "head_top", kind: "hat", defaultLayer: "front" },
  { id: "back", label: "Back", socket: "back", kind: "back", defaultLayer: "back" }
];
var QUAD_EQUIPMENT_SLOTS = [
  { id: "weapon_float", label: "Float Weapon", socket: "weapon_float", kind: "weapon", acceptsGrip: ["float"], defaultLayer: "back" },
  { id: "back", label: "Back", socket: "back", kind: "back", defaultLayer: "back" },
  { id: "headgear", label: "Headgear", socket: "head_top", kind: "hat", defaultLayer: "front" }
];
var NO_WEAPON_EQUIPMENT_SLOTS = [
  { id: "back", label: "Back", socket: "back", kind: "back", defaultLayer: "back" },
  { id: "headgear", label: "Headgear", socket: "head_top", kind: "hat", defaultLayer: "front" }
];
var SIDE_CHIBI_64_PROFILE = {
  schemaVersion: "rig-profile/1",
  id: "side_chibi_64",
  cell: 64,
  footY: 58,
  perspective: { kind: "side2", pitchSin: 0, bodyYawDeg: 72, headYawDeg: 24 },
  directions: {
    codes: ["R", "L"],
    canonical: ["R"],
    mirror: [{ from: "R", to: "L", flipX: true }],
    facingYawDeg: 72
  },
  virtualGrid: {
    layout: "1x4",
    width: 192,
    height: 108,
    centers: [24, 72, 120, 168],
    baseY: 92,
    scale: 12
  },
  viewport: { width: 64, height: 80, baseOffsetY: 14 },
  faceBudget: FACE_BUDGET.side_chibi_64,
  headHairSplit: {
    headBox: { x0: 0.18, y0: 0, x1: 0.84, y1: 0.55 },
    crownBox: { x0: 0.18, y0: 0, x1: 0.84, y1: 0.17 },
    bangsBox: { x0: 0.42, y0: 0.17, x1: 0.66, y1: 0.39 },
    backBox: { x0: 0.18, y0: 0.17, x1: 0.86, y1: 0.55 }
  },
  neckY: 0.5,
  weaponFloatBob: [1, -1, 1, -1],
  body: {
    headRx: 14.4,
    headRy: 12.6,
    headRz: 12.6,
    headY: 39.5,
    chestRx: 5.6,
    chestRy: 4.4,
    chestRz: 5,
    chestY: 21,
    waistRx: 5.2,
    waistRy: 3,
    waistRz: 4.8,
    waistY: 15.2,
    hipY: 12.4,
    hipX: 2.1,
    shY: 22.8,
    shX: 5.6,
    creaseDz: 2.4,
    eyeW: 3,
    eyeH: 4,
    eyeRel: { 1: [[-3, 2], [5, 2]] }
  },
  ikParams: {
    upperArm: 5,
    foreArm: 4.6,
    armRa: 1.75,
    armRb: 1.65,
    handR: 3,
    legRa: 2.35,
    legRb: 2.05,
    ankleR: 1.9,
    footR: 2,
    toeLen: 3.8,
    ankleY0: 1.85,
    legRestLength: 12.4 + 1 - 1.85,
    legL1Factor: 0.54,
    legL2Factor: 0.51
  },
  sockets: {
    hand_R: { layer: "front", mount: "weapon_grip", rotationSource: "forearm", zBias: 0.35 },
    hand_L: { layer: "back", mount: "weapon_grip", rotationSource: "forearm", zBias: 0.16 },
    head_top: { layer: "front", mount: "headwear", rotationSource: "fixed", zBias: 0.55, offset: { y: -1 } },
    back: { layer: "back", mount: "back", rotationSource: "fixed", zBias: -0.2 },
    weapon_float: { layer: "back", mount: "weapon_float", rotationSource: "fixed", zBias: -0.4, offset: { x: -10, y: 5 } }
  },
  capabilities: {
    actions: ["idle", "walk", "run", "jump", "attack", "hit", "cast"],
    weapons: ["iron_sword", "crystal_staff"],
    hats: [],
    partIdMask: true,
    indexedLut: true,
    unifiedOutline: true
  },
  equipmentSlots: HUMANOID_EQUIPMENT_SLOTS,
  primaryWeaponSlot: "hand_R"
};
var COZY_48_PROFILE = {
  schemaVersion: "rig-profile/1",
  id: "cozy_48",
  cell: 48,
  footY: 40,
  perspective: { kind: "topdown4", pitchSin: 0.5, bodyYawDeg: 0, headYawDeg: 0 },
  directions: {
    codes: ["S", "E", "N", "W"],
    canonical: ["S", "E", "N"],
    mirror: [{ from: "E", to: "W", flipX: true }],
    facingYawDeg: 0
  },
  virtualGrid: {
    layout: "2x4",
    width: 140,
    height: 105,
    centers: [18, 53, 88, 123],
    rowBaseY: [48, 100],
    scale: 12
  },
  viewport: { width: 48, height: 60, baseOffsetY: 10 },
  faceBudget: FACE_BUDGET.cozy_48,
  headHairSplit: {
    headBox: { x0: 0.3, y0: 0.08, x1: 0.7, y1: 0.45 },
    crownBox: { x0: 0.3, y0: 0.08, x1: 0.7, y1: 0.18 },
    bangsBox: { x0: 0.38, y0: 0.16, x1: 0.62, y1: 0.32 },
    backBox: { x0: 0.28, y0: 0.12, x1: 0.72, y1: 0.45 }
  },
  neckY: 0.375,
  // 18px base cut + head tracking keeps the Z3 collar at y=21-22 for extracted head_top 9-10
  weaponFloatBob: [1, -1, 1, -1, 1, -1, 1, -1],
  body: {
    headRx: 6.8,
    headRy: 6.4,
    headRz: 6.3,
    headY: 27.6,
    chestRx: 5,
    chestRy: 3.9,
    chestRz: 4.1,
    chestY: 17.8,
    waistRx: 4.8,
    waistRy: 2.6,
    waistRz: 4,
    waistY: 13.7,
    hipY: 10.7,
    hipX: 2.65,
    shY: 19.2,
    shX: 5.2,
    creaseDz: 2.7,
    eyeW: 1,
    eyeH: 2,
    eyeRel: {
      0: [[-2, 1], [2, 1]],
      1: [[1, 1], [4, 0]],
      2: [[4, 0]],
      6: [[-4, 0]],
      7: [[-1, 1], [-4, 0]]
    }
  },
  ikParams: {
    upperArm: 4,
    foreArm: 3.6,
    armRa: 2.15,
    armRb: 1.85,
    handR: 1.95,
    legRa: 2.55,
    legRb: 2.2,
    ankleR: 2.1,
    footR: 2.1,
    toeLen: 1.75,
    ankleY0: 2,
    legRestLength: 8.7,
    legL1Factor: 0.535,
    legL2Factor: 0.495
  },
  sockets: {
    head_top: { layer: "front", mount: "headwear", rotationSource: "fixed", zBias: 0.55, offset: { y: -1 } },
    back: { layer: "back", mount: "back", rotationSource: "fixed", zBias: -0.2 }
  },
  capabilities: {
    actions: ["walk"],
    weapons: [],
    hats: ["cozy_hat"],
    partIdMask: true,
    indexedLut: true,
    unifiedOutline: true
  },
  equipmentSlots: NO_WEAPON_EQUIPMENT_SLOTS,
  primaryWeaponSlot: null
};
var STUDIO_64_PROFILE = {
  schemaVersion: "rig-profile/1",
  id: "studio_64",
  cell: 64,
  footY: 58,
  perspective: { kind: "topdown4", pitchSin: 0.5, bodyYawDeg: 0, headYawDeg: 0 },
  directions: {
    codes: ["S", "E", "N", "W"],
    canonical: ["S", "E", "N"],
    mirror: [{ from: "E", to: "W", flipX: true }],
    facingYawDeg: 0
  },
  virtualGrid: {
    layout: "2x4",
    width: 180,
    height: 135,
    centers: [23, 68, 113, 158],
    rowBaseY: [60, 127],
    scale: 12
  },
  viewport: { width: 64, height: 80, baseOffsetY: 14 },
  faceBudget: FACE_BUDGET.studio_64,
  headHairSplit: {
    headBox: { x0: 0.26, y0: 0.04, x1: 0.74, y1: 0.43 },
    crownBox: { x0: 0.26, y0: 0.04, x1: 0.74, y1: 0.16 },
    bangsBox: { x0: 0.35, y0: 0.12, x1: 0.65, y1: 0.31 },
    backBox: { x0: 0.23, y0: 0.1, x1: 0.77, y1: 0.43 }
  },
  neckY: 0.34,
  // 22px base cut matches the studio_64 mannequin chin/shoulder seam
  weaponFloatBob: [1, -1, 1, -1, 1, -1, 1, -1],
  body: {
    headRx: 9.25,
    headRy: 8.95,
    headRz: 8.85,
    headY: 50.1,
    chestRx: 7.45,
    chestRy: 6.7,
    chestRz: 6.15,
    chestY: 33.8,
    waistRx: 7.1,
    waistRy: 4.4,
    waistRz: 5.95,
    waistY: 26.1,
    hipY: 20.8,
    hipX: 4.05,
    shY: 36.4,
    shX: 7.7,
    creaseDz: 2.5,
    eyeW: 2,
    eyeH: 3,
    eyeRel: {
      0: [[-3, 1], [2, 1]],
      1: [[1, 1], [5, 0]],
      2: [[5, 0]],
      6: [[-6, 0]],
      7: [[-2, 1], [-6, 0]]
    }
  },
  ikParams: {
    upperArm: 7.45,
    foreArm: 6.9,
    armRa: 3.35,
    armRb: 2.75,
    handR: 2.9,
    legRa: 3.9,
    legRb: 3.3,
    ankleR: 2.7,
    footR: 3.05,
    toeLen: 3.1,
    ankleY0: 3.1,
    legRestLength: 17.7,
    legL1Factor: 0.535,
    legL2Factor: 0.495
  },
  sockets: {
    // Raw silhouette anchor keeps derived-socket frameHeadDys grounded at the neckY seam.
    head_top: { layer: "front", mount: "headwear", rotationSource: "fixed", zBias: 0.55, offset: { x: 0, y: 0 } },
    back: { layer: "back", mount: "back", rotationSource: "fixed", zBias: -0.2 },
    weapon_float: { layer: "back", mount: "weapon_float", rotationSource: "fixed", zBias: -0.4, offset: { x: -10, y: 4 } }
  },
  capabilities: {
    actions: ["walk"],
    weapons: ["jade_sword"],
    hats: ["jade_crown"],
    partIdMask: true,
    indexedLut: true,
    unifiedOutline: true
  },
  equipmentSlots: QUAD_EQUIPMENT_SLOTS,
  primaryWeaponSlot: "weapon_float"
};
var COZY_48_ISO8_PROFILE = {
  ...structuredClone(COZY_48_PROFILE),
  id: "cozy_48_iso8",
  perspective: { kind: "iso8", pitchSin: 0.4472, bodyYawDeg: 0, headYawDeg: 0 },
  directions: {
    codes: ["S", "SE", "E", "NE", "N", "NW", "W", "SW"],
    canonical: ["S", "SE", "E", "NE", "N"],
    mirror: [
      { from: "SE", to: "SW", flipX: true },
      { from: "E", to: "W", flipX: true },
      { from: "NE", to: "NW", flipX: true }
    ],
    facingYawDeg: 0
  }
};
var STUDIO_64_ISO8_PROFILE = {
  ...structuredClone(STUDIO_64_PROFILE),
  id: "studio_64_iso8",
  perspective: { kind: "iso8", pitchSin: 0.4472, bodyYawDeg: 0, headYawDeg: 0 },
  directions: {
    codes: ["S", "SE", "E", "NE", "N", "NW", "W", "SW"],
    canonical: ["S", "SE", "E", "NE", "N"],
    mirror: [
      { from: "SE", to: "SW", flipX: true },
      { from: "E", to: "W", flipX: true },
      { from: "NE", to: "NW", flipX: true }
    ],
    facingYawDeg: 0
  },
  sockets: {
    ...structuredClone(STUDIO_64_PROFILE.sockets),
    // iso8 head-top shift varies by direction; +1y is the calibrated compromise verified by C3 crown-seating across all eight directions.
    head_top: { ...structuredClone(STUDIO_64_PROFILE.sockets.head_top), offset: { x: 0, y: 1 } }
  }
};
var TOPDOWN4_DIRECTIONS = {
  codes: ["S", "E", "N", "W"],
  canonical: ["S", "E", "N"],
  mirror: [{ from: "E", to: "W", flipX: true }],
  facingYawDeg: 0
};
var ISO8_DIRECTIONS = {
  codes: ["S", "SE", "E", "NE", "N", "NW", "W", "SW"],
  canonical: ["S", "SE", "E", "NE", "N"],
  mirror: [
    { from: "SE", to: "SW", flipX: true },
    { from: "E", to: "W", flipX: true },
    { from: "NE", to: "NW", flipX: true }
  ],
  facingYawDeg: 0
};
var CHIBI_32_PROFILE = {
  schemaVersion: "rig-profile/1",
  id: "chibi_32",
  cell: 32,
  footY: 27,
  perspective: { kind: "topdown4", pitchSin: 0.5, bodyYawDeg: 0, headYawDeg: 0 },
  directions: structuredClone(TOPDOWN4_DIRECTIONS),
  virtualGrid: {
    layout: "2x4",
    width: 104,
    height: 78,
    centers: [14, 39, 64, 89],
    rowBaseY: [35, 73],
    scale: 12
  },
  viewport: { width: 32, height: 40, baseOffsetY: 6 },
  faceBudget: FACE_BUDGET.chibi_32,
  headHairSplit: {
    headBox: { x0: 0.27, y0: 0.08, x1: 0.73, y1: 0.48 },
    crownBox: { x0: 0.27, y0: 0.08, x1: 0.73, y1: 0.19 },
    bangsBox: { x0: 0.35, y0: 0.19, x1: 0.65, y1: 0.35 },
    backBox: { x0: 0.25, y0: 0.14, x1: 0.75, y1: 0.48 }
  },
  neckY: 0.46,
  // 15px base cut matches the chibi_32 mannequin chin/shoulder seam
  weaponFloatBob: [1, -1, 1, -1, 1, -1, 1, -1],
  body: {
    headRx: 5.3,
    headRy: 4.9,
    headRz: 4.9,
    headY: 19,
    chestRx: 3.7,
    chestRy: 2.9,
    chestRz: 3.1,
    chestY: 11.9,
    waistRx: 3.6,
    waistRy: 1.9,
    waistRz: 3,
    waistY: 9.1,
    hipY: 7.2,
    hipX: 1.95,
    shY: 12.8,
    shX: 3.9,
    creaseDz: 3.6,
    eyeW: 1,
    eyeH: 2,
    eyeRel: {
      0: [[-2, 1], [2, 1]],
      1: [[1, 1], [3, 0]],
      2: [[3, 0]],
      6: [[-3, 0]],
      7: [[-1, 1], [-3, 0]]
    }
  },
  ikParams: {
    upperArm: 2.8,
    foreArm: 2.6,
    armRa: 1.55,
    armRb: 1.4,
    handR: 1.5,
    legRa: 1.8,
    legRb: 1.6,
    ankleR: 1.6,
    footR: 1.6,
    toeLen: 1.2,
    ankleY0: 1.65,
    legRestLength: 5.55,
    legL1Factor: 0.535,
    legL2Factor: 0.495
  },
  sockets: {
    hand_R: { layer: "front", mount: "weapon_grip", rotationSource: "forearm", zBias: 0.35 },
    hand_L: { layer: "back", mount: "weapon_grip", rotationSource: "forearm", zBias: 0.16 },
    head_top: { layer: "front", mount: "headwear", rotationSource: "fixed", zBias: 0.55, offset: { x: 0, y: 0 } },
    back: { layer: "back", mount: "back", rotationSource: "fixed", zBias: -0.2 },
    weapon_float: { layer: "back", mount: "weapon_float", rotationSource: "fixed", zBias: -0.4, offset: { x: -5, y: 2 } }
  },
  capabilities: {
    actions: ["walk"],
    weapons: [],
    hats: [],
    partIdMask: true,
    indexedLut: true,
    unifiedOutline: true
  },
  equipmentSlots: HUMANOID_EQUIPMENT_SLOTS,
  primaryWeaponSlot: "hand_R"
};
var CHIBI_32_ISO8_PROFILE = {
  ...structuredClone(CHIBI_32_PROFILE),
  id: "chibi_32_iso8",
  perspective: { kind: "iso8", pitchSin: 0.4472, bodyYawDeg: 0, headYawDeg: 0 },
  directions: structuredClone(ISO8_DIRECTIONS),
  sockets: {
    head_top: { layer: "front", mount: "headwear", rotationSource: "fixed", zBias: 0.55, offset: { x: 0, y: 0 } },
    back: { layer: "back", mount: "back", rotationSource: "fixed", zBias: -0.2 },
    weapon_float: { layer: "back", mount: "weapon_float", rotationSource: "fixed", zBias: -0.4, offset: { x: -5, y: 2 } }
  },
  capabilities: {
    ...structuredClone(CHIBI_32_PROFILE.capabilities),
    weapons: ["chibi_wand"],
    hats: ["chibi_beret"]
  },
  equipmentSlots: QUAD_EQUIPMENT_SLOTS,
  primaryWeaponSlot: "weapon_float"
};
var HEROIC_128_PROFILE = {
  schemaVersion: "rig-profile/1",
  id: "heroic_128",
  cell: 128,
  footY: 110,
  perspective: { kind: "topdown4", pitchSin: 0.5, bodyYawDeg: 0, headYawDeg: 0 },
  directions: structuredClone(TOPDOWN4_DIRECTIONS),
  virtualGrid: {
    layout: "1x4",
    width: 256,
    height: 144,
    centers: [33, 96, 160, 223],
    baseY: 127,
    scale: 10
  },
  viewport: { width: 128, height: 148, baseOffsetY: 16 },
  faceBudget: FACE_BUDGET.heroic_128,
  headHairSplit: {
    headBox: { x0: 0.34, y0: 0.19, x1: 0.66, y1: 0.44 },
    crownBox: { x0: 0.34, y0: 0.19, x1: 0.66, y1: 0.28 },
    bangsBox: { x0: 0.41, y0: 0.28, x1: 0.59, y1: 0.38 },
    backBox: { x0: 0.32, y0: 0.24, x1: 0.68, y1: 0.44 }
  },
  neckY: 0.405,
  // 52px base cut matches the heroic_128 mannequin chin/shoulder seam
  weaponFloatBob: [1, -1, 1, -1, 1, -1, 1, -1],
  body: {
    headRx: 9.8,
    headRy: 11,
    headRz: 9.6,
    headY: 78.5,
    chestRx: 8.3,
    chestRy: 9.8,
    chestRz: 6,
    chestY: 57.5,
    waistRx: 6.6,
    waistRy: 5.4,
    waistRz: 5.3,
    waistY: 44.5,
    hipY: 38.5,
    hipX: 4.7,
    shY: 61.5,
    shX: 9,
    creaseDz: 2.6,
    eyeW: 2,
    eyeH: 3,
    eyeRel: {
      0: [[-4, 1], [2, 1]],
      1: [[1, 1], [5, 0]],
      2: [[6, 0]],
      6: [[-7, 0]],
      7: [[-2, 1], [-6, 0]]
    }
  },
  ikParams: {
    upperArm: 12.6,
    foreArm: 11.8,
    armRa: 3.05,
    armRb: 2.5,
    handR: 2.7,
    legRa: 4.25,
    legRb: 3.25,
    ankleR: 2.55,
    footR: 3.05,
    toeLen: 4.4,
    ankleY0: 3.4,
    legRestLength: 35.1,
    legL1Factor: 0.535,
    legL2Factor: 0.495
  },
  sockets: {
    head_top: { layer: "front", mount: "headwear", rotationSource: "fixed", zBias: 0.55, offset: { x: 0, y: 0 } },
    back: { layer: "back", mount: "back", rotationSource: "fixed", zBias: -0.2 }
  },
  capabilities: {
    actions: ["walk"],
    weapons: [],
    hats: [],
    partIdMask: true,
    indexedLut: true,
    unifiedOutline: true
  },
  equipmentSlots: NO_WEAPON_EQUIPMENT_SLOTS,
  primaryWeaponSlot: null
};
var HEROIC_128_ISO8_PROFILE = {
  ...structuredClone(HEROIC_128_PROFILE),
  id: "heroic_128_iso8",
  perspective: { kind: "iso8", pitchSin: 0.4472, bodyYawDeg: 0, headYawDeg: 0 },
  directions: structuredClone(ISO8_DIRECTIONS)
};
var QUAD_PET_64_PROFILE = {
  schemaVersion: "rig-profile/1",
  id: "quad_pet_64",
  cell: 64,
  footY: 51,
  perspective: { kind: "quad_iso8", pitchSin: 0.4472, bodyYawDeg: 0, headYawDeg: 0 },
  directions: structuredClone(ISO8_DIRECTIONS),
  virtualGrid: {
    layout: "2x4",
    width: 200,
    height: 150,
    centers: [25, 75, 125, 175],
    rowBaseY: [62, 137],
    scale: 11
  },
  viewport: { width: 64, height: 72, baseOffsetY: 6 },
  faceBudget: FACE_BUDGET.quad_pet_64,
  headHairSplit: {
    headBox: { x0: 0.25, y0: 0.08, x1: 0.75, y1: 0.45 },
    crownBox: { x0: 0.25, y0: 0.08, x1: 0.75, y1: 0.18 },
    bangsBox: { x0: 0.35, y0: 0.16, x1: 0.65, y1: 0.3 },
    backBox: { x0: 0.22, y0: 0.12, x1: 0.78, y1: 0.45 }
  },
  neckY: 0.28,
  weaponFloatBob: [1, -1, 1, -1, 1, -1, 1, -1],
  body: {
    headRx: 8.4,
    headRy: 7.3,
    headRz: 7.6,
    headY: 23.6,
    chestRx: 6.6,
    chestRy: 5.8,
    chestRz: 6.2,
    chestY: 15.2,
    waistRx: 6.1,
    waistRy: 5.3,
    waistRz: 5.6,
    waistY: 14.9,
    hipY: 12.8,
    hipX: 4.5,
    shY: 12.6,
    shX: 4.4,
    creaseDz: 2.2,
    eyeW: 1,
    eyeH: 2,
    eyeRel: { 1: [[-3, 0], [3, 0]] }
  },
  ikParams: {
    upperArm: 5.5,
    foreArm: 5.2,
    armRa: 2.5,
    armRb: 2,
    handR: 1.8,
    legRa: 2.9,
    legRb: 2.05,
    ankleR: 2,
    footR: 2,
    toeLen: 1.5,
    ankleY0: 2.2,
    legRestLength: 10.6,
    legL1Factor: 0.535,
    legL2Factor: 0.495
  },
  sockets: {
    head_top: { layer: "front", mount: "headwear", rotationSource: "fixed", zBias: 0.55, offset: { x: 0, y: 0 } },
    back: { layer: "back", mount: "back", rotationSource: "fixed", zBias: -0.2 },
    weapon_float: { layer: "back", mount: "weapon_float", rotationSource: "fixed", zBias: -0.4, offset: { x: -10, y: 4 } }
  },
  capabilities: {
    actions: ["walk"],
    weapons: [],
    hats: [],
    partIdMask: true,
    indexedLut: true,
    unifiedOutline: true
  },
  equipmentSlots: QUAD_EQUIPMENT_SLOTS,
  primaryWeaponSlot: "weapon_float"
};
var RIG_PROFILES = {
  side_chibi_64: SIDE_CHIBI_64_PROFILE,
  cozy_48: COZY_48_PROFILE,
  cozy_48_iso8: COZY_48_ISO8_PROFILE,
  studio_64: STUDIO_64_PROFILE,
  studio_64_iso8: STUDIO_64_ISO8_PROFILE,
  chibi_32: CHIBI_32_PROFILE,
  chibi_32_iso8: CHIBI_32_ISO8_PROFILE,
  heroic_128: HEROIC_128_PROFILE,
  heroic_128_iso8: HEROIC_128_ISO8_PROFILE,
  quad_pet_64: QUAD_PET_64_PROFILE
};
function getRigProfile(id) {
  const profile = RIG_PROFILES[id];
  if (!profile) throw new Error(`unsupported rig profile: ${id} (supported: ${Object.keys(RIG_PROFILES).join(", ")})`);
  return profile;
}

// packages/pipeline/src/ik-emitter.ts
var DEG = Math.PI / 180;
var PID = {
  none: 0,
  head: 1,
  chest: 2,
  waist: 3,
  rArm: 4,
  lArm: 5,
  rLeg: 6,
  lLeg: 7,
  neck: 8
};
var COLORS = {
  outline: [LIMB_COLORS.outline[0], LIMB_COLORS.outline[1], LIMB_COLORS.outline[2], 255],
  left: [LIMB_COLORS.leftFar[0], LIMB_COLORS.leftFar[1], LIMB_COLORS.leftFar[2], 255],
  mid: [LIMB_COLORS.mid[0], LIMB_COLORS.mid[1], LIMB_COLORS.mid[2], 255],
  right: [LIMB_COLORS.rightNear[0], LIMB_COLORS.rightNear[1], LIMB_COLORS.rightNear[2], 255]
};
var PART_OF_PID = {
  [PID.head]: "head",
  [PID.neck]: "torso",
  [PID.chest]: "torso",
  [PID.waist]: "waist",
  [PID.rArm]: "arm_R",
  [PID.lArm]: "arm_L",
  [PID.rLeg]: "leg_R",
  [PID.lLeg]: "leg_L"
};

// packages/pipeline/src/action-presets.ts
var IDLE_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "idle",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 220,
  loop: true,
  weaponSocket: "weapon_float",
  preserveAirLift: false,
  frames: [
    { bob: 0, leanDeg: 0, legRFwd: -1.5, legLFwd: 1.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -28, armLSwing: 28, elbowRBend: 12, elbowLBend: 12 },
    { bob: -0.4, leanDeg: 0, legRFwd: -1.5, legLFwd: 1.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -30, armLSwing: 30, elbowRBend: 12, elbowLBend: 12 },
    { bob: -0.9, leanDeg: 0, legRFwd: -1.5, legLFwd: 1.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -32, armLSwing: 32, elbowRBend: 12, elbowLBend: 12 },
    { bob: -0.4, leanDeg: 0, legRFwd: -1.5, legLFwd: 1.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -30, armLSwing: 30, elbowRBend: 12, elbowLBend: 12 }
  ]
};
var WALK_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "walk",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 180,
  loop: true,
  weaponSocket: "weapon_float",
  frames: [
    { bob: 0.8, leanDeg: 1.5, legRFwd: -2.2, legLFwd: 2.4, footRLift: 0, footLLift: 3.2, toeRPitch: 0, toeLPitch: -22, armRSwing: -36, armLSwing: 44, elbowRBend: 10, elbowLBend: 20 },
    { bob: -0.3, leanDeg: 2.5, legRFwd: -6.4, legLFwd: 6, footRLift: 2.2, footLLift: 0, toeRPitch: -32, toeLPitch: 2, armRSwing: 20, armLSwing: -16, elbowRBend: 34, elbowLBend: 10 },
    { bob: 0.8, leanDeg: 1.5, legRFwd: 1, legLFwd: -1.2, footRLift: 1.6, footLLift: 0, toeRPitch: -10, toeLPitch: 0, armRSwing: -36, armLSwing: 44, elbowRBend: 10, elbowLBend: 20 },
    { bob: -0.3, leanDeg: 3.5, legRFwd: 5.8, legLFwd: -6.8, footRLift: 0, footLLift: 3.8, toeRPitch: 2, toeLPitch: -44, armRSwing: -58, armLSwing: 66, elbowRBend: 12, elbowLBend: 42 }
  ]
};
var RUN_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "run",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 120,
  loop: true,
  weaponSocket: "weapon_float",
  preserveAirLift: true,
  taxonomy: {
    category: "locomotion",
    vfxRefs: [
      { vfxId: "vfx_sprint_legs", layer: "back", triggerFrame: 0, endFrame: 3, anchor: { x: 32, y: 52 }, offset: { x: 0, y: 0 } },
      { vfxId: "vfx_sprint_wind", layer: "back", triggerFrame: 0, endFrame: 3, anchor: "back", offset: { x: -12, y: 0 } }
    ]
  },
  frames: [
    { bob: -1, leanDeg: 8, legRFwd: -7.4, legLFwd: 6.8, footRLift: 4.2, footLLift: 0, toeRPitch: -46, toeLPitch: 6, armRSwing: 58, armLSwing: -54, elbowRBend: 44, elbowLBend: 18 },
    { bob: 0.8, leanDeg: 7, legRFwd: -1.2, legLFwd: 1.8, footRLift: 3.2, footLLift: 1.5, toeRPitch: -22, toeLPitch: -12, armRSwing: -12, armLSwing: 16, elbowRBend: 28, elbowLBend: 28 },
    { bob: -1, leanDeg: 8, legRFwd: 6.8, legLFwd: -7.4, footRLift: 0, footLLift: 4.2, toeRPitch: 6, toeLPitch: -46, armRSwing: -56, armLSwing: 64, elbowRBend: 18, elbowLBend: 46 },
    { bob: 0.8, leanDeg: 7, legRFwd: 1.8, legLFwd: -1.2, footRLift: 1.5, footLLift: 3.2, toeRPitch: -12, toeLPitch: -22, armRSwing: 16, armLSwing: -12, elbowRBend: 28, elbowLBend: 28 }
  ]
};
var JUMP_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "jump",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 140,
  loop: false,
  weaponSocket: "weapon_float",
  preserveAirLift: true,
  frames: [
    { bob: -1.8, airLift: 0, leanDeg: 6, legRFwd: -2.2, legLFwd: 2.6, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -42, armLSwing: -34, elbowRBend: 24, elbowLBend: 24 },
    { bob: 0, airLift: 2.5, leanDeg: 2, legRFwd: -4, legLFwd: 4.2, footRLift: 2.8, footLLift: 1.8, toeRPitch: -32, toeLPitch: -18, armRSwing: 68, armLSwing: 76, elbowRBend: 32, elbowLBend: 36 },
    { bob: 0, airLift: 3.2, leanDeg: 3, legRFwd: -5.2, legLFwd: 5, footRLift: 4.4, footLLift: 3.6, toeRPitch: -40, toeLPitch: -24, armRSwing: -52, armLSwing: 74, elbowRBend: 20, elbowLBend: 44 },
    { bob: -1.5, airLift: 0, leanDeg: 4.5, legRFwd: -3, legLFwd: 3.4, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -34, armLSwing: 36, elbowRBend: 18, elbowLBend: 20 }
  ]
};
var ATTACK_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "attack",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 110,
  loop: false,
  weaponSocket: "hand_R",
  frames: [
    { bob: -1, leanDeg: -4, legRFwd: -2.8, legLFwd: 3, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -140, armLSwing: 34, elbowRBend: 30, elbowLBend: 18 },
    { bob: -2.2, leanDeg: -7, legRFwd: -3.4, legLFwd: 3.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -158, armLSwing: 44, elbowRBend: 40, elbowLBend: 24 },
    { bob: -1.2, leanDeg: 13, legRFwd: 4.8, legLFwd: -5.6, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 46, armLSwing: -68, elbowRBend: 6, elbowLBend: 30 },
    { bob: -0.6, leanDeg: 8, legRFwd: 3, legLFwd: -3.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 18, armLSwing: -44, elbowRBend: 20, elbowLBend: 25 }
  ]
};
var HIT_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "hit",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 120,
  loop: false,
  weaponSocket: "weapon_float",
  preserveAirLift: false,
  frames: [
    { bob: -1.2, leanDeg: -15, legRFwd: -5.2, legLFwd: 4.6, footRLift: 0, footLLift: 2, toeRPitch: 0, toeLPitch: -18, armRSwing: 48, armLSwing: 38, elbowRBend: 36, elbowLBend: 30 },
    { bob: -2.6, leanDeg: -10, legRFwd: -4, legLFwd: 3.8, footRLift: 0, footLLift: 1.4, toeRPitch: 0, toeLPitch: -22, armRSwing: 76, armLSwing: 66, elbowRBend: 94, elbowLBend: 98 },
    { bob: -1.8, leanDeg: -5, legRFwd: -6.4, legLFwd: 5.6, footRLift: 1.8, footLLift: 0, toeRPitch: -30, toeLPitch: 8, armRSwing: 54, armLSwing: 40, elbowRBend: 70, elbowLBend: 74 },
    { bob: -0.6, leanDeg: 1.5, legRFwd: -2, legLFwd: 2.2, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -16, armLSwing: 22, elbowRBend: 22, elbowLBend: 20 }
  ]
};
var CAST_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "cast",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 170,
  loop: false,
  weaponSocket: "weapon_float",
  preserveAirLift: true,
  taxonomy: {
    category: "combat",
    vfxRefs: [
      { vfxId: "vfx_cast_charge", layer: "back", triggerFrame: 0, endFrame: 1, anchor: "weapon_float", offset: { x: -2, y: 0 } },
      { vfxId: "vfx_cast_burst", layer: "front", triggerFrame: 2, endFrame: 3, anchor: "weapon_float", offset: { x: -6, y: 0 } }
    ]
  },
  frames: [
    { bob: 0, airLift: 0, leanDeg: -2, legRFwd: -0.6, legLFwd: 0.6, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 28, armLSwing: 32, elbowRBend: 65, elbowLBend: 65 },
    { bob: 0, airLift: 2.8, leanDeg: 0, legRFwd: -1.4, legLFwd: 1.4, footRLift: 2.2, footLLift: 2, toeRPitch: 0, toeLPitch: 0, armRSwing: -148, armLSwing: -138, elbowRBend: 18, elbowLBend: 18 },
    { bob: 0, airLift: 2.2, leanDeg: 0, legRFwd: -1.2, legLFwd: 1.2, footRLift: 2, footLLift: 1.8, toeRPitch: 0, toeLPitch: 0, armRSwing: 86, armLSwing: 84, elbowRBend: 4, elbowLBend: 4 },
    { bob: -0.4, airLift: 0, leanDeg: 0, legRFwd: -0.6, legLFwd: 0.6, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 16, armLSwing: 18, elbowRBend: 20, elbowLBend: 20 }
  ]
};
var WALK_EXHAUSTED_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "walk_exhausted",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 240,
  loop: true,
  weaponSocket: "weapon_float",
  preserveAirLift: false,
  taxonomy: {
    canonicalId: "walk_exhausted",
    category: "locomotion",
    weaponClass: "any",
    styleVariant: "default",
    aliases: ["walk_exhausted"],
    vfxRefs: [
      { vfxId: "vfx_exhaust_sweat", layer: "front", triggerFrame: 1, endFrame: 3, anchor: "head_top", offset: { x: 12, y: 10 } }
    ]
  },
  frames: [
    { bob: 1.2, leanDeg: 8, legRFwd: -2, legLFwd: 2.2, footRLift: 0, footLLift: 1.8, toeRPitch: 0, toeLPitch: -14, armRSwing: -18, armLSwing: 22, elbowRBend: 26, elbowLBend: 30 },
    { bob: 0.2, leanDeg: 10, legRFwd: -4.2, legLFwd: 4, footRLift: 1.2, footLLift: 0, toeRPitch: -18, toeLPitch: 2, armRSwing: 12, armLSwing: -10, elbowRBend: 34, elbowLBend: 24 },
    { bob: 1, leanDeg: 9, legRFwd: 1.6, legLFwd: -1.8, footRLift: 1.4, footLLift: 0, toeRPitch: -8, toeLPitch: 0, armRSwing: -16, armLSwing: 20, elbowRBend: 28, elbowLBend: 32 },
    { bob: 0, leanDeg: 11, legRFwd: 4, legLFwd: -4.4, footRLift: 0, footLLift: 2, toeRPitch: 2, toeLPitch: -16, armRSwing: 10, armLSwing: -8, elbowRBend: 36, elbowLBend: 26 }
  ]
};
var SKID_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "skid",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 140,
  loop: false,
  weaponSocket: "weapon_float",
  preserveAirLift: false,
  taxonomy: {
    canonicalId: "skid",
    category: "locomotion",
    weaponClass: "any",
    styleVariant: "default",
    aliases: ["skid"],
    vfxRefs: [
      { vfxId: "vfx_skid_dust", layer: "back", triggerFrame: 0, endFrame: 2, anchor: { x: 24, y: 54 }, offset: { x: 0, y: 0 } }
    ]
  },
  frames: [
    { bob: -2, leanDeg: -16, legRFwd: 7.8, legLFwd: -5.6, footRLift: 0, footLLift: 1.8, toeRPitch: -18, toeLPitch: 8, armRSwing: 64, armLSwing: 78, elbowRBend: 30, elbowLBend: 38 },
    { bob: -3, leanDeg: -20, legRFwd: 10, legLFwd: -7, footRLift: 0, footLLift: 2.6, toeRPitch: -24, toeLPitch: 12, armRSwing: 76, armLSwing: 88, elbowRBend: 24, elbowLBend: 32 },
    { bob: -2.4, leanDeg: -14, legRFwd: 8.8, legLFwd: -6.2, footRLift: 0, footLLift: 1.4, toeRPitch: -16, toeLPitch: 6, armRSwing: 58, armLSwing: 72, elbowRBend: 34, elbowLBend: 42 },
    { bob: -0.8, leanDeg: -4, legRFwd: 5.2, legLFwd: -3.6, footRLift: 0, footLLift: 0, toeRPitch: -6, toeLPitch: 0, armRSwing: 32, armLSwing: 44, elbowRBend: 26, elbowLBend: 30 }
  ]
};
var FALL_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "fall",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 150,
  loop: false,
  weaponSocket: "weapon_float",
  preserveAirLift: true,
  taxonomy: {
    canonicalId: "fall",
    category: "locomotion",
    weaponClass: "any",
    styleVariant: "default",
    aliases: ["fall"]
  },
  frames: [
    { bob: -5, airLift: 7.2, leanDeg: 55, legRFwd: 8, legLFwd: 6, footRLift: 8, footLLift: 7, toeRPitch: -50, toeLPitch: -45, armRSwing: -78, armLSwing: 84, elbowRBend: 28, elbowLBend: 34 },
    { bob: -2.6, airLift: 5.2, leanDeg: 40, legRFwd: 9, legLFwd: 7, footRLift: 7, footLLift: 6, toeRPitch: -46, toeLPitch: -40, armRSwing: -68, armLSwing: 74, elbowRBend: 34, elbowLBend: 40 },
    { bob: -0.2, airLift: 3.2, leanDeg: 25, legRFwd: 7, legLFwd: 5, footRLift: 5, footLLift: 4, toeRPitch: -38, toeLPitch: -32, armRSwing: -48, armLSwing: 54, elbowRBend: 42, elbowLBend: 48 },
    { bob: 1.2, airLift: 0, leanDeg: 10, legRFwd: -4, legLFwd: 4, footRLift: 0, footLLift: 0, toeRPitch: -20, toeLPitch: -8, armRSwing: 30, armLSwing: 40, elbowRBend: 48, elbowLBend: 54 }
  ]
};
var ROLL_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "roll",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 130,
  loop: false,
  weaponSocket: "weapon_float",
  preserveAirLift: true,
  taxonomy: {
    canonicalId: "roll",
    category: "locomotion",
    weaponClass: "any",
    styleVariant: "default",
    aliases: ["roll"],
    vfxRefs: [
      { vfxId: "vfx_roll_ball", layer: "back", triggerFrame: 0, endFrame: 3, anchor: { x: 32, y: 46 }, offset: { x: 0, y: 0 } }
    ]
  },
  frames: [
    { bob: 4, airLift: 0, leanDeg: -120, legRFwd: 6, legLFwd: 4, footRLift: 17, footLLift: 16, toeRPitch: -78, toeLPitch: -72, armRSwing: -80, armLSwing: -70, elbowRBend: 120, elbowLBend: 125, bodyYawDeg: 8, headFollow: { base: 0.35, slope: 6e-3, cap: 0.9 } },
    { bob: -10, airLift: 0, leanDeg: -45, legRFwd: 8, legLFwd: 6, footRLift: 19, footLLift: 18, toeRPitch: -85, toeLPitch: -78, armRSwing: -90, armLSwing: -80, elbowRBend: 125, elbowLBend: 130, bodyYawDeg: 8, headFollow: { base: 0.35, slope: 6e-3, cap: 0.9 } },
    { bob: 0, airLift: 19, leanDeg: 135, legRFwd: 7, legLFwd: 5, footRLift: 18, footLLift: 17, toeRPitch: -82, toeLPitch: -75, armRSwing: -95, armLSwing: -85, elbowRBend: 130, elbowLBend: 135, bodyYawDeg: 8, headFollow: { base: 0.35, slope: 6e-3, cap: 0.9 } },
    { bob: -6, airLift: 0, leanDeg: 60, legRFwd: 5, legLFwd: 3, footRLift: 16, footLLift: 15, toeRPitch: -72, toeLPitch: -65, armRSwing: -80, armLSwing: -70, elbowRBend: 120, elbowLBend: 125, bodyYawDeg: 8, headFollow: { base: 0.35, slope: 6e-3, cap: 0.9 } }
  ]
};
var GUARD_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "guard",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 220,
  loop: true,
  weaponSocket: "weapon_float",
  preserveAirLift: false,
  taxonomy: {
    canonicalId: "guard",
    category: "defense",
    weaponClass: "any",
    styleVariant: "default",
    aliases: ["guard"]
  },
  frames: [
    { bob: -1.4, leanDeg: -4, legRFwd: -4.2, legLFwd: 4.8, footRLift: 0, footLLift: 0, toeRPitch: -4, toeLPitch: 4, armRSwing: 62, armLSwing: 48, elbowRBend: 82, elbowLBend: 92 },
    { bob: -1.8, leanDeg: -6, legRFwd: -4.8, legLFwd: 5.2, footRLift: 0, footLLift: 0, toeRPitch: -6, toeLPitch: 6, armRSwing: 70, armLSwing: 54, elbowRBend: 88, elbowLBend: 98 },
    { bob: -1.6, leanDeg: -5, legRFwd: -4.6, legLFwd: 5, footRLift: 0, footLLift: 0, toeRPitch: -5, toeLPitch: 5, armRSwing: 66, armLSwing: 50, elbowRBend: 86, elbowLBend: 96 },
    { bob: -1.4, leanDeg: -4, legRFwd: -4.2, legLFwd: 4.8, footRLift: 0, footLLift: 0, toeRPitch: -4, toeLPitch: 4, armRSwing: 62, armLSwing: 48, elbowRBend: 82, elbowLBend: 92 }
  ]
};
var PARRY_RECOIL_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "parry_recoil",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 110,
  loop: false,
  weaponSocket: "weapon_float",
  preserveAirLift: false,
  taxonomy: {
    canonicalId: "parry_recoil",
    category: "defense",
    weaponClass: "any",
    styleVariant: "default",
    aliases: ["parry_recoil"]
  },
  frames: [
    { bob: -1.6, leanDeg: 4, legRFwd: -4, legLFwd: 4.6, footRLift: 0, footLLift: 0, toeRPitch: -4, toeLPitch: 4, armRSwing: 84, armLSwing: 62, elbowRBend: 54, elbowLBend: 76 },
    { bob: -3, leanDeg: -18, legRFwd: -6.4, legLFwd: 5.2, footRLift: 0, footLLift: 2.4, toeRPitch: -12, toeLPitch: -24, armRSwing: 34, armLSwing: 86, elbowRBend: 88, elbowLBend: 64 },
    { bob: -2.2, leanDeg: -10, legRFwd: -5.6, legLFwd: 4.8, footRLift: 1.6, footLLift: 0, toeRPitch: -28, toeLPitch: 6, armRSwing: 48, armLSwing: 72, elbowRBend: 72, elbowLBend: 82 },
    { bob: -0.8, leanDeg: 2, legRFwd: -3, legLFwd: 3.4, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 24, armLSwing: 36, elbowRBend: 42, elbowLBend: 48 }
  ]
};
var DEATH_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "death",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 180,
  loop: false,
  weaponSocket: "weapon_float",
  preserveAirLift: false,
  taxonomy: {
    canonicalId: "death",
    category: "reaction",
    weaponClass: "any",
    styleVariant: "default",
    aliases: ["death"]
  },
  frames: [
    { bob: -1, leanDeg: -12, legRFwd: -4.8, legLFwd: 4.2, footRLift: 0, footLLift: 1.2, toeRPitch: -8, toeLPitch: 4, armRSwing: 42, armLSwing: 58, elbowRBend: 38, elbowLBend: 46 },
    { bob: -4, leanDeg: 34, legRFwd: -7, legLFwd: 6.4, footRLift: 1.8, footLLift: 3, toeRPitch: -24, toeLPitch: 12, armRSwing: 66, armLSwing: 82, elbowRBend: 52, elbowLBend: 58 },
    { bob: -8, leanDeg: 72, legRFwd: -9, legLFwd: 8, footRLift: 2.8, footLLift: 4.2, toeRPitch: -36, toeLPitch: 20, armRSwing: 88, armLSwing: 104, elbowRBend: 64, elbowLBend: 70 },
    { bob: -10, leanDeg: 88, legRFwd: -10, legLFwd: 9, footRLift: 1, footLLift: 2.2, toeRPitch: -12, toeLPitch: 6, armRSwing: 96, armLSwing: 112, elbowRBend: 72, elbowLBend: 76, bodyYawDeg: 40 }
  ]
};
var ATTACK_UNARMED_ACTION = {
  schemaVersion: "pxs-action/1",
  id: "attack_unarmed",
  profile: "side_chibi_64",
  direction: "R",
  frameDurationMs: 103,
  loop: true,
  weaponSocket: "weapon_float",
  preserveAirLift: false,
  taxonomy: {
    canonicalId: "attack_unarmed",
    category: "combat",
    weaponClass: "unarmed",
    styleVariant: "default",
    aliases: ["attack_unarmed"],
    vfxRefs: [
      { vfxId: "vfx_punch_burst", layer: "front", triggerFrame: 1, endFrame: 2, anchor: "hand_R", offset: { x: 12, y: 0 } }
    ]
  },
  frames: [
    { bob: -1.2, leanDeg: -5, legRFwd: -2, legLFwd: 2.4, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: -46, armLSwing: 30, elbowRBend: 66, elbowLBend: 40 },
    { bob: -1.6, leanDeg: 12, legRFwd: 3.6, legLFwd: -4, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 86, armLSwing: -34, elbowRBend: 6, elbowLBend: 34 },
    { bob: -1.2, leanDeg: 8, legRFwd: 2.4, legLFwd: -2.8, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 66, armLSwing: -24, elbowRBend: 22, elbowLBend: 30 },
    { bob: -0.6, leanDeg: 1, legRFwd: 0.4, legLFwd: -0.6, footRLift: 0, footLLift: 0, toeRPitch: 0, toeLPitch: 0, armRSwing: 20, armLSwing: 18, elbowRBend: 42, elbowLBend: 30 }
  ]
};
var SIDE_CHIBI_64_ACTION_PRESETS = {
  idle: IDLE_ACTION,
  walk: WALK_ACTION,
  run: RUN_ACTION,
  walk_exhausted: WALK_EXHAUSTED_ACTION,
  skid: SKID_ACTION,
  jump: JUMP_ACTION,
  fall: FALL_ACTION,
  roll: ROLL_ACTION,
  guard: GUARD_ACTION,
  parry_recoil: PARRY_RECOIL_ACTION,
  hit: HIT_ACTION,
  death: DEATH_ACTION,
  attack_unarmed: ATTACK_UNARMED_ACTION,
  cast: CAST_ACTION,
  attack: ATTACK_ACTION
};

// packages/pipeline/src/mannequin-assets.ts
import { dirname as dirname2, join as join2 } from "node:path";
var MANNEQUIN_PROBE = join2("side_chibi_64", "side2", "idle.png");
var HEROIC_2X4_GEOMETRY = {
  grid: HEROIC_128_2X4_SLOTS.grid,
  centers: HEROIC_128_2X4_SLOTS.centers,
  rowBaseY: HEROIC_128_2X4_SLOTS.rowBaseY,
  scale: 10
};

// packages/runtime/src/rig-codec.ts
var B64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var B64_DECODE = new Int16Array(128).fill(-1);
for (let i = 0; i < B64_ALPHABET.length; i++) B64_DECODE[B64_ALPHABET.charCodeAt(i)] = i;
function encodeBase64(bytes) {
  const n = bytes.length;
  const parts = [];
  for (let i = 0; i < n; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < n;
    const hasB2 = i + 2 < n;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;
    parts.push(
      B64_ALPHABET[b0 >> 2] + B64_ALPHABET[(b0 & 3) << 4 | b1 >> 4] + (hasB1 ? B64_ALPHABET[(b1 & 15) << 2 | b2 >> 6] : "=") + (hasB2 ? B64_ALPHABET[b2 & 63] : "=")
    );
  }
  return parts.join("");
}
function assertCodec(codec) {
  if (codec !== "raw-b64/1" && codec !== "rle-b64/1") {
    throw new Error(`unsupported rig indices codec "${String(codec)}" (expected raw-b64/1 or rle-b64/1)`);
  }
}
function encodeRigIndices(indices, codec = "raw-b64/1") {
  assertCodec(codec);
  if (codec === "raw-b64/1") {
    return { codec, data: encodeBase64(indices) };
  }
  const pairs = [];
  let i = 0;
  while (i < indices.length) {
    const value = indices[i];
    let run = 1;
    while (i + run < indices.length && indices[i + run] === value && run < 255) run++;
    pairs.push(run, value);
    i += run;
  }
  return { codec, data: encodeBase64(Uint8Array.from(pairs)) };
}

// packages/runtime/src/action-taxonomy.ts
var SOCIAL_TAXONOMY = {
  greet: [
    { id: "bow", aliases: ["uni_bow_greet"] },
    { id: "wave", aliases: ["uni_wave_beckon"] },
    { id: "chat", aliases: ["uni_chat"] },
    { id: "argue", aliases: ["uni_argue"] }
  ],
  expression: [
    { id: "happy", aliases: ["uni_happy"] },
    { id: "clap", aliases: ["uni_clap_cheer"] },
    { id: "sad", aliases: ["uni_sad_sigh"] },
    { id: "surprised", aliases: ["uni_surprised"] }
  ],
  activity: [
    { id: "eat", aliases: ["uni_eat_bowl"] },
    { id: "snack", aliases: ["uni_snack"] },
    { id: "toast", aliases: ["uni_toast_tea"] }
  ],
  rest: [
    { id: "stretch", aliases: ["uni_stretch_yawn"] },
    { id: "nap", aliases: ["uni_nap_desk"] },
    { id: "sleep", aliases: ["uni_sleep_bed"] }
  ]
};
var SOCIAL_GROUP_BY_ID = Object.fromEntries(
  Object.keys(SOCIAL_TAXONOMY).flatMap(
    (socialGroup) => SOCIAL_TAXONOMY[socialGroup].map(({ id }) => [id, socialGroup])
  )
);
var LEGACY_ACTION_ALIASES = {
  idle: "idle",
  walk: "walk",
  run: "run",
  walk_exhausted: "walk_exhausted",
  skid: "skid",
  jump: "jump",
  fall: "fall",
  roll: "roll",
  guard: "guard",
  parry_recoil: "parry_recoil",
  hit: "hit",
  death: "death",
  attack: "attack",
  attack_unarmed: "attack_unarmed",
  attack_sword_1: "attack_sword_1",
  attack_sword_2: "attack_sword_2",
  attack_sword_3: "attack_sword_3",
  attack_heavy: "attack_heavy",
  attack_heavy_1: "attack_heavy_1",
  attack_heavy_2: "attack_heavy_2",
  attack_heavy_spin: "attack_heavy_spin",
  attack_bow: "attack_bow",
  attack_bow_1: "attack_bow_1",
  attack_bow_2: "attack_bow_2",
  attack_bow_3: "attack_bow_3",
  attack_staff: "attack_staff",
  attack_polearm: "attack_polearm",
  attack_dual: "attack_dual",
  attack_vera_lantern: "lantern_swing",
  attack_vera_rapier: "rapier_thrust",
  attack_vera_scythe: "scythe_cleave",
  attack_vera_whip: "whip_arc",
  idle_stk: "idle",
  walk_stk: "walk",
  attack_stk: "attack",
  ...Object.fromEntries(
    Object.keys(SOCIAL_TAXONOMY).flatMap(
      (socialGroup) => SOCIAL_TAXONOMY[socialGroup].flatMap(
        ({ id, aliases }) => aliases.map((alias) => [alias, id])
      )
    )
  )
};
var COMBO_CHAINS = {
  sword: ["attack_sword_1", "attack_sword_2", "attack_sword_3"],
  heavy: ["attack_heavy", "attack_heavy_1", "attack_heavy_2", "attack_heavy_spin"],
  bow: ["attack_bow", "attack_bow_1", "attack_bow_2", "attack_bow_3"]
};
var COMBO_BY_ACTION = Object.fromEntries(
  Object.keys(COMBO_CHAINS).flatMap(
    (group) => COMBO_CHAINS[group].map((id, index) => {
      const next = COMBO_CHAINS[group][index + 1];
      return [id, {
        group,
        step: index + 1,
        total: COMBO_CHAINS[group].length,
        ...next === void 0 ? {} : { next }
      }];
    })
  )
);

// packages/pipeline/src/rig-slots.ts
var RIG_SLOT_IDS = ["weapon", "weapon_float", "headgear", "hair_top", "hand_R", "hand_L", "back"];
var SLOT_OVERRIDES_SCHEMA = "pxs-slot-overrides/1";
var MAX_COORD = 128;
var MAX_ANGLE = 360;
var MIN_SCALE = 0.25;
var MAX_SCALE = 4;
var ACTION_ID_RE = /^[a-zA-Z0-9_-]{1,32}$/;
var ITEM_ID_RE = /^[a-zA-Z0-9_-]{1,32}$/;
var FRAME_KEY_RE = /^(?:0|[1-9][0-9]?)$/;
var FORBIDDEN_KEYS = { ["__proto__"]: true, constructor: true, prototype: true };
function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function rejectUnknownKeys(value, allowed, path, issues) {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) issues.push({ path: `${path}.${key}`, message: "unknown field" });
  }
}
function readNumber(source, key, min, max, path, issues) {
  if (!Object.hasOwn(source, key)) return void 0;
  const value = source[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    issues.push({ path: `${path}.${key}`, message: "must be a finite number" });
    return void 0;
  }
  if (value < min || value > max) {
    issues.push({ path: `${path}.${key}`, message: `must be within ${min}..${max}` });
    return void 0;
  }
  return value;
}
function readPoint(value, path, issues) {
  if (value === void 0) return void 0;
  if (!isPlainObject(value)) {
    issues.push({ path, message: "must be an object with x/y numbers" });
    return void 0;
  }
  rejectUnknownKeys(value, ["x", "y"], path, issues);
  const out = {};
  const x = readNumber(value, "x", -MAX_COORD, MAX_COORD, path, issues);
  const y = readNumber(value, "y", -MAX_COORD, MAX_COORD, path, issues);
  if (x !== void 0) out.x = x;
  if (y !== void 0) out.y = y;
  if (Object.keys(value).length === 0) issues.push({ path, message: "must not be empty" });
  return out;
}
function readLayer(value, path, issues) {
  if (value === void 0) return void 0;
  if (value !== "back" && value !== "front") {
    issues.push({ path, message: 'must be "back" or "front"' });
    return void 0;
  }
  return value;
}
function readHairMode(value, path, issues) {
  if (value === void 0) return void 0;
  if (typeof value !== "string" || !HAIR_OCCLUSION_MODES.includes(value)) {
    issues.push({ path, message: 'must be "helmet", "hat", or "accessory"' });
    return void 0;
  }
  return value;
}
function readCarryMode(value, path, issues) {
  if (value === void 0) return void 0;
  if (typeof value !== "string" || !WEAPON_CARRY_MODES.includes(value)) {
    issues.push({ path, message: 'must be "float", "back", or "hand"' });
    return void 0;
  }
  return value;
}
function readAllOverride(value, path, issues, allowHairFields) {
  if (value === void 0) return void 0;
  if (!isPlainObject(value)) {
    issues.push({ path, message: "must be an object" });
    return void 0;
  }
  const allowed = allowHairFields ? ["offset", "anchor", "rotationDeg", "layer", "scale", "hairMode", "hidesHairTop", "carryMode"] : ["offset", "anchor", "rotationDeg", "layer", "scale"];
  rejectUnknownKeys(value, allowed, path, issues);
  const out = {};
  const offset = readPoint(value.offset, `${path}.offset`, issues);
  if (offset !== void 0) out.offset = offset;
  const anchor = readPoint(value.anchor, `${path}.anchor`, issues);
  if (anchor !== void 0) out.anchor = anchor;
  const rotationDeg = readNumber(value, "rotationDeg", -MAX_ANGLE, MAX_ANGLE, path, issues);
  if (rotationDeg !== void 0) out.rotationDeg = rotationDeg;
  const layer = readLayer(value.layer, `${path}.layer`, issues);
  if (layer !== void 0) out.layer = layer;
  const scale = readNumber(value, "scale", MIN_SCALE, MAX_SCALE, path, issues);
  if (scale !== void 0) out.scale = scale;
  if (allowHairFields) {
    const hairMode = readHairMode(value.hairMode, `${path}.hairMode`, issues);
    if (hairMode !== void 0) out.hairMode = hairMode;
    if (Object.hasOwn(value, "hidesHairTop")) {
      if (typeof value.hidesHairTop !== "boolean") issues.push({ path: `${path}.hidesHairTop`, message: "must be a boolean" });
      else out.hidesHairTop = value.hidesHairTop;
    }
    const carryMode = readCarryMode(value.carryMode, `${path}.carryMode`, issues);
    if (carryMode !== void 0) out.carryMode = carryMode;
  }
  return out;
}
function readFiniteNumber(source, key, path, issues) {
  if (!Object.hasOwn(source, key)) {
    issues.push({ path: `${path}.${key}`, message: "must be a finite number" });
    return void 0;
  }
  const value = source[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    issues.push({ path: `${path}.${key}`, message: "must be a finite number" });
    return void 0;
  }
  return value;
}
function readVfxPoint(value, path, issues) {
  if (!isPlainObject(value)) {
    issues.push({ path, message: "must be an object with finite x/y numbers" });
    return void 0;
  }
  rejectUnknownKeys(value, ["x", "y"], path, issues);
  const x = readFiniteNumber(value, "x", path, issues);
  const y = readFiniteNumber(value, "y", path, issues);
  return x !== void 0 && y !== void 0 ? { x, y } : void 0;
}
function readVfxRef(value, path, issues) {
  if (!isPlainObject(value)) {
    issues.push({ path, message: "must be an object" });
    return void 0;
  }
  rejectUnknownKeys(value, ["vfxId", "layer", "triggerFrame", "endFrame", "offset", "anchor"], path, issues);
  const vfxId = typeof value.vfxId === "string" && value.vfxId.length > 0 ? value.vfxId : void 0;
  if (vfxId === void 0) issues.push({ path: `${path}.vfxId`, message: "must be a non-empty string" });
  const layer = value.layer === "back" || value.layer === "front" ? value.layer : void 0;
  if (layer === void 0) issues.push({ path: `${path}.layer`, message: 'must be "back" or "front"' });
  const triggerFrame = typeof value.triggerFrame === "number" && Number.isInteger(value.triggerFrame) && value.triggerFrame >= 0 ? value.triggerFrame : void 0;
  if (triggerFrame === void 0) issues.push({ path: `${path}.triggerFrame`, message: "must be a non-negative integer" });
  let endFrame;
  if (value.endFrame !== void 0) {
    if (typeof value.endFrame !== "number" || !Number.isInteger(value.endFrame) || value.endFrame < 0 || triggerFrame !== void 0 && value.endFrame < triggerFrame) {
      issues.push({ path: `${path}.endFrame`, message: "must be an integer greater than or equal to triggerFrame" });
    } else {
      endFrame = value.endFrame;
    }
  }
  const offset = value.offset === void 0 ? void 0 : readVfxPoint(value.offset, `${path}.offset`, issues);
  let anchor;
  if (value.anchor !== void 0) {
    if (typeof value.anchor === "string") {
      if (value.anchor.length > 0) {
        anchor = value.anchor;
      } else {
        issues.push({ path: `${path}.anchor`, message: "must be a non-empty string or an object with finite x/y numbers" });
      }
    } else {
      anchor = readVfxPoint(value.anchor, `${path}.anchor`, issues);
    }
  }
  if (vfxId === void 0 || layer === void 0 || triggerFrame === void 0) return void 0;
  return {
    vfxId,
    layer,
    triggerFrame,
    ...endFrame === void 0 ? {} : { endFrame },
    ...offset === void 0 ? {} : { offset },
    ...anchor === void 0 ? {} : { anchor }
  };
}
function readVfxOverrides(value, path, options, issues) {
  if (!isPlainObject(value)) {
    issues.push({ path, message: "must be an object keyed by action id" });
    return void 0;
  }
  const out = {};
  for (const [actionId, rawRefs] of Object.entries(value)) {
    const actionPath = `${path}.${actionId}`;
    if (Object.hasOwn(FORBIDDEN_KEYS, actionId) || !ACTION_ID_RE.test(actionId)) {
      issues.push({ path: actionPath, message: "invalid action id" });
      continue;
    }
    if (options.actionIds !== void 0 && !options.actionIds.includes(actionId)) {
      issues.push({ path: actionPath, message: "unknown action id" });
      continue;
    }
    if (!Array.isArray(rawRefs)) {
      issues.push({ path: actionPath, message: "must be an array of VFX refs" });
      continue;
    }
    const refs = [];
    rawRefs.forEach((rawRef, index) => {
      const ref = readVfxRef(rawRef, `${actionPath}.${index}`, issues);
      if (ref !== void 0) refs.push(ref);
    });
    out[actionId] = refs;
  }
  return out;
}
function readFrameOverride(value, path, issues) {
  if (!isPlainObject(value)) {
    issues.push({ path, message: "must be an object" });
    return void 0;
  }
  rejectUnknownKeys(value, ["dx", "dy", "angleDeg", "layer"], path, issues);
  const out = {};
  const dx = readNumber(value, "dx", -MAX_COORD, MAX_COORD, path, issues);
  if (dx !== void 0) out.dx = dx;
  const dy = readNumber(value, "dy", -MAX_COORD, MAX_COORD, path, issues);
  if (dy !== void 0) out.dy = dy;
  const angleDeg = readNumber(value, "angleDeg", -MAX_ANGLE, MAX_ANGLE, path, issues);
  if (angleDeg !== void 0) out.angleDeg = angleDeg;
  const layer = readLayer(value.layer, `${path}.layer`, issues);
  if (layer !== void 0) out.layer = layer;
  return out;
}
function readOverride(value, path, options, issues, allowHidesHairTop) {
  if (!isPlainObject(value)) {
    issues.push({ path, message: "must be an object" });
    return void 0;
  }
  rejectUnknownKeys(value, ["all", "frames"], path, issues);
  const out = {};
  const all = readAllOverride(value.all, `${path}.all`, issues, allowHidesHairTop);
  if (all !== void 0) out.all = all;
  if (value.frames !== void 0) {
    if (!isPlainObject(value.frames)) {
      issues.push({ path: `${path}.frames`, message: "must be an object keyed by action id" });
    } else {
      const frames = {};
      for (const [actionId, actionFrames] of Object.entries(value.frames)) {
        const actionPath = `${path}.frames.${actionId}`;
        if (Object.hasOwn(FORBIDDEN_KEYS, actionId) || !ACTION_ID_RE.test(actionId)) {
          issues.push({ path: actionPath, message: "invalid action id" });
          continue;
        }
        if (options.actionIds !== void 0 && !options.actionIds.includes(actionId)) {
          issues.push({ path: actionPath, message: "unknown action id" });
          continue;
        }
        if (!isPlainObject(actionFrames)) {
          issues.push({ path: actionPath, message: "must be an object keyed by frame index" });
          continue;
        }
        const perFrame = {};
        for (const [frameKey, rawFrame] of Object.entries(actionFrames)) {
          const framePath = `${actionPath}.${frameKey}`;
          if (!FRAME_KEY_RE.test(frameKey) || Number(frameKey) > 63) {
            issues.push({ path: framePath, message: "invalid frame index" });
            continue;
          }
          const frame = readFrameOverride(rawFrame, framePath, issues);
          if (frame !== void 0) perFrame[frameKey] = frame;
        }
        if (Object.keys(perFrame).length > 0) frames[actionId] = perFrame;
      }
      if (Object.keys(frames).length > 0) out.frames = frames;
    }
  }
  return out;
}
function validateSlotOverrides(raw, options = {}) {
  const issues = [];
  if (!isPlainObject(raw)) {
    throw Object.assign(new Error("slot overrides must be a JSON object"), { code: "SLOTS_INVALID", issues: [{ path: "$", message: "must be an object" }] });
  }
  rejectUnknownKeys(raw, ["schemaVersion", "slots", "items", "vfx"], "$", issues);
  if (raw.schemaVersion !== SLOT_OVERRIDES_SCHEMA) {
    issues.push({ path: "$.schemaVersion", message: `must equal "${SLOT_OVERRIDES_SCHEMA}"` });
  }
  const slotsOut = {};
  if (raw.slots !== void 0) {
    if (!isPlainObject(raw.slots)) {
      issues.push({ path: "$.slots", message: "must be an object" });
    } else {
      for (const [slotId, slotValue] of Object.entries(raw.slots)) {
        if (!RIG_SLOT_IDS.includes(slotId)) {
          issues.push({ path: `$.slots.${slotId}`, message: `unknown slot id (expected ${RIG_SLOT_IDS.join("/")})` });
          continue;
        }
        const slot = readOverride(slotValue, `$.slots.${slotId}`, options, issues, false);
        if (slot !== void 0 && (slot.all !== void 0 || slot.frames !== void 0)) {
          slotsOut[slotId] = slot;
        }
      }
    }
  }
  const itemsOut = {};
  if (raw.items !== void 0) {
    if (!isPlainObject(raw.items)) {
      issues.push({ path: "$.items", message: "must be an object keyed by item id" });
    } else {
      for (const [itemId, itemValue] of Object.entries(raw.items)) {
        const itemPath = `$.items.${itemId}`;
        if (Object.hasOwn(FORBIDDEN_KEYS, itemId) || !ITEM_ID_RE.test(itemId)) {
          issues.push({ path: itemPath, message: "invalid item id" });
          continue;
        }
        if (options.itemIds !== void 0 && !options.itemIds.includes(itemId)) {
          issues.push({ path: itemPath, message: "unknown item id" });
          continue;
        }
        const item = readOverride(itemValue, itemPath, options, issues, true);
        if (item !== void 0 && (item.all !== void 0 || item.frames !== void 0)) {
          itemsOut[itemId] = item;
        }
      }
    }
  }
  const vfxOut = raw.vfx === void 0 ? void 0 : readVfxOverrides(raw.vfx, "$.vfx", options, issues);
  if (issues.length > 0) {
    throw Object.assign(new Error(`invalid slot overrides (${issues.length} issue${issues.length === 1 ? "" : "s"})`), { code: "SLOTS_INVALID", issues });
  }
  return {
    schemaVersion: SLOT_OVERRIDES_SCHEMA,
    slots: slotsOut,
    ...Object.keys(itemsOut).length > 0 ? { items: itemsOut } : {},
    ...vfxOut !== void 0 && Object.keys(vfxOut).length > 0 ? { vfx: vfxOut } : {}
  };
}

// packages/pipeline/src/rig-pipeline.ts
function serializeIndexed(sprite, luts, codec = "rle-b64/1") {
  const palette = sprite.palette.map((entry) => entry.rgb);
  const indexedLike = {
    width: sprite.width,
    height: sprite.height,
    indices: sprite.indices,
    transparentIndex: sprite.transparentIndex,
    palette: sprite.palette.map((entry, index) => ({
      index,
      rgb: entry.rgb,
      hex: "#000000",
      group: entry.group,
      count: 0
    })),
    groups: { hair: [], skin: [], outfit: [], accent: [], outline: [] },
    telemetry: { colors: palette.length, mse: 0, maxError: 0, opaquePixels: 0 }
  };
  for (const entry of indexedLike.palette) indexedLike.groups[entry.group].push(entry.index);
  return {
    width: sprite.width,
    height: sprite.height,
    transparentIndex: sprite.transparentIndex,
    indices: encodeRigIndices(sprite.indices, codec).data,
    codec,
    palette,
    groups: sprite.palette.map((entry) => entry.group),
    luts: luts ?? buildPaletteLuts(indexedLike)
  };
}

// packages/pipeline/src/rig-export.ts
var UTF8 = new TextEncoder();

// packages/pipeline/src/modular/assets.ts
import { existsSync, readdirSync, readFileSync as readFileSync2 } from "node:fs";
import { dirname as dirname3, join as join3, resolve } from "node:path";
function readJsonDir(dirPath) {
  const out = {};
  if (!existsSync(dirPath)) return out;
  const entries = readdirSync(dirPath, { withFileTypes: true }).sort(
    (a, b) => a.name.localeCompare(b.name)
  );
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
    const full = join3(dirPath, entry.name);
    const parsed = JSON.parse(readFileSync2(full, "utf8"));
    if (parsed && typeof parsed.id === "string" && parsed.id.length > 0) {
      out[parsed.id] = parsed;
    }
  }
  return out;
}
function loadModularAssetDir(assetsDir) {
  const root = resolve(assetsDir);
  return {
    palettes: readJsonDir(join3(root, "palettes")),
    animations: readJsonDir(join3(root, "animations")),
    recipes: readJsonDir(join3(root, "recipes")),
    parts: {
      ...readJsonDir(join3(root, "parts", "body")),
      ...readJsonDir(join3(root, "parts", "equipment")),
      ...readJsonDir(join3(root, "parts", "vfx"))
    }
  };
}

// packages/pipeline/src/modular/renderer.ts
function clampByte(v) {
  const n = Math.round(v);
  return n < 0 ? 0 : n > 255 ? 255 : n;
}
function mixRgba(a, b, t) {
  return [
    clampByte(a[0] + (b[0] - a[0]) * t),
    clampByte(a[1] + (b[1] - a[1]) * t),
    clampByte(a[2] + (b[2] - a[2]) * t),
    a[3]
  ];
}
function resolveColorRamp(ramp, ink = [34, 28, 44, 255]) {
  const deep = ramp.deep ?? [
    clampByte(ramp.dark[0] * 0.72 + ink[0] * 0.2),
    clampByte(ramp.dark[1] * 0.68 + ink[1] * 0.22),
    clampByte(ramp.dark[2] * 0.74 + ink[2] * 0.24),
    ramp.dark[3]
  ];
  const outline = ramp.outline ?? mixRgba(deep, ink, 0.56);
  const highlight = ramp.highlight ?? [
    clampByte(ramp.light[0] + (255 - ramp.light[0]) * 0.42),
    clampByte(ramp.light[1] + (250 - ramp.light[1]) * 0.36),
    clampByte(ramp.light[2] + (222 - ramp.light[2]) * 0.24),
    ramp.light[3]
  ];
  return {
    outline,
    deep,
    dark: ramp.dark,
    mid: ramp.mid,
    light: ramp.light,
    highlight
  };
}
function resolvePixelTokenRgba(palette, token) {
  if (token.rgba) return token.rgba;
  if (token.kind === "ink") return palette.ink;
  const ramp = palette.slots[token.slot] ?? palette.slots.armor ?? Object.values(palette.slots)[0];
  if (!ramp) return [255, 0, 255, 255];
  if (token.shade === 1) return ramp.dark;
  if (token.shade === 2) return ramp.mid;
  if (token.shade === 3) return ramp.light;
  const resolved = resolveColorRamp(ramp, palette.ink);
  if (token.shade === 0) return resolved.outline;
  if (token.shade === 4) return resolved.highlight;
  return resolved.deep;
}
function resolveSelOutColor(palette, slot) {
  const ramp = palette.slots[slot];
  if (!ramp) return palette.ink;
  return resolveColorRamp(ramp, palette.ink).outline;
}
var PRIMARY_SLOT = {
  body_head: "skin",
  body_torso: "undercloth",
  body_bust: "skin",
  body_arms: "skin",
  body_legs: "skin",
  equip_hair: "hair",
  equip_helmet: "armor",
  equip_chest: "armor",
  equip_arms_gear: "armor",
  equip_legs_gear: "boots",
  equip_cape: "cloth",
  equip_weapon: "metal",
  equip_offhand: "wood",
  vfx: "vfx"
};
var SECONDARY_SLOT = {
  body_head: "hair",
  body_torso: "undercloth",
  body_bust: "skin",
  body_arms: "undercloth",
  body_legs: "undercloth",
  equip_hair: "accent",
  equip_helmet: "trim",
  equip_chest: "trim",
  equip_arms_gear: "trim",
  equip_legs_gear: "trim",
  equip_cape: "trim",
  equip_weapon: "trim",
  equip_offhand: "trim",
  vfx: "vfx"
};
function createDefaultSymbolMap(category) {
  const primary = PRIMARY_SLOT[category];
  const secondary = SECONDARY_SLOT[category];
  return {
    "#": { kind: "ink" },
    "1": { kind: "color", slot: primary, shade: 1 },
    "2": { kind: "color", slot: primary, shade: 2 },
    "3": { kind: "color", slot: primary, shade: 3 },
    a: { kind: "color", slot: secondary, shade: 1 },
    b: { kind: "color", slot: secondary, shade: 2 },
    c: { kind: "color", slot: secondary, shade: 3 },
    s: { kind: "color", slot: "skin", shade: 1 },
    S: { kind: "color", slot: "skin", shade: 2 },
    w: { kind: "color", slot: "skin", shade: 3 },
    e: { kind: "ink" },
    E: { kind: "color", slot: "accent", shade: 3 },
    f: { kind: "color", slot: "hair", shade: 1 },
    F: { kind: "color", slot: "hair", shade: 2 },
    g: { kind: "color", slot: "hair", shade: 3 },
    r: { kind: "color", slot: "accent", shade: 1 },
    R: { kind: "color", slot: "accent", shade: 2 },
    Y: { kind: "color", slot: "accent", shade: 3 },
    m: { kind: "color", slot: "metal", shade: 1 },
    M: { kind: "color", slot: "metal", shade: 2 },
    W: { kind: "color", slot: "metal", shade: 3 },
    h: { kind: "color", slot: "wood", shade: 1 },
    H: { kind: "color", slot: "wood", shade: 2 },
    K: { kind: "color", slot: "wood", shade: 3 },
    l: { kind: "color", slot: "cloth", shade: 1 },
    L: { kind: "color", slot: "cloth", shade: 2 },
    p: { kind: "color", slot: "cloth", shade: 3 },
    u: { kind: "color", slot: "undercloth", shade: 1 },
    U: { kind: "color", slot: "undercloth", shade: 2 },
    v: { kind: "color", slot: "vfx", shade: 1 },
    V: { kind: "color", slot: "vfx", shade: 2 },
    Z: { kind: "color", slot: "vfx", shade: 3 }
  };
}
function parseGrid(partId, grid, anchor, symbolMap) {
  const height = grid.length;
  const width = grid.reduce((max, row) => Math.max(max, row.length), 0);
  const pixels = new Array(width * height).fill(null);
  for (let y = 0; y < height; y++) {
    const row = grid[y] ?? "";
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === "." || ch === " ") continue;
      const mapped = symbolMap[ch];
      if (!mapped) {
        throw new Error(`Unknown pixel symbol '${ch}' in part '${partId}' at (${x}, ${y})`);
      }
      pixels[y * width + x] = mapped;
    }
  }
  return { width, height, anchor: { ...anchor }, pixels };
}
function parsePartSpec(spec) {
  const symbolMap = {
    ...createDefaultSymbolMap(spec.category),
    ...spec.symbols ?? {}
  };
  const defaultGrid = parseGrid(spec.id, spec.grid, spec.anchor, symbolMap);
  const variants = {};
  if (spec.variants) {
    for (const [variantName, def] of Object.entries(spec.variants)) {
      if (!def) continue;
      variants[variantName] = parseGrid(
        `${spec.id}:${variantName}`,
        def.grid,
        def.anchor ?? spec.anchor,
        symbolMap
      );
    }
  }
  return {
    id: spec.id,
    category: spec.category,
    role: spec.role,
    noOutline: Boolean(spec.noOutline || spec.category === "vfx"),
    hidesHair: Boolean(spec.hidesHair),
    attackOnly: Boolean(spec.attackOnly),
    defaultGrid,
    variants
  };
}
function getVariantGrid(part, variant) {
  if (variant && variant !== "default" && part.variants[variant]) {
    return part.variants[variant];
  }
  return part.defaultGrid;
}
function mergePaletteOverrides(base, overrides) {
  if (!overrides) return base;
  const entries = Object.entries(overrides).filter(([, ramp]) => Boolean(ramp));
  if (entries.length === 0) return base;
  const mergedSlots = { ...base.slots };
  for (const [slot, ramp] of entries) {
    mergedSlots[slot] = ramp;
  }
  return { ...base, slots: mergedSlots };
}
var STANDARD_LAYER_ANCHORS = {
  cape: { x: 0, y: -12 },
  legs: { x: 0, y: -5 },
  torso: { x: 0, y: -10 },
  bust: { x: 0, y: -10 },
  arms: { x: 0, y: -10 },
  head: { x: 0, y: -15 },
  offhand: { x: -6, y: -9 },
  weapon: { x: 6, y: -9 },
  vfx: { x: 6, y: -11 }
};
var LARGE_LAYER_ANCHORS = {
  cape: { x: -1, y: -22 },
  legs: { x: 0, y: -10 },
  torso: { x: 0, y: -20 },
  bust: { x: 0, y: -20 },
  arms: { x: 0, y: -20 },
  head: { x: 0, y: -29 },
  offhand: { x: -8, y: -14 },
  weapon: { x: 7, y: -13 },
  vfx: { x: 9, y: -18 }
};
function resolveRecipeLayerAnchors(recipe) {
  const base = recipe.rigProfile === "large" ? LARGE_LAYER_ANCHORS : STANDARD_LAYER_ANCHORS;
  if (!recipe.layerAnchors) return base;
  return {
    cape: recipe.layerAnchors.cape ?? base.cape,
    legs: recipe.layerAnchors.legs ?? base.legs,
    torso: recipe.layerAnchors.torso ?? base.torso,
    bust: recipe.layerAnchors.bust ?? base.bust,
    arms: recipe.layerAnchors.arms ?? base.arms,
    head: recipe.layerAnchors.head ?? base.head,
    offhand: recipe.layerAnchors.offhand ?? base.offhand,
    weapon: recipe.layerAnchors.weapon ?? base.weapon,
    vfx: recipe.layerAnchors.vfx ?? base.vfx
  };
}
var OUTLINE_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1]
];
function compositeOutlineLayer(dstRgba, w, h, tasks, palette) {
  if (tasks.length === 0) return;
  const cells = new Array(w * h).fill(null);
  for (const task of tasks) {
    const grid = getVariantGrid(task.part, task.variant);
    const baseX = Math.round(task.x) - grid.anchor.x;
    const baseY = Math.round(task.y) - grid.anchor.y;
    for (let gy = 0; gy < grid.height; gy++) {
      const dstY = baseY + gy;
      if (dstY < 0 || dstY >= h) continue;
      if (task.maxDstY !== void 0 && dstY > task.maxDstY) continue;
      for (let gx = 0; gx < grid.width; gx++) {
        const dstX = baseX + gx;
        if (dstX < 0 || dstX >= w) continue;
        const token = grid.pixels[gy * grid.width + gx];
        if (!token) continue;
        cells[dstY * w + dstX] = {
          token,
          noOutline: task.part.noOutline,
          squareBottomCorners: Boolean(task.squareBottomCorners),
          palette: task.palette ?? palette
        };
      }
    }
  }
  const outlineMask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (cells[idx]) continue;
      for (const [dx, dy] of OUTLINE_DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const neighbor = cells[ny * w + nx];
        if (neighbor && !neighbor.noOutline && neighbor.token.kind === "color") {
          outlineMask[idx] = 1;
          break;
        }
      }
    }
  }
  const cornerMask = new Uint8Array(w * h);
  for (let y = 1; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (cells[idx] || outlineMask[idx]) continue;
      if (!outlineMask[(y - 1) * w + x]) continue;
      for (const side of [-1, 1]) {
        const sx = x + side;
        if (sx < 0 || sx >= w) continue;
        const diag = cells[(y - 1) * w + sx];
        if (diag && !diag.noOutline && diag.token.kind === "color" && diag.squareBottomCorners && outlineMask[y * w + sx]) {
          cornerMask[idx] = 1;
          break;
        }
      }
    }
  }
  for (let idx = 0; idx < w * h; idx++) {
    const cell = cells[idx];
    const outOff = idx * 4;
    if (cell) {
      const [r, g, b, a] = resolvePixelTokenRgba(cell.palette, cell.token);
      dstRgba[outOff] = r;
      dstRgba[outOff + 1] = g;
      dstRgba[outOff + 2] = b;
      dstRgba[outOff + 3] = a;
    } else if (outlineMask[idx] || cornerMask[idx]) {
      dstRgba[outOff] = palette.ink[0];
      dstRgba[outOff + 1] = palette.ink[1];
      dstRgba[outOff + 2] = palette.ink[2];
      dstRgba[outOff + 3] = palette.ink[3];
    }
  }
}
function renderPoseFrame(recipe, registry, layerPoses, durationMs, options = {}, partCache = /* @__PURE__ */ new Map()) {
  const palette = registry.palettes[recipe.paletteId];
  if (!palette) {
    throw new Error(`Palette '${recipe.paletteId}' not found`);
  }
  const getPart = (partId) => {
    if (!partId) return null;
    const cached = partCache.get(partId);
    if (cached) return cached;
    const spec = registry.parts[partId];
    if (!spec) {
      throw new Error(`Part '${partId}' not found`);
    }
    const parsed = parsePartSpec(spec);
    partCache.set(partId, parsed);
    return parsed;
  };
  const originX = Math.floor(recipe.cellWidth / 2);
  const originY = recipe.groundY;
  const outlineStyle = options.outlineStyleOverride ?? recipe.outlineStyle ?? (palette.stylePreset === "sunlit_craft" ? "sel_out_unified" : "classic_ink");
  const anchors = resolveRecipeLayerAnchors(recipe);
  const motionScale = recipe.animationMotionScale ?? (recipe.rigProfile === "large" ? 1.5 : 1);
  const getLayerState = (group) => {
    const base = anchors[group];
    const t = layerPoses[group];
    return {
      x: originX + base.x + Math.round((t?.dx ?? 0) * motionScale),
      y: originY + base.y + Math.round((t?.dy ?? 0) * motionScale),
      variant: t?.variant,
      partOverride: t?.partOverride,
      hidden: Boolean(t?.hidden)
    };
  };
  const capeSt = getLayerState("cape");
  const legsSt = getLayerState("legs");
  const torsoSt = getLayerState("torso");
  const bustRaw = layerPoses.bust;
  const bustBase = anchors.bust;
  const bustSt = bustRaw ? {
    x: originX + bustBase.x + Math.round((bustRaw.dx ?? layerPoses.torso?.dx ?? 0) * motionScale),
    y: originY + bustBase.y + Math.round((bustRaw.dy ?? layerPoses.torso?.dy ?? 0) * motionScale),
    variant: bustRaw.variant,
    hidden: Boolean(bustRaw.hidden)
  } : {
    x: torsoSt.x,
    y: torsoSt.y,
    variant: torsoSt.variant,
    hidden: torsoSt.hidden
  };
  const headSt = getLayerState("head");
  const armsSt = getLayerState("arms");
  const offhandSt = getLayerState("offhand");
  const weaponSt = getLayerState("weapon");
  const vfxSt = getLayerState("vfx");
  const w = recipe.cellWidth;
  const h = recipe.cellHeight;
  const rgba = new Uint8ClampedArray(w * h * 4);
  const slotPalettes = /* @__PURE__ */ new Map();
  const getSlotPalette = (slot) => {
    const cached = slotPalettes.get(slot);
    if (cached) return cached;
    const merged = mergePaletteOverrides(palette, recipe.slotPaletteOverrides?.[slot]);
    slotPalettes.set(slot, merged);
    return merged;
  };
  const makeTask = (part, x, y, variant, squareBottomCorners = false, maxDstY, partPalette) => part ? { part, x, y, variant, squareBottomCorners, maxDstY, palette: partPalette } : null;
  const unifiedCells = outlineStyle === "sel_out_unified" || outlineStyle === "sticker_unified" ? new Array(w * h).fill(null) : null;
  let layerSeq = 0;
  const drawLayer = (tasks) => {
    const valid = tasks.filter((t) => t !== null);
    if (valid.length === 0) return;
    if (unifiedCells) {
      const order = ++layerSeq;
      for (const task of valid) {
        const grid = getVariantGrid(task.part, task.variant);
        const baseX = Math.round(task.x) - grid.anchor.x;
        const baseY = Math.round(task.y) - grid.anchor.y;
        const taskPalette = task.palette ?? palette;
        for (let gy = 0; gy < grid.height; gy++) {
          const dstY = baseY + gy;
          if (dstY < 0 || dstY >= h) continue;
          if (task.maxDstY !== void 0 && dstY > task.maxDstY) continue;
          for (let gx = 0; gx < grid.width; gx++) {
            const dstX = baseX + gx;
            if (dstX < 0 || dstX >= w) continue;
            const token = grid.pixels[gy * grid.width + gx];
            if (!token) continue;
            unifiedCells[dstY * w + dstX] = {
              token,
              noOutline: task.part.noOutline,
              squareBottomCorners: Boolean(task.squareBottomCorners),
              layerOrder: order,
              palette: taskPalette
            };
          }
        }
      }
      return;
    }
    compositeOutlineLayer(rgba, w, h, valid, palette);
  };
  if (!options.hideEquipment && !capeSt.hidden) {
    drawLayer([
      makeTask(getPart(recipe.equipment.cape), capeSt.x, capeSt.y, capeSt.variant, false, void 0, getSlotPalette("cape"))
    ]);
  }
  const hasLegsOverride = legsSt.partOverride !== void 0;
  const legsPart = !legsSt.hidden ? getPart(hasLegsOverride ? legsSt.partOverride : recipe.body.legs) : null;
  const legsTopY = legsPart && !hasLegsOverride ? Math.round(legsSt.y) - getVariantGrid(legsPart, legsSt.variant).anchor.y : void 0;
  const coreTasks = [];
  if (!torsoSt.hidden) {
    coreTasks.push(makeTask(getPart(recipe.body.torso), torsoSt.x, torsoSt.y, torsoSt.variant, false, legsTopY));
  }
  if (!bustSt.hidden && recipe.body.bust) {
    coreTasks.push(makeTask(getPart(recipe.body.bust), bustSt.x, bustSt.y, bustSt.variant, false, legsTopY));
  }
  if (legsPart && !hasLegsOverride) {
    coreTasks.push(makeTask(legsPart, legsSt.x, legsSt.y, legsSt.variant, true));
  }
  drawLayer(coreTasks);
  if (legsPart && hasLegsOverride) {
    drawLayer([makeTask(legsPart, legsSt.x, legsSt.y, legsSt.variant, false)]);
  }
  if (!options.hideEquipment && !legsSt.hidden && !hasLegsOverride) {
    drawLayer([
      makeTask(getPart(recipe.equipment.legs_gear), legsSt.x, legsSt.y, legsSt.variant, true, void 0, getSlotPalette("legs_gear"))
    ]);
  }
  if (!options.hideEquipment && !torsoSt.hidden) {
    drawLayer([
      makeTask(getPart(recipe.equipment.chest), torsoSt.x, torsoSt.y, torsoSt.variant, false, void 0, getSlotPalette("chest"))
    ]);
  }
  if (!vfxSt.hidden && vfxSt.partOverride) {
    drawLayer([
      makeTask(getPart(vfxSt.partOverride), vfxSt.x, vfxSt.y, vfxSt.variant, false, void 0, getSlotPalette("weapon"))
    ]);
  }
  if (!options.hideEquipment && !weaponSt.hidden) {
    const wpnPart = weaponSt.partOverride !== void 0 ? getPart(weaponSt.partOverride) : getPart(recipe.equipment.weapon);
    const skipAttackOnly = wpnPart?.attackOnly && (!options.isAttackAnim || !weaponSt.variant || weaponSt.variant === "default");
    if (!skipAttackOnly) {
      drawLayer([
        makeTask(wpnPart, weaponSt.x, weaponSt.y, weaponSt.variant, false, void 0, getSlotPalette("weapon"))
      ]);
    }
  }
  if (!armsSt.hidden) {
    drawLayer([
      makeTask(getPart(recipe.body.arms), armsSt.x, armsSt.y, armsSt.variant),
      options.hideEquipment ? null : makeTask(getPart(recipe.equipment.arms_gear), armsSt.x, armsSt.y, armsSt.variant, false, void 0, getSlotPalette("arms_gear"))
    ]);
  }
  if (!headSt.hidden) {
    const helmet = options.hideEquipment ? null : getPart(recipe.equipment.helmet);
    const hair = options.hideEquipment ? null : getPart(recipe.equipment.hair);
    drawLayer([
      makeTask(getPart(recipe.body.head), headSt.x, headSt.y, headSt.variant),
      hair && !(helmet && helmet.hidesHair) ? makeTask(hair, headSt.x, headSt.y, headSt.variant) : null
    ]);
    if (helmet) {
      drawLayer([
        makeTask(helmet, headSt.x, headSt.y, headSt.variant, false, void 0, getSlotPalette("helmet"))
      ]);
    }
  }
  if (!options.hideEquipment && !offhandSt.hidden) {
    const offPart = offhandSt.partOverride !== void 0 ? getPart(offhandSt.partOverride) : getPart(recipe.equipment.offhand);
    drawLayer([
      makeTask(offPart, offhandSt.x, offhandSt.y, offhandSt.variant, false, void 0, getSlotPalette("offhand"))
    ]);
  }
  if (unifiedCells) {
    const outlineSlot = new Array(w * h).fill(null);
    const outlinePalette = new Array(w * h).fill(null);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (unifiedCells[idx]) continue;
        for (const [dx, dy] of OUTLINE_DIRS) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const neighbor = unifiedCells[ny * w + nx];
          if (neighbor && !neighbor.noOutline && neighbor.token.kind === "color") {
            outlineSlot[idx] = neighbor.token.slot;
            outlinePalette[idx] = neighbor.palette;
            break;
          }
        }
      }
    }
    for (let y = 1; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (unifiedCells[idx] || outlineSlot[idx]) continue;
        if (!outlineSlot[(y - 1) * w + x]) continue;
        for (const side of [-1, 1]) {
          const sx = x + side;
          if (sx < 0 || sx >= w) continue;
          const diag = unifiedCells[(y - 1) * w + sx];
          if (diag && !diag.noOutline && diag.token.kind === "color" && diag.squareBottomCorners && outlineSlot[y * w + sx]) {
            outlineSlot[idx] = diag.token.slot;
            outlinePalette[idx] = diag.palette;
            break;
          }
        }
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const outOff = idx * 4;
        const cell = unifiedCells[idx];
        if (cell) {
          let color = resolvePixelTokenRgba(cell.palette, cell.token);
          if (outlineStyle === "sel_out_unified" && y > 0 && !cell.noOutline && cell.token.kind === "color" && cell.token.shade !== 0 && cell.token.slot !== "vfx") {
            const above = unifiedCells[(y - 1) * w + x];
            if (above && !above.noOutline && above.token.kind === "color" && (above.layerOrder ?? 0) > (cell.layerOrder ?? 0) && above.token.slot !== cell.token.slot) {
              const ramp = cell.palette.slots[cell.token.slot];
              if (ramp) {
                const resolved = resolveColorRamp(ramp, cell.palette.ink);
                color = cell.token.shade <= 1 ? resolved.deep : ramp.dark;
              }
            }
          }
          rgba[outOff] = color[0];
          rgba[outOff + 1] = color[1];
          rgba[outOff + 2] = color[2];
          rgba[outOff + 3] = color[3];
        } else if (outlineSlot[idx]) {
          const outCol = outlineStyle === "sticker_unified" ? palette.ink : resolveSelOutColor(outlinePalette[idx] ?? palette, outlineSlot[idx]);
          rgba[outOff] = outCol[0];
          rgba[outOff + 1] = outCol[1];
          rgba[outOff + 2] = outCol[2];
          rgba[outOff + 3] = outCol[3];
        }
      }
    }
  }
  if (options.flipX) {
    const flipped = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const srcOff = (y * w + (w - 1 - x)) * 4;
        const dstOff = (y * w + x) * 4;
        flipped[dstOff] = rgba[srcOff];
        flipped[dstOff + 1] = rgba[srcOff + 1];
        flipped[dstOff + 2] = rgba[srcOff + 2];
        flipped[dstOff + 3] = rgba[srcOff + 3];
      }
    }
    return { width: w, height: h, durationMs, rgba: flipped };
  }
  return { width: w, height: h, durationMs, rgba };
}
function resolveRecipeWeaponClass(recipe, registry, hideEquipment = false) {
  if (hideEquipment || !recipe.equipment.weapon) return "unarmed";
  const weaponPart = registry.parts[recipe.equipment.weapon];
  if (!weaponPart) return "unarmed";
  return weaponPart.weaponClass ?? "sword";
}
function resolveAnimationSpec(recipe, animId, registry, hideEquipment = false) {
  if (!hideEquipment && recipe.equipment.weapon) {
    const weaponPart = registry.parts[recipe.equipment.weapon];
    const overrideId = weaponPart?.animationOverrides?.[animId];
    if (overrideId) {
      const overrideSpec = registry.animations[overrideId];
      if (overrideSpec) return overrideSpec;
    }
  }
  if (animId === "attack") {
    const weaponClass = resolveRecipeWeaponClass(recipe, registry, hideEquipment);
    const specific = registry.animations[`attack_${weaponClass}`];
    if (specific) return specific;
  }
  const spec = registry.animations[animId];
  if (!spec) {
    throw new Error(`Animation '${animId}' not found`);
  }
  return spec;
}
function compileModularAnimation(recipe, animSpec, registry, options = {}, partCache = /* @__PURE__ */ new Map()) {
  const frameOptions = {
    ...options,
    isAttackAnim: options.isAttackAnim ?? animSpec.id.startsWith("attack")
  };
  const frames = animSpec.frames.map(
    (frame) => renderPoseFrame(recipe, registry, frame.layers, frame.durationMs, frameOptions, partCache)
  );
  return {
    id: animSpec.id,
    name: animSpec.name,
    loop: animSpec.loop,
    frames,
    spec: animSpec
  };
}
function compileModularCharacter(recipe, registry, options = {}) {
  const partCache = /* @__PURE__ */ new Map();
  const hideEquipment = Boolean(options.hideEquipment);
  const animations = recipe.animations.map((animId) => {
    const spec = resolveAnimationSpec(recipe, animId, registry, hideEquipment);
    const compiled = compileModularAnimation(recipe, spec, registry, options, partCache);
    return compiled.id === animId ? compiled : { ...compiled, id: animId };
  });
  if (recipe.animations.includes("attack")) {
    const weaponClass = resolveRecipeWeaponClass(recipe, registry, hideEquipment);
    const prefix = `attack_${weaponClass}_`;
    const compiledIds = new Set(animations.map((a) => a.id));
    for (const animKey of Object.keys(registry.animations).sort()) {
      if (!animKey.startsWith(prefix) || compiledIds.has(animKey)) continue;
      const spec = resolveAnimationSpec(recipe, animKey, registry, hideEquipment);
      const compiled = compileModularAnimation(recipe, spec, registry, options, partCache);
      animations.push(compiled.id === animKey ? compiled : { ...compiled, id: animKey });
      compiledIds.add(animKey);
    }
  }
  if (recipe.animations.includes("attack") || recipe.animations.includes("hit")) {
    const compiledIds = new Set(animations.map((a) => a.id));
    for (const extraAnimId of ["guard", "parry_recoil"]) {
      if (compiledIds.has(extraAnimId) || !registry.animations[extraAnimId]) continue;
      const spec = resolveAnimationSpec(recipe, extraAnimId, registry, hideEquipment);
      const compiled = compileModularAnimation(recipe, spec, registry, options, partCache);
      animations.push(compiled.id === extraAnimId ? compiled : { ...compiled, id: extraAnimId });
      compiledIds.add(extraAnimId);
    }
  }
  const maxCols = Math.max(1, ...animations.map((a) => a.frames.length));
  const sheetWidth = maxCols * recipe.cellWidth;
  const sheetHeight = Math.max(1, animations.length) * recipe.cellHeight;
  const sheetRgba = new Uint8ClampedArray(sheetWidth * sheetHeight * 4);
  animations.forEach((anim, rowIdx) => {
    anim.frames.forEach((frame, colIdx) => {
      const dstX0 = colIdx * recipe.cellWidth;
      const dstY0 = rowIdx * recipe.cellHeight;
      for (let y = 0; y < frame.height; y++) {
        for (let x = 0; x < frame.width; x++) {
          const srcOff = (y * frame.width + x) * 4;
          const dstOff = ((dstY0 + y) * sheetWidth + (dstX0 + x)) * 4;
          sheetRgba[dstOff] = frame.rgba[srcOff];
          sheetRgba[dstOff + 1] = frame.rgba[srcOff + 1];
          sheetRgba[dstOff + 2] = frame.rgba[srcOff + 2];
          sheetRgba[dstOff + 3] = frame.rgba[srcOff + 3];
        }
      }
    });
  });
  return {
    recipe,
    animations,
    sheetWidth,
    sheetHeight,
    sheetRgba
  };
}

// packages/pipeline/src/modular/bridge.ts
function measureFrameBounds(frame) {
  let minX = frame.width;
  let maxX = -1;
  let minY = frame.height;
  let maxY = -1;
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      if (frame.rgba[(y * frame.width + x) * 4 + 3] >= 128) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) {
    return { w: 0, h: 0, y0: 0, y1: 0, footY: null };
  }
  return {
    w: maxX - minX + 1,
    h: maxY - minY + 1,
    y0: minY,
    y1: maxY,
    footY: maxY
  };
}
function buildStripRgba(frames, cell) {
  const width = frames.length * cell;
  const strip = new Uint8Array(width * cell * 4);
  for (let f = 0; f < frames.length; f++) {
    const frame = frames[f];
    const srcW = Math.min(frame.width, cell);
    const srcH = Math.min(frame.height, cell);
    const xOff = f * cell + Math.floor((cell - srcW) / 2);
    const yOff = Math.floor((cell - srcH) / 2);
    for (let y = 0; y < srcH; y++) {
      for (let x = 0; x < srcW; x++) {
        const sOff = (y * frame.width + x) * 4;
        const dOff = ((yOff + y) * width + (xOff + x)) * 4;
        strip[dOff] = frame.rgba[sOff];
        strip[dOff + 1] = frame.rgba[sOff + 1];
        strip[dOff + 2] = frame.rgba[sOff + 2];
        strip[dOff + 3] = frame.rgba[sOff + 3];
      }
    }
  }
  return strip;
}
function deriveModularFrameSockets(recipe, anim) {
  const anchors = resolveRecipeLayerAnchors(recipe);
  const motionScale = recipe.animationMotionScale ?? (recipe.rigProfile === "large" ? 1.5 : 1);
  const originX = Math.floor(recipe.cellWidth / 2);
  const originY = recipe.groundY;
  const pos = (frameIndex, group) => {
    const base = anchors[group];
    const t = anim.spec.frames[frameIndex]?.layers[group];
    return {
      x: originX + base.x + Math.round((t?.dx ?? 0) * motionScale),
      y: originY + base.y + Math.round((t?.dy ?? 0) * motionScale)
    };
  };
  return anim.frames.map((_, frameIndex) => {
    const head = pos(frameIndex, "head");
    const torso = pos(frameIndex, "torso");
    const weapon = pos(frameIndex, "weapon");
    const offhand = pos(frameIndex, "offhand");
    const cape = pos(frameIndex, "cape");
    const makePose = (x, y, z, layer) => ({
      x,
      y,
      z,
      angleDeg: 0,
      layer
    });
    return {
      frame: frameIndex,
      sockets: {
        hand_R: makePose(weapon.x, weapon.y, 1, "front"),
        hand_L: makePose(offhand.x, offhand.y, -1, "back"),
        weapon_float: makePose(weapon.x + 6, head.y - 6, 1, "front"),
        head_top: makePose(head.x, head.y - 9, 1, "front"),
        neck: makePose(torso.x, torso.y - 4, 1, "front"),
        mouth: makePose(head.x + 2, head.y + 1, 1, "front"),
        back: makePose(cape.x - 4, cape.y, -1, "back")
      }
    };
  });
}
function sliceIndexedFrameLayer(stripIndices, stripWidth, cell, frameIndex, transparentIndex) {
  const frameBuf = new Uint8Array(cell * cell);
  const x0 = frameIndex * cell;
  for (let y = 0; y < cell; y++) {
    const rowStart = y * stripWidth + x0;
    frameBuf.set(stripIndices.subarray(rowStart, rowStart + cell), y * cell);
  }
  const encoded = encodeRigIndices(frameBuf, "rle-b64/1");
  return {
    width: cell,
    height: cell,
    transparentIndex,
    indices: encoded.data,
    codec: encoded.codec
  };
}
function compileModularToRigBundle(recipe, registry, options = {}) {
  const effectiveRecipe = options.actions && options.actions.length > 0 ? { ...recipe, animations: [...options.actions] } : recipe;
  const profile = getRigProfile("side_chibi_64");
  const cell = profile.cell;
  const compiled = compileModularCharacter(effectiveRecipe, registry, options);
  const hasEquip = !options.hideEquipment && Object.values(effectiveRecipe.equipment).some(Boolean);
  const outfitId = options.outfitId === "none" ? void 0 : options.outfitId ?? (hasEquip ? "modular_outfit" : void 0);
  const outfitLabel = options.outfitLabel ?? (outfitId ? effectiveRecipe.name : void 0);
  const actions = {};
  const extraction = {};
  let totalColors = 0;
  let maxMse = 0;
  let maxError = 0;
  const groupCounts = {
    hair: 0,
    skin: 0,
    outfit: 0,
    accent: 0,
    outline: 0
  };
  for (const anim of compiled.animations) {
    const stripRgba = buildStripRgba(anim.frames, cell);
    const stripWidth = anim.frames.length * cell;
    const indexed = quantizeToIndexed(stripRgba, stripWidth, cell, {
      colors: options.maxColors ?? 24
    });
    const luts = buildPaletteLuts(indexed);
    const serializedStrip = serializeIndexed(indexed, luts, "rle-b64/1");
    const avgDurationMs = Math.max(
      16,
      Math.round(anim.frames.reduce((sum, f) => sum + f.durationMs, 0) / Math.max(1, anim.frames.length))
    );
    const preset = SIDE_CHIBI_64_ACTION_PRESETS[anim.id];
    const weaponSocket = preset?.weaponSocket ?? (anim.id.startsWith("attack") ? "hand_R" : "weapon_float");
    let outfits;
    if (outfitId) {
      const palette = indexed.palette.map((e) => e.rgb);
      const groups = indexed.palette.map((e) => e.group);
      const frames = anim.frames.map(
        (_, frameIndex) => sliceIndexedFrameLayer(indexed.indices, stripWidth, cell, frameIndex, indexed.transparentIndex)
      );
      outfits = {
        [outfitId]: {
          transparentIndex: indexed.transparentIndex,
          palette,
          groups,
          luts,
          frames
        }
      };
    }
    actions[anim.id] = {
      id: anim.id,
      frameDurationMs: avgDurationMs,
      loop: anim.loop,
      weaponSocket,
      ...preset?.taxonomy ? { taxonomy: preset.taxonomy } : {},
      strip: serializedStrip,
      ...outfits ? { outfits } : {},
      sockets: deriveModularFrameSockets(effectiveRecipe, anim)
    };
    extraction[anim.id] = {
      leak_pct: 0,
      var_score: 0,
      floatingFootAlert: false,
      frames: anim.frames.map((frame, index) => ({
        frame: index,
        ...measureFrameBounds(frame)
      }))
    };
    totalColors = Math.max(totalColors, indexed.telemetry.colors);
    maxMse = Math.max(maxMse, indexed.telemetry.mse);
    maxError = Math.max(maxError, indexed.telemetry.maxError);
    for (const entry of indexed.palette) {
      groupCounts[entry.group] = Math.max(groupCounts[entry.group], 1);
    }
  }
  const outfitsCatalog = {};
  if (outfitId) {
    outfitsCatalog[outfitId] = {
      id: outfitId,
      label: outfitLabel ?? outfitId,
      composition: "complete"
    };
  }
  return {
    schemaVersion: "pxs-rig-character/1",
    id: options.id ?? effectiveRecipe.id,
    profile: profile.id,
    cell: profile.cell,
    viewport: {
      width: profile.viewport.width,
      height: profile.viewport.height,
      baseOffsetY: profile.viewport.baseOffsetY
    },
    actions,
    weapons: {},
    hats: {},
    outfits: outfitsCatalog,
    ...outfitId ? { defaultOutfit: outfitId } : {},
    telemetry: {
      extraction,
      gear: {},
      palette: {
        colors: totalColors,
        mse: maxMse,
        maxError,
        groups: groupCounts
      }
    }
  };
}

// packages/studio/src/rig-source.ts
var RIG_SCHEMA = "pxs-rig-character/1";
var RIGS_MANIFEST_SCHEMA = "pxs-rigs-manifest/1";
var VFX_BANK_SCHEMA = "vfx-bank/1";
var MODULAR_BUILTIN_PREFIX = "modular:";
var MAX_RIG_BYTES = 10 * 1024 * 1024;
var DEFAULT_RIG_ID = "side_chibi_64_mvp";
var RIG_EXTENSIONS = [".json", ".rig.json", ".pxsrig"];
var MODULAR_RECIPE_ID_RE = /^[a-z0-9_-]+$/i;
var DEFAULT_PLUGIN_ROOT = resolve2(dirname4(fileURLToPath2(import.meta.url)), "..");
var modularRigCache = /* @__PURE__ */ new Map();
var vfxBankCache = /* @__PURE__ */ new Map();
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
function normalizeWorkspaceRoots(workspaceRoot, workspaceRoots) {
  const raw = workspaceRoots && workspaceRoots.length > 0 ? workspaceRoots : [workspaceRoot ?? process.cwd()];
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const entry of raw) {
    if (typeof entry !== "string" || entry.trim().length === 0) continue;
    if (/[\u0000-\u001f\u007f]/.test(entry)) continue;
    const lexical = resolve2(entry);
    let key = lexical;
    try {
      key = realpathSync(lexical);
    } catch {
      key = lexical;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(lexical);
  }
  return out;
}
function resolveExistingWorkspaceRoots(workspaceRoots) {
  const out = [];
  const seenReal = /* @__PURE__ */ new Set();
  for (let i = 0; i < workspaceRoots.length; i++) {
    const lexicalRoot = resolve2(workspaceRoots[i]);
    let realRoot;
    try {
      realRoot = realpathSync(lexicalRoot);
      if (!statSync(realRoot).isDirectory()) continue;
    } catch {
      continue;
    }
    if (seenReal.has(realRoot)) continue;
    seenReal.add(realRoot);
    out.push({ lexicalRoot, realRoot, isPrimary: out.length === 0 });
  }
  return out;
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
    buffer = readFileSync3(absolutePath);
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
  const sha2562 = source.kind === "path" ? createHash("sha256").update(buffer).digest("hex") : void 0;
  return {
    ok: true,
    rig: parsed,
    source: { ...source, id: rigId },
    bytes: buffer.byteLength,
    schemaVersion: RIG_SCHEMA,
    ...sha2562 !== void 0 ? { sha256: sha2562 } : {}
  };
}
function resolveModularAssetsRoot(pluginRoot) {
  const resolvedPluginRoot = resolve2(pluginRoot);
  let realPluginRoot;
  try {
    realPluginRoot = realpathSync(resolvedPluginRoot);
  } catch {
    return failure("NOT_FOUND", "plugin root directory does not exist");
  }
  const lexical = join4(resolvedPluginRoot, "packages", "pipeline", "modular-assets");
  if (!existsSync2(lexical)) {
    return failure("NOT_FOUND", "built-in modular-assets directory is missing");
  }
  let realTarget;
  try {
    realTarget = realpathSync(lexical);
    if (!statSync(realTarget).isDirectory()) {
      return failure("NOT_FOUND", "built-in modular-assets path is not a directory");
    }
  } catch {
    return failure("NOT_FOUND", "built-in modular-assets directory is missing");
  }
  if (!isWithin(realPluginRoot, realTarget)) {
    return failure("SYMLINK_ESCAPE", "built-in modular-assets directory escapes the plugin root");
  }
  return { ok: true, realRoot: realTarget };
}
function getOwnRecipe(db, recipeId) {
  return Object.prototype.hasOwnProperty.call(db.recipes, recipeId) ? db.recipes[recipeId] : void 0;
}
function compileAndCacheModularRig(realModularRoot, recipe, db) {
  const rigId = `${MODULAR_BUILTIN_PREFIX}${recipe.id}`;
  const cacheKey = `${realModularRoot}:${recipe.id}`;
  const cached = modularRigCache.get(cacheKey);
  if (cached) return { ok: true, entry: cached };
  let compiled;
  try {
    compiled = compileModularToRigBundle(recipe, db, { id: rigId });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return failure("INVALID_SCHEMA", `failed to compile modular rig "${recipe.id}": ${message}`);
  }
  let serialized;
  try {
    serialized = JSON.stringify(compiled);
  } catch {
    return failure("INVALID_JSON", `failed to serialize modular rig "${recipe.id}"`);
  }
  const bytes = Buffer.byteLength(serialized, "utf8");
  if (bytes > MAX_RIG_BYTES) {
    return failure("TOO_LARGE", `compiled modular rig "${recipe.id}" is ${bytes} bytes, exceeding the 10 MiB limit`);
  }
  const plainRig = JSON.parse(serialized);
  const label = `${recipe.name} (Modular 64)`;
  const profile = typeof plainRig.profile === "string" && plainRig.profile.length > 0 ? plainRig.profile : "side_chibi_64";
  const actionCount = isRecord(plainRig.actions) ? Object.keys(plainRig.actions).length : 0;
  const entry = { rig: plainRig, bytes, label, profile, actionCount };
  modularRigCache.set(cacheKey, entry);
  return { ok: true, entry };
}
function listBuiltinModularRigs(pluginRoot) {
  const rootResult = resolveModularAssetsRoot(pluginRoot);
  if (!rootResult.ok) return [];
  let db;
  try {
    db = loadModularAssetDir(rootResult.realRoot);
  } catch {
    return [];
  }
  const recipes = Object.values(db.recipes).filter((recipe) => isRecord(recipe) && typeof recipe.id === "string" && MODULAR_RECIPE_ID_RE.test(recipe.id)).sort((a, b) => a.id.localeCompare(b.id));
  const out = [];
  for (const recipe of recipes) {
    const compiled = compileAndCacheModularRig(rootResult.realRoot, recipe, db);
    if (!compiled.ok) continue;
    out.push({
      id: `${MODULAR_BUILTIN_PREFIX}${recipe.id}`,
      recipeId: recipe.id,
      label: compiled.entry.label,
      profile: compiled.entry.profile,
      pipeline: "modular-64",
      paletteId: typeof recipe.paletteId === "string" ? recipe.paletteId : "",
      actionCount: compiled.entry.actionCount
    });
  }
  return out;
}
function loadBuiltinVfxBank(pluginRoot) {
  const resolvedPluginRoot = resolve2(pluginRoot);
  let realPluginRoot;
  try {
    realPluginRoot = realpathSync(resolvedPluginRoot);
  } catch {
    return failure("NOT_FOUND", "plugin root directory does not exist");
  }
  const lexical = join4(resolvedPluginRoot, "packages", "pipeline", "vfx", "vfx-bank.json");
  if (!existsSync2(lexical)) {
    return failure("NOT_FOUND", "built-in vfx-bank.json is missing");
  }
  let realVfxPath;
  try {
    realVfxPath = realpathSync(lexical);
  } catch {
    return failure("NOT_FOUND", "built-in vfx-bank.json is missing");
  }
  if (!isWithin(realPluginRoot, realVfxPath)) {
    return failure("SYMLINK_ESCAPE", "built-in vfx-bank.json escapes the plugin root");
  }
  const cached = vfxBankCache.get(realVfxPath);
  if (cached) {
    return {
      ok: true,
      vfxBank: cached.vfxBank,
      assetCount: cached.assetCount,
      bytes: cached.bytes
    };
  }
  let size;
  try {
    const stat = statSync(realVfxPath);
    if (!stat.isFile()) return failure("INVALID_INPUT", "vfx-bank.json is not a regular file");
    size = stat.size;
  } catch {
    return failure("NOT_FOUND", "built-in vfx-bank.json is missing");
  }
  if (size > MAX_RIG_BYTES) {
    return failure("TOO_LARGE", `vfx-bank.json is ${size} bytes, exceeding the 10 MiB limit`);
  }
  let buffer;
  try {
    buffer = readFileSync3(realVfxPath);
  } catch {
    return failure("NOT_FOUND", "built-in vfx-bank.json could not be read");
  }
  if (buffer.byteLength > MAX_RIG_BYTES) {
    return failure("TOO_LARGE", `vfx-bank.json is ${buffer.byteLength} bytes, exceeding the 10 MiB limit`);
  }
  let parsed;
  try {
    parsed = JSON.parse(buffer.toString("utf8"));
  } catch {
    return failure("INVALID_JSON", "built-in vfx-bank.json is not valid JSON");
  }
  if (!isRecord(parsed) || parsed.schemaVersion !== VFX_BANK_SCHEMA || !isRecord(parsed.assets)) {
    return failure("INVALID_SCHEMA", `built-in vfx-bank.json must use "${VFX_BANK_SCHEMA}" with an assets object`);
  }
  const assetCount = Object.keys(parsed.assets).length;
  const entry = { vfxBank: parsed, assetCount, bytes: buffer.byteLength };
  vfxBankCache.set(realVfxPath, entry);
  return {
    ok: true,
    vfxBank: parsed,
    assetCount,
    bytes: buffer.byteLength
  };
}
function loadBuiltinModular(rigId, pluginRoot) {
  const recipeId = rigId.slice(MODULAR_BUILTIN_PREFIX.length);
  if (!MODULAR_RECIPE_ID_RE.test(recipeId)) {
    return failure("INVALID_INPUT", `invalid modular built-in rigId "${rigId}"`);
  }
  const rootResult = resolveModularAssetsRoot(pluginRoot);
  if (!rootResult.ok) return rootResult;
  const cacheKey = `${rootResult.realRoot}:${recipeId}`;
  const cached = modularRigCache.get(cacheKey);
  if (cached) {
    return {
      ok: true,
      rig: cached.rig,
      source: { kind: "builtin", id: rigId, label: cached.label },
      bytes: cached.bytes,
      schemaVersion: RIG_SCHEMA
    };
  }
  let db;
  try {
    db = loadModularAssetDir(rootResult.realRoot);
  } catch {
    return failure("INVALID_JSON", "built-in modular assets could not be loaded");
  }
  const recipe = getOwnRecipe(db, recipeId);
  if (!recipe) {
    return failure("NOT_FOUND", `unknown modular built-in rigId "${rigId}"`);
  }
  const compiled = compileAndCacheModularRig(rootResult.realRoot, recipe, db);
  if (!compiled.ok) return compiled;
  return {
    ok: true,
    rig: compiled.entry.rig,
    source: { kind: "builtin", id: rigId, label: compiled.entry.label },
    bytes: compiled.entry.bytes,
    schemaVersion: RIG_SCHEMA
  };
}
function loadBuiltin(rigId, pluginRoot) {
  if (rigId.startsWith(MODULAR_BUILTIN_PREFIX)) {
    return loadBuiltinModular(rigId, pluginRoot);
  }
  const rigsRoot = join4(pluginRoot, "packages", "pipeline", "rigs");
  const manifestPath = join4(rigsRoot, "rigs-manifest.json");
  if (!existsSync2(manifestPath)) {
    return failure("NOT_FOUND", "built-in rigs manifest is missing");
  }
  let manifest;
  try {
    manifest = JSON.parse(readFileSync3(manifestPath, "utf8"));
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
  let realRigsRoot;
  try {
    realRigsRoot = realpathSync(rigsRoot);
  } catch {
    return failure("NOT_FOUND", "built-in rigs directory is missing");
  }
  const lexical = resolve2(realRigsRoot, entry.data);
  if (!isWithin(realRigsRoot, lexical)) {
    return failure("OUT_OF_BOUNDS", "built-in rig manifest entry escapes the rigs directory");
  }
  if (!existsSync2(lexical)) {
    return failure("NOT_FOUND", `built-in rig data for "${rigId}" is missing`);
  }
  const realTarget = realpathSync(lexical);
  if (!isWithin(realRigsRoot, realTarget)) {
    return failure("SYMLINK_ESCAPE", "built-in rig data escapes the rigs directory");
  }
  const label = typeof entry.label === "string" ? entry.label : rigId;
  return parseRigFile(realTarget, { kind: "builtin", id: rigId, label });
}
function loadWorkspacePath(rawPath, workspaceRoots) {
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
  const roots = resolveExistingWorkspaceRoots(workspaceRoots);
  if (roots.length === 0) {
    return failure("NOT_FOUND", "workspace root does not exist");
  }
  if (isAbsolute(rawPath)) {
    const candidate = resolve2(rawPath);
    if (!existsSync2(candidate)) {
      return failure("NOT_FOUND", "rig file not found");
    }
    let realTarget;
    try {
      realTarget = realpathSync(candidate);
    } catch {
      return failure("NOT_FOUND", "rig file not found");
    }
    if (!roots.some((root) => isWithin(root.realRoot, realTarget))) {
      const lexicalInside = roots.some((root) => isWithin(root.realRoot, candidate) || isWithin(root.lexicalRoot, candidate));
      return failure(
        lexicalInside ? "SYMLINK_ESCAPE" : "OUT_OF_BOUNDS",
        lexicalInside ? "rig path symlink escapes the workspace root" : "rig path escapes the workspace root"
      );
    }
    return parseRigFile(realTarget, { kind: "path", id: rawPath, path: rawPath });
  }
  for (const root of roots) {
    const candidate = resolve2(root.lexicalRoot, rawPath);
    if (!existsSync2(candidate)) continue;
    let realTarget;
    try {
      realTarget = realpathSync(candidate);
    } catch {
      continue;
    }
    if (!isWithin(root.realRoot, realTarget)) {
      return failure("SYMLINK_ESCAPE", "rig path symlink escapes the workspace root");
    }
    return parseRigFile(realTarget, { kind: "path", id: rawPath, path: rawPath });
  }
  return failure("NOT_FOUND", "rig file not found");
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
  const pluginRoot = input2.pluginRoot ? resolve2(input2.pluginRoot) : DEFAULT_PLUGIN_ROOT;
  if (hasPath && rawPath.startsWith(BUILTIN_RIG_REF_PREFIX) || hasRigId && rawRigId.startsWith(BUILTIN_RIG_REF_PREFIX)) {
    const builtinId = parseBuiltinRigRef(hasPath ? rawPath : rawRigId);
    if (!builtinId) return failure("INVALID_INPUT", "built-in rig reference must be builtin:<id> without path separators");
    return loadBuiltin(builtinId, pluginRoot);
  }
  if (hasPath) {
    const workspaceRoots = normalizeWorkspaceRoots(input2.workspaceRoot, input2.workspaceRoots);
    return loadWorkspacePath(rawPath, workspaceRoots);
  }
  return loadBuiltin(hasRigId ? rawRigId : DEFAULT_RIG_ID, pluginRoot);
}
function validateRigSourcePath(rawPath, workspaceRoot, workspaceRoots) {
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
    return failure("INVALID_INPUT", "path must not contain control characters");
  }
  if (hasTraversalSegment(rawPath)) {
    return failure("OUT_OF_BOUNDS", "path traversal is not allowed");
  }
  const normalized = normalizeWorkspaceRoots(workspaceRoot, workspaceRoots);
  const roots = resolveExistingWorkspaceRoots(normalized);
  if (roots.length === 0) {
    throw new Error("workspace root does not exist");
  }
  if (isAbsolute(rawPath)) {
    const candidate = resolve2(rawPath);
    let realTarget = null;
    try {
      realTarget = realpathSync(candidate);
    } catch {
      realTarget = null;
    }
    const lexicalInside = roots.some((root) => isWithin(root.realRoot, candidate) || isWithin(root.lexicalRoot, candidate));
    if (realTarget === null) {
      if (!lexicalInside) return failure("OUT_OF_BOUNDS", "path escapes the workspace root");
      return null;
    }
    if (!roots.some((root) => isWithin(root.realRoot, realTarget))) {
      return failure(
        lexicalInside ? "SYMLINK_ESCAPE" : "OUT_OF_BOUNDS",
        lexicalInside ? "path symlink escapes the workspace root" : "path escapes the workspace root"
      );
    }
    return null;
  }
  for (const root of roots) {
    const candidate = resolve2(root.lexicalRoot, rawPath);
    let realTarget;
    try {
      realTarget = realpathSync(candidate);
    } catch {
      continue;
    }
    if (!isWithin(root.realRoot, realTarget)) {
      return failure("SYMLINK_ESCAPE", "path symlink escapes the workspace root");
    }
    return null;
  }
  return null;
}

// packages/studio/src/slot-overrides-io.ts
import { createHash as createHash2, randomBytes } from "node:crypto";
import {
  closeSync,
  constants as fsConstants,
  fstatSync,
  fsyncSync,
  lstatSync,
  openSync,
  readFileSync as readFileSync4,
  realpathSync as realpathSync2,
  renameSync,
  unlinkSync,
  writeSync
} from "node:fs";
import { basename, dirname as dirname5, isAbsolute as isAbsolute2, join as join5, relative as relative2, resolve as resolve3, sep } from "node:path";
var SLOTS_STORE_SCHEMA = "pxs-slot-overrides-store/1";
var MAX_SINGLE_SLOTS_BYTES = 64 * 1024;
var MAX_SLOTS_STORE_BYTES = 1024 * 1024;
var RIG_EXTENSIONS2 = [".json", ".rig.json", ".pxsrig"];
var RIG_ID_RE = /^[a-z0-9_]{1,64}$/;
var SHA256_HEX_RE = /^[0-9a-f]{64}$/i;
var RESERVED_KEYS = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
function isPlainObject2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function fail(code, message, currentSha256) {
  return {
    ok: false,
    code,
    message,
    ...currentSha256 !== void 0 ? { currentSha256 } : {}
  };
}
function isWithin2(root, candidate) {
  const rel = relative2(root, candidate);
  return rel === "" || !rel.startsWith("..") && !isAbsolute2(rel);
}
function isErrno(error, code) {
  return error instanceof Error && "code" in error && error.code === code;
}
function makeCodedError(code, message) {
  return Object.assign(new Error(message), { code });
}
function sha256Hex(buffer) {
  return createHash2("sha256").update(buffer).digest("hex");
}
function isValidRigId(rigId) {
  return RIG_ID_RE.test(rigId) && !RESERVED_KEYS.has(rigId) && !Object.hasOwn(Object.prototype, rigId);
}
function resolveWorkspaceSafeTarget(workspaceRoot, relPath) {
  if (typeof relPath !== "string" || relPath.trim().length === 0) {
    return fail("INVALID_INPUT", "path must be a non-empty string");
  }
  if (/[\u0000-\u001f\u007f]/.test(relPath)) {
    return fail("INVALID_INPUT", "path must not contain control characters or NUL bytes");
  }
  if (isAbsolute2(relPath) || relPath.startsWith("/") || relPath.startsWith("\\") || /^[a-zA-Z]:[\\/]/.test(relPath)) {
    return fail("OUT_OF_BOUNDS", "absolute paths are not allowed");
  }
  const segments = relPath.split(/[\\/]+/).filter((segment) => segment.length > 0 && segment !== ".");
  if (segments.length === 0) {
    return fail("INVALID_INPUT", "path must name a file inside the workspace");
  }
  if (segments.some((segment) => segment === "..")) {
    return fail("OUT_OF_BOUNDS", "path traversal is not allowed");
  }
  let realWorkspaceRoot;
  try {
    realWorkspaceRoot = realpathSync2(workspaceRoot);
  } catch {
    return fail("NOT_FOUND", "workspace root does not exist");
  }
  let current = realWorkspaceRoot;
  for (let i = 0; i < segments.length - 1; i++) {
    const next = join5(current, segments[i]);
    let stat;
    try {
      stat = lstatSync(next);
    } catch (error) {
      if (isErrno(error, "ENOENT")) {
        return fail("NOT_FOUND", `parent directory does not exist: ${segments.slice(0, i + 1).join("/")}`);
      }
      return fail("INVALID_INPUT", `cannot access parent directory: ${segments.slice(0, i + 1).join("/")}`);
    }
    if (stat.isSymbolicLink()) {
      return fail("SYMLINK_ESCAPE", "symlink ancestor segments are not allowed");
    }
    if (!stat.isDirectory()) {
      return fail("INVALID_INPUT", "parent path segment is not a directory");
    }
    let nextReal;
    try {
      nextReal = realpathSync2(next);
    } catch {
      return fail("NOT_FOUND", "parent directory is not accessible");
    }
    if (!isWithin2(realWorkspaceRoot, nextReal) || nextReal !== next) {
      return fail("SYMLINK_ESCAPE", "parent directory resolves outside the workspace root");
    }
    current = nextReal;
  }
  const fileName = segments[segments.length - 1];
  if (fileName === "." || fileName === "..") {
    return fail("INVALID_INPUT", "path must name a regular file");
  }
  const targetPath = join5(current, fileName);
  if (!isWithin2(realWorkspaceRoot, targetPath)) {
    return fail("OUT_OF_BOUNDS", "target path escapes the workspace root");
  }
  try {
    const stat = lstatSync(targetPath);
    if (stat.isSymbolicLink()) {
      return fail("SYMLINK_ESCAPE", "target path must not be a symbolic link");
    }
    if (!stat.isFile()) {
      return fail("INVALID_INPUT", "target path must be a regular file");
    }
    const realTarget = realpathSync2(targetPath);
    if (!isWithin2(realWorkspaceRoot, realTarget) || realTarget !== targetPath) {
      return fail("SYMLINK_ESCAPE", "target path resolves outside the workspace root");
    }
  } catch (error) {
    if (!isErrno(error, "ENOENT")) {
      return fail("INVALID_INPUT", "cannot inspect target path");
    }
  }
  return {
    ok: true,
    workspaceRoot: realWorkspaceRoot,
    relPath: segments.join("/"),
    parentReal: current,
    targetPath
  };
}
function resolveWorkspaceSafeTargetInRoots(workspaceRoots, rawPath) {
  if (typeof rawPath !== "string" || rawPath.trim().length === 0) {
    return fail("INVALID_INPUT", "path must be a non-empty string");
  }
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
    return fail("INVALID_INPUT", "path must not contain control characters or NUL bytes");
  }
  if (/^[a-zA-Z]:[\\/]/.test(rawPath) && !isAbsolute2(rawPath)) {
    return fail("OUT_OF_BOUNDS", "absolute paths are not allowed");
  }
  const hasTraversal = rawPath.split(/[\\/]+/).some((segment) => segment === "..");
  if (hasTraversal) {
    return fail("OUT_OF_BOUNDS", "path traversal is not allowed");
  }
  const roots = resolveExistingWorkspaceRoots(workspaceRoots);
  if (roots.length === 0) {
    return fail("NOT_FOUND", "workspace root does not exist");
  }
  if (isAbsolute2(rawPath) || rawPath.startsWith("/") || rawPath.startsWith("\\")) {
    const candidate = resolve3(rawPath);
    for (const root of roots) {
      const base = isWithin2(root.realRoot, candidate) ? root.realRoot : isWithin2(root.lexicalRoot, candidate) ? root.lexicalRoot : null;
      if (base === null) continue;
      const rel = relative2(base, candidate);
      return resolveWorkspaceSafeTarget(root.realRoot, rel);
    }
    return fail("OUT_OF_BOUNDS", "absolute path escapes authorized workspace roots");
  }
  let firstOk = null;
  let firstFailure = null;
  for (const root of roots) {
    const resolved = resolveWorkspaceSafeTarget(root.realRoot, rawPath);
    if (!resolved.ok) {
      if (resolved.code === "SYMLINK_ESCAPE") return resolved;
      if (firstFailure === null) firstFailure = resolved;
      continue;
    }
    try {
      lstatSync(resolved.targetPath);
      return resolved;
    } catch (error) {
      if (isErrno(error, "ENOENT")) {
        if (firstOk === null) firstOk = resolved;
        continue;
      }
      return fail("INVALID_INPUT", "cannot inspect target path");
    }
  }
  return firstOk ?? firstFailure ?? fail("NOT_FOUND", "target path could not be resolved");
}
function hasRigExtension(relPath) {
  const lower = relPath.toLowerCase();
  return RIG_EXTENSIONS2.some((ext) => lower.endsWith(ext));
}
function formatResultPath(resolved, workspaceRoots) {
  if (!workspaceRoots || workspaceRoots.length === 0) return resolved.relPath;
  const primary = resolveExistingWorkspaceRoots(workspaceRoots)[0];
  if (primary && resolved.workspaceRoot === primary.realRoot) return resolved.relPath;
  return resolved.targetPath;
}
function validateRigFileTarget(workspaceRoot, relPath) {
  if (typeof relPath === "string" && relPath.startsWith("builtin:")) {
    return fail("INVALID_INPUT", "built-in demo rigs are read-only and cannot be saved");
  }
  const resolved = resolveWorkspaceSafeTarget(workspaceRoot, relPath);
  if (!resolved.ok) return resolved;
  if (!hasRigExtension(resolved.relPath)) {
    return fail("INVALID_INPUT", "rig path must end with .json, .rig.json, or .pxsrig");
  }
  return resolved;
}
function verifyTargetNoFollow(target, requireExists) {
  let parentNow;
  try {
    parentNow = realpathSync2(dirname5(target.targetPath));
  } catch {
    return fail("NOT_FOUND", "target parent directory is no longer accessible");
  }
  if (parentNow !== target.parentReal || !isWithin2(target.workspaceRoot, parentNow)) {
    return fail("SYMLINK_ESCAPE", "target parent directory changed identity");
  }
  try {
    const stat = lstatSync(target.targetPath);
    if (stat.isSymbolicLink()) return fail("SYMLINK_ESCAPE", "target path must not be a symbolic link");
    if (!stat.isFile()) return fail("INVALID_INPUT", "target path must be a regular file");
    const realTarget = realpathSync2(target.targetPath);
    if (realTarget !== target.targetPath || !isWithin2(target.workspaceRoot, realTarget)) {
      return fail("SYMLINK_ESCAPE", "target path resolves outside the workspace root");
    }
  } catch (error) {
    if (isErrno(error, "ENOENT")) {
      return requireExists ? fail("NOT_FOUND", "target file not found") : null;
    }
    return fail("INVALID_INPUT", "cannot inspect target file");
  }
  return null;
}
function readRegularFileNoFollow(filePath, maxBytes) {
  let fd;
  try {
    fd = openSync(filePath, fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW);
  } catch (error) {
    if (isErrno(error, "ENOENT")) return fail("NOT_FOUND", "file not found");
    if (isErrno(error, "ELOOP")) return fail("SYMLINK_ESCAPE", "target file must not be a symbolic link");
    return fail("INVALID_INPUT", "cannot open file safely for reading");
  }
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) return fail("INVALID_INPUT", "target path is not a regular file");
    if (stat.size > maxBytes) {
      return fail("TOO_LARGE", `file is ${stat.size} bytes, exceeding the ${maxBytes}-byte limit`);
    }
    const buffer = readFileSync4(fd);
    if (buffer.byteLength > maxBytes) {
      return fail("TOO_LARGE", `file is ${buffer.byteLength} bytes, exceeding the ${maxBytes}-byte limit`);
    }
    return { ok: true, buffer, dev: stat.dev, ino: stat.ino };
  } finally {
    closeSync(fd);
  }
}
function writeRegularFileNoFollow(target, payload, snapshot) {
  const recheck = verifyTargetNoFollow(target, false);
  if (recheck) return recheck;
  const tmpPath = join5(target.parentReal, `.${basename(target.targetPath)}.${process.pid}.${randomBytes(8).toString("hex")}.tmp`);
  let fd;
  let renamed = false;
  try {
    try {
      fd = openSync(
        tmpPath,
        fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL | fsConstants.O_NOFOLLOW,
        384
      );
    } catch (error) {
      if (isErrno(error, "ELOOP")) return fail("SYMLINK_ESCAPE", "temp file must not be a symbolic link");
      return fail("WRITE_FAILED", `cannot create temp file for writing: ${error instanceof Error ? error.message : String(error)}`);
    }
    let offset = 0;
    while (offset < payload.byteLength) {
      offset += writeSync(fd, payload, offset, payload.byteLength - offset);
    }
    fsyncSync(fd);
    closeSync(fd);
    fd = void 0;
    const commitCheck = verifyTargetNoFollow(target, snapshot.existed);
    if (commitCheck) {
      if (snapshot.existed && commitCheck.code === "NOT_FOUND") {
        return fail("CONFLICT", "target file was removed concurrently before commit");
      }
      return commitCheck;
    }
    if (!snapshot.existed) {
      const created = readRegularFileNoFollow(target.targetPath, snapshot.maxBytes);
      if (created.ok) {
        return fail("CONFLICT", "target file was created concurrently before commit", sha256Hex(created.buffer));
      }
      if (created.code !== "NOT_FOUND") return created;
    } else {
      const currentStat = lstatSync(target.targetPath);
      if (currentStat.dev !== snapshot.dev || currentStat.ino !== snapshot.ino) {
        const currentRead2 = readRegularFileNoFollow(target.targetPath, snapshot.maxBytes);
        return fail(
          "CONFLICT",
          "target file changed concurrently before commit",
          currentRead2.ok ? sha256Hex(currentRead2.buffer) : void 0
        );
      }
      const currentRead = readRegularFileNoFollow(target.targetPath, snapshot.maxBytes);
      if (!currentRead.ok) {
        if (currentRead.code === "NOT_FOUND") {
          return fail("CONFLICT", "target file was removed concurrently before commit");
        }
        return currentRead;
      }
      const currentSha = sha256Hex(currentRead.buffer);
      if (currentRead.dev !== snapshot.dev || currentRead.ino !== snapshot.ino || currentSha !== snapshot.sha256) {
        return fail("CONFLICT", "target file changed concurrently before commit", currentSha);
      }
    }
    renameSync(tmpPath, target.targetPath);
    renamed = true;
    return null;
  } catch (error) {
    if (isErrno(error, "ELOOP")) return fail("SYMLINK_ESCAPE", "target file must not be a symbolic link");
    return fail("WRITE_FAILED", `failed writing file: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    if (fd !== void 0) {
      try {
        closeSync(fd);
      } catch {
      }
    }
    if (!renamed) {
      try {
        unlinkSync(tmpPath);
      } catch {
      }
    }
  }
}
function checkExpectedSha256(expectedSha256, currentSha256, label) {
  if (expectedSha256 === void 0) return null;
  if (typeof expectedSha256 !== "string" || !SHA256_HEX_RE.test(expectedSha256)) {
    return fail("INVALID_INPUT", "expectedSha256 must be a 64-character hex SHA-256 digest");
  }
  if (expectedSha256.toLowerCase() !== currentSha256.toLowerCase()) {
    return fail("CONFLICT", `${label} changed on disk (expected sha256 mismatch)`, currentSha256);
  }
  return null;
}
function deriveRigValidationOptions(rig) {
  const actionIds = isPlainObject2(rig.actions) ? Object.keys(rig.actions) : void 0;
  const itemIds = [];
  if (isPlainObject2(rig.weapons)) itemIds.push(...Object.keys(rig.weapons));
  if (isPlainObject2(rig.hats)) itemIds.push(...Object.keys(rig.hats));
  return {
    ...actionIds !== void 0 ? { actionIds } : {},
    itemIds
  };
}
function validateOverridesSafe(overrides, options = {}) {
  try {
    return { ok: true, value: validateSlotOverrides(overrides, options) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const issues = error instanceof Error && "issues" in error && Array.isArray(error.issues) ? error.issues.slice(0, 3).map((issue) => {
      const item = isPlainObject2(issue) ? issue : {};
      return `${String(item.path ?? "$")}: ${String(item.message ?? "invalid")}`;
    }).join("; ") : "";
    return fail("SLOTS_INVALID", issues ? `${message} (${issues})` : message);
  }
}
function parseSlotsStore(raw) {
  if (!isPlainObject2(raw) || raw.schemaVersion !== SLOTS_STORE_SCHEMA || !isPlainObject2(raw.rigs)) {
    throw makeCodedError("INVALID_SCHEMA", `slots file must use "${SLOTS_STORE_SCHEMA}" with a rigs object`);
  }
  const rigs = /* @__PURE__ */ Object.create(null);
  for (const [rigId, entry] of Object.entries(raw.rigs)) {
    if (!isValidRigId(rigId)) {
      throw makeCodedError("SLOTS_INVALID", `slots store contains invalid rig id "${rigId}"`);
    }
    rigs[rigId] = validateSlotOverrides(entry);
  }
  return rigs;
}
function writeRigSlotOverrides(options) {
  if (typeof options.path === "string" && options.path.startsWith("builtin:")) {
    return fail("INVALID_INPUT", "built-in demo rigs are read-only and cannot be saved");
  }
  const useMultiRoot = options.workspaceRoots !== void 0 && options.workspaceRoots.length > 0;
  const target = useMultiRoot ? resolveWorkspaceSafeTargetInRoots(options.workspaceRoots, options.path) : validateRigFileTarget(options.workspaceRoot, options.path);
  if (!target.ok) return target;
  if (useMultiRoot && !hasRigExtension(target.relPath)) {
    return fail("INVALID_INPUT", "rig path must end with .json, .rig.json, or .pxsrig");
  }
  const precheck = verifyTargetNoFollow(target, true);
  if (precheck) return precheck;
  const read = readRegularFileNoFollow(target.targetPath, MAX_RIG_BYTES);
  if (!read.ok) return read;
  const currentSha256 = sha256Hex(read.buffer);
  const conflict = checkExpectedSha256(options.expectedSha256, currentSha256, "rig file");
  if (conflict) return conflict;
  let rig;
  try {
    rig = JSON.parse(read.buffer.toString("utf8"));
  } catch {
    return fail("INVALID_JSON", "rig file is not valid JSON");
  }
  if (!isPlainObject2(rig) || rig.schemaVersion !== RIG_SCHEMA) {
    return fail("INVALID_SCHEMA", `rig schemaVersion must be "${RIG_SCHEMA}"`);
  }
  const validated = validateOverridesSafe(options.overrides, deriveRigValidationOptions(rig));
  if (!validated.ok) return validated;
  const updated = { ...rig, slotOverrides: validated.value };
  const payload = Buffer.from(JSON.stringify(updated), "utf8");
  if (payload.byteLength > MAX_RIG_BYTES) {
    return fail("TOO_LARGE", `updated rig is ${payload.byteLength} bytes, exceeding the 10 MiB limit`);
  }
  const recheckTarget = validateRigFileTarget(target.workspaceRoot, target.relPath);
  if (!recheckTarget.ok) return recheckTarget;
  if (recheckTarget.targetPath !== target.targetPath || recheckTarget.parentReal !== target.parentReal) {
    return fail("SYMLINK_ESCAPE", "rig file path identity changed before write");
  }
  const writeError = writeRegularFileNoFollow(recheckTarget, payload, {
    existed: true,
    dev: read.dev,
    ino: read.ino,
    sha256: currentSha256,
    maxBytes: MAX_RIG_BYTES
  });
  if (writeError) return writeError;
  return {
    ok: true,
    target: "rig",
    path: formatResultPath(recheckTarget, options.workspaceRoots),
    sha256: sha256Hex(payload),
    bytes: payload.byteLength,
    slotOverrides: validated.value
  };
}
function writeSlotsFileOverrides(options) {
  if (typeof options.path === "string" && options.path.startsWith("builtin:")) {
    return fail("INVALID_INPUT", "built-in demo rigs are read-only and cannot be saved");
  }
  if (options.rigId !== void 0 && (typeof options.rigId !== "string" || !isValidRigId(options.rigId))) {
    return fail("INVALID_INPUT", "rigId must be a non-reserved [a-z0-9_]{1,64} identifier");
  }
  const useMultiRoot = options.workspaceRoots !== void 0 && options.workspaceRoots.length > 0;
  const target = useMultiRoot ? resolveWorkspaceSafeTargetInRoots(options.workspaceRoots, options.path) : resolveWorkspaceSafeTarget(options.workspaceRoot, options.path);
  if (!target.ok) return target;
  const precheck = verifyTargetNoFollow(target, false);
  if (precheck) return precheck;
  const validated = validateOverridesSafe(options.overrides);
  if (!validated.ok) return validated;
  const maxBytes = options.rigId === void 0 ? MAX_SINGLE_SLOTS_BYTES : MAX_SLOTS_STORE_BYTES;
  let existingRaw = void 0;
  let snapshot = { existed: false, maxBytes };
  const existingRead = readRegularFileNoFollow(target.targetPath, maxBytes);
  if (!existingRead.ok) {
    if (existingRead.code !== "NOT_FOUND") return existingRead;
    if (options.expectedSha256 !== void 0) {
      return fail("CONFLICT", "slots file does not exist (expected sha256 mismatch)", "");
    }
  } else {
    const currentSha256 = sha256Hex(existingRead.buffer);
    const conflict = checkExpectedSha256(options.expectedSha256, currentSha256, "slots file");
    if (conflict) return conflict;
    snapshot = {
      existed: true,
      dev: existingRead.dev,
      ino: existingRead.ino,
      sha256: currentSha256,
      maxBytes
    };
    try {
      existingRaw = JSON.parse(existingRead.buffer.toString("utf8"));
    } catch {
      return fail("INVALID_JSON", "existing slots file is not valid JSON");
    }
  }
  let payloadText;
  if (options.rigId === void 0) {
    payloadText = `${JSON.stringify(validated.value)}
`;
  } else {
    if (isPlainObject2(existingRaw) && existingRaw.schemaVersion === "pxs-slot-overrides/1") {
      return fail("INVALID_SCHEMA", "cannot write rigId entry into a single-rig pxs-slot-overrides/1 file");
    }
    let store;
    if (existingRaw === void 0) {
      store = /* @__PURE__ */ Object.create(null);
    } else {
      try {
        store = parseSlotsStore(existingRaw);
      } catch (error) {
        const code = error instanceof Error && "code" in error ? error.code : "INVALID_SCHEMA";
        return fail(code, error instanceof Error ? error.message : String(error));
      }
    }
    store[options.rigId] = validated.value;
    payloadText = `${JSON.stringify({ schemaVersion: SLOTS_STORE_SCHEMA, rigs: store })}
`;
  }
  const payload = Buffer.from(payloadText, "utf8");
  if (payload.byteLength > maxBytes) {
    return fail(
      "TOO_LARGE",
      `slots payload is ${payload.byteLength} bytes, exceeding the ${options.rigId === void 0 ? "64 KiB" : "1 MiB"} limit`
    );
  }
  const recheckTarget = resolveWorkspaceSafeTarget(target.workspaceRoot, target.relPath);
  if (!recheckTarget.ok) return recheckTarget;
  if (recheckTarget.targetPath !== target.targetPath || recheckTarget.parentReal !== target.parentReal) {
    return fail("SYMLINK_ESCAPE", "slots file path identity changed before write");
  }
  const writeError = writeRegularFileNoFollow(recheckTarget, payload, snapshot);
  if (writeError) return writeError;
  return {
    ok: true,
    target: "slots_file",
    path: formatResultPath(recheckTarget, options.workspaceRoots),
    ...options.rigId !== void 0 ? { rigId: options.rigId } : {},
    sha256: sha256Hex(payload),
    bytes: payload.byteLength,
    slotOverrides: validated.value
  };
}

// packages/studio/src/tools.ts
var RIG_SCAN_EXTENSIONS = [".json", ".rig.json", ".pxsrig"];
var DEFAULT_WORKSPACE_SCAN_DIRS = [".pxs-gen", "public/rigs", "packages/pipeline/rigs"];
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
      description: "Built-in demo rig id from packages/pipeline/rigs/rigs-manifest.json."
    }
  },
  additionalProperties: false
};
var READ_RIG_INPUT_SCHEMA = {
  type: "object",
  properties: {
    path: RIG_SOURCE_INPUT_SCHEMA.properties.path,
    rigId: RIG_SOURCE_INPUT_SCHEMA.properties.rigId,
    includeVfxBank: {
      type: "boolean",
      description: "When true, UI-capable peers also receive the bundled vfx-bank/1 JSON in structuredContent.vfxBank. May be called alone without path or rigId."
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
    description: "App-only helper that reads and validates a pxs-rig-character/1 rig bundle from a workspace path (.json, .rig.json, .pxsrig) or a built-in demo rigId, and can optionally return the bundled vfx-bank/1 JSON on demand (includeVfxBank: true, alone or with a rig). Returns a concise text summary; UI-capable peers (negotiated io.modelcontextprotocol/ui) also receive the full rig JSON in structuredContent.rig and/or structuredContent.vfxBank, while non-UI peers receive only the summary and lightweight metadata.",
    inputSchema: READ_RIG_INPUT_SCHEMA,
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
  },
  {
    name: "pxs_save_rig_overrides",
    description: 'App-only helper that validates and persists pxs-slot-overrides/1 into a workspace rig file (target="rig") or a slots file/store (target="slots_file") with containment, symlink refusal, and optional SHA-256 optimistic concurrency.',
    inputSchema: {
      type: "object",
      properties: {
        target: { type: "string", enum: ["rig", "slots_file"] },
        path: { type: "string" },
        rigId: { type: "string" },
        overrides: { type: "object" },
        expectedSha256: { type: "string" }
      },
      required: ["target", "path", "overrides"],
      additionalProperties: false
    },
    _meta: { ui: { visibility: ["app"] } }
  }
];
function textResult(text, structuredContent) {
  return { content: [{ type: "text", text }], structuredContent };
}
function errorResult(code, message, extra) {
  return {
    isError: true,
    content: [{ type: "text", text: `ERROR ${code}: ${message}` }],
    structuredContent: { error: { code, message, ...extra ?? {} } }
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
function activeRootsOf(ctx) {
  return normalizeWorkspaceRoots(ctx.workspaceRoot, ctx.workspaceRoots);
}
function pluginRootHint(roots, pluginRoot) {
  if (roots.length !== 1) return null;
  try {
    if (realpathSync3(roots[0]) !== realpathSync3(pluginRoot)) return null;
  } catch {
    return null;
  }
  return `Note: Resolved workspace root is the plugin directory (${boundPath(roots[0])}). To browse another project, advertise MCP roots or set PXS_WORKSPACE_ROOT.`;
}
function loadRigArgs(args, ctx) {
  const roots = activeRootsOf(ctx);
  return loadRigSource({
    ...args.path !== void 0 ? { path: args.path } : {},
    ...args.rigId !== void 0 ? { rigId: args.rigId } : {},
    workspaceRoot: roots[0],
    workspaceRoots: roots,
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
  const invalid = rejectUnknownArgs(args, ["path", "rigId", "includeVfxBank"]);
  if (invalid) return invalid;
  const typeError = validateStringArgs(args, ["path", "rigId"]);
  if (typeError) return typeError;
  if (args.includeVfxBank !== void 0 && typeof args.includeVfxBank !== "boolean") {
    return errorResult("INVALID_INPUT", "includeVfxBank must be a boolean");
  }
  const wantsVfxBank = args.includeVfxBank === true;
  const includeFull = ctx.uiCapable === true;
  if (wantsVfxBank && args.path === void 0 && args.rigId === void 0) {
    const vfxLoaded = loadBuiltinVfxBank(ctx.pluginRoot);
    if (!vfxLoaded.ok) return errorResult(vfxLoaded.code, vfxLoaded.message);
    const summary = includeFull ? `VFX bank: ${VFX_BANK_SCHEMA} (${vfxLoaded.assetCount} assets, ${vfxLoaded.bytes} bytes).
Full VFX bank JSON is in structuredContent.vfxBank.` : `VFX bank: ${VFX_BANK_SCHEMA} (${vfxLoaded.assetCount} assets, ${vfxLoaded.bytes} bytes).
Full VFX bank JSON is omitted for non-UI peers.`;
    return textResult(summary, {
      schemaVersion: VFX_BANK_SCHEMA,
      assetCount: vfxLoaded.assetCount,
      bytes: vfxLoaded.bytes,
      ...includeFull ? { vfxBank: vfxLoaded.vfxBank } : {}
    });
  }
  const loaded = loadRigArgs(args, ctx);
  if (!loaded.ok) return errorResult(loaded.code, loaded.message);
  let vfxBank;
  let vfxSummary;
  if (wantsVfxBank) {
    const vfxLoaded = loadBuiltinVfxBank(ctx.pluginRoot);
    if (!vfxLoaded.ok) return errorResult(vfxLoaded.code, vfxLoaded.message);
    vfxSummary = includeFull ? `VFX bank: ${VFX_BANK_SCHEMA} (${vfxLoaded.assetCount} assets, ${vfxLoaded.bytes} bytes) in structuredContent.vfxBank.` : `VFX bank: ${VFX_BANK_SCHEMA} (${vfxLoaded.assetCount} assets, ${vfxLoaded.bytes} bytes); full JSON omitted for non-UI peers.`;
    if (includeFull) vfxBank = vfxLoaded.vfxBank;
  }
  const lines = [
    summarizeRig(loaded.rig, loaded),
    includeFull ? "Full rig JSON is in structuredContent.rig." : "Full rig JSON is omitted for non-UI peers."
  ];
  if (vfxSummary) lines.push(vfxSummary);
  return textResult(lines.join("\n"), {
    id: boundIdentifier(loaded.source.id),
    schemaVersion: loaded.schemaVersion,
    bytes: loaded.bytes,
    source: boundSource(loaded.source),
    ...loaded.sha256 !== void 0 ? { sha256: loaded.sha256 } : {},
    ...includeFull ? { rig: loaded.rig } : {},
    ...vfxBank !== void 0 ? { vfxBank } : {}
  });
}
function isWithin3(root, candidate) {
  const rel = relative3(root, candidate);
  return rel === "" || !rel.startsWith("..") && !isAbsolute3(rel);
}
function sourceFailure(code, message) {
  return { ok: false, code, message };
}
function validateStudioArg(value, key, workspaceRoots) {
  if (typeof value !== "string" || value.trim().length === 0) {
    return errorResult("INVALID_INPUT", `${key} must be a non-empty string`);
  }
  let failure2;
  try {
    failure2 = validateRigSourcePath(value, workspaceRoots[0], workspaceRoots);
  } catch {
    return errorResult("NOT_FOUND", "workspace root does not exist");
  }
  return failure2 ? errorResult(failure2.code, `${key}: ${failure2.message}`) : null;
}
function listBuiltinRigs(pluginRoot) {
  const manifestPath = join6(resolve4(pluginRoot), "packages", "pipeline", "rigs", "rigs-manifest.json");
  let manifest;
  try {
    manifest = JSON.parse(readFileSync5(manifestPath, "utf8"));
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
function resolveWorkspaceDir(rawDir, workspaceRoots, primaryOverride) {
  const roots = resolveExistingWorkspaceRoots(workspaceRoots);
  if (roots.length === 0) {
    return sourceFailure("NOT_FOUND", "workspace root does not exist");
  }
  if (isAbsolute3(rawDir)) {
    const lexical = resolve4(rawDir);
    if (!existsSync3(lexical)) {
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
      realDir = realpathSync3(lexical);
    } catch {
      return sourceFailure("NOT_FOUND", "workspace rig directory not found");
    }
    const matched = roots.find((root) => isWithin3(root.realRoot, realDir));
    if (!matched) {
      const lexicalInside = roots.some((root) => isWithin3(root.realRoot, lexical) || isWithin3(root.lexicalRoot, lexical));
      return sourceFailure(
        lexicalInside ? "SYMLINK_ESCAPE" : "OUT_OF_BOUNDS",
        lexicalInside ? "dir symlink escapes the workspace root" : "dir escapes the workspace root"
      );
    }
    return {
      ok: true,
      root: matched.realRoot,
      dir: realDir,
      isPrimary: primaryOverride ?? matched.isPrimary
    };
  }
  for (const root of roots) {
    const lexical = resolve4(root.lexicalRoot, rawDir);
    if (!existsSync3(lexical)) continue;
    let stat;
    try {
      stat = statSync2(lexical);
    } catch {
      continue;
    }
    if (!stat.isDirectory()) {
      return sourceFailure("INVALID_INPUT", "dir must be a directory");
    }
    let realDir;
    try {
      realDir = realpathSync3(lexical);
    } catch {
      continue;
    }
    if (!isWithin3(root.realRoot, realDir)) {
      return sourceFailure("SYMLINK_ESCAPE", "dir symlink escapes the workspace root");
    }
    return {
      ok: true,
      root: root.realRoot,
      dir: realDir,
      isPrimary: primaryOverride ?? root.isPrimary
    };
  }
  return sourceFailure("NOT_FOUND", "workspace rig directory not found");
}
function scanWorkspaceRigs(scan, options = {}) {
  const rigs = [];
  const budget = options.budget || { entries: 0, dirs: 0, files: 0, bytes: 0 };
  const seenRealPaths = options.seenRealPaths ?? /* @__PURE__ */ new Set();
  const includePxsGen = options.includePxsGen === true;
  const pending = [{ dir: scan.dir, depth: 0 }];
  let capped = false;
  while (pending.length > 0 && rigs.length < MAX_WORKSPACE_RIGS && !capped) {
    if (budget.dirs >= MAX_SCAN_DIRS) break;
    const current = pending.pop();
    budget.dirs++;
    let entries;
    try {
      entries = readdirSync2(current.dir, { withFileTypes: true });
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
      const full = join6(current.dir, entry.name);
      if (entry.isDirectory()) {
        if (current.depth < MAX_SCAN_DEPTH) pending.push({ dir: full, depth: current.depth + 1 });
        continue;
      }
      if (!entry.isFile() && !entry.isSymbolicLink()) continue;
      const lower = entry.name.toLowerCase();
      if (!RIG_SCAN_EXTENSIONS.some((extension) => lower.endsWith(extension))) continue;
      const relPath = relative3(scan.root, full);
      if (relPath.length === 0 || relPath.startsWith("..") || isAbsolute3(relPath)) continue;
      if (budget.files >= MAX_SCAN_FILES) {
        capped = true;
        break;
      }
      let fileSize;
      let realFull;
      try {
        fileSize = statSync2(full).size;
        realFull = realpathSync3(full);
      } catch {
        continue;
      }
      if (seenRealPaths.has(realFull)) continue;
      if (fileSize > MAX_RIG_BYTES) continue;
      if (budget.bytes + fileSize > MAX_SCAN_BYTES) {
        capped = true;
        break;
      }
      budget.files++;
      budget.bytes += fileSize;
      const loaded = loadRigSource({ path: relPath, workspaceRoot: scan.root });
      if (!loaded.ok) continue;
      seenRealPaths.add(realFull);
      const displayPath = scan.isPrimary ? relPath : join6(scan.root, relPath);
      rigs.push({
        id: boundIdentifier(loaded.source.id),
        path: exactPath(displayPath),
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
function scanDefaultWorkspaceRigs(workspaceRoots) {
  const rigs = [];
  const seenPaths = /* @__PURE__ */ new Set();
  const seenRealPaths = /* @__PURE__ */ new Set();
  const seenDirs = /* @__PURE__ */ new Set();
  const budget = { entries: 0, dirs: 0, files: 0, bytes: 0 };
  const roots = resolveExistingWorkspaceRoots(workspaceRoots);
  for (const root of roots) {
    if (rigs.length >= MAX_WORKSPACE_RIGS) break;
    for (const relDir of DEFAULT_WORKSPACE_SCAN_DIRS) {
      if (rigs.length >= MAX_WORKSPACE_RIGS) break;
      let resolved;
      try {
        resolved = resolveWorkspaceDir(relDir, [root.realRoot], root.isPrimary);
      } catch {
        continue;
      }
      if (!resolved.ok || seenDirs.has(resolved.dir)) continue;
      seenDirs.add(resolved.dir);
      for (const rig of scanWorkspaceRigs(
        { root: resolved.root, dir: resolved.dir, isPrimary: resolved.isPrimary },
        { budget, seenRealPaths }
      )) {
        if (seenPaths.has(rig.path)) continue;
        seenPaths.add(rig.path);
        rigs.push(rig);
        if (rigs.length >= MAX_WORKSPACE_RIGS) break;
      }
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
  const roots = activeRootsOf(ctx);
  let focus = null;
  if (typeof args.path === "string") {
    const err = validateStudioArg(args.path, "path", roots);
    if (err) return err;
    const loaded = loadRigSource({ path: args.path, workspaceRoot: roots[0], workspaceRoots: roots });
    if (!loaded.ok) return errorResult(loaded.code, loaded.message);
    focus = summarizeWorkspaceRig(loaded, args.path);
  }
  let workspaceRigs = [];
  const explicitDir = typeof args.dir === "string";
  if (explicitDir) {
    const err = validateStudioArg(args.dir, "dir", roots);
    if (err) return err;
    const resolved = resolveWorkspaceDir(args.dir, roots);
    if (!resolved.ok) return errorResult(resolved.code, resolved.message);
    workspaceRigs = scanWorkspaceRigs(
      { root: resolved.root, dir: resolved.dir, isPrimary: resolved.isPrimary },
      { includePxsGen: true }
    );
  } else {
    workspaceRigs = scanDefaultWorkspaceRigs(roots);
  }
  if (focus) {
    const focused = focus;
    workspaceRigs = [focused, ...workspaceRigs.filter((rig) => rig.path !== focused.path)];
  }
  const builtinRigs = listBuiltinRigs(ctx.pluginRoot);
  const modularRigs = listBuiltinModularRigs(ctx.pluginRoot);
  const builtinShown = builtinRigs.slice(0, 12).map((rig) => rig.id).join(", ") || "none";
  const lines = [
    "PXS Studio is ready in the side panel (aux_pane) and full page (global).",
    `Resource: ${UI_RESOURCE_URIS.studio}`,
    `Built-in demo rigs (${builtinRigs.length}): ${builtinShown}${builtinRigs.length > 12 ? ", ..." : ""} (default ${DEFAULT_RIG_ID}).`
  ];
  if (modularRigs.length > 0) {
    const modularShown = modularRigs.slice(0, 12).map((rig) => rig.id).join(", ");
    lines.push(`Modular 64x64 built-in rigs (${modularRigs.length}): ${modularShown}${modularRigs.length > 12 ? ", ..." : ""}.`);
  }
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
  const hint = pluginRootHint(roots, ctx.pluginRoot);
  if (hint) lines.push(hint);
  return textResult(lines.join("\n"), {
    resourceUri: UI_RESOURCE_URIS.studio,
    entrypoints: ["aux_pane", "global"],
    builtinRigs,
    modularRigs,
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
  const roots = activeRootsOf(ctx);
  let workspaceRigs = [];
  const explicitDir = typeof args.dir === "string";
  if (explicitDir) {
    const err = validateStudioArg(args.dir, "dir", roots);
    if (err) return err;
    const resolved = resolveWorkspaceDir(args.dir, roots);
    if (!resolved.ok) return errorResult(resolved.code, resolved.message);
    workspaceRigs = scanWorkspaceRigs(
      { root: resolved.root, dir: resolved.dir, isPrimary: resolved.isPrimary },
      { includePxsGen: true }
    );
  } else {
    workspaceRigs = scanDefaultWorkspaceRigs(roots);
  }
  const builtinRigs = listBuiltinRigs(ctx.pluginRoot);
  const modularRigs = listBuiltinModularRigs(ctx.pluginRoot);
  const builtinShown = builtinRigs.slice(0, 12).map((rig) => rig.id).join(", ") || "none";
  const lines = [
    `Built-in demo rigs (${builtinRigs.length}): ${builtinShown}${builtinRigs.length > 12 ? ", ..." : ""}.`,
    explicitDir ? `Workspace rigs (${workspaceRigs.length}) in ${boundPath(args.dir)}.` : `Workspace rigs (${workspaceRigs.length}) auto-scanned from ${DEFAULT_WORKSPACE_SCAN_DIRS.join(", ")}.`
  ];
  if (modularRigs.length > 0) {
    const modularShown = modularRigs.slice(0, 12).map((rig) => rig.id).join(", ");
    lines.splice(1, 0, `Modular 64x64 built-in rigs (${modularRigs.length}): ${modularShown}${modularRigs.length > 12 ? ", ..." : ""}.`);
  }
  const hint = pluginRootHint(roots, ctx.pluginRoot);
  if (hint) lines.push(hint);
  return textResult(lines.join("\n"), {
    builtinRigs,
    modularRigs,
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
function callSaveRigOverrides(args, ctx) {
  if (ctx.uiCapable !== true) {
    return errorResult("FORBIDDEN", "pxs_save_rig_overrides requires a UI-capable peer (io.modelcontextprotocol/ui)");
  }
  const invalid = rejectUnknownArgs(args, ["target", "path", "rigId", "overrides", "expectedSha256"]);
  if (invalid) return invalid;
  const target = args.target;
  if (target !== "rig" && target !== "slots_file") {
    return errorResult("INVALID_INPUT", 'target must be "rig" or "slots_file"');
  }
  const rawPath = args.path;
  if (typeof rawPath !== "string" || rawPath.trim().length === 0) {
    return errorResult("INVALID_INPUT", "path must be a non-empty string");
  }
  if (rawPath.trimStart().startsWith("builtin:")) {
    return errorResult("INVALID_INPUT", "built-in demo rigs are read-only and cannot be saved");
  }
  if (args.rigId !== void 0 && typeof args.rigId !== "string") {
    return errorResult("INVALID_INPUT", "rigId must be a string");
  }
  if (args.expectedSha256 !== void 0 && typeof args.expectedSha256 !== "string") {
    return errorResult("INVALID_INPUT", "expectedSha256 must be a string");
  }
  if (args.overrides === null || typeof args.overrides !== "object" || Array.isArray(args.overrides)) {
    return errorResult("INVALID_INPUT", "overrides must be a JSON object");
  }
  if (target === "rig" && args.rigId !== void 0) {
    return errorResult("INVALID_INPUT", 'rigId is only supported when target is "slots_file"');
  }
  const roots = activeRootsOf(ctx);
  const outcome = target === "rig" ? writeRigSlotOverrides({
    workspaceRoot: roots[0],
    workspaceRoots: roots,
    path: rawPath,
    overrides: args.overrides,
    ...args.expectedSha256 !== void 0 ? { expectedSha256: args.expectedSha256 } : {}
  }) : writeSlotsFileOverrides({
    workspaceRoot: roots[0],
    workspaceRoots: roots,
    path: rawPath,
    overrides: args.overrides,
    ...args.rigId !== void 0 ? { rigId: args.rigId } : {},
    ...args.expectedSha256 !== void 0 ? { expectedSha256: args.expectedSha256 } : {}
  });
  if (!outcome.ok) {
    return errorResult(
      outcome.code,
      outcome.message,
      outcome.currentSha256 !== void 0 ? { currentSha256: outcome.currentSha256 } : void 0
    );
  }
  const summary = `Saved slotOverrides to ${boundPath(outcome.path)} (${outcome.target}, ${outcome.bytes} bytes, sha256=${outcome.sha256.slice(0, 12)}).`;
  return textResult(summary, {
    ok: true,
    target: outcome.target,
    path: exactPath(outcome.path),
    ...outcome.rigId !== void 0 ? { rigId: boundIdentifier(outcome.rigId) } : {},
    sha256: outcome.sha256,
    bytes: outcome.bytes,
    slotOverrides: outcome.slotOverrides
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
    case "pxs_save_rig_overrides":
      return callSaveRigOverrides(args, ctx);
    case "pxs_view_rig_file":
      return callViewRigFile(args);
    default:
      return null;
  }
}

// packages/studio/src/server.ts
var PLUGIN_ROOT = resolve5(dirname6(fileURLToPath3(import.meta.url)), "..");
var SERVER_NAME = "pxs-mcp-studio";
var LATEST_PROTOCOL_VERSION = "2025-11-25";
var SUPPORTED_PROTOCOL_VERSIONS = [LATEST_PROTOCOL_VERSION, "2025-06-18", "2025-03-26", "2024-11-05", "2024-10-07"];
var UI_EXTENSION = "io.modelcontextprotocol/ui";
var ROOTS_REQUEST_TIMEOUT_MS = 1500;
var peerUiCapable = false;
var peerSupportsRoots = false;
var mcpWorkspaceRoots = [];
var rootsFetched = false;
var rootsDirty = false;
var rootsGeneration = 0;
var activeRootsFetch = null;
var nextServerRequestId = 1;
var pendingServerRequests = /* @__PURE__ */ new Map();
function objectOrEmpty(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function isObjectRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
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
function clearPendingServerRequests() {
  for (const [id, pending] of pendingServerRequests) {
    clearTimeout(pending.timer);
    pendingServerRequests.delete(id);
    pending.resolve({ error: { code: -32e3, message: "connection closed" } });
  }
}
function sendServerRequest(method, params) {
  const id = `pxs-srv-${nextServerRequestId++}`;
  return new Promise((resolvePromise) => {
    const timer = setTimeout(() => {
      pendingServerRequests.delete(id);
      resolvePromise({ error: { code: -32e3, message: `timeout waiting for ${method}` } });
    }, ROOTS_REQUEST_TIMEOUT_MS);
    timer.unref();
    pendingServerRequests.set(id, { resolve: resolvePromise, timer });
    try {
      send({ jsonrpc: "2.0", id, method, ...params !== void 0 ? { params } : {} });
    } catch (error) {
      clearTimeout(timer);
      pendingServerRequests.delete(id);
      resolvePromise({ error: { code: -32e3, message: error instanceof Error ? error.message : String(error) } });
    }
  });
}
function normalizeExistingDirectory(rawPath) {
  if (rawPath.length === 0 || /[\u0000-\u001f\u007f]/.test(rawPath)) return null;
  const logical = resolve5(rawPath);
  try {
    const real = realpathSync4(logical);
    if (!statSync3(real).isDirectory()) return null;
    return { logical, real };
  } catch {
    return null;
  }
}
function parseRootEntryUri(rawUri) {
  if (typeof rawUri !== "string" || rawUri.trim().length === 0) return null;
  if (/[\u0000-\u001f\u007f]/.test(rawUri)) return null;
  try {
    const parsed = new URL(rawUri);
    if (parsed.protocol !== "file:") return null;
    return fileURLToPath3(parsed);
  } catch {
    return null;
  }
}
function parseMcpRootsResult(result) {
  if (!isObjectRecord(result) || !Array.isArray(result.roots)) return [];
  const out = [];
  const seenReal = /* @__PURE__ */ new Set();
  for (const entry of result.roots) {
    if (!isObjectRecord(entry)) continue;
    const fsPath = parseRootEntryUri(entry.uri);
    if (fsPath === null) continue;
    const dir = normalizeExistingDirectory(fsPath);
    if (!dir || seenReal.has(dir.real)) continue;
    seenReal.add(dir.real);
    out.push(dir.logical);
  }
  return out;
}
function resolveEnvWorkspaceRoots(env = process.env) {
  const dedupeDirs = (candidates) => {
    const out = [];
    const seenReal = /* @__PURE__ */ new Set();
    for (const candidate of candidates) {
      const trimmed = candidate.trim();
      if (!trimmed) continue;
      const dir = normalizeExistingDirectory(trimmed);
      if (!dir || seenReal.has(dir.real)) continue;
      seenReal.add(dir.real);
      out.push(dir.logical);
    }
    return out;
  };
  const multi = env.PXS_WORKSPACE_ROOTS;
  if (typeof multi === "string" && multi.trim().length > 0) {
    const parsed = dedupeDirs(multi.split(delimiter));
    if (parsed.length > 0) return parsed;
  }
  const single = env.PXS_WORKSPACE_ROOT;
  if (typeof single === "string" && single.trim().length > 0) {
    const parsed = dedupeDirs([single]);
    if (parsed.length > 0) return parsed;
  }
  return [];
}
function resolveActiveWorkspaceRoots() {
  if (mcpWorkspaceRoots.length > 0) return [...mcpWorkspaceRoots];
  const envRoots = resolveEnvWorkspaceRoots();
  if (envRoots.length > 0) return envRoots;
  return [process.cwd()];
}
function startRootsRefresh() {
  const generation = rootsGeneration;
  rootsDirty = false;
  const current = (async () => {
    const response = await sendServerRequest("roots/list");
    if (generation !== rootsGeneration) return;
    if (response.error !== void 0) {
      mcpWorkspaceRoots = [];
    } else {
      mcpWorkspaceRoots = parseMcpRootsResult(response.result);
    }
    rootsFetched = true;
  })();
  activeRootsFetch = current;
  current.finally(() => {
    if (activeRootsFetch === current) {
      activeRootsFetch = null;
    }
  });
  return current;
}
async function ensureRootsReady() {
  while (peerSupportsRoots && (activeRootsFetch !== null || !rootsFetched || rootsDirty)) {
    const pending = activeRootsFetch ?? startRootsRefresh();
    await pending;
  }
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
  const uiExt = extensions[UI_EXTENSION];
  const hasUiExtension = typeof uiExt === "object" && uiExt !== null && !Array.isArray(uiExt);
  peerUiCapable = hasUiExtension;
  peerSupportsRoots = isObjectRecord(capabilities.roots);
  mcpWorkspaceRoots = [];
  rootsFetched = false;
  rootsDirty = false;
  rootsGeneration++;
  activeRootsFetch = null;
  clearPendingServerRequests();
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
    instructions: "PXS-Rig tools: pxs_preview_rig previews a rig inline in chat, pxs_open_studio opens the side panel or full-page studio, pxs_view_rig_file opens a .pxsrig file in the PXS-Rig viewer, pxs_read_rig (app-only) fetches the rig JSON for UI peers, pxs_list_rigs (app-only) lists built-in and workspace rigs, and pxs_save_rig_overrides (app-only) validates and writes pxs-slot-overrides/1 to a workspace rig or slots file."
  };
}
async function handleToolsCall(params) {
  const request = objectOrEmpty(params);
  if (typeof request.name !== "string") {
    return { error: { code: -32602, message: "Invalid params: tools/call requires a string tool name" } };
  }
  await ensureRootsReady();
  const roots = resolveActiveWorkspaceRoots();
  const result = callTool(request.name, request.arguments, {
    workspaceRoot: roots[0],
    workspaceRoots: roots,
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
async function handleRequest(method, params) {
  switch (method) {
    case "initialize":
      return { result: handleInitialize(params) };
    case "ping":
      return { result: {} };
    case "tools/list":
      return { result: { tools: TOOLS } };
    case "tools/call":
      return await handleToolsCall(params);
    case "resources/list":
      return { result: { resources: listUiResources() } };
    case "resources/read":
      return handleResourcesRead(params);
    default:
      return { error: { code: -32601, message: `Method not found: ${method}` } };
  }
}
async function dispatchRequest(id, method, params) {
  try {
    const outcome = await handleRequest(method, params);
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
function handleNotification(method) {
  if (method === "notifications/initialized") {
    if (peerSupportsRoots && !rootsFetched && activeRootsFetch === null) {
      void startRootsRefresh();
    }
  } else if (method === "notifications/roots/list_changed") {
    if (peerSupportsRoots) {
      rootsGeneration++;
      rootsDirty = true;
      void startRootsRefresh();
    }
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
  if (typeof message.method !== "string" && ("result" in message || "error" in message)) {
    if (typeof message.id === "number" || typeof message.id === "string") {
      const pending = pendingServerRequests.get(message.id);
      if (pending) {
        clearTimeout(pending.timer);
        pendingServerRequests.delete(message.id);
        pending.resolve({ result: message.result, error: message.error });
      }
    }
    return;
  }
  if (message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    sendError(typeof message.id === "number" || typeof message.id === "string" ? message.id : null, -32600, "Invalid Request");
    return;
  }
  if (message.id === void 0 || message.id === null) {
    handleNotification(message.method);
    return;
  }
  const id = typeof message.id === "number" || typeof message.id === "string" ? message.id : null;
  void dispatchRequest(id, message.method, message.params);
}
var input = createInterface({ input: process.stdin, crlfDelay: Infinity });
input.on("line", handleLine);
input.on("close", clearPendingServerRequests);
