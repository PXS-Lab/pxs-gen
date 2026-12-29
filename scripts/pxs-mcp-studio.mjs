// <define:__PXS_UI_HTML__>
var define_PXS_UI_HTML_default = { "file-viewer.html": '<!DOCTYPE html><html lang="en" data-theme="dark"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="color-scheme" content="light dark" /><title>PXS-Rig Viewer</title><style>*{box-sizing:border-box}[hidden]{display:none!important}html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:var(--shell)}body{font-family:var(--font-sans);color:var(--ink);font-size:12px;line-height:1.45}button,select,input{font-family:inherit}button:disabled,select:disabled{cursor:not-allowed;opacity:.42}#viewer{position:relative;display:flex;flex-direction:column;width:100%;height:100vh;margin:0;padding:0;background:var(--shell);color:var(--ink);overflow:hidden}.file-header{height:44px;padding:0 12px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0}.header-left{min-width:0;display:flex;align-items:center;gap:8px;flex:1 1 auto}#file-name{font-size:13px;font-weight:600;min-width:0}#status{font-size:12px;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#status.error{color:var(--danger)}.header-actions{display:flex;align-items:center;gap:4px;flex-shrink:0}.header-btn{height:26px;padding:0 8px;font-size:12px;font-weight:400;white-space:nowrap}#error{margin:16px;padding:12px;border:1px solid var(--danger);border-radius:var(--r-md);background:var(--danger-soft);color:var(--ink);font-size:12px;line-height:1.45;overflow-wrap:anywhere;flex-shrink:0}#conflict-banner{flex-shrink:0;border-bottom:1px solid var(--line)}.conflict-copy{display:flex;align-items:flex-start;gap:8px;min-width:0;flex:1 1 auto}.conflict-copy-text{display:flex;flex-direction:column;gap:4px;min-width:0}#conflict-detail{font-size:11px;color:var(--ink-2);overflow-wrap:anywhere}.reload-btn{flex-shrink:0}.save-bar{min-height:44px;padding:6px 12px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-shrink:0;background:var(--shell)}.save-status-group{display:flex;align-items:center;gap:8px;min-width:0;flex:1 1 auto;font-size:12px;color:var(--ink-2);flex-wrap:wrap}.dirty-dot{width:8px;height:8px;border-radius:50%;background:var(--accent);display:inline-block;flex-shrink:0}#save-status{font-size:11px;color:var(--ink-2);overflow-wrap:anywhere}#save-outfit{flex-shrink:0}#overlay-scrim{position:absolute;inset:0;z-index:18;background:#00000057}.details-popover,.code-drawer{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:min(560px,calc(100% - 32px));z-index:20;display:flex;flex-direction:column;max-height:calc(100% - 64px);overflow:hidden}.code-meta{padding:8px 16px 0;font-size:11px;color:var(--ink-3)}</style><style id="pxs-atelier-shared">:root,[data-theme=dark]{--canvas: #0d0f13;--shell: #13161c;--surface: #1a1e26;--surface-hover: #232833;--surface-active: #2a303d;--line: #ffffff14;--line-strong: #ffffff24;--ink: #eef0f4;--ink-2: #98a1b2;--ink-3: #697386;--accent: #e5a94c;--accent-hover: #f0be6e;--accent-soft: #e5a94c24;--accent-ring: #e5a94c6b;--on-accent: #181207;--ok: #5bbd82;--ok-soft: #5bbd8221;--warn: #e5a94c;--warn-soft: #e5a94c21;--danger: #e06c65;--danger-soft: #e06c6521;--float-bg: #101319cc;--float-line: #ffffff1f;--float-ink: #eef0f4;--onion-prev: #38bdf8;--onion-next: #f59e0b;--inspect-cyan: #38bdf8;--inspect-gold: #e5a94c;--outline-auto: #090b10;--outline-charcoal: #1c1f26;--outline-umber: #3b2616;--outline-chalk: #f1efe9;--darkroom-center: #222735;--darkroom-mid: #141720;--darkroom-edge: #0c0e13;--darkroom-horizon: #ffffff38;--paper-base: #ebe1cd;--paper-center: #f4ecdc;--paper-mid: #e4d6bd;--paper-edge: #d8c7aa;--paper-grid: #5c432224;--paper-horizon: #5c43225c;--alpha-a: #1a1e26;--alpha-b: #252a35;--background-100: #13161c;--background-200: #1a1e26;--background-300: #232833;--gray-1000: #eef0f4;--gray-900: #98a1b2;--amber-700: #e5a94c;--red-700: #e06c65;color-scheme:dark}[data-theme=light]{--canvas: #f6f5f2;--shell: #ffffff;--surface: #efede8;--surface-hover: #e6e3dc;--surface-active: #dcd8cf;--line: #14161c17;--line-strong: #14161c29;--ink: #17191f;--ink-2: #5c6370;--ink-3: #7d8492;--accent: #b87014;--accent-hover: #9c5c0c;--accent-soft: #b870141a;--accent-ring: #b870145c;--on-accent: #ffffff;--ok: #267c4b;--ok-soft: #267c4b1a;--warn: #b87014;--warn-soft: #b870141a;--danger: #c0392b;--danger-soft: #c0392b17;--float-bg: #ffffffdb;--float-line: #14161c1f;--float-ink: #17191f;--onion-prev: #0284c7;--onion-next: #d97706;--inspect-cyan: #0284c7;--inspect-gold: #b87014;--outline-auto: #231a10;--outline-charcoal: #1c1f26;--outline-umber: #3b2616;--outline-chalk: #f1efe9;--darkroom-center: #222735;--darkroom-mid: #141720;--darkroom-edge: #0c0e13;--darkroom-horizon: #ffffff38;--paper-base: #ebe1cd;--paper-center: #f4ecdc;--paper-mid: #e4d6bd;--paper-edge: #d8c7aa;--paper-grid: #5c432224;--paper-horizon: #5c43225c;--alpha-a: #f0eee9;--alpha-b: #dedad1;--background-100: #ffffff;--background-200: #efede8;--background-300: #e6e3dc;--gray-1000: #17191f;--gray-900: #5c6370;--amber-700: #b87014;--red-700: #c0392b;color-scheme:light}:root{--font-sans: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;--font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;--r-xs: 4px;--r-sm: 6px;--r-md: 8px;--r-lg: 12px;--r-pill: 999px;--s-1: 4px;--s-2: 8px;--s-3: 12px;--s-4: 16px;--s-5: 20px;--ease: cubic-bezier(.22, 1, .36, 1);--dur-fast: .11s;--dur-cell: .12s;--dur-btn: .14s;--dur-toast: .16s;--shadow-pop: 0 12px 32px rgba(0, 0, 0, .5), 0 0 0 1px var(--line-strong);--shadow-toast: 0 8px 24px rgba(0, 0, 0, .35)}[data-theme=light]{--shadow-pop: 0 12px 28px rgba(20, 22, 28, .14), 0 0 0 1px var(--line-strong)}:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.pxs-mono{font-family:var(--font-mono);font-variant-numeric:tabular-nums}.pxs-truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pxs-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.pxs-stage{position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;user-select:none}.pxs-stage[data-backdrop=darkroom]{background:radial-gradient(circle at 50% 48%,var(--darkroom-center) 0%,var(--darkroom-mid) 55%,var(--darkroom-edge) 100%)}.pxs-stage[data-backdrop=paper]{background-color:var(--paper-base);background-image:radial-gradient(var(--paper-grid) 1px,transparent 1px),radial-gradient(circle at 50% 46%,var(--paper-center) 0%,var(--paper-mid) 72%,var(--paper-edge) 100%);background-size:12px 12px,100% 100%}.pxs-stage[data-backdrop=alpha]{background-color:var(--alpha-a);background-image:linear-gradient(45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(-45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(45deg,transparent 75%,var(--alpha-b) 75%),linear-gradient(-45deg,transparent 75%,var(--alpha-b) 75%);background-size:16px 16px;background-position:0 0,0 8px,8px -8px,-8px 0}.pxs-ground-line{position:absolute;left:-34%;right:-34%;top:var(--pxs-ground-top, 88%);height:1px;pointer-events:none;z-index:1;background:linear-gradient(90deg,transparent 0%,var(--darkroom-horizon) 22%,var(--darkroom-horizon) 78%,transparent 100%)}[data-backdrop=paper] .pxs-ground-line{height:0;background:none;border-top:1px dashed var(--paper-horizon)}[data-backdrop=alpha] .pxs-ground-line{display:none}.pxs-canvas{image-rendering:pixelated}.pxs-float{position:absolute;z-index:4;display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:var(--r-sm);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.pxs-backdrop-btn{flex:0 0 22px;width:22px;height:22px;padding:0;aspect-ratio:1;border:0;border-radius:50%;background:transparent;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color var(--dur-btn) var(--ease)}.pxs-backdrop-btn[aria-pressed=true]{box-shadow:inset 0 0 0 1.5px var(--accent)}.pxs-backdrop-btn .bd-swatch{flex:0 0 14px;width:14px;height:14px;aspect-ratio:1;border-radius:50%}.pxs-stage-rig-wrap{position:relative;z-index:2;display:inline-flex;align-items:center;justify-content:center;line-height:0}.pxs-swatch-dots{display:inline-flex;align-items:center;padding-left:4px}.pxs-swatch-dots i{width:8px;height:8px;border-radius:50%;display:block;margin-left:-4px;border:1px solid var(--shell)}.pxs-compass{display:inline-grid;grid-template-columns:repeat(3,20px);grid-template-rows:repeat(3,18px);gap:2px;padding:2px;border-radius:var(--r-sm);background:var(--surface);vertical-align:middle}.pxs-compass-cell{width:20px;height:18px;padding:0;border:0;border-radius:3px;font-family:var(--font-mono);font-size:8px;font-weight:600;letter-spacing:-.02em;color:var(--ink-2);background:transparent;display:inline-flex;align-items:center;justify-content:center;transition:background-color var(--dur-cell) var(--ease),color var(--dur-cell) var(--ease)}.pxs-compass-cell:hover:not(:disabled){background:var(--surface-active);color:var(--ink)}.pxs-compass-cell[aria-pressed=true]{background:var(--accent);color:var(--on-accent)}.pxs-compass-cell:disabled{opacity:.22;cursor:not-allowed}.pxs-compass-center{width:20px;height:18px;display:inline-flex;align-items:center;justify-content:center}.pxs-compass-center:after{content:"";width:4px;height:4px;border-radius:50%;background:var(--ink-3)}.pxs-pill{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 8px;border-radius:var(--r-pill);border:1px solid transparent;background:var(--surface);color:var(--ink-2);font:400 11px/1.45 var(--font-sans);cursor:pointer;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.pxs-pill[aria-pressed=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.pxs-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:30px;padding:0 12px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--surface);color:var(--ink);font:500 12px/1.45 var(--font-sans);cursor:pointer;transition:background-color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease)}.pxs-btn:hover:not(:disabled){background:var(--surface-hover);border-color:var(--line-strong)}.pxs-btn-primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600}.pxs-btn-primary:hover:not(:disabled){background:var(--accent-hover);border-color:var(--accent-hover)}.pxs-btn-outline{background:var(--accent-soft);border-color:var(--accent-ring);color:var(--accent)}.pxs-btn-ghost{background:transparent;border-color:transparent;color:var(--ink-2)}.pxs-btn:disabled,.pxs-pill:disabled{opacity:.42;cursor:not-allowed}.pxs-popover{background:var(--shell);color:var(--ink);border-radius:var(--r-lg);box-shadow:var(--shadow-pop);border:1px solid var(--line-strong)}.pxs-code-block{background:var(--canvas);color:var(--ink);border:1px solid var(--line);border-radius:var(--r-md);padding:12px;font:400 11.5px/1.55 var(--font-mono);font-variant-numeric:tabular-nums;white-space:pre-wrap;word-break:break-word;overflow-x:auto}.pxs-refine-input{height:30px;padding:0 8px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--shell);color:var(--ink);font:400 12px/1.45 var(--font-sans)}.pxs-refine-input::placeholder{color:var(--ink-3)}.pxs-conflict-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;background:var(--danger-soft);border-top:1px solid var(--danger);color:var(--ink);font:400 12px/1.45 var(--font-sans)}.pxs-toast{position:fixed;bottom:16px;left:50%;transform:translate(-50%);background:var(--ink);color:var(--canvas);border-radius:var(--r-pill);padding:8px 12px;box-shadow:var(--shadow-toast);pointer-events:none;font:500 12px/1.45 var(--font-sans);transition:opacity var(--dur-toast) var(--ease),transform var(--dur-toast) var(--ease)}.pxs-float-capsule{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 8px;border-radius:var(--r-pill);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink);font:400 11px/1.45 var(--font-sans)}.pxs-appearance-panel{position:absolute;top:12px;left:12px;z-index:5;display:flex;flex-direction:column;gap:8px;width:204px;padding:8px;border-radius:var(--r-md);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.pxs-appearance-panel.is-collapsed{width:auto;padding:0;border:0;background:transparent;backdrop-filter:none}.pxs-rail{flex:0 0 40px;width:40px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 0;background:var(--shell);border-left:1px solid var(--line);z-index:7}.pxs-rail-btn{position:relative;width:30px;height:30px;padding:0;border:1px solid transparent;border-radius:var(--r-sm);background:transparent;color:var(--ink-2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.pxs-rail-btn:hover:not(:disabled){background:var(--surface);color:var(--ink)}.pxs-rail-btn[aria-pressed=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.pxs-rail-btn:disabled{opacity:.42;cursor:not-allowed}.pxs-rail-dot{position:absolute;top:4px;right:4px;width:5px;height:5px;border-radius:50%;background:var(--accent);pointer-events:none}.pxs-drawer{flex:0 0 248px;width:248px;min-height:0;display:flex;flex-direction:column;background:var(--shell);color:var(--ink);border-left:1px solid var(--line);z-index:6}.pxs-drawer.is-floating{position:absolute;top:0;right:40px;bottom:0;width:252px;box-shadow:var(--shadow-pop);z-index:12}.pxs-drawer-head{flex:0 0 40px;height:40px;padding:0 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--line)}.pxs-drawer-title{font:600 12px/1.3 var(--font-sans);color:var(--ink)}.pxs-drawer-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:12px}.pxs-drawer-foot{flex:0 0 auto;padding:8px 12px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:8px}.pxs-drawer-sec{padding:8px;border-radius:var(--r-sm);background:var(--surface);border:1px solid var(--line);display:flex;flex-direction:column;gap:8px}.pxs-drawer-sec-title{font:600 11px/1.3 var(--font-sans);color:var(--ink-2)}.pxs-scrub-bar{position:relative;flex:1 1 auto;height:20px;display:flex;align-items:center;cursor:pointer;touch-action:none}.pxs-scrub-track{position:relative;width:100%;height:4px;border-radius:var(--r-pill);background:var(--line-strong);overflow:hidden}.pxs-scrub-fill{height:100%;background:var(--accent);border-radius:var(--r-pill)}.pxs-scrub-thumb{position:absolute;top:50%;width:10px;height:10px;border-radius:50%;background:var(--accent);border:1px solid var(--shell);transform:translate(-50%,-50%);pointer-events:none}.pxs-seg{display:inline-flex;padding:2px;border-radius:var(--r-sm);background:var(--canvas);border:1px solid var(--line);gap:2px}.pxs-seg button{flex:1 1 0;height:24px;padding:0 8px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink-2);font:500 11px/1.3 var(--font-sans);cursor:pointer;transition:background-color var(--dur-fast) var(--ease),color var(--dur-fast) var(--ease)}.pxs-seg button[aria-pressed=true]{background:var(--accent-soft);color:var(--accent)}.pxs-slider-row{display:flex;align-items:center;gap:4px}.pxs-slider-row input[type=range]{flex:1 1 auto;min-width:0;accent-color:var(--accent)}.pxs-nudge-btn{flex:0 0 24px;width:24px;height:24px;padding:0;border:1px solid var(--line);border-radius:var(--r-xs);background:var(--shell);color:var(--ink);font:500 12px/1 var(--font-mono);cursor:pointer;transition:background-color var(--dur-fast) var(--ease),border-color var(--dur-fast) var(--ease)}.pxs-nudge-btn:hover:not(:disabled){background:var(--surface-hover);border-color:var(--line-strong)}.pxs-json-box{margin:0;padding:8px;border-radius:var(--r-xs);background:var(--canvas);border:1px solid var(--line);color:var(--ink);font:400 10.5px/1.45 var(--font-mono);font-variant-numeric:tabular-nums;white-space:pre-wrap;word-break:break-word;overflow-x:auto;max-height:128px}@media (prefers-reduced-motion: reduce){*,*:before,*:after{transition-duration:.01ms!important;animation-duration:.01ms!important}}</style>\n<style id="pxs-workbench-css">.wb-main{flex:1 1 auto;min-height:0;min-width:0;display:flex;position:relative;overflow:hidden}.wb-stage-col{flex:1 1 auto;min-width:0;min-height:0;display:flex;flex-direction:column;position:relative}.wb-stage{flex:1 1 auto;min-height:0;width:100%;position:relative}#canvas{position:relative;z-index:2;display:block;width:auto;height:auto;image-rendering:pixelated;image-rendering:crisp-edges}#canvas[data-drag=true]{cursor:grab}#canvas[data-dragging=true]{cursor:grabbing}.wb-inspect-canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}.wb-app-head{display:flex;align-items:center;justify-content:space-between;gap:4px}.wb-app-title{font:600 11px/1.3 var(--font-sans);color:var(--float-ink)}.wb-app-collapse{width:22px;height:22px;padding:0;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink-2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer}.wb-app-collapse,.wb-t-btn,.wb-vfx-card,.wb-outline-btn,.code-tab,.menu-item{transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.wb-app-collapse:hover{background:var(--surface-hover);color:var(--float-ink)}.wb-app-chip{cursor:pointer;border:1px solid var(--float-line);font-weight:500;gap:6px;padding:0 10px}.wb-app-chip:hover{background:var(--surface-hover)}.pxs-appearance-panel[data-collapsed=true]{width:auto;padding:0;border:0;background:transparent;backdrop-filter:none}.wb-app-body{display:flex;flex-direction:column;gap:6px}.wb-app-row{display:flex;flex-direction:column;gap:2px;min-width:0}.wb-app-label{font:500 10.5px/1.2 var(--font-sans);color:var(--ink-2)}.wb-pal-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}.wb-pal-btn{height:26px;padding:0 6px;justify-content:center;gap:4px;font-size:10.5px}.wb-app-select{width:100%;height:26px;padding:0 6px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--surface);color:var(--ink);font:400 11px/1.3 var(--font-sans);cursor:pointer;transition:border-color var(--dur-btn) var(--ease),background-color var(--dur-btn) var(--ease)}.wb-app-select:hover:not(:disabled){border-color:var(--line-strong);background:var(--surface-hover)}.wb-headgear-reason{font-size:10px;line-height:1.3;color:var(--ink-2)}.wb-vfx-pill{width:100%;height:26px;justify-content:space-between;font-size:11px}.wb-pill-dot{width:6px;height:6px;border-radius:50%;background:var(--ink-3);flex-shrink:0}.pxs-pill[aria-pressed=true] .wb-pill-dot{background:var(--accent)}.wb-scene-capsule{position:absolute;top:12px;right:12px;z-index:5;gap:4px;padding:2px 4px;height:28px}.wb-sep{width:1px;height:14px;background:var(--float-line);flex-shrink:0}.wb-bd-row,.wb-zoom-row{display:inline-flex;align-items:center;gap:2px}.bd-swatch{width:14px;height:14px;border-radius:50%;display:block;border:1px solid var(--float-line)}.bd-darkroom{background:radial-gradient(circle at 35% 35%,var(--darkroom-center),var(--darkroom-edge))}.bd-paper{background:radial-gradient(circle at 35% 35%,var(--paper-center),var(--paper-edge))}.bd-alpha{background-color:var(--alpha-a);background-image:linear-gradient(45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(-45deg,var(--alpha-b) 25%,transparent 25%);background-size:6px 6px}.zoom-btn{height:22px;min-width:22px;padding:0 4px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--float-ink);font:600 12px/1 var(--font-sans);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background-color var(--dur-btn) var(--ease)}.zoom-btn:hover:not(:disabled){background:var(--surface-hover)}.zoom-readout{font-family:var(--font-mono);font-weight:500;font-size:11px;min-width:26px;font-variant-numeric:tabular-nums}.wb-bottom-stack{position:absolute;left:12px;right:12px;bottom:12px;z-index:5;display:flex;flex-direction:column;align-items:flex-start;gap:6px;pointer-events:none}.wb-bottom-stack>*{pointer-events:auto}.wb-action-compass{display:inline-flex;align-items:flex-end;gap:6px;flex-wrap:wrap;max-width:100%}.wb-motion-item{position:relative;display:inline-flex;align-items:center}.wb-action-btn{height:28px;padding:0 10px;gap:6px;background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink);font:500 11.5px/1.2 var(--font-sans);border-radius:var(--r-sm)}.wb-action-btn:hover:not(:disabled){background:var(--surface-hover)}.wb-action-menu{position:absolute;bottom:calc(100% + 4px);left:0;z-index:35;width:208px;max-height:264px;overflow-y:auto;padding:4px}.wb-compass-wrap{padding:2px;border-radius:var(--r-sm);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px)}.wb-compass-wrap .pxs-compass{background:transparent;padding:0}.wb-transport{width:100%;max-width:560px;display:flex;align-items:center;gap:6px;padding:4px 8px;border-radius:var(--r-md);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.wb-t-btns{display:inline-flex;align-items:center;gap:2px;flex-shrink:0}.wb-t-btn{height:24px;min-width:24px;padding:0 5px;border:1px solid transparent;border-radius:var(--r-xs);background:transparent;color:var(--ink-2);font:500 11px/1 var(--font-sans);cursor:pointer;display:inline-flex;align-items:center;justify-content:center}.wb-t-btn:hover:not(:disabled){background:var(--surface-hover);color:var(--float-ink)}.wb-t-btn[aria-pressed=true]{color:var(--accent);background:var(--accent-soft);border-color:var(--accent-ring)}#play{color:var(--float-ink)}.wb-speed-select{height:24px;padding:0 4px;border:1px solid var(--float-line);border-radius:var(--r-xs);background:var(--surface);color:var(--ink);font:500 10.5px/1 var(--font-mono);font-variant-numeric:tabular-nums;cursor:pointer;flex-shrink:0}.wb-scrub-wrap{flex:1 1 auto;min-width:48px;display:flex;align-items:center;gap:4px}.wb-scrub-bar{position:relative;flex:1 1 auto;height:22px;display:flex;align-items:center;cursor:pointer;touch-action:none}.wb-scrub-ticks{position:absolute;inset:0;display:flex;align-items:center;pointer-events:auto}.wb-tick-btn{flex:1 1 0;height:100%;padding:0;border:0;background:transparent;cursor:pointer}.wb-frame-label{font-size:10.5px;color:var(--ink-2);white-space:nowrap;flex-shrink:0;min-width:52px;text-align:right}.wb-vfx-filters{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.wb-vfx-filters .pxs-pill{height:24px;padding:0 6px;font-size:10.5px}.wb-vfx-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.wb-vfx-card{display:flex;flex-direction:column;padding:0;border-radius:var(--r-xs);background:var(--surface);border:1px solid var(--line);overflow:hidden;cursor:pointer;text-align:left;color:var(--ink)}.wb-vfx-card:hover{border-color:var(--line-strong);background:var(--surface-hover)}.wb-vfx-card[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft)}.wb-vfx-thumb{height:42px;display:flex;align-items:center;justify-content:center;border-bottom:1px solid var(--line)}.wb-vfx-thumb canvas{image-rendering:pixelated}.wb-vfx-name{padding:3px 4px;font-size:9.5px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wb-field-row{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;color:var(--ink-2)}.wb-field-val{font-family:var(--font-mono);font-size:10.5px;color:var(--ink);font-variant-numeric:tabular-nums;min-width:30px;text-align:right}.wb-btn-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.wb-btn-row .pxs-btn{flex:1 1 0;height:26px;padding:0 8px;font-size:11px;white-space:nowrap}.wb-hint{font-size:10.5px;line-height:1.35;color:var(--ink-3)}.wb-outline-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}.wb-outline-btn{height:24px;padding:0 6px;border:1px solid var(--line);border-radius:var(--r-xs);background:var(--shell);color:var(--ink-2);font:500 10.5px/1 var(--font-sans);cursor:pointer;display:inline-flex;align-items:center;gap:4px}.wb-outline-btn[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}.wb-outline-sw{width:8px;height:8px;border-radius:50%;border:1px solid var(--line-strong);flex-shrink:0}.wb-hair-row{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.wb-hair-row .pxs-pill{height:24px;padding:0 6px;font-size:10.5px}.wb-export-modal{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:25;width:min(520px,calc(100% - 32px));max-height:min(560px,calc(100% - 32px));display:flex;flex-direction:column;overflow:hidden}.wb-export-stage{padding:12px;border-radius:var(--r-md);border:1px solid var(--line);overflow-x:auto;display:flex;align-items:center;justify-content:center;min-height:112px}.wb-export-stage canvas{image-rendering:pixelated;max-width:none}.menu-group-label{padding:4px 8px;font-size:11px;font-weight:600;color:var(--ink-3)}.menu-item{display:flex;width:100%;align-items:center;justify-content:space-between;gap:8px;padding:4px 8px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink);font-size:12px;text-align:left;cursor:pointer}.menu-item:hover{background:var(--surface-hover)}.menu-item[aria-selected=true]{background:var(--accent-soft);color:var(--accent)}.popover-head{min-height:44px;padding:4px 8px 4px 16px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0}.popover-title{font-size:14px;font-weight:600}.popover-close{width:26px;height:26px;padding:0;font-size:14px;font-weight:400}.popover-body{padding:12px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:12px}.spec-grid{margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 16px}.spec-item{display:flex;flex-direction:column;gap:4px;min-width:0;padding:4px 0;border-bottom:1px solid var(--line)}.spec-key{font-size:11px;color:var(--ink-2)}.spec-val{margin:0;font-family:var(--font-mono);font-size:11px;font-variant-numeric:tabular-nums;color:var(--ink);overflow-wrap:anywhere}.shortcuts-title{font-size:11px;font-weight:600;color:var(--ink-2);margin-bottom:4px}.shortcut-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 0;font-size:11px;color:var(--ink-2)}.kbd{font-family:var(--font-mono);color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:var(--r-xs);padding:0 4px}.code-tabs{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.code-tab{height:28px;padding:0 8px;border:1px solid transparent;border-radius:var(--r-sm);background:transparent;color:var(--ink-2);font-size:12px;cursor:pointer}.code-tab[aria-selected=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.code-body{padding:8px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:8px}#code-path{font-size:11px;color:var(--ink-2);font-family:var(--font-mono);overflow-wrap:anywhere;display:block}#code-snippet{display:block;max-height:240px;overflow:auto;margin:0;font-size:11.5px}.code-foot{padding:0 16px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px}#code-status{font-size:11px;color:var(--ink-2)}.wb-p,.wb-pk,.wb-pc{display:inline-flex;align-items:center}.wb-p{position:absolute;bottom:12px;right:12px;z-index:6;gap:4px;padding:3px 6px;border-radius:var(--r-md);background:var(--float-bg);border:1px solid var(--float-line);max-width:94%}.wb-pt,.wb-pc,.wb-pb{border:1px solid var(--line);border-radius:var(--r-xs)}.wb-pt,.wb-pc{height:22px;cursor:pointer;font:500 10px/1 inherit}.wb-pt{padding:0 7px;font-weight:600;flex-shrink:0}.wb-pk{flex-wrap:wrap;gap:3px}.wb-pc{gap:3px;padding:0 5px;background:var(--surface);color:var(--ink-2)}.wb-pc:hover{border-color:var(--line-strong);color:var(--ink)}.wb-pt[aria-pressed=true],.wb-pc[data-on=true]{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}.wb-pb{font:600 9.5px var(--font-mono);color:var(--ink);background:var(--shell);padding:1px 3px}.wb-pc[data-on=true] .wb-pb{color:var(--accent);border-color:var(--accent-ring)}@media(max-width:1080px){.wb-p{bottom:82px;left:12px;right:auto}}#stage[data-play=true] .pxs-ground-line{left:-45vw;right:-45vw}#stage[data-play=true][data-play-2d=true] .pxs-ground-line{opacity:0}</style>\n</head><body><main id="viewer"><header class="file-header"><div class="header-left"><strong id="file-name" class="pxs-truncate" translate="no">PXS-Rig</strong><span id="status" role="status" aria-live="polite"></span></div><div class="header-actions"><button id="details-toggle" type="button" class="pxs-btn pxs-btn-ghost header-btn" aria-expanded="false" aria-controls="details-popover">ⓘ Details</button><button id="code-toggle" type="button" class="pxs-btn pxs-btn-outline header-btn" aria-expanded="false" aria-controls="code-drawer">Get Code</button></div></header><div id="conflict-banner" class="pxs-conflict-banner" role="alert" hidden><div class="conflict-copy"><div class="conflict-copy-text"><span id="conflict-title">File changed on disk since you opened it.</span><span id="conflict-detail"></span></div></div><button id="reload-file" type="button" class="pxs-btn reload-btn">Reload File</button></div><div id="error" role="alert" hidden></div><div id="wb-main" class="wb-main"><div class="wb-stage-col"><div id="stage" class="pxs-stage wb-stage" data-backdrop="darkroom"><div id="stage-rig-wrap" class="pxs-stage-rig-wrap"><canvas id="canvas" class="pxs-canvas" width="192" height="240" aria-label="PXS-Rig character canvas"></canvas><div class="pxs-ground-line" aria-hidden="true"></div></div><canvas id="inspect-canvas" class="wb-inspect-canvas" width="640" height="560" aria-hidden="true" hidden></canvas><div id="appearance-panel" class="pxs-appearance-panel" data-collapsed="false"><button id="appearance-chip" type="button" class="pxs-float-capsule wb-app-chip" aria-expanded="true" hidden><span id="appearance-chip-label">Appearance</span><span id="appearance-chip-swatches" class="pxs-swatch-dots" aria-hidden="true"></span><span aria-hidden="true">▸</span></button><div id="appearance-body" class="wb-app-body"><div class="wb-app-head"><span id="appearance-title" class="wb-app-title">Appearance</span><button id="appearance-collapse" type="button" class="wb-app-collapse" aria-label="Collapse">‹</button></div><div class="wb-app-row"><span id="palette-label" class="wb-app-label">Palette</span><div id="palette-group" class="wb-pal-grid" role="group"></div></div><div id="outfit-group" class="wb-app-row" hidden><label id="outfit-label" class="wb-app-label" for="outfit">Outfit</label><select id="outfit" class="wb-app-select" aria-label="Outfit"></select></div><div id="weapon-group" class="wb-app-row" hidden><label id="weapon-label" class="wb-app-label" for="weapon-select">Weapon</label><select id="weapon-select" class="wb-app-select" aria-label="Weapon"></select></div><div id="headgear-group" class="wb-app-row" hidden><label id="headgear-label" class="wb-app-label" for="headgear-select">Headgear</label><select id="headgear-select" class="wb-app-select" aria-label="Headgear"></select><span id="headgear-reason" class="wb-headgear-reason" hidden></span></div><button id="vfx-toggle" type="button" class="pxs-pill wb-vfx-pill" aria-pressed="false" hidden><span id="vfx-label">VFX</span><span class="wb-pill-dot" aria-hidden="true"></span></button></div></div><div id="scene-capsule" class="pxs-float wb-scene-capsule"><div id="backdrop-group" class="wb-bd-row" role="group" aria-label="Backdrop"><button id="backdrop-darkroom" type="button" class="pxs-backdrop-btn" data-material="darkroom" aria-pressed="true"><span class="bd-swatch bd-darkroom" aria-hidden="true"></span></button><button id="backdrop-paper" type="button" class="pxs-backdrop-btn" data-material="paper" aria-pressed="false"><span class="bd-swatch bd-paper" aria-hidden="true"></span></button><button id="backdrop-alpha" type="button" class="pxs-backdrop-btn" data-material="alpha" aria-pressed="false"><span class="bd-swatch bd-alpha" aria-hidden="true"></span></button></div><span class="wb-sep" aria-hidden="true"></span><div id="zoom-group" class="wb-zoom-row" role="group" aria-label="Zoom"><button id="zoom-out" type="button" class="zoom-btn" aria-label="Zoom out">−</button><button id="zoom-auto" type="button" class="zoom-btn zoom-readout"><span id="zoom-label" class="pxs-mono" translate="no">2×</span></button><button id="zoom-in" type="button" class="zoom-btn" aria-label="Zoom in">+</button></div></div><div id="wb-bottom-stack" class="wb-bottom-stack"><div id="wb-action-compass" class="wb-action-compass"><div id="motion-group" class="wb-motion-item"><button id="action-toggle" type="button" class="pxs-btn wb-action-btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="action-menu">Idle</button><span id="action-static" class="pxs-float-capsule" translate="no" hidden></span><div id="action-menu" class="pxs-popover wb-action-menu" role="listbox" hidden></div></div><div id="direction-group" class="wb-motion-item" hidden><div id="compass-wrap" class="wb-compass-wrap"><div id="compass" class="pxs-compass" role="group"></div></div></div></div><div id="transport-bar" class="wb-transport" role="group" aria-label="Playback"><div class="wb-t-btns"><button id="play" type="button" class="wb-t-btn">Pause</button><button id="prev-frame" type="button" class="wb-t-btn" aria-label="Previous frame">‹</button><button id="step" type="button" class="wb-t-btn" aria-label="Next frame">›</button><button id="flip" type="button" class="wb-t-btn" aria-pressed="false" aria-label="Flip horizontal">⇄</button><select id="speed-select" class="wb-speed-select" aria-label="Speed"></select><button id="loop-toggle" type="button" class="wb-t-btn" aria-pressed="false" aria-label="Loop">↻</button></div><div class="wb-scrub-wrap"><div id="scrub-bar" class="pxs-scrub-bar wb-scrub-bar" role="slider" aria-valuemin="1" aria-valuemax="1" aria-valuenow="1"><div class="pxs-scrub-track"><div id="scrub-fill" class="pxs-scrub-fill" style="width:0%"></div></div><span id="scrub-thumb" class="pxs-scrub-thumb" style="left:0%"></span><div id="timeline" class="wb-scrub-ticks" role="group"></div></div><span id="frame-label" class="pxs-mono wb-frame-label" translate="no">Frame 1 / 1</span></div></div></div></div><footer id="save-bar" class="save-bar" hidden><div class="save-status-group"><span id="dirty-dot" class="dirty-dot" aria-hidden="true" hidden></span><span id="dirty-label">Matches saved default outfit</span><span id="save-status" role="status" aria-live="polite"></span></div><button id="save-outfit" type="button" class="pxs-btn pxs-btn-primary" hidden disabled>Save as Default Outfit</button></footer></div><aside id="wb-drawer" class="pxs-drawer" data-drawer="none" data-floating="false" hidden><div class="pxs-drawer-head"><strong id="wb-drawer-title" class="pxs-drawer-title"></strong><button id="wb-drawer-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button></div><div id="wb-panel-vfx" class="pxs-drawer-body" hidden><div id="wb-vfx-filters" class="wb-vfx-filters" role="group"></div><div id="wb-vfx-grid" class="wb-vfx-grid"></div><div id="wb-vfx-empty" class="wb-hint"></div><div id="wb-vfx-controls" class="pxs-drawer-sec" hidden><div class="wb-field-row"><label id="wb-vfx-socket-label" for="wb-vfx-socket">Socket</label><select id="wb-vfx-socket" class="wb-app-select" style="width:120px"></select></div><div class="wb-field-row"><span id="wb-vfx-layer-label">Layer</span><div class="pxs-seg" style="width:120px"><button id="wb-vfx-layer-back" type="button" aria-pressed="false">Back</button><button id="wb-vfx-layer-front" type="button" aria-pressed="true">Front</button></div></div><div class="wb-field-row"><span id="wb-vfx-trigger-label">Trigger</span><span id="wb-vfx-trigger-val" class="wb-field-val">0</span></div><div class="pxs-slider-row"><input id="wb-vfx-trigger" type="range" min="0" max="3" step="1" value="0" /></div><div class="wb-field-row"><span>dx</span><span id="wb-vfx-dx-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-vfx-dx-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-vfx-dx" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-vfx-dx-plus" type="button" class="pxs-nudge-btn">+</button></div><div class="wb-field-row"><span>dy</span><span id="wb-vfx-dy-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-vfx-dy-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-vfx-dy" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-vfx-dy-plus" type="button" class="pxs-nudge-btn">+</button></div><button id="wb-vfx-clear" type="button" class="pxs-btn" style="height:26px;font-size:11px">Clear</button><code id="wb-vfx-json" class="pxs-json-box" translate="no"></code><div class="wb-btn-row"><button id="wb-vfx-copy" type="button" class="pxs-btn pxs-btn-outline">Copy JSON</button><button id="wb-vfx-send" type="button" class="pxs-btn pxs-btn-primary" hidden>Send</button><button id="wb-vfx-save" type="button" class="pxs-btn pxs-btn-primary" hidden>Save</button></div><span id="wb-vfx-send-hint" class="wb-hint"></span></div></div><div id="wb-panel-tweak" class="pxs-drawer-body" hidden><div id="wb-tweak-empty" class="wb-hint" hidden></div><div id="wb-tweak-body" style="display:flex;flex-direction:column;gap:8px"><div class="pxs-drawer-sec"><label id="wb-tweak-gear-label" class="wb-app-label" for="wb-tweak-gear">Target gear</label><select id="wb-tweak-gear" class="wb-app-select"></select><span id="wb-tweak-drag-hint" class="wb-hint"></span></div><div class="pxs-drawer-sec"><div class="wb-field-row"><span>dx</span><span id="wb-tweak-dx-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-tweak-dx-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-tweak-dx" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-tweak-dx-plus" type="button" class="pxs-nudge-btn">+</button></div><div class="wb-field-row"><span>dy</span><span id="wb-tweak-dy-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-tweak-dy-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-tweak-dy" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-tweak-dy-plus" type="button" class="pxs-nudge-btn">+</button></div><div class="wb-field-row"><span id="wb-tweak-layer-label">Layer</span><div class="pxs-seg" style="width:120px"><button id="wb-tweak-layer-back" type="button" aria-pressed="false">Back</button><button id="wb-tweak-layer-front" type="button" aria-pressed="false">Front</button></div></div></div><div class="pxs-drawer-sec"><div class="wb-field-row"><span id="wb-tweak-outline-title">1px Outline</span><button id="wb-tweak-outline-toggle" type="button" class="pxs-pill" style="height:22px;font-size:10.5px" aria-pressed="false">Off</button></div><div id="wb-tweak-outline-presets" class="wb-outline-grid" role="group"></div></div><div class="pxs-drawer-sec"><span id="wb-tweak-hair-title" class="wb-app-label">Hair Layers</span><span id="wb-tweak-hair-empty" class="wb-hint"></span><div id="wb-tweak-hair-row" class="wb-hair-row" hidden></div></div><div class="wb-btn-row"><button id="wb-tweak-compare" type="button" class="pxs-btn" aria-pressed="false">Compare</button><button id="wb-tweak-reset" type="button" class="pxs-btn">Reset</button></div><code id="wb-tweak-json" class="pxs-json-box" translate="no"></code><div class="wb-btn-row"><button id="wb-tweak-copy" type="button" class="pxs-btn pxs-btn-outline">Copy Delta</button><button id="wb-tweak-send" type="button" class="pxs-btn pxs-btn-primary" hidden>Send</button><button id="wb-tweak-save" type="button" class="pxs-btn pxs-btn-primary" hidden>Save</button></div><span id="wb-tweak-send-hint" class="wb-hint"></span></div></div></aside><nav id="wb-rail" class="pxs-rail" aria-label="Workbench tools"><button id="rail-vfx" type="button" class="pxs-rail-btn" aria-pressed="false" aria-label="Shared VFX Library"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2 9.2 6.2 13.2 7.4 9.2 8.6 8 12.6 6.8 8.6 2.8 7.4 6.8 6.2Z"></path><circle cx="12.5" cy="3.5" r="0.7" fill="currentColor" stroke="none"></circle></svg><span id="rail-vfx-dot" class="pxs-rail-dot" hidden></span></button><button id="rail-tweak" type="button" class="pxs-rail-btn" aria-pressed="false" aria-label="Socket &amp; Layer Tweak"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2.5" y1="4.5" x2="13.5" y2="4.5"></line><circle cx="6" cy="4.5" r="1.5" fill="var(--shell)"></circle><line x1="2.5" y1="8" x2="13.5" y2="8"></line><circle cx="10.5" cy="8" r="1.5" fill="var(--shell)"></circle><line x1="2.5" y1="11.5" x2="13.5" y2="11.5"></line><circle cx="5" cy="11.5" r="1.5" fill="var(--shell)"></circle></svg><span id="rail-tweak-dot" class="pxs-rail-dot" hidden></span></button><button id="rail-onion" type="button" class="pxs-rail-btn" aria-pressed="false" aria-label="Onion Skin"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6.2" cy="8" r="4"></circle><circle cx="9.8" cy="8" r="4"></circle></svg></button><button id="rail-inspect" type="button" class="pxs-rail-btn" aria-pressed="false" aria-label="Inspect Overlay"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="4.5"></circle><line x1="8" y1="1.8" x2="8" y2="4"></line><line x1="8" y1="12" x2="8" y2="14.2"></line><line x1="1.8" y1="8" x2="4" y2="8"></line><line x1="12" y1="8" x2="14.2" y2="8"></line></svg></button><button id="rail-export" type="button" class="pxs-rail-btn" aria-pressed="false" aria-label="PNG Export"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 5.5h2l1.2-2h4.6l1.2 2h2a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z"></path><circle cx="8" cy="9" r="2.2"></circle></svg></button></nav></div><div id="overlay-scrim" hidden></div><div id="export-modal" class="pxs-popover wb-export-modal" role="dialog" aria-labelledby="export-title" hidden><div class="popover-head"><strong id="export-title" class="popover-title">PNG Snapshot &amp; Sprite Strip</strong><button id="export-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button></div><div class="popover-body"><div class="wb-field-row"><span id="export-format-label"></span><div class="pxs-seg" style="width:176px"><button id="export-fmt-png" type="button" aria-pressed="true">PNG</button><button id="export-fmt-gif" type="button" aria-pressed="false">GIF</button></div></div><div class="wb-field-row"><span id="export-scale-label">Scale</span><div class="pxs-seg" style="width:140px"><button id="export-scale-1" type="button" aria-pressed="false">1×</button><button id="export-scale-2" type="button" aria-pressed="true">2×</button><button id="export-scale-4" type="button" aria-pressed="false">4×</button></div></div><div id="export-stage" class="pxs-stage wb-export-stage" data-backdrop="darkroom"><canvas id="export-canvas" class="pxs-canvas" width="128" height="64" aria-label="Sprite strip preview"></canvas></div><div class="wb-field-row"><span id="export-meta" class="pxs-mono" translate="no"></span><button id="export-download" type="button" class="pxs-btn pxs-btn-primary">Download PNG Strip</button></div></div></div><div id="details-popover" class="pxs-popover details-popover" role="dialog" aria-labelledby="details-title" hidden><div class="popover-head"><strong id="details-title" class="popover-title">Details</strong><button id="details-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button></div><div class="popover-body"><dl id="details-specs" class="spec-grid"></dl><div id="details-shortcuts"></div></div></div><div id="code-drawer" class="pxs-popover code-drawer" role="dialog" aria-label="Get Code" hidden><div class="popover-head"><div id="code-tabs" class="code-tabs" role="tablist"><button id="code-tab-html" type="button" class="code-tab" role="tab" data-code-tab="html" aria-selected="true">HTML &lt;pxs-rig&gt;</button><button id="code-tab-js" type="button" class="code-tab" role="tab" data-code-tab="js" aria-selected="false">JavaScript</button><button id="code-tab-react" type="button" class="code-tab" role="tab" data-code-tab="react" aria-selected="false">React</button></div><button id="code-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button></div><div class="code-meta"><span id="code-path" class="pxs-truncate" translate="no"></span></div><div class="code-body"><code id="code-snippet" class="pxs-code-block" translate="no"></code></div><div class="code-foot"><span id="code-status" role="status" aria-live="polite"></span><button id="code-copy" type="button" class="pxs-btn" style="height:26px;padding:0 8px">Copy</button></div></div><div id="toast" class="pxs-toast" role="status" aria-live="polite" hidden></div></main><script>var PXSStudioUI=(()=>{var Fn=Object.defineProperty;var ji=Object.getOwnPropertyDescriptor;var zi=Object.getOwnPropertyNames;var Ki=Object.prototype.hasOwnProperty;var Yi=(t,n,e)=>n in t?Fn(t,n,{enumerable:!0,configurable:!0,writable:!0,value:e}):t[n]=e;var Zi=(t,n)=>{for(var e in n)Fn(t,e,{get:n[e],enumerable:!0})},Xi=(t,n,e,r)=>{if(n&&typeof n=="object"||typeof n=="function")for(let a of zi(n))!Ki.call(t,a)&&a!==e&&Fn(t,a,{get:()=>n[a],enumerable:!(r=ji(n,a))||r.enumerable});return t};var Ji=t=>Xi(Fn({},"__esModule",{value:!0}),t);var M=(t,n,e)=>Yi(t,typeof n!="symbol"?n+"":n,e);var $o={};Zi($o,{RigPlayer:()=>Zt,STARTER_TEMPLATE_SPECS:()=>pi,buildDetailsSpecs:()=>Ja,buildShortcutHints:()=>Xa,buildUserMessagePayload:()=>Ar,copyTextWithFallback:()=>yn,createBridge:()=>Ba,createCodeDrawer:()=>Za,createDetailsPopover:()=>qa,createI18n:()=>za,createStageModel:()=>Ka,createWorkbench:()=>ki,decodeBase64Text:()=>Ia,defaultStageMaterial:()=>Vn,isHostWritableContext:()=>Tr,markUntranslated:()=>Wn,renderRigThumbnailCanvas:()=>si,resolveLocale:()=>Gn,sanitizeIdentifier:()=>_e,translate:()=>V});var Cr=["S","SE","E","NE","N","NW","W","SW"],Ie="original";var Mr=[.25,.5,1,1.5,2],Oa=["auto","charcoal","umber","chalk"],ft=4096,ot=16*1024*1024,_n=4096,An=4096,qi={charcoal:"#1c1f26",umber:"#3b2616",chalk:"#f1efe9"};function Or(t,n=1,e=6){let r=Number(t);return Number.isFinite(r)?Math.max(n,Math.min(e,Math.round(r))):n}function Yt(t,n){return!t||t==="none"?null:t==="auto"?n==="paper"?"#231a10":"#090b10":qi[t]??null}function Ot(t,n,e,r){let a=typeof t=="number"&&Number.isFinite(t)&&t>0?Math.floor(t):n;if(a>r)throw new Error(`${e} ${a} exceeds the ${r} pixel limit`);return a}function Er(t,n,e,r){let a=typeof n.height=="number"&&Number.isFinite(n.height)&&n.height>0&&n.height<=ft?Math.floor(n.height):e,i=Ot(t,a,`${r} cell`,ft),o=Ot(n.width,i,`${r} strip width`,ot),d=Ot(n.height,i,`${r} strip height`,ft);if(o*d>ot)throw new Error(`${r} strip dimensions ${o}x${d} exceed the ${ot} pixel limit`);let l=Math.max(1,Math.floor(o/i));if(l>_n)throw new Error(`${r} frame count ${l} exceeds the ${_n} frame limit`);return{cell:i,stripWidth:o,stripHeight:d,frameCount:l}}function Ea(t){let n=atob(String(t||"")),e=new Uint8Array(n.length);for(let r=0;r<n.length;r++)e[r]=n.charCodeAt(r);return e}function Ia(t,n){let e=Ea(t);if(typeof n=="number"&&e.byteLength>n)throw new Error(`decoded data is ${e.byteLength} bytes, exceeding the ${n} byte limit`);return new TextDecoder("utf-8",{fatal:!0}).decode(e)}function Hn(t,n){let e=typeof t.codec=="string"&&t.codec.length>0?t.codec:"raw-b64/1",r=Ea(typeof t.indices=="string"?t.indices:"");if(e==="raw-b64/1"){if(typeof n=="number"&&r.length!==n)throw new Error("raw-b64/1 length mismatch");if(r.length>ot)throw new Error(`decoded sprite length ${r.length} exceeds the ${ot} pixel limit`);return r}if(e!=="rle-b64/1")throw new Error("Unsupported indices codec: "+String(e));if(r.length%2!==0)throw new Error("rle-b64/1 truncated run/value pair");let a;if(typeof n=="number"){if(!Number.isInteger(n)||n<0||n>ot)throw new Error(`declared sprite length ${n} exceeds the ${ot} pixel limit`);a=n}else if(a=Qi(r),a>ot)throw new Error(`RLE decoded length ${a} exceeds the ${ot} pixel limit`);let i=new Uint8Array(a),o=0;for(let d=0;d<r.length;d+=2){let l=r[d],u=r[d+1];if(l===0)throw new Error("rle-b64/1 invalid zero run");if(o+l>a)throw new Error("rle-b64/1 overrun");i.fill(u,o,o+l),o+=l}if(o!==a)throw new Error("rle-b64/1 decoded length mismatch");return i}function Qi(t){let n=0;for(let e=0;e<t.length;e+=2)n+=t[e];return n}var kr={W:"E",SW:"SE",NW:"NE"};function Et(t){return!!(t&&t.strip&&typeof t.strip.indices=="string")}function Ir(t,n){if(!t||!t.directions||typeof t.directions!="object"||!n||Object.prototype.hasOwnProperty.call(t.directions,n)&&Et(t.directions[n]))return null;let e=Object.prototype.hasOwnProperty.call(kr,n)?kr[n]:"";return e&&Object.prototype.hasOwnProperty.call(t.directions,e)&&Et(t.directions[e])?e:null}function Ge(t){if(!t||!t.directions||typeof t.directions!="object")return[];let n=Object.keys(t.directions).filter(r=>Et(t.directions[r]));for(let[r,a]of Object.entries(kr))!n.includes(r)&&Object.prototype.hasOwnProperty.call(t.directions,a)&&Et(t.directions[a])&&n.push(r);let e=Cr.filter(r=>n.includes(r));for(let r of n)e.includes(r)||e.push(r);return e}function lt(t){return t&&t.actions&&typeof t.actions=="object"?Object.keys(t.actions):[]}function pt(t,n,e){let r=lt(t);if(r.length===0)return null;let a=n&&r.includes(n)?n:r.includes("idle")?"idle":r[0],i=t.actions[a];if(!i||typeof i!="object")return null;if(i.strip&&typeof i.strip.indices=="string")return{action:i,actionName:a,directionKey:null,mirrored:!1,mirrorSource:null,entry:i,strip:i.strip,outfitSource:i.outfits&&typeof i.outfits=="object"?i.outfits:{}};if(i.directions&&typeof i.directions=="object"){let o=Object.keys(i.directions);if(o.length===0)return null;if(e){if(Object.prototype.hasOwnProperty.call(i.directions,e)&&Et(i.directions[e])){let p=i.directions[e];return{action:i,actionName:a,directionKey:e,mirrored:!1,mirrorSource:null,entry:p,strip:p.strip,outfitSource:p.outfits&&typeof p.outfits=="object"?p.outfits:i.outfits||{}}}let u=Ir(i,e);if(u){let p=i.directions[u];if(Et(p))return{action:i,actionName:a,directionKey:e,mirrored:!0,mirrorSource:u,entry:p,strip:p.strip,outfitSource:p.outfits&&typeof p.outfits=="object"?p.outfits:i.outfits||{}}}}let d=o.includes("S")?"S":o[0],l=[d,...o.filter(u=>u!==d)];for(let u of l){let p=i.directions[u];if(Et(p))return{action:i,actionName:a,directionKey:u,mirrored:!1,mirrorSource:null,entry:p,strip:p.strip,outfitSource:p.outfits&&typeof p.outfits=="object"?p.outfits:i.outfits||{}}}}return null}function eo(t,n,e){let r=Object.keys(n.outfitSource||{}),a=typeof e=="string"?e.trim():"",i="";a==="base"||a==="none"?i="":a&&r.includes(a)?i=a:typeof t.defaultOutfit=="string"&&r.includes(t.defaultOutfit)&&(i=t.defaultOutfit);let o=i&&n.outfitSource[i]||null;i&&!o&&(i="");let d=i&&t.outfits?t.outfits[i]:void 0,l=d&&d.composition==="complete"?"complete":"layered";return{id:i,composition:l,set:o}}function st(t,n,e){let r=typeof t=="string"&&t.length>0?t:Ie,a=n&&n.luts?n.luts[r]:void 0;if(Array.isArray(a))return a;let i=e&&e.luts?e.luts[r]:void 0;return Array.isArray(i)?i:n&&Array.isArray(n.palette)?n.palette:e&&Array.isArray(e.palette)?e.palette:[]}function Tn(t,n){let e=Ot(t.width,0,"sprite width",ft),r=Ot(t.height,0,"sprite height",ft);if(!e||!r)throw new Error("indexed sprite is missing width or height");if(typeof t.indices!="string")throw new Error("indexed sprite is missing indices");let a=Hn(t,e*r),i=typeof t.transparentIndex=="number"?t.transparentIndex:n;return{width:e,height:r,indices:a,transparentIndex:i}}function Nr(t,n,e,r,a){let i=new Uint8Array(r*a);for(let o=0;o<a;o++)for(let d=0;d<r;d++){let l=e+d;i[o*r+d]=l>=0&&l<n?t[o*n+l]??0:0}return i}function Na(t,n,e){let r=Array.isArray(t.sockets)&&t.sockets.length>0?t.sockets:Array.isArray(n.sockets)?n.sockets:[];if(r.length===0)return{};let a=r.find(i=>i&&i.frame===e+1)||r.find(i=>i&&i.frame===e)||r[e]||r[0];return a&&a.sockets&&typeof a.sockets=="object"?a.sockets:{}}function Lr(t,n){if(!t||typeof t!="object")return[];let e=[];for(let r of Object.keys(t)){let a=t[r];if(!a||!a.sprite||typeof a.sprite.indices!="string")continue;let i=typeof a.id=="string"&&a.id.length>0?a.id:r,o=typeof a.label=="string"&&a.label.trim().length>0?a.label:i,d=typeof a.socket=="string"?a.socket:"";e.push({id:i,label:o,socket:d,kind:n,item:a})}return e}function mt(t){return Lr(t?.weapons,"weapon")}function Xt(t){return Lr(t?.hats,"hat")}function La(t,n,e){if(!t)return[];let a=pt(t,n,e)?.entry.hairLayers?.frames;if(!Array.isArray(a)||a.length===0)return[];let i=[];for(let o of["hair_back","hair_bangs","hair_top"])a.some(d=>!!(d&&d[o]&&typeof d[o].indices=="string"))&&i.push(o);return i}function Dn(t,n,e,r,a){let i=Lr(e,r);if(i.length===0)return null;if(typeof a=="string"&&a.length>0){let o=i.find(d=>d.id===a||d.item===e?.[a]);if(o)return o}if(r==="weapon"){let o=typeof n.weaponSocket=="string"?n.weaponSocket:null;if(o){let u=i.find(p=>p.socket===o);if(u)return u}let d=t.slotSchema,l=d&&typeof d.primaryWeaponSlot=="string"?d.primaryWeaponSlot:null;if(l){let u=i.find(p=>p.socket===l);if(u)return u}}return i[0]}var Ra=t=>{let n=t?.slotOverrides;return n&&typeof n=="object"&&n.schemaVersion==="pxs-slot-overrides/1"?n:null},Kt=t=>typeof t=="number"&&Number.isFinite(t)?t:0,Pn=t=>t==="back"||t==="front"?t:void 0;function Sr(t,n){if(!t)return{dx:0,dy:0};let e=n.kind==="hat"?"headgear":n.socket==="hand_R"?"hand_R":n.socket||"weapon",r=t.slots?.[e]?.all??(n.kind==="weapon"&&e==="hand_R"?t.slots?.weapon?.all:void 0),a=t.items?.[n.id]?.all;return{dx:Kt(r?.offset?.x)+Kt(a?.offset?.x),dy:Kt(r?.offset?.y)+Kt(a?.offset?.y),ax:typeof a?.anchor?.x=="number"?a.anchor.x:typeof r?.anchor?.x=="number"?r.anchor.x:void 0,ay:typeof a?.anchor?.y=="number"?a.anchor.y:typeof r?.anchor?.y=="number"?r.anchor.y:void 0,layer:Pn(a?.layer)??Pn(r?.layer)}}function to(t,n,e,r,a,i){let o=t.sprite;if(!o||typeof o.indices!="string")return null;let d=typeof t.socket=="string"?t.socket:"",l=d?n[d]:void 0;if(!l)return null;let u=Tn(o,typeof o.transparentIndex=="number"?o.transparentIndex:-1),p=i?.ax??(t.anchor&&typeof t.anchor.x=="number"?t.anchor.x:0),k=i?.ay??(t.anchor&&typeof t.anchor.y=="number"?t.anchor.y:0),y=(t.offset&&typeof t.offset.x=="number"?t.offset.x:0)+(i?.dx??0),O=(t.offset&&typeof t.offset.y=="number"?t.offset.y:0)+(i?.dy??0),S=Kt(a?.dx),I=Kt(a?.dy),T=Pn(a?.layer)??i?.layer??l.layer??(t.mount==="headwear"?"front":"back");return{kind:"gear",width:u.width,height:u.height,indices:u.indices,palette:st(e,o,r),transparentIndex:u.transparentIndex,x:Math.round(l.x+y+S-p),y:Math.round(l.y+O+I-k),z:T}}function no(t,n,e,r){if(typeof t=="string"){if(t==="origin"||t==="center")return{x:e/2,y:r/2};if(t==="head_top")return n.head_top?{x:n.head_top.x,y:n.head_top.y}:{x:e/2,y:r*.22};if(t==="feet")return n.feet?{x:n.feet.x,y:n.feet.y}:{x:e/2,y:r*.88};let a=n[t];if(a)return{x:a.x,y:a.y};if(t==="weapon_tip"){let i=n.hand_main||n.main_hand||n.weapon||n.back;return i?{x:i.x,y:i.y}:{x:e*.65,y:r*.52}}return null}if(t&&typeof t=="object"){let a=t;return{x:typeof a.x=="number"?a.x:e/2,y:typeof a.y=="number"?a.y:r/2}}return{x:e/2,y:r/2}}function Fa(t,n,e,r,a,i,o,d){if(!t||!t.assets)return null;let l=t.assets[n.vfxId],u=l&&l.strip;if(!l||!u||typeof u.indices!="string")return null;let{cell:p,stripWidth:k,stripHeight:y,frameCount:O}=Er(l.cell,u,32,"VFX"),S=typeof n.triggerFrame=="number"?n.triggerFrame:0,I=typeof d=="number"&&Number.isFinite(d)?Math.floor(d)-S:e-S,T=l.loop!==!1?(I%O+O)%O:Math.max(0,Math.min(O-1,I)),G=no(n.anchor,r,i,o);if(!G)return null;let W=n.offset&&typeof n.offset.x=="number"?n.offset.x:0,F=n.offset&&typeof n.offset.y=="number"?n.offset.y:0,P=Hn(u,k*y);return{kind:"vfx",width:p,height:y,indices:Nr(P,k,T*p,p,y),palette:st(a,u,null),transparentIndex:typeof u.transparentIndex=="number"?u.transparentIndex:-1,x:Math.round(G.x-p/2+W),y:Math.round(G.y-y/2+F),z:n.layer==="front"?"front":"back"}}function ro(t,n,e,r,a,i,o,d,l,u){if(!t||!t.assets)return[];let p=[];for(let k of so(n,e,l,d)){if(u&&k.vfxId===u)continue;let y=Fa(t,k,e,r,a,i,o);y&&p.push(y)}return p}function It(t,n={}){let e=pt(t,n.actionName,n.directionName);if(!e)throw new Error(\'Action "\'+(n.actionName||"idle")+\'" has no decodable strip\');let r=e.action,a=e.strip,i=typeof n.lutName=="string"&&n.lutName.length>0?n.lutName:Ie,o=eo(t,e,n.outfitName),{cell:d,stripWidth:l,stripHeight:u,frameCount:p}=Er(t.cell,a,64,"rig"),k=Object.keys(e.outfitSource||{}),y=typeof r.frameDurationMs=="number"&&r.frameDurationMs>0?r.frameDurationMs:180,O=r.loop!==!1,S=Ra(t),I=n.showWeapon===!0?Dn(t,r,t.weapons,"weapon",n.weaponId):null,T=n.showHeadgear===!0?Dn(t,r,t.hats,"hat",n.hatId):null,G=n.showVfx===!0&&!!n.vfxBank,W=n.vfxOverlay&&n.vfxOverlay.vfxId&&n.vfxBank?n.vfxOverlay:null,F=n.hairVisibility||null,P=(X,re,q)=>{let le=Na(e.entry,r,X),ae=[],te=[];if(G)for(let _ of ro(n.vfxBank,r,X,le,i,re,q,e.actionName,S,W?.vfxId))(_.z==="front"?te:ae).push(_);if(W){let _=Fa(n.vfxBank,{vfxId:W.vfxId,layer:W.layer==="back"?"back":"front",triggerFrame:typeof W.triggerFrame=="number"?W.triggerFrame:0,anchor:W.socket||"center",offset:{x:W.dx??0,y:W.dy??0}},X,le,i,re,q,n.vfxOverlayFrame);_&&(_.z==="front"?te:ae).push(_)}for(let _ of[I,T]){if(!_)continue;let ne=n.gearTweaks?n.gearTweaks[_.id]:null,H=to(_.item,le,i,a,ne,Sr(S,_));H&&(H.z==="front"?te:ae).push(H)}return{back:ae,front:te}};if(o.id&&o.composition==="complete"&&o.set&&Array.isArray(o.set.frames)&&o.set.frames.length>0){if(o.set.frames.length>_n)throw new Error(`rig frame count ${o.set.frames.length} exceeds the ${_n} frame limit`);let X=st(i,o.set,a),re=[],q=d,le=u,ae=typeof o.set.transparentIndex=="number"?o.set.transparentIndex:-1,te=0;for(let _ of o.set.frames){if(!_||typeof _.indices!="string")continue;let ne=Tn(_,ae);q=ne.width,le=ne.height;let H=P(te,ne.width,ne.height);re.push({width:ne.width,height:ne.height,layers:[...H.back,{kind:"outfit",width:ne.width,height:ne.height,indices:ne.indices,palette:X,transparentIndex:ne.transparentIndex},...H.front]}),te++}if(re.length>0)return{actionName:e.actionName,directionKey:e.directionKey,directionMirrored:e.mirrored,outfit:o.id,composition:"complete",lut:i,frameCount:re.length,frameDuration:y,loop:O,frameW:q,frameH:le,source:"outfit",outfitIds:k,frames:re}}let Y=Hn(a,l*u),Z=st(i,a,null),L=typeof a.transparentIndex=="number"?a.transparentIndex:-1,$=o.set,ve=$?st(i,$,a):[],ee=e.entry.hairLayers,he=ee?st(i,ee,a):[],We=ee&&Array.isArray(ee.frames)?ee.frames:[],ge=$&&Array.isArray($.frames)?$.frames:[],we=typeof ee?.transparentIndex=="number"?ee.transparentIndex:-1,ke=typeof $?.transparentIndex=="number"?$.transparentIndex:-1,ue=[],Se=d,be=u;for(let X=0;X<p;X++){let re=[],q=d,le=u,ae=P(X,d,u),te=(H,Ne)=>{H>q&&(q=H),Ne>le&&(le=Ne)},_=We[X]||We.find(H=>H&&H.frame===X+1),ne=(H,Ne)=>{if(!Ne||typeof Ne.indices!="string"||F&&F[H]===!1)return;let Q=Tn(Ne,we);re.push({kind:H,width:Q.width,height:Q.height,indices:Q.indices,palette:he,transparentIndex:Q.transparentIndex}),te(Q.width,Q.height)};for(let H of ae.back)re.push(H);if(_&&ne("hair_back",_.hair_back),re.push({kind:"base",width:d,height:u,indices:Nr(Y,l,X*d,d,u),palette:Z,transparentIndex:L}),o.id&&$&&ge[X]&&typeof ge[X].indices=="string"){let H=Tn(ge[X],ke);re.push({kind:"outfit",width:H.width,height:H.height,indices:H.indices,palette:ve,transparentIndex:H.transparentIndex}),te(H.width,H.height)}_&&(ne("hair_bangs",_.hair_bangs),ne("hair_top",_.hair_top));for(let H of ae.front)re.push(H);q>Se&&(Se=q),le>be&&(be=le),ue.push({width:q,height:le,layers:re})}return{actionName:e.actionName,directionKey:e.directionKey,directionMirrored:e.mirrored,outfit:o.id,composition:"layered",lut:i,frameCount:ue.length,frameDuration:y,loop:O,frameW:Se,frameH:be,source:o.id?"composite":"base",outfitIds:k,frames:ue}}function Jt(t){return(n,e)=>{let r=t||(typeof document<"u"?document:void 0);if(!r)throw new Error("document is unavailable for canvas creation");let a=r.createElement("canvas");return a.width=n,a.height=e,a}}function Bn(t,n){return t.frames.map(e=>{Ot(e.width,0,"frame width",ft),Ot(e.height,0,"frame height",ft);let r=n(e.width,e.height);r.width=e.width,r.height=e.height;let a=r.getContext("2d");if(!a)throw new Error("2D canvas context is unavailable");let i=new Uint8ClampedArray(e.width*e.height*4);for(let d of e.layers){let{indices:l,width:u,height:p,palette:k,transparentIndex:y}=d,O=typeof d.x=="number"?Math.round(d.x):0,S=typeof d.y=="number"?Math.round(d.y):0,I=Math.max(0,-S),T=Math.min(p,e.height-S),G=Math.max(0,-O),W=Math.min(u,e.width-O);for(let F=I;F<T;F++)for(let P=G;P<W;P++){let Y=l[F*u+P];if(Y===y||Y>=k.length)continue;let Z=k[Y];if(!Z)continue;let L=((F+S)*e.width+(P+O))*4;i[L]=Z[0],i[L+1]=Z[1],i[L+2]=Z[2],i[L+3]=255}}let o=a.createImageData(e.width,e.height);return o.data.set(i),a.putImageData(o,0,0),r})}function Aa(t){let n=t.startsWith("#")?t.slice(1):t;return n.length<6?[9,11,16]:[parseInt(n.slice(0,2),16)||0,parseInt(n.slice(2,4),16)||0,parseInt(n.slice(4,6),16)||0]}function qt(t,n,e){let r=t.getContext("2d");if(!r||typeof r.getImageData!="function")return t;let a=t.width,i=t.height,o=r.getImageData(0,0,a,i).data,d=e(a,i);d.width=a,d.height=i;let l=d.getContext("2d");if(!l)return t;let u=l.createImageData(a,i),p=u.data,[k,y,O]=Aa(n);for(let S=0;S<i;S++)for(let I=0;I<a;I++){let T=(S*a+I)*4;o[T+3]>0?(p[T]=o[T],p[T+1]=o[T+1],p[T+2]=o[T+2],p[T+3]=o[T+3]):(I>0&&o[T-4+3]>0||I<a-1&&o[T+4+3]>0||S>0&&o[T-a*4+3]>0||S<i-1&&o[T+a*4+3]>0)&&(p[T]=k,p[T+1]=y,p[T+2]=O,p[T+3]=255)}return l.putImageData(u,0,0),d}function ao(t,n,e){let r=t.getContext("2d");if(!r||typeof r.getImageData!="function")return t;let a=t.width,i=t.height,o=r.getImageData(0,0,a,i).data,d=e(a,i);d.width=a,d.height=i;let l=d.getContext("2d");if(!l)return t;let u=l.createImageData(a,i),p=u.data,[k,y,O]=Aa(n);for(let S=0;S<o.length;S+=4)o[S+3]>0&&(p[S]=k,p[S+1]=y,p[S+2]=O,p[S+3]=o[S+3]);return l.putImageData(u,0,0),d}function Ta(t){let n={};t.gearId&&(n.gear=t.gearId);let e=typeof t.dx=="number"&&Number.isFinite(t.dx)?Math.round(t.dx):0,r=typeof t.dy=="number"&&Number.isFinite(t.dy)?Math.round(t.dy):0;if(e!==0&&(n.dx=e),r!==0&&(n.dy=r),(t.layer==="back"||t.layer==="front")&&(n.layer=t.layer),t.outline&&t.outline!=="none"&&t.outline!=="auto"&&(n.outline=t.outline),t.hairLayers){let a=["hair_back","hair_bangs","hair_top"].filter(i=>t.hairLayers[i]===!1);a.length>0&&(n.hiddenHairLayers=a)}return n}function hn(t){let n=typeof t.dx=="number"&&Number.isFinite(t.dx)?Math.round(t.dx):0,e=typeof t.dy=="number"&&Number.isFinite(t.dy)?Math.round(t.dy):0,r={vfxId:t.vfxId,anchor:t.socket||"center",layer:t.layer==="back"?"back":"front",triggerFrame:typeof t.triggerFrame=="number"&&Number.isFinite(t.triggerFrame)?Math.max(0,Math.floor(t.triggerFrame)):0};return(n!==0||e!==0)&&(r.offset={x:n,y:e}),r}function io(t,n={}){let e=pt(t,n.actionName,n.directionName);if(!e)return[];let r=Na(e.entry,e.action,n.frameIndex??0),a=Ra(t),i=new Map;if(n.showWeapon){let d=Dn(t,e.action,t.weapons,"weapon",n.weaponId);d&&d.socket&&i.set(d.socket,{gearId:d.id,ov:Sr(a,d),tweak:n.gearTweaks?.[d.id]})}if(n.showHeadgear){let d=Dn(t,e.action,t.hats,"hat",n.hatId);d&&d.socket&&i.set(d.socket,{gearId:d.id,ov:Sr(a,d),tweak:n.gearTweaks?.[d.id]})}let o=[];for(let d of Object.keys(r)){let l=r[d];if(!l)continue;let u=i.get(d),p=(u?.ov.dx??0)+(u?.tweak?.dx??0),k=(u?.ov.dy??0)+(u?.tweak?.dy??0);o.push({id:d,label:d,x:l.x+p,y:l.y+k,layer:Pn(u?.tweak?.layer)??u?.ov.layer??(l.layer==="back"?"back":"front"),isGear:!!u})}return o}function _a(t,n){let e=Math.max(.1,n.scale),r=n.frameW??n.viewportW,a=n.frameH??n.viewportH,i=Ha(n.viewportW,n.viewportH,n.offsetY,e,r,a),o=n.canvasW??i.canvasW,d=n.canvasH??i.canvasH,l=Math.round((o-i.drawW)/2),u=Math.round((d-i.canvasH)/2)+i.drawY,p=n.pillHeight??16,k=n.minGap??20,y=n.minTop??48,O=Math.max(y+40,n.maxBottom??d-96),S=n.margin??8,I=Math.round(u+(n.footPixelY??a)*e),T=n.measureLabel??(F=>Math.round(F.length*6+10)),G=t.map(F=>{let P=n.flipped?r-F.x:F.x,Y=Math.round(l+P*e),Z=Math.round(u+F.y*e),L=`${F.label} (${Math.round(F.x)},${Math.round(F.y)})`,$=Math.max(24,Math.round(T(L))),ve=P<r/2?"left":"right";return{pt:F,crossX:Y,crossY:Z,tag:L,pillW:$,side:ve,centerY:Z}}),W=[];for(let F of["left","right"]){let P=G.filter(L=>L.side===F).sort((L,$)=>L.crossY-$.crossY);if(P.length===0)continue;let Y=y-k;for(let L of P)L.centerY=Math.max(y,Math.max(Y+k,L.crossY)),Y=L.centerY;let Z=O+k;for(let L=P.length-1;L>=0;L--)P[L].centerY=Math.min(O,Math.min(Z-k,P[L].centerY)),Z=P[L].centerY;for(let L of P){let $=Math.round(L.centerY-p/2),ve=F==="left"?Math.max(S,l-14-L.pillW):Math.min(o-S-L.pillW,l+i.drawW+14),ee=F==="left"?ve+L.pillW:ve,he=F==="left"?Math.max(ee+3,L.crossX-6):Math.min(ee-3,L.crossX+6);W.push({id:L.pt.id,tag:L.tag,side:F,isGear:L.pt.isGear,crossX:L.crossX,crossY:L.crossY,elbowX:he,anchorX:ee,pillX:ve,pillY:$,pillW:L.pillW,pillH:p,centerY:L.centerY})}}return{pixelGrid:e>=4,baselineY:I,frameX:l,frameY:u,frameW:i.drawW,frameH:i.drawH,labels:W}}function gn(t,n={}){if(t.length===0)throw new Error("No frames available to export");let e=Math.max(1,Math.min(4,Math.round(n.scale??1))),r=n.createCanvas||Jt(),a=n.outlineHex?t.map(u=>qt(u,n.outlineHex,r)):t,i=Math.max(...a.map(u=>u.width)),o=Math.max(...a.map(u=>u.height)),d=r(i*a.length*e,o*e);d.width=i*a.length*e,d.height=o*e;let l=d.getContext("2d");if(!l)throw new Error("2D canvas context is unavailable");l.imageSmoothingEnabled=!1,l.clearRect(0,0,d.width,d.height);for(let u=0;u<a.length;u++){let p=a[u],k=u*i*e;n.flipped&&typeof l.save=="function"&&typeof l.translate=="function"&&typeof l.scale=="function"&&typeof l.restore=="function"?(l.save(),l.translate(k+i*e,0),l.scale(-1,1),l.drawImage(p,0,0,p.width*e,p.height*e),l.restore()):l.drawImage(p,k,0,p.width*e,p.height*e)}return d}function oo(t,n={}){let e=gn(t,n);if(typeof e.toDataURL!="function")throw new Error("Canvas toDataURL is unavailable");return e.toDataURL("image/png")}function Da(t,n,e){let r=t.strip;if(!r||typeof r.indices!="string")throw new Error("VFX asset is missing strip");let{cell:a,stripWidth:i,stripHeight:o,frameCount:d}=Er(t.cell,r,32,"VFX"),l=Hn(r,i*o),u=st(n||Ie,r,null),p=typeof r.transparentIndex=="number"?r.transparentIndex:-1,k=[];for(let O=0;O<d;O++)k.push({width:a,height:o,layers:[{kind:"vfx",width:a,height:o,indices:Nr(l,i,O*a,a,o),palette:u,transparentIndex:p}]});let y={actionName:"vfx",directionKey:null,directionMirrored:!1,outfit:"",composition:"layered",lut:n||Ie,frameCount:d,frameDuration:typeof t.frameDurationMs=="number"&&t.frameDurationMs>0?t.frameDurationMs:70,loop:t.loop!==!1,frameW:a,frameH:o,source:"base",outfitIds:[],frames:k};return{id:typeof t.id=="string"?t.id:"",label:typeof t.label=="string"?t.label:typeof t.id=="string"?t.id:"",frames:Bn(y,e),frameDuration:y.frameDuration,loop:y.loop,cell:a,frameW:a,frameH:o,frameCount:d}}function so(t,n,e,r){let a=e?.vfx;return(r&&a&&Object.hasOwn(a,r)&&Array.isArray(a[r])?a[r]:t&&t.taxonomy&&Array.isArray(t.taxonomy.vfxRefs)?t.taxonomy.vfxRefs:[]).filter(o=>!(!o||typeof o.vfxId!="string"||typeof o.triggerFrame=="number"&&n<o.triggerFrame||typeof o.endFrame=="number"&&n>o.endFrame))}function Mt(t){return String(t).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}function Pa(t){let n=String(t.id??"rig"),e=t.src||`/api/rigs/${encodeURIComponent(n)}`,r=`pxs-rig-${n.replace(/[^a-zA-Z0-9_-]/g,"_")}`,a=Number.isFinite(Number(t.scale))&&Number(t.scale)>0?Number(t.scale):4,i=String(t.action??"idle"),o=String(t.direction??"S"),d=String(t.palette??Ie),l=String(t.outfit??"none"),u=[`id="${Mt(r)}"`,`src="${Mt(e)}"`,`action="${Mt(i)}"`,`direction="${Mt(o)}"`,`palette="${Mt(d)}"`,`outfit="${Mt(l)}"`,`scale="${Mt(a)}"`].join(" "),p=[`action: ${JSON.stringify(i)}`,`direction: ${JSON.stringify(o)}`,`palette: ${JSON.stringify(d)}`,`outfit: ${JSON.stringify(l)}`,`scale: ${a}`].join(", "),k=["import { loadRig, mountRig } from \'pxs-gen\';",`const bundle = await loadRig(${JSON.stringify(e)});`,"const canvas = document.createElement(\'canvas\');",`canvas.id = ${JSON.stringify(`${r}-canvas`)};`,"document.body.append(canvas);",`mountRig(canvas, bundle, { ${p} });`].join(`\n`);return{html:`<pxs-rig ${u}></pxs-rig>`,js:k}}function lo(t,n,e,r){if(e<=0)return 0;let a=Math.max(1,n),i=Math.floor(t/a);return r?(i%e+e)%e:Math.max(0,Math.min(i,e-1))}function co(t,n,e,r,a,i){if(!i||r<=0)return{elapsed:t,playing:i};let o=t+n,d=i;if(!a){let l=Math.max(0,r-1)*e;o>=l+e&&(o=l,d=!1)}return{elapsed:o,playing:d}}function Nt(t){let n=t.viewport&&typeof t.viewport=="object"?t.viewport:{},e=typeof t.cell=="number"&&Number.isFinite(t.cell)&&t.cell>0?Math.min(ft,Math.floor(t.cell)):64,r=typeof n.width=="number"&&Number.isFinite(n.width)&&n.width>0?n.width:e,a=typeof n.height=="number"&&Number.isFinite(n.height)&&n.height>0?n.height:r,i=Math.min(An,r),o=Math.min(An,a),d=typeof n.baseOffsetY=="number"&&Number.isFinite(n.baseOffsetY)?n.baseOffsetY:0,l=Math.max(-An,Math.min(An,d));return{viewportW:i,viewportH:o,offsetY:l}}function uo(t,n,e=240,r=6){return Math.max(1,Math.min(r,Math.floor(e/Math.max(1,t,n))))}function Ha(t,n,e,r,a,i){let o=Math.max(.1,r);return{viewportW:t,viewportH:n,offsetY:e,scale:o,canvasW:Math.max(1,Math.round(t*o)),canvasH:Math.max(1,Math.round(n*o)),frameW:a,frameH:i,drawX:Math.max(0,Math.round((t-a)/2*o)),drawY:Math.round(e*o),drawW:Math.max(1,Math.round(a*o)),drawH:Math.max(1,Math.round(i*o))}}var Zt=class{constructor(n,e={}){M(this,"canvas");M(this,"ctx");M(this,"createCanvas");M(this,"maxScale");M(this,"minScale");M(this,"onFrame");M(this,"rig",null);M(this,"actionName",null);M(this,"directionKey",null);M(this,"requestedOutfit","");M(this,"lut",Ie);M(this,"scale",1);M(this,"playing",!0);M(this,"flipped",!1);M(this,"directionMirrored",!1);M(this,"playbackSpeed",1);M(this,"forceLoop",!1);M(this,"showWeapon",!1);M(this,"showHeadgear",!1);M(this,"showVfx",!1);M(this,"weaponId",null);M(this,"hatId",null);M(this,"onionSkin",!1);M(this,"onionPrevColor","#38bdf8");M(this,"onionNextColor","#f59e0b");M(this,"outlinePreset","none");M(this,"outlineBackdrop","darkroom");M(this,"gearTweaks",{});M(this,"comparingOriginal",!1);M(this,"hairVisibility",{});M(this,"vfxOverlay",null);M(this,"vfxOverlayFrame",null);M(this,"vfxBank",null);M(this,"elapsed",0);M(this,"lastTs",0);M(this,"raf",0);M(this,"plan",null);M(this,"frames",[]);M(this,"frameDuration",180);M(this,"loop",!0);M(this,"frameW",0);M(this,"frameH",0);M(this,"viewportW",64);M(this,"viewportH",64);M(this,"offsetY",0);M(this,"cache",new Map);M(this,"postCache",new Map);this.canvas=n;let r=n.getContext("2d");if(!r)throw new Error("2D canvas context is unavailable");this.ctx=r,this.createCanvas=e.createCanvas||Jt(e.document),this.maxScale=typeof e.maxScale=="number"&&e.maxScale>0?e.maxScale:6,this.minScale=typeof e.minScale=="number"&&e.minScale>0?e.minScale:1,this.scale=typeof e.scale=="number"&&e.scale>0?e.scale:1,this.vfxBank=e.vfxBank??null,this.onFrame=e.onFrame}get effectiveFlipped(){return this.directionMirrored!==this.flipped}setRig(n,e={}){let r=lt(n);if(r.length===0)throw new Error("rig has no actions");this.stop(),this.rig=n,this.cache.clear(),this.postCache.clear(),this.weaponId=null,this.hatId=null,this.gearTweaks={},this.comparingOriginal=!1,this.hairVisibility={},this.vfxOverlay=null,this.vfxOverlayFrame=null;let a=e.actionName&&r.includes(e.actionName)?e.actionName:r.includes("idle")?"idle":r[0],i=Nt(n);this.viewportW=i.viewportW,this.viewportH=i.viewportH,this.offsetY=i.offsetY,this.lut=e.lutName||Ie,this.requestedOutfit=e.outfitName||"",this.actionName=a,this.directionKey=this.pickDirection(a,e.directionName||null),this.directionMirrored=!1,e.keepScale||(this.scale=Math.max(this.minScale,Math.min(this.maxScale,uo(this.viewportW,this.viewportH,240,this.maxScale)))),this.elapsed=0,this.lastTs=0,this.playing=!0,this.applyFrames(),this.draw()}pickDirection(n,e){let r=this.rig&&this.rig.actions?this.rig.actions[n]:void 0,a=Ge(r);return a.length===0?null:e&&a.includes(e)?e:a.includes("S")?"S":a[0]}actions(){return lt(this.rig)}directions(){let n=this.rig&&this.rig.actions&&this.actionName?this.rig.actions[this.actionName]:void 0;return Ge(n)}outfits(){return this.plan?this.plan.outfitIds.slice():[]}resolvedOutfit(){return this.plan?this.plan.outfit:""}resolvedComposition(){return this.plan?this.plan.composition:"layered"}frameCount(){return this.frames.length}selectAction(n){this.rig&&this.actions().includes(n)&&(this.actionName=n,this.directionKey=this.pickDirection(n,this.directionKey),this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectDirection(n,e){if(!(!this.rig||!this.actionName)&&this.directions().includes(n)){if(this.directionKey=n,e?.preserveElapsed===!0){this.applyFrames();let r=Math.max(1,this.frames.length*this.frameDuration);this.elapsed>=r&&(this.elapsed%=r)}else this.elapsed=0,this.lastTs=0,this.applyFrames();this.draw()}}selectOutfit(n){this.requestedOutfit=n||"",this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}selectLut(n){this.lut=n||Ie,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}setScale(n){let e=Number(n);!Number.isFinite(e)||e<this.minScale||(this.scale=Math.min(this.maxScale,e),this.draw())}setShowWeapon(n){this.showWeapon=!!n,this.refreshFrames()}setShowHeadgear(n){this.showHeadgear=!!n,this.refreshFrames()}setShowVfx(n){this.showVfx=!!n,this.refreshFrames()}listWeapons(){return mt(this.rig)}setWeaponId(n){this.weaponId=n&&n.length>0?n:null,this.showWeapon=!!this.weaponId,this.refreshFrames(!0)}setHatId(n){this.hatId=n&&n.length>0?n:null,this.showHeadgear=!!this.hatId,this.refreshFrames(!0)}setPlaybackSpeed(n){let e=Number(n);!Number.isFinite(e)||e<=0||(this.playbackSpeed=Math.max(.1,Math.min(4,e)))}setForceLoop(n){this.forceLoop=!!n}effectiveLoop(){return this.loop||this.forceLoop}setOnionSkin(n){this.onionSkin=!!n,this.draw()}setOnionColors(n,e){n&&(this.onionPrevColor=n),e&&(this.onionNextColor=e),this.postCache.clear(),this.onionSkin&&this.draw()}setOutlinePreset(n,e){this.outlinePreset=n,e&&(this.outlineBackdrop=e),this.postCache.clear(),this.draw()}setOutlineBackdrop(n){this.outlineBackdrop!==n&&(this.outlineBackdrop=n,this.outlinePreset==="auto"&&(this.postCache.clear(),this.draw()))}setGearTweak(n,e){let r=this.gearTweaks[n]||{dx:0,dy:0,layer:null};this.gearTweaks[n]={dx:typeof e.dx=="number"&&Number.isFinite(e.dx)?Math.round(e.dx):r.dx,dy:typeof e.dy=="number"&&Number.isFinite(e.dy)?Math.round(e.dy):r.dy,layer:e.layer!==void 0?e.layer:r.layer},this.refreshFrames(!0)}resetGearTweak(n){delete this.gearTweaks[n],this.refreshFrames(!0)}clearGearTweaks(){this.gearTweaks={},this.refreshFrames(!0)}setComparingOriginal(n){let e=!!n;this.comparingOriginal!==e&&(this.comparingOriginal=e,this.refreshFrames(!0))}setHairLayerVisibility(n,e){this.hairVisibility[n]=!!e,this.refreshFrames(!0)}setVfxOverlay(n){this.vfxOverlay=n&&n.vfxId?{...n}:null,this.refreshFrames(!0)}setVfxOverlayFrame(n){this.vfxOverlayFrame=typeof n=="number"&&Number.isFinite(n)?Math.floor(n):null,this.vfxOverlay&&this.refreshFrames(!0)}getInspectPoints(){return this.rig?io(this.rig,{actionName:this.actionName,directionName:this.directionKey,frameIndex:this.currentFrameIndex(),weaponId:this.weaponId,hatId:this.hatId,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,gearTweaks:this.comparingOriginal?null:this.gearTweaks}):[]}exportSpriteStrip(n=1){let e=this.comparingOriginal?null:Yt(this.outlinePreset,this.outlineBackdrop);return gn(this.frames,{scale:n,outlineHex:e,flipped:this.effectiveFlipped,createCanvas:this.createCanvas})}exportSpriteStripDataUrl(n=1){let e=this.comparingOriginal?null:Yt(this.outlinePreset,this.outlineBackdrop);return oo(this.frames,{scale:n,outlineHex:e,flipped:this.effectiveFlipped,createCanvas:this.createCanvas})}setFlip(n){this.flipped=!!n,this.draw()}toggleFlip(){return this.flipped=!this.flipped,this.draw(),this.flipped}refreshFrames(n=!1){n||(this.elapsed=0,this.lastTs=0),this.postCache.clear(),this.applyFrames(),this.draw()}currentCacheKey(){let n=this.comparingOriginal?"orig":JSON.stringify(this.gearTweaks),e=JSON.stringify(this.hairVisibility),r=this.vfxOverlay?`${this.vfxOverlay.vfxId}:${this.vfxOverlay.socket||""}:${this.vfxOverlay.layer||""}:${this.vfxOverlay.triggerFrame||0}:${this.vfxOverlay.dx||0}:${this.vfxOverlay.dy||0}:${this.vfxOverlayFrame??""}`:"-";return[this.actionName,this.directionKey||"-",this.lut,this.requestedOutfit||"-",this.showWeapon?`w:${this.weaponId||"*"}`:"-",this.showHeadgear?`h:${this.hatId||"*"}`:"-",this.showVfx?"v":"-",n,e,r].join("|")}applyFrames(){if(!this.rig||!this.actionName)return;let n=this.currentCacheKey(),e=this.cache.get(n);if(!e){this.cache.size>24&&this.cache.clear();let r=It(this.rig,{actionName:this.actionName,directionName:this.directionKey,outfitName:this.requestedOutfit,lutName:this.lut,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,showVfx:this.showVfx,vfxBank:this.vfxBank,weaponId:this.weaponId,hatId:this.hatId,gearTweaks:this.comparingOriginal?null:this.gearTweaks,hairVisibility:this.hairVisibility,vfxOverlay:this.vfxOverlay,vfxOverlayFrame:this.vfxOverlayFrame}),a=Bn(r,this.createCanvas);e={plan:r,frames:a},this.cache.set(n,e)}this.plan=e.plan,this.frames=e.frames,this.frameDuration=e.plan.frameDuration,this.loop=e.plan.loop,this.frameW=e.plan.frameW,this.frameH=e.plan.frameH,this.directionMirrored=e.plan.directionMirrored,e.plan.directionKey&&e.plan.directionKey!==this.directionKey&&(this.directionKey=e.plan.directionKey)}currentFrameIndex(){return lo(this.elapsed,this.frameDuration,this.frames.length,this.effectiveLoop())}postFrame(n,e,r,a){let i=`${n}|${this.currentCacheKey()}|${e}|${a}`,o=this.postCache.get(i);if(o)return o;this.postCache.size>48&&this.postCache.clear();let d=n==="outline"?qt(r,a,this.createCanvas):ao(r,a,this.createCanvas);return this.postCache.set(i,d),d}draw(){if(this.frames.length===0)return;let n=this.frames.length,e=Math.max(0,Math.min(n-1,this.currentFrameIndex())),r=this.frames[e],a=this.comparingOriginal?null:Yt(this.outlinePreset,this.outlineBackdrop),i=a?this.postFrame("outline",e,r,a):r,o=Ha(this.viewportW,this.viewportH,this.offsetY,this.scale,this.frameW,this.frameH);(this.canvas.width!==o.canvasW||this.canvas.height!==o.canvasH)&&(this.canvas.width=o.canvasW,this.canvas.height=o.canvasH),this.ctx.imageSmoothingEnabled=!1,this.ctx.clearRect(0,0,o.canvasW,o.canvasH);let d=this.effectiveFlipped&&typeof this.ctx.save=="function"&&typeof this.ctx.translate=="function"&&typeof this.ctx.scale=="function"&&typeof this.ctx.restore=="function";d&&(this.ctx.save(),this.ctx.translate(o.canvasW,0),this.ctx.scale(-1,1));let l=typeof this.ctx.globalAlpha=="number";if(this.onionSkin&&n>1){let u=(e-1+n)%n,p=(e+1)%n,k=this.postFrame("prev",u,this.frames[u],this.onionPrevColor),y=this.postFrame("next",p,this.frames[p],this.onionNextColor);l&&(this.ctx.globalAlpha=.34),this.ctx.drawImage(k,o.drawX,o.drawY,o.drawW,o.drawH),l&&(this.ctx.globalAlpha=.28),this.ctx.drawImage(y,o.drawX,o.drawY,o.drawW,o.drawH),l&&(this.ctx.globalAlpha=1)}this.ctx.drawImage(i,o.drawX,o.drawY,o.drawW,o.drawH),d&&this.ctx.restore(),this.onFrame&&this.onFrame(e,n)}play(){if(!this.playing){let n=this.frames.length;!this.effectiveLoop()&&this.elapsed>=this.frameDuration*Math.max(0,n-1)&&(this.elapsed=0),this.lastTs=0}return this.playing=!0,this.startLoop(),!0}pause(){return this.playing=!1,!1}toggle(){return this.playing?this.pause():this.play()}stepFrame(n=1){this.playing=!1;let e=this.frames.length;if(e===0)return;let a=((this.currentFrameIndex()+n)%e+e)%e;this.elapsed=a*this.frameDuration,this.lastTs=0,this.draw()}seekFrame(n,e=!1){e||(this.playing=!1);let r=this.frames.length;if(r===0)return;let a=Math.max(0,Math.min(r-1,Math.floor(n)));this.elapsed=a*this.frameDuration,this.lastTs=0,this.draw()}setFrameIndex(n,e=!1){this.seekFrame(n,e)}startLoop(){this.raf||!this.rig||typeof requestAnimationFrame=="function"&&(this.raf=requestAnimationFrame(n=>this.tick(n)))}tick(n){this.raf=0,this.lastTs===0&&(this.lastTs=n);let e=Math.min(250,Math.max(0,n-this.lastTs));if(this.lastTs=n,this.playing&&this.frames.length>0){let r=this.currentFrameIndex(),a=co(this.elapsed,e*this.playbackSpeed,this.frameDuration,this.frames.length,this.effectiveLoop(),this.playing);this.elapsed=a.elapsed,this.playing=a.playing,(this.currentFrameIndex()!==r||!this.playing)&&this.draw()}this.rig&&this.playing&&(this.raf=requestAnimationFrame(r=>this.tick(r)))}stop(){this.raf&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(this.raf),this.raf=0}};function me(t){return t!==null&&typeof t=="object"&&!Array.isArray(t)}var fo="2026-01-26",po="ui/message",Rr="ui/notifications/host-context-changed",mo="com.google.antigravity/resources";function Ar(t){return{role:"user",content:[{type:"text",text:String(t)}]}}function _e(t,n=64){let e=String(t??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim();return e.length>n?e.slice(0,Math.max(1,n-3))+"...":e}function Tr(t){if(!me(t))return!1;let n=t[mo];return me(n)&&!!n.write}var Fr=class{constructor(n={}){M(this,"pending",new Map);M(this,"handlers",new Map);M(this,"win");M(this,"postFn");M(this,"timeoutMs");M(this,"setTimer");M(this,"clearTimer");M(this,"seq",0);M(this,"closed",!1);M(this,"hostCapabilities",{});M(this,"hostContext",{});M(this,"hostWritable",!1);M(this,"onMessageBound");this.win=n.window!==void 0?n.window:typeof window<"u"?window:null,this.postFn=n.postMessage,this.timeoutMs=typeof n.timeoutMs=="number"&&n.timeoutMs>0?n.timeoutMs:15e3;let e=typeof setTimeout=="function"?setTimeout:void 0,r=typeof clearTimeout=="function"?clearTimeout:void 0;this.setTimer=n.setTimer||(e?(i,o)=>e(i,o):()=>{});let a=r?i=>r(i):()=>{};this.clearTimer=n.clearTimer||a,this.onMessageBound=i=>this.handleIncoming(i&&i.data),this.win&&typeof this.win.addEventListener=="function"&&this.win.addEventListener("message",this.onMessageBound)}post(n){if(this.postFn){this.postFn(n);return}this.win?.parent&&typeof this.win.parent.postMessage=="function"&&this.win.parent.postMessage(n,"*")}handleIncoming(n){if(!me(n)||n.jsonrpc!=="2.0")return;let e=typeof n.id=="string"||typeof n.id=="number"||n.id===null?n.id:void 0;if(e!=null&&this.pending.has(e)){let r=this.pending.get(e);this.pending.delete(e),r.timer!==void 0&&this.clearTimer(r.timer),me(n.error)?r.reject(new Error(String(n.error.message||"Host error"))):r.resolve(n.result);return}if(typeof n.method=="string"&&n.method.length>0){let r=me(n.params)?n.params:{};n.method===Rr&&this.adoptHostContext(r);let a=n.method===Rr?{...this.hostContext}:r,i=this.handlers.get(n.method);if(i)for(let d of[...i])d(a);let o=this.handlers.get("*");if(o)for(let d of[...o])d({method:n.method,params:a})}}adoptHostContext(n){this.hostContext={...this.hostContext,...n},typeof n.theme=="string"&&typeof document<"u"&&document.documentElement&&(document.documentElement.dataset.theme=n.theme),this.hostWritable=Tr(this.hostContext)}request(n,e,r){if(this.closed)return Promise.reject(new Error("Bridge is closed"));let a=++this.seq;return new Promise((i,o)=>{let d=typeof r=="number"&&r>0?r:this.timeoutMs,l=this.setTimer(()=>{this.pending.has(a)&&(this.pending.delete(a),o(new Error(`Host request timed out: ${n}`)))},d);this.pending.set(a,{resolve:p=>i(p),reject:o,timer:l});let u={jsonrpc:"2.0",id:a,method:n};e!==void 0&&(u.params=e),this.post(u)})}notify(n,e){if(this.closed)return;let r={jsonrpc:"2.0",method:n};e!==void 0&&(r.params=e),this.post(r)}on(n,e){let r=this.handlers.get(n);return r||(r=new Set,this.handlers.set(n,r)),r.add(e),()=>{r.delete(e)}}onHostContextChanged(n){return this.on(Rr,e=>n(e))}async initialize(n,e,r){let a=await this.request("ui/initialize",{protocolVersion:fo,appInfo:{name:n,version:e},appCapabilities:{availableDisplayModes:r||["inline","fullscreen","pip"]}}),i=me(a)?a:{};return me(i.hostCapabilities)&&(this.hostCapabilities=i.hostCapabilities),me(i.hostContext)&&this.adoptHostContext(i.hostContext),this.notify("ui/notifications/initialized",{}),a}sendMessage(n){return this.request(po,Ar(n))}sendSizeChanged(n,e){this.notify("ui/notifications/size-changed",{width:Math.max(1,Math.ceil(n)||360),height:Math.max(1,Math.ceil(e)||240)})}pendingCount(){return this.pending.size}close(){if(!this.closed){this.closed=!0,this.win&&typeof this.win.removeEventListener=="function"&&this.win.removeEventListener("message",this.onMessageBound);for(let[,n]of this.pending)n.timer!==void 0&&this.clearTimer(n.timer),n.reject(new Error("Bridge closed"));this.pending.clear(),this.handlers.clear()}}};function Ba(t){return new Fr(t)}var Va="en-US";function Gn(t,n){let e=n!==void 0?n:typeof navigator<"u"?navigator:void 0,r=[t];e&&(Array.isArray(e.languages)&&e.languages.length>0&&r.push(e.languages[0]),r.push(e.language));for(let a of r){if(typeof a!="string")continue;let i=a.trim();if(i)return/^zh/i.test(i)?"zh-CN":"en-US"}return Va}function Ga(t,n){let e=me(t)?t:{};return Gn(e.locale,n)}var $a={useInProject:"Use in Project",refine:"Refine…",getCode:"Get Code",details:"Details",send:"Send",cancel:"Cancel",copy:"Copy",copied:"Copied",close:"Close",play:"Play",pause:"Pause",prevFrame:"Previous frame",nextFrame:"Next frame",flip:"Flip horizontal",zoomOut:"Zoom out",zoomIn:"Zoom in",zoomAuto:"Auto fit",backdrop:"Backdrop",bdDarkroom:"Darkroom backdrop",bdPaper:"Warm paper backdrop",bdAlpha:"Alpha grid backdrop",motion:"Motion",direction:"Direction",dirMirroredFrom:"Mirrored from {dir}",palette:"Palette",outfit:"Outfit",baseOutfit:"Base body",layers:"Layers",weapon:"Weapon",headgear:"Headgear",vfx:"VFX",vfxHintOn:"VFX overlay enabled",vfxHintIdle:"Visible on run, skid, roll, exhaust, attack, cast",fullHeadHint:"Full-head outfit covers standard headgear slot",frameOf:"Frame {i} / {n}",defaultOutfitClean:"Matches saved default outfit",dirtyOutfitLabel:"Unsaved default outfit change",baseBodyCannotSave:"Base body cannot be saved as default",readOnlySaveHint:"Host is read-only — cannot save",timelineLabel:"Frame timeline",frameLabel:"Frame {n}",saveDefaultOutfit:"Save as Default Outfit",saving:"Saving…",savedDefaultOutfit:"Saved as default outfit",saveOverrides:"Save",savedOverrides:"Saved overrides",saveReadOnlyBuiltin:"Built-in demo is read-only",saveConflict:"File changed on disk — reload first",conflictTitle:"File changed on disk since you opened it.",reloadFile:"Reload File",conflictReloaded:"Reloaded latest file from disk",emptyTitle:"No project characters yet",emptyDesc:"Ask the agent to generate a character, or browse a Starter Demo to test playback right away.",emptyCta:"Open Starter Demo",refinePlaceholder:"Describe what to adjust…",chipSilhouette:"Silhouette",chipMotion:"Motion",chipColors:"Colors",chipOutfit:"Outfit",catLocomotion:"Locomotion",catCombat:"Combat",catDefense:"Defense",catReaction:"Reaction",catOther:"Other",palOriginal:"Original",palEmber:"Ember",palFrost:"Frost",palForest:"Forest",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"Relative path from workspace",builtinCodeNote:"Built-in demo (not a workspace file)",specTitle:"Specs",specId:"ID",specPipeline:"Pipeline",pipelineModular:"Zero-AIGC Modular 64×64",pipelineNb3:"PXS-Rig (AIGC-Native / Starter)",specProfile:"Profile",specCell:"Cell",specViewport:"Viewport",specActions:"Actions",specOutfits:"Outfits",specFrameDuration:"Frame Duration",specSchema:"Format",specSize:"File Size",specPath:"Path",shortcutsTitle:"Shortcuts",kbSpace:"Play / Pause",kbArrows:"Step frames",kbFlip:"Flip",kbBg:"Backdrop",kbEsc:"Close panel",kbEnter:"Send note",yourProject:"Your Project",starterDemos:"Starter Demos",refresh:"Refresh list",switchChar:"Switch character",switchAction:"Switch motion",projectRigs:"Project Rigs",library:"Library",open1to1:"Inspect 1:1",openInWorkbench:"Playtest in Workbench",backToHub:"← Global Hub",modularRefBadge:"Zero-AIGC Modular 64",modularGroupLabel:"Zero-AIGC Modular 64×64",hubTitle:"PXS Global Hub",hubSubtitle:"Cross-project shared assets & skills · no workspace needed",hubWorkspace:"Your Project",hubWorkspaceDesc:"Rigs discovered in your active workspace. Click to open in Workbench.",hubWorkspaceBadge:"Workspace",hubTabsLabel:"Studio hub views",hubTabGlobal:"Global Hub",hubTabWorkspace:"Your Project",hubWorkspaceRefresh:"Refresh",hubWorkspaceEmptyTitle:"No project rigs discovered yet",hubWorkspaceEmptyDesc:"Place compiled rig.json or .pxsrig bundles under .pxs-gen/ or public/rigs/, or create one with pxs-create, then refresh.",secPipelines:"Two Creation Pipelines · One PXS-Rig Protocol",secPipelinesDesc:"Both pipelines emit identical .pxsrig bundles for Studio and runtime",secModular:"Zero-AIGC 64×64 Modular Recipes",secModularDesc:"Compiled live · 11 listed → 13 compiled actions · zero AIGC calls",secSkills:"Skills Quick Start",secSkillsDesc:"One-click starter prompts to paste into chat",copyPrompt:"Copy Prompt",secVfx:"Shared VFX Library",secVfxDesc:"19 public pxs-vfx assets · animated grid",vfxFilterAll:"All",vfxFilterLoop:"Loop",vfxFilterOnce:"Once",vfxFilterCombat:"Combat",vfxFilterMove:"Move & Env",secProfiles:"AIGC-Native Starter Templates",secProfilesDesc:"9 built-in specs · grouped by direction · loaded on demand",starterRefBadge:"Starter reference",starterCliLabel:"CLI command",copyCliCmd:"Copy CLI Command",secRef:"Shared Reference",secActions:"Action Categories (14)",secPalettes:"Shared Palettes (4)",vfxLoop:"Loop",vfxOnce:"One-shot",vfxFrames:"{n} frames",vfxDuration:"{ms} ms/frame",vfxCopyId:"Copy VFX ID",vfxCopyBind:"Copy Binding JSON",appearance:"Appearance",appearanceCollapse:"Collapse appearance panel",appearanceExpand:"Expand appearance panel",speed:"Playback speed",loopToggle:"Loop playback",scrubTimeline:"Scrub frame timeline",railVfx:"Shared VFX Library",railTweak:"Socket & Layer Tweak",railOnion:"Onion Skin",railInspect:"Inspect Overlay",railExport:"Export PNG & GIF",vfxDrawerEmpty:"Select a VFX card to overlay it live on the character.",vfxSocket:"Socket",vfxLayer:"Layer",vfxTriggerFrame:"Trigger frame",vfxClear:"Clear Overlay",vfxSendBind:"Send Binding JSON",tweakTargetGear:"Target gear",tweakDragHint:"Drag on canvas or use Arrow keys (±1px / Shift ±5px)",tweakLayer:"Layer",layerBack:"Back",layerFront:"Front",tweakOutline:"1px Outline",outlineNone:"None",outlineAuto:"Auto",outlineCharcoal:"Charcoal",outlineUmber:"Umber",outlineChalk:"Chalk",hairLayersTitle:"Hair Layers",hairLayersEmpty:"No separate hairLayers in this rig.",hairBack:"Back hair",hairBangs:"Bangs",hairTop:"Top hair",tweakCompare:"Hold to Compare",tweakComparing:"Showing original",tweakReset:"Reset",tweakCopyDelta:"Copy Delta JSON",tweakSendDelta:"Send Delta JSON",tweakNoGear:"No equipped gear to tweak on this rig.",exportTitle:"Export PNG & GIF",exportFormat:"Format",exportFmtPng:"PNG Strip",exportFmtGif:"Transparent GIF",exportScale:"Export scale",exportDownload:"Download PNG Strip",exportDownloadGif:"Download GIF",inspectBase:"base y={y}",inspectGridHint:"Pixel grid enabled at ≥4×",kbNudge:"Nudge gear ±1px (Tweak open)",kbNudgeFast:"Nudge gear ±5px",copiedItem:"Copied {item}",sentToChat:"Sent to chat",slotAll:"None"},ho={useInProject:"集成到项目",refine:"微调…",getCode:"获取代码",details:"详情",send:"发送",cancel:"取消",copy:"复制",copied:"已复制",close:"关闭",play:"播放",pause:"暂停",prevFrame:"上一帧",nextFrame:"下一帧",flip:"水平翻转",zoomOut:"缩小",zoomIn:"放大",zoomAuto:"自适应",backdrop:"背景",bdDarkroom:"暗房背景",bdPaper:"暖纸草稿背景",bdAlpha:"透明棋盘格",motion:"动作",direction:"方向",dirMirroredFrom:"镜像自 {dir}",palette:"配色",outfit:"装扮",baseOutfit:"基础素体",layers:"图层",weapon:"武器",headgear:"头饰",vfx:"特效",vfxHintOn:"已开启特效叠加",vfxHintIdle:"在奔跑、急停、翻滚、力竭、攻击、施法动作中生效",fullHeadHint:"当前为全头盔装扮，会覆盖常规头饰槽位",frameOf:"帧 {i} / {n}",defaultOutfitClean:"当前与默认装扮一致",dirtyOutfitLabel:"默认装扮尚未保存",baseBodyCannotSave:"基础素体不可设为默认装扮",readOnlySaveHint:"宿主为只读，无法保存",timelineLabel:"帧时间轴",frameLabel:"第 {n} 帧",saveDefaultOutfit:"设为默认装扮",saving:"保存中…",savedDefaultOutfit:"已设为默认装扮",saveOverrides:"保存",savedOverrides:"已保存配置",saveReadOnlyBuiltin:"内置示例只读",saveConflict:"文件已被修改，请先重新加载",conflictTitle:"文件在打开后已被磁盘上的其他修改更新。",reloadFile:"重新加载",conflictReloaded:"已重新加载最新文件",emptyTitle:"当前项目还没有角色",emptyDesc:"可以在对话中让 Agent 生成角色，或先打开内置示例体验播放效果。",emptyCta:"打开内置示例",refinePlaceholder:"输入你想调整的细节…",chipSilhouette:"轮廓",chipMotion:"动作",chipColors:"配色",chipOutfit:"装扮",catLocomotion:"移动",catCombat:"战斗",catDefense:"防御",catReaction:"受击",catOther:"其他",palOriginal:"原色",palEmber:"余烬",palFrost:"霜蓝",palForest:"林绿",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"相对工作区路径",builtinCodeNote:"内置示例（非工作区文件）",specTitle:"技术规格",specId:"标识 ID",specPipeline:"生产管线",pipelineModular:"零 AIGC 模块化 64×64",pipelineNb3:"PXS-Rig（AIGC 原生 / 内置模板）",specProfile:"规格档位",specCell:"单格尺寸",specViewport:"视口尺寸",specActions:"动作数量",specOutfits:"装扮数量",specFrameDuration:"帧间隔",specSchema:"格式版本",specSize:"文件大小",specPath:"文件路径",shortcutsTitle:"键盘快捷键",kbSpace:"播放 / 暂停",kbArrows:"逐帧",kbFlip:"翻转",kbBg:"背景",kbEsc:"关闭浮层",kbEnter:"发送微调",yourProject:"项目角色",starterDemos:"内置示例",refresh:"刷新列表",switchChar:"切换角色",switchAction:"切换动作",projectRigs:"项目角色",library:"角色库",open1to1:"1:1 查看",openInWorkbench:"在工作台试玩",backToHub:"← 返回总控台",modularRefBadge:"零 AIGC 模块化 64",modularGroupLabel:"零 AIGC 模块化 64×64",hubTitle:"PXS 全局工具箱",hubSubtitle:"跨项目共享资产与技能 · 无需打开工作区",hubWorkspace:"当前项目",hubWorkspaceDesc:"当前工作区发现的角色资产，点击直接进入工作台预览与操控。",hubWorkspaceBadge:"当前项目",hubTabsLabel:"工具箱视图",hubTabGlobal:"全局资产",hubTabWorkspace:"当前项目",hubWorkspaceRefresh:"刷新",hubWorkspaceEmptyTitle:"当前仓库暂未发现角色资产",hubWorkspaceEmptyDesc:"将编译好的 rig.json 或 .pxsrig 放到 .pxs-gen/ 或 public/rigs/ 下，或用 pxs-create 创建后点击刷新即可在此查看。",secPipelines:"两条创作管线 · 同一 PXS-Rig 协议",secPipelinesDesc:"两条管线输出完全相同的 .pxsrig 包，共用同一 Studio 与运行时",secModular:"零 AIGC 64×64 模块化配方",secModularDesc:"实时编译 · 配方 11 项 → 编译 13 动作 · 零 AIGC 调用",secSkills:"技能速查",secSkillsDesc:"一键复制起手 Prompt 粘贴至对话",copyPrompt:"复制 Prompt",secVfx:"公共特效库",secVfxDesc:"19 个公共特效 · 实时动画预览",vfxFilterAll:"全部",vfxFilterLoop:"循环",vfxFilterOnce:"单次",vfxFilterCombat:"战斗斩击",vfxFilterMove:"移动与环境",secProfiles:"AIGC 原生内置模板",secProfilesDesc:"9 套内置规格 · 按方向分组 · 按需加载",starterRefBadge:"选型参考模板",starterCliLabel:"CLI 命令",copyCliCmd:"复制 CLI 命令",secRef:"共享参考",secActions:"动作分类 (14)",secPalettes:"共享配色 (4)",vfxLoop:"循环",vfxOnce:"单次",vfxFrames:"{n} 帧",vfxDuration:"{ms} ms/帧",vfxCopyId:"复制 ID",vfxCopyBind:"复制绑定 JSON",appearance:"外观",appearanceCollapse:"收起外观面板",appearanceExpand:"展开外观面板",speed:"播放倍速",loopToggle:"循环播放",scrubTimeline:"拖拽搓帧时间轴",railVfx:"公共特效库",railTweak:"组件微调",railOnion:"洋葱皮",railInspect:"审片辅助",railExport:"导出 PNG 与透明 GIF",vfxDrawerEmpty:"点击任意特效卡片即可实时试挂到当前角色。",vfxSocket:"挂点",vfxLayer:"层级",vfxTriggerFrame:"触发帧",vfxClear:"清除试挂",vfxSendBind:"发送绑定 JSON",tweakTargetGear:"目标组件",tweakDragHint:"画布直接拖拽，或方向键微调（±1px / Shift ±5px）",tweakLayer:"前后层级",layerBack:"后层",layerFront:"前层",tweakOutline:"1px 外描边",outlineNone:"无",outlineAuto:"自适应深色",outlineCharcoal:"炭黑",outlineUmber:"深褐",outlineChalk:"浅粉笔色",hairLayersTitle:"头发三层显隐",hairLayersEmpty:"当前角色无独立 hairLayers。",hairBack:"后发",hairBangs:"刘海",hairTop:"头顶",tweakCompare:"按住对比原态",tweakComparing:"正在显示原态",tweakReset:"复位",tweakCopyDelta:"复制 Delta JSON",tweakSendDelta:"发送 Delta JSON",tweakNoGear:"当前未佩戴可微调组件。",exportTitle:"导出 PNG 与透明 GIF",exportFormat:"格式",exportFmtPng:"PNG 条带",exportFmtGif:"透明 GIF",exportScale:"导出倍率",exportDownload:"下载 PNG 条带",exportDownloadGif:"下载透明 GIF",inspectBase:"基准 y={y}",inspectGridHint:"≥4× 缩放自动开启像素网格",kbNudge:"微调挂点 ±1px（微调抽屉打开时）",kbNudgeFast:"微调挂点 ±5px",copiedItem:"已复制 {item}",sentToChat:"已发送至对话",slotAll:"无"},Wa={"en-US":$a,"zh-CN":ho};function V(t,n,e){let r=Wa[t]||Wa[Va],a=$a,i=r[n]??a[n]??n;if(e)for(let o of Object.keys(e))i=i.split(`{${o}}`).join(String(e[o]));return i}var go={idle:{en:"Idle",zh:"待机"},walk:{en:"Walk",zh:"行走"},run:{en:"Run",zh:"奔跑"},walk_exhausted:{en:"Exhausted Walk",zh:"力竭慢走"},skid:{en:"Skid",zh:"急停"},jump:{en:"Jump",zh:"跳跃"},fall:{en:"Fall",zh:"下落"},roll:{en:"Roll",zh:"翻滚"},guard:{en:"Guard",zh:"防御"},parry_recoil:{en:"Parry Recoil",zh:"格挡后仰"},hit:{en:"Hit",zh:"受击"},death:{en:"KO",zh:"倒下"},attack_unarmed:{en:"Unarmed Strike",zh:"空手攻击"},cast:{en:"Cast",zh:"施法"}},bo={adventurer_tunic:{en:"Adventurer Tunic",zh:"冒险者外衣"},adventure_bandana:{en:"Adventure Bandana",zh:"冒险头巾"},paladin_armor:{en:"Paladin Armor",zh:"圣骑士铠甲"},paladin_helm_armor:{en:"Paladin Helm Armor",zh:"圣骑士全盔甲"}};function Qt(t,n){let e=go[t];return e?n==="zh-CN"?e.zh:e.en:String(t).replace(/_/g," ").replace(/\\b\\w/g,r=>r.toUpperCase())}function Ua(t,n,e="en-US"){if(!t)return V(e,"baseOutfit");let r=bo[t];if(r)return e==="zh-CN"?r.zh:r.en;let a=n?.outfits?.[t]?.label;return typeof a=="string"&&a.trim()?a:t.replace(/_/g," ")}function ja(t,n){let r={original:"palOriginal",ember:"palEmber",frost:"palFrost",forest:"palForest"}[t];return r?V(n,r):t}function Wn(t){if(!t||typeof t!="object")return;let n=t;typeof n.setAttribute=="function"&&n.setAttribute("translate","no"),n.translate=!1}function za(t={}){let n=t.navigatorLike,e=t.locale??(t.hostContext!==void 0?Ga(t.hostContext,n):Gn(void 0,n)),r=new Set,a={get locale(){return e},t(i,o){return V(e,i,o)},setLocale(i){if(i!=="zh-CN"&&i!=="en-US")return;let o=e!==i;if(e=i,typeof document<"u"&&document.documentElement&&(document.documentElement.lang=i,document.documentElement.dataset.locale=i),o)for(let d of[...r])d(e,a.t)},applyHostContext(i,o){let d=Ga(i,o!==void 0?o:n);return a.setLocale(d),e},subscribe(i){return r.add(i),()=>r.delete(i)},applyToDom(i){let o=i??(typeof document<"u"?document:void 0);if(!o||typeof o.querySelectorAll!="function")return;let d=(l,u,p)=>{let k=o.querySelectorAll(l);for(let y=0;y<k.length;y++){let O=k[y];if(typeof O.getAttribute=="function"&&O.getAttribute("translate")==="no")continue;let S=O.getAttribute(u);if(!S)continue;let I=V(e,S);p==="text"?O.textContent=I:u==="data-i18n-placeholder"?O.setAttribute("placeholder",I):u==="data-i18n-title"?O.setAttribute("title",I):u==="data-i18n-aria"&&O.setAttribute("aria-label",I)}};d("[data-i18n]","data-i18n","text"),d("[data-i18n-placeholder]","data-i18n-placeholder","attr"),d("[data-i18n-title]","data-i18n-title","attr"),d("[data-i18n-aria]","data-i18n-aria","attr"),typeof document<"u"&&document.documentElement&&(document.documentElement.lang=e,document.documentElement.dataset.locale=e)}};return a}var _r=["darkroom","paper","alpha"];function yo(t){return t==="darkroom"||t==="paper"||t==="alpha"}function Vn(t){return t==="light"?"paper":"darkroom"}function xo(t){let n=_r.indexOf(t);return _r[(n+1)%_r.length]}function Ka(t={}){let n=t.theme||"dark",e=t.material||Vn(n),r=t.material!==void 0;return{get material(){return e},get theme(){return n},get pinned(){return r},setTheme(a){return n=a,r||(e=Vn(n)),e},setMaterial(a){return yo(a)&&(e=a,r=!0),e},cycle(){return this.setMaterial(xo(e))}}}function Dr(t,n={}){let e=Nt(t);try{let a=It(t,{actionName:n.actionName??void 0,directionName:n.directionName??void 0,outfitName:n.outfitName??void 0,lutName:n.lutName??void 0}).frames[0],i=-1;if(a){let o=a.layers.filter(l=>l.kind==="outfit"||l.kind==="base"),d=o.length>0?o:a.layers;for(let l of d){let u=typeof l.y=="number"?l.y:0;for(let p=0;p<l.height;p++)for(let k=0;k<l.width;k++){let y=l.indices[p*l.width+k];if(y===l.transparentIndex||y>=l.palette.length)continue;let O=p+u;O>i&&(i=O)}}}if(i>=0&&e.viewportH>0){let o=e.offsetY+i+1;return{footPct:Math.max(40,Math.min(98,o/e.viewportH*100)),footY:o,maxPixelY:i,viewportH:e.viewportH}}}catch{}return{footPct:88,footY:Math.round(e.viewportH*.88),maxPixelY:-1,viewportH:e.viewportH}}var vo=[{id:"html",labelKey:"tabHtml"},{id:"js",labelKey:"tabJs"},{id:"react",labelKey:"tabReact"}];function Ya(t){let n="";for(let e=0;e<t.length;e++){let r=t.charCodeAt(e);r>=32&&r!==127&&(n+=t[e])}return n}function Hr(t){let e=Ya(t).split("\\\\").join("/").split("/").filter(Boolean);return e.length>0?e[e.length-1]:""}function wo(t){return Ya(t).trim().split("\\\\").join("/").split("/").filter(r=>r.length>0&&r!=="."&&r!=="..").join("/")}function ko(t={}){let n=t.source&&t.source.kind==="path"?t.source.path||t.source.id:t.source?.path,e=t.path||n;return e&&e.trim()||t.fileName||(me(t.file)&&typeof t.file.name=="string"?t.file.name:"")?!1:!!(t.source&&t.source.kind==="builtin")}function So(t={}){let n=t.source&&t.source.kind==="path"?t.source.path||t.source.id:t.source?.path,e=t.path||n;if(e&&e.trim()){let o=wo(e);if(o)return`./${o}`}let r=t.fileName||"";if(!r&&me(t.file)&&typeof t.file.name=="string"&&(r=t.file.name),r){let o=Hr(r);if(o)return`./${o}`}let a=t.rigId||t.source?.id||"rig",i=Hr(a)||"rig";return`./${/\\.(pxsrig|json)$/i.test(i)?i:`${i}.pxsrig`}`}function Br(t={}){return ko(t)?`builtin:${_e(Hr(t.rigId||t.source?.id||"rig"),64)||"rig"}`:So(t)}function Pr(t){let n=Br(t),e=_e(t.id||t.rig?.id||"rig",64)||"rig",r=_e(t.action||"idle",64)||"idle",a=t.direction&&_e(t.direction,16)||"S",i=_e(t.palette||Ie,64)||Ie,o=t.outfit&&_e(t.outfit,64)||"none",d=Number(t.scale),l=Number.isFinite(d)&&d>0?d:4,u=Pa({id:e,action:r,direction:a,palette:i,outfit:o,scale:l,src:n}),p=["import { definePxsRig } from \'pxs-gen/render-canvas2d\';","","definePxsRig();","","export function CharacterPreview() {","  return (","    <pxs-rig",`      src=${JSON.stringify(n)}`,`      action=${JSON.stringify(r)}`,...t.direction?[`      direction=${JSON.stringify(a)}`]:[],`      palette=${JSON.stringify(i)}`,`      outfit=${JSON.stringify(o)}`,`      scale={${l}}`,"    />","  );","}"].join(`\n`);return{html:u.html,js:u.js,react:p,src:n}}function Za(t={}){let n=!1,e="html";return{get isOpen(){return n},get activeTab(){return e},openDrawer(){n=!0},close(){n=!1},toggle(){return n=!n,n},setTab(r){(r==="html"||r==="js"||r==="react")&&(e=r)},tabs(r="en-US"){return vo.map(a=>({id:a.id,label:V(r,a.labelKey),active:a.id===e}))},snippets(r){return Pr(r)},activeSnippet(r){return Pr(r)[e]},async copy(r){let a=Pr(r)[e],i=t.writeText||(typeof navigator<"u"&&navigator.clipboard?o=>navigator.clipboard.writeText(o):null);if(!i)throw new Error("Clipboard access is blocked by the host");return await i(a),a}}}function Co(t){return!Number.isFinite(t)||t<0?"":t<1024?`${Math.round(t)} B`:`${(t/1024).toFixed(1)} KB`}function Xa(t="en-US"){return[{keys:["Space"],label:V(t,"kbSpace")},{keys:["←","→"],label:V(t,"kbArrows")},{keys:["F"],label:V(t,"kbFlip")},{keys:["B"],label:V(t,"kbBg")},{keys:["Esc"],label:V(t,"kbEsc")}]}function Ja(t){let n=t.locale||"en-US",e=t.rig,r=[],a=(l,u,p)=>{p==null||p===""||r.push({key:l,label:u,value:String(p),translate:"no"})},i=e?pt(e,null,null):null,o=Ge(i?.action||null);a("id",V(n,"specId"),_e(e?.id||t.source?.id||t.rigId||"rig",80));let d=[t.rigId,t.source?.id,e?.id].some(l=>typeof l=="string"&&l.startsWith("modular:"));if(a("pipeline",V(n,"specPipeline"),V(n,d?"pipelineModular":"pipelineNb3")),a("profile",V(n,"specProfile"),_e(e?.profile||"",64)),a("cell",V(n,"specCell"),e?.cell?`${e.cell}×${e.cell}`:""),e){let l=Nt(e);a("viewport",V(n,"specViewport"),`${l.viewportW}×${l.viewportH}`),a("actions",V(n,"specActions"),e.actions?Object.keys(e.actions).length:0),a("outfits",V(n,"specOutfits"),e.outfits?Object.keys(e.outfits).length:0);let u=i?.action.frameDurationMs;typeof u=="number"&&u>0&&a("frameDuration",V(n,"specFrameDuration"),`${u} ms`)}return o.length>1&&a("directions",V(n,"direction"),o.join(" ")),a("schema",V(n,"specSchema"),_e(e?.schemaVersion||"pxs-rig-character/1",64)),typeof t.bytes=="number"&&t.bytes>0&&a("bytes",V(n,"specSize"),Co(t.bytes)),a("path",V(n,"specPath"),Br({...t,rigId:t.rigId||t.rig?.id})),r}function qa(){let t=!1;return{get isOpen(){return t},openPopover(){t=!0},close(){t=!1},toggle(){return t=!t,t}}}var $n="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";function Mo(t){if(typeof btoa=="function"){let e="";for(let r=0;r<t.length;r+=8192)e+=String.fromCharCode(...t.subarray(r,r+8192));return btoa(e)}let n="";for(let e=0;e<t.length;e+=3){let r=t[e],a=e+1<t.length?t[e+1]:0,i=e+2<t.length?t[e+2]:0,o=r<<16|a<<8|i;n+=$n[o>>18&63]+$n[o>>12&63]+(e+1<t.length?$n[o>>6&63]:"=")+(e+2<t.length?$n[o&63]:"=")}return n}function Qa(t){return`data:image/gif;base64,${Mo(t)}`}function Oo(t,n){let e=1<<n,r=e+1,a=n+1,i=r+1,o=new Map,d=[],l=0,u=0,p=k=>{for(l|=k<<u,u+=a;u>=8;)d.push(l&255),l>>>=8,u-=8};if(p(e),t.length>0){let k=t[0];for(let y=1;y<t.length;y++){let O=t[y],S=k<<8|O,I=o.get(S);I!==void 0?k=I:(p(k),i<4096?(o.set(S,i++),i>1<<a&&a<12&&a++):(p(e),o.clear(),a=n+1,i=r+1),k=O)}p(k)}return p(r),u>0&&d.push(l&255),d}function Eo(t,n,e,r={}){if(t.length===0)throw new Error("No frames available to encode");let a=Math.max(1,Math.floor(n)),i=Math.max(1,Math.floor(e)),o=a*i,d=[0],l=[0],u=[0],p=new Map,k=[];for(let I of t){let T=I.rgba,G=new Uint8Array(o);for(let W=0;W<o;W++){let F=W*4;if((T[F+3]??0)<128)continue;let P=T[F]??0,Y=T[F+1]??0,Z=T[F+2]??0,L=P<<16|Y<<8|Z,$=p.get(L);if($===void 0){if(d.length<256)$=d.length,d.push(P),l.push(Y),u.push(Z);else{let ve=1,ee=1/0;for(let he=1;he<256;he++){let We=P-d[he],ge=Y-l[he],we=Z-u[he],ke=We*We+ge*ge+we*we;if(ke<ee&&(ee=ke,ve=he,ke===0))break}$=ve}p.set(L,$)}G[W]=$}k.push(G)}let y=2;for(;1<<y<d.length&&y<8;)y++;let O=1<<y,S=[71,73,70,56,57,97,a&255,a>>8&255,i&255,i>>8&255,240|y-1,0,0];for(let I=0;I<O;I++)S.push(d[I]??0,l[I]??0,u[I]??0);r.loop!=="once"&&S.push(33,255,11,78,69,84,83,67,65,80,69,50,46,48,3,1,0,0,0);for(let I=0;I<t.length;I++){let T=Math.min(65535,Math.max(2,Math.round(t[I].delayMs/10)));S.push(33,249,4,9,T&255,T>>8&255,0,0),S.push(44,0,0,0,0,a&255,a>>8&255,i&255,i>>8&255,0),S.push(y);let G=Oo(k[I],y);for(let W=0;W<G.length;W+=255){let F=Math.min(G.length,W+255);S.push(F-W);for(let P=W;P<F;P++)S.push(G[P])}S.push(0)}return S.push(59),new Uint8Array(S)}function ei(t,n){if(t.length===0)throw new Error("No frames available to export");let e=Math.max(1,Math.min(4,Math.round(n.scale??1))),r=n.createCanvas||Jt(),a=n.outlineHex?t.map(y=>qt(y,n.outlineHex,r)):t,i=Math.max(...a.map(y=>y.width)),o=Math.max(...a.map(y=>y.height));if(i<=0||o<=0)throw new Error("GIF frame dimensions must be positive");let d=i*e,l=o*e,u=Math.max(20,Math.round(n.frameDurationMs)),p=!!n.flipped,k=a.map(y=>{let O=y.width,S=y.height,I=new Uint8Array(d*l*4);if(O<=0||S<=0)return{rgba:I,delayMs:u};let T=y.getContext("2d");if(!T||typeof T.getImageData!="function")throw new Error("2D canvas getImageData is unavailable for GIF export");let G=T.getImageData(0,0,O,S).data;for(let W=0;W<l;W++){let F=Math.floor(W/e);if(!(F>=S))for(let P=0;P<d;P++){let Y=Math.floor(P/e),Z=p?i-1-Y:Y;if(Z<0||Z>=O)continue;let L=(F*O+Z)*4,$=(W*d+P)*4;I[$]=G[L],I[$+1]=G[L+1],I[$+2]=G[L+2],I[$+3]=G[L+3]}}return{rgba:I,delayMs:u}});return{bytes:Eo(k,d,l,{loop:n.loop}),width:d,height:l,delayMs:u,frameCount:k.length}}var ti=520;function ni(t,n){return t<ti||n}function Gr(t){return t<ti?"floating":"docked"}function bn(t){return JSON.stringify(t,null,2)}function ri(t,n){let e=JSON.stringify(hn(t));return n?`Bind VFX for ${n}: ${e}`:`Bind VFX: ${e}`}function ai(t,n){let e=JSON.stringify(t);return n?`Apply socket/layer tweak for ${n}: ${e}`:`Apply socket/layer tweak: ${e}`}async function yn(t){if(typeof navigator<"u"&&navigator.clipboard&&typeof navigator.clipboard.writeText=="function")try{return await navigator.clipboard.writeText(t),"clipboard"}catch{}if(typeof document<"u"&&document.body&&typeof document.execCommand=="function"){let n=document.createElement("textarea");n.value=t,n.setAttribute("readonly",""),n.style.position="fixed",n.style.left="-9999px",document.body.appendChild(n),n.select();try{return document.execCommand("copy")?"execCommand":"unavailable"}finally{n.remove()}}return"unavailable"}function ii(t,n){if(typeof document>"u"||typeof t.toDataURL!="function")return!1;let e=t.toDataURL("image/png");if(!e)return!1;let r=document.createElement("a");return r.href=e,r.download=n.endsWith(".png")?n:`${n}.png`,r.style.display="none",document.body?(document.body.appendChild(r),r.click(),r.remove(),!0):!1}function oi(t,n){if(typeof document>"u"||!t.length)return!1;let e=Qa(t);if(!e)return!1;let r=document.createElement("a");return r.href=e,r.download=n.endsWith(".gif")?n:`${n}.gif`,r.style.display="none",document.body?(document.body.appendChild(r),r.click(),r.remove(),!0):!1}function Io(t,n,e=32,r=2){let a=Math.max(1,t),i=Math.max(1,n),o=Math.max(1,e-r*2),d=Math.min(o/a,o/i),l=Math.max(1,Math.round(a*d)),u=Math.max(1,Math.round(i*d));return{scale:d,dx:Math.max(0,Math.round((e-l)/2)),dy:Math.max(0,Math.round(e-r-u)),dw:l,dh:u}}function si(t,n={}){let e=Math.max(1,Math.round(n.size||32)),r=n.createCanvas||Jt(n.document),a=lt(t);if(a.length===0)return null;let i=n.actionName&&a.includes(n.actionName)?n.actionName:a.includes("idle")?"idle":a[0];try{let o=It(t,{actionName:i,directionName:n.directionName??"S",outfitName:n.outfitName??t.defaultOutfit,lutName:n.lutName||Ie}),d=Bn(o,r);if(d.length===0)return null;let l=r(e,e);l.width=e,l.height=e;let u=l.getContext("2d");if(!u)return null;u.imageSmoothingEnabled=!1,u.clearRect(0,0,e,e);let p=Io(o.frameW,o.frameH,e),k=d[0];return u.drawImage(k,p.dx,p.dy,p.dw,p.dh),l}catch{return null}}var di=["all","loop","once","combat","move"],li=new Set(["vfx_slash_arc","vfx_slash_after","vfx_cast_charge","vfx_cast_burst","vfx_arrow_shot","vfx_dual_cross","vfx_heavy_smash","vfx_lance_thrust","vfx_punch_burst","vfx_silver_rapier_thrust","vfx_silver_scythe_cleave","vfx_silver_whip_arc","vfx_silver_reabsorb"]),ci={vfx_slash_arc:"斩击弧光",vfx_slash_after:"斩击残影",vfx_cast_charge:"施法蓄力",vfx_cast_burst:"施法迸发",vfx_roll_ball:"翻滚气团",vfx_skid_dust:"急停扬尘",vfx_arrow_shot:"风矢拖尾",vfx_dual_cross:"双刃十字斩",vfx_exhaust_sweat:"力竭喘息汗珠",vfx_heavy_smash:"重劈冲击",vfx_lance_thrust:"螺旋突刺",vfx_punch_burst:"疾拳爆点",vfx_sprint_legs:"疾跑风火轮",vfx_sprint_wind:"冲刺速度线",vfx_torch_flame_stk:"贴纸火炬焰",vfx_silver_rapier_thrust:"银镜刺剑流",vfx_silver_scythe_cleave:"银月镰刃波",vfx_silver_whip_arc:"银鞭离心弧",vfx_silver_reabsorb:"银丝回收"};function ui(t,n,e="en-US"){return e==="zh-CN"&&ci[t]?ci[t]:typeof n?.label=="string"&&n.label.trim()?n.label:t}function fi(t,n,e){return e==="all"?!0:e==="loop"?n?.loop!==!1:e==="once"?n?.loop===!1:e==="combat"?li.has(t):!li.has(t)}var pi=[{id:"side_chibi_64_mvp",profile:"side_chibi_64",dirGroup:"side2",persp:"side",labelEn:"Side Chibi 64",labelZh:"横版 Q 版 64",descEn:"14-action full MVP starter",descZh:"14 动作完整 MVP 示例",cell:64,viewportW:64,viewportH:80,actionCount:14,directions:[],weapons:["spirit_grimoire"],hats:[],outfits:["adventurer_tunic"],cliCommand:"npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx"},{id:"cozy_48_pilot",profile:"cozy_48",dirGroup:"dir4",persp:"topdown4",labelEn:"Cozy 48",labelZh:"舒适四向 48",descEn:"Compact 4-way top-down pixel sprite",descZh:"轻量 4 向俯视像素角色",cell:48,viewportW:48,viewportH:60,actionCount:1,directions:["S","E","N"],weapons:[],hats:["cozy_hat"],outfits:["cozy_tunic"],cliCommand:"npx -y @pxs-gen/cli rig starter --id cozy_48_pilot --out public/rigs/cozy_48_pilot --with-vfx"},{id:"studio_64_pilot",profile:"studio_64",dirGroup:"dir4",persp:"topdown4",labelEn:"Studio 64",labelZh:"工作室四向 64",descEn:"Detailed 64px 4-way proportions",descZh:"精细 4 向角色比例",cell:64,viewportW:64,viewportH:80,actionCount:1,directions:["S","E","N"],weapons:["jade_sword"],hats:["jade_crown"],outfits:["xianxia_robe"],cliCommand:"npx -y @pxs-gen/cli rig starter --id studio_64_pilot --out public/rigs/studio_64_pilot --with-vfx"},{id:"heroic_128_pilot",profile:"heroic_128",dirGroup:"dir4",persp:"heroic",labelEn:"Heroic 128",labelZh:"高精立绘 128",descEn:"Two outfits + full-helm slot cover",descZh:"双装扮 + 全头盔覆盖槽位",cell:128,viewportW:128,viewportH:148,actionCount:1,directions:["S","E","N"],weapons:[],hats:["paladin_circlet"],outfits:["paladin_armor","paladin_helm_armor"],cliCommand:"npx -y @pxs-gen/cli rig starter --id heroic_128_pilot --out public/rigs/heroic_128_pilot --with-vfx"},{id:"heroic_256_pilot",profile:"heroic_256",dirGroup:"dir4",persp:"heroic",labelEn:"Heroic 256",labelZh:"高精细像素 256",descEn:"Fine-pixel 256px CC0 mannequin starter",descZh:"256px 细像素 CC0 灰模示例",cell:256,viewportW:256,viewportH:296,actionCount:1,directions:["S","E","N"],weapons:[],hats:[],outfits:[],cliCommand:"npx -y @pxs-gen/cli rig starter --id heroic_256_pilot --out public/rigs/heroic_256_pilot --with-vfx"},{id:"chibi_32_iso8",profile:"chibi_32_iso8",dirGroup:"dir8",persp:"iso8",labelEn:"Chibi 32 Iso8",labelZh:"迷你等距 32",descEn:"Retro 32px 8-way sprite",descZh:"复古 32px 8 向精灵",cell:32,viewportW:32,viewportH:40,actionCount:1,directions:["S","SE","E","NE","N"],weapons:["chibi_wand"],hats:["chibi_beret"],outfits:["urban_jacket"],cliCommand:"npx -y @pxs-gen/cli rig starter --id chibi_32_iso8 --out public/rigs/chibi_32_iso8 --with-vfx"},{id:"cozy_48_iso8",profile:"cozy_48_iso8",dirGroup:"dir8",persp:"iso8",labelEn:"Cozy 48 Iso8",labelZh:"舒适等距 48",descEn:"8-way isometric RPG starter",descZh:"8 向等距视角 RPG",cell:48,viewportW:48,viewportH:60,actionCount:1,directions:["S","SE","E","NE","N"],weapons:[],hats:["cozy_hat"],outfits:["cozy_tunic"],cliCommand:"npx -y @pxs-gen/cli rig starter --id cozy_48_iso8 --out public/rigs/cozy_48_iso8 --with-vfx"},{id:"studio_64_iso8",profile:"studio_64_iso8",dirGroup:"dir8",persp:"iso8",labelEn:"Studio 64 Iso8",labelZh:"工作室等距 64",descEn:"8-way detailed isometric fighter",descZh:"8 向精细等距角色",cell:64,viewportW:64,viewportH:80,actionCount:1,directions:["S","SE","E","NE","N"],weapons:["jade_sword"],hats:["jade_crown"],outfits:["xianxia_robe"],cliCommand:"npx -y @pxs-gen/cli rig starter --id studio_64_iso8 --out public/rigs/studio_64_iso8 --with-vfx"},{id:"quad_pet_64_shiba",profile:"quad_pet_64",dirGroup:"dir8",persp:"quad",labelEn:"Quad Pet 64 Shiba",labelZh:"四足柴犬 64",descEn:"8-way quadruped (5 canonical) + dual weapon slots",descZh:"8 向四足（5 主向）+ 双武器挂点",cell:64,viewportW:64,viewportH:72,actionCount:1,directions:["S","SE","E","NE","N"],weapons:["mini_pack","spirit_bell"],hats:["tiny_crown"],outfits:["adventure_bandana"],cliCommand:"npx -y @pxs-gen/cli rig starter --id quad_pet_64_shiba --out public/rigs/quad_pet_64_shiba --with-vfx"}];var No=["NW","N","NE","W",null,"E","SW","S","SE"];function Un(t,n){let e=[];if(Array.isArray(t))for(let o of t)typeof o=="string"&&o.length>0&&!e.includes(o)&&e.push(o);let r=Cr.filter(o=>!e.includes(o)),a=e.length<=1,i=No.map(o=>{if(o===null)return{key:null,center:!0,available:!1,disabled:!1,selected:!1,translucent:!1};let d=e.includes(o);return{key:o,center:!1,available:d,disabled:!d,selected:d&&o===n,translucent:!d}});return{hidden:a,available:e,missing:[...r],cells:i}}var Wr=["original","ember","frost","forest"],Vr=[[102,102,102],[153,153,153],[204,204,204]];function Lo(t){return .2126*t[0]+.7152*t[1]+.0722*t[2]}function Ro(t,n){return Math.hypot(t[0]-n[0],t[1]-n[1],t[2]-n[2])}function $r(t){return`rgb(${t[0]}, ${t[1]}, ${t[2]})`}function jn(t){if(!t)return[...Wr];let e=pt(t,null,null)?.strip.luts;if(e&&typeof e=="object"){let r=Object.keys(e),a=Wr.filter(d=>r.includes(d)),i=r.filter(d=>!a.includes(d)),o=[...a,...i];if(o.length>0)return o}return[...Wr]}function Fo(t,n,e,r=3){let a=new Map;for(let d=0;d<t.length;d++){let l=t[d];l===e||l<0||l>=n.length||a.set(l,(a.get(l)||0)+1)}let i=[...a.entries()].sort((d,l)=>l[1]-d[1]||d[0]-l[0]).map(([d])=>d),o=[];for(let d of[0,1]){for(let l of i){if(o.length>=r)break;if(o.includes(l))continue;let u=n[l];!u||u.length<3||d===0&&(Lo(u)<28||o.some(p=>n[p]&&Ro(n[p],u)<42))||o.push(l)}if(o.length>=r)break}return o}function Ur(t,n={}){let e=Math.max(1,n.limit??3),r=n.lutName||Ie,a=()=>{try{let i=pt(t,n.actionName??null,n.directionName??null),o=n.outfitName&&i?i.outfitSource[n.outfitName]:null,d=st(r,o,i?i.strip:null),l=d.length>=e?d:[...d,...Vr];return Array.from({length:e},(u,p)=>[...l[p]||Vr[p%3]])}catch{return Array.from({length:e},(i,o)=>[...Vr[o%3]])}};try{let o=It(t,{actionName:n.actionName??void 0,directionName:n.directionName??void 0,outfitName:n.outfitName??void 0,lutName:r}).frames[0];if(!o||o.layers.length===0)return a();let d=o.layers.find(p=>p.kind==="outfit")||o.layers.find(p=>p.kind==="base")||o.layers[o.layers.length-1],u=Fo(d.indices,d.palette,d.transparentIndex,e).map(p=>d.palette[p]).filter(p=>Array.isArray(p)&&p.length>=3).map(p=>[p[0],p[1],p[2]]);if(u.length===0)return a();for(;u.length<e;)u.push([...u[u.length-1]]);return u.slice(0,e)}catch{return a()}}var jr=["locomotion","combat","defense","reaction","other"],Ao={idle:"locomotion",walk:"locomotion",run:"locomotion",walk_exhausted:"locomotion",skid:"locomotion",jump:"locomotion",fall:"locomotion",roll:"locomotion",guard:"defense",parry_recoil:"defense",hit:"reaction",death:"reaction",attack_unarmed:"combat",cast:"combat"},mi={locomotion:"catLocomotion",combat:"catCombat",defense:"catDefense",reaction:"catReaction",other:"catOther"};function zr(t,n){let e=t?.actions?.[n];return!!(e?.taxonomy&&Array.isArray(e.taxonomy.vfxRefs)&&e.taxonomy.vfxRefs.length>0)}function To(t){return!t||!t.actions?!1:Object.values(t.actions).some(n=>!!(n?.taxonomy?.vfxRefs&&n.taxonomy.vfxRefs.length>0))}function _o(t,n){let e=Ao[n];if(e)return e;let r=t?.actions?.[n]?.taxonomy,a=me(r)&&typeof r.category=="string"?r.category:void 0;return a&&jr.includes(a)&&jr.includes(a)?a:"other"}function Do(t,n,e="en-US"){let r=me(t)?t:null,a=Array.isArray(t)?t.filter(d=>typeof d=="string"):lt(r),i=new Map;for(let d of a){let l=_o(r,d),u=i.get(l)||[];u.push(d),i.set(l,u)}let o=[];for(let d of jr){let l=i.get(d);!l||l.length===0||o.push({id:d,label:V(e,mi[d]),labelKey:mi[d],items:l.map(u=>({id:u,label:Qt(u,e),selected:u===n,hasVfx:r?zr(r,u):!1}))})}return o}function Kr(t,n={}){let e=n.locale||"en-US",r=lt(t);if(r.length===0)return{kind:"hidden",visible:!1};let a=n.actionName&&r.includes(n.actionName)?n.actionName:r.includes("idle")?"idle":r[0];return r.length===1?{kind:"static",visible:!0,action:r[0],label:Qt(r[0],e)}:r.length>6?{kind:"menu",visible:!0,grouped:!0,groups:Do(t,a,e)}:{kind:"menu",visible:!0,grouped:!1,groups:[{id:"all",label:V(e,"motion"),labelKey:"motion",items:r.map(i=>({id:i,label:Qt(i,e),selected:i===a,hasVfx:t?zr(t,i):!1}))}]}}function Po(t){return!t||typeof t!="object"?!1:Object.values(t).some(n=>!!(n&&n.sprite&&typeof n.sprite.indices=="string"))}function Ho(t,n={}){let e=Po(t?.hats),r=n.locale||"en-US",a=n.outfitName!==void 0?n.outfitName==="base"||n.outfitName==="none"?"":n.outfitName||"":t?.defaultOutfit||"",i=a&&t?.outfits?t.outfits[a]:void 0,o=!!(i&&(i.coverage==="full_head"||i.suppressesHeadgear===!0)),d=e&&o?V(r,"fullHeadHint"):"";return{visible:e,disabled:e&&o,suppressedByOutfit:o,forceOff:e&&o,reason:o?"helm-over-gear":null,tip:d,reasonText:d}}function Yr(t,n={}){let e=t&&t.outfits&&typeof t.outfits=="object"?Object.keys(t.outfits):[],r=n.locale||"en-US",a=n.outfitName,i="";a&&a!=="base"&&a!=="none"&&e.includes(a)?i=a:a===void 0&&t?.defaultOutfit&&e.includes(t.defaultOutfit)&&(i=t.defaultOutfit);let o=[{id:"",label:V(r,"baseOutfit"),selected:i===""}];for(let d of e)o.push({id:d,label:Ua(d,t,r),selected:i===d});return{visible:e.length>0,selected:i,options:e.length>0?o:[]}}var hi={spirit_grimoire:"灵能法典",mini_pack:"迷你背包",spirit_bell:"灵铃",tiny_crown:"迷你王冠",paladin_circlet:"圣骑头环",jade_sword:"玉剑",jade_crown:"玉冠",chibi_wand:"Q版法杖",chibi_beret:"贝雷帽",cozy_hat:"暖绒帽"};function xn(t,n,e="en-US"){return e==="zh-CN"&&hi[t]?hi[t]:n&&typeof n.label=="string"&&n.label.trim().length>0?n.label:t.replace(/_/g," ").replace(/\\b\\w/g,r=>r.toUpperCase())}function Bo(t,n={}){let e=n.locale||"en-US";return mt(t).map(r=>({id:r.id,label:xn(r.id,r.item,e),socket:r.socket,selected:n.selectedId===r.id}))}function gi(t,n,e){return La(t,n,e)}function Zr(t,n={}){let e=n.locale||"en-US",r=lt(t),a=n.actionName&&r.includes(n.actionName)?n.actionName:r.includes("idle")?"idle":r[0]||null,i=Ge(a&&t?.actions?t.actions[a]:void 0),o=i.includes(n.directionName||"")?n.directionName:i.includes("S")?"S":i[0]??null,d=Un(i,o),l=Yr(t,{outfitName:n.outfitName,locale:e}),u=Ho(t,{outfitName:l.selected||null,locale:e}),p=Bo(t,{locale:e}),k=a?zr(t,a):!1;return{motion:Kr(t,{actionName:a,locale:e}),direction:{visible:!d.hidden,available:i},compass:d,palette:{visible:!0,keys:jn(t)},outfit:l,weapon:{visible:p.length>0,options:p,count:p.length},headgear:u,vfx:{visible:To(t),actionHasVfx:k,tip:k?V(e,"vfxHintOn"):V(e,"vfxHintIdle")}}}var Go="E SE S SW W NW N NE".split(" "),[en,De,zn,Xr,tn,Kn,Yn,nn]="idle,walk,run,skid,jump,fall,roll,guard".split(","),Wo="unarmed,,sword_1,dual,polearm,heavy,staff,bow".split(",").map(t=>"attack"+(t?"_"+t:"")),Vo={L:"a",R:"d",U:"w",D:"s"},vn=(t,n)=>Object.prototype.hasOwnProperty.call(t,n),bi=(t,n)=>t<-n?-n:t>n?n:t;function yi(t){let n=t.code||t.key||"";return n===" "||n[0]==="S"&&n[2]==="a"?" ":n[0]==="S"&&n[1]==="h"?"h":n[0]==="C"&&n[1]==="o"?"c":n[0]==="A"&&n[5]?Vo[n[5]]||"":n[0]==="K"&&n[2]==="y"&&n[3]?n[3].toLowerCase():n.length===1?n.toLowerCase():""}function xi(t){for(let e of["sword","heavy","bow"]){let r=[1,2,3,4].map(a=>`attack_${e}_${a}`).filter(a=>vn(t,a));if(r.length>1)return r}let n=Wo.find(e=>vn(t,e))||Object.keys(t).find(e=>e.startsWith("attack"));return n?[n]:[]}function Jr(t,n,e){let r=t?.actions?.[n];if(!r)return e;let a=r.strip||Object.values(r.directions||{})[0]?.strip,i=a?.width&&t?.cell?Math.max(1,Math.round(a.width/t.cell)):4;return Math.max(180,i*Math.max(40,Number(r.frameDurationMs)||100))}function vi(t){let{doc:n,stage:e,rigWrap:r,getPlayer:a,getRig:i}=t,o=!1,d=0,l=0,u=1,p=0,k=0,y=0,O=0,S=0,I=0,T=1,G=0,W=1,F=0,P=0,Y=0,Z=null,L=1,$=0,ve=1,ee=0,he=1,We=0,ge="x",we=null,ke=0,ue=!1,Se=null,be=null,X=null,re=[],q=new Set,le=()=>(t.isChinese()?"操控|操控关|移动|疾跑|攻击|翻滚|跳跃|防御|操控模式：开|已切回逐帧检视":"Play|Play Off|Move|Run|Attack|Roll|Jump|Guard|Play Mode: ON|Inspect Mode").split("|"),ae=x=>q.has(x),te=()=>i()?.actions,_=x=>{let v=te();return!!(v&&vn(v,x))},ne=()=>{let x=a();if(x&&typeof x.directions=="function"){let j=x.directions();if(j.length>0)return j}let v=te();if(!v)return[];let R=x&&x.actionName?Ge(v[x.actionName]):[];if(R.length>0)return R;if(vn(v,De)){let j=Ge(v[De]);if(j.length>0)return j}for(let j of Object.values(v)){let K=Ge(j);if(K.length>0)return K}return[]},H=()=>{let x=te();if(!x)return!1;let v=R=>(R.includes("N")||R.includes("S"))&&(R.includes("E")||R.includes("W"));return vn(x,De)&&v(Ge(x[De]))?!0:Object.values(x).some(R=>v(Ge(R)))},Ne=(x,v,R)=>x.setAttribute(v,String(R)),Q=(x,v)=>x.appendChild(v),Pe=(x,v,R)=>x?.addEventListener?.(v,R),Ue=x=>typeof requestAnimationFrame=="function"?requestAnimationFrame(x):0,wn=()=>{r&&(r.style.transform=o?`translate3d(${Math.round(p)}px,${Math.round(k+y)}px,0)`:"")},ht=x=>{u=x;let v=a();v&&!H()&&v.flipped!==x<0&&v.setFlip(x<0)};function ie(x,v=!1){let R=a();!R||!x||!_(x)||(ue=!1,R.actionName!==x||v?(R.selectAction(x),R.playing||R.play(),Z=x,t.onSyncActionUi()):R.playing||R.play())}function gt(){let x=te();if(!x||G>0)return;let v=xi(x);if(!v.length)return;Y<=0&&(P=0);let R=v[P++%v.length];Y=750,F=Jr(i(),R,360),I=S=0,ie(R,!0)}function bt(){H()||G>0||y<-1||!_(tn)&&!_(Kn)||(O=-340,y=-1,F=I=0,ie(_(tn)?tn:Kn,!0))}function yt(){if(!te()||G>0)return;if(!_(Yn))return bt();let x=H();G=Jr(i(),Yn,360),W=u,ve=x?L:u,ee=x?$:0,F=I=S=0,ie(Yn,!0)}function Ve(){p=k=y=O=S=I=G=F=0,ke=0,we=null,ue=!1,wn(),o&&_(en)&&ie(en,!0)}let Xe=()=>{for(let[x,v]of re)Ne(x,"data-on",[...v].some(ae)||v==="j"&&F>0||v===" l"&&G>0||v==="kw"&&y<-.5)},je=()=>{o&&Xe()};function kn(x){if(!o){d=0;return}let v=Math.min(50,Math.max(1,x-(l||x))),R=v/1e3,j=Re=>Re>v?Re-v:0;l=x;let K=a(),qe=i(),Qe=qe?.actions;if(K&&Qe){let Re=H();Y=j(Y);let ye=+ae("d")-+ae("a"),Fe=Re?+ae("s")-+ae("w"):0,Ft=ye!==0||Fe!==0,rn=ae("c"),ct=y>=-.5,At=_(nn);if(G>0)G=j(G),p+=ve*290*R,k+=ee*290*R;else if(F>0)F=j(F),rn&&At&&(F=0,ie(nn));else if(rn&&At&&ct)S=I=0,ie(nn);else{if(ye&&ht(ye>0?1:-1),Ft){let oe=ye&&Fe?Math.SQRT2:1;L=ye/oe,$=Re?Fe/oe:0}else ke=0,we=null;if(Re&&Ft){let oe=ne(),et=oe.includes("SE")||oe.includes("SW")||oe.includes("NE")||oe.includes("NW"),tt=null;if(ye!==0&&Fe!==0)if(et){let He=Go[Math.round(Math.atan2(Fe,ye)*4/Math.PI)+8&7];oe.includes(He)&&(tt=He,we=He,ke=65)}else{let He=ge==="y"?Fe>0?"S":"N":ye>0?"E":"W",vt=ge==="y"?ye>0?"E":"W":Fe>0?"S":"N";tt=oe.includes(He)?He:oe.includes(vt)?vt:null}else{let He=ye!==0?ye>0?"E":"W":Fe>0?"S":"N";et&&ke>0&&we&&we.includes(He)&&oe.includes(we)?(ke=j(ke),tt=we):(ke=0,we=null,tt=oe.includes(He)?He:null)}tt&&K.directionKey!==tt&&(K.selectDirection(tt,{preserveElapsed:!0}),t.onSyncActionUi())}let an=ae("h")&&Ft&&_(zn)&&ct;if(an?(S+=v,I=0,T=u,he=Re?L:u,We=Re?$:0):(S>=260&&ct&&_(Xr)&&(I=Jr(qe,Xr,280),he=Re?L:T,We=Re?$:0),S=0),I>0)I=j(I),p+=he*110*R,k+=We*110*R,ct&&ie(Xr);else if(Ft){let oe=ye&&Fe?Math.SQRT2:1,et=an?245:140;p+=ye/oe*et*R,k+=Fe/oe*et*R,ct&&ie(an?zn:_(De)?De:en)}else ct&&(_(en)?ie(en):_(De)?(K.actionName!==De&&(K.selectAction(De),Z=De,t.onSyncActionUi()),ue||(ue=!0,K.seekFrame?.(0),t.onSyncActionUi())):ie(Z||Object.keys(Qe)[0]||null))}(y<0||O<0)&&(O+=1180*R,y+=O*R,y>=0?y=O=0:G<=0&&F<=0&&ie(O<0&&_(tn)?tn:_(Kn)?Kn:null)),p=bi(p,e?Math.max(120,e.clientWidth-120>>1):240),k=bi(k,Re&&e?Math.max(60,e.clientHeight-160>>1):0),wn(),Xe()}d=Ue(kn)}let Sn=()=>{d&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(d),d=0},Le=(x,v,R)=>{let j=n.createElement(x);return x==="button"&&(j.type="button"),v&&(j.className=v),R&&(j.textContent=R),j};function Je(x,v,R,j){let K=Le("button","wb-pc"),qe=Le("span","wb-pb",x);Ne(qe,"translate","no"),Q(K,qe),Q(K,Le("span","",v)),Pe(K,"click",Qe=>{Qe.stopPropagation(),j()}),Q(X,K),re.push([K,R])}function xt(){if(!e)return;Se||(Se=Le("div","wb-p"),be=Le("button","pxs-pill wb-pt"),Pe(be,"click",()=>Lt(!o)),X=Le("div","wb-pk"),Q(Se,be),Q(Se,X),Q(e,Se));let x=te()||{},v=le(),R=H();Se.hidden=!Object.keys(x).length,Ne(e,"data-play",o),Ne(e,"data-play-2d",o&&R),be&&(Ne(be,"aria-pressed",o),be.textContent=v[o?0:1]+" (P)"),X&&(X.hidden=!o,X.replaceChildren?X.replaceChildren():X.textContent="",re=[],o&&((_(De)||R)&&(R?Je("WASD",v[2],"wasd",()=>{let j=a(),K=ne();if(!j||!K.length)return;let qe=K.indexOf(j.directionKey||""),Qe=K[(qe+1)%K.length];j.selectDirection(Qe,{preserveElapsed:!0}),t.onSyncActionUi()}):Je("A/D",v[2],"ad",()=>{ht(u>0?-1:1),ie(_(De)?De:en)})),_(zn)&&Je("Shift",v[3],"h",()=>ie(zn,!0)),xi(x).length&&Je("J",v[4],"j",gt),_(Yn)&&Je("Space",v[5]," l",yt),_(tn)&&!R&&Je("W/K",v[6],"kw",bt),_(nn)&&Je("Ctrl",v[7],"c",()=>ie(nn,!0))))}function Lt(x,v=!1){let R=!!x;if(o===R)return xt();if(o=R,q.clear(),o)d||(l=0,d=Ue(kn));else{Sn();let j=ue;if(Ve(),j){let K=a();K&&!K.playing&&K.play()}}!v&&t.onToast&&t.onToast(le()[o?8:9]),xt()}let Rt=x=>{let v=x?yi(x):"";v&&(q.delete(v),je())};return typeof window<"u"&&(Pe(window,"keyup",Rt),Pe(window,"blur",()=>{q.clear(),je()}),Pe(window,"pointerup",x=>{x.button===2&&(q.delete("c"),je())})),Pe(e,"pointerdown",x=>{if(!o||t.isBlocked()||x.target?.closest?.("button,select,input,.wb-bottom-stack,.pxs-appearance-panel,.wb-scene-capsule,.wb-p"))return;let R=x.button;R?R===2&&_(nn)&&(q.add("c"),Xe()):gt()}),Pe(e,"contextmenu",x=>{o&&x.preventDefault()}),{get enabled(){return o},setEnabled:Lt,toggle:()=>Lt(!o),onRigChanged:()=>{Ve(),xt()},handleKeydown:x=>{if(!x||x.metaKey||x.altKey||t.isBlocked())return!1;let v=yi(x);return v==="p"&&!x.ctrlKey&&!x.repeat?(x.preventDefault?.(),Lt(!o),!0):!o||!v||x.ctrlKey&&!(x.code||x.key||"").startsWith("Control")||!"adwshc jkl".includes(v)?!1:(x.preventDefault?.(),q.add(v),x.repeat||(v==="a"||v==="d"?ge="x":(v==="w"||v==="s")&&(ge="y"),v==="j"?gt():v===" "||v==="l"?yt():(v==="k"||!H()&&v==="w")&&bt()),Xe(),!0)},handleKeyup:Rt,resetPosition:Ve,stop:()=>{Sn(),q.clear()}}}var wi={dark:["#38bdf8","#f59e0b","#38bdf8","#e5a94c"],light:["#0284c7","#d97706","#0284c7","#b87014"]},b=(t,n,e)=>{t&&t.setAttribute(n,String(e))},Ze=t=>{t&&t.replaceChildren&&t.replaceChildren()},w=(t,n,e)=>{t&&t.addEventListener(n,e)};function ki(t){let n=t.doc||document,e=c=>n.getElementById(c),r=(c,f="",h="")=>{let m=n.createElement(c);return f&&(m.className=f),h&&(m.textContent=h),m},a=(c,f)=>{let h=n.createElement("canvas");return h.width=c,h.height=f,h},{i18n:i,stageModel:o}=t,d=t.vfxBank,l=(c,f)=>i.t(c,f),u=()=>i.locale==="zh-CN",p=c=>t.onToast&&t.onToast(c),k=c=>t.onError&&t.onError(c),y=e("stage"),O=e("canvas"),S=e("inspect-canvas"),I=e("appearance-panel"),T=e("appearance-chip"),G=e("appearance-chip-swatches"),W=e("appearance-chip-label"),F=e("appearance-body"),P=e("appearance-title"),Y=e("appearance-collapse"),Z=e("palette-label"),L=e("palette-group"),$=e("outfit-group"),ve=e("outfit-label"),ee=e("outfit"),he=e("weapon-group"),We=e("weapon-label"),ge=e("weapon-select"),we=e("headgear-group"),ke=e("headgear-label"),ue=e("headgear-select"),Se=e("headgear-reason"),be=e("vfx-toggle"),X=e("vfx-label"),re=e("backdrop-group"),q=e("backdrop-darkroom"),le=e("backdrop-paper"),ae=e("backdrop-alpha"),te=e("zoom-out"),_=e("zoom-auto"),ne=e("zoom-label"),H=e("zoom-in"),Ne=e("motion-group"),Q=e("action-toggle"),Pe=e("action-static"),Ue=e("action-menu"),wn=e("direction-group"),ht=e("compass"),ie=e("play"),gt=e("prev-frame"),bt=e("step"),yt=e("flip"),Ve=e("speed-select"),Xe=e("loop-toggle"),je=e("scrub-bar"),kn=e("scrub-fill"),Sn=e("scrub-thumb"),Le=e("timeline"),Je=e("frame-label"),xt=e("rail-vfx"),Lt=e("rail-vfx-dot"),Rt=e("rail-tweak"),x=e("rail-tweak-dot"),v=e("rail-onion"),R=e("rail-inspect"),j=e("rail-export"),K=e("wb-drawer"),qe=e("wb-drawer-title"),Qe=e("wb-drawer-close"),Re=e("wb-panel-vfx"),ye=e("wb-vfx-filters"),Fe=e("wb-vfx-grid"),Ft=e("wb-vfx-controls"),rn=e("wb-vfx-empty"),ct=e("wb-vfx-socket-label"),At=e("wb-vfx-socket"),an=e("wb-vfx-layer-label"),oe=e("wb-vfx-layer-back"),et=e("wb-vfx-layer-front"),tt=e("wb-vfx-trigger-label"),He=e("wb-vfx-trigger-val"),vt=e("wb-vfx-trigger"),Si=e("wb-vfx-dx-val"),Xn=e("wb-vfx-dx"),Ci=e("wb-vfx-dy-val"),Jn=e("wb-vfx-dy"),qr=e("wb-vfx-clear"),Mi=e("wb-vfx-json"),Qr=e("wb-vfx-copy"),Cn=e("wb-vfx-send"),ea=e("wb-vfx-save"),Oi=e("wb-vfx-send-hint"),Ei=e("wb-panel-tweak"),ta=e("wb-tweak-empty"),Ii=e("wb-tweak-body"),Ni=e("wb-tweak-gear-label"),qn=e("wb-tweak-gear"),Li=e("wb-tweak-drag-hint"),Ri=e("wb-tweak-dx-val"),Qn=e("wb-tweak-dx"),Fi=e("wb-tweak-dy-val"),er=e("wb-tweak-dy"),Ai=e("wb-tweak-layer-label"),tr=e("wb-tweak-layer-back"),nr=e("wb-tweak-layer-front"),Ti=e("wb-tweak-outline-title"),rr=e("wb-tweak-outline-toggle"),na=e("wb-tweak-outline-presets"),_i=e("wb-tweak-hair-title"),ra=e("wb-tweak-hair-empty"),ar=e("wb-tweak-hair-row"),Mn=e("wb-tweak-compare"),aa=e("wb-tweak-reset"),Di=e("wb-tweak-json"),ia=e("wb-tweak-copy"),On=e("wb-tweak-send"),oa=e("wb-tweak-save"),Pi=e("wb-tweak-send-hint"),ir=e("export-modal"),Hi=e("export-title"),sa=e("export-close"),Bi=e("export-scale-label"),Gi=e("export-format-label"),or=e("export-fmt-png"),sr=e("export-fmt-gif"),la=e("export-stage"),Tt=e("export-canvas"),lr=e("export-meta"),cr=e("export-download"),s=null,D=null,Ce="",U="none",xe=!1,nt="png",Me=2,_t=0,Ae=!1,on=null,ca=null,wt=!1,sn=!1,$e=!1,kt="auto",dr="all",se="",rt="center",at="front",ze=0,Oe=0,Ee=0,J="",ln={index:0,count:1},ur=null,Dt=!1,da=0,ua=0,fa=0,pa=0,En=!1,cn=!1,dn=!1,Pt=0,un=new Map,fr=[],Ht=()=>(s&&J?s.gearTweaks[J]:null)||{dx:0,dy:0,layer:null},ma=()=>!!(s&&($e||Object.values(s.gearTweaks).some(c=>c.dx||c.dy||c.layer)||Object.values(s.hairVisibility).some(c=>c===!1))),ha=()=>{let c=ni(t.getViewportWidth()||760,U!=="none");return ca!==c&&(ca=c,on=null),on!==null?on:c},ga=()=>{let c=y&&y.getBoundingClientRect?y.getBoundingClientRect():{width:0,height:0};return{width:Math.round(c.width>80?c.width:t.getViewportWidth()||720),height:Math.round(c.height>80?c.height:560)}},pr=()=>D?[...mt(D),...Xt(D)]:[],mr=()=>{try{return!!(typeof window<"u"&&window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)}catch{return!1}};function fn(c){let f=c||D;if(!f)return 2;try{let h=Nt(f),{width:m,height:g}=ga(),C=U!=="none"&&Gr(t.getViewportWidth()||760)==="docked"?24:0;return Or(Math.min(Math.floor(Math.max(64,m-96-C)/Math.max(1,h.viewportW)),Math.floor(Math.max(64,g*.62)/Math.max(1,h.viewportH)))||1,1,6)}catch{return 2}}function dt(c){s&&(s.setScale(Or(c,1,6)),ne.textContent=`${s.scale}×`,te.disabled=s.scale<=1,H.disabled=s.scale>=6,fe(),t.onStateChange&&t.onStateChange())}function fe(){if(!sn||!D||!s){S.hidden=!0,ur=null,b(S,"data-label-count",0),b(S,"data-pixel-grid",!1);return}S.hidden=!1;let{width:c,height:f}=ga();S.width!==c&&(S.width=c),S.height!==f&&(S.height=f);let h=Dr(D,{actionName:s.actionName,directionName:s.directionKey,outfitName:s.requestedOutfit,lutName:s.lut}),m=_a(s.getInspectPoints(),{viewportW:s.viewportW,viewportH:s.viewportH,offsetY:s.offsetY,scale:s.scale,canvasW:c,canvasH:f,frameW:s.frameW,frameH:s.frameH,footPixelY:h&&h.maxPixelY>=0?h.maxPixelY+1:s.frameH,flipped:s.effectiveFlipped,minTop:48,maxBottom:Math.max(88,f-108)});ur=m,b(S,"data-label-count",m.labels.length),b(S,"data-pixel-grid",m.pixelGrid),b(S,"data-baseline-y",m.baselineY);let g=S.getContext("2d");if(!g||!g.beginPath)return;g.clearRect(0,0,c,f);let[,,C,E]=wi[o.theme==="light"?"light":"dark"],N=o.material==="paper";if(m.pixelGrid){g.save(),g.strokeStyle=N?"rgba(92,67,34,0.16)":"rgba(255,255,255,0.08)",g.lineWidth=1,g.beginPath();let A=Math.max(4,s.scale);for(let z=m.frameX;z<=m.frameX+m.frameW;z+=A)g.moveTo(z+.5,m.frameY),g.lineTo(z+.5,m.frameY+m.frameH);for(let z=m.frameY;z<=m.frameY+m.frameH;z+=A)g.moveTo(m.frameX,z+.5),g.lineTo(m.frameX+m.frameW,z+.5);g.stroke(),g.restore()}g.save(),g.strokeStyle=C,g.globalAlpha=.7,g.setLineDash&&g.setLineDash([4,3]),g.beginPath(),g.moveTo(Math.max(12,m.frameX-24),m.baselineY+.5),g.lineTo(Math.min(c-12,m.frameX+m.frameW+24),m.baselineY+.5),g.stroke(),g.restore();let B=N?"rgba(255,255,255,0.92)":"rgba(16,19,25,0.9)";for(let A of m.labels)g.save(),g.strokeStyle=A.isGear?E:C,g.lineWidth=1,g.beginPath(),g.moveTo(A.crossX-4,A.crossY+.5),g.lineTo(A.crossX+4,A.crossY+.5),g.moveTo(A.crossX+.5,A.crossY-4),g.lineTo(A.crossX+.5,A.crossY+4),g.stroke(),g.beginPath(),g.globalAlpha=.72,g.moveTo(A.crossX,A.crossY),g.lineTo(A.elbowX,A.centerY),g.lineTo(A.anchorX,A.centerY),g.stroke(),g.globalAlpha=1,g.fillStyle=B,g.fillRect(A.pillX,A.pillY,A.pillW,A.pillH),g.strokeRect(A.pillX+.5,A.pillY+.5,A.pillW-1,A.pillH-1),g.fillText&&(g.fillStyle=N?"#17191f":"#eef0f4",g.font="500 10px ui-monospace,monospace",g.textBaseline="middle",g.fillText(A.tag,A.pillX+5,A.centerY+.5)),g.restore()}function St(){let c=D&&s?Dr(D,{actionName:s.actionName,directionName:s.directionKey,outfitName:s.requestedOutfit,lutName:s.lut}):void 0,f=o.material;if(b(y,"data-backdrop",f),y.dataset&&(y.dataset.backdrop=f),c&&y.style&&y.style.setProperty("--pxs-ground-top",`${c.footPct.toFixed(2)}%`),s){let[h,m]=wi[o.theme==="light"?"light":"dark"];s.setOnionColors(h,m),s.setOutlineBackdrop(f)}for(let[h,m,g]of[[q,"darkroom","bdDarkroom"],[le,"paper","bdPaper"],[ae,"alpha","bdAlpha"]])b(h,"aria-pressed",f===m),b(h,"aria-label",l(g)),h.title=l(g);b(re,"aria-label",l("backdrop")),b(_,"aria-label",l("zoomAuto")),_.title=l("zoomAuto"),fe()}function Bt(c,f,h){Ze(c);for(let[m,g]of f){let C=n.createElement("option");C.value=m,C.textContent=g,c.appendChild(C)}c.value=h}function Ke(){let c=ha();if(b(I,"data-collapsed",c),T.hidden=!c,F.hidden=c,P.textContent=W.textContent=l("appearance"),b(Y,"aria-label",l("appearanceCollapse")),Y.title=l("appearanceCollapse"),b(T,"aria-label",l("appearanceExpand")),b(T,"aria-expanded",!c),!D||!s)return;Ze(G);for(let C of Ur(D,{actionName:s.actionName,directionName:s.directionKey,outfitName:s.requestedOutfit,lutName:s.lut})){let E=r("i");E.style.background=$r(C),G.appendChild(E)}Z.textContent=l("palette"),Ze(L);for(let C of jn(D)){let E=r("button","pxs-pill wb-pal-btn");E.type="button",E.id=`palette-btn-${C}`;let N=ja(C,i.locale);b(E,"data-palette",C),b(E,"aria-pressed",s.lut===C),b(E,"aria-label",`${l("palette")}: ${N}`),E.title=N;let B=r("span","pxs-swatch-dots");b(B,"aria-hidden",!0);for(let A of Ur(D,{actionName:s.actionName,directionName:s.directionKey,outfitName:s.requestedOutfit,lutName:C})){let z=r("i");z.style.background=$r(A),b(z,"data-rgb",A.join(",")),B.appendChild(z)}E.appendChild(B),E.appendChild(r("span","",N)),w(E,"click",()=>Ye(()=>s.selectLut(C))),L.appendChild(E)}let f=Yr(D,{outfitName:Ce||void 0,locale:i.locale});if($.hidden=!f.visible,ve.textContent=l("outfit"),b(ee,"aria-label",l("outfit")),f.visible){let C=s.resolvedOutfit();Ce=Ce==="base"?"base":Ce&&f.options.some(E=>E.id===Ce)?Ce:C||"base",Bt(ee,f.options.map(E=>[E.id||"base",E.label]),Ce)}else Ce="";let h=Zr(D,{actionName:s.actionName,directionName:s.directionKey,outfitName:Ce||void 0,locale:i.locale}),m=mt(D),g=Xt(D);he.hidden=m.length===0,We.textContent=l("weapon"),b(ge,"aria-label",l("weapon")),m.length&&Bt(ge,[["",l("slotAll")],...m.map(C=>[C.id,xn(C.id,C.item,i.locale)])],s.showWeapon&&s.weaponId?s.weaponId:""),we.hidden=g.length===0,ke.textContent=l("headgear"),b(ue,"aria-label",l("headgear")),g.length?(h.headgear.forceOff&&(s.showHeadgear||s.hatId)&&s.setHatId(null),ue.disabled=h.headgear.disabled,ue.title=h.headgear.tip||l("headgear"),Bt(ue,[["",l("slotAll")],...g.map(C=>[C.id,xn(C.id,C.item,i.locale)])],!h.headgear.forceOff&&s.showHeadgear&&s.hatId?s.hatId:""),Se.hidden=!h.headgear.disabled,Se.textContent=h.headgear.disabled?h.headgear.reasonText:""):(Se.hidden=!0,Se.textContent=""),be.hidden=!h.vfx.visible,X.textContent=l("vfx"),b(be,"aria-pressed",s.showVfx),b(be,"aria-label",l("vfx")),be.title=h.vfx.tip}function Gt(){let c=Kr(D,{actionName:s?s.actionName:null,locale:i.locale});c.kind==="static"?(Q.hidden=!0,Pe.hidden=!1,Pe.textContent=c.label,Ae=!1):c.kind==="menu"?(Q.hidden=!1,Pe.hidden=!0,Q.textContent=Qt(s&&s.actionName||c.groups[0].items[0].id,i.locale),b(Q,"aria-label",l("switchAction")),Q.title=l("switchAction")):(Q.hidden=!0,Pe.hidden=!0,Ae=!1),Ne.hidden=c.kind==="hidden";let f=Ae&&c.kind==="menu";if(Ue.hidden=!f,b(Q,"aria-expanded",f),Ze(Ue),!(!f||c.kind!=="menu")){b(Ue,"aria-label",l("motion"));for(let h of c.groups){if(c.grouped){let m=r("div","menu-group-label",h.label);b(m,"data-group",h.id),Ue.appendChild(m)}for(let m of h.items){let g=r("button","menu-item",m.label);g.type="button",b(g,"role","option"),b(g,"data-action",m.id),b(g,"aria-selected",!!(s&&m.id===s.actionName)),w(g,"click",()=>{Ae=!1,Ye(()=>s.selectAction(m.id))}),Ue.appendChild(g)}}}}function hr(){let c=Un(s?s.directions():[],s?s.directionKey:null);if(wn.hidden=c.hidden,b(ht,"aria-label",l("direction")),Ze(ht),c.hidden)return;let f=D&&D.actions&&s&&s.actionName?D.actions[s.actionName]:void 0;for(let h of c.cells){if(h.center||!h.key){let E=r("span","pxs-compass-center");b(E,"aria-hidden",!0),ht.appendChild(E);continue}let m=r("button","pxs-compass-cell",h.key);m.type="button",Wn(m),b(m,"data-dir",h.key),m.disabled=h.disabled,b(m,"aria-pressed",!!(h.available&&s&&h.key===s.directionKey));let g=h.available?Ir(f,h.key):null;if(g){let E=l("dirMirroredFrom",{dir:g});m.title=`${h.key} · ${E}`,b(m,"aria-label",`${l("direction")} ${h.key} (${E})`),b(m,"data-mirrored-from",g)}else b(m,"aria-label",h.available?`${l("direction")} ${h.key}`:h.key);let C=h.key;w(m,"click",()=>{!m.disabled&&s&&Ye(()=>s.selectDirection(C))}),ht.appendChild(m)}}function Te(){let c=!!(s&&s.playing);ie.textContent=l(c?"pause":"play"),b(ie,"aria-label",ie.textContent),b(gt,"aria-label",l("prevFrame")),gt.title=l("prevFrame"),b(bt,"aria-label",l("nextFrame")),bt.title=l("nextFrame"),b(yt,"aria-pressed",!!(s&&s.flipped)),b(yt,"aria-label",l("flip")),yt.title=l("flip"),b(Xe,"aria-pressed",!!(s&&s.forceLoop)),b(Xe,"aria-label",l("loopToggle")),Xe.title=l("loopToggle"),b(Ve,"aria-label",l("speed")),Ve.title=l("speed")}function In(c,f){let h=Math.max(1,f),m=h<=1?100:Math.round(c/(h-1)*100);kn.style.width=`${m}%`,Sn.style.left=`${m}%`,Je.textContent=l("frameOf",{i:c+1,n:h}),b(je,"aria-label",l("scrubTimeline")),b(je,"aria-valuemax",h),b(je,"aria-valuenow",c+1);for(let g=0;g<Le.children.length;g++){let C=Le.children[g];g===c?b(C,"aria-current","step"):C.removeAttribute("aria-current")}}function gr(c){Ze(Le),b(Le,"aria-label",l("timelineLabel"));for(let f=0;f<c;f++){let h=r("button","wb-tick-btn");h.type="button",b(h,"data-frame-index",f),b(h,"aria-label",l("frameLabel",{n:f+1})),w(h,"click",()=>{s&&(s.seekFrame(f),Te())}),Le.appendChild(h)}In(ln.index,c)}function ba(c){if(!s||s.frameCount()<=1)return;let f=je.getBoundingClientRect?je.getBoundingClientRect():{width:100,left:0},h=Math.max(0,Math.min(1,(c-(Number(f.left)||0))/Math.max(1,f.width||100)));s.seekFrame(Math.round(h*(s.frameCount()-1))),Te()}function ce(){let c=U!=="none"&&Gr(t.getViewportWidth()||760)==="floating";K.hidden=U==="none",b(K,"data-drawer",U),b(K,"data-floating",c),Re.hidden=U!=="vfx",Ei.hidden=U!=="tweak",b(xt,"aria-pressed",U==="vfx"),b(Rt,"aria-pressed",U==="tweak"),b(v,"aria-pressed",wt),b(R,"aria-pressed",sn),b(j,"aria-pressed",xe),Lt.hidden=!se,x.hidden=!ma();for(let[f,h]of[[xt,"railVfx"],[Rt,"railTweak"],[v,"railOnion"],[R,"railInspect"],[j,"railExport"],[Qe,"close"]])b(f,"aria-label",l(h)),f.title=l(h);qe.textContent=U==="vfx"?l("railVfx"):U==="tweak"?l("railTweak"):"",b(O,"data-drag",U==="tweak"&&!!J),b(O,"data-dragging",Dt)}function ya(c){let f=mr();for(let h of fr){if(!h.d.frames.length)continue;let m=h.d.frames[f?0:Math.floor(c/h.d.frameDuration)%h.d.frames.length],g=Math.max(1,Math.min(2,Math.floor(Math.min(48/Math.max(1,m.width),36/Math.max(1,m.height)))||1)),C=m.width*g,E=m.height*g;h.c.width!==C&&(h.c.width=C),h.c.height!==E&&(h.c.height=E);let N=h.c.getContext("2d");N&&(N.imageSmoothingEnabled=!1,N.clearRect(0,0,C,E),N.drawImage(m,0,0,C,E))}}let Nn=()=>{Pt&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(Pt),Pt=0};function Wi(){if(Nn(),U!=="vfx"||(ya(Date.now()),mr()||typeof requestAnimationFrame!="function"))return;let c=f=>{if(U!=="vfx"){Pt=0;return}ya(f),Pt=requestAnimationFrame(c)};Pt=requestAnimationFrame(c)}let Ln=c=>Math.max(-128,Math.min(128,Number.isFinite(c)?Math.round(c):0)),Ct=c=>c&&typeof c=="object"&&!Array.isArray(c)?JSON.parse(JSON.stringify(c)):{};function xa(){let c=D&&D.slotOverrides&&D.slotOverrides.schemaVersion==="pxs-slot-overrides/1"?Ct(D.slotOverrides):{},f={schemaVersion:"pxs-slot-overrides/1",slots:Ct(c.slots)},h=Ct(c.items);if(s)for(let[g,C]of Object.entries(s.gearTweaks)){if(!C||!C.dx&&!C.dy&&!C.layer)continue;let E=Ct(h[g]),N=Ct(E.all),B=Ct(N.offset);(C.dx||C.dy)&&(N.offset={x:Ln((Number(B.x)||0)+C.dx),y:Ln((Number(B.y)||0)+C.dy)}),(C.layer==="back"||C.layer==="front")&&(N.layer=C.layer),E.all=N,h[g]=E}Object.keys(h).length&&(f.items=h);let m=Ct(c.vfx);if(se&&s){let g=s.actionName||"idle",C=Array.isArray(m[g])?[...m[g]].filter(N=>N&&N.vfxId!==se):[],E={vfxId:se,layer:at==="back"?"back":"front",triggerFrame:Math.max(0,Math.floor(ze)),anchor:rt||"center"};(Oe||Ee)&&(E.offset={x:Ln(Oe),y:Ln(Ee)}),C.push(E),m[g]=C}return Object.keys(m).length&&(f.vfx=m),f}let va=(c,f,h,m,g)=>{let C=!!t.onSaveOverrides,E=C&&(!t.canSaveOverrides||t.canSaveOverrides());if(c&&(c.hidden=!C,c.disabled=!E||!f||dn,c.textContent=l(dn?"saving":"saveOverrides")),h){let N=[];if(C&&!E&&t.getSaveReadOnlyHint){let B=t.getSaveReadOnlyHint();B&&N.push(B)}m||N.push(g),h.hidden=N.length===0,h.textContent=N.join(" · ")}};async function wa(){if(!(dn||!t.onSaveOverrides||!D||t.canSaveOverrides&&!t.canSaveOverrides())){dn=!0,ut(),pe();try{await t.onSaveOverrides(xa())}catch(c){let f=c instanceof Error?c.message:String(c||"save failed");k(f),p(f)}finally{dn=!1,ut(),pe()}}}function ut(){let c=!!se;rn.hidden=c,Ft.hidden=!c,rn.textContent=l("vfxDrawerEmpty"),ct.textContent=l("vfxSocket"),an.textContent=l("vfxLayer"),oe.textContent=l("layerBack"),et.textContent=l("layerFront"),b(oe,"aria-pressed",at==="back"),b(et,"aria-pressed",at==="front"),tt.textContent=l("vfxTriggerFrame"),He.textContent=String(ze),vt.value=String(ze),b(vt,"max",Math.max(0,(s?s.frameCount():4)-1)),Si.textContent=`${Oe}px`,Xn.value=String(Oe),Ci.textContent=`${Ee}px`,Jn.value=String(Ee),qr.textContent=l("vfxClear"),Qr.textContent=l("vfxCopyBind"),Cn.textContent=l("vfxSendBind"),Mi.textContent=c?bn(hn({vfxId:se,socket:rt,layer:at,triggerFrame:ze,dx:Oe,dy:Ee})):"";let f=t.canSendChat();Cn.hidden=!f,Cn.disabled=!f||!c||cn,va(ea,c,Oi,f,u()?"可复制 JSON 粘贴到对话中使用。":"Copy JSON to paste into chat.")}let Be=()=>{s&&s.setVfxOverlay(se?{vfxId:se,socket:rt,layer:at,triggerFrame:ze,dx:Oe,dy:Ee}:null),ce(),ut()};function Wt(){let c=d&&d.assets||{},f=Object.keys(c);Ze(ye);for(let m of di){let g=r("button","pxs-pill",m==="all"?`${l("vfxFilterAll")} ${f.length}`:l(m==="loop"?"vfxFilterLoop":m==="once"?"vfxFilterOnce":m==="combat"?"vfxFilterCombat":"vfxFilterMove"));g.type="button",b(g,"data-wb-vfx-filter",m),b(g,"aria-pressed",dr===m),w(g,"click",()=>{dr=m,Wt()}),ye.appendChild(g)}Ze(Fe),fr.length=0;for(let m of f){let g=c[m];if(!fi(m,g,dr))continue;if(!un.has(m))try{un.set(m,Da(g,"original",a))}catch{un.set(m,null)}let C=un.get(m)||null,E=r("button","wb-vfx-card");E.type="button",b(E,"data-wb-vfx-id",m),b(E,"aria-pressed",se===m);let N=r("div","pxs-stage wb-vfx-thumb");b(N,"data-backdrop","darkroom");let B=a(48,36);b(B,"aria-hidden",!0),N.appendChild(B),E.appendChild(N),E.appendChild(r("span","wb-vfx-name",ui(m,g,i.locale))),w(E,"click",()=>{se=se===m?"":m,Be(),Wt()}),Fe.appendChild(E),C&&fr.push({d:C,c:B})}let h=[...new Set(["center","head_top","feet","weapon_tip",...s?s.getInspectPoints().map(m=>m.id):[]])];h.includes(rt)||(rt="center"),Bt(At,h.map(m=>[m,m]),rt),ut(),Wi()}function br(c){if(!(!s||!D||!c)){if(mt(D).some(f=>f.id===c)){(!s.showWeapon||s.weaponId!==c)&&s.setWeaponId(c);return}Xt(D).some(f=>f.id===c)&&!Zr(D,{actionName:s.actionName,directionName:s.directionKey,outfitName:Ce||void 0,locale:i.locale}).headgear.forceOff&&(!s.showHeadgear||s.hatId!==c)&&s.setHatId(c)}}let Vt=c=>{!s||!J||(br(J),s.setGearTweak(J,c),fe(),Ke(),pe(),ce(),t.onStateChange&&t.onStateChange())},pn=(c,f)=>{let h=Ht();Vt({dx:Math.max(-32,Math.min(32,h.dx+c)),dy:Math.max(-32,Math.min(32,h.dy+f))})},yr=()=>{let c=Ht();return Ta({gearId:J||void 0,dx:c.dx,dy:c.dy,layer:c.layer,outline:$e?kt:"none",hairLayers:s?s.hairVisibility:null})};function pe(){let c=pr();ta.hidden=c.length>0,Ii.hidden=c.length===0,ta.textContent=l("tweakNoGear"),c.length&&(!J||!c.some(N=>N.id===J))&&(J=c[0].id),Ni.textContent=l("tweakTargetGear"),Bt(qn,c.map(N=>[N.id,`${xn(N.id,N.item,i.locale)} (${N.socket||N.kind})`]),J),Li.textContent=l("tweakDragHint");let f=Ht();Ri.textContent=`${f.dx}px`,Qn.value=String(f.dx),Fi.textContent=`${f.dy}px`,er.value=String(f.dy),Ai.textContent=l("tweakLayer"),tr.textContent=l("layerBack"),nr.textContent=l("layerFront"),b(tr,"aria-pressed",f.layer==="back"),b(nr,"aria-pressed",f.layer==="front"),Ti.textContent=l("tweakOutline"),rr.textContent=$e?u()?"已开启":"On":u()?"已关闭":"Off",b(rr,"aria-pressed",$e),Ze(na);let h={auto:l("outlineAuto"),charcoal:l("outlineCharcoal"),umber:l("outlineUmber"),chalk:l("outlineChalk")};for(let N of Oa){let B=r("button","wb-outline-btn");B.type="button",b(B,"data-outline-preset",N),b(B,"aria-pressed",kt===N);let A=r("span","wb-outline-sw");A.style.background=Yt(N,o.material)||"#090b10",B.appendChild(A),B.appendChild(r("span","",h[N]||N)),w(B,"click",()=>{kt=N,$e=!0,s&&s.setOutlinePreset(N,o.material),pe(),ce(),t.onStateChange&&t.onStateChange()}),na.appendChild(B)}_i.textContent=l("hairLayersTitle");let m=D&&s?gi(D,s.actionName,s.directionKey):[];ra.hidden=m.length>0,ar.hidden=m.length===0,ra.textContent=l("hairLayersEmpty"),Ze(ar);let g={hair_back:l("hairBack"),hair_bangs:l("hairBangs"),hair_top:l("hairTop")};for(let N of m){let B=r("button","pxs-pill",g[N]);B.type="button",b(B,"data-hair-layer",N),b(B,"aria-pressed",s?s.hairVisibility[N]!==!1:!0),w(B,"click",()=>{s&&(s.setHairLayerVisibility(N,s.hairVisibility[N]===!1),pe(),ce(),t.onStateChange&&t.onStateChange())}),ar.appendChild(B)}let C=!!(s&&s.comparingOriginal);Mn.textContent=l(C?"tweakComparing":"tweakCompare"),b(Mn,"aria-pressed",C),aa.textContent=l("tweakReset"),Di.textContent=bn(yr()),ia.textContent=l("tweakCopyDelta"),On.textContent=l("tweakSendDelta");let E=t.canSendChat();On.hidden=!E,On.disabled=!E||cn,va(oa,!!D,Pi,E,u()?"可复制 Delta JSON 粘贴到对话中使用。":"Copy Delta JSON to paste into chat.")}let xr=()=>{_t&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(_t),_t=0},ka=()=>s?Math.max(20,Math.round(s.frameDuration/Math.max(.1,s.playbackSpeed))):100,Rn=()=>s&&!s.comparingOriginal?Yt(s.outlinePreset,o.material):null;function it(){if(xr(),ir.hidden=!xe,!(!xe||!s||!D)){Hi.textContent=l("exportTitle"),Bi.textContent=l("exportScale"),Gi.textContent=l("exportFormat"),or.textContent=l("exportFmtPng"),sr.textContent=l("exportFmtGif"),b(or,"aria-pressed",nt==="png"),b(sr,"aria-pressed",nt==="gif"),b(sa,"aria-label",l("close"));for(let c of["1","2","4"])b(e(`export-scale-${c}`),"aria-pressed",String(Me)===c);try{if(nt==="gif"){if(!s.frames.length)throw new Error("No frames available to export");cr.textContent=l("exportDownloadGif"),b(la,"data-backdrop","alpha");let c=Rn(),f=c?s.frames.map(A=>qt(A,c,a)):s.frames,h=Math.max(...f.map(A=>A.width)),m=Math.max(...f.map(A=>A.height)),g=h*Me,C=m*Me,E=ka(),N=s.effectiveFlipped;Tt.width=g,Tt.height=C;let B=A=>{let z=f[A];if(!z)return;let de=Tt.getContext("2d");if(!de)return;de.imageSmoothingEnabled=!1,de.clearRect(0,0,g,C),N&&typeof de.save=="function"&&typeof de.translate=="function"&&typeof de.scale=="function"&&typeof de.restore=="function"?(de.save(),de.translate(g,0),de.scale(-1,1),de.drawImage(z,0,0,z.width*Me,z.height*Me),de.restore()):de.drawImage(z,0,0,z.width*Me,z.height*Me)};if(B(0),!mr()&&f.length>1&&typeof requestAnimationFrame=="function"){let A=0,z=0,de=jt=>{if(!xe||nt!=="gif"||!s){_t=0;return}A||(A=jt);let zt=Math.floor(Math.max(0,jt-A)/E)%f.length;zt!==z&&(z=zt,B(zt)),_t=requestAnimationFrame(de)};_t=requestAnimationFrame(de)}lr.textContent=`${s.frameCount()}f · ${g}×${C} px @ ${Me}× · ${E}ms`}else{cr.textContent=l("exportDownload"),b(la,"data-backdrop",o.material);let c=gn(s.frames,{scale:Me,outlineHex:Rn(),flipped:s.effectiveFlipped,createCanvas:a});Tt.width=c.width,Tt.height=c.height;let f=Tt.getContext("2d");f&&(f.imageSmoothingEnabled=!1,f.clearRect(0,0,c.width,c.height),f.drawImage(c,0,0,c.width,c.height)),lr.textContent=`${s.frameCount()}f · ${c.width}×${c.height} px @ ${Me}×`}}catch(c){lr.textContent=c instanceof Error?c.message:String(c)}}}function Ye(c){if(s)try{c(),Ke(),Gt(),hr(),St(),Te(),Le.children.length!==s.frameCount()&&gr(s.frameCount()),In(s.currentFrameIndex(),s.frameCount()),U==="vfx"&&ut(),U==="tweak"&&pe(),xe&&it(),fe(),t.onStateChange&&t.onStateChange()}catch(f){k("Error: "+(f instanceof Error?f.message:"decode failed"))}}function vr(){Ve.children.length!==Mr.length&&Bt(Ve,Mr.map(c=>[String(c),`${c}×`]),String(s?s.playbackSpeed:1)),Ve.value=String(s?s.playbackSpeed:1),b(te,"aria-label",l("zoomOut")),te.title=l("zoomOut"),b(H,"aria-label",l("zoomIn")),H.title=l("zoomIn"),St(),Ke(),Gt(),hr(),Te(),s?gr(s.frameCount()):In(ln.index,ln.count),ce(),U==="vfx"&&Wt(),U==="tweak"&&pe(),xe&&it(),fe()}function $t(c){U=U===c&&c!=="none"?"none":c,U!=="tweak"&&s&&s.comparingOriginal&&s.setComparingOriginal(!1),U==="tweak"&&J&&br(J),U==="vfx"?Wt():Nn(),U==="tweak"&&pe(),ce(),Ke(),fe(),t.onOverlayChange&&t.onOverlayChange()}function Sa(c,f={}){D=c,Ce="",J="",se="",Oe=0,Ee=0,ze=0,$e=!1,kt="auto",s?(s.stop(),s.vfxBank=d):s=new Zt(O,{maxScale:6,minScale:1,vfxBank:d,onFrame:(m,g)=>{ln={index:m,count:g},Le.children.length!==g&&gr(g),In(m,g),s&&(ie.textContent=s.playing?l("pause"):l("play")),fe()}}),s.showWeapon=!1,s.showHeadgear=!1,s.showVfx=!1,s.flipped=!1,s.setOutlinePreset("none",o.material),s.setOnionSkin(wt),s.setRig(c,{lutName:"original",keepScale:f.keepScale});let h=pr();J=h.length?h[0].id:"",dt(f.keepScale?s.scale:fn(c)),vr(),s.play(),Te(),Ut.onRigChanged(c)}function Vi(c,f={}){if(!s){Sa(c,{keepScale:f.keepScale});return}let h=f.actionName!==void 0?f.actionName:s.actionName,m=f.directionName!==void 0?f.directionName:s.directionKey,g=f.lutName!==void 0?f.lutName:s.lut,C=f.outfitName!==void 0?f.outfitName:Ce,E=f.keepScale!==void 0?f.keepScale:!0,N=s.showWeapon,B=s.weaponId,A=s.showHeadgear,z=s.hatId,de=s.showVfx;D=c,Ce=C,se="",Oe=0,Ee=0,ze=0,$e=!1,kt="auto",s.stop(),s.vfxBank=d,s.showWeapon=!1,s.showHeadgear=!1,s.showVfx=!1,s.setOutlinePreset("none",o.material),s.setOnionSkin(wt),s.setRig(c,{actionName:h,directionName:m,outfitName:C,lutName:g,keepScale:E});let jt=mt(c),zt=Xt(c);B&&jt.some(mn=>mn.id===B)?s.setWeaponId(B):N&&!B&&jt.length>0&&s.setShowWeapon(!0),z&&zt.some(mn=>mn.id===z)?s.setHatId(z):A&&!z&&zt.length>0&&s.setShowHeadgear(!0),de&&s.setShowVfx(!0);let wr=pr();(!J||!wr.some(mn=>mn.id===J))&&(J=wr.length?wr[0].id:""),dt(E?s.scale:fn(c)),vr(),s.play(),Te(),Ut.onRigChanged(c)}async function Ca(c){if(!(cn||!t.canSendChat()||!t.onSendChat)){cn=!0,ut(),pe();try{await t.onSendChat(c),p(l("sentToChat"))}catch(f){let h=(u()?"发送失败：":"Failed to send: ")+(f instanceof Error?f.message:String(f||"unknown error"));k(h),p(h)}finally{cn=!1,ut(),pe()}}}let Ut=vi({doc:n,stage:y,rigWrap:O,getPlayer:()=>s,getRig:()=>D,isChinese:u,isBlocked:()=>U!=="none"||xe||Ae,onSyncActionUi:()=>{Gt(),hr(),Te(),fe()},onToast:p});function $i(c){if(!c||typeof c.key!="string"||c.metaKey||c.altKey)return!1;let f=c.target,h=f&&f.tagName?f.tagName.toUpperCase():"";if(c.key==="Escape")return xe?(xe=!1,it(),ce(),t.onOverlayChange&&t.onOverlayChange(),!0):Ae?(Ae=!1,Gt(),!0):U!=="none"?($t("none"),!0):!1;if(f&&(f.isContentEditable||h==="INPUT"||h==="TEXTAREA"||h==="SELECT")||!s)return!1;if(Ut.handleKeydown(c))return!0;if(c.ctrlKey)return!1;if(U==="tweak"&&J&&/^Arrow/.test(c.key)){c.preventDefault&&c.preventDefault();let m=c.shiftKey?5:1;return pn(c.key==="ArrowLeft"?-m:c.key==="ArrowRight"?m:0,c.key==="ArrowUp"?-m:c.key==="ArrowDown"?m:0),!0}return c.key===" "||c.key==="Spacebar"?(c.preventDefault&&c.preventDefault(),s.toggle(),Te(),!0):c.key==="ArrowLeft"?(c.preventDefault&&c.preventDefault(),Ye(()=>s.stepFrame(-1)),!0):c.key==="ArrowRight"?(c.preventDefault&&c.preventDefault(),Ye(()=>s.stepFrame(1)),!0):c.key==="f"||c.key==="F"?(s.toggleFlip(),Te(),fe(),!0):c.key==="b"||c.key==="B"?(o.cycle(),St(),!0):!1}w(Y,"click",()=>{on=!0,Ke(),fe()}),w(T,"click",()=>{on=!1,Ke(),fe()}),w(ee,"change",()=>{s&&(Ce=ee.value||"base",Ye(()=>s.selectOutfit(Ce)))}),w(ge,"change",()=>{if(s){let c=ge.value||null;Ye(()=>{s.setWeaponId(c),c&&(J=c)})}}),w(ue,"change",()=>{if(s&&!ue.disabled){let c=ue.value||null;Ye(()=>{s.setHatId(c),c&&(J=c)})}}),w(be,"click",()=>{s&&(s.setShowVfx(!s.showVfx),Ke())}),w(q,"click",()=>{o.setMaterial("darkroom"),St()}),w(le,"click",()=>{o.setMaterial("paper"),St()}),w(ae,"click",()=>{o.setMaterial("alpha"),St()}),w(te,"click",()=>s&&dt(s.scale-1)),w(H,"click",()=>s&&dt(s.scale+1)),w(_,"click",()=>D&&dt(fn(D))),w(y,"wheel",c=>{s&&(c.preventDefault&&c.preventDefault(),dt(s.scale+(c.deltaY<0?1:-1)))}),w(y,"dblclick",()=>D&&dt(fn(D))),w(Q,"click",()=>{Ae=!Ae,Gt(),t.onOverlayChange&&t.onOverlayChange()}),w(ie,"click",()=>{s&&(s.toggle(),Te())}),w(gt,"click",()=>s&&Ye(()=>s.stepFrame(-1))),w(bt,"click",()=>s&&Ye(()=>s.stepFrame(1))),w(yt,"click",()=>{s&&(s.toggleFlip(),Te(),fe())}),w(Ve,"change",()=>{let c=Number(Ve.value);s&&Number.isFinite(c)&&c>0&&s.setPlaybackSpeed(c)}),w(Xe,"click",()=>{s&&(s.setForceLoop(!s.forceLoop),Te())}),w(je,"pointerdown",c=>{let f=c;typeof f.button=="number"&&f.button!==0||(En=!0,ba(f.clientX))}),w(O,"pointerdown",c=>{if(U!=="tweak"||!J||!s)return;let f=c;if(typeof f.button=="number"&&f.button!==0)return;let h=Ht();Dt=!0,da=f.clientX,ua=f.clientY,fa=h.dx,pa=h.dy,ce()});let Ma=()=>{En=!1,Dt&&(Dt=!1,ce()),s&&s.comparingOriginal&&(s.setComparingOriginal(!1),pe())};typeof window<"u"&&(w(window,"pointermove",c=>{let f=c;En&&ba(f.clientX),Dt&&s&&J&&Vt({dx:Math.max(-32,Math.min(32,fa+Math.round((f.clientX-da)/Math.max(1,s.scale)*(s.effectiveFlipped?-1:1)))),dy:Math.max(-32,Math.min(32,pa+Math.round((f.clientY-ua)/Math.max(1,s.scale))))})}),w(window,"pointerup",Ma),w(window,"pointercancel",Ma)),w(xt,"click",()=>$t("vfx")),w(Rt,"click",()=>$t("tweak")),w(v,"click",()=>{wt=!wt,s&&s.setOnionSkin(wt),ce()}),w(R,"click",()=>{sn=!sn,fe(),ce()}),w(j,"click",()=>{xe=!xe,it(),ce(),t.onOverlayChange&&t.onOverlayChange()}),w(Qe,"click",()=>$t("none")),w(At,"change",()=>{rt=At.value||"center",Be()}),w(oe,"click",()=>{at="back",Be()}),w(et,"click",()=>{at="front",Be()}),w(vt,"input",()=>{ze=Math.max(0,Math.floor(Number(vt.value)||0)),Be()}),w(Xn,"input",()=>{Oe=Math.round(Number(Xn.value)||0),Be()}),w(e("wb-vfx-dx-minus"),"click",()=>{Oe=Math.max(-32,Oe-1),Be()}),w(e("wb-vfx-dx-plus"),"click",()=>{Oe=Math.min(32,Oe+1),Be()}),w(Jn,"input",()=>{Ee=Math.round(Number(Jn.value)||0),Be()}),w(e("wb-vfx-dy-minus"),"click",()=>{Ee=Math.max(-32,Ee-1),Be()}),w(e("wb-vfx-dy-plus"),"click",()=>{Ee=Math.min(32,Ee+1),Be()}),w(qr,"click",()=>{se="",Be(),Wt()}),w(Qr,"click",async()=>{if(!se)return;let c=bn(hn({vfxId:se,socket:rt,layer:at,triggerFrame:ze,dx:Oe,dy:Ee})),f=await yn(c);p(f==="unavailable"?c:l("copiedItem",{item:se}))}),w(Cn,"click",()=>{se&&Ca(ri({vfxId:se,socket:rt,layer:at,triggerFrame:ze,dx:Oe,dy:Ee},t.getRigLabel()))}),w(ea,"click",()=>{wa()}),w(qn,"change",()=>{J=qn.value,br(J),Ke(),pe(),fe()}),w(Qn,"input",()=>Vt({dx:Math.round(Number(Qn.value)||0)})),w(e("wb-tweak-dx-minus"),"click",()=>pn(-1,0)),w(e("wb-tweak-dx-plus"),"click",()=>pn(1,0)),w(er,"input",()=>Vt({dy:Math.round(Number(er.value)||0)})),w(e("wb-tweak-dy-minus"),"click",()=>pn(0,-1)),w(e("wb-tweak-dy-plus"),"click",()=>pn(0,1)),w(tr,"click",()=>Vt({layer:Ht().layer==="back"?null:"back"})),w(nr,"click",()=>Vt({layer:Ht().layer==="front"?null:"front"})),w(rr,"click",()=>{$e=!$e,s&&s.setOutlinePreset($e?kt:"none",o.material),pe(),ce(),t.onStateChange&&t.onStateChange()});let Ui=()=>{s&&s.comparingOriginal&&(s.setComparingOriginal(!1),pe())};w(Mn,"pointerdown",()=>{s&&(s.setComparingOriginal(!0),pe())});for(let c of["pointerup","pointerleave","pointercancel"])w(Mn,c,Ui);w(aa,"click",()=>{s&&(s.clearGearTweaks(),$e=!1,kt="auto",s.setOutlinePreset("none",o.material),s.hairVisibility={},s.setComparingOriginal(!1),s.setVfxOverlay(s.vfxOverlay),fe(),pe(),ce(),t.onStateChange&&t.onStateChange())}),w(ia,"click",async()=>{let c=bn(yr()),f=await yn(c);p(f==="unavailable"?c:l("copiedItem",{item:"Delta JSON"}))}),w(On,"click",()=>{Ca(ai(yr(),t.getRigLabel()))}),w(oa,"click",()=>{wa()}),w(sa,"click",()=>{xe=!1,it(),ce(),t.onOverlayChange&&t.onOverlayChange()}),w(or,"click",()=>{nt!=="png"&&(nt="png",it())}),w(sr,"click",()=>{nt!=="gif"&&(nt="gif",it())});for(let c of["1","2","4"])w(e(`export-scale-${c}`),"click",()=>{Me=Number(c),it()});return w(cr,"click",()=>{if(!(!s||!D))try{if(nt==="gif"){let c=ei(s.frames,{scale:Me,frameDurationMs:ka(),loop:s.effectiveLoop()?"infinite":"once",outlineHex:Rn(),flipped:s.effectiveFlipped,createCanvas:a}),f=`${D.id||"rig"}-${s.actionName||"idle"}${s.directionKey?"-"+s.directionKey:""}-${Me}x.gif`;p(oi(c.bytes,f)?f:l("copied"))}else{let c=gn(s.frames,{scale:Me,outlineHex:Rn(),flipped:s.effectiveFlipped,createCanvas:a}),f=`${D.id||"rig"}-${s.actionName||"idle"}-${Me}x.png`;p(ii(c,f)?f:l("copied"))}}catch(c){k(c instanceof Error?c.message:String(c))}}),{get player(){return s},get drawer(){return U},get exportOpen(){return xe},get actionMenuOpen(){return Ae},get appearanceCollapsed(){return ha()},get inspectEnabled(){return sn},get onionEnabled(){return wt},get tweakDirty(){return ma()},get lastInspectLayout(){return ur},get lastFrame(){return ln},buildSlotOverrides:xa,setVfxBank:c=>{d=c,un.clear(),s&&(s.vfxBank=c),U==="vfx"&&Wt(),Ke()},setPlayEnabled:(c,f)=>{Ut.setEnabled(c,f)},setRig:Sa,reloadRig:Vi,clearRig:()=>{s&&(s.pause(),s.stop()),D=null,Dt=!1,En=!1,xe=!1,Ae=!1,Ut.setEnabled(!1,!0),Nn(),xr(),ir&&(ir.hidden=!0),Ue&&(Ue.hidden=!0),b(Q,"aria-expanded",!1),fe(),ce()},setDrawer:$t,closeDrawer:()=>{U!=="none"&&$t("none")},closeExport:()=>{xe&&(xe=!1,it(),ce(),t.onOverlayChange&&t.onOverlayChange())},closeActionMenu:()=>{Ae&&(Ae=!1,Gt())},handleKeydown:$i,applyScale:dt,computeFitScale:fn,applyStageMaterial:St,syncLayout:()=>{ce(),Ke(),fe()},syncPlayback:()=>{Te()},renderAll:vr,updateChatHint:()=>{ut(),pe()},stop:()=>{Ut.stop(),Nn(),xr(),s&&s.stop()}}}return Ji($o);})();\nglobalThis.PXSPlayer = PXSStudioUI;\n</script><script>(()=>{"use strict";const u=PXSStudioUI,C="pxs-rig-character/1",S="antigravity-file://",G="com.google.antigravity/resources/write",U=10*1024*1024,B={"schemaVersion":"vfx-bank/1","assets":{"vfx_slash_arc":{"id":"vfx_slash_arc","label":"Slash Arc","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"BgAOARIABgEIAwYBDAAGAQgDBgEMAAQBDgMGAQgADgESAAYBCAMGAQwABgEIAwYBDAAEAQ4DBgEGAAQBCgMEAQ4ABAEEAwgGBAMEAQgABAEEAwgGBAMEAQgABAECAw4GBAMEAQQABAEKAwQBDgAEAQQDCAYEAwQBCAAEAQQDCAYEAwQBCAAEAQIDDgYEAwQBAgAEAQIDCgYCAwIBDAAEAQIDBgYEAwYGAgMCAQYABAECAwYGBgMEBgIDBAEEAAQBAgMEBgoDBgYCAwIBAgAEAQIDCgYCAwIBDAAEAQIDBgYEAwYGAgMCAQYABAECAwYGBgMEBgIDBAEEAAQBAgMEBgoDBgYCAwYBAgMEBggDBAEKAAQBAgMEBgQDBAEEAwIGAgMCAQQABAECAwQGBAMGAQIDBAYCAwgBAgMCBgQDCgEEAwIGAgMGAQIDBAYIAwQBCgAEAQIDBAYEAwQBBAMCBgIDAgEEAAQBAgMEBgQDBgECAwQGAgMIAQIDAgYEAwoBBAMCBgIDBAECAwQGAgMKAQwAAgECAwQGAgMMAQIDBAEEAAIBAgMEBgIDBgECAAQBBAMCBgIDBAECAwQGAgMEAQYABgECAwIGAgMCAQIDBAYCAwoBDAACAQIDBAYCAwwBAgMEAQQAAgECAwQGAgMGAQIABAEEAwIGAgMEAQIDBAYCAwQBBgAGAQIDAgYCAwIBAgMCBgIDBAEUAAIDBAYCAwQBCAAGAQYAAgECAwIGAgMEAQgABgECAwYBAgMCBgIDBAEMAAIBAgMCBgIDAgECAwIGAgMEARQAAgMEBgIDBAEIAAYBBgACAQIDAgYCAwQBCAAGAQIDBgECAwIGAgMEAQwAAgECAwIGBAMCBgIDBAEWAAIDAgYCAwQBFgACAwIGAgMEAQ4ABgECAAIBAgMCBgIDAgEOAAIBAgMCBgQDAgYCAwQBFgACAwIGAgMEARYAAgMCBgIDBAEOAAYBAgACAQIDAgYCAwIBDgACAQIDAgYEAwIGAgMCARgAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBDgAEAQIDAgECAwIGAgMCARgAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBDgAEAQIDAgECAwIGAgMEARYAAgMCBgIDAgEYAAIDAgYCAwIBGAACAQIDAgYCAwIBEAAGAQIDAgYCAwQBFgACAwIGAgMCARgAAgMCBgIDAgEYAAIBAgMCBgIDAgEQAAYBAgMEBgIDAgEWAAIDAgYCAwQBFgACAwIGAgMEARYAAgECAwIGAgMCARYAAgMEBgIDAgEWAAIDAgYCAwQBFgACAwIGAgMEARYAAgECAwIGAgMCARYAAgECAwIGAgMEARQAAgMEBgIDBAEUAAIDBAYCAwIBFgACAQIDAgYCAwQBFAACAQIDAgYCAwQBFAACAwQGAgMEARQAAgMEBgIDAgEWAAIBAgMCBgIDBAEUAAIHAgMEBgIDAgEUAAIBAgMCBgQDBAESAAIBAgMCBgIDBgESAAIBAgMEBgIDBgEQAAIHAgMEBgIDAgEUAAIBAgMCBgQDBAESAAIBAgMCBgIDBgESAAIBAgMEBgIDBgEQAAIBAgcEAwQBFAAEAQIDBAYCAwIBEgACAQIDBAYEAwYBDgAEAQIDBAYEAwoBCAACAQIHBAMEARQABAECAwQGAgMCARIAAgECAwQGBAMGAQ4ABAECAwQGBAMKAQgABAECBwQBGAAEAQIDAgYCAwIBEgAEAQIDBgYEAwQBDgAEAQIDBgYIAwQBBgAEAQIHBAEYAAQBAgMCBgIDAgESAAQBAgMGBgQDBAEOAAQBAgMGBggDBAEIAAYBHAACAQQHBAEUAAQBBAMGBgIDAgEQAAQBBAMKBgIDAgEIAAYBHAACAQQHBAEUAAQBBAMGBgIDAgEQAAQBBAMKBgIDAgEqAAgBGAAGAQQDAgcEARIABgEIAwIHBAEqAAgBGAAGAQQDAgcEARIABgEIAwIHBAEGAA==","codec":"rle-b64/1","palette":[[0,0,0],[8,16,34],[16,67,92],[32,183,208],[93,238,242],[170,248,250],[255,255,255],[77,116,255]],"luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_slash_after":{"id":"vfx_slash_after","label":"Slash Afterimage","frameDurationMs":60,"loop":false,"cell":32,"strip":{"width":96,"height":32,"transparentIndex":0,"indices":"DAAMARQADAEUAAwBFAAMARQADAEUAAwBEAAGAQgDBgEMAAYBCAMGAQwABgEIAwYBDAAGAQgDBgEMAAYBCAMGAQwABgEIAwYBCgAEAQQDCAYEAwQBCAAEAQQDCAYCAwIHAgEKAAQBAgcCAwgGAgMCBwQBCAAEAQQDCAYEAwQBCAAEAQQDCAYCAwIHAgEKAAQBAgcCAwgGAgMCBwQBBgAEAQIDBgYEAwYGAgMCAQYABAECAwYGBAMCBgIDBAEIAAQBAgMCBgIDAgYEAwYGAgMCAQYABAECAwYGBAMGBgIDAgEGAAQBAgMGBgQDAgYCAwQBCAAEAQIDAgYCAwIGBAMGBgIDAgEEAAQBAgMEBgQDBAEGAwQBBAAEAQIDAgcCBgQDBAECAwQBCAAEAQIDAgYCAwIBAgMEAQYDBAEEAAQBAgMEBgQDBAEGAwQBBAAEAQIDAgcCBgQDBAECAwQBCAAEAQIDAgYCAwIBAgMEAQYDBAECAAQBAgMCBgQDEAEEAAQBCAMMAQgABAECBwIGAgMUAQIABAECAwIGBAMQAQQABAEIAwwBCAAEAQIHAgYCAxQBAgACAQIDBAYCAwQBEgACAQIDBAYCAwQBEgACAQIDBAYCAwIBDAACAQIHAgECAAIBAgMEBgIDBAESAAIBAgMEBgIDBAESAAIBAgMEBgIDAgEMAAIBAgcCAQIAAgECAwIGAgMEARQAAgECAwIHAgMEARQAAgECAwIGAgMEAQwABgECAAIBAgMCBgIDBAEUAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEMAAYBAgACAQIDAgYCAwIBFgACAQIDAgYCAwIBFgAEAQIDBAEWAAIBAgMCBgIDAgEWAAIBAgMCBgIDAgEWAAQBAgMEARYAAgECAwIGAgMCARYAAgECAwIGAgMCARYABAECAwQBFgACAQIDAgYCAwIBFgACAQIDAgYCAwIBFgAEAQIDBAEWAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBwIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIDBAEUAAIBAgMCBgIHAgMCARQAAgECAwQGAgMCARQAAgECAwQGAgMCARQAAgECAwIGAgcCAwIBFAACAQIDBAYCAwIBFAACAQIDBAYCAwIBFAAEAQIDAgYCAwIBFAAEAQIDAgYCAwQBEgAEAQIDAgYCAwQBEgAEAQIDAgYCAwIBFAAEAQIDAgYCAwQBEgAEAQIDAgYCAwQBFAAEAQIDBAEWAAQBAgMCBgIDAgEUAAQBAgMCBgIDBAESAAQBAgMEARYABAECAwIGAgMCARQABAECAwIGAgMEARQABgEaAAQBAgMEARYABAECAwIGAgMCARQABgEaAAQBAgMEARYABAECAwIGAgMCATYABgEaAAQBAgMEATYABgEaAAQBAgMEARAA","codec":"rle-b64/1","palette":[[0,0,0],[15,17,38],[38,45,89],[70,83,148],[112,148,190],[190,225,238],[250,253,255],[93,201,225]],"luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_cast_charge":{"id":"vfx_cast_charge","label":"Cast Charge","frameDurationMs":90,"loop":true,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"indices":"/wBLAAgBFgAQARIADgEUAAoBGAAKARIACAEWABABEgAOARQACgEYAAoBDgAGAQQCCAEOAAQBDAICAQ4ABgEKAgYBEAACAQYCBgEMAAoBBgIGAQoABgEEAggBDgAEAQwCAgEOAAYBCgIGARAAAgEGAgYBDAAKAQYCBgEIAAQBBAIKBAIBDAAEAQICAgEKBAQBCgAEAQQCAgECBAIHBAQEAgQBDgAGAQIEAgcCAgQBCAAEAQQCBAMGAQQCBAEGAAQBBAIKBAIBDAAEAQICAgEKBAQBCgAEAQQCAgECBAIHBAQEAgQBDgAGAQIEAgcCAgQBCAAEAQQCBAMGAQQCBAEGAAIBAgICAQIEDAEKAAQBAgICAQIHCgECBAIBCgACAQICBgECAwIBAgMCAQIEAgECAgIBBgAMAQIDBAECBAICBAEGAAIBAgICAQIDDgECAgIBBgACAQICAgECBAwBCgAEAQICAgECBwoBAgQCAQoAAgECAgYBAgMCAQIDAgECBAIBAgICAQYADAECAwQBAgQCAgQBBgACAQICAgECAw4BAgICAQQABAECBwIEBgECAwIBAgMGAQYAAgECAgwBAgMGAQoAFAECBAQBBgACAQQDAgECAwYBAgMCAQIEAgICAQQABAECAgIDBAECAwIBBAMCAQIHAgIEAQIABAECBwIEBgECAwIBAgMGAQYAAgECAgwBAgMGAQoAFAECBAQBBgACAQQDAgECAwYBAgMCAQIEAgICAQQABAECAgIDBAECAwIBBAMCAQIHAgIEAQIAAgECAgIEBgECAwIFBgECAwIBBgACAQICAgECAwYBAgMCAQIDBAEKAAYBAgMEAQQDBgECBAIBBAAEAQIDEAECAwIEBAECAAIBAgICAxIBAgQCAgIBAgACAQICAgQGAQIDAgUGAQIDAgEGAAIBAgICAQIDBgECAwIBAgMEAQoABgECAwQBBAMGAQIEAgEEAAQBAgMQAQIDAgQEAQIAAgECAgIDEgECBAICAgECAAIBAgIGAQIDAgUCBgIFCAEGAAIBAgIIAQIFAgYCBQIBAgMCAQgABAECAwYBAgUCBgIFAgMIAQQAAgECAgIDBAECAwIFAgYCBQYBAgQCAgIBAgACAQICBAMCAQIDAgUCBgIFBAECAwIEAgICAQIAAgECAgYBAgMCBQIGAgUIAQYAAgECAggBAgUCBgIFAgECAwIBCAAEAQIDBgECBQIGAgUCAwgBBAACAQICAgMEAQIDAgUCBgIFBgECBAICAgECAAIBAgIEAwIBAgMCBQIGAgUEAQIDAgQCAgIBAgACAQICAgECAwIBAgUGBgIFAgECAwIBBgAMAQYGBgEIAAIBAgICAwIBAgMCAQYGAgECAwIBCAACAQICAgMEAQIDBgYCAwQBAgQEAQIAAgECAgIDBAECAwYGAgMEAQIEAgICAQIAAgECAgIBAgMCAQIFBgYCBQIBAgMCAQYADAEGBgYBCAACAQICAgMCAQIDAgEGBgIBAgMCAQgAAgECAgIDBAECAwYGAgMEAQIEBAECAAIBAgICAwQBAgMGBgIDBAECBAICAgECAAIBAgIIAQIFAgYCBQIDCgEEAAIBAgMCAQIDAgECBQIGAgUIAQYAAgECAgIDBAECAwIFAgYCBQYBCAACAQICAgMGAQIFAgYCBQIDBAECBAIBBAACAQICBAMEAQIFAgYCBQIDAgECAwIEAgICAQIAAgECAggBAgUCBgIFAgMKAQQAAgECAwIBAgMCAQIFAgYCBQgBBgACAQICAgMEAQIDAgUCBgIFBgEIAAIBAgICAwYBAgUCBgIFAgMEAQIEAgEEAAIBAgIEAwQBAgUCBgIFAgMCAQIDAgQCAgIBAgACAQICAgECAwYBAgUCAwgBAgcCAQIABAECAwQBAgMCAQIDBgECAwIBBgACAQICAgMGAQQDBAECAwIBCAAEAQQDFAEEAAIBAgICAxIBAgQCAgIBAgACAQICAgECAwYBAgUCAwgBAgcCAQIABAECAwQBAgMCAQIDBgECAwIBBgACAQICAgMGAQQDBAECAwIBCAAEAQQDFAEEAAIBAgICAxIBAgQCAgIBAgAKAQIDAgECAwYBAgMCAgQBAgACAQICAgECAwQBAgMMAQYABAECAgIDEAEKAAIBAgICAwIBAgMGAQIDBAECAwIBBAAEAQICAgMCAQQDAgECAwQBAgQGAQIACgECAwIBAgMGAQIDAgIEAQIAAgECAgIBAgMEAQIDDAEGAAQBAgICAxABCgACAQICAgMCAQIDBgECAwQBAgMCAQQABAECAgIDAgEEAwIBAgMEAQIEBgEIAAIBAgMKAQIDAgECAgIBBAAEAQICAgECAwoBAgMEAQgAAgECAgIBAgMCAQIDAgECAwIBDgAEAQICAgMEAQIDDAEGAAIBAgIOAQIDBAEMAAIBAgMKAQIDAgECAgIBBAAEAQICAgECAwoBAgMEAQgAAgECAgIBAgMCAQIDAgECAwIBDgAEAQICAgMEAQIDDAEGAAIBAgIOAQIDBAEMAAIBAgIKAwQCBAEGAAQBAgICAQoDAgECBwIBCAAEAQQCBgMGAQ4ABAECAggBEAAEAQIHAgEEAAIBAgMGAQ4AAgECAgoDBAIEAQYABAECAgIBCgMCAQIHAgEIAAQBBAIGAwYBDgAEAQICCAEQAAQBAgcCAQQAAgECAwYBDgAEAQoCBgEKAAQBDgIEAQoABgEGAgIHAgICARAABgECBwIBFAAGAQQABgESAAQBCgIGAQoABAEOAgQBCgAGAQYCAgcCAgIBEAAGAQIHAgEUAAYBBAAGARQADgEQABIBEAAOARQABgE4AA4BEAASARAADgEUAAYBLgA=","codec":"rle-b64/1","palette":[[0,0,0],[18,10,35],[55,26,91],[120,55,178],[49,174,202],[153,231,240],[255,255,255],[224,112,250]],"luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_cast_burst":{"id":"vfx_cast_burst","label":"Cast Burst","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"indices":"TgAGAZoABgF6AAYBGgACAQIHAgEeAAYBVgAGARoAAgECBwIBHgAGAVYAAgECBwIBGgACAQIDAgEeAAIBAgcCAQoABgFGAAIBAgcCARoAAgECAwIBHgACAQIHAgEKAAYBRgACAQIDAgESAAYBAgACAQIEAgECAAYBDgAKAQIDAgEKAAIBAgcCAQYABgEEAAYBMAACAQIDAgESAAYBAgACAQIEAgECAAYBDgAKAQIDAgEKAAIBAgcCAQYABgEEAAYBMAACAQIEAgESAAIBAgcGAQIEBgECBwIBBgAKAQIHBAECAwIEAgEKAAYBBgACAQIDAgEEAAIBAgcCATAAAgECBAIBEgACAQIHBgECBAYBAgcCAQYACgECBwQBAgMCBAIBCgAGAQYAAgECAwIBBAACAQIHAgEQAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBBgACAQIHAgMEAQIDBAECAwIEBgESAAIBAgMCAQQABgEQAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBBgACAQIHAgMEAQIDBAECAwIEBgESAAIBAgMCAQQABgEOAAQBAgcEARQAAgECBwIBAgUCAQIHAgEQAAQBAgQGBQIEBAEIAAQBBAQCAwIBAgQCBQIEAgECAwIHAgESAAIBAgMCARgABAECBwQBFAACAQIHAgECBQIBAgcCARAABAECBAYFAgQEAQgABAEEBAIDAgECBAIFAgQCAQIDAgcCARIAAgECAwIBFgAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBAAGAQQEAgUCBgIFAgQGAQgADAECBQwBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBAAGAQQEAgUCBgIFAgQGAQgADAECBQwBDAACAQIHAgUCBgIFAgcCAQwAAgECBwIDAgQCBQYGAgUCBAIDAgcCAQIAAgECBwIDBgQCBQYGAgUGBAIDAgcIAAQBAgUGBgIFBAEKAAIBCAMCBQIGAgUIAwIBDAACAQIHAgUCBgIFAgcCAQwAAgECBwIDAgQCBQYGAgUCBAIDAgcCAQIAAgECBwIDBgQCBQYGAgUGBAIDAgcIAAQBAgUGBgIFBAEKAAIBCAMCBQIGAgUIAwIBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBgAGAQIEAgUCBgIFBAQGAQYADAECBQwBDAAEAQIHAgUCBwQBDAAKAQIFAgYCBQoBAgAMAQIFBgYCBQoBBgAGAQIEAgUCBgIFBAQGAQYADAECBQwBDgAEAQIHBAEUAAIBAgcCAQIFAgECBwIBEAAEAQIEBgUCBAQBDAACAQIHAgMCAQIEAgUCBAIBAgMEBAQBDgACAQIDAgEYAAQBAgcEARQAAgECBwIBAgUCAQIHAgEQAAQBAgQGBQIEBAEMAAIBAgcCAwIBAgQCBQIEAgECAwQEBAEOAAIBAgMCARoABgEWAAYBAgQGAQ4ABAECAwQBAgQEAQIDBAEKAAYBAgQCAwQBAgMEAQIDAgcCAQQABgEEAAIBAgMCAQIABgESAAYBFgAGAQIEBgEOAAQBAgMEAQIEBAECAwQBCgAGAQIEAgMEAQIDBAECAwIHAgEEAAYBBAACAQIDAgECAAYBMgACAQIEAgESAAIBAgcGAQIEBgECBwIBDgACAQIEAgMEAQIHCgEEAAIBAgcCAQQAAgECAwIBAgACAQIHAgEyAAIBAgQCARIAAgECBwYBAgQGAQIHAgEOAAIBAgQCAwQBAgcKAQQAAgECBwIBBAACAQIDAgECAAIBAgcCATIAAgECAwIBEgAGAQIAAgECBAIBAgAGAQ4AAgECAwoBDAAGAQQABgECAAYBMgACAQIDAgESAAYBAgACAQIEAgECAAYBDgACAQIDCgEMAAYBBAAGAQIABgEyAAIBAgcCARoAAgECAwIBFgACAQIHAgFeAAIBAgcCARoAAgECAwIBFgACAQIHAgFeAAYBGgACAQIHAgEWAAYBXgAGARoAAgECBwIBFgAGATAA","codec":"rle-b64/1","palette":[[0,0,0],[24,12,36],[76,32,110],[161,64,196],[59,196,214],[255,221,128],[255,255,255],[255,143,92]],"luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_roll_ball":{"id":"vfx_roll_ball","label":"Roll Ball","frameDurationMs":80,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"/wD/ABAACgEWAAoBFgAKARYACgEWAAoBFgAKARYACgEWAAoBEgAGAQYCBgEOAAYBBgIGAQ4ABgEGAgYBDgAGAQYCBgEOAAYBBgIGAQ4ABgEGAgYBDgAGAQYCBgEOAAYBBgIGAQwABAECAgQEAgMCBAIDAgIEAQoABAECAgQEAgMEBAICBAEKAAQBBgICAwQEAgIEAQoABAECAgQDCAIEAQoABAECAgQEAgMCBAIDAgIEAQoABAECAgQEAgMEBAICBAEKAAQBBgICAwQEAgIEAQoABAECAgQDCAIEAQoAAgECAgIEAgIGBQICAgMCAgIBCgACAQICAgMCAgYFAgICBAICAgEKAAIBCgICBQICAgQCAgIBCgACAQICAgMKAgIDAgICAQoAAgECAgIEAgIGBQICAgMCAgIBCgACAQICAgMCAgYFAgICBAICAgEKAAIBCgICBQICAgQCAgIBCgACAQICAgMKAgIDAgICAQIACgECBAICAgUCBgoCDgEGAgIGAgIEBQICAgMOAQIDBAICBgICBAUCAgIEDgECAwQCAgYIAgIEDgECBAICAgUCBgoCDgEGAgIGAgIEBQICAgMOAQIDBAICBgICBAUCAgIEDgECAwQCAgYIAgIEBgECBwQBAgICAwICBgYKAgQBAgcEAQYCBgYGAgIDAgIEAQIHBAECAgIDAgIGBgICBAUCBAICBAECBwQBAgICAwICBgYCAgQFAgQCAgQBAgcEAQICAgMCAgYGCgIEAQIHBAEGAgYGBgICAwICBAECBwQBAgICAwICBgYCAgQFAgQCAgQBAgcEAQICAgMCAgYGAgIEBQIEAgIGAQIHAgEIAgIGDAIGAQIHAgECAgIDBAICBgwCBgECBwIBAgICAwQCAgYGAgIFAgMCAgYBAgcCAQICAgMEAgIGBgICBQIDAgIGAQIHAgEIAgIGDAIGAQIHAgECAgIDBAICBgwCBgECBwIBAgICAwQCAgYGAgIFAgMCAgYBAgcCAQICAgMEAgIGBgICBQIDAgICAQIABgEWAgIBAgACAQIHAgECAgIDEgIKAQICAgMOAgIDAgICAQIAAgECBwIBAgICAwoCBAUCBAICAgECAAYBFgICAQIAAgECBwIBAgICAxICCgECAgIDDgICAwICAgECAAIBAgcCAQICAgMKAgQFAgQCAgIBBAACAQIHAgEQAgIDBAECAAYBBAcQAgYBAgcGAQIDDgICAwgBAgcEAQIDAgICBwYCAgUCAgIEBAEEAAIBAgcCARACAgMEAQIABgEEBxACBgECBwYBAgMOAgIDCAECBwQBAgMCAgIHBgICBQICAgQEAQIABAECBwIBAgICBwoCAgMCAgIBBgACAQgHDgICAQIABgECBwIBAgICBw4CAgECAAIBCAcCAgIDCgICAwICAgEEAAQBAgcCAQICAgcKAgIDAgICAQYAAgEIBw4CAgECAAYBAgcCAQICAgcOAgIBAgACAQgHAgICAwoCAgMCAgIBBAACAQYHAgECBwoDAgIEAQYABAEIBwgDAgIEAQQAAgEGBwIBAgIEAwgCBAECAAQBCAcKAgIDAgIEAQQAAgEGBwIBAgcKAwICBAEGAAQBCAcIAwICBAEEAAIBBgcCAQICBAMIAgQBAgAEAQgHCgICAwICBAEEAAQBAgcCAQYHBgIGAQoABgECBwIBBgIGAQYABAEGBwQBBgIGAQYABgECBwYBBgIGAQYABAECBwIBBgcGAgYBCgAGAQIHAgEGAgYBBgAEAQYHBAEGAgYBBgAGAQIHBgEGAgYBCAAIAQIHCgESAA4BDAAEAQIHDgEOAAYBAgAKAQwACAECBwoBEgAOAQwABAECBw4BDgAGAQIACgESAAYBNgAGAT4ABgE2AAYBNAA=","codec":"rle-b64/1","palette":[[0,0,0],[13,24,38],[28,65,89],[44,130,153],[99,202,203],[190,235,220],[255,255,255],[235,170,94]],"luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_skid_dust":{"id":"vfx_skid_dust","label":"Skid Dust","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"indices":"/wD/AP8A/wD/AP8A/wARAA4BUAAOARQADgFQAA4BEgAEAQQDAgUEAwgBDAAKAQIACgECABABFAAEAQQDAgUEAwQBEAAEAQQDAgUEAwgBDAAKAQIACgECABABFAAEAQQDAgUEAwQBDgAEAQIDAgUEBwQFBgMEAQIACgECAwIFAgMGAQYDBgECAwQBAgMCBQIDDgEEAAYBAgMCBQQHBAUCAwYBCgAEAQIDAgUEBwQFBgMEAQIACgECAwIFAgMGAQYDBgECAwQBAgMCBQIDDgEEAAYBAgMCBQQHBAUCAwYBCAAEAQQDCAcCBQQGAgUCAwYBAgMEAQIDBAcCBQIDAgECAwQGAgUEAwYFAgMEBwIFAgMEAQYDBAECAAIBAgMEBQgHAgUGAwQBBgAEAQQDCAcCBQQGAgUCAwYBAgMEAQIDBAcCBQIDAgECAwQGAgUEAwYFAgMEBwIFAgMEAQYDBAECAAIBAgMEBQgHAgUGAwQBBAAEAQIDBAUQBwIFAgMCAQIDAgUCAwIBAgUGBwIFAgMCBQYHBAUEBwQFBgcCBQIBAgMEBQIHAgMGAQIFDgcGBQIHBAECAAQBAgMEBRAHAgUCAwIBAgMCBQIDAgECBQYHAgUCAwIFBgcEBQQHBAUGBwIFAgECAwQFAgcCAwYBAgUOBwYFAgcIAQIDBAcCBRIHBAMEBwIFBAMEBwIFBAMIBwIFCAcCBQQHAgUCAwIBAgMEBwIFAgcEAQIDFAcCBQIDAgcGAQIDBAcCBRIHBAMEBwIFBAMEBwIFBAMIBwIFCAcCBQQHAgUCAwIBAgMEBwIFAgcEAQIDFAcCBQIDAgcEAQYEAgcCBBAHAgUCAwIBAgQCBwgEAgUGBAgHAgUIBwIFAgQCBQgEBAcCBQIDBAECBA4HAgUEBwIFAgQGAQYEAgcCBBAHAgUCAwIBAgQCBwgEAgUGBAgHAgUIBwIFAgQCBQgEBAcCBQIDBAECBA4HAgUEBwIFAgQMAQIDAgEEAwIFBAMEBwIFAgMGAQIDEAECAwQHAgUEAwQHAgUCAwwBBgMIAQIDBAcCBQIDAgUKAwQBAgAIAQIDAgEEAwIFBAMEBwIFAgMGAQIDEAECAwQHAgUEAwQHAgUCAwwBBgMIAQIDBAcCBQIDAgUKAwQBCAAQAQYDBAECAAYBDAAEAQYDBgECAwYBCAAKAQQABgECAxIBCgAQAQYDBAECAAYBDAAEAQYDBgECAwYBCAAKAQQABgECAxIBBAA=","codec":"rle-b64/1","palette":[[0,0,0],[25,34,54],[55,82,111],[104,140,164],[166,195,205],[246,222,182],[255,249,227],[230,149,82]],"luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_arrow_shot":{"id":"vfx_arrow_shot","label":"Wind Arrow Trail","frameDurationMs":60,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AP8A/wAaAAQBHQAEAR0ABAE5AAEBAgICAwEBGwABAQICAgMBARsAAQECAgIDAQEaAAQBEAALAQICAgMCARAACwECAgIDAgEQAAsBAgICAwIBGAABAQICAgMBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ0ACwECAgIDAgEHAAcBAgIEAwQGAQQCAQIDAQYBBAIBBwAHAQICBAMEBgEEAgECAwEGAQQCAQcABwECAgQDBAYBBAIBAgMBBgEEAgELAAEBAgIEAwUEAgECAwIEAQEFAAEBAgIFAwsGAgQEBgIEAQEFAAEBAgIFAwsGAgQEBgIEAQEFAAEBAgIFAwsGAgQEBgIEBQAHAQICBAMEBgEEAgECAwEGAQQCAQEABAECAgUDEgYBBAEBAgAEAQICBQMSBgEEAQECAAQBAgIFAxIGAQQEAAEBAgIFAwsGAgQEBgIEAQECAgcDFAYBBAEBAQABAQICBwMUBgEEAQEBAAEBAgIHAxQGAQQBAAQBAgIFAxIGAQQBAQICBwMUBgEEAQEBAAEBAgIHAxQGAQQBAQEAAQECAgcDFAYBBAEBAgIHAxQGAQQFAQICBQMSBgEEAQECAAQBAgIFAxIGAQQBAQIABAECAgUDEgYBBAEBAgIHAxQGAQQBAQMAAQECAgUDCwYCBAQGAgQBAQUAAQECAgUDCwYCBAQGAgQBAQUAAQECAgUDCwYCBAQGAgQBAAQBAgIFAxIGAQQBAQQABwECAgQDBAYBBAIBAgMBBgEEAgEHAAcBAgIEAwQGAQQCAQIDAQYBBAIBBwAHAQICBAMEBgEEAgECAwEGAQQCAQQAAQECAgUDCwYCBAQGAgQBAQoAAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQ4AAQECAgQDBQQCAQIDAgQBAQYABwECAgQDBAYBBAIBAgMBBgEEAgEMAAsBAgICAwIBEAALAQICAgMCARAACwECAgIDAgENAAEBAgIEAwUEAgECAwIEAQEXAAEBAgICAwEBGwABAQICAgMBARsAAQECAgIDAQEPAAsBAgICAwIBGQAEAR0ABAEdAAQBGgABAQICAgMBAXsABAH/AP8A/wCIAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_dual_cross":{"id":"vfx_dual_cross","label":"Twin Cross Slash","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AAcAAwEPAAQBaQABAQICAQMBAQ0AAQECAgIDAQEKAAMBDwAEASgAAwEPAAQBCgABAQICAQMEAQgAAwECAgIDAQEJAAEBAgIBAwEBDQABAQICAgMBAQgAAwEPAAQBCAABAQICAQMBAQ0AAQECAgIDAQEKAAIBAQMEBAIBBAACAQMEAgMCAQoAAQECAgEDBAEIAAMBAgICAwEBBwABAQICAQMBAQ0AAQECAgIDAQEHAAEBAgIBAwQBCAADAQICAgMBAQwAAQECAwIGAgQBAQIAAQECBAIGAQMCAQ0AAgEBAwQEAgEEAAIBAwQCAwIBCAABAQICAQMEAQgAAwECAgIDAQEIAAIBAQMEBAIBBAACAQMEAgMCAQ0AAQECAwMGAQQEAQEEAwYBAwEBEAABAQIDAgYCBAEBAgABAQIEAgYBAwIBCwACAQEDBAQCAQQAAgEDBAIDAgELAAEBAgMCBgIEAQECAAEBAgQCBgEDAgEQAAIBAgMCBgQEAgYCAwEBEQABAQIDAwYBBAQBAQQDBgEDAQEOAAEBAgMCBgIEAQECAAEBAgQCBgEDAgENAAEBAgMDBgEEBAEBBAMGAQMBARIAAQECAwgGAgMBARIAAgECAwIGBAQCBgIDAQEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAgECAwIGBAQCBgIDAQEUAAIBAQQGBgEEAgEUAAEBAgMIBgIDAQEQAAIBAgMCBgQEAgYCAwEBEQABAQIDCAYCAwEBFAACAQEEBgYBBAIBFQACAQEEBgYBBAIBEgABAQIDCAYCAwEBEgACAQEEBgYBBAIBFAABAQIDCAYCAwEBFAACAQEEBgYBBAIBEwACAQEEBgYBBAIBEwACAQEEBgYBBAIBEwACAQIDAgYEBAIGAgMBARMAAQECAwgGAgMBARIAAgEBBAYGAQQCARIAAQECAwgGAgMBAREAAQECAwMGAQQEAQEEAwYBAwEBEQACAQIDAgYEBAIGAgMBAREAAQECAwgGAgMBARAAAgECAwIGBAQCBgIDAQERAAEBAgMCBgIEAQECAAEBAgQCBgEDAgEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAgECAwIGBAQCBgIDAQEPAAEBAgMDBgEEBAEBBAMGAQMBAQ8AAQEBAwMGAQQCAQQAAgEBBAIGAgMBAQ4AAQECAwIGAgQBAQIAAQECBAIGAQMCAQ0AAQECAwMGAQQEAQEEAwYBAwEBDgABAQIDAgYCBAEBAgABAQIEAgYBAwIBDQACAQEDAgYCBAEBBgABAQIEAQYCAwIBDAABAQEDAwYBBAIBBAACAQEEAgYCAwEBDAABAQIDAgYCBAEBAgABAQIEAgYBAwIBDAABAQEDAwYBBAIBBAACAQEEAgYCAwEBCwABAQICAQMBBgEEAgEIAAIBAQQCAwICAQEKAAIBAQMCBgIEAQEGAAEBAgQBBgIDAgEKAAEBAQMDBgEEAgEEAAIBAQQCBgIDAQEKAAIBAQMCBgIEAQEGAAEBAgQBBgIDAgEJAAIBAgIBAwIEAQEKAAEBAQQCAwICAgEIAAEBAgIBAwEGAQQCAQgAAgEBBAIDAgIBAQgAAgEBAwIGAgQBAQYAAQECBAEGAgMCAQgAAQECAgEDAQYBBAIBCAACAQEEAgMCAgEBBgACAQICAgMDAQwAAwECAwICAgEFAAIBAgIBAwIEAQEKAAEBAQQCAwICAgEGAAEBAgIBAwEGAQQCAQgAAgEBBAIDAgIBAQYAAgECAgEDAgQBAQoAAQEBBAIDAgICAQQAAQECAgQBEgAEAQICAQECAAIBAgICAwMBDAADAQIDAgICAQMAAgECAgEDAgQBAQoAAQEBBAIDAgICAQMAAgECAgIDAwEMAAMBAgMCAgIBAgABAQICAQEYAAEBAgIBAQEAAQECAgQBEgAEAQICAQACAQICAgMDAQwAAwECAwICAgEBAAICBAESAAQBAgIBAQIAAgEaAAIBAgABAQICAQEYAAEBAgIBAQICBAESAAQBAgIBAQICAQEYAAEBAgIBASMAAgEaAAMBAgIBARgAAQECAgMBGgACAUMAAgEaAAIB/wD/ACMA","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_exhaust_sweat":{"id":"vfx_exhaust_sweat","label":"Exhausted Sweat & Puff","frameDurationMs":90,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[20,26,44],[54,82,130],[110,150,200],[170,205,240],[220,240,255],[255,255,255],[255,190,120]],"indices":"/wD/AAcABwE3AAcBOgABAQMCBAQBATUAAQEEAgMEAQE5AAEBAwIDBgEEAQE1AAEBBAICBgEEAQE2AAQBAwIDBgEEBAEVAAcBFAADAQQCAgYBBAQBFQAHARYABQEHBgUBEwABAQMCBAQBARMAAwEHBgUBEwABAQQCAwQBARUABQEHBgUBEwABAQMCAwYBBAEBEwADAQcGBQETAAEBBAICBgEEAQEVAAUBBwYFARMAAQEDAgMGAQQBARMAAwEHBgUBEwABAQQCAgYBBAEBFQAFAQcGBQEQAAQBAwIDBgEEBAEQAAMBBwYFAREAAwEEAgIGAQQEARMADwEQAAUBBwYFAQ8ADgESAAMBBwYFARUACQETAAUBBwYFAREACQEVAAMBBwYFARUACQETAAUBBwYFAREACQEVAAMBBwYFARUACQEHAAcBBQAFAQcGBQEGAAgBAwAJAQsABwEDAAMBBwYFARYABwEHAAEBAwIEBAEBBQAPAQYAAQEEAgQDAQEDAAcBCwABAQMCBAQBAQIADgElAAEBAwIDBgEEAQEIAAkBCQABAQQCBAMBARUAAQEDAgMGAQQBAQQACQEoAAEBAwIDBgEEAQEIAAkBCQABAQQCBAMBARUAAQEDAgMGAQQBAQQACQElAAQBAwIDBgEEBAEFAAkBCQABAQQCBAMBARIABAEDAgMGAQQDAQIACQEOAAcBDwABAQQCBwYEAgEBBQAHAQoAAQEIAgEBEQABAQQCBwYDAgMABwEOAAEBBAIDAw8AAQEEAgcGBAIBARYAAQEIAgEBEQABAQQCBwYDAhgAAQEEAgMDDwABAQQCBwYEAgEBFgABAQgCAQERAAEBBAIHBgMCGAABAQQCAwMQAAQBBwIEARgACAETAAQBBwIDARkABwETAAEBBwIBATkAAQEHAgEBNQABAQcCAQE5AAEBBwIBATUAAQEHAgEBOQABAQcCAQE2AAcBOwAHAf8A/wAlAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_heavy_smash":{"id":"vfx_heavy_smash","label":"Heavy Cleave Impact","frameDurationMs":70,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"indices":"hQAHARoABwFXAAEBAgIFAwEBGAABAQICBQMBARgABwEYAAcBGAABAQICBQMGARMAAQECAgUDBgESAAEBAgIFAwEBFgABAQICBQMBARgAAwECAgQDBAQBARMAAwECAgQDBAQBAREAAQECAgUDBgERAAEBAgIFAwYBFQABAQICBAMDBgEEBQERAAEBAgIEAwMGAQQFAQ4AAwECAgQDBAQBAREAAwECAgQDBAQBARUABAECAgQDBQQBAREABAECAgQDBQQBAQ8AAQECAgQDAwYBBAUBDwABAQICBAMDBgEEBQEUAAEBAgIEAwQGAQQEAREAAQECAgQDBAYBBAQBDQAEAQICBAMFBAEBDwAEAQICBAMFBAEBFAACAQICBAMDBgQEAgEQAAIBAgIEAwMGBAQCAQ4AAQECAgQDBAYBBAQBDwABAQICBAMEBgEEBAETAAIBBAMHBgIEAQERAAIBBAMHBgIEAQEOAAIBAgIEAwMGBAQCAQ4AAgECAgQDAwYEBAIBEgABAQQDCAYBBAIBEQABAQQDCAYBBAIBDwACAQQDBwYCBAEBDwACAQQDBwYCBAEBEgACAQQDBwYCBAEBEQACAQQDBwYCBBAAAQEEAwgGAQQCAQ8AAQEEAwgGAQQCARIAAQEEAwgGAQQBARIAAQEEAwgGAQQRAAIBBAMHBgIEEAACAQQDBwYCBAEBEQABAQQDCAYBBAEBEgABAQQDCAYBBBIAAQEEAwgGAQQRAAEBBAMIBgEEAQERAAEBBAMIBgEEAQESAAEBBAMIBgEEEgABAQQDCAYBBBEAAQEEAwgGAQQBAREAAQEEAwgGAQQBARIAAQEEAwgGAQQSAAEBBAMIBgEEEQABAQQDCAYBBAEBEAACAQQDCAYBBAEBEQACAQQDCAYBBBIAAQEEAwgGAQQRAAEBBAMIBgEEAQEPAAEBBAMKBgEEAQEQAAEBBAMKBgEEEQACAQQDCAYBBBAAAgEEAwgGAQQBAQ4AAgEEAwkGAgQBAQ8AAgEEAwkGAgQQAAEBBAMKBgEEDwABAQQDCgYBBAEBDQABAQICBAMIBgEEAgEPAAEBAgIEAwgGAQQCAQ8AAgEEAwkGAgQOAAIBBAMJBgIEAQEMAAIBAgIEAwcGAgQBAQ8AAgECAgQDBwYCBAEBDwABAQICBAMIBgEEAgENAAEBAgIEAwgGAQQCAQwAAQECAgQDCAYBBAIBDwABAQICBAMIBgEEAgEPAAIBAgIEAwcGAgQBAQ0AAgECAgQDBwYCBAEBCgAEAQICBAMFBgQEAQENAAQBAgIEAwUGBAQBAQ8AAQECAgQDCAYBBAIBDQABAQICBAMIBgEEAgEIAAMBBAIEAwQGAwQGAQkAAwEEAgQDBAYDBAYBCwAEAQICBAMFBgQEAQELAAQBAgIEAwUGBAQBAQgAAQEDAgYDBQYBBAMBAQABAQICAgMBAQcAAQEDAgYDBQYBBAMBAQABAQICAgMBAQcAAwEEAgQDBAYDBAYBBwADAQQCBAMEBgMEBgEGAAIBAwIGAwYEAQEBAAMBAgICAwEBBgACAQMCBgMGBAEBAQADAQICAgMBAQYAAQEDAgYDBQYBBAMBAQABAQICAgMBAQUAAQEDAgYDBQYBBAMBAQABAQICAgMBAQQAAQECAgMDAwYBBAgBAQABAQECAgMDBgEEAQEFAAEBAgIDAwMGAQQIAQEAAQEBAgIDAwYBBAEBBQACAQMCBgMGBAEBAQADAQICAgMBAQQAAgEDAgYDBgQBAQEAAwECAgIDAQEDAAIBAgIDAwQEAQEHAAIBAQICAwQEAQEEAAIBAgIDAwQEAQEHAAIBAQICAwQEAQEEAAEBAgIDAwMGAQQIAQEAAQEBAgIDAwYBBAEBAwABAQICAwMDBgEECAEBAAEBAQICAwMGAQQBAQIAAQECAgMGAQQFAQcAAQEDAwEGAQQEAQQAAQECAgMGAQQFAQcAAQEDAwEGAQQEAQQAAgECAgMDBAQBAQcAAgEBAgIDBAQBAQIAAgECAgMDBAQBAQcAAgEBAgIDBAQBAQIAAQECAgQEAQELAAEBAwMCBAEBBwABAQICBAQBAQsAAQEDAwIEAQEGAAEBAgIDBgEEBQEHAAEBAwMBBgEEBAECAAEBAgIDBgEEBQEHAAEBAwMBBgEEBAEEAAYBDQAFAQkABgENAAUBBwABAQICBAQBAQsAAQEDAwIEAQEFAAEBAgIEBAEBCwABAQMDAgQBAUgABgENAAUBBwAGAQ0ABQEHAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_lance_thrust":{"id":"vfx_lance_thrust","label":"Piercing Lance Spiral","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wD/AP8A/wAPAAMBHgADAR4AAwE4AAMBAgIBAwIBGQADAQICAQMCARkAAwECAgEDAgEaAAMBGAABAQECBAMBBgIEAQEXAAEBAQIEAwEGAgQBARcAAQEBAgQDAQYCBAEBFgADAQICAQMCARIABQEBAgQDAgYBBAUBDwAFAQECBAMCBgEEBQEPAAUBAQIEAwIGAQQFAREAAQEBAgQDAQYCBAEBEAABAQICBAMFBgMDBAQBAQ0AAQECAgQDBQYDAwQEAQENAAEBAgIEAwUGAwMEBAEBDAAFAQECBAMCBgEEBQEKAAMBAgIEAwUGAwMDBgEEBAEIAAMBAgIEAwUGAwMDBgEEBAEIAAMBAgIEAwUGAwMDBgEEBAEIAAEBAgIEAwUGAwMEBAEBCQACAgMDEAYEBAUBAgABAQICAwMQBgQEBQECAAEBAgIDAxAGBAQFAQEAAwECAgQDBQYDAwMGAQQEAQYAAwMWBgUEAQEBAAEBAwMWBgUEAQEBAAEBAwMWBgUEAQECAgMDEAYEBAUBAQADAxYGBQQBAQEAAQEDAxYGBQQBAQEAAQEDAxYGBQQBAQMDFgYFBAEBAgIDAxAGBAQFAQIAAQECAgMDEAYEBAUBAgABAQICAwMQBgQEBgEDAxYGBQQEAQICBAMFBgMDAwYBBAQBCAADAQICBAMFBgMDAwYBBAQBCAADAQICBAMFBgMDAwYBBAQBBQABAQICAwMQBgQEBQEDAAEBAgIEAwUGAwMEBAEBDQABAQICBAMFBgMDBAQBAQ0AAQECAgQDBQYDAwQEAQEJAAMBAgIEAwUGAwMDBgEEBAEJAAUBAQIEAwIGAQQFAQ8ABQEBAgQDAgYBBAUBDwAFAQECBAMCBgEEBQEMAAEBAgIEAwUGAwMEBAEBEAABAQECBAMBBgIEAQEXAAEBAQIEAwEGAgQBARcAAQEBAgQDAQYCBAEBEQAFAQECBAMCBgEEBQESAAMBAgIBAwIBGQADAQICAQMCARkAAwECAgEDAgEWAAEBAQIEAwEGAgQBARkAAwEeAAMBHgADARkAAwECAgEDAgF7AAMB/wD/AP8AlAA=","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_punch_burst":{"id":"vfx_punch_burst","label":"Quick Punch Impact","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[30,16,10],[86,38,18],[170,84,26],[240,150,60],[255,220,150],[255,252,235],[255,90,120]],"indices":"CAAHARoABwEaAAcBNgABAQQCAwMBARgAAQEEAgMDAQEYAAEBBAIDAwEBFwAHARcAAQEEAgMDAQEYAAEBBAIDAwEBGAABAQQCAwMBARYAAQEEAgMDAQEWAAEBBAIDAwMBFgABAQQCAwMDARYAAQEEAgMDAwEUAAEBBAIDAwEBFwAEAQMDAwQBARYABAEDAwMEAQEWAAQBAwMDBAEBEwABAQQCAwMDARgAAQEDAwIGAQQBARkAAQEDAwIGAQQBARkAAQEDAwIGAQQBARQABAEDAwMEAQEXAAEBAwMCBgEEAQEZAAEBAwMCBgEEAQEZAAEBAwMCBgEEAQEXAAEBAwMCBgEEAQEOAAYBAwABAQMDAgYBBAQBDQAGAQMAAQEDAwIGAQQEAQ0ABgEDAAEBAwMCBgEEBAEUAAEBAwMCBgEEAQENAAEBAwIDAwEBAwADAQEEAgYEBAEBCwABAQMCAwMBAQMAAwEBBAIGBAQBAQsAAQEDAgMDAQEDAAMBAQQCBgQEAQEKAAYBAwABAQMDAgYBBAQBCgABAQMCAwMBAQUAAQEBBAUGAQQBAQsAAQEDAgMDAQEFAAEBAQQFBgEEAQELAAEBAwIDAwEBBQABAQEEBQYBBAEBCQABAQMCAwMBAQMAAwEBBAIGBAQBAQkAAQEDAgMDAQEFAAEBAwQDBgEEAwEJAAEBAwIDAwEBBQABAQMEAwYBBAMBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQcAAQEDAgMDAQEFAAEBAQQFBgEEAQEKAAMBAwMBAQYAAwEBBAMGAwQBAQkAAwEDAwEBBgADAQEEAwYDBAEBCQADAQMDAQEGAAMBAQQDBgMEAQEGAAEBAwIDAwEBBQABAQMEAwYBBAMBCgABAQMDAQEIAAEBAQQFBgEEAQELAAEBAwMBAQgAAQEBBAUGAQQBAQsAAQEDAwEBCAABAQEEBQYBBAEBBwADAQMDAQEGAAMBAQQDBgMEAQEJAAEBAwMBAQgAAQEBBAUGAQQDAQkAAQEDAwEBCAABAQEEBQYBBAMBCQABAQMDAQEIAAEBAQQFBgEEAwEHAAEBAwMBAQgAAQEBBAUGAQQBAQkAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQgAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQgAAQEBBAEGAQQBAQgAAQEBBAYGAwQBAQYAAQEDAwEBCAABAQEEBQYBBAMBBwABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBCAABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQEEAQYBBAEBCAABAQEEBgYDBAEBCAABAQEEAQYBBAEBCAABAQEEBgYDBAEBCAABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQEEAQYBBAEBCAABAQEECAYBBAEBBgABAQMDAQEIAAEBAQQFBgEEAwEJAAEBAwMBAQgAAQEBBAUGAQQDAQkAAQEDAwEBCAABAQEEBQYBBAMBBwABAQEEAQYBBAEBCAABAQEEBgYDBAEBBgABAQMDAQEIAAEBAQQFBgEEAQELAAEBAwMBAQgAAQEBBAUGAQQBAQsAAQEDAwEBCAABAQEEBQYBBAEBCQABAQMDAQEIAAEBAQQFBgEEAwEFAAMBAwMBAQYAAwEBBAMGAwQBAQkAAwEDAwEBBgADAQEEAwYDBAEBCQADAQMDAQEGAAMBAQQDBgMEAQEJAAEBAwMBAQgAAQEBBAUGAQQBAQYAAQEDAgMDAQEFAAEBAwQDBgEEAwEJAAEBAwIDAwEBBQABAQMEAwYBBAMBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQgAAwEDAwEBBgADAQEEAwYDBAEBBgABAQMCAwMBAQUAAQEBBAUGAQQBAQsAAQEDAgMDAQEFAAEBAQQFBgEEAQELAAEBAwIDAwEBBQABAQEEBQYBBAEBCQABAQMCAwMBAQUAAQEDBAMGAQQDAQcAAQEDAgMDAQEDAAMBAQQCBgQEAQELAAEBAwIDAwEBAwADAQEEAgYEBAEBCwABAQMCAwMBAQMAAwEBBAIGBAQBAQkAAQEDAgMDAQEFAAEBAQQFBgEEAQEKAAYBAwABAQMDAgYBBAQBDQAGAQMAAQEDAwIGAQQEAQ0ABgEDAAEBAwMCBgEEBAEKAAEBAwIDAwEBAwADAQEEAgYEBAEBEwABAQMDAgYBBAEBGQABAQMDAgYBBAEBGQABAQMDAgYBBAEBDgAGAQMAAQEDAwIGAQQEARQAAQEDAwIGAQQBARkAAQEDAwIGAQQBARkAAQEDAwIGAQQBARcAAQEDAwIGAQQBARQABAEDAwMEAQEWAAQBAwMDBAEBFgAEAQMDAwQBARcAAQEDAwIGAQQBARMAAQEEAgMDAwEWAAEBBAIDAwMBFgABAQQCAwMDARUABAEDAwMEAQETAAEBBAIDAwEBGAABAQQCAwMBARgAAQEEAgMDAQEWAAEBBAIDAwMBFAABAQQCAwMBARgAAQEEAgMDAQEYAAEBBAIDAwEBFgABAQQCAwMBARcABwEaAAcBGgAHARcAAQEEAgMDAQEPAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_sprint_legs":{"id":"vfx_sprint_legs","label":"Cartoon Speed-Legs Wheel","frameDurationMs":80,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,20,38],[22,70,110],[42,140,190],[110,210,240],[190,240,255],[255,255,255],[255,225,120]],"indices":"/wD/AP8A/wALABIBDgASAQ4AEgEOABIBDQAFAQkEBgEMAAEBAwIMAQMCAQEMAAUBCQQGAQwAAQEDAgMBAQIDAwUBAwIBAQoABwEJBggBCAADAQMCDAEDAgMBCAAHAQMGAwQDBggBCAADAQMCAwEBAgMDBQEDAgMBBgAFAQEGAgQBAQICAwMBAQMCBQYEAQUABQEBBgIEBAIFAQECAwMCAQMEAQEFAAUBBAYDAgMBAwIFBgQBBQAFAQEGAgQBAgIBAQICAwEGAgIBAQICAwQEAQQAAwEDBgECAwECAgEDAgYBAgMBAgIBAwUGAgEDAAMBAwYBAgUBAQICAwEEAgEBAgIDAQYCAwEBAgYCAQMAAwEDBgEBAgIDAwEBAgIBAwMBAgIBAwUGAgEDAAMBAwYBAgYBAgIBAwIBAQICAwMBAQICBgIBAwADAQMGAQIDAQICAQMCBgECAwECAgEDBQYDAQIAAwEDBgECAgECAAEBAQICAwEGAgEBAgIDAQYCAwEBAgYDAQIAAwEDBgEBAgIDAwEBAgIBAwMBAgIBAwUGAwECAAMBAwYBAgEBAQAEAQICAQMCAQECAgMBAQEAAQEBAgIGAwEBAAIBAwYCAgEBAgAEAQICAQMCAgEDAwECAgQGBQEDBgIEAwIDAQECAgYBAwICAQMGAQICAQYFAQMGAgIBAQICAQMCBgECAgEBBgIDAQIDAQICBAYEAQEEAwYCAgEBAQABAQECAgMBBgIEAQIDAQMCAwECBAEGAgQDAQIGAwIBAQMAAgEBAgIDAwYBAgEBAgACAQMCAQYEAQEEAgYBAgMBAgIBAwMBAgIDBgECAwEDAgQGAQQDAQIGAwIGAQECAgMDBgEBAgIBAwIGAQECAgEGBAEBAgIGAQICAQIAAQEBBAIDAQIDAQICAQMDBgICAwEBAgEGAQQDAQIGAwIBAQIAAwEBAgIDAwYBAgEBAgACAQMCAQYEAQEEAgYBAgMBAgIBAwMBAgIDBgECAQEBAAEBAwIEBgEEAwECBgMCAQEBAAQBAQICAwMGAQECAgEDAgYBAQICAQYEAQECAgYBAgMBAQABAQEEAgMBAgEBAQABAQICAQMCBgEEAgIDAQECAQYBBAMBAwYCAgMBAQICAwECAgMEAQIAAQECAgQGBQECBgECAgEBAgIDAQYCAgEBAgIBAwIEAQIDAQMCAwYFAQMGAgIEAQICAQMCAgEDAwECAgMDAQEDBgUBAwYDAgMBAwIDAQICAQMFAQECAgQBBgMBAQADAQMGAQQCAwMBAQICAwEGAgMDAQECBQYDAQIAAwEBBgMBAwICAQECAgMDAQECAgMBBAMGBQECAAMBAwYBBAIDAwEBAgIDAQECAgEDAwECAgMGAwECAAMBBAYCAwYBAQICAwEGAgMBAQICAwYDAQIAAwEEBgIDAwEBAgIDAQYCAwMBAQIFBgIBAwADAQEGAwEDAgIBAQICAwEBAQABAQECAgMEBgQBAwADAQQGAgMDAQECAgMBAQICAQMDAQICAwYCAQMAAwEEBgIDBgEBAgIDAQYCAwEBAgIDBgIBBAAFAQMGAQQDAgIBAwMBAgIBAwYEAQUABQEGBgMCAwEDAgMGBAEFAAUBAwYBBAkCAgYBBAIGBAEFAAUBAwYBBAMCAgEBAgMDAgEDBgQBBwAHAQkGCAEIAAMBAwIMAQMCAwEIAAcBCQYIAQgAAwEDAgwBAwIDAQoABQEJBAYBDAABAQMCDAEDAgEBDAAFAQkEBgEMAAEBAwIMAQMCAQENABIBDgASAQ4AEgEOABIB/wD/AP8A/wALAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_sprint_wind":{"id":"vfx_sprint_wind","label":"Cartoon Sprint Speed Lines","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[8,18,30],[16,66,86],[32,150,170],[100,220,220],[180,245,235],[255,255,255],[255,210,110]],"indices":"/wCJABcBAgAUARYAFAECABcBDwABAQMCBwMNBAIBAwIHAwoEAQEUAAEBAwIEAw0EAgEDAgcDDQQBAQ4AAQEDAgcDDAYBBAIBAwIHAwkGAQQBARQAAQEDAgQDDAYBBAIBAwIHAwwGAQQBAQ4AAQEDAgcDDAYBBAIBAwIHAwkGAQQBARQAAQEDAgQDDAYBBAIBAwIHAwwGAQQBAQ4AAQEDAgcDDQQCAQMCBwMKBAEBFAABAQMCBAMNBAIBAwIHAw0EAQEPABcBAgAUARYAFAECABcB/wD/AAsAGwEMABcBBQAYAQ8AFAEBAAEBAwIHAxEEAQEKAAEBAwIHAw0EAQEDAAEBBAIGAw4EAQENAAEBAwIEAw0EAgEDAgcDEAYBBAEBCgABAQMCBwMMBgEEAQEDAAEBBAIGAw0GAQQBAQ0AAQEDAgQDDAYBBAIBAwIHAxAGAQQBAQoAAQEDAgcDDAYBBAEBAwABAQQCBgMNBgEEAQENAAEBAwIEAwwGAQQCAQMCBwMRBAEBCgABAQMCBwMNBAEBAwABAQQCBgMOBAEBDQABAQMCBAMNBAEBAQAbAQwAFwEFABgBDwAUAf8A/wAOABEBBQAUAQwAFAEPABQBEgABAQMCBAMKBAEBAwABAQMCBAMNBAEBCgABAQMCBwMKBAEBDQABAQQCBgMKBAEBEQABAQMCBAMJBgEEAQEDAAEBAwIEAwwGAQQBAQoAAQEDAgcDCQYBBAEBDQABAQQCBgMJBgEEAQERAAEBAwIEAwkGAQQBAQMAAQEDAgQDDAYBBAEBCgABAQMCBwMJBgEEAQENAAEBBAIGAwkGAQQBAREAAQEDAgQDCgQBAQMAAQEDAgQDDQQBAQoAAQEDAgcDCgQBAQ0AAQEEAgYDCgQBARIAEQEFABQBDAAUAQ8AFAH/AIkA","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_torch_flame_stk":{"id":"vfx_torch_flame_stk","label":"Sticker Torch Flame (No Outline)","kind":"sticker-prop-flame","tags":["sticker","prop-flame","torch","emissive"],"frameDurationMs":100,"loop":true,"cell":32,"strip":{"width":160,"height":32,"transparentIndex":0,"palette":[[0,0,0],[34,14,14],[110,30,20],[200,70,20],[250,150,40],[255,220,120],[255,252,230],[255,80,60]],"indices":"DAAEASAABAEUAAQBIAAEATsAAQEEAwEBHgABAQQDAQESAAEBBAMBAR4AAQEEAwEBOgABAQQDAQEeAAEBBAMBARIAAQEEAwEBHgABAQQDAQE6AAEBBAMBAR4AAQEEAwEBEgABAQQDAQEeAAEBBAMBAToAAQEEAwQBFAAEAQMAAQEEAwEBEgABAQQDBAEbAAEBBAMEATgABAEEAwEBEgABAQQDAQEDAAQBFAAEAQQDAQEbAAQBBAMBAToAAQEEAwEBEgABAQQDAQEeAAEBBAMBAR4AAQEEAwEBMwAEAQMAAQEEAwEBEgABAQQDAQEDAAQBFAAEAQQDAQEbAAQBBAMBARMADwEQAAEBBAMBAQMABAEUAAQBAwABAQQDAQESAAEBBAMEARsAAQEEAwQBEwABAQQCCAMDAgEBDwABAQQDAQEiAAEBBAMBARIAAQEEAwEBHgABAQQDAQEWAAEBBAIIAwMCAQEPAAEBBAMBASIAAQEEAwEBEgABAQQDAQEeAAEBBAMBARYAAQEEAggDAwIBAQ8AAQEEAwQBHAAEAQQDAQESAAEBBAMEARsAAQEEAwQBEQADAQQCCAMDAgQBDQAEAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDAQEaAAEBCAMBARIAAQEIAwEBGgABAQgDAQEPAAEBAwIEAwgGAwMEAgEBDwABAQQDBAEUAAQBCAMBARIAAQEIAwQBFwABAQgDAwENAAEBAwIEAwgGAwMEAgEBDwABAQgDAQESAAEBCAMDBgEEAQESAAEBCAMEBAEBFgABAQQDBAYDAgEBDAABAQMDDwYEAwEBDwABAQgDAQESAAEBCAMDBgEEAQESAAEBCAMDBgEEAQEWAAEBBAMEBgMCAQEMAAEBAwMPBgQDAQEPAAEBCAMBARIAAQEIAwMGAQQBARIAAQEIAwMGAQQBARYAAQEEAwQGAwIBAQwAAQEDAw8GBAMBAQwABAEIAwMBEAABAQgDAwYBBAMBEAABAQgDAwYBBAMBEQAEAQQDBAYDAgEBDAABAQMDDwYEAwEBCwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDQADAQQCCAMDAgQBDAABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQQCCAMDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQgDBAYDAgEBDwABAQQCCAMDAgEBDwABAQgDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAQ8AAQEEAgQDBAYDAgEBEAAPARAAAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEIAwQGAwIBAQ8AAQEEAgQDBAYDAgEBDwABAQQCBAMEBgMCAQEPAAEBBAIEAwQGAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAS8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBAQ8AAQEEAggDAwIBATAADwERAA8BEQAPAREADwEpAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_rapier_thrust":{"id":"vfx_silver_rapier_thrust","label":"Silver Mirror Rapier Thrust Jet","frameDurationMs":55,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"/wD/AP8A/wCNAAUBHAAFARwABQEzAAYBAgICAwEEAQEIAAMBCgAGAQICAgMBBAEBCAADAQoABgECAgIDAQQBAQgAAwEOAAUBEwABAQMCAwMBBgEECAEDAAEBAQICAwEBCAABAQMCAwMBBgEECAEDAAEBAQICAwEBCAABAQMCAwMBBgEECAEDAAEBAQICAwEBBwAGAQICAgMBBAEBCAADAQgABgECAgMDBQQBAQMAAwEKAAYBAgIDAwUEAQEDAAMBCgAGAQICAwMFBAEBAwADAQcAAQEDAgMDAQYBBAgBAwABAQECAgMBAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUABgECAgMDBQQBAQMAAwEFAAEBAwIFAwoGAgQDAQICAQMCBAEBAwABAQMCBQMKBgIEAwECAgEDAgQBAQMAAQEDAgUDCgYCBAMBAgIBAwIEAQECAAgBAgIDAwQGAQQCAQMABQECAAMCAwMPBgMEAwECAgEEAQEBAAEBAwIDAw8GAwQDAQICAQQBAQEAAQEDAgMDDwYDBAMBAgIBBAEAAQEDAgUDCgYCBAMBAgIBAwIEAQEBAAMCAwMPBgMEAwECAgEEAQEBAAEBAwIDAw8GAwQDAQICAQQBAQEAAQEDAgMDDwYDBAMBAgIBBAEBAwIDAw8GAwQDAQICAQQCAQMCBQMKBgIEAwECAgEDAgQBAQMAAQEDAgUDCgYCBAMBAgIBAwIEAQEDAAEBAwIFAwoGAgQDAQICAQMCBAIBAwIDAw8GAwQDAQICAQQBAQEACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQUACAECAgMDBAYBBAIBAwAFAQIAAQEDAgUDCgYCBAMBAgIBAwIEAQEEAAYBAgIDAwUEAQEDAAMBCgAGAQICAwMFBAEBAwADAQoABgECAgMDBQQBAQMAAwEGAAgBAgIDAwQGAQQCAQMABQEEAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEIAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEIAAEBAwIDAwEGAQQIAQMAAQEBAgIDAQEHAAYBAgIDAwUEAQEDAAMBCAAGAQICAgMBBAEBCAADAQoABgECAgIDAQQBAQgAAwEKAAYBAgICAwEEAQEIAAMBBwABAQMCAwMBBgEECAEDAAEBAQICAwEBDQAFARwABQEcAAUBFAAGAQICAgMBBAEBCAADAW8ABQH/AP8A/wD/ABUA","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_scythe_cleave":{"id":"vfx_silver_scythe_cleave","label":"Silver Crescent Scythe Cleave Wave","frameDurationMs":70,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"hgADAXwAAQEBAgIEBQEZAAMBHgADATsAAwECAgMEAwEVAAEBAQICBAUBGAABAQECAgQFARgAAwEeAAIBAwIBAwIEAQEVAAMBAgIDBAMBFgADAQICAwQDARQAAQEBAgIEBQEaAAEBAwIBAwEGAQQDAQIAAwERAAIBAwIBAwIEAQEYAAIBAwIBAwIEAQEUAAMBAgIDBAMBGAADAQECAgMDBAIBAgIBBAEBEQABAQMCAQMBBgEEAwECAAMBEgABAQMCAQMBBgEEAwECAAMBEAACAQMCAQMCBAEBGgABAQECAwMBBgIEAwETAAMBAQICAwMEAgECAgEEAQESAAMBAQICAwMEAgECAgEEAQEQAAEBAwIBAwEGAQQDAQIAAwEUAAEBAQIEAwEGAwQBARUAAQEBAgMDAQYCBAMBFgABAQECAwMBBgIEAwESAAMBAQICAwMEAgECAgEEAQEUAAEBAgIDAwMGAQQBARUAAQEBAgQDAQYDBAEBFgABAQECBAMBBgMEAQEUAAEBAQIDAwEGAgQDARUAAQECAgMDAwYBBAEBFgABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARQAAQEBAgQDAQYDBAEBFQACAQECBAMCBgEEAQEBAAEBEwABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARUAAQECAgMDAwYBBAEBFQABAQECBAMCBgEEAgEBBAEBEwACAQECBAMCBgEEAQEBAAEBFAACAQECBAMCBgEEAQEBAAEBEgABAQICAwMDBgEEAQEUAAIBAQIEAwIGAQQBAQEAAQEVAAEBAQIEAwIGAQQCAQEEAQEUAAEBAQIEAwIGAQQCAQEEEwACAQECBAMCBgEEAQEBAAEBEAABAQICAwMDBgEEAQEXAAIBAQIEAwIGAQQBAQEAAQEUAAIBAQIEAwIGAQQBAQEAAQEUAAEBAQIEAwIGAQQCAQEEEAABAQICAwMDBgEEAQEWAAEBAgIDAwMGAQQBARYAAQECAgMDAwYBBAEBFgACAQECBAMCBgEEAQEBAAEBDwABAQECBAMDBgEEBAEUAAEBAgIDAwMGAQQBARYAAQECAgMDAwYBBAEBFQABAQICAwMDBgEEAQERAAEBAQIEAwIGAgQCAQECAgMBARIAAQEBAgQDAwYBBAQBEwABAQECBAMDBgEEBAETAAEBAgIDAwMGAQQBAQ4AAwEBAgQDAgYBBAIBAgADARIAAQEBAgQDAgYCBAIBAQICAwEBEQABAQECBAMCBgIEAgEBAgIDAQERAAEBAQIEAwMGAQQEAQsAAQEDAgMDAwYBBAEBFgADAQECBAMCBgEEAgECAAMBDwADAQECBAMCBgEEAgECAAMBEQABAQECBAMCBgIEAgEBAgIDAQEJAAIBAwIDAwIGAgQBARUAAQEDAgMDAwYBBAEBFQABAQMCAwMDBgEEAQEVAAMBAQIEAwIGAQQCAQIAAwEHAAMBAQIFAwEGAwQCARUAAgEDAgMDAgYCBAEBFAACAQMCAwMCBgIEAQEUAAEBAwIDAwMGAQQBAQoABAEDAgMDBAQDARQAAwEBAgUDAQYDBAIBEgADAQECBQMBBgMEAgEUAAIBAwIDAwIGAgQBAQgAAgECAgUDAwQEAQEAAwEPAAQBAwIDAwQEAwEQAAQBAwIDAwQEAwETAAMBAQIFAwEGAwQCAQkAAgICAwIGAQQFAQQAAQECAgEEAQEMAAIBAgIFAwMEBAEBAAMBDQACAQICBQMDBAQBAQADAQ4ABAEDAgMDBAQDAQsAAgICAwMEAQEIAAEBAgIBBAEBCwABAQICAgMCBgEEBQEEAAEBAgIBBAEBCwABAQICAgMCBgEEBQEEAAEBAgIBBAEBCwACAQICBQMDBAQBAQADAQoAAQIDBAMBCgADAQwAAQECAgIDAwQBAQgAAQECAgEEAQELAAEBAgICAwMEAQEIAAEBAgIBBAEBCgABAQICAgMCBgEEBQEEAAEBAgIBBAEBCQAFAQECAQMBARgAAQEBAgMEAwEKAAMBDAABAQECAwQDAQoAAwELAAEBAgICAwMEAQEIAAEBAgIBBAEBDgACARoABQEBAgEDAQEZAAUBAQIBAwEBFwABAQECAwQDAQoAAwEwAAIBHwACARkABQEBAgEDAQF9AAIBlwA=","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_whip_arc":{"id":"vfx_silver_whip_arc","label":"Silver Centrifugal Whip Ribbon Arc","frameDurationMs":65,"loop":false,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"/wD/AP8A/wA+AAEBXgABAQoAAgERAAMBAQQBAR8AAQEnAAIBEQADAQEEAQEHAAIBAQIBAwEBDwABAQECAQMCAQMAAQEGAAIBEQADAQEEAQEdAAEBBgACAQECAQMBAQ8AAQEBAgEDAgEDAAEBAwABAQEEAwERAAIBBAABAQEEAQEDAAIBAQIBAwEBDwABAQECAQMCAQMAAQEEAAIBEQADAQEEAQEEAAEBAQQDAREAAgEEAAEBAQQBAQEAAQEBAwEBGwABAQMAAQEBBAMBEQACAQQAAQEBBAIAAgEBAgEDAQEPAAEBAQIBAwIBAwABAQEAAQMBARsAAQECAAEBAQMBAR4AAQEBAwEBGwABAQEAAQEBBAMBEQACAQQAAQEBBAEBAQMBAR4AAQEBAgIBHQABAQEDAQEcAAEBAQMBARsAAQEBAAECAgEeAAIBAQQCAREAAQEJAAEBAQICARsAAQEBAwEBHQACAQEEAgERAAEBDAABAQEDAQQBAQ8AAQEBAgEBCQACAQEEAgERAAEBBwABAQECAgEeAAEBAQMBBAEBDwABAQECAQEMAAIBAQMCAQoAAwEBBAEBDAABAQEDAQQBAQ8AAQEBAgEBBwACAQEEAgERAAEBCwACAQEDAgEKAAMBAQQBAQ8AAQEBAwEEAQEBAAYBAQABAQECAQMBBAEBDgACAQEDAgEKAAMBAQQBAQoAAQEBAwEEAQEPAAEBAQIBAQwAAQEBAwEEAQEBAAYBAQABAQECAQMBBAEBDQABAQMAAgEBAAEBAQMEBAEDAQEBAAMBEQABAQEDAQQBAQEABgEBAAEBAQIBAwEEAQEMAAIBAQMCAQoAAwEBBAEBCgABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDQABAQEEAQEGAAYBEwABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDwABAQEDAQQBAQEABgEBAAEBAQIBAwEEAQEKAAEBAQQBAQYABgETAAEBHwABAQEEAQEGAAYBEQABAQMAAgEBAAEBAQMEBAEDAQEBAAMBDAABAUEAAQEdAAEBAQQBAQYABgFyAAEB/wD/AP8A/wAgAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}},"vfx_silver_reabsorb":{"id":"vfx_silver_reabsorb","label":"Silver Reabsorb Filaments","frameDurationMs":70,"loop":true,"cell":32,"strip":{"width":128,"height":32,"transparentIndex":0,"palette":[[0,0,0],[22,24,32],[70,78,92],[130,142,160],[190,202,220],[232,240,250],[255,255,255],[140,200,255]],"indices":"1gAEAVsABAEcAAEBAgICBAEBHAAEARsABAEaAAEBAgICBAEBGwABAQICAQYBBAEBGwABAQICAgQBARkAAQECAgIEAQEZAAEBAgIBBgEEAQEJAAMBDQADAQICAQYBBAEBGwABAQICAQYBBAEBGQABAQICAQYBBAEBBwADAQ0AAwECAgEGAQQBAQgAAQEDAgEBCwABAQUCAQYBBAEBCQADAQ0AAwECAgEGAQQBAQcAAwENAAMBAgIBBgEEAQEGAAEBAwIBAQsAAQEFAgEGAQQBAQgAAQEDAgQBBwACAQUCAgQBAQgAAQEDAgEBCwABAQUCAQYBBAEBBgABAQMCAQELAAEBBQIBBgEEAQEGAAEBAwIEAQcAAgEFAgIEAQEJAAMBAgMCBAEBBQABAQUCAgMCAQkAAQEDAgQBBwACAQUCAgQBAQYAAQEDAgQBBwACAQUCAgQBAQcAAwECAwIEAQEFAAEBBQICAwIBDAABAQIDAQYBBAMBAgACAQUCAgMBAQsAAwECAwIEAQEFAAEBBQICAwIBCAADAQIDAgQBAQUAAQEFAgIDAgEKAAEBAgMBBgEEAwECAAIBBQICAwEBDgACAQICAwQCAQICBQMCAQ4AAQECAwEGAQQDAQIAAgEFAgIDAQELAAEBAgMBBgEEAwECAAIBBQICAwEBDAACAQICAwQCAQICBQMCARAAAQECAgIGAQQCAQICBQMBARAAAgECAgMEAgECAgUDAgENAAIBAgIDBAIBAgIFAwIBDgABAQICAgYBBAIBAgIFAwEBEQABAQICAgYBBAIBAgIFAwEBEQABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBEgACAQUDAQYBBAUBEgABAQICAgYBBAIBAgIFAwEBDwABAQICAgYBBAIBAgIFAwEBEAACAQUDAQYBBAUBDAAFAQMAAQEFAwIEAQEBAAwBCgACAQUDAQYBBAUBEQACAQUDAQYBBAUBCgAFAQMAAQEFAwIEAQEBAAwBAgABAQUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQECAAUBAwABAQUDAgQBAQEADAEBAAUBAwABAQUDAgQBAQEADAEBAAUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQEBAAEBBQIBAQEAAgEBBAMGAQQEAQUCAgMFBAEBAQABAQUCAQECAAEBAQQDBgEEAgEBAAEBBQICAwUEAQEFAgEBAgABAQEEAwYBBAIBAQABAQUCAgMFBAEBBQIBAQEAAgEBBAMGAQQEAQUCAgMFBAEBAgAFAQEAAQECAgUGBAQMAQIAAQEFAgEBAQACAQEEAwYBBAQBBQICAwUEAQEFAgEBAQACAQEEAwYBBAQBBQICAwUEBgEBAAEBAgIFBgQEDAEJAAEBAgIHBgIEAQEOAAUBAQABAQICBQYEBAwBAQAFAQEAAQECAgUGBAQMAQcAAQECAgcGAgQBARUAAgEDAgIDAQYBBAIBFQABAQICBwYCBAEBEgABAQICBwYCBAEBEwACAQMCAgMBBgEEAgEXAAEBAwICAwEGAQQBARcAAgEDAgIDAQYBBAIBFAACAQMCAgMBBgEEAgEVAAEBAwICAwEGAQQBARUABAEDAgIDAgQFARQAAQEDAgIDAQYBBAEBFgABAQMCAgMBBgEEAQETAAQBAwICAwIEBQEQAAEBBAIDAwQBAgIDBAEBEAAEAQMCAgMCBAUBDwAEAQMCAgMCBAUBDgABAQQCAwMEAQICAwQBAQ0AAwEEAgMDAQECAAEBAgICBgEEAgEOAAEBBAIDAwQBAgIDBAEBDQABAQQCAwMEAQICAwQBAQsAAwEEAgMDAQECAAEBAgICBgEEAgELAAEBAwIBBgEEBQEDAAEBBQICAwEBCwADAQQCAwMBAQIAAQECAgIGAQQCAQoAAwEEAgMDAQECAAEBAgICBgEEAgEJAAEBAwIBBgEEBQEDAAEBBQICAwEBCgABAQMCAgQBAQcAAQEFAgIDAgEJAAEBAwIBBgEEBQEDAAEBBQICAwEBCAABAQMCAQYBBAUBAwABAQUCAgMBAQgAAQEDAgIEAQEHAAEBBQICAwIBCgAFAQkABQECAgIEAQEIAAEBAwICBAEBBwABAQUCAgMCAQcAAQEDAgIEAQEHAAEBBQICAwIBCAAFAQkABQECAgIEAQEbAAEBAgIBBgEEAQEJAAUBCQAFAQICAgQBAQcABQEJAAUBAgICBAEBGQABAQICAQYBBAEBGwABAQICAgQBARsAAQECAgEGAQQBARkAAQECAgEGAQQBARkAAQECAgIEAQEcAAQBHAABAQICAgQBARkAAQECAgIEAQEaAAQBPgAEARsABAHmAA==","codec":"rle-b64/1","luts":{"ember":[[0,0,0],[28,12,20],[90,28,38],[190,62,38],[244,128,52],[255,220,150],[255,255,255],[255,190,70]],"frost":[[0,0,0],[10,18,38],[26,70,120],[44,140,190],[92,220,240],[200,250,255],[255,255,255],[170,160,255]],"forest":[[0,0,0],[10,24,20],[28,74,54],[50,132,86],[110,196,120],[214,255,214],[255,255,255],[236,214,104]]}}}}},Y=B&&typeof B=="object"&&B.schemaVersion==="vfx-bank/1"?B:null,n={viewer:document.getElementById("viewer"),wbMain:document.getElementById("wb-main"),fileName:document.getElementById("file-name"),status:document.getElementById("status"),error:document.getElementById("error"),conflictBanner:document.getElementById("conflict-banner"),conflictTitle:document.getElementById("conflict-title"),conflictDetail:document.getElementById("conflict-detail"),reloadFile:document.getElementById("reload-file"),saveBar:document.getElementById("save-bar"),dirtyDot:document.getElementById("dirty-dot"),dirtyLabel:document.getElementById("dirty-label"),save:document.getElementById("save-outfit"),saveStatus:document.getElementById("save-status"),scrim:document.getElementById("overlay-scrim"),detailsToggle:document.getElementById("details-toggle"),detailsPopover:document.getElementById("details-popover"),detailsTitle:document.getElementById("details-title"),detailsClose:document.getElementById("details-close"),detailsSpecs:document.getElementById("details-specs"),detailsShortcuts:document.getElementById("details-shortcuts"),codeToggle:document.getElementById("code-toggle"),codeDrawerEl:document.getElementById("code-drawer"),codeTabs:{html:document.getElementById("code-tab-html"),js:document.getElementById("code-tab-js"),react:document.getElementById("code-tab-react")},codeClose:document.getElementById("code-close"),codePath:document.getElementById("code-path"),codeSnippet:document.getElementById("code-snippet"),codeStatus:document.getElementById("code-status"),codeCopy:document.getElementById("code-copy"),toast:document.getElementById("toast")},_=typeof navigator<"u"?navigator:void 0,p=u.createI18n({navigatorLike:_}),s=(e,i)=>p.t(e,i),w=()=>p.locale==="zh-CN",j=u.createStageModel({theme:"dark"}),c=u.createCodeDrawer(),g=u.createDetailsPopover(),m=u.createBridge({window});let F=0;const t={pendingFile:null,loadToken:0,ready:!1,loading:!1,loaded:!1,errored:!1,rig:null,rawText:null,writeCapable:!1,fileBytes:0,conflict:!1,saving:!1,reloading:!1};function Q(){if(typeof window.innerWidth=="number"&&Number.isFinite(window.innerWidth)&&window.innerWidth>0)return window.innerWidth;const e=document&&document.documentElement;return e&&typeof e.clientWidth=="number"&&e.clientWidth>0?e.clientWidth:720}function O(e){n.toast.textContent=e,n.toast.hidden=!1,F&&typeof clearTimeout=="function"&&clearTimeout(F),typeof setTimeout=="function"&&(F=setTimeout(()=>{n.toast.hidden=!0},2200))}function I(e,i){n.status.textContent=e||"",n.status.classList.toggle("error",!!i)}const a=u.createWorkbench({doc:document,i18n:p,stageModel:j,vfxBank:Y,getViewportWidth:Q,getRigLabel:()=>t.pendingFile&&t.pendingFile.name||t.rig&&t.rig.id||"PXS-Rig",canSendChat:()=>!1,canSaveOverrides:()=>!!(t.writeCapable&&!t.conflict&&!t.saving&&t.rig&&t.loaded),getSaveReadOnlyHint:()=>s("readOnlySaveHint"),onSaveOverrides:e=>K(e),onToast:O,onError:e=>I(e,!0),onStateChange:()=>{x(),g.isOpen&&A(),h(),y()},onOverlayChange:()=>v()});function T(){const e=n.viewer&&typeof n.viewer.getBoundingClientRect=="function"?n.viewer.getBoundingClientRect():{width:720,height:760};m.sendSizeChanged(e.width||720,e.height||760)}let N=0;function y(){N||typeof requestAnimationFrame!="function"||(N=requestAnimationFrame(()=>{N=0,T()}))}function b(e){t.errored=!0,t.loaded=!1,t.conflict=!1,n.wbMain.hidden=!0,document.getElementById("stage").hidden=!0,n.error.hidden=!1,n.error.textContent=e,I("",!1),h(),y()}function L(){t.errored=!1,n.error.hidden=!0,n.error.textContent="",n.wbMain.hidden=!1,document.getElementById("stage").hidden=!1}function E(e){return e&&e!=="base"&&e!=="none"?String(e):""}function Z(){if(!t.rig||!a.player)return!1;const e=E(a.player.resolvedOutfit()),i=E(typeof t.rig.defaultOutfit=="string"?t.rig.defaultOutfit:"");return!!e&&e!==i}function h(){const e=!!(t.rig&&t.loaded&&!t.errored),i=e&&a.player?E(a.player.resolvedOutfit()):"",o=e&&Z(),r=e&&i==="";n.conflictBanner.hidden=!t.conflict,n.conflictTitle.textContent=s("conflictTitle"),n.reloadFile.textContent=s("reloadFile"),n.reloadFile.disabled=t.reloading,n.saveBar.hidden=!e||t.conflict,n.dirtyDot.hidden=!o||t.conflict;const l=e&&!t.conflict&&t.writeCapable&&o&&!!i;n.save.hidden=!l,n.save.disabled=!l||t.saving,n.save.textContent=t.saving?s("saving"):s("saveDefaultOutfit"),t.conflict?(n.dirtyLabel.textContent=s(o?"dirtyOutfitLabel":"defaultOutfitClean"),n.saveStatus.textContent="",delete n.saveStatus.dataset.readOnlyHint):r?(n.dirtyLabel.textContent=s("baseBodyCannotSave"),n.saveStatus.textContent="",delete n.saveStatus.dataset.readOnlyHint):(n.dirtyLabel.textContent=s(o?"dirtyOutfitLabel":"defaultOutfitClean"),o&&!t.writeCapable?(n.saveStatus.textContent=s("readOnlySaveHint"),n.saveStatus.dataset.readOnlyHint="1"):n.saveStatus.dataset.readOnlyHint&&(n.saveStatus.textContent="",delete n.saveStatus.dataset.readOnlyHint))}function P(){const e=t.rig,i=t.pendingFile&&typeof t.pendingFile.name=="string"?t.pendingFile.name:void 0;return{rig:e,id:e&&e.id?u.sanitizeIdentifier(e.id,64):void 0,action:a.player&&a.player.actionName||"idle",direction:a.player&&a.player.directionKey||void 0,palette:a.player&&a.player.lut||"original",outfit:a.player?a.player.resolvedOutfit()||"none":void 0,scale:a.player&&Number.isFinite(Number(a.player.scale))?a.player.scale:1,fileName:i,file:t.pendingFile||void 0,rigId:i||e&&e.id||"rig"}}function x(){for(const i of c.tabs(p.locale)){const o=n.codeTabs[i.id];o&&(o.textContent=i.label,o.setAttribute("aria-selected",String(i.active)))}if(n.codeCopy.textContent=s("copy"),!t.rig){n.codePath.textContent="",n.codeSnippet.textContent="";return}const e=c.snippets(P());n.codePath.textContent=e.src,n.codeSnippet.textContent=e[c.activeTab]}function A(){if(n.detailsTitle.textContent=s("details"),n.detailsSpecs.replaceChildren(),n.detailsShortcuts.replaceChildren(),!t.rig)return;const e=u.buildDetailsSpecs({rig:t.rig,fileName:t.pendingFile?t.pendingFile.name:void 0,file:t.pendingFile||void 0,bytes:t.fileBytes,locale:p.locale});for(const r of e){const l=document.createElement("div");l.className="spec-item",l.setAttribute("data-spec",r.key);const d=document.createElement("dt");d.className="spec-key",d.textContent=r.label;const f=document.createElement("dd");f.className="spec-val",f.style.margin="0",f.textContent=r.value,u.markUntranslated(f),l.appendChild(d),l.appendChild(f),n.detailsSpecs.appendChild(l)}const i=document.createElement("div");i.className="shortcuts-title",i.textContent=s("shortcutsTitle"),n.detailsShortcuts.appendChild(i);const o=[...u.buildShortcutHints(p.locale),{keys:["↑↓←→"],label:s("kbNudge")},{keys:["Shift","↑↓←→"],label:s("kbNudgeFast")}];for(const r of o){const l=document.createElement("div");l.className="shortcut-row";const d=document.createElement("span");d.className="kbd",d.textContent=r.keys.join(" "),u.markUntranslated(d);const f=document.createElement("span");f.textContent=r.label,l.appendChild(d),l.appendChild(f),n.detailsShortcuts.appendChild(l)}}function v(){n.scrim.hidden=!(g.isOpen||c.isOpen||a.actionMenuOpen||a.exportOpen),n.detailsPopover.hidden=!g.isOpen,n.detailsToggle.setAttribute("aria-expanded",String(g.isOpen)),n.codeDrawerEl.hidden=!c.isOpen,n.codeToggle.setAttribute("aria-expanded",String(c.isOpen)),g.isOpen&&A(),x(),y()}function H(){g.close(),c.close(),a.closeActionMenu(),a.closeExport(),v()}function k(){document.documentElement.lang=p.locale,n.detailsToggle.textContent="ⓘ "+s("details"),n.detailsToggle.setAttribute("aria-label",s("details")),n.codeToggle.textContent=s("getCode"),n.codeToggle.setAttribute("aria-label",s("getCode")),n.detailsClose.setAttribute("aria-label",s("close")),n.codeClose.setAttribute("aria-label",s("close")),a.renderAll(),x(),A(),h(),v()}function W(e,i){if(t.rig=e,t.loaded=!0,t.loading=!1,t.conflict=!1,L(),(e.actions&&typeof e.actions=="object"?Object.keys(e.actions):[]).length===0){a.clearRig(),t.loaded=!1,b("Invalid rig schema: rig has no actions.");return}try{a.setRig(e)}catch(r){a.clearRig(),t.loaded=!1,b("Failed to render "+i.name+": "+(r&&r.message?r.message:"decode failed"));return}n.fileName.textContent=i.name,I("",!1),n.saveStatus.textContent="",n.conflictDetail.textContent="",n.toast.hidden=!0,k(),T(),y()}async function D(e){const i=await m.request("resources/read",{uri:e}),o=i&&Array.isArray(i.contents)?i.contents:null;if(!o||o.length===0)throw new Error("Missing file contents in resources/read response.");const r=o[0];if(!r||typeof r!="object")throw new Error("Missing file contents in resources/read response.");if(typeof r.mimeType=="string"&&!r.mimeType.toLowerCase().startsWith("application/octet-stream"))throw new Error("Unsupported file MIME type: "+r.mimeType);if(typeof r.blob!="string"||r.blob.length===0)throw new Error("Missing base64 blob in file resource (expected application/octet-stream).");try{return PXSPlayer.decodeBase64Text(r.blob,U)}catch(l){throw new Error("Invalid base64 file data: "+(l&&l.message?l.message:"decode failed"))}}function z(e){let i;try{i=JSON.parse(e)}catch(o){throw new Error("Invalid JSON: "+(o&&o.message?o.message:"parse failed"))}if(!i||typeof i!="object"||Array.isArray(i))throw new Error("Invalid rig schema: expected a JSON object.");if(i.schemaVersion!==C)throw new Error("Invalid rig schema: schemaVersion must be "+C+".");return i}async function V(){if(!t.ready||t.loading||t.loaded||!t.pendingFile)return;const e=t.pendingFile;if(!e.resourceUri.startsWith(S)||e.resourceUri.length<=S.length){b("Missing file: invalid "+S+" resourceUri.");return}const i=t.loadToken;t.loading=!0,L(),I(w()?"载入 "+e.name+"…":"Loading "+e.name+"…",!1);try{const o=await D(e.resourceUri);if(t.loadToken!==i||t.pendingFile!==e)return;const r=z(o);t.loading=!1,t.rawText=o,t.fileBytes=new TextEncoder().encode(o).byteLength,W(r,e)}catch(o){if(t.loadToken!==i||t.pendingFile!==e)return;t.loading=!1,b("Failed to open "+e.name+": "+(o&&o.message?o.message:"unknown error"))}}function X(e,i){if(!e||typeof e!="object")return;if(typeof e.name!="string"||e.name.length===0||typeof e.resourceUri!="string"||e.resourceUri.length===0){b("Missing file: file name and "+S+" resourceUri are required.");return}const o={name:e.name,resourceUri:e.resourceUri};t.pendingFile&&t.pendingFile.resourceUri===o.resourceUri&&(t.loading||i==="result"&&t.loaded&&!t.errored&&t.rawText!==null)||(t.loadToken+=1,t.pendingFile=o,t.loading=!1,t.loaded=!1,t.conflict=!1,t.saving=!1,t.rig=null,t.rawText=null,t.fileBytes=0,n.fileName.textContent=o.name,n.saveStatus.textContent="",n.conflictDetail.textContent="",n.toast.hidden=!0,L(),h(),V())}async function K(e){if(!t.rig||!a.player||!t.pendingFile||!t.writeCapable||t.conflict||t.saving)return;const i=e!==void 0,o=E(a.player.resolvedOutfit());if(!i&&(!o||n.save.disabled))return;const r=t.pendingFile;t.saving=!0,h(),n.saveStatus.textContent=s("saving");try{if(t.rig.schemaVersion!==C)throw new Error("Invalid rig schema: schemaVersion must be "+C+".");let l;try{l=await D(r.resourceUri)}catch(M){throw new Error((w()?"重新读取文件失败：":"unable to re-read file: ")+(M&&M.message?M.message:"read failed"))}if(t.rawText!==null&&l!==t.rawText){t.conflict=!0,n.saveStatus.textContent="",n.conflictDetail.textContent=w()?"文件自打开后已在磁盘上更改，请先重新加载再保存。":"File changed on disk since it was opened; reload the latest version before saving.";return}const d=JSON.parse(JSON.stringify(t.rig));if(!d||typeof d!="object"||Array.isArray(d)||d.schemaVersion!==C)throw new Error("Invalid rig schema: schemaVersion must be "+C+".");o&&(!i||o!==E(t.rig.defaultOutfit))&&(d.defaultOutfit=o),i&&(d.slotOverrides=e);const f=JSON.stringify(d),R=new TextEncoder().encode(f).byteLength;if(R>U)throw new Error("rig exceeds the 10 MiB limit ("+R+" bytes).");await m.request(G,{uri:r.resourceUri,text:f}),t.rig=d,t.rawText=f,t.fileBytes=R,a.player&&a.reloadRig(d,{actionName:a.player.actionName,directionName:a.player.directionKey,outfitName:o||(a.player.requestedOutfit==="base"?"base":void 0),lutName:a.player.lut,keepScale:!0}),n.saveStatus.textContent=s(i?"savedOverrides":"savedDefaultOutfit"),i&&O(s("savedOverrides")),x()}catch(l){n.saveStatus.textContent=(w()?"保存失败：":"Failed to save: ")+(l&&l.message?l.message:String(l||"unknown error")),i&&O(n.saveStatus.textContent)}finally{t.saving=!1,h(),y()}}const $=()=>K(void 0);async function ee(){if(!t.pendingFile||t.reloading)return;const e=t.pendingFile;t.reloading=!0,h();try{const i=await D(e.resourceUri),o=z(i);t.rawText=i,t.fileBytes=new TextEncoder().encode(i).byteLength,t.conflict=!1,W(o,e),O(s("conflictReloaded"))}catch(i){const o=i&&i.message?i.message:String(i);t.conflict?n.conflictDetail.textContent=o:n.saveStatus.textContent=o}finally{t.reloading=!1,h(),y()}}function q(e){if(!e||typeof e!="object")return;(e.theme==="dark"||e.theme==="light")&&(document.documentElement.dataset.theme=e.theme,j.setTheme(e.theme));const i=e.styles,o=i&&i.variables&&typeof i.variables=="object"?i.variables:null;if(o)for(const r of Object.keys(o))r.indexOf("--")===0&&document.documentElement.style.setProperty(r,String(o[r]));t.writeCapable=u.isHostWritableContext(m.hostContext&&Object.keys(m.hostContext).length>0?m.hostContext:e),p.applyHostContext(e,_),k()}n.detailsToggle.addEventListener("click",()=>{g.toggle(),g.isOpen&&(c.close(),a.closeActionMenu(),a.closeExport()),v()}),n.detailsClose.addEventListener("click",()=>{g.close(),v()}),n.codeToggle.addEventListener("click",()=>{c.toggle(),c.isOpen&&(g.close(),a.closeActionMenu(),a.closeExport(),n.codeStatus.textContent=""),v()}),n.codeClose.addEventListener("click",()=>{c.close(),v()}),n.scrim.addEventListener("click",()=>H());for(const e of["html","js","react"])n.codeTabs[e].addEventListener("click",()=>{c.setTab(e),n.codeStatus.textContent="",x()});n.codeCopy.addEventListener("click",async()=>{if(t.rig)try{await c.copy(P()),n.codeCopy.textContent=s("copied"),n.codeStatus.textContent=""}catch(e){n.codeStatus.textContent=e&&e.message?e.message:String(e)}}),n.save.addEventListener("click",()=>{$()}),n.reloadFile.addEventListener("click",()=>{ee()}),window.addEventListener("keydown",e=>{if(e&&e.key==="Escape"){if(g.isOpen||c.isOpen){H();return}if(a.handleKeydown(e)){v();return}return}a.handleKeydown(e)}),m.on("ui/notifications/tool-input",e=>{const i=e.arguments&&typeof e.arguments=="object"?e.arguments:{};X(i.file,"input")}),m.on("ui/notifications/tool-result",e=>{const i=e.structuredContent&&typeof e.structuredContent=="object"?e.structuredContent:{};X(i.file,"result")}),m.onHostContextChanged(e=>q(e)),p.subscribe(()=>k()),typeof ResizeObserver=="function"&&new ResizeObserver(()=>{a.syncLayout(),y()}).observe(document.getElementById("stage")),window.addEventListener("resize",()=>{a.syncLayout(),y()}),k(),T();const J={name:"pxs-file-viewer",version:__PXS_VERSION__};m.initialize(J.name,J.version,["inline","fullscreen","pip"]).then(()=>{q(m.hostContext||{}),t.ready=!0,T(),V()}).catch(e=>{b("Host bridge unavailable: "+(e&&e.message?e.message:"unknown error"))}),setTimeout(()=>{t.ready&&!t.pendingFile&&!t.loading&&!t.loaded&&!t.errored&&b(w()?"未收到宿主提供的 .pxsrig 文件。":"Missing file: no file information was provided by the host.")},1500)})();</script></body></html>', "preview-card.html": '<!DOCTYPE html>\n<html lang="en" data-theme="dark">\n<head>\n<meta charset="utf-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1" />\n<meta name="color-scheme" content="light dark" />\n<title>PXS Studio</title>\n<style>*{box-sizing:border-box}\n[hidden]{display:none!important}\nhtml,body{margin:0;padding:0;width:100%;height:100%;background:transparent;overflow:hidden}\nbody{font-family:var(--font-sans);color:var(--ink);background:var(--shell);font-size:12px;line-height:1.45}\nbutton,input{font-family:inherit}\nbutton:disabled,input:disabled{cursor:not-allowed;opacity:.42}\n#card{position:relative;display:flex;flex-direction:column;width:100%;max-width:420px;height:346px;margin:0;background:var(--shell);color:var(--ink);border:1px solid var(--line-strong);border-radius:var(--r-lg);overflow:hidden}\n.inline-header{height:36px;flex:0 0 36px;padding:0 8px 0 12px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px}\n.header-left{min-width:0;flex:1 1 auto;display:flex;align-items:center;gap:8px}\n#rig-title{font-size:12.5px;font-weight:600;min-width:0}\n#status{font-size:11px;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#status.error{color:var(--danger)}\n.motion-wrap{position:relative;display:inline-flex;align-items:center;flex-shrink:0}\n.action-pill{height:24px;padding:0 8px;font-size:11px;font-weight:500;gap:4px;border-radius:var(--r-pill)}\n.action-static{cursor:default;color:var(--ink-2)}\n.action-menu{position:absolute;top:calc(100% + 4px);left:0;z-index:30;width:204px;max-height:232px;overflow-y:auto;padding:4px}\n.menu-group-label{padding:4px 8px;font-size:11px;font-weight:600;color:var(--ink-3)}\n.menu-item{display:flex;width:100%;align-items:center;justify-content:space-between;padding:4px 8px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink);font-size:12px;text-align:left;cursor:pointer;transition:background-color var(--dur-fast) var(--ease),color var(--dur-fast) var(--ease)}\n.menu-item:hover{background:var(--surface-hover)}\n.menu-item[aria-selected=true]{background:var(--accent-soft);color:var(--accent)}\n.code-btn{height:26px;padding:0 8px;font-size:11.5px;font-weight:500;color:var(--ink-2);flex-shrink:0;white-space:nowrap}\n.code-btn:hover:not(:disabled){background:var(--surface);color:var(--ink)}\n.inline-stage{height:264px;flex:0 0 264px;position:relative;padding:0 12px 40px}\n#stage-rig-wrap{flex:0 0 auto}\n#canvas{position:relative;z-index:2;display:block;width:auto;height:auto;image-rendering:pixelated;image-rendering:crisp-edges}\n.bd-cycle{position:absolute;top:8px;right:8px;z-index:6;width:28px;height:28px;padding:0;border-radius:var(--r-pill);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:border-color var(--dur-btn) var(--ease),background-color var(--dur-btn) var(--ease)}\n.bd-cycle:hover{border-color:var(--accent-ring)}\n.bd-swatch{width:14px;height:14px;border-radius:50%;display:block;border:1px solid var(--float-line)}\n.bd-darkroom{background:radial-gradient(circle at 35% 35%,var(--darkroom-center),var(--darkroom-edge))}\n.bd-paper{background:radial-gradient(circle at 35% 35%,var(--paper-center),var(--paper-edge))}\n.bd-alpha{background-color:var(--alpha-a);background-image:linear-gradient(45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(-45deg,var(--alpha-b) 25%,transparent 25%);background-size:6px 6px}\n.stage-transport{position:absolute;left:8px;bottom:8px;z-index:6;height:28px;padding:0 4px;border-radius:var(--r-pill);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink);display:inline-flex;align-items:center;gap:2px;opacity:0;pointer-events:none;transition:opacity var(--dur-btn) var(--ease)}\n.inline-stage:hover .stage-transport,.inline-stage:focus-within .stage-transport,.inline-stage.is-controls-visible .stage-transport,.stage-transport:focus-within{opacity:1;pointer-events:auto}\n.t-btn{height:22px;min-width:24px;padding:0 6px;border:0;border-radius:var(--r-pill);background:transparent;color:var(--float-ink);font-size:11px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease)}\n.t-btn:hover{background:var(--surface-hover)}\n#flip[aria-pressed=true]{color:var(--accent);background:var(--accent-soft)}\n#dir-cycle{font-family:var(--font-mono);font-size:10px;font-weight:600;min-width:26px}\n.frame-badge{position:absolute;right:8px;bottom:8px;z-index:5;height:22px;padding:0 8px;border-radius:var(--r-pill);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink);font-size:10.5px;display:inline-flex;align-items:center;pointer-events:none;opacity:.85}\n.inline-footer{height:44px;flex:0 0 44px;padding:0 10px;border-top:1px solid var(--line);display:flex;align-items:center;gap:8px;position:relative;background:var(--shell)}\n.inline-footer .pxs-btn{height:28px;flex-shrink:0;padding:0 10px}\n#feedback-status{flex:1 1 auto;min-width:0;font-size:10.5px;color:var(--ok);text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#feedback-status.error{color:var(--danger)}\n.refine-composer{position:absolute;left:10px;right:10px;bottom:calc(100% + 6px);z-index:20;padding:6px 8px;display:flex;flex-direction:column;gap:6px}\n.refine-chips{display:flex;align-items:center;flex-wrap:nowrap;gap:4px}\n.refine-chip{height:20px;padding:0 8px;font-size:10.5px;line-height:1}\n.refine-input-row{display:flex;align-items:center;gap:4px}\n#refine-input{flex:1 1 auto;min-width:0;height:26px;font-size:11.5px}\n#refine-input.invalid{border-color:var(--danger)}\n#refine-send{height:26px;padding:0 10px;font-size:11.5px}\n#refine-close{width:24px;height:24px;padding:0}\n#overlay-scrim{position:absolute;inset:0;z-index:18;background:transparent}\n.code-drawer{position:absolute;left:8px;right:8px;top:40px;z-index:20;display:flex;flex-direction:column;max-height:294px;overflow:hidden}\n.popover-head{min-height:40px;padding:4px 8px 4px 12px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0}\n.popover-close{width:26px;height:26px;padding:0;font-size:14px;font-weight:400}\n.code-tabs{display:flex;align-items:center;gap:4px;flex-wrap:wrap}\n.code-tab{height:26px;padding:0 8px;border:1px solid transparent;border-radius:var(--r-sm);background:transparent;color:var(--ink-2);font-size:11.5px;cursor:pointer;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}\n.code-tab[aria-selected=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}\n.code-meta{padding:4px 12px 0;font-size:11px;color:var(--ink-3)}\n#code-path{font-size:11px;color:var(--ink-2);display:block}\n.code-body{padding:8px 12px;overflow-y:auto}\n#code-snippet{display:block;max-height:132px;overflow:auto;margin:0;font-size:11px}\n.code-foot{padding:0 12px 8px;display:flex;align-items:center;justify-content:space-between;gap:8px}\n#code-status{font-size:11px;color:var(--ink-2)}</style>\n<style id="pxs-atelier-shared">:root,[data-theme=dark]{--canvas: #0d0f13;--shell: #13161c;--surface: #1a1e26;--surface-hover: #232833;--surface-active: #2a303d;--line: #ffffff14;--line-strong: #ffffff24;--ink: #eef0f4;--ink-2: #98a1b2;--ink-3: #697386;--accent: #e5a94c;--accent-hover: #f0be6e;--accent-soft: #e5a94c24;--accent-ring: #e5a94c6b;--on-accent: #181207;--ok: #5bbd82;--ok-soft: #5bbd8221;--warn: #e5a94c;--warn-soft: #e5a94c21;--danger: #e06c65;--danger-soft: #e06c6521;--float-bg: #101319cc;--float-line: #ffffff1f;--float-ink: #eef0f4;--onion-prev: #38bdf8;--onion-next: #f59e0b;--inspect-cyan: #38bdf8;--inspect-gold: #e5a94c;--outline-auto: #090b10;--outline-charcoal: #1c1f26;--outline-umber: #3b2616;--outline-chalk: #f1efe9;--darkroom-center: #222735;--darkroom-mid: #141720;--darkroom-edge: #0c0e13;--darkroom-horizon: #ffffff38;--paper-base: #ebe1cd;--paper-center: #f4ecdc;--paper-mid: #e4d6bd;--paper-edge: #d8c7aa;--paper-grid: #5c432224;--paper-horizon: #5c43225c;--alpha-a: #1a1e26;--alpha-b: #252a35;--background-100: #13161c;--background-200: #1a1e26;--background-300: #232833;--gray-1000: #eef0f4;--gray-900: #98a1b2;--amber-700: #e5a94c;--red-700: #e06c65;color-scheme:dark}[data-theme=light]{--canvas: #f6f5f2;--shell: #ffffff;--surface: #efede8;--surface-hover: #e6e3dc;--surface-active: #dcd8cf;--line: #14161c17;--line-strong: #14161c29;--ink: #17191f;--ink-2: #5c6370;--ink-3: #7d8492;--accent: #b87014;--accent-hover: #9c5c0c;--accent-soft: #b870141a;--accent-ring: #b870145c;--on-accent: #ffffff;--ok: #267c4b;--ok-soft: #267c4b1a;--warn: #b87014;--warn-soft: #b870141a;--danger: #c0392b;--danger-soft: #c0392b17;--float-bg: #ffffffdb;--float-line: #14161c1f;--float-ink: #17191f;--onion-prev: #0284c7;--onion-next: #d97706;--inspect-cyan: #0284c7;--inspect-gold: #b87014;--outline-auto: #231a10;--outline-charcoal: #1c1f26;--outline-umber: #3b2616;--outline-chalk: #f1efe9;--darkroom-center: #222735;--darkroom-mid: #141720;--darkroom-edge: #0c0e13;--darkroom-horizon: #ffffff38;--paper-base: #ebe1cd;--paper-center: #f4ecdc;--paper-mid: #e4d6bd;--paper-edge: #d8c7aa;--paper-grid: #5c432224;--paper-horizon: #5c43225c;--alpha-a: #f0eee9;--alpha-b: #dedad1;--background-100: #ffffff;--background-200: #efede8;--background-300: #e6e3dc;--gray-1000: #17191f;--gray-900: #5c6370;--amber-700: #b87014;--red-700: #c0392b;color-scheme:light}:root{--font-sans: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;--font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;--r-xs: 4px;--r-sm: 6px;--r-md: 8px;--r-lg: 12px;--r-pill: 999px;--s-1: 4px;--s-2: 8px;--s-3: 12px;--s-4: 16px;--s-5: 20px;--ease: cubic-bezier(.22, 1, .36, 1);--dur-fast: .11s;--dur-cell: .12s;--dur-btn: .14s;--dur-toast: .16s;--shadow-pop: 0 12px 32px rgba(0, 0, 0, .5), 0 0 0 1px var(--line-strong);--shadow-toast: 0 8px 24px rgba(0, 0, 0, .35)}[data-theme=light]{--shadow-pop: 0 12px 28px rgba(20, 22, 28, .14), 0 0 0 1px var(--line-strong)}:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.pxs-mono{font-family:var(--font-mono);font-variant-numeric:tabular-nums}.pxs-truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pxs-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.pxs-stage{position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;user-select:none}.pxs-stage[data-backdrop=darkroom]{background:radial-gradient(circle at 50% 48%,var(--darkroom-center) 0%,var(--darkroom-mid) 55%,var(--darkroom-edge) 100%)}.pxs-stage[data-backdrop=paper]{background-color:var(--paper-base);background-image:radial-gradient(var(--paper-grid) 1px,transparent 1px),radial-gradient(circle at 50% 46%,var(--paper-center) 0%,var(--paper-mid) 72%,var(--paper-edge) 100%);background-size:12px 12px,100% 100%}.pxs-stage[data-backdrop=alpha]{background-color:var(--alpha-a);background-image:linear-gradient(45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(-45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(45deg,transparent 75%,var(--alpha-b) 75%),linear-gradient(-45deg,transparent 75%,var(--alpha-b) 75%);background-size:16px 16px;background-position:0 0,0 8px,8px -8px,-8px 0}.pxs-ground-line{position:absolute;left:-34%;right:-34%;top:var(--pxs-ground-top, 88%);height:1px;pointer-events:none;z-index:1;background:linear-gradient(90deg,transparent 0%,var(--darkroom-horizon) 22%,var(--darkroom-horizon) 78%,transparent 100%)}[data-backdrop=paper] .pxs-ground-line{height:0;background:none;border-top:1px dashed var(--paper-horizon)}[data-backdrop=alpha] .pxs-ground-line{display:none}.pxs-canvas{image-rendering:pixelated}.pxs-float{position:absolute;z-index:4;display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:var(--r-sm);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.pxs-backdrop-btn{flex:0 0 22px;width:22px;height:22px;padding:0;aspect-ratio:1;border:0;border-radius:50%;background:transparent;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color var(--dur-btn) var(--ease)}.pxs-backdrop-btn[aria-pressed=true]{box-shadow:inset 0 0 0 1.5px var(--accent)}.pxs-backdrop-btn .bd-swatch{flex:0 0 14px;width:14px;height:14px;aspect-ratio:1;border-radius:50%}.pxs-stage-rig-wrap{position:relative;z-index:2;display:inline-flex;align-items:center;justify-content:center;line-height:0}.pxs-swatch-dots{display:inline-flex;align-items:center;padding-left:4px}.pxs-swatch-dots i{width:8px;height:8px;border-radius:50%;display:block;margin-left:-4px;border:1px solid var(--shell)}.pxs-compass{display:inline-grid;grid-template-columns:repeat(3,20px);grid-template-rows:repeat(3,18px);gap:2px;padding:2px;border-radius:var(--r-sm);background:var(--surface);vertical-align:middle}.pxs-compass-cell{width:20px;height:18px;padding:0;border:0;border-radius:3px;font-family:var(--font-mono);font-size:8px;font-weight:600;letter-spacing:-.02em;color:var(--ink-2);background:transparent;display:inline-flex;align-items:center;justify-content:center;transition:background-color var(--dur-cell) var(--ease),color var(--dur-cell) var(--ease)}.pxs-compass-cell:hover:not(:disabled){background:var(--surface-active);color:var(--ink)}.pxs-compass-cell[aria-pressed=true]{background:var(--accent);color:var(--on-accent)}.pxs-compass-cell:disabled{opacity:.22;cursor:not-allowed}.pxs-compass-center{width:20px;height:18px;display:inline-flex;align-items:center;justify-content:center}.pxs-compass-center:after{content:"";width:4px;height:4px;border-radius:50%;background:var(--ink-3)}.pxs-pill{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 8px;border-radius:var(--r-pill);border:1px solid transparent;background:var(--surface);color:var(--ink-2);font:400 11px/1.45 var(--font-sans);cursor:pointer;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.pxs-pill[aria-pressed=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.pxs-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:30px;padding:0 12px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--surface);color:var(--ink);font:500 12px/1.45 var(--font-sans);cursor:pointer;transition:background-color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease)}.pxs-btn:hover:not(:disabled){background:var(--surface-hover);border-color:var(--line-strong)}.pxs-btn-primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600}.pxs-btn-primary:hover:not(:disabled){background:var(--accent-hover);border-color:var(--accent-hover)}.pxs-btn-outline{background:var(--accent-soft);border-color:var(--accent-ring);color:var(--accent)}.pxs-btn-ghost{background:transparent;border-color:transparent;color:var(--ink-2)}.pxs-btn:disabled,.pxs-pill:disabled{opacity:.42;cursor:not-allowed}.pxs-popover{background:var(--shell);color:var(--ink);border-radius:var(--r-lg);box-shadow:var(--shadow-pop);border:1px solid var(--line-strong)}.pxs-code-block{background:var(--canvas);color:var(--ink);border:1px solid var(--line);border-radius:var(--r-md);padding:12px;font:400 11.5px/1.55 var(--font-mono);font-variant-numeric:tabular-nums;white-space:pre-wrap;word-break:break-word;overflow-x:auto}.pxs-refine-input{height:30px;padding:0 8px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--shell);color:var(--ink);font:400 12px/1.45 var(--font-sans)}.pxs-refine-input::placeholder{color:var(--ink-3)}.pxs-conflict-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;background:var(--danger-soft);border-top:1px solid var(--danger);color:var(--ink);font:400 12px/1.45 var(--font-sans)}.pxs-toast{position:fixed;bottom:16px;left:50%;transform:translate(-50%);background:var(--ink);color:var(--canvas);border-radius:var(--r-pill);padding:8px 12px;box-shadow:var(--shadow-toast);pointer-events:none;font:500 12px/1.45 var(--font-sans);transition:opacity var(--dur-toast) var(--ease),transform var(--dur-toast) var(--ease)}.pxs-float-capsule{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 8px;border-radius:var(--r-pill);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink);font:400 11px/1.45 var(--font-sans)}.pxs-appearance-panel{position:absolute;top:12px;left:12px;z-index:5;display:flex;flex-direction:column;gap:8px;width:204px;padding:8px;border-radius:var(--r-md);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.pxs-appearance-panel.is-collapsed{width:auto;padding:0;border:0;background:transparent;backdrop-filter:none}.pxs-rail{flex:0 0 40px;width:40px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 0;background:var(--shell);border-left:1px solid var(--line);z-index:7}.pxs-rail-btn{position:relative;width:30px;height:30px;padding:0;border:1px solid transparent;border-radius:var(--r-sm);background:transparent;color:var(--ink-2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.pxs-rail-btn:hover:not(:disabled){background:var(--surface);color:var(--ink)}.pxs-rail-btn[aria-pressed=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.pxs-rail-btn:disabled{opacity:.42;cursor:not-allowed}.pxs-rail-dot{position:absolute;top:4px;right:4px;width:5px;height:5px;border-radius:50%;background:var(--accent);pointer-events:none}.pxs-drawer{flex:0 0 248px;width:248px;min-height:0;display:flex;flex-direction:column;background:var(--shell);color:var(--ink);border-left:1px solid var(--line);z-index:6}.pxs-drawer.is-floating{position:absolute;top:0;right:40px;bottom:0;width:252px;box-shadow:var(--shadow-pop);z-index:12}.pxs-drawer-head{flex:0 0 40px;height:40px;padding:0 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--line)}.pxs-drawer-title{font:600 12px/1.3 var(--font-sans);color:var(--ink)}.pxs-drawer-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:12px}.pxs-drawer-foot{flex:0 0 auto;padding:8px 12px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:8px}.pxs-drawer-sec{padding:8px;border-radius:var(--r-sm);background:var(--surface);border:1px solid var(--line);display:flex;flex-direction:column;gap:8px}.pxs-drawer-sec-title{font:600 11px/1.3 var(--font-sans);color:var(--ink-2)}.pxs-scrub-bar{position:relative;flex:1 1 auto;height:20px;display:flex;align-items:center;cursor:pointer;touch-action:none}.pxs-scrub-track{position:relative;width:100%;height:4px;border-radius:var(--r-pill);background:var(--line-strong);overflow:hidden}.pxs-scrub-fill{height:100%;background:var(--accent);border-radius:var(--r-pill)}.pxs-scrub-thumb{position:absolute;top:50%;width:10px;height:10px;border-radius:50%;background:var(--accent);border:1px solid var(--shell);transform:translate(-50%,-50%);pointer-events:none}.pxs-seg{display:inline-flex;padding:2px;border-radius:var(--r-sm);background:var(--canvas);border:1px solid var(--line);gap:2px}.pxs-seg button{flex:1 1 0;height:24px;padding:0 8px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink-2);font:500 11px/1.3 var(--font-sans);cursor:pointer;transition:background-color var(--dur-fast) var(--ease),color var(--dur-fast) var(--ease)}.pxs-seg button[aria-pressed=true]{background:var(--accent-soft);color:var(--accent)}.pxs-slider-row{display:flex;align-items:center;gap:4px}.pxs-slider-row input[type=range]{flex:1 1 auto;min-width:0;accent-color:var(--accent)}.pxs-nudge-btn{flex:0 0 24px;width:24px;height:24px;padding:0;border:1px solid var(--line);border-radius:var(--r-xs);background:var(--shell);color:var(--ink);font:500 12px/1 var(--font-mono);cursor:pointer;transition:background-color var(--dur-fast) var(--ease),border-color var(--dur-fast) var(--ease)}.pxs-nudge-btn:hover:not(:disabled){background:var(--surface-hover);border-color:var(--line-strong)}.pxs-json-box{margin:0;padding:8px;border-radius:var(--r-xs);background:var(--canvas);border:1px solid var(--line);color:var(--ink);font:400 10.5px/1.45 var(--font-mono);font-variant-numeric:tabular-nums;white-space:pre-wrap;word-break:break-word;overflow-x:auto;max-height:128px}@media (prefers-reduced-motion: reduce){*,*:before,*:after{transition-duration:.01ms!important;animation-duration:.01ms!important}}</style>\n</head>\n<body>\n<main id="card">\n  <header class="inline-header">\n    <div class="header-left">\n      <strong id="rig-title" class="pxs-truncate" translate="no">PXS Rig</strong>\n      <div id="motion-group" class="motion-wrap" hidden>\n        <button id="action-toggle" type="button" class="pxs-btn action-pill" aria-haspopup="listbox" aria-expanded="false" aria-controls="action-menu">Idle</button>\n        <span id="action-static" class="pxs-pill action-pill action-static" translate="no" hidden></span>\n        <div id="action-menu" class="pxs-popover action-menu" role="listbox" hidden></div>\n      </div>\n      <span id="status" role="status" aria-live="polite"></span>\n    </div>\n    <button id="code-toggle" type="button" class="pxs-btn pxs-btn-ghost code-btn" aria-expanded="false" aria-controls="code-drawer">Get Code</button>\n  </header>\n\n  <div id="stage" class="pxs-stage inline-stage" data-backdrop="darkroom">\n    <div id="stage-rig-wrap" class="pxs-stage-rig-wrap">\n      <canvas id="canvas" class="pxs-canvas" width="192" height="240" aria-label="PXS-Rig character canvas"></canvas>\n      <div class="pxs-ground-line" aria-hidden="true"></div>\n    </div>\n    <button id="backdrop-cycle" type="button" class="bd-cycle" data-material="darkroom" aria-label="Darkroom backdrop" title="Darkroom backdrop">\n      <span id="backdrop-swatch" class="bd-swatch bd-darkroom" aria-hidden="true"></span>\n    </button>\n    <div id="transport-capsule" class="stage-transport" role="group" aria-label="Playback">\n      <button id="play" type="button" class="t-btn" aria-label="Pause">Pause</button>\n      <button id="flip" type="button" class="t-btn" aria-pressed="false" aria-label="Flip horizontal">⇋</button>\n      <button id="dir-cycle" type="button" class="t-btn" translate="no" hidden>S</button>\n    </div>\n    <span id="frame-label" class="frame-badge pxs-mono" translate="no">Frame 1 / 1</span>\n  </div>\n\n  <footer class="inline-footer">\n    <div id="refine-composer" class="pxs-popover refine-composer" hidden>\n      <div id="refine-tags" class="refine-chips" role="group">\n        <button id="refine-tag-silhouette" type="button" class="pxs-pill refine-chip" data-tag="silhouette" aria-pressed="false">Silhouette</button>\n        <button id="refine-tag-motion" type="button" class="pxs-pill refine-chip" data-tag="motion" aria-pressed="false">Motion</button>\n        <button id="refine-tag-colors" type="button" class="pxs-pill refine-chip" data-tag="colors" aria-pressed="false">Colors</button>\n        <button id="refine-tag-outfit" type="button" class="pxs-pill refine-chip" data-tag="outfit" aria-pressed="false">Outfit</button>\n      </div>\n      <div class="refine-input-row">\n        <input id="refine-input" type="text" class="pxs-refine-input" autocomplete="off" placeholder="Describe what to adjust…" />\n        <button id="refine-send" type="button" class="pxs-btn pxs-btn-primary">Send</button>\n        <button id="refine-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button>\n      </div>\n    </div>\n    <button id="use-in-project" type="button" class="pxs-btn pxs-btn-primary">Use in Project</button>\n    <button id="refine-toggle" type="button" class="pxs-btn" aria-expanded="false" aria-controls="refine-composer">Refine…</button>\n    <span id="feedback-status" role="status" aria-live="polite"></span>\n  </footer>\n\n  <div id="overlay-scrim" hidden></div>\n\n  <div id="code-drawer" class="pxs-popover code-drawer" role="dialog" aria-label="Get Code" hidden>\n    <div class="popover-head">\n      <div id="code-tabs" class="code-tabs" role="tablist">\n        <button id="code-tab-html" type="button" class="code-tab" role="tab" data-code-tab="html" aria-selected="true">HTML &lt;pxs-rig&gt;</button>\n        <button id="code-tab-js" type="button" class="code-tab" role="tab" data-code-tab="js" aria-selected="false">JavaScript</button>\n        <button id="code-tab-react" type="button" class="code-tab" role="tab" data-code-tab="react" aria-selected="false">React</button>\n      </div>\n      <button id="code-close" type="button" class="pxs-btn pxs-btn-ghost popover-close" aria-label="Close">×</button>\n    </div>\n    <div class="code-meta"><span id="code-path" class="pxs-truncate" translate="no"></span></div>\n    <div class="code-body"><code id="code-snippet" class="pxs-code-block" translate="no"></code></div>\n    <div class="code-foot">\n      <span id="code-status" role="status" aria-live="polite"></span>\n      <button id="code-copy" type="button" class="pxs-btn" style="height:26px;padding:0 8px">Copy</button>\n    </div>\n  </div>\n</main>\n<script>var PXSStudioUI=(()=>{var Q=Object.defineProperty;var yt=Object.getOwnPropertyDescriptor;var xt=Object.getOwnPropertyNames;var vt=Object.prototype.hasOwnProperty;var wt=(t,e,n)=>e in t?Q(t,e,{enumerable:!0,configurable:!0,writable:!0,value:n}):t[e]=n;var kt=(t,e)=>{for(var n in e)Q(t,n,{get:e[n],enumerable:!0})},St=(t,e,n,r)=>{if(e&&typeof e=="object"||typeof e=="function")for(let i of xt(e))!vt.call(t,i)&&i!==n&&Q(t,i,{get:()=>e[i],enumerable:!(r=yt(e,i))||r.enumerable});return t};var Ct=t=>St(Q({},"__esModule",{value:!0}),t);var d=(t,e,n)=>wt(t,typeof e!="symbol"?e+"":e,n);var nn={};kt(nn,{MAX_ZOOM:()=>Te,RigPlayer:()=>ae,actionDisplayName:()=>X,applyStageToElement:()=>it,buildMotionModel:()=>st,buildRigSourceRef:()=>Me,buildUserMessagePayload:()=>Z,canSendChatMessage:()=>Ke,clampZoom:()=>Pe,computeShoeSoleBaseline:()=>rt,computeViewport:()=>q,createBridge:()=>Ye,createCodeDrawer:()=>ct,createI18n:()=>et,createRefineComposer:()=>ft,createStageModel:()=>nt,defaultStageMaterial:()=>le,directionMirrorSource:()=>ye,isBuiltinRigSource:()=>Le,resolveLocale:()=>se,resolveShortcutAction:()=>pt,rigDisplayTitle:()=>Qe,sanitizeIdentifier:()=>S,translate:()=>L});var Ae=["S","SE","E","NE","N","NW","W","SW"],N="original",Te=6;var H=4096,P=16*1024*1024,ne=4096,ee=4096,It={charcoal:"#1c1f26",umber:"#3b2616",chalk:"#f1efe9"};function Pe(t,e=1,n=6){let r=Number(t);return Number.isFinite(r)?Math.max(e,Math.min(n,Math.round(r))):e}function pe(t,e){return!t||t==="none"?null:t==="auto"?e==="paper"?"#231a10":"#090b10":It[t]??null}function W(t,e,n,r){let i=typeof t=="number"&&Number.isFinite(t)&&t>0?Math.floor(t):e;if(i>r)throw new Error(`${n} ${i} exceeds the ${r} pixel limit`);return i}function Ee(t,e,n,r){let i=typeof e.height=="number"&&Number.isFinite(e.height)&&e.height>0&&e.height<=H?Math.floor(e.height):n,a=W(t,i,`${r} cell`,H),o=W(e.width,a,`${r} strip width`,P),s=W(e.height,a,`${r} strip height`,H);if(o*s>P)throw new Error(`${r} strip dimensions ${o}x${s} exceed the ${P} pixel limit`);let c=Math.max(1,Math.floor(o/a));if(c>ne)throw new Error(`${r} frame count ${c} exceeds the ${ne} frame limit`);return{cell:a,stripWidth:o,stripHeight:s,frameCount:c}}function Rt(t){let e=atob(String(t||"")),n=new Uint8Array(e.length);for(let r=0;r<e.length;r++)n[r]=e.charCodeAt(r);return n}function be(t,e){let n=typeof t.codec=="string"&&t.codec.length>0?t.codec:"raw-b64/1",r=Rt(typeof t.indices=="string"?t.indices:"");if(n==="raw-b64/1"){if(typeof e=="number"&&r.length!==e)throw new Error("raw-b64/1 length mismatch");if(r.length>P)throw new Error(`decoded sprite length ${r.length} exceeds the ${P} pixel limit`);return r}if(n!=="rle-b64/1")throw new Error("Unsupported indices codec: "+String(n));if(r.length%2!==0)throw new Error("rle-b64/1 truncated run/value pair");let i;if(typeof e=="number"){if(!Number.isInteger(e)||e<0||e>P)throw new Error(`declared sprite length ${e} exceeds the ${P} pixel limit`);i=e}else if(i=Ot(r),i>P)throw new Error(`RLE decoded length ${i} exceeds the ${P} pixel limit`);let a=new Uint8Array(i),o=0;for(let s=0;s<r.length;s+=2){let c=r[s],l=r[s+1];if(c===0)throw new Error("rle-b64/1 invalid zero run");if(o+c>i)throw new Error("rle-b64/1 overrun");a.fill(l,o,o+c),o+=c}if(o!==i)throw new Error("rle-b64/1 decoded length mismatch");return a}function Ot(t){let e=0;for(let n=0;n<t.length;n+=2)e+=t[n];return e}var he={W:"E",SW:"SE",NW:"NE"};function $(t){return!!(t&&t.strip&&typeof t.strip.indices=="string")}function ye(t,e){if(!t||!t.directions||typeof t.directions!="object"||!e||Object.prototype.hasOwnProperty.call(t.directions,e)&&$(t.directions[e]))return null;let n=Object.prototype.hasOwnProperty.call(he,e)?he[e]:"";return n&&Object.prototype.hasOwnProperty.call(t.directions,n)&&$(t.directions[n])?n:null}function me(t){if(!t||!t.directions||typeof t.directions!="object")return[];let e=Object.keys(t.directions).filter(r=>$(t.directions[r]));for(let[r,i]of Object.entries(he))!e.includes(r)&&Object.prototype.hasOwnProperty.call(t.directions,i)&&$(t.directions[i])&&e.push(r);let n=Ae.filter(r=>e.includes(r));for(let r of e)n.includes(r)||n.push(r);return n}function Y(t){return t&&t.actions&&typeof t.actions=="object"?Object.keys(t.actions):[]}function xe(t,e,n){let r=Y(t);if(r.length===0)return null;let i=e&&r.includes(e)?e:r.includes("idle")?"idle":r[0],a=t.actions[i];if(!a||typeof a!="object")return null;if(a.strip&&typeof a.strip.indices=="string")return{action:a,actionName:i,directionKey:null,mirrored:!1,mirrorSource:null,entry:a,strip:a.strip,outfitSource:a.outfits&&typeof a.outfits=="object"?a.outfits:{}};if(a.directions&&typeof a.directions=="object"){let o=Object.keys(a.directions);if(o.length===0)return null;if(n){if(Object.prototype.hasOwnProperty.call(a.directions,n)&&$(a.directions[n])){let u=a.directions[n];return{action:a,actionName:i,directionKey:n,mirrored:!1,mirrorSource:null,entry:u,strip:u.strip,outfitSource:u.outfits&&typeof u.outfits=="object"?u.outfits:a.outfits||{}}}let l=ye(a,n);if(l){let u=a.directions[l];if($(u))return{action:a,actionName:i,directionKey:n,mirrored:!0,mirrorSource:l,entry:u,strip:u.strip,outfitSource:u.outfits&&typeof u.outfits=="object"?u.outfits:a.outfits||{}}}}let s=o.includes("S")?"S":o[0],c=[s,...o.filter(l=>l!==s)];for(let l of c){let u=a.directions[l];if($(u))return{action:a,actionName:i,directionKey:l,mirrored:!1,mirrorSource:null,entry:u,strip:u.strip,outfitSource:u.outfits&&typeof u.outfits=="object"?u.outfits:a.outfits||{}}}}return null}function Lt(t,e,n){let r=Object.keys(e.outfitSource||{}),i=typeof n=="string"?n.trim():"",a="";i==="base"||i==="none"?a="":i&&r.includes(i)?a=i:typeof t.defaultOutfit=="string"&&r.includes(t.defaultOutfit)&&(a=t.defaultOutfit);let o=a&&e.outfitSource[a]||null;a&&!o&&(a="");let s=a&&t.outfits?t.outfits[a]:void 0,c=s&&s.composition==="complete"?"complete":"layered";return{id:a,composition:c,set:o}}function _(t,e,n){let r=typeof t=="string"&&t.length>0?t:N,i=e&&e.luts?e.luts[r]:void 0;if(Array.isArray(i))return i;let a=n&&n.luts?n.luts[r]:void 0;return Array.isArray(a)?a:e&&Array.isArray(e.palette)?e.palette:n&&Array.isArray(n.palette)?n.palette:[]}function te(t,e){let n=W(t.width,0,"sprite width",H),r=W(t.height,0,"sprite height",H);if(!n||!r)throw new Error("indexed sprite is missing width or height");if(typeof t.indices!="string")throw new Error("indexed sprite is missing indices");let i=be(t,n*r),a=typeof t.transparentIndex=="number"?t.transparentIndex:e;return{width:n,height:r,indices:i,transparentIndex:a}}function De(t,e,n,r,i){let a=new Uint8Array(r*i);for(let o=0;o<i;o++)for(let s=0;s<r;s++){let c=n+s;a[o*r+s]=c>=0&&c<e?t[o*e+c]??0:0}return a}function He(t,e,n){let r=Array.isArray(t.sockets)&&t.sockets.length>0?t.sockets:Array.isArray(e.sockets)?e.sockets:[];if(r.length===0)return{};let i=r.find(a=>a&&a.frame===n+1)||r.find(a=>a&&a.frame===n)||r[n]||r[0];return i&&i.sockets&&typeof i.sockets=="object"?i.sockets:{}}function Be(t,e){if(!t||typeof t!="object")return[];let n=[];for(let r of Object.keys(t)){let i=t[r];if(!i||!i.sprite||typeof i.sprite.indices!="string")continue;let a=typeof i.id=="string"&&i.id.length>0?i.id:r,o=typeof i.label=="string"&&i.label.trim().length>0?i.label:a,s=typeof i.socket=="string"?i.socket:"";n.push({id:a,label:o,socket:s,kind:e,item:i})}return n}function Ge(t){return Be(t?.weapons,"weapon")}function re(t,e,n,r,i){let a=Be(n,r);if(a.length===0)return null;if(typeof i=="string"&&i.length>0){let o=a.find(s=>s.id===i||s.item===n?.[i]);if(o)return o}if(r==="weapon"){let o=typeof e.weaponSocket=="string"?e.weaponSocket:null;if(o){let l=a.find(u=>u.socket===o);if(l)return l}let s=t.slotSchema,c=s&&typeof s.primaryWeaponSlot=="string"?s.primaryWeaponSlot:null;if(c){let l=a.find(u=>u.socket===c);if(l)return l}}return a[0]}var _e=t=>{let e=t?.slotOverrides;return e&&typeof e=="object"&&e.schemaVersion==="pxs-slot-overrides/1"?e:null},K=t=>typeof t=="number"&&Number.isFinite(t)?t:0,ie=t=>t==="back"||t==="front"?t:void 0;function ge(t,e){if(!t)return{dx:0,dy:0};let n=e.kind==="hat"?"headgear":e.socket==="hand_R"?"hand_R":e.socket||"weapon",r=t.slots?.[n]?.all??(e.kind==="weapon"&&n==="hand_R"?t.slots?.weapon?.all:void 0),i=t.items?.[e.id]?.all;return{dx:K(r?.offset?.x)+K(i?.offset?.x),dy:K(r?.offset?.y)+K(i?.offset?.y),ax:typeof i?.anchor?.x=="number"?i.anchor.x:typeof r?.anchor?.x=="number"?r.anchor.x:void 0,ay:typeof i?.anchor?.y=="number"?i.anchor.y:typeof r?.anchor?.y=="number"?r.anchor.y:void 0,layer:ie(i?.layer)??ie(r?.layer)}}function Mt(t,e,n,r,i,a){let o=t.sprite;if(!o||typeof o.indices!="string")return null;let s=typeof t.socket=="string"?t.socket:"",c=s?e[s]:void 0;if(!c)return null;let l=te(o,typeof o.transparentIndex=="number"?o.transparentIndex:-1),u=a?.ax??(t.anchor&&typeof t.anchor.x=="number"?t.anchor.x:0),f=a?.ay??(t.anchor&&typeof t.anchor.y=="number"?t.anchor.y:0),p=(t.offset&&typeof t.offset.x=="number"?t.offset.x:0)+(a?.dx??0),h=(t.offset&&typeof t.offset.y=="number"?t.offset.y:0)+(a?.dy??0),m=K(i?.dx),x=K(i?.dy),b=ie(i?.layer)??a?.layer??c.layer??(t.mount==="headwear"?"front":"back");return{kind:"gear",width:l.width,height:l.height,indices:l.indices,palette:_(n,o,r),transparentIndex:l.transparentIndex,x:Math.round(c.x+p+m-u),y:Math.round(c.y+h+x-f),z:b}}function Nt(t,e,n,r){if(typeof t=="string"){if(t==="origin"||t==="center")return{x:n/2,y:r/2};if(t==="head_top")return e.head_top?{x:e.head_top.x,y:e.head_top.y}:{x:n/2,y:r*.22};if(t==="feet")return e.feet?{x:e.feet.x,y:e.feet.y}:{x:n/2,y:r*.88};let i=e[t];if(i)return{x:i.x,y:i.y};if(t==="weapon_tip"){let a=e.hand_main||e.main_hand||e.weapon||e.back;return a?{x:a.x,y:a.y}:{x:n*.65,y:r*.52}}return null}if(t&&typeof t=="object"){let i=t;return{x:typeof i.x=="number"?i.x:n/2,y:typeof i.y=="number"?i.y:r/2}}return{x:n/2,y:r/2}}function We(t,e,n,r,i,a,o,s){if(!t||!t.assets)return null;let c=t.assets[e.vfxId],l=c&&c.strip;if(!c||!l||typeof l.indices!="string")return null;let{cell:u,stripWidth:f,stripHeight:p,frameCount:h}=Ee(c.cell,l,32,"VFX"),m=typeof e.triggerFrame=="number"?e.triggerFrame:0,x=typeof s=="number"&&Number.isFinite(s)?Math.floor(s)-m:n-m,b=c.loop!==!1?(x%h+h)%h:Math.max(0,Math.min(h-1,x)),E=Nt(e.anchor,r,a,o);if(!E)return null;let I=e.offset&&typeof e.offset.x=="number"?e.offset.x:0,F=e.offset&&typeof e.offset.y=="number"?e.offset.y:0,A=be(l,f*p);return{kind:"vfx",width:u,height:p,indices:De(A,f,b*u,u,p),palette:_(i,l,null),transparentIndex:typeof l.transparentIndex=="number"?l.transparentIndex:-1,x:Math.round(E.x-u/2+I),y:Math.round(E.y-p/2+F),z:e.layer==="front"?"front":"back"}}function Ft(t,e,n,r,i,a,o,s,c,l){if(!t||!t.assets)return[];let u=[];for(let f of Dt(e,n,c,s)){if(l&&f.vfxId===l)continue;let p=We(t,f,n,r,i,a,o);p&&u.push(p)}return u}function oe(t,e={}){let n=xe(t,e.actionName,e.directionName);if(!n)throw new Error(\'Action "\'+(e.actionName||"idle")+\'" has no decodable strip\');let r=n.action,i=n.strip,a=typeof e.lutName=="string"&&e.lutName.length>0?e.lutName:N,o=Lt(t,n,e.outfitName),{cell:s,stripWidth:c,stripHeight:l,frameCount:u}=Ee(t.cell,i,64,"rig"),f=Object.keys(n.outfitSource||{}),p=typeof r.frameDurationMs=="number"&&r.frameDurationMs>0?r.frameDurationMs:180,h=r.loop!==!1,m=_e(t),x=e.showWeapon===!0?re(t,r,t.weapons,"weapon",e.weaponId):null,b=e.showHeadgear===!0?re(t,r,t.hats,"hat",e.hatId):null,E=e.showVfx===!0&&!!e.vfxBank,I=e.vfxOverlay&&e.vfxOverlay.vfxId&&e.vfxBank?e.vfxOverlay:null,F=e.hairVisibility||null,A=(k,C,O)=>{let R=He(n.entry,r,k),T=[],M=[];if(E)for(let y of Ft(e.vfxBank,r,k,R,a,C,O,n.actionName,m,I?.vfxId))(y.z==="front"?M:T).push(y);if(I){let y=We(e.vfxBank,{vfxId:I.vfxId,layer:I.layer==="back"?"back":"front",triggerFrame:typeof I.triggerFrame=="number"?I.triggerFrame:0,anchor:I.socket||"center",offset:{x:I.dx??0,y:I.dy??0}},k,R,a,C,O,e.vfxOverlayFrame);y&&(y.z==="front"?M:T).push(y)}for(let y of[x,b]){if(!y)continue;let w=e.gearTweaks?e.gearTweaks[y.id]:null,g=Mt(y.item,R,a,i,w,ge(m,y));g&&(g.z==="front"?M:T).push(g)}return{back:T,front:M}};if(o.id&&o.composition==="complete"&&o.set&&Array.isArray(o.set.frames)&&o.set.frames.length>0){if(o.set.frames.length>ne)throw new Error(`rig frame count ${o.set.frames.length} exceeds the ${ne} frame limit`);let k=_(a,o.set,i),C=[],O=s,R=l,T=typeof o.set.transparentIndex=="number"?o.set.transparentIndex:-1,M=0;for(let y of o.set.frames){if(!y||typeof y.indices!="string")continue;let w=te(y,T);O=w.width,R=w.height;let g=A(M,w.width,w.height);C.push({width:w.width,height:w.height,layers:[...g.back,{kind:"outfit",width:w.width,height:w.height,indices:w.indices,palette:k,transparentIndex:w.transparentIndex},...g.front]}),M++}if(C.length>0)return{actionName:n.actionName,directionKey:n.directionKey,directionMirrored:n.mirrored,outfit:o.id,composition:"complete",lut:a,frameCount:C.length,frameDuration:p,loop:h,frameW:O,frameH:R,source:"outfit",outfitIds:f,frames:C}}let J=be(i,c*l),V=_(a,i,null),j=typeof i.transparentIndex=="number"?i.transparentIndex:-1,D=o.set,ht=D?_(a,D,i):[],B=n.entry.hairLayers,mt=B?_(a,B,i):[],Fe=B&&Array.isArray(B.frames)?B.frames:[],ce=D&&Array.isArray(D.frames)?D.frames:[],gt=typeof B?.transparentIndex=="number"?B.transparentIndex:-1,bt=typeof D?.transparentIndex=="number"?D.transparentIndex:-1,ue=[],de=s,fe=l;for(let k=0;k<u;k++){let C=[],O=s,R=l,T=A(k,s,l),M=(g,U)=>{g>O&&(O=g),U>R&&(R=U)},y=Fe[k]||Fe.find(g=>g&&g.frame===k+1),w=(g,U)=>{if(!U||typeof U.indices!="string"||F&&F[g]===!1)return;let z=te(U,gt);C.push({kind:g,width:z.width,height:z.height,indices:z.indices,palette:mt,transparentIndex:z.transparentIndex}),M(z.width,z.height)};for(let g of T.back)C.push(g);if(y&&w("hair_back",y.hair_back),C.push({kind:"base",width:s,height:l,indices:De(J,c,k*s,s,l),palette:V,transparentIndex:j}),o.id&&D&&ce[k]&&typeof ce[k].indices=="string"){let g=te(ce[k],bt);C.push({kind:"outfit",width:g.width,height:g.height,indices:g.indices,palette:ht,transparentIndex:g.transparentIndex}),M(g.width,g.height)}y&&(w("hair_bangs",y.hair_bangs),w("hair_top",y.hair_top));for(let g of T.front)C.push(g);O>de&&(de=O),R>fe&&(fe=R),ue.push({width:O,height:R,layers:C})}return{actionName:n.actionName,directionKey:n.directionKey,directionMirrored:n.mirrored,outfit:o.id,composition:"layered",lut:a,frameCount:ue.length,frameDuration:p,loop:h,frameW:de,frameH:fe,source:o.id?"composite":"base",outfitIds:f,frames:ue}}function $e(t){return(e,n)=>{let r=t||(typeof document<"u"?document:void 0);if(!r)throw new Error("document is unavailable for canvas creation");let i=r.createElement("canvas");return i.width=e,i.height=n,i}}function At(t,e){return t.frames.map(n=>{W(n.width,0,"frame width",H),W(n.height,0,"frame height",H);let r=e(n.width,n.height);r.width=n.width,r.height=n.height;let i=r.getContext("2d");if(!i)throw new Error("2D canvas context is unavailable");let a=new Uint8ClampedArray(n.width*n.height*4);for(let s of n.layers){let{indices:c,width:l,height:u,palette:f,transparentIndex:p}=s,h=typeof s.x=="number"?Math.round(s.x):0,m=typeof s.y=="number"?Math.round(s.y):0,x=Math.max(0,-m),b=Math.min(u,n.height-m),E=Math.max(0,-h),I=Math.min(l,n.width-h);for(let F=x;F<b;F++)for(let A=E;A<I;A++){let J=c[F*l+A];if(J===p||J>=f.length)continue;let V=f[J];if(!V)continue;let j=((F+m)*n.width+(A+h))*4;a[j]=V[0],a[j+1]=V[1],a[j+2]=V[2],a[j+3]=255}}let o=i.createImageData(n.width,n.height);return o.data.set(a),i.putImageData(o,0,0),r})}function Ve(t){let e=t.startsWith("#")?t.slice(1):t;return e.length<6?[9,11,16]:[parseInt(e.slice(0,2),16)||0,parseInt(e.slice(2,4),16)||0,parseInt(e.slice(4,6),16)||0]}function je(t,e,n){let r=t.getContext("2d");if(!r||typeof r.getImageData!="function")return t;let i=t.width,a=t.height,o=r.getImageData(0,0,i,a).data,s=n(i,a);s.width=i,s.height=a;let c=s.getContext("2d");if(!c)return t;let l=c.createImageData(i,a),u=l.data,[f,p,h]=Ve(e);for(let m=0;m<a;m++)for(let x=0;x<i;x++){let b=(m*i+x)*4;o[b+3]>0?(u[b]=o[b],u[b+1]=o[b+1],u[b+2]=o[b+2],u[b+3]=o[b+3]):(x>0&&o[b-4+3]>0||x<i-1&&o[b+4+3]>0||m>0&&o[b-i*4+3]>0||m<a-1&&o[b+i*4+3]>0)&&(u[b]=f,u[b+1]=p,u[b+2]=h,u[b+3]=255)}return c.putImageData(l,0,0),s}function Tt(t,e,n){let r=t.getContext("2d");if(!r||typeof r.getImageData!="function")return t;let i=t.width,a=t.height,o=r.getImageData(0,0,i,a).data,s=n(i,a);s.width=i,s.height=a;let c=s.getContext("2d");if(!c)return t;let l=c.createImageData(i,a),u=l.data,[f,p,h]=Ve(e);for(let m=0;m<o.length;m+=4)o[m+3]>0&&(u[m]=f,u[m+1]=p,u[m+2]=h,u[m+3]=o[m+3]);return c.putImageData(l,0,0),s}function Pt(t,e={}){let n=xe(t,e.actionName,e.directionName);if(!n)return[];let r=He(n.entry,n.action,e.frameIndex??0),i=_e(t),a=new Map;if(e.showWeapon){let s=re(t,n.action,t.weapons,"weapon",e.weaponId);s&&s.socket&&a.set(s.socket,{gearId:s.id,ov:ge(i,s),tweak:e.gearTweaks?.[s.id]})}if(e.showHeadgear){let s=re(t,n.action,t.hats,"hat",e.hatId);s&&s.socket&&a.set(s.socket,{gearId:s.id,ov:ge(i,s),tweak:e.gearTweaks?.[s.id]})}let o=[];for(let s of Object.keys(r)){let c=r[s];if(!c)continue;let l=a.get(s),u=(l?.ov.dx??0)+(l?.tweak?.dx??0),f=(l?.ov.dy??0)+(l?.tweak?.dy??0);o.push({id:s,label:s,x:c.x+u,y:c.y+f,layer:ie(l?.tweak?.layer)??l?.ov.layer??(c.layer==="back"?"back":"front"),isGear:!!l})}return o}function Ue(t,e={}){if(t.length===0)throw new Error("No frames available to export");let n=Math.max(1,Math.min(4,Math.round(e.scale??1))),r=e.createCanvas||$e(),i=e.outlineHex?t.map(l=>je(l,e.outlineHex,r)):t,a=Math.max(...i.map(l=>l.width)),o=Math.max(...i.map(l=>l.height)),s=r(a*i.length*n,o*n);s.width=a*i.length*n,s.height=o*n;let c=s.getContext("2d");if(!c)throw new Error("2D canvas context is unavailable");c.imageSmoothingEnabled=!1,c.clearRect(0,0,s.width,s.height);for(let l=0;l<i.length;l++){let u=i[l],f=l*a*n;e.flipped&&typeof c.save=="function"&&typeof c.translate=="function"&&typeof c.scale=="function"&&typeof c.restore=="function"?(c.save(),c.translate(f+a*n,0),c.scale(-1,1),c.drawImage(u,0,0,u.width*n,u.height*n),c.restore()):c.drawImage(u,f,0,u.width*n,u.height*n)}return s}function Et(t,e={}){let n=Ue(t,e);if(typeof n.toDataURL!="function")throw new Error("Canvas toDataURL is unavailable");return n.toDataURL("image/png")}function Dt(t,e,n,r){let i=n?.vfx;return(r&&i&&Object.hasOwn(i,r)&&Array.isArray(i[r])?i[r]:t&&t.taxonomy&&Array.isArray(t.taxonomy.vfxRefs)?t.taxonomy.vfxRefs:[]).filter(o=>!(!o||typeof o.vfxId!="string"||typeof o.triggerFrame=="number"&&e<o.triggerFrame||typeof o.endFrame=="number"&&e>o.endFrame))}function G(t){return String(t).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}function ze(t){let e=String(t.id??"rig"),n=t.src||`/api/rigs/${encodeURIComponent(e)}`,r=`pxs-rig-${e.replace(/[^a-zA-Z0-9_-]/g,"_")}`,i=Number.isFinite(Number(t.scale))&&Number(t.scale)>0?Number(t.scale):4,a=String(t.action??"idle"),o=String(t.direction??"S"),s=String(t.palette??N),c=String(t.outfit??"none"),l=[`id="${G(r)}"`,`src="${G(n)}"`,`action="${G(a)}"`,`direction="${G(o)}"`,`palette="${G(s)}"`,`outfit="${G(c)}"`,`scale="${G(i)}"`].join(" "),u=[`action: ${JSON.stringify(a)}`,`direction: ${JSON.stringify(o)}`,`palette: ${JSON.stringify(s)}`,`outfit: ${JSON.stringify(c)}`,`scale: ${i}`].join(", "),f=["import { loadRig, mountRig } from \'pxs-gen\';",`const bundle = await loadRig(${JSON.stringify(n)});`,"const canvas = document.createElement(\'canvas\');",`canvas.id = ${JSON.stringify(`${r}-canvas`)};`,"document.body.append(canvas);",`mountRig(canvas, bundle, { ${u} });`].join(`\n`);return{html:`<pxs-rig ${l}></pxs-rig>`,js:f}}function Ht(t,e,n,r){if(n<=0)return 0;let i=Math.max(1,e),a=Math.floor(t/i);return r?(a%n+n)%n:Math.max(0,Math.min(a,n-1))}function Bt(t,e,n,r,i,a){if(!a||r<=0)return{elapsed:t,playing:a};let o=t+e,s=a;if(!i){let c=Math.max(0,r-1)*n;o>=c+n&&(o=c,s=!1)}return{elapsed:o,playing:s}}function q(t){let e=t.viewport&&typeof t.viewport=="object"?t.viewport:{},n=typeof t.cell=="number"&&Number.isFinite(t.cell)&&t.cell>0?Math.min(H,Math.floor(t.cell)):64,r=typeof e.width=="number"&&Number.isFinite(e.width)&&e.width>0?e.width:n,i=typeof e.height=="number"&&Number.isFinite(e.height)&&e.height>0?e.height:r,a=Math.min(ee,r),o=Math.min(ee,i),s=typeof e.baseOffsetY=="number"&&Number.isFinite(e.baseOffsetY)?e.baseOffsetY:0,c=Math.max(-ee,Math.min(ee,s));return{viewportW:a,viewportH:o,offsetY:c}}function Gt(t,e,n=240,r=6){return Math.max(1,Math.min(r,Math.floor(n/Math.max(1,t,e))))}function _t(t,e,n,r,i,a){let o=Math.max(.1,r);return{viewportW:t,viewportH:e,offsetY:n,scale:o,canvasW:Math.max(1,Math.round(t*o)),canvasH:Math.max(1,Math.round(e*o)),frameW:i,frameH:a,drawX:Math.max(0,Math.round((t-i)/2*o)),drawY:Math.round(n*o),drawW:Math.max(1,Math.round(i*o)),drawH:Math.max(1,Math.round(a*o))}}var ae=class{constructor(e,n={}){d(this,"canvas");d(this,"ctx");d(this,"createCanvas");d(this,"maxScale");d(this,"minScale");d(this,"onFrame");d(this,"rig",null);d(this,"actionName",null);d(this,"directionKey",null);d(this,"requestedOutfit","");d(this,"lut",N);d(this,"scale",1);d(this,"playing",!0);d(this,"flipped",!1);d(this,"directionMirrored",!1);d(this,"playbackSpeed",1);d(this,"forceLoop",!1);d(this,"showWeapon",!1);d(this,"showHeadgear",!1);d(this,"showVfx",!1);d(this,"weaponId",null);d(this,"hatId",null);d(this,"onionSkin",!1);d(this,"onionPrevColor","#38bdf8");d(this,"onionNextColor","#f59e0b");d(this,"outlinePreset","none");d(this,"outlineBackdrop","darkroom");d(this,"gearTweaks",{});d(this,"comparingOriginal",!1);d(this,"hairVisibility",{});d(this,"vfxOverlay",null);d(this,"vfxOverlayFrame",null);d(this,"vfxBank",null);d(this,"elapsed",0);d(this,"lastTs",0);d(this,"raf",0);d(this,"plan",null);d(this,"frames",[]);d(this,"frameDuration",180);d(this,"loop",!0);d(this,"frameW",0);d(this,"frameH",0);d(this,"viewportW",64);d(this,"viewportH",64);d(this,"offsetY",0);d(this,"cache",new Map);d(this,"postCache",new Map);this.canvas=e;let r=e.getContext("2d");if(!r)throw new Error("2D canvas context is unavailable");this.ctx=r,this.createCanvas=n.createCanvas||$e(n.document),this.maxScale=typeof n.maxScale=="number"&&n.maxScale>0?n.maxScale:6,this.minScale=typeof n.minScale=="number"&&n.minScale>0?n.minScale:1,this.scale=typeof n.scale=="number"&&n.scale>0?n.scale:1,this.vfxBank=n.vfxBank??null,this.onFrame=n.onFrame}get effectiveFlipped(){return this.directionMirrored!==this.flipped}setRig(e,n={}){let r=Y(e);if(r.length===0)throw new Error("rig has no actions");this.stop(),this.rig=e,this.cache.clear(),this.postCache.clear(),this.weaponId=null,this.hatId=null,this.gearTweaks={},this.comparingOriginal=!1,this.hairVisibility={},this.vfxOverlay=null,this.vfxOverlayFrame=null;let i=n.actionName&&r.includes(n.actionName)?n.actionName:r.includes("idle")?"idle":r[0],a=q(e);this.viewportW=a.viewportW,this.viewportH=a.viewportH,this.offsetY=a.offsetY,this.lut=n.lutName||N,this.requestedOutfit=n.outfitName||"",this.actionName=i,this.directionKey=this.pickDirection(i,n.directionName||null),this.directionMirrored=!1,n.keepScale||(this.scale=Math.max(this.minScale,Math.min(this.maxScale,Gt(this.viewportW,this.viewportH,240,this.maxScale)))),this.elapsed=0,this.lastTs=0,this.playing=!0,this.applyFrames(),this.draw()}pickDirection(e,n){let r=this.rig&&this.rig.actions?this.rig.actions[e]:void 0,i=me(r);return i.length===0?null:n&&i.includes(n)?n:i.includes("S")?"S":i[0]}actions(){return Y(this.rig)}directions(){let e=this.rig&&this.rig.actions&&this.actionName?this.rig.actions[this.actionName]:void 0;return me(e)}outfits(){return this.plan?this.plan.outfitIds.slice():[]}resolvedOutfit(){return this.plan?this.plan.outfit:""}resolvedComposition(){return this.plan?this.plan.composition:"layered"}frameCount(){return this.frames.length}selectAction(e){this.rig&&this.actions().includes(e)&&(this.actionName=e,this.directionKey=this.pickDirection(e,this.directionKey),this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectDirection(e,n){if(!(!this.rig||!this.actionName)&&this.directions().includes(e)){if(this.directionKey=e,n?.preserveElapsed===!0){this.applyFrames();let r=Math.max(1,this.frames.length*this.frameDuration);this.elapsed>=r&&(this.elapsed%=r)}else this.elapsed=0,this.lastTs=0,this.applyFrames();this.draw()}}selectOutfit(e){this.requestedOutfit=e||"",this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}selectLut(e){this.lut=e||N,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}setScale(e){let n=Number(e);!Number.isFinite(n)||n<this.minScale||(this.scale=Math.min(this.maxScale,n),this.draw())}setShowWeapon(e){this.showWeapon=!!e,this.refreshFrames()}setShowHeadgear(e){this.showHeadgear=!!e,this.refreshFrames()}setShowVfx(e){this.showVfx=!!e,this.refreshFrames()}listWeapons(){return Ge(this.rig)}setWeaponId(e){this.weaponId=e&&e.length>0?e:null,this.showWeapon=!!this.weaponId,this.refreshFrames(!0)}setHatId(e){this.hatId=e&&e.length>0?e:null,this.showHeadgear=!!this.hatId,this.refreshFrames(!0)}setPlaybackSpeed(e){let n=Number(e);!Number.isFinite(n)||n<=0||(this.playbackSpeed=Math.max(.1,Math.min(4,n)))}setForceLoop(e){this.forceLoop=!!e}effectiveLoop(){return this.loop||this.forceLoop}setOnionSkin(e){this.onionSkin=!!e,this.draw()}setOnionColors(e,n){e&&(this.onionPrevColor=e),n&&(this.onionNextColor=n),this.postCache.clear(),this.onionSkin&&this.draw()}setOutlinePreset(e,n){this.outlinePreset=e,n&&(this.outlineBackdrop=n),this.postCache.clear(),this.draw()}setOutlineBackdrop(e){this.outlineBackdrop!==e&&(this.outlineBackdrop=e,this.outlinePreset==="auto"&&(this.postCache.clear(),this.draw()))}setGearTweak(e,n){let r=this.gearTweaks[e]||{dx:0,dy:0,layer:null};this.gearTweaks[e]={dx:typeof n.dx=="number"&&Number.isFinite(n.dx)?Math.round(n.dx):r.dx,dy:typeof n.dy=="number"&&Number.isFinite(n.dy)?Math.round(n.dy):r.dy,layer:n.layer!==void 0?n.layer:r.layer},this.refreshFrames(!0)}resetGearTweak(e){delete this.gearTweaks[e],this.refreshFrames(!0)}clearGearTweaks(){this.gearTweaks={},this.refreshFrames(!0)}setComparingOriginal(e){let n=!!e;this.comparingOriginal!==n&&(this.comparingOriginal=n,this.refreshFrames(!0))}setHairLayerVisibility(e,n){this.hairVisibility[e]=!!n,this.refreshFrames(!0)}setVfxOverlay(e){this.vfxOverlay=e&&e.vfxId?{...e}:null,this.refreshFrames(!0)}setVfxOverlayFrame(e){this.vfxOverlayFrame=typeof e=="number"&&Number.isFinite(e)?Math.floor(e):null,this.vfxOverlay&&this.refreshFrames(!0)}getInspectPoints(){return this.rig?Pt(this.rig,{actionName:this.actionName,directionName:this.directionKey,frameIndex:this.currentFrameIndex(),weaponId:this.weaponId,hatId:this.hatId,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,gearTweaks:this.comparingOriginal?null:this.gearTweaks}):[]}exportSpriteStrip(e=1){let n=this.comparingOriginal?null:pe(this.outlinePreset,this.outlineBackdrop);return Ue(this.frames,{scale:e,outlineHex:n,flipped:this.effectiveFlipped,createCanvas:this.createCanvas})}exportSpriteStripDataUrl(e=1){let n=this.comparingOriginal?null:pe(this.outlinePreset,this.outlineBackdrop);return Et(this.frames,{scale:e,outlineHex:n,flipped:this.effectiveFlipped,createCanvas:this.createCanvas})}setFlip(e){this.flipped=!!e,this.draw()}toggleFlip(){return this.flipped=!this.flipped,this.draw(),this.flipped}refreshFrames(e=!1){e||(this.elapsed=0,this.lastTs=0),this.postCache.clear(),this.applyFrames(),this.draw()}currentCacheKey(){let e=this.comparingOriginal?"orig":JSON.stringify(this.gearTweaks),n=JSON.stringify(this.hairVisibility),r=this.vfxOverlay?`${this.vfxOverlay.vfxId}:${this.vfxOverlay.socket||""}:${this.vfxOverlay.layer||""}:${this.vfxOverlay.triggerFrame||0}:${this.vfxOverlay.dx||0}:${this.vfxOverlay.dy||0}:${this.vfxOverlayFrame??""}`:"-";return[this.actionName,this.directionKey||"-",this.lut,this.requestedOutfit||"-",this.showWeapon?`w:${this.weaponId||"*"}`:"-",this.showHeadgear?`h:${this.hatId||"*"}`:"-",this.showVfx?"v":"-",e,n,r].join("|")}applyFrames(){if(!this.rig||!this.actionName)return;let e=this.currentCacheKey(),n=this.cache.get(e);if(!n){this.cache.size>24&&this.cache.clear();let r=oe(this.rig,{actionName:this.actionName,directionName:this.directionKey,outfitName:this.requestedOutfit,lutName:this.lut,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,showVfx:this.showVfx,vfxBank:this.vfxBank,weaponId:this.weaponId,hatId:this.hatId,gearTweaks:this.comparingOriginal?null:this.gearTweaks,hairVisibility:this.hairVisibility,vfxOverlay:this.vfxOverlay,vfxOverlayFrame:this.vfxOverlayFrame}),i=At(r,this.createCanvas);n={plan:r,frames:i},this.cache.set(e,n)}this.plan=n.plan,this.frames=n.frames,this.frameDuration=n.plan.frameDuration,this.loop=n.plan.loop,this.frameW=n.plan.frameW,this.frameH=n.plan.frameH,this.directionMirrored=n.plan.directionMirrored,n.plan.directionKey&&n.plan.directionKey!==this.directionKey&&(this.directionKey=n.plan.directionKey)}currentFrameIndex(){return Ht(this.elapsed,this.frameDuration,this.frames.length,this.effectiveLoop())}postFrame(e,n,r,i){let a=`${e}|${this.currentCacheKey()}|${n}|${i}`,o=this.postCache.get(a);if(o)return o;this.postCache.size>48&&this.postCache.clear();let s=e==="outline"?je(r,i,this.createCanvas):Tt(r,i,this.createCanvas);return this.postCache.set(a,s),s}draw(){if(this.frames.length===0)return;let e=this.frames.length,n=Math.max(0,Math.min(e-1,this.currentFrameIndex())),r=this.frames[n],i=this.comparingOriginal?null:pe(this.outlinePreset,this.outlineBackdrop),a=i?this.postFrame("outline",n,r,i):r,o=_t(this.viewportW,this.viewportH,this.offsetY,this.scale,this.frameW,this.frameH);(this.canvas.width!==o.canvasW||this.canvas.height!==o.canvasH)&&(this.canvas.width=o.canvasW,this.canvas.height=o.canvasH),this.ctx.imageSmoothingEnabled=!1,this.ctx.clearRect(0,0,o.canvasW,o.canvasH);let s=this.effectiveFlipped&&typeof this.ctx.save=="function"&&typeof this.ctx.translate=="function"&&typeof this.ctx.scale=="function"&&typeof this.ctx.restore=="function";s&&(this.ctx.save(),this.ctx.translate(o.canvasW,0),this.ctx.scale(-1,1));let c=typeof this.ctx.globalAlpha=="number";if(this.onionSkin&&e>1){let l=(n-1+e)%e,u=(n+1)%e,f=this.postFrame("prev",l,this.frames[l],this.onionPrevColor),p=this.postFrame("next",u,this.frames[u],this.onionNextColor);c&&(this.ctx.globalAlpha=.34),this.ctx.drawImage(f,o.drawX,o.drawY,o.drawW,o.drawH),c&&(this.ctx.globalAlpha=.28),this.ctx.drawImage(p,o.drawX,o.drawY,o.drawW,o.drawH),c&&(this.ctx.globalAlpha=1)}this.ctx.drawImage(a,o.drawX,o.drawY,o.drawW,o.drawH),s&&this.ctx.restore(),this.onFrame&&this.onFrame(n,e)}play(){if(!this.playing){let e=this.frames.length;!this.effectiveLoop()&&this.elapsed>=this.frameDuration*Math.max(0,e-1)&&(this.elapsed=0),this.lastTs=0}return this.playing=!0,this.startLoop(),!0}pause(){return this.playing=!1,!1}toggle(){return this.playing?this.pause():this.play()}stepFrame(e=1){this.playing=!1;let n=this.frames.length;if(n===0)return;let i=((this.currentFrameIndex()+e)%n+n)%n;this.elapsed=i*this.frameDuration,this.lastTs=0,this.draw()}seekFrame(e,n=!1){n||(this.playing=!1);let r=this.frames.length;if(r===0)return;let i=Math.max(0,Math.min(r-1,Math.floor(e)));this.elapsed=i*this.frameDuration,this.lastTs=0,this.draw()}setFrameIndex(e,n=!1){this.seekFrame(e,n)}startLoop(){this.raf||!this.rig||typeof requestAnimationFrame=="function"&&(this.raf=requestAnimationFrame(e=>this.tick(e)))}tick(e){this.raf=0,this.lastTs===0&&(this.lastTs=e);let n=Math.min(250,Math.max(0,e-this.lastTs));if(this.lastTs=e,this.playing&&this.frames.length>0){let r=this.currentFrameIndex(),i=Bt(this.elapsed,n*this.playbackSpeed,this.frameDuration,this.frames.length,this.effectiveLoop(),this.playing);this.elapsed=i.elapsed,this.playing=i.playing,(this.currentFrameIndex()!==r||!this.playing)&&this.draw()}this.rig&&this.playing&&(this.raf=requestAnimationFrame(r=>this.tick(r)))}stop(){this.raf&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(this.raf),this.raf=0}};function v(t){return t!==null&&typeof t=="object"&&!Array.isArray(t)}var Wt="2026-01-26",ke="ui/message",ve="ui/notifications/host-context-changed",$t="com.google.antigravity/resources";function Z(t){return{role:"user",content:[{type:"text",text:String(t)}]}}function S(t,e=64){let n=String(t??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim();return n.length>e?n.slice(0,Math.max(1,e-3))+"...":n}function Ke(t,e){if(!v(t))return!1;let n=t.message;return v(n)&&e!=="global"}function Vt(t){if(!v(t))return!1;let e=t[$t];return v(e)&&!!e.write}var we=class{constructor(e={}){d(this,"pending",new Map);d(this,"handlers",new Map);d(this,"win");d(this,"postFn");d(this,"timeoutMs");d(this,"setTimer");d(this,"clearTimer");d(this,"seq",0);d(this,"closed",!1);d(this,"hostCapabilities",{});d(this,"hostContext",{});d(this,"hostWritable",!1);d(this,"onMessageBound");this.win=e.window!==void 0?e.window:typeof window<"u"?window:null,this.postFn=e.postMessage,this.timeoutMs=typeof e.timeoutMs=="number"&&e.timeoutMs>0?e.timeoutMs:15e3;let n=typeof setTimeout=="function"?setTimeout:void 0,r=typeof clearTimeout=="function"?clearTimeout:void 0;this.setTimer=e.setTimer||(n?(a,o)=>n(a,o):()=>{});let i=r?a=>r(a):()=>{};this.clearTimer=e.clearTimer||i,this.onMessageBound=a=>this.handleIncoming(a&&a.data),this.win&&typeof this.win.addEventListener=="function"&&this.win.addEventListener("message",this.onMessageBound)}post(e){if(this.postFn){this.postFn(e);return}this.win?.parent&&typeof this.win.parent.postMessage=="function"&&this.win.parent.postMessage(e,"*")}handleIncoming(e){if(!v(e)||e.jsonrpc!=="2.0")return;let n=typeof e.id=="string"||typeof e.id=="number"||e.id===null?e.id:void 0;if(n!=null&&this.pending.has(n)){let r=this.pending.get(n);this.pending.delete(n),r.timer!==void 0&&this.clearTimer(r.timer),v(e.error)?r.reject(new Error(String(e.error.message||"Host error"))):r.resolve(e.result);return}if(typeof e.method=="string"&&e.method.length>0){let r=v(e.params)?e.params:{};e.method===ve&&this.adoptHostContext(r);let i=e.method===ve?{...this.hostContext}:r,a=this.handlers.get(e.method);if(a)for(let s of[...a])s(i);let o=this.handlers.get("*");if(o)for(let s of[...o])s({method:e.method,params:i})}}adoptHostContext(e){this.hostContext={...this.hostContext,...e},typeof e.theme=="string"&&typeof document<"u"&&document.documentElement&&(document.documentElement.dataset.theme=e.theme),this.hostWritable=Vt(this.hostContext)}request(e,n,r){if(this.closed)return Promise.reject(new Error("Bridge is closed"));let i=++this.seq;return new Promise((a,o)=>{let s=typeof r=="number"&&r>0?r:this.timeoutMs,c=this.setTimer(()=>{this.pending.has(i)&&(this.pending.delete(i),o(new Error(`Host request timed out: ${e}`)))},s);this.pending.set(i,{resolve:u=>a(u),reject:o,timer:c});let l={jsonrpc:"2.0",id:i,method:e};n!==void 0&&(l.params=n),this.post(l)})}notify(e,n){if(this.closed)return;let r={jsonrpc:"2.0",method:e};n!==void 0&&(r.params=n),this.post(r)}on(e,n){let r=this.handlers.get(e);return r||(r=new Set,this.handlers.set(e,r)),r.add(n),()=>{r.delete(n)}}onHostContextChanged(e){return this.on(ve,n=>e(n))}async initialize(e,n,r){let i=await this.request("ui/initialize",{protocolVersion:Wt,appInfo:{name:e,version:n},appCapabilities:{availableDisplayModes:r||["inline","fullscreen","pip"]}}),a=v(i)?i:{};return v(a.hostCapabilities)&&(this.hostCapabilities=a.hostCapabilities),v(a.hostContext)&&this.adoptHostContext(a.hostContext),this.notify("ui/notifications/initialized",{}),i}sendMessage(e){return this.request(ke,Z(e))}sendSizeChanged(e,n){this.notify("ui/notifications/size-changed",{width:Math.max(1,Math.ceil(e)||360),height:Math.max(1,Math.ceil(n)||240)})}pendingCount(){return this.pending.size}close(){if(!this.closed){this.closed=!0,this.win&&typeof this.win.removeEventListener=="function"&&this.win.removeEventListener("message",this.onMessageBound);for(let[,e]of this.pending)e.timer!==void 0&&this.clearTimer(e.timer),e.reject(new Error("Bridge closed"));this.pending.clear(),this.handlers.clear()}}};function Ye(t){return new we(t)}var qe="en-US";function se(t,e){let n=e!==void 0?e:typeof navigator<"u"?navigator:void 0,r=[t];n&&(Array.isArray(n.languages)&&n.languages.length>0&&r.push(n.languages[0]),r.push(n.language));for(let i of r){if(typeof i!="string")continue;let a=i.trim();if(a)return/^zh/i.test(a)?"zh-CN":"en-US"}return qe}function Xe(t,e){let n=v(t)?t:{};return se(n.locale,e)}var Ze={useInProject:"Use in Project",refine:"Refine…",getCode:"Get Code",details:"Details",send:"Send",cancel:"Cancel",copy:"Copy",copied:"Copied",close:"Close",play:"Play",pause:"Pause",prevFrame:"Previous frame",nextFrame:"Next frame",flip:"Flip horizontal",zoomOut:"Zoom out",zoomIn:"Zoom in",zoomAuto:"Auto fit",backdrop:"Backdrop",bdDarkroom:"Darkroom backdrop",bdPaper:"Warm paper backdrop",bdAlpha:"Alpha grid backdrop",motion:"Motion",direction:"Direction",dirMirroredFrom:"Mirrored from {dir}",palette:"Palette",outfit:"Outfit",baseOutfit:"Base body",layers:"Layers",weapon:"Weapon",headgear:"Headgear",vfx:"VFX",vfxHintOn:"VFX overlay enabled",vfxHintIdle:"Visible on run, skid, roll, exhaust, attack, cast",fullHeadHint:"Full-head outfit covers standard headgear slot",frameOf:"Frame {i} / {n}",defaultOutfitClean:"Matches saved default outfit",dirtyOutfitLabel:"Unsaved default outfit change",baseBodyCannotSave:"Base body cannot be saved as default",readOnlySaveHint:"Host is read-only — cannot save",timelineLabel:"Frame timeline",frameLabel:"Frame {n}",saveDefaultOutfit:"Save as Default Outfit",saving:"Saving…",savedDefaultOutfit:"Saved as default outfit",saveOverrides:"Save",savedOverrides:"Saved overrides",saveReadOnlyBuiltin:"Built-in demo is read-only",saveConflict:"File changed on disk — reload first",conflictTitle:"File changed on disk since you opened it.",reloadFile:"Reload File",conflictReloaded:"Reloaded latest file from disk",emptyTitle:"No project characters yet",emptyDesc:"Ask the agent to generate a character, or browse a Starter Demo to test playback right away.",emptyCta:"Open Starter Demo",refinePlaceholder:"Describe what to adjust…",chipSilhouette:"Silhouette",chipMotion:"Motion",chipColors:"Colors",chipOutfit:"Outfit",catLocomotion:"Locomotion",catCombat:"Combat",catDefense:"Defense",catReaction:"Reaction",catOther:"Other",palOriginal:"Original",palEmber:"Ember",palFrost:"Frost",palForest:"Forest",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"Relative path from workspace",builtinCodeNote:"Built-in demo (not a workspace file)",specTitle:"Specs",specId:"ID",specPipeline:"Pipeline",pipelineModular:"Zero-AIGC Modular 64×64",pipelineNb3:"PXS-Rig (AIGC-Native / Starter)",specProfile:"Profile",specCell:"Cell",specViewport:"Viewport",specActions:"Actions",specOutfits:"Outfits",specFrameDuration:"Frame Duration",specSchema:"Format",specSize:"File Size",specPath:"Path",shortcutsTitle:"Shortcuts",kbSpace:"Play / Pause",kbArrows:"Step frames",kbFlip:"Flip",kbBg:"Backdrop",kbEsc:"Close panel",kbEnter:"Send note",yourProject:"Your Project",starterDemos:"Starter Demos",refresh:"Refresh list",switchChar:"Switch character",switchAction:"Switch motion",projectRigs:"Project Rigs",library:"Library",open1to1:"Inspect 1:1",openInWorkbench:"Playtest in Workbench",backToHub:"← Global Hub",modularRefBadge:"Zero-AIGC Modular 64",modularGroupLabel:"Zero-AIGC Modular 64×64",hubTitle:"PXS Global Hub",hubSubtitle:"Cross-project shared assets & skills · no workspace needed",hubWorkspace:"Your Project",hubWorkspaceDesc:"Rigs discovered in your active workspace. Click to open in Workbench.",hubWorkspaceBadge:"Workspace",hubTabsLabel:"Studio hub views",hubTabGlobal:"Global Hub",hubTabWorkspace:"Your Project",hubWorkspaceRefresh:"Refresh",hubWorkspaceEmptyTitle:"No project rigs discovered yet",hubWorkspaceEmptyDesc:"Place compiled rig.json or .pxsrig bundles under .pxs-gen/ or public/rigs/, or create one with pxs-create, then refresh.",secPipelines:"Two Creation Pipelines · One PXS-Rig Protocol",secPipelinesDesc:"Both pipelines emit identical .pxsrig bundles for Studio and runtime",secModular:"Zero-AIGC 64×64 Modular Recipes",secModularDesc:"Compiled live · 11 listed → 13 compiled actions · zero AIGC calls",secSkills:"Skills Quick Start",secSkillsDesc:"One-click starter prompts to paste into chat",copyPrompt:"Copy Prompt",secVfx:"Shared VFX Library",secVfxDesc:"19 public pxs-vfx assets · animated grid",vfxFilterAll:"All",vfxFilterLoop:"Loop",vfxFilterOnce:"Once",vfxFilterCombat:"Combat",vfxFilterMove:"Move & Env",secProfiles:"AIGC-Native Starter Templates",secProfilesDesc:"9 built-in specs · grouped by direction · loaded on demand",starterRefBadge:"Starter reference",starterCliLabel:"CLI command",copyCliCmd:"Copy CLI Command",secRef:"Shared Reference",secActions:"Action Categories (14)",secPalettes:"Shared Palettes (4)",vfxLoop:"Loop",vfxOnce:"One-shot",vfxFrames:"{n} frames",vfxDuration:"{ms} ms/frame",vfxCopyId:"Copy VFX ID",vfxCopyBind:"Copy Binding JSON",appearance:"Appearance",appearanceCollapse:"Collapse appearance panel",appearanceExpand:"Expand appearance panel",speed:"Playback speed",loopToggle:"Loop playback",scrubTimeline:"Scrub frame timeline",railVfx:"Shared VFX Library",railTweak:"Socket & Layer Tweak",railOnion:"Onion Skin",railInspect:"Inspect Overlay",railExport:"Export PNG & GIF",vfxDrawerEmpty:"Select a VFX card to overlay it live on the character.",vfxSocket:"Socket",vfxLayer:"Layer",vfxTriggerFrame:"Trigger frame",vfxClear:"Clear Overlay",vfxSendBind:"Send Binding JSON",tweakTargetGear:"Target gear",tweakDragHint:"Drag on canvas or use Arrow keys (±1px / Shift ±5px)",tweakLayer:"Layer",layerBack:"Back",layerFront:"Front",tweakOutline:"1px Outline",outlineNone:"None",outlineAuto:"Auto",outlineCharcoal:"Charcoal",outlineUmber:"Umber",outlineChalk:"Chalk",hairLayersTitle:"Hair Layers",hairLayersEmpty:"No separate hairLayers in this rig.",hairBack:"Back hair",hairBangs:"Bangs",hairTop:"Top hair",tweakCompare:"Hold to Compare",tweakComparing:"Showing original",tweakReset:"Reset",tweakCopyDelta:"Copy Delta JSON",tweakSendDelta:"Send Delta JSON",tweakNoGear:"No equipped gear to tweak on this rig.",exportTitle:"Export PNG & GIF",exportFormat:"Format",exportFmtPng:"PNG Strip",exportFmtGif:"Transparent GIF",exportScale:"Export scale",exportDownload:"Download PNG Strip",exportDownloadGif:"Download GIF",inspectBase:"base y={y}",inspectGridHint:"Pixel grid enabled at ≥4×",kbNudge:"Nudge gear ±1px (Tweak open)",kbNudgeFast:"Nudge gear ±5px",copiedItem:"Copied {item}",sentToChat:"Sent to chat",slotAll:"None"},jt={useInProject:"集成到项目",refine:"微调…",getCode:"获取代码",details:"详情",send:"发送",cancel:"取消",copy:"复制",copied:"已复制",close:"关闭",play:"播放",pause:"暂停",prevFrame:"上一帧",nextFrame:"下一帧",flip:"水平翻转",zoomOut:"缩小",zoomIn:"放大",zoomAuto:"自适应",backdrop:"背景",bdDarkroom:"暗房背景",bdPaper:"暖纸草稿背景",bdAlpha:"透明棋盘格",motion:"动作",direction:"方向",dirMirroredFrom:"镜像自 {dir}",palette:"配色",outfit:"装扮",baseOutfit:"基础素体",layers:"图层",weapon:"武器",headgear:"头饰",vfx:"特效",vfxHintOn:"已开启特效叠加",vfxHintIdle:"在奔跑、急停、翻滚、力竭、攻击、施法动作中生效",fullHeadHint:"当前为全头盔装扮，会覆盖常规头饰槽位",frameOf:"帧 {i} / {n}",defaultOutfitClean:"当前与默认装扮一致",dirtyOutfitLabel:"默认装扮尚未保存",baseBodyCannotSave:"基础素体不可设为默认装扮",readOnlySaveHint:"宿主为只读，无法保存",timelineLabel:"帧时间轴",frameLabel:"第 {n} 帧",saveDefaultOutfit:"设为默认装扮",saving:"保存中…",savedDefaultOutfit:"已设为默认装扮",saveOverrides:"保存",savedOverrides:"已保存配置",saveReadOnlyBuiltin:"内置示例只读",saveConflict:"文件已被修改，请先重新加载",conflictTitle:"文件在打开后已被磁盘上的其他修改更新。",reloadFile:"重新加载",conflictReloaded:"已重新加载最新文件",emptyTitle:"当前项目还没有角色",emptyDesc:"可以在对话中让 Agent 生成角色，或先打开内置示例体验播放效果。",emptyCta:"打开内置示例",refinePlaceholder:"输入你想调整的细节…",chipSilhouette:"轮廓",chipMotion:"动作",chipColors:"配色",chipOutfit:"装扮",catLocomotion:"移动",catCombat:"战斗",catDefense:"防御",catReaction:"受击",catOther:"其他",palOriginal:"原色",palEmber:"余烬",palFrost:"霜蓝",palForest:"林绿",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"相对工作区路径",builtinCodeNote:"内置示例（非工作区文件）",specTitle:"技术规格",specId:"标识 ID",specPipeline:"生产管线",pipelineModular:"零 AIGC 模块化 64×64",pipelineNb3:"PXS-Rig（AIGC 原生 / 内置模板）",specProfile:"规格档位",specCell:"单格尺寸",specViewport:"视口尺寸",specActions:"动作数量",specOutfits:"装扮数量",specFrameDuration:"帧间隔",specSchema:"格式版本",specSize:"文件大小",specPath:"文件路径",shortcutsTitle:"键盘快捷键",kbSpace:"播放 / 暂停",kbArrows:"逐帧",kbFlip:"翻转",kbBg:"背景",kbEsc:"关闭浮层",kbEnter:"发送微调",yourProject:"项目角色",starterDemos:"内置示例",refresh:"刷新列表",switchChar:"切换角色",switchAction:"切换动作",projectRigs:"项目角色",library:"角色库",open1to1:"1:1 查看",openInWorkbench:"在工作台试玩",backToHub:"← 返回总控台",modularRefBadge:"零 AIGC 模块化 64",modularGroupLabel:"零 AIGC 模块化 64×64",hubTitle:"PXS 全局工具箱",hubSubtitle:"跨项目共享资产与技能 · 无需打开工作区",hubWorkspace:"当前项目",hubWorkspaceDesc:"当前工作区发现的角色资产，点击直接进入工作台预览与操控。",hubWorkspaceBadge:"当前项目",hubTabsLabel:"工具箱视图",hubTabGlobal:"全局资产",hubTabWorkspace:"当前项目",hubWorkspaceRefresh:"刷新",hubWorkspaceEmptyTitle:"当前仓库暂未发现角色资产",hubWorkspaceEmptyDesc:"将编译好的 rig.json 或 .pxsrig 放到 .pxs-gen/ 或 public/rigs/ 下，或用 pxs-create 创建后点击刷新即可在此查看。",secPipelines:"两条创作管线 · 同一 PXS-Rig 协议",secPipelinesDesc:"两条管线输出完全相同的 .pxsrig 包，共用同一 Studio 与运行时",secModular:"零 AIGC 64×64 模块化配方",secModularDesc:"实时编译 · 配方 11 项 → 编译 13 动作 · 零 AIGC 调用",secSkills:"技能速查",secSkillsDesc:"一键复制起手 Prompt 粘贴至对话",copyPrompt:"复制 Prompt",secVfx:"公共特效库",secVfxDesc:"19 个公共特效 · 实时动画预览",vfxFilterAll:"全部",vfxFilterLoop:"循环",vfxFilterOnce:"单次",vfxFilterCombat:"战斗斩击",vfxFilterMove:"移动与环境",secProfiles:"AIGC 原生内置模板",secProfilesDesc:"9 套内置规格 · 按方向分组 · 按需加载",starterRefBadge:"选型参考模板",starterCliLabel:"CLI 命令",copyCliCmd:"复制 CLI 命令",secRef:"共享参考",secActions:"动作分类 (14)",secPalettes:"共享配色 (4)",vfxLoop:"循环",vfxOnce:"单次",vfxFrames:"{n} 帧",vfxDuration:"{ms} ms/帧",vfxCopyId:"复制 ID",vfxCopyBind:"复制绑定 JSON",appearance:"外观",appearanceCollapse:"收起外观面板",appearanceExpand:"展开外观面板",speed:"播放倍速",loopToggle:"循环播放",scrubTimeline:"拖拽搓帧时间轴",railVfx:"公共特效库",railTweak:"组件微调",railOnion:"洋葱皮",railInspect:"审片辅助",railExport:"导出 PNG 与透明 GIF",vfxDrawerEmpty:"点击任意特效卡片即可实时试挂到当前角色。",vfxSocket:"挂点",vfxLayer:"层级",vfxTriggerFrame:"触发帧",vfxClear:"清除试挂",vfxSendBind:"发送绑定 JSON",tweakTargetGear:"目标组件",tweakDragHint:"画布直接拖拽，或方向键微调（±1px / Shift ±5px）",tweakLayer:"前后层级",layerBack:"后层",layerFront:"前层",tweakOutline:"1px 外描边",outlineNone:"无",outlineAuto:"自适应深色",outlineCharcoal:"炭黑",outlineUmber:"深褐",outlineChalk:"浅粉笔色",hairLayersTitle:"头发三层显隐",hairLayersEmpty:"当前角色无独立 hairLayers。",hairBack:"后发",hairBangs:"刘海",hairTop:"头顶",tweakCompare:"按住对比原态",tweakComparing:"正在显示原态",tweakReset:"复位",tweakCopyDelta:"复制 Delta JSON",tweakSendDelta:"发送 Delta JSON",tweakNoGear:"当前未佩戴可微调组件。",exportTitle:"导出 PNG 与透明 GIF",exportFormat:"格式",exportFmtPng:"PNG 条带",exportFmtGif:"透明 GIF",exportScale:"导出倍率",exportDownload:"下载 PNG 条带",exportDownloadGif:"下载透明 GIF",inspectBase:"基准 y={y}",inspectGridHint:"≥4× 缩放自动开启像素网格",kbNudge:"微调挂点 ±1px（微调抽屉打开时）",kbNudgeFast:"微调挂点 ±5px",copiedItem:"已复制 {item}",sentToChat:"已发送至对话",slotAll:"无"},Je={"en-US":Ze,"zh-CN":jt};function L(t,e,n){let r=Je[t]||Je[qe],i=Ze,a=r[e]??i[e]??e;if(n)for(let o of Object.keys(n))a=a.split(`{${o}}`).join(String(n[o]));return a}var Ut={idle:{en:"Idle",zh:"待机"},walk:{en:"Walk",zh:"行走"},run:{en:"Run",zh:"奔跑"},walk_exhausted:{en:"Exhausted Walk",zh:"力竭慢走"},skid:{en:"Skid",zh:"急停"},jump:{en:"Jump",zh:"跳跃"},fall:{en:"Fall",zh:"下落"},roll:{en:"Roll",zh:"翻滚"},guard:{en:"Guard",zh:"防御"},parry_recoil:{en:"Parry Recoil",zh:"格挡后仰"},hit:{en:"Hit",zh:"受击"},death:{en:"KO",zh:"倒下"},attack_unarmed:{en:"Unarmed Strike",zh:"空手攻击"},cast:{en:"Cast",zh:"施法"}};function X(t,e){let n=Ut[t];return n?e==="zh-CN"?n.zh:n.en:String(t).replace(/_/g," ").replace(/\\b\\w/g,r=>r.toUpperCase())}function Se(t){return t.replace(/(?:\\.pxsrig|\\.rig\\.json|\\.json)$/i,"").replace(/[_-]+/g," ").replace(/\\b\\w/g,e=>e.toUpperCase()).replace(/\\s+/g," ").trim()}function zt(t,e){return e.includes(t)||/\\.(?:pxsrig|rig\\.json|json)$/i.test(t)?!0:/^[^\\s/]+(?:_[^\\s/]+)+$/.test(t)}function Qe(t){let e=l=>String(l??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim(),n=e(t.source&&t.source.label),r=e(t.entryLabel),i=e(t.rigId)||e(t.source&&t.source.id),a=e(t.source&&t.source.path),o=e(t.entryPath),s=a||o||e(t.path),c=[i,a,o].filter(l=>l.length>0);for(let l of[n,r])if(l&&!zt(l,c))return l;if(s){let l=s.split(/[\\\\/]/).filter(Boolean),u=l[l.length-1]||s;if(/^rig\\.json$/i.test(u)){let p=l.length>=2?l[l.length-2]:"",h=p&&p!=="."&&p!==".."?Se(p):"";if(h)return h}let f=Se(u);if(f)return f}if(i){let l=Se(i);if(l)return l}return t.fallback||"PXS Rig"}function et(t={}){let e=t.navigatorLike,n=t.locale??(t.hostContext!==void 0?Xe(t.hostContext,e):se(void 0,e)),r=new Set,i={get locale(){return n},t(a,o){return L(n,a,o)},setLocale(a){if(a!=="zh-CN"&&a!=="en-US")return;let o=n!==a;if(n=a,typeof document<"u"&&document.documentElement&&(document.documentElement.lang=a,document.documentElement.dataset.locale=a),o)for(let s of[...r])s(n,i.t)},applyHostContext(a,o){let s=Xe(a,o!==void 0?o:e);return i.setLocale(s),n},subscribe(a){return r.add(a),()=>r.delete(a)},applyToDom(a){let o=a??(typeof document<"u"?document:void 0);if(!o||typeof o.querySelectorAll!="function")return;let s=(c,l,u)=>{let f=o.querySelectorAll(c);for(let p=0;p<f.length;p++){let h=f[p];if(typeof h.getAttribute=="function"&&h.getAttribute("translate")==="no")continue;let m=h.getAttribute(l);if(!m)continue;let x=L(n,m);u==="text"?h.textContent=x:l==="data-i18n-placeholder"?h.setAttribute("placeholder",x):l==="data-i18n-title"?h.setAttribute("title",x):l==="data-i18n-aria"&&h.setAttribute("aria-label",x)}};s("[data-i18n]","data-i18n","text"),s("[data-i18n-placeholder]","data-i18n-placeholder","attr"),s("[data-i18n-title]","data-i18n-title","attr"),s("[data-i18n-aria]","data-i18n-aria","attr"),typeof document<"u"&&document.documentElement&&(document.documentElement.lang=n,document.documentElement.dataset.locale=n)}};return i}var Ce=["darkroom","paper","alpha"];function tt(t){return t==="darkroom"||t==="paper"||t==="alpha"}function le(t){return t==="light"?"paper":"darkroom"}function Kt(t){let e=Ce.indexOf(t);return Ce[(e+1)%Ce.length]}function nt(t={}){let e=t.theme||"dark",n=t.material||le(e),r=t.material!==void 0;return{get material(){return n},get theme(){return e},get pinned(){return r},setTheme(i){return e=i,r||(n=le(e)),n},setMaterial(i){return tt(i)&&(n=i,r=!0),n},cycle(){return this.setMaterial(Kt(n))}}}function rt(t,e={}){let n=q(t);try{let i=oe(t,{actionName:e.actionName??void 0,directionName:e.directionName??void 0,outfitName:e.outfitName??void 0,lutName:e.lutName??void 0}).frames[0],a=-1;if(i){let o=i.layers.filter(c=>c.kind==="outfit"||c.kind==="base"),s=o.length>0?o:i.layers;for(let c of s){let l=typeof c.y=="number"?c.y:0;for(let u=0;u<c.height;u++)for(let f=0;f<c.width;f++){let p=c.indices[u*c.width+f];if(p===c.transparentIndex||p>=c.palette.length)continue;let h=u+l;h>a&&(a=h)}}}if(a>=0&&n.viewportH>0){let o=n.offsetY+a+1;return{footPct:Math.max(40,Math.min(98,o/n.viewportH*100)),footY:o,maxPixelY:a,viewportH:n.viewportH}}}catch{}return{footPct:88,footY:Math.round(n.viewportH*.88),maxPixelY:-1,viewportH:n.viewportH}}function it(t,e,n){!t||!tt(e)||(t.dataset&&(t.dataset.backdrop=e),typeof t.setAttribute=="function"&&t.setAttribute("data-backdrop",e),t.classList&&typeof t.classList.add=="function"&&t.classList.add("pxs-stage"),n&&t.style&&typeof t.style.setProperty=="function"&&t.style.setProperty("--pxs-ground-top",`${n.footPct.toFixed(2)}%`))}var Ie=["locomotion","combat","defense","reaction","other"],Yt={idle:"locomotion",walk:"locomotion",run:"locomotion",walk_exhausted:"locomotion",skid:"locomotion",jump:"locomotion",fall:"locomotion",roll:"locomotion",guard:"defense",parry_recoil:"defense",hit:"reaction",death:"reaction",attack_unarmed:"combat",cast:"combat"},at={locomotion:"catLocomotion",combat:"catCombat",defense:"catDefense",reaction:"catReaction",other:"catOther"};function ot(t,e){let n=t?.actions?.[e];return!!(n?.taxonomy&&Array.isArray(n.taxonomy.vfxRefs)&&n.taxonomy.vfxRefs.length>0)}function Xt(t,e){let n=Yt[e];if(n)return n;let r=t?.actions?.[e]?.taxonomy,i=v(r)&&typeof r.category=="string"?r.category:void 0;return i&&Ie.includes(i)&&Ie.includes(i)?i:"other"}function Jt(t,e,n="en-US"){let r=v(t)?t:null,i=Array.isArray(t)?t.filter(s=>typeof s=="string"):Y(r),a=new Map;for(let s of i){let c=Xt(r,s),l=a.get(c)||[];l.push(s),a.set(c,l)}let o=[];for(let s of Ie){let c=a.get(s);!c||c.length===0||o.push({id:s,label:L(n,at[s]),labelKey:at[s],items:c.map(l=>({id:l,label:X(l,n),selected:l===e,hasVfx:r?ot(r,l):!1}))})}return o}function st(t,e={}){let n=e.locale||"en-US",r=Y(t);if(r.length===0)return{kind:"hidden",visible:!1};let i=e.actionName&&r.includes(e.actionName)?e.actionName:r.includes("idle")?"idle":r[0];return r.length===1?{kind:"static",visible:!0,action:r[0],label:X(r[0],n)}:r.length>6?{kind:"menu",visible:!0,grouped:!0,groups:Jt(t,i,n)}:{kind:"menu",visible:!0,grouped:!1,groups:[{id:"all",label:L(n,"motion"),labelKey:"motion",items:r.map(a=>({id:a,label:X(a,n),selected:a===i,hasVfx:t?ot(t,a):!1}))}]}}var qt=[{id:"html",labelKey:"tabHtml"},{id:"js",labelKey:"tabJs"},{id:"react",labelKey:"tabReact"}];function lt(t){let e="";for(let n=0;n<t.length;n++){let r=t.charCodeAt(n);r>=32&&r!==127&&(e+=t[n])}return e}function Oe(t){let n=lt(t).split("\\\\").join("/").split("/").filter(Boolean);return n.length>0?n[n.length-1]:""}function Zt(t){return lt(t).trim().split("\\\\").join("/").split("/").filter(r=>r.length>0&&r!=="."&&r!=="..").join("/")}function Le(t={}){let e=t.source&&t.source.kind==="path"?t.source.path||t.source.id:t.source?.path,n=t.path||e;return n&&n.trim()||t.fileName||(v(t.file)&&typeof t.file.name=="string"?t.file.name:"")?!1:!!(t.source&&t.source.kind==="builtin")}function Qt(t={}){let e=t.source&&t.source.kind==="path"?t.source.path||t.source.id:t.source?.path,n=t.path||e;if(n&&n.trim()){let o=Zt(n);if(o)return`./${o}`}let r=t.fileName||"";if(!r&&v(t.file)&&typeof t.file.name=="string"&&(r=t.file.name),r){let o=Oe(r);if(o)return`./${o}`}let i=t.rigId||t.source?.id||"rig",a=Oe(i)||"rig";return`./${/\\.(pxsrig|json)$/i.test(a)?a:`${a}.pxsrig`}`}function Me(t={}){return Le(t)?`builtin:${S(Oe(t.rigId||t.source?.id||"rig"),64)||"rig"}`:Qt(t)}function Re(t){let e=Me(t),n=S(t.id||t.rig?.id||"rig",64)||"rig",r=S(t.action||"idle",64)||"idle",i=t.direction&&S(t.direction,16)||"S",a=S(t.palette||N,64)||N,o=t.outfit&&S(t.outfit,64)||"none",s=Number(t.scale),c=Number.isFinite(s)&&s>0?s:4,l=ze({id:n,action:r,direction:i,palette:a,outfit:o,scale:c,src:e}),u=["import { definePxsRig } from \'pxs-gen/render-canvas2d\';","","definePxsRig();","","export function CharacterPreview() {","  return (","    <pxs-rig",`      src=${JSON.stringify(e)}`,`      action=${JSON.stringify(r)}`,...t.direction?[`      direction=${JSON.stringify(i)}`]:[],`      palette=${JSON.stringify(a)}`,`      outfit=${JSON.stringify(o)}`,`      scale={${c}}`,"    />","  );","}"].join(`\n`);return{html:l.html,js:l.js,react:u,src:e}}function ct(t={}){let e=!1,n="html";return{get isOpen(){return e},get activeTab(){return n},openDrawer(){e=!0},close(){e=!1},toggle(){return e=!e,e},setTab(r){(r==="html"||r==="js"||r==="react")&&(n=r)},tabs(r="en-US"){return qt.map(i=>({id:i.id,label:L(r,i.labelKey),active:i.id===n}))},snippets(r){return Re(r)},activeSnippet(r){return Re(r)[n]},async copy(r){let i=Re(r)[n],a=t.writeText||(typeof navigator<"u"&&navigator.clipboard?o=>navigator.clipboard.writeText(o):null);if(!a)throw new Error("Clipboard access is blocked by the host");return await a(i),i}}}var Ne=[{id:"silhouette",labelKey:"chipSilhouette",tag:"Silhouette"},{id:"motion",labelKey:"chipMotion",tag:"Motion"},{id:"colors",labelKey:"chipColors",tag:"Colors"},{id:"outfit",labelKey:"chipOutfit",tag:"Outfit"}];function dt(t){return Ne.some(e=>e.id===t)}function ut(t,e,n={}){let r=en(String(t||"")).trim();if(!r)return null;let i=S(n.fileName||n.rigLabel||n.rigId||"character",80)||"character",a=e&&dt(e)?Ne.find(l=>l.id===e):void 0,o=a?`[${a.tag}] `:"",s=[];n.action&&s.push(`action=${S(n.action,64)}`),n.direction&&s.push(`dir=${S(n.direction,16)}`),n.palette&&s.push(`palette=${S(n.palette,64)}`),n.outfit&&s.push(`outfit=${S(n.outfit,64)}`);let c=s.length>0?` (${s.join(", ")})`:"";return`Refine ${i}${c}: ${o}${r}`}function en(t){let e="";for(let n=0;n<t.length;n++){let r=t.charCodeAt(n);(r>=32&&r!==127||r===10)&&(e+=t[n])}return e}function ft(t={}){let e=!1,n="",r=null,i=()=>{t.onStateChange&&t.onStateChange()};return{get isOpen(){return e},get text(){return n},get tag(){return r},open(){e=!0,i()},close(){e=!1,i()},toggle(){return e=!e,i(),e},setText(a){n=String(a??""),i()},selectTag(a){r=a!==null&&dt(a)?a:null,i()},toggleTag(a){return r=r===a?null:a,i(),r},chips(a="en-US"){return Ne.map(o=>({id:o.id,tag:o.tag,selected:r===o.id,label:L(a,o.labelKey)}))},buildMessage(a={}){return ut(n,r,a)},async submit(a={}){let o=ut(n,r,a);if(!o)return null;let s;if(t.sendMessage)s=await t.sendMessage(o);else if(t.bridge)s=await t.bridge.request(ke,Z(o));else throw new Error("Refine composer has no bridge configured");return n="",r=null,e=!1,i(),s}}}function tn(t){if(!t||typeof t!="object")return!1;if("isContentEditable"in t&&t.isContentEditable)return!0;let e="tagName"in t&&typeof t.tagName=="string"?t.tagName.toUpperCase():"";if(e==="INPUT"||e==="TEXTAREA"||e==="SELECT")return!0;if("getAttribute"in t&&typeof t.getAttribute=="function"){let n=t.getAttribute.call(t,"contenteditable");if(n===""||n==="true"||n==="plaintext-only")return!0}return!1}function pt(t){if(!t||typeof t.key!="string"||t.ctrlKey||t.metaKey||t.altKey)return null;if(t.key==="Escape")return"close";if(tn(t.target))return null;switch(t.key){case" ":case"Spacebar":return"play-pause";case"ArrowLeft":return"step-prev";case"ArrowRight":return"step-next";case"f":case"F":return"flip";case"b":case"B":return"backdrop";default:return null}}return Ct(nn);})();\nglobalThis.PXSPlayer = PXSStudioUI;\n</script>\n<script>(()=>{"use strict";const s=PXSStudioUI,k="side_chibi_64_mvp",_=346,n={card:document.getElementById("card"),canvas:document.getElementById("canvas"),title:document.getElementById("rig-title"),status:document.getElementById("status"),stage:document.getElementById("stage"),backdropCycle:document.getElementById("backdrop-cycle"),backdropSwatch:document.getElementById("backdrop-swatch"),play:document.getElementById("play"),flip:document.getElementById("flip"),dirCycle:document.getElementById("dir-cycle"),frameLabel:document.getElementById("frame-label"),motionGroup:document.getElementById("motion-group"),actionToggle:document.getElementById("action-toggle"),actionStatic:document.getElementById("action-static"),actionMenu:document.getElementById("action-menu"),refineComposerEl:document.getElementById("refine-composer"),refineInput:document.getElementById("refine-input"),refineSend:document.getElementById("refine-send"),refineClose:document.getElementById("refine-close"),useInProject:document.getElementById("use-in-project"),refineToggle:document.getElementById("refine-toggle"),feedbackStatus:document.getElementById("feedback-status"),scrim:document.getElementById("overlay-scrim"),codeToggle:document.getElementById("code-toggle"),codeDrawerEl:document.getElementById("code-drawer"),codeTabs:{html:document.getElementById("code-tab-html"),js:document.getElementById("code-tab-js"),react:document.getElementById("code-tab-react")},codeClose:document.getElementById("code-close"),codePath:document.getElementById("code-path"),codeSnippet:document.getElementById("code-snippet"),codeStatus:document.getElementById("code-status"),codeCopy:document.getElementById("code-copy")},F=typeof navigator<"u"?navigator:void 0,g=s.createI18n({navigatorLike:F}),l=(e,i)=>g.t(e,i),x=s.createStageModel({theme:"dark"}),f=s.createCodeDrawer(),p=s.createBridge({window});let r=null,B={index:0,count:1};const t={rig:null,source:null,fileName:null,actionName:null,directionKey:null,lut:"original",actionMenuOpen:!1,canMessage:!1,sending:!1,hostCapabilities:{},displayMode:"inline",handshakeDone:!1,pendingArgs:null,pendingResult:null,loading:!1,loaded:!1,loadToken:0,activeRequestKey:"",toolError:!1};let S=0;function P(){S&&(clearTimeout(S),S=0)}function M(){const e=n.card&&typeof n.card.getBoundingClientRect=="function"?n.card.getBoundingClientRect():{width:420,height:_},i=document.documentElement&&typeof document.documentElement.clientHeight=="number"?document.documentElement.clientHeight:0;p.sendSizeChanged(e.width||420,Math.max(e.height||0,i)||_)}let j=0;function m(){j||typeof requestAnimationFrame!="function"||(j=requestAnimationFrame(()=>{j=0,M()}))}function y(e,i){n.status.textContent=e||"",n.status.classList.toggle("error",!!i)}function z(){return r&&r.resolvedOutfit?r.resolvedOutfit():""}function D(){const e=t.rig,i=e&&e.id?s.sanitizeIdentifier(e.id,64):void 0;return{rig:e,id:i,action:t.actionName||"idle",direction:t.directionKey||void 0,palette:t.lut||"original",outfit:z()||void 0,scale:r&&Number.isFinite(Number(r.scale))?r.scale:1,path:t.source&&typeof t.source.path=="string"?t.source.path:void 0,fileName:t.fileName,source:t.source,rigId:i||k}}function ee(){const e=t.rig&&t.rig.id?s.sanitizeIdentifier(t.rig.id,80):k;return{rigLabel:s.rigDisplayTitle({source:t.source,path:t.source&&typeof t.source.path=="string"?t.source.path:t.fileName||void 0,rigId:t.rig&&t.rig.id,fallback:e})||e,rigId:e,action:t.actionName||"idle",direction:t.directionKey||void 0,palette:t.lut||"original",outfit:z()||"base"}}function te(){const e=D(),i=s.sanitizeIdentifier(e.id||e.rigId||k,64)||k,a=s.buildRigSourceRef(e),o=s.sanitizeIdentifier(e.action,64)||"idle",c=e.direction?" direction="+s.sanitizeIdentifier(e.direction,16):"",u=s.sanitizeIdentifier(e.palette,64)||"original",C=s.sanitizeIdentifier(z()||"none",64)||"none",se=s.clampZoom(Number(e.scale)||1);return"Use in Project: rigId="+i+" path="+a+" action="+o+c+" palette="+u+" outfit="+C+" scale="+se+\' — embed a <pxs-rig> element with src="\'+a+\'" or call mountRig(canvas, bundle, options) with these settings.\'}function h(){t.canMessage=s.canSendChatMessage(t.hostCapabilities,t.displayMode);const e=!t.canMessage||t.sending||t.toolError;n.useInProject.disabled=e,n.refineToggle.disabled=e,n.refineSend.disabled=e,n.refineInput.disabled=!t.canMessage||t.toolError}function K(e){return p.request("ui/message",s.buildUserMessagePayload(e))}function I(e,i){n.feedbackStatus.textContent=e,n.feedbackStatus.title=e,n.feedbackStatus.classList.toggle("error",!!i)}const H=()=>g.locale==="zh-CN"?"已发送到对话":"Sent to chat.",q=()=>g.locale==="zh-CN"?"发送中…":"Sending…",X=e=>(g.locale==="zh-CN"?"发送失败：":"Failed to send: ")+(e&&e.message?e.message:String(e||"unknown error"));async function ne(e){if(!(!t.canMessage||t.sending||!e)){t.sending=!0,h(),I(q(),!1);try{await K(e),I(H(),!1)}catch(i){I(X(i),!0)}finally{t.sending=!1,h(),m()}}}const d=s.createRefineComposer({sendMessage:e=>K(e),onStateChange:()=>{v(),m()}});async function G(){if(!t.canMessage||t.sending)return;d.setText(n.refineInput.value);const e=ee();if(!d.buildMessage(e)){n.refineInput.classList.toggle("invalid",!0),typeof n.refineInput.focus=="function"&&n.refineInput.focus();return}n.refineInput.classList.toggle("invalid",!1),t.sending=!0,h(),I(q(),!1);try{await d.submit(e),I(H(),!1)}catch(i){I(X(i),!0)}finally{t.sending=!1,h(),v(),m()}}function E(){if(!r){n.play.textContent=l("play"),n.play.setAttribute("aria-label",l("play")),n.flip.setAttribute("aria-pressed","false"),n.dirCycle.hidden=!0;return}const e=r.playing?l("pause"):l("play");n.play.textContent=e,n.play.setAttribute("aria-label",e),n.flip.setAttribute("aria-pressed",String(!!r.flipped)),n.flip.setAttribute("aria-label",l("flip")),n.flip.title=l("flip");const i=r.directions?r.directions():[],a=i.length>1;if(n.dirCycle.hidden=!a,a){const o=r.directionKey||i[0],c=t.rig&&t.rig.actions&&t.actionName?t.rig.actions[t.actionName]:void 0,u=s.directionMirrorSource(c,o),C=u?l("dirMirroredFrom",{dir:u}):"";n.dirCycle.textContent=o,n.dirCycle.setAttribute("aria-label",C?l("direction")+" "+o+" ("+C+")":l("direction")+" "+o),n.dirCycle.title=C?l("direction")+": "+o+" · "+C:l("direction")+": "+o}}function ie(e,i){B={index:e,count:i},n.frameLabel.textContent=l("frameOf",{i:e+1,n:i}),r&&(n.play.textContent=r.playing?l("pause"):l("play"))}function A(){const e=t.rig?s.computeShoeSoleBaseline(t.rig,{actionName:t.actionName,directionName:t.directionKey,outfitName:r?r.requestedOutfit:void 0,lutName:t.lut}):void 0;s.applyStageToElement(n.stage,x.material,e);const i=x.material,o=l(i==="paper"?"bdPaper":i==="alpha"?"bdAlpha":"bdDarkroom");n.backdropCycle.setAttribute("data-material",i),n.backdropCycle.setAttribute("aria-label",o),n.backdropCycle.title=o+" (B)",n.backdropSwatch.className="bd-swatch bd-"+i}function U(){const e=s.buildMotionModel(t.rig,{actionName:t.actionName,locale:g.locale});e.kind==="static"?(n.actionToggle.hidden=!0,n.actionStatic.hidden=!1,n.actionStatic.textContent=e.label,t.actionMenuOpen=!1):e.kind==="menu"?(n.actionToggle.hidden=!1,n.actionStatic.hidden=!0,n.actionToggle.textContent=s.actionDisplayName(t.actionName||e.groups[0].items[0].id,g.locale),n.actionToggle.setAttribute("aria-label",l("switchAction")),n.actionToggle.title=l("switchAction")):(n.actionToggle.hidden=!0,n.actionStatic.hidden=!0,t.actionMenuOpen=!1),n.motionGroup.hidden=e.kind==="hidden",O(e)}function O(e){const i=e||s.buildMotionModel(t.rig,{actionName:t.actionName,locale:g.locale}),a=t.actionMenuOpen&&i.kind==="menu";if(n.actionMenu.hidden=!a,n.actionToggle.setAttribute("aria-expanded",String(a)),n.actionMenu.replaceChildren(),!(!a||i.kind!=="menu")){n.actionMenu.setAttribute("aria-label",l("motion"));for(const o of i.groups){if(i.grouped){const c=document.createElement("div");c.className="menu-group-label",c.setAttribute("data-group",o.id),c.textContent=o.label,n.actionMenu.appendChild(c)}for(const c of o.items){const u=document.createElement("button");u.type="button",u.className="menu-item",u.setAttribute("role","option"),u.setAttribute("data-action",c.id),u.setAttribute("aria-selected",String(c.id===t.actionName)),u.textContent=c.label,u.addEventListener("click",()=>{t.actionMenuOpen=!1,Z(()=>r.selectAction(c.id))}),n.actionMenu.appendChild(u)}}}}function N(){const e=f.tabs(g.locale);for(const c of e){const u=n.codeTabs[c.id];u&&(u.textContent=c.label,u.setAttribute("aria-selected",String(c.active)))}if(n.codeCopy.textContent=l("copy"),!t.rig)return;const i=D(),a=f.snippets(i),o=s.isBuiltinRigSource(i)?`${l("builtinCodeNote")} · ${a.src}`:a.src;n.codePath.textContent=o,n.codePath.title=o,n.codeSnippet.textContent=a[f.activeTab]}function b(){const e=f.isOpen||t.actionMenuOpen||d.isOpen;n.scrim.hidden=!e,n.codeDrawerEl.hidden=!f.isOpen,n.codeToggle.setAttribute("aria-expanded",String(f.isOpen)),f.isOpen&&N(),m()}function V(){f.close(),t.actionMenuOpen&&(t.actionMenuOpen=!1,O()),b()}function v(){n.refineComposerEl.hidden=!d.isOpen,n.refineToggle.setAttribute("aria-expanded",String(d.isOpen)),n.refineInput.placeholder=l("refinePlaceholder"),n.refineInput.setAttribute("aria-label",l("refinePlaceholder")),n.refineSend.textContent=l("send"),n.refineClose.setAttribute("aria-label",l("close"));for(const e of d.chips(g.locale)){const i=document.getElementById("refine-tag-"+e.id);i&&(i.textContent=e.label,i.setAttribute("aria-pressed",String(e.selected)))}n.refineInput.value!==d.text&&(n.refineInput.value=d.text),n.scrim.hidden=!(f.isOpen||t.actionMenuOpen||d.isOpen)}function T(){document.documentElement.lang=g.locale,n.codeToggle.textContent=l("getCode"),n.codeToggle.setAttribute("aria-label",l("getCode")),n.useInProject.textContent=l("useInProject"),n.refineToggle.textContent=l("refine"),n.canvas.setAttribute("aria-label","PXS-Rig canvas"),n.frameLabel.textContent=l("frameOf",{i:B.index+1,n:B.count}),A(),t.rig?U():(t.actionMenuOpen=!1,n.motionGroup.hidden=!0,n.actionMenu.hidden=!0,n.actionToggle.setAttribute("aria-expanded","false")),E(),v(),N(),b()}function W(){r&&(t.actionName=r.actionName,t.directionKey=r.directionKey,t.lut=r.lut)}function Z(e){if(r)try{e(),W(),U(),A(),E(),N(),m()}catch(i){y("Error: "+(i&&i.message?i.message:"decode failed"),!0)}}function oe(e){try{const i=s.computeViewport(e),a=Math.floor(380/Math.max(1,i.viewportW)),o=Math.floor(240/Math.max(1,i.viewportH));return s.clampZoom(Math.min(a,o)||1)}catch{return 3}}function $(e,i,a){if(t.rig=e,t.source=i||null,t.fileName=i&&typeof i.fileName=="string"?i.fileName:typeof a=="string"&&a?a:null,t.loaded=!0,t.loading=!1,t.toolError=!1,(e.actions&&typeof e.actions=="object"?Object.keys(e.actions):[]).length===0){y("Error: rig has no actions",!0);return}try{r?r.stop():r=new PXSPlayer.RigPlayer(n.canvas,{maxScale:s.MAX_ZOOM,minScale:1,vfxBank:null,onFrame:ie}),r.vfxBank=null,r.setRig(e,{lutName:"original"}),r.setScale(oe(e)),r.showWeapon&&r.setShowWeapon(!1),r.showHeadgear&&r.setShowHeadgear(!1),r.showVfx&&r.setShowVfx(!1)}catch(c){y("Error: "+(c&&c.message?c.message:"decode failed"),!0);return}W(),n.title.textContent=s.rigDisplayTitle({source:i,path:i&&typeof i.path=="string"?i.path:t.fileName||void 0,rigId:e&&e.id,fallback:"PXS Rig"}),n.title.setAttribute("title",n.title.textContent),y("",!1),I("",!1),h(),T(),r.play(),E(),M(),m()}function J(e){if(!e||typeof e!="object")return;(e.theme==="dark"||e.theme==="light")&&(document.documentElement.dataset.theme=e.theme,x.setTheme(e.theme));const i=e.styles,a=i&&i.variables&&typeof i.variables=="object"?i.variables:null;if(a)for(const o of Object.keys(a))o.indexOf("--")===0&&document.documentElement.style.setProperty(o,String(a[o]));typeof e.displayMode=="string"&&(t.displayMode=e.displayMode),g.applyHostContext(e,F),h(),T()}function re(e){if(!e||typeof e!="object")return null;const i=typeof e.path=="string"&&e.path.trim().length>0,a=typeof e.rigId=="string"&&e.rigId.trim().length>0;return i&&a?{path:e.path,rigId:e.rigId}:i?{path:e.path}:a?{rigId:e.rigId}:{rigId:k}}function R(e){return!e||typeof e!="object"?null:e.kind==="path"&&typeof e.path=="string"&&e.path.trim().length>0?{path:e.path}:typeof e.id=="string"&&e.id.trim().length>0?{rigId:e.id}:null}function w(e){return!e||typeof e!="object"?"":"p:"+String(e.path||"").replace(/\\\\/g,"/").replace(/^\\.\\/+/,"")+"|r:"+(typeof e.rigId=="string"?e.rigId:"")}function ae(e,i){if(!e||!i)return!1;const a=R(e);return!!(a&&w(a)===w(i))}function Q(e){const i=String(e||"").trim();return i?/^error\\b/i.test(i)?i:"Error: "+i:"Error: failed to load rig"}function ce(e){P();const i=re(e&&e.arguments&&typeof e.arguments=="object"?e.arguments:{});t.toolError=!1,t.pendingArgs=i,L()}function le(e){if(P(),t.pendingResult=e,e&&e.isError){if(t.loadToken+=1,t.loading=!1,t.loaded=!1,t.activeRequestKey="",t.toolError=!0,t.rig=null,t.source=null,t.fileName=null,t.actionName=null,t.directionKey=null,t.actionMenuOpen=!1,B={index:0,count:1},r&&(r.stop(),r=null),n.canvas&&n.canvas.getContext){const o=n.canvas.getContext("2d");o&&typeof o.clearRect=="function"&&o.clearRect(0,0,n.canvas.width,n.canvas.height)}n.title.textContent="PXS Rig",n.title.setAttribute("title","PXS Rig"),n.codePath.textContent="",n.codeSnippet.textContent="",n.motionGroup.hidden=!0,n.dirCycle.hidden=!0,f.close(),d.close();const a=e.content&&e.content[0]&&typeof e.content[0].text=="string"&&e.content[0].text||e.structuredContent&&e.structuredContent.error&&typeof e.structuredContent.error.message=="string"&&e.structuredContent.error.message||"pxs_preview_rig failed";h(),T(),y(Q(a),!0),M();return}const i=e&&e.structuredContent&&typeof e.structuredContent=="object"?e.structuredContent:null;if(i){const a=i.file&&typeof i.file=="object"&&typeof i.file.name=="string"?i.file.name:null;if(i.rig&&typeof i.rig=="object"){t.loadToken+=1,t.loading=!1,t.toolError=!1;const c=R(i.source);c&&(t.pendingArgs=c,t.activeRequestKey=w(c)),$(i.rig,i.source||t.source||null,a);return}const o=R(i.source);if(o){if(t.toolError=!1,t.loaded&&ae(t.source,o))return;t.pendingArgs=o}}L()}async function L(){if(!t.handshakeDone||t.toolError)return;let e=t.pendingArgs;if(!e){const o=t.pendingResult&&t.pendingResult.structuredContent?t.pendingResult.structuredContent:null;e=o?R(o.source):null}if(!e)return;const i=w(e);if(i===t.activeRequestKey&&(t.loading||t.loaded))return;const a=++t.loadToken;t.activeRequestKey=i,t.loading=!0,t.loaded=!1,y(g.locale==="zh-CN"?"载入中…":"Loading…",!1);try{const o=await p.request("tools/call",{name:"pxs_read_rig",arguments:e});if(a!==t.loadToken)return;if(!o||o.isError){const C=o&&o.content&&o.content[0]&&typeof o.content[0].text=="string"?o.content[0].text:"pxs_read_rig failed";throw new Error(C)}let c=o.structuredContent&&o.structuredContent.rig?o.structuredContent.rig:null;if(!c&&o.content&&o.content[0]&&typeof o.content[0].text=="string")try{c=JSON.parse(o.content[0].text)}catch{c=null}if(!c||typeof c!="object"||c.schemaVersion!=="pxs-rig-character/1")throw new Error("Invalid rig payload: schemaVersion pxs-rig-character/1 required");const u=o.structuredContent&&o.structuredContent.file&&typeof o.structuredContent.file.name=="string"?o.structuredContent.file.name:null;$(c,o.structuredContent&&o.structuredContent.source?o.structuredContent.source:null,u)}catch(o){if(a!==t.loadToken)return;t.loading=!1,t.activeRequestKey="",y(Q(o&&o.message?o.message:"failed to load rig"),!0)}}n.codeToggle.addEventListener("click",()=>{f.toggle(),f.isOpen&&(t.actionMenuOpen=!1,O(),n.codeStatus.textContent=""),b()}),n.codeClose.addEventListener("click",()=>{f.close(),b()}),n.scrim.addEventListener("click",()=>{V(),d.isOpen&&(d.close(),v())});for(const e of["html","js","react"])n.codeTabs[e].addEventListener("click",()=>{f.setTab(e),n.codeStatus.textContent="",N()});n.codeCopy.addEventListener("click",async()=>{if(t.rig)try{await f.copy(D()),n.codeCopy.textContent=l("copied"),n.codeStatus.textContent=""}catch(e){n.codeStatus.textContent=e&&e.message?e.message:String(e)}}),n.actionToggle.addEventListener("click",()=>{t.actionMenuOpen=!t.actionMenuOpen,O(),b()}),n.backdropCycle.addEventListener("click",()=>{x.cycle(),A()}),n.play.addEventListener("click",()=>{r&&(r.toggle(),E())}),n.flip.addEventListener("click",()=>{r&&(r.toggleFlip(),E())}),n.dirCycle.addEventListener("click",()=>{if(!r||!r.directions)return;const e=r.directions();if(e.length<=1)return;const i=e.indexOf(r.directionKey),a=e[(i+1)%e.length];Z(()=>r.selectDirection(a))}),n.useInProject.addEventListener("click",()=>{!t.canMessage||t.sending||!t.rig||ne(te())}),n.refineToggle.addEventListener("click",()=>{t.canMessage&&(d.toggle(),v(),b(),d.isOpen&&typeof n.refineInput.focus=="function"&&n.refineInput.focus())}),n.refineClose.addEventListener("click",()=>{d.close(),v(),b()}),n.refineSend.addEventListener("click",()=>{G()}),n.refineInput.addEventListener("input",()=>{d.setText(n.refineInput.value),n.refineInput.classList.toggle("invalid",!1)}),n.refineInput.addEventListener("keydown",e=>{e&&e.key==="Enter"&&(typeof e.preventDefault=="function"&&e.preventDefault(),G())});for(const e of["silhouette","motion","colors","outfit"]){const i=document.getElementById("refine-tag-"+e);i&&i.addEventListener("click",()=>d.toggleTag(e))}window.addEventListener("keydown",e=>{const i=s.resolveShortcutAction(e);if(i){if(i==="close"){f.isOpen||t.actionMenuOpen?V():d.isOpen&&(d.close(),v()),b();return}r&&(i==="play-pause"?(typeof e.preventDefault=="function"&&e.preventDefault(),r.toggle(),E()):i==="flip"?(r.toggleFlip(),E()):i==="backdrop"&&(x.cycle(),A(),m()))}}),p.on("ui/notifications/tool-input",e=>ce(e)),p.on("ui/notifications/tool-result",e=>le(e)),p.onHostContextChanged(e=>J(e)),g.subscribe(()=>T()),typeof ResizeObserver=="function"&&new ResizeObserver(()=>m()).observe(n.card),window.addEventListener("resize",m),A(),T(),h(),M();const Y={name:"pxs-preview-card",version:__PXS_VERSION__};p.initialize(Y.name,Y.version,["inline","fullscreen","pip"]).then(e=>(t.hostCapabilities=p.hostCapabilities||e&&e.hostCapabilities||{},J(p.hostContext||{}),t.handshakeDone=!0,M(),t.pendingArgs||t.pendingResult?L():!t.loaded&&!t.toolError&&(P(),S=setTimeout(()=>{S=0,t.handshakeDone&&!t.pendingArgs&&!t.pendingResult&&!t.loaded&&!t.loading&&!t.toolError&&(t.pendingArgs={rigId:k},L())},1200)),e)).catch(e=>(y("Host bridge unavailable: "+(e&&e.message?e.message:"unknown error"),!0),null))})();</script>\n</body>\n</html>\n', "studio.html": '<!DOCTYPE html><html lang="en" data-theme="dark"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="color-scheme" content="light dark" /><title>PXS Studio</title><style>*{box-sizing:border-box}[hidden]{display:none!important}html,body{margin:0;padding:0;width:100%;height:100%;background:var(--shell);overflow:hidden}body{font-family:var(--font-sans);font-size:12px;line-height:1.45;color:var(--ink)}button,select,input{font-family:inherit}button:disabled,select:disabled{cursor:not-allowed;opacity:.42}#app{position:relative;display:flex;flex-direction:column;width:100%;height:100vh;min-height:0;background:var(--shell);color:var(--ink);overflow:hidden}.topbar{height:44px;flex:0 0 44px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 12px;border-bottom:1px solid var(--line);background:var(--shell)}.topbar-left{min-width:0;flex:1 1 auto;display:flex;align-items:center;gap:8px;position:relative}.topbar-right{display:flex;align-items:center;gap:4px;flex-shrink:0}#status{font-size:11px;color:var(--ink-2);max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#status.error{color:var(--danger)}.header-btn{height:26px;padding:0 8px;font-size:12px;font-weight:400;white-space:nowrap}.pxs-btn.icon-btn{width:26px;height:26px;padding:0;flex-shrink:0}.aux-switcher{position:relative;min-width:0}.switcher-btn{display:inline-flex;align-items:center;gap:8px;max-width:240px;height:30px;padding:0 8px;border:1px solid var(--line);border-radius:var(--r-sm);background:var(--surface);color:var(--ink);font-size:12px;font-weight:500;cursor:pointer}.switcher-btn:hover{background:var(--surface-hover);border-color:var(--line-strong)}#switcher-avatar{width:22px;height:22px;flex-shrink:0;image-rendering:pixelated;background:var(--shell);border-radius:var(--r-xs)}#switcher-label{min-width:0;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.switcher-chevron{display:inline-flex;color:var(--ink-3);flex-shrink:0}.switcher-menu{position:absolute;top:calc(100% + 4px);left:0;z-index:40;width:272px;max-height:400px;overflow-y:auto;padding:4px}.switcher-item{justify-content:flex-start}.rig-thumb{width:24px;height:24px;flex-shrink:0;border-radius:var(--r-xs);background:var(--surface);image-rendering:pixelated}.rig-item-name{min-width:0;flex:1 1 auto;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.copilot-footer{flex:0 0 auto;padding:8px 12px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:8px;background:var(--shell)}#app[data-mode=global] .copilot-footer,#app[data-mode=global] #body-wrap,#app[data-mode=global] #aux-switcher,#app[data-mode=global] #refresh,#app[data-mode=global] #details-toggle,#app[data-mode=global] #code-toggle,#app[data-mode=global] #back-to-hub{display:none}.copilot-actions,.refine-chips,.refine-input-row,.hub-filters,.hub-modal-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.refine-chips,.refine-input-row,.hub-filters{gap:4px}#feedback-status{font-size:11px;color:var(--ink-2);min-width:0;overflow-wrap:anywhere}.refine-composer{display:flex;flex-direction:column;gap:4px}.refine-chip{height:24px;font-size:11px}#refine-input{flex:1 1 auto;min-width:0}#refine-input[aria-invalid=true]{border-color:var(--danger)}#overlay-scrim{position:fixed;inset:0;z-index:18;background:#00000057}.details-popover,.code-drawer,.hub-modal{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:26;display:flex;flex-direction:column;width:min(480px,calc(100% - 32px));max-height:min(580px,calc(100% - 32px));overflow:hidden}#code-drawer{width:min(560px,calc(100% - 32px))}.rel-note{font-size:11px;color:var(--ink-3)}.hub-brand{display:flex;align-items:center;gap:8px;min-width:0}.hub-mark{width:24px;height:24px;flex:0 0 24px;border-radius:var(--r-sm);background:var(--accent-soft);border:1px solid var(--accent-ring);color:var(--accent);display:inline-flex;align-items:center;justify-content:center}.hub-title{font-size:14px;font-weight:600;white-space:nowrap}.hub-ver{padding:0 6px;height:20px;border-radius:var(--r-pill);background:var(--surface);border:1px solid var(--line);color:var(--ink-2);font-size:10.5px;display:inline-flex;align-items:center;flex-shrink:0}.hub-subtitle{font-size:11px;color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hub-tabbar{flex:0 0 auto;background:var(--shell);border-bottom:1px solid var(--line);padding:0 24px}.hub-tabs{display:flex;align-items:center;gap:4px;max-width:1240px;width:100%;margin:0 auto}.hub-tab{position:relative;display:inline-flex;align-items:center;gap:6px;height:38px;padding:0 12px;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;background:transparent;color:var(--ink-2);font-size:12.5px;font-weight:500;cursor:pointer;white-space:nowrap;transition:color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease),background-color var(--dur-btn) var(--ease)}.hub-tab:hover{color:var(--ink)}.hub-tab[aria-selected=true]{color:var(--accent);border-bottom-color:var(--accent);font-weight:600}.hub-tab-count{height:18px;min-width:18px;padding:0 5px;border-radius:var(--r-pill);background:var(--surface);border:1px solid var(--line);color:var(--ink-2);font-size:10px;font-weight:600;display:inline-flex;align-items:center;justify-content:center}.hub-tab[aria-selected=true] .hub-tab-count{background:var(--accent-soft);border-color:var(--accent-ring);color:var(--accent)}.hub-panel{display:flex;flex-direction:column;gap:24px;width:100%}.hub-empty{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:24px;border-radius:var(--r-md);background:var(--surface);border:1px dashed var(--line-strong);color:var(--ink)}.hub-empty-title{margin:0;font-size:13px;font-weight:600;color:var(--ink)}.hub-empty-desc{margin:0;font-size:11.5px;color:var(--ink-2);max-width:560px;line-height:1.5}.hub-view{flex:1 1 auto;min-height:0;overflow-y:auto;padding:20px 24px 28px;display:flex;flex-direction:column;gap:24px;background:var(--canvas)}.hub-sec{display:flex;flex-direction:column;gap:12px;max-width:1240px;width:100%;margin:0 auto}.hub-sec-head,.hub-modal-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.hub-sec-title{display:flex;align-items:baseline;gap:8px}.hub-sec-title h2{margin:0;font-size:13px;font-weight:600}.hub-sec-desc{font-size:11px;color:var(--ink-3)}.hub-pipelines-grid,.hub-modular-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.hub-skills-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.hub-vfx-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}.hub-tmpl-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.hub-tmpl-groups{display:flex;flex-direction:column;gap:16px}.hub-tmpl-group{display:flex;flex-direction:column;gap:8px}.hub-tmpl-group-head{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding-bottom:4px;border-bottom:1px solid var(--line)}.hub-tmpl-group-title{margin:0;font-size:12px;font-weight:600;color:var(--ink)}.hub-tmpl-group-count{padding:0 6px;height:18px;border-radius:var(--r-pill);background:var(--surface);border:1px solid var(--line);color:var(--ink-2);font-size:10px;display:inline-flex;align-items:center}.hub-tmpl-group-desc{font-size:11px;color:var(--ink-3)}.hub-ref-grid{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:12px}.hub-pipe-card,.hub-skill-card,.hub-vfx-card,.hub-tmpl-card,.hub-ref-card{display:flex;flex-direction:column;border-radius:var(--r-md);background:var(--surface);border:1px solid var(--line);color:var(--ink);text-align:left}.hub-pipe-card,.hub-skill-card,.hub-vfx-card,.hub-tmpl-card,.switcher-btn{transition:border-color var(--dur-btn) var(--ease),background-color var(--dur-btn) var(--ease)}.hub-pipe-card{gap:8px;padding:12px 14px}.hub-pipe-card[data-pipeline-id=modular-64]{border-color:var(--accent-ring)}.hub-pipe-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.hub-pipe-title{font-size:13px;font-weight:600}.hub-pipe-badge{height:18px;padding:0 7px;border-radius:var(--r-pill);font-size:10px;font-weight:600;display:inline-flex;align-items:center;background:var(--canvas);border:1px solid var(--line-strong);color:var(--ink-2)}.hub-pipe-card[data-pipeline-id=modular-64] .hub-pipe-badge{background:var(--accent-soft);border-color:var(--accent-ring);color:var(--accent)}.hub-pipe-desc{font-size:11px;color:var(--ink-2);line-height:1.45;flex:1 1 auto}.hub-pipe-actions{display:flex;gap:6px;flex-wrap:wrap}.hub-pipe-actions .pxs-btn{height:26px;font-size:11px;padding:0 10px}.hub-skill-card,.hub-ref-card{gap:8px;padding:12px}.hub-vfx-card,.hub-tmpl-card{padding:0;overflow:hidden;cursor:pointer}.hub-skill-card:hover{border-color:var(--line-strong);background:var(--surface-hover)}.hub-vfx-card:hover,.hub-tmpl-card:hover{border-color:var(--accent-ring);background:var(--surface-hover)}.hub-skill-id{font-size:11.5px;font-weight:600}.hub-skill-desc{font-size:11px;color:var(--ink-2);line-height:1.4;flex:1 1 auto}.hub-copy-sm{width:100%;height:26px;font-size:11px;padding:0 8px}.hub-vfx-stage{height:64px;position:relative;display:flex;align-items:center;justify-content:center;border-bottom:1px solid var(--line)}.hub-tmpl-stage{height:112px;position:relative;display:flex;align-items:flex-end;justify-content:center;padding-bottom:12px;border-bottom:1px solid var(--line)}.hub-vfx-stage canvas,.hub-tmpl-stage canvas,.hub-modal-stage canvas{image-rendering:pixelated;position:relative;z-index:2}.hub-pill-tag,.hub-tmpl-badge,.hub-tmpl-ph{position:absolute;z-index:3;background:var(--float-bg);border:1px solid var(--float-line);color:var(--float-ink);font-size:10px;display:inline-flex;align-items:center;gap:4px}.hub-pill-tag{top:4px;right:4px;height:18px;padding:0 6px;border-radius:var(--r-pill)}.hub-tmpl-badge{top:8px;left:8px;height:20px;padding:0 6px;border-radius:var(--r-xs)}.hub-tmpl-ph{position:relative;padding:4px 8px;border-radius:var(--r-xs);font-size:11px;margin-bottom:24px}.hub-dot{width:5px;height:5px;border-radius:50%;background:var(--ok)}.hub-dot.once{background:var(--accent)}.hub-card-meta{padding:8px;display:flex;flex-direction:column;gap:2px;min-width:0}.hub-card-name{font-size:11.5px;font-weight:500}.hub-card-sub{font-size:10.5px;color:var(--ink-3);display:flex;justify-content:space-between;gap:4px}.hub-ref-card h3{margin:0;font-size:12px;font-weight:600}.hub-actions-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px}.hub-act-row{display:flex;align-items:center;gap:8px;min-width:0;padding:4px 0;border-bottom:1px solid var(--line);font-size:11px}.hub-act-id{font-weight:500;flex-shrink:0}.hub-act-desc{color:var(--ink-3);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hub-lut-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;border-radius:var(--r-sm);background:var(--canvas);border:1px solid var(--line)}.hub-lut-swatches{display:inline-flex;border-radius:var(--r-xs);overflow:hidden;border:1px solid var(--line);flex-shrink:0}.hub-lut-swatches i{width:16px;height:16px;display:block}.hub-lut-meta{display:flex;flex-direction:column;min-width:0;flex:1 1 auto}.hub-lut-name{font-size:12px;font-weight:500}.hub-lut-desc{font-size:10.5px;color:var(--ink-3)}.hub-modal-stage{height:168px;border-radius:var(--r-md);border:1px solid var(--line)}.hub-ref-pill{height:22px;padding:0 8px;border-radius:var(--r-pill);background:var(--accent-soft);border:1px solid var(--accent-ring);color:var(--accent);font-size:10.5px;font-weight:600;display:inline-flex;align-items:center}.hub-toast{z-index:60}</style><style id="pxs-atelier-shared">:root,[data-theme=dark]{--canvas: #0d0f13;--shell: #13161c;--surface: #1a1e26;--surface-hover: #232833;--surface-active: #2a303d;--line: #ffffff14;--line-strong: #ffffff24;--ink: #eef0f4;--ink-2: #98a1b2;--ink-3: #697386;--accent: #e5a94c;--accent-hover: #f0be6e;--accent-soft: #e5a94c24;--accent-ring: #e5a94c6b;--on-accent: #181207;--ok: #5bbd82;--ok-soft: #5bbd8221;--warn: #e5a94c;--warn-soft: #e5a94c21;--danger: #e06c65;--danger-soft: #e06c6521;--float-bg: #101319cc;--float-line: #ffffff1f;--float-ink: #eef0f4;--onion-prev: #38bdf8;--onion-next: #f59e0b;--inspect-cyan: #38bdf8;--inspect-gold: #e5a94c;--outline-auto: #090b10;--outline-charcoal: #1c1f26;--outline-umber: #3b2616;--outline-chalk: #f1efe9;--darkroom-center: #222735;--darkroom-mid: #141720;--darkroom-edge: #0c0e13;--darkroom-horizon: #ffffff38;--paper-base: #ebe1cd;--paper-center: #f4ecdc;--paper-mid: #e4d6bd;--paper-edge: #d8c7aa;--paper-grid: #5c432224;--paper-horizon: #5c43225c;--alpha-a: #1a1e26;--alpha-b: #252a35;--background-100: #13161c;--background-200: #1a1e26;--background-300: #232833;--gray-1000: #eef0f4;--gray-900: #98a1b2;--amber-700: #e5a94c;--red-700: #e06c65;color-scheme:dark}[data-theme=light]{--canvas: #f6f5f2;--shell: #ffffff;--surface: #efede8;--surface-hover: #e6e3dc;--surface-active: #dcd8cf;--line: #14161c17;--line-strong: #14161c29;--ink: #17191f;--ink-2: #5c6370;--ink-3: #7d8492;--accent: #b87014;--accent-hover: #9c5c0c;--accent-soft: #b870141a;--accent-ring: #b870145c;--on-accent: #ffffff;--ok: #267c4b;--ok-soft: #267c4b1a;--warn: #b87014;--warn-soft: #b870141a;--danger: #c0392b;--danger-soft: #c0392b17;--float-bg: #ffffffdb;--float-line: #14161c1f;--float-ink: #17191f;--onion-prev: #0284c7;--onion-next: #d97706;--inspect-cyan: #0284c7;--inspect-gold: #b87014;--outline-auto: #231a10;--outline-charcoal: #1c1f26;--outline-umber: #3b2616;--outline-chalk: #f1efe9;--darkroom-center: #222735;--darkroom-mid: #141720;--darkroom-edge: #0c0e13;--darkroom-horizon: #ffffff38;--paper-base: #ebe1cd;--paper-center: #f4ecdc;--paper-mid: #e4d6bd;--paper-edge: #d8c7aa;--paper-grid: #5c432224;--paper-horizon: #5c43225c;--alpha-a: #f0eee9;--alpha-b: #dedad1;--background-100: #ffffff;--background-200: #efede8;--background-300: #e6e3dc;--gray-1000: #17191f;--gray-900: #5c6370;--amber-700: #b87014;--red-700: #c0392b;color-scheme:light}:root{--font-sans: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;--font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;--r-xs: 4px;--r-sm: 6px;--r-md: 8px;--r-lg: 12px;--r-pill: 999px;--s-1: 4px;--s-2: 8px;--s-3: 12px;--s-4: 16px;--s-5: 20px;--ease: cubic-bezier(.22, 1, .36, 1);--dur-fast: .11s;--dur-cell: .12s;--dur-btn: .14s;--dur-toast: .16s;--shadow-pop: 0 12px 32px rgba(0, 0, 0, .5), 0 0 0 1px var(--line-strong);--shadow-toast: 0 8px 24px rgba(0, 0, 0, .35)}[data-theme=light]{--shadow-pop: 0 12px 28px rgba(20, 22, 28, .14), 0 0 0 1px var(--line-strong)}:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.pxs-mono{font-family:var(--font-mono);font-variant-numeric:tabular-nums}.pxs-truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pxs-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.pxs-stage{position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;user-select:none}.pxs-stage[data-backdrop=darkroom]{background:radial-gradient(circle at 50% 48%,var(--darkroom-center) 0%,var(--darkroom-mid) 55%,var(--darkroom-edge) 100%)}.pxs-stage[data-backdrop=paper]{background-color:var(--paper-base);background-image:radial-gradient(var(--paper-grid) 1px,transparent 1px),radial-gradient(circle at 50% 46%,var(--paper-center) 0%,var(--paper-mid) 72%,var(--paper-edge) 100%);background-size:12px 12px,100% 100%}.pxs-stage[data-backdrop=alpha]{background-color:var(--alpha-a);background-image:linear-gradient(45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(-45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(45deg,transparent 75%,var(--alpha-b) 75%),linear-gradient(-45deg,transparent 75%,var(--alpha-b) 75%);background-size:16px 16px;background-position:0 0,0 8px,8px -8px,-8px 0}.pxs-ground-line{position:absolute;left:-34%;right:-34%;top:var(--pxs-ground-top, 88%);height:1px;pointer-events:none;z-index:1;background:linear-gradient(90deg,transparent 0%,var(--darkroom-horizon) 22%,var(--darkroom-horizon) 78%,transparent 100%)}[data-backdrop=paper] .pxs-ground-line{height:0;background:none;border-top:1px dashed var(--paper-horizon)}[data-backdrop=alpha] .pxs-ground-line{display:none}.pxs-canvas{image-rendering:pixelated}.pxs-float{position:absolute;z-index:4;display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:var(--r-sm);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.pxs-backdrop-btn{flex:0 0 22px;width:22px;height:22px;padding:0;aspect-ratio:1;border:0;border-radius:50%;background:transparent;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color var(--dur-btn) var(--ease)}.pxs-backdrop-btn[aria-pressed=true]{box-shadow:inset 0 0 0 1.5px var(--accent)}.pxs-backdrop-btn .bd-swatch{flex:0 0 14px;width:14px;height:14px;aspect-ratio:1;border-radius:50%}.pxs-stage-rig-wrap{position:relative;z-index:2;display:inline-flex;align-items:center;justify-content:center;line-height:0}.pxs-swatch-dots{display:inline-flex;align-items:center;padding-left:4px}.pxs-swatch-dots i{width:8px;height:8px;border-radius:50%;display:block;margin-left:-4px;border:1px solid var(--shell)}.pxs-compass{display:inline-grid;grid-template-columns:repeat(3,20px);grid-template-rows:repeat(3,18px);gap:2px;padding:2px;border-radius:var(--r-sm);background:var(--surface);vertical-align:middle}.pxs-compass-cell{width:20px;height:18px;padding:0;border:0;border-radius:3px;font-family:var(--font-mono);font-size:8px;font-weight:600;letter-spacing:-.02em;color:var(--ink-2);background:transparent;display:inline-flex;align-items:center;justify-content:center;transition:background-color var(--dur-cell) var(--ease),color var(--dur-cell) var(--ease)}.pxs-compass-cell:hover:not(:disabled){background:var(--surface-active);color:var(--ink)}.pxs-compass-cell[aria-pressed=true]{background:var(--accent);color:var(--on-accent)}.pxs-compass-cell:disabled{opacity:.22;cursor:not-allowed}.pxs-compass-center{width:20px;height:18px;display:inline-flex;align-items:center;justify-content:center}.pxs-compass-center:after{content:"";width:4px;height:4px;border-radius:50%;background:var(--ink-3)}.pxs-pill{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 8px;border-radius:var(--r-pill);border:1px solid transparent;background:var(--surface);color:var(--ink-2);font:400 11px/1.45 var(--font-sans);cursor:pointer;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.pxs-pill[aria-pressed=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.pxs-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:30px;padding:0 12px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--surface);color:var(--ink);font:500 12px/1.45 var(--font-sans);cursor:pointer;transition:background-color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease)}.pxs-btn:hover:not(:disabled){background:var(--surface-hover);border-color:var(--line-strong)}.pxs-btn-primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600}.pxs-btn-primary:hover:not(:disabled){background:var(--accent-hover);border-color:var(--accent-hover)}.pxs-btn-outline{background:var(--accent-soft);border-color:var(--accent-ring);color:var(--accent)}.pxs-btn-ghost{background:transparent;border-color:transparent;color:var(--ink-2)}.pxs-btn:disabled,.pxs-pill:disabled{opacity:.42;cursor:not-allowed}.pxs-popover{background:var(--shell);color:var(--ink);border-radius:var(--r-lg);box-shadow:var(--shadow-pop);border:1px solid var(--line-strong)}.pxs-code-block{background:var(--canvas);color:var(--ink);border:1px solid var(--line);border-radius:var(--r-md);padding:12px;font:400 11.5px/1.55 var(--font-mono);font-variant-numeric:tabular-nums;white-space:pre-wrap;word-break:break-word;overflow-x:auto}.pxs-refine-input{height:30px;padding:0 8px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--shell);color:var(--ink);font:400 12px/1.45 var(--font-sans)}.pxs-refine-input::placeholder{color:var(--ink-3)}.pxs-conflict-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;background:var(--danger-soft);border-top:1px solid var(--danger);color:var(--ink);font:400 12px/1.45 var(--font-sans)}.pxs-toast{position:fixed;bottom:16px;left:50%;transform:translate(-50%);background:var(--ink);color:var(--canvas);border-radius:var(--r-pill);padding:8px 12px;box-shadow:var(--shadow-toast);pointer-events:none;font:500 12px/1.45 var(--font-sans);transition:opacity var(--dur-toast) var(--ease),transform var(--dur-toast) var(--ease)}.pxs-float-capsule{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 8px;border-radius:var(--r-pill);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink);font:400 11px/1.45 var(--font-sans)}.pxs-appearance-panel{position:absolute;top:12px;left:12px;z-index:5;display:flex;flex-direction:column;gap:8px;width:204px;padding:8px;border-radius:var(--r-md);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.pxs-appearance-panel.is-collapsed{width:auto;padding:0;border:0;background:transparent;backdrop-filter:none}.pxs-rail{flex:0 0 40px;width:40px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 0;background:var(--shell);border-left:1px solid var(--line);z-index:7}.pxs-rail-btn{position:relative;width:30px;height:30px;padding:0;border:1px solid transparent;border-radius:var(--r-sm);background:transparent;color:var(--ink-2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.pxs-rail-btn:hover:not(:disabled){background:var(--surface);color:var(--ink)}.pxs-rail-btn[aria-pressed=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.pxs-rail-btn:disabled{opacity:.42;cursor:not-allowed}.pxs-rail-dot{position:absolute;top:4px;right:4px;width:5px;height:5px;border-radius:50%;background:var(--accent);pointer-events:none}.pxs-drawer{flex:0 0 248px;width:248px;min-height:0;display:flex;flex-direction:column;background:var(--shell);color:var(--ink);border-left:1px solid var(--line);z-index:6}.pxs-drawer.is-floating{position:absolute;top:0;right:40px;bottom:0;width:252px;box-shadow:var(--shadow-pop);z-index:12}.pxs-drawer-head{flex:0 0 40px;height:40px;padding:0 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--line)}.pxs-drawer-title{font:600 12px/1.3 var(--font-sans);color:var(--ink)}.pxs-drawer-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:12px}.pxs-drawer-foot{flex:0 0 auto;padding:8px 12px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:8px}.pxs-drawer-sec{padding:8px;border-radius:var(--r-sm);background:var(--surface);border:1px solid var(--line);display:flex;flex-direction:column;gap:8px}.pxs-drawer-sec-title{font:600 11px/1.3 var(--font-sans);color:var(--ink-2)}.pxs-scrub-bar{position:relative;flex:1 1 auto;height:20px;display:flex;align-items:center;cursor:pointer;touch-action:none}.pxs-scrub-track{position:relative;width:100%;height:4px;border-radius:var(--r-pill);background:var(--line-strong);overflow:hidden}.pxs-scrub-fill{height:100%;background:var(--accent);border-radius:var(--r-pill)}.pxs-scrub-thumb{position:absolute;top:50%;width:10px;height:10px;border-radius:50%;background:var(--accent);border:1px solid var(--shell);transform:translate(-50%,-50%);pointer-events:none}.pxs-seg{display:inline-flex;padding:2px;border-radius:var(--r-sm);background:var(--canvas);border:1px solid var(--line);gap:2px}.pxs-seg button{flex:1 1 0;height:24px;padding:0 8px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink-2);font:500 11px/1.3 var(--font-sans);cursor:pointer;transition:background-color var(--dur-fast) var(--ease),color var(--dur-fast) var(--ease)}.pxs-seg button[aria-pressed=true]{background:var(--accent-soft);color:var(--accent)}.pxs-slider-row{display:flex;align-items:center;gap:4px}.pxs-slider-row input[type=range]{flex:1 1 auto;min-width:0;accent-color:var(--accent)}.pxs-nudge-btn{flex:0 0 24px;width:24px;height:24px;padding:0;border:1px solid var(--line);border-radius:var(--r-xs);background:var(--shell);color:var(--ink);font:500 12px/1 var(--font-mono);cursor:pointer;transition:background-color var(--dur-fast) var(--ease),border-color var(--dur-fast) var(--ease)}.pxs-nudge-btn:hover:not(:disabled){background:var(--surface-hover);border-color:var(--line-strong)}.pxs-json-box{margin:0;padding:8px;border-radius:var(--r-xs);background:var(--canvas);border:1px solid var(--line);color:var(--ink);font:400 10.5px/1.45 var(--font-mono);font-variant-numeric:tabular-nums;white-space:pre-wrap;word-break:break-word;overflow-x:auto;max-height:128px}@media (prefers-reduced-motion: reduce){*,*:before,*:after{transition-duration:.01ms!important;animation-duration:.01ms!important}}</style>\n<style id="pxs-workbench-css">.wb-main{flex:1 1 auto;min-height:0;min-width:0;display:flex;position:relative;overflow:hidden}.wb-stage-col{flex:1 1 auto;min-width:0;min-height:0;display:flex;flex-direction:column;position:relative}.wb-stage{flex:1 1 auto;min-height:0;width:100%;position:relative}#canvas{position:relative;z-index:2;display:block;width:auto;height:auto;image-rendering:pixelated;image-rendering:crisp-edges}#canvas[data-drag=true]{cursor:grab}#canvas[data-dragging=true]{cursor:grabbing}.wb-inspect-canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}.wb-app-head{display:flex;align-items:center;justify-content:space-between;gap:4px}.wb-app-title{font:600 11px/1.3 var(--font-sans);color:var(--float-ink)}.wb-app-collapse{width:22px;height:22px;padding:0;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink-2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer}.wb-app-collapse,.wb-t-btn,.wb-vfx-card,.wb-outline-btn,.code-tab,.menu-item{transition:background-color var(--dur-btn) var(--ease),color var(--dur-btn) var(--ease),border-color var(--dur-btn) var(--ease)}.wb-app-collapse:hover{background:var(--surface-hover);color:var(--float-ink)}.wb-app-chip{cursor:pointer;border:1px solid var(--float-line);font-weight:500;gap:6px;padding:0 10px}.wb-app-chip:hover{background:var(--surface-hover)}.pxs-appearance-panel[data-collapsed=true]{width:auto;padding:0;border:0;background:transparent;backdrop-filter:none}.wb-app-body{display:flex;flex-direction:column;gap:6px}.wb-app-row{display:flex;flex-direction:column;gap:2px;min-width:0}.wb-app-label{font:500 10.5px/1.2 var(--font-sans);color:var(--ink-2)}.wb-pal-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}.wb-pal-btn{height:26px;padding:0 6px;justify-content:center;gap:4px;font-size:10.5px}.wb-app-select{width:100%;height:26px;padding:0 6px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--surface);color:var(--ink);font:400 11px/1.3 var(--font-sans);cursor:pointer;transition:border-color var(--dur-btn) var(--ease),background-color var(--dur-btn) var(--ease)}.wb-app-select:hover:not(:disabled){border-color:var(--line-strong);background:var(--surface-hover)}.wb-headgear-reason{font-size:10px;line-height:1.3;color:var(--ink-2)}.wb-vfx-pill{width:100%;height:26px;justify-content:space-between;font-size:11px}.wb-pill-dot{width:6px;height:6px;border-radius:50%;background:var(--ink-3);flex-shrink:0}.pxs-pill[aria-pressed=true] .wb-pill-dot{background:var(--accent)}.wb-scene-capsule{position:absolute;top:12px;right:12px;z-index:5;gap:4px;padding:2px 4px;height:28px}.wb-sep{width:1px;height:14px;background:var(--float-line);flex-shrink:0}.wb-bd-row,.wb-zoom-row{display:inline-flex;align-items:center;gap:2px}.bd-swatch{width:14px;height:14px;border-radius:50%;display:block;border:1px solid var(--float-line)}.bd-darkroom{background:radial-gradient(circle at 35% 35%,var(--darkroom-center),var(--darkroom-edge))}.bd-paper{background:radial-gradient(circle at 35% 35%,var(--paper-center),var(--paper-edge))}.bd-alpha{background-color:var(--alpha-a);background-image:linear-gradient(45deg,var(--alpha-b) 25%,transparent 25%),linear-gradient(-45deg,var(--alpha-b) 25%,transparent 25%);background-size:6px 6px}.zoom-btn{height:22px;min-width:22px;padding:0 4px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--float-ink);font:600 12px/1 var(--font-sans);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background-color var(--dur-btn) var(--ease)}.zoom-btn:hover:not(:disabled){background:var(--surface-hover)}.zoom-readout{font-family:var(--font-mono);font-weight:500;font-size:11px;min-width:26px;font-variant-numeric:tabular-nums}.wb-bottom-stack{position:absolute;left:12px;right:12px;bottom:12px;z-index:5;display:flex;flex-direction:column;align-items:flex-start;gap:6px;pointer-events:none}.wb-bottom-stack>*{pointer-events:auto}.wb-action-compass{display:inline-flex;align-items:flex-end;gap:6px;flex-wrap:wrap;max-width:100%}.wb-motion-item{position:relative;display:inline-flex;align-items:center}.wb-action-btn{height:28px;padding:0 10px;gap:6px;background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink);font:500 11.5px/1.2 var(--font-sans);border-radius:var(--r-sm)}.wb-action-btn:hover:not(:disabled){background:var(--surface-hover)}.wb-action-menu{position:absolute;bottom:calc(100% + 4px);left:0;z-index:35;width:208px;max-height:264px;overflow-y:auto;padding:4px}.wb-compass-wrap{padding:2px;border-radius:var(--r-sm);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px)}.wb-compass-wrap .pxs-compass{background:transparent;padding:0}.wb-transport{width:100%;max-width:560px;display:flex;align-items:center;gap:6px;padding:4px 8px;border-radius:var(--r-md);background:var(--float-bg);border:1px solid var(--float-line);backdrop-filter:blur(8px);color:var(--float-ink)}.wb-t-btns{display:inline-flex;align-items:center;gap:2px;flex-shrink:0}.wb-t-btn{height:24px;min-width:24px;padding:0 5px;border:1px solid transparent;border-radius:var(--r-xs);background:transparent;color:var(--ink-2);font:500 11px/1 var(--font-sans);cursor:pointer;display:inline-flex;align-items:center;justify-content:center}.wb-t-btn:hover:not(:disabled){background:var(--surface-hover);color:var(--float-ink)}.wb-t-btn[aria-pressed=true]{color:var(--accent);background:var(--accent-soft);border-color:var(--accent-ring)}#play{color:var(--float-ink)}.wb-speed-select{height:24px;padding:0 4px;border:1px solid var(--float-line);border-radius:var(--r-xs);background:var(--surface);color:var(--ink);font:500 10.5px/1 var(--font-mono);font-variant-numeric:tabular-nums;cursor:pointer;flex-shrink:0}.wb-scrub-wrap{flex:1 1 auto;min-width:48px;display:flex;align-items:center;gap:4px}.wb-scrub-bar{position:relative;flex:1 1 auto;height:22px;display:flex;align-items:center;cursor:pointer;touch-action:none}.wb-scrub-ticks{position:absolute;inset:0;display:flex;align-items:center;pointer-events:auto}.wb-tick-btn{flex:1 1 0;height:100%;padding:0;border:0;background:transparent;cursor:pointer}.wb-frame-label{font-size:10.5px;color:var(--ink-2);white-space:nowrap;flex-shrink:0;min-width:52px;text-align:right}.wb-vfx-filters{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.wb-vfx-filters .pxs-pill{height:24px;padding:0 6px;font-size:10.5px}.wb-vfx-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.wb-vfx-card{display:flex;flex-direction:column;padding:0;border-radius:var(--r-xs);background:var(--surface);border:1px solid var(--line);overflow:hidden;cursor:pointer;text-align:left;color:var(--ink)}.wb-vfx-card:hover{border-color:var(--line-strong);background:var(--surface-hover)}.wb-vfx-card[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft)}.wb-vfx-thumb{height:42px;display:flex;align-items:center;justify-content:center;border-bottom:1px solid var(--line)}.wb-vfx-thumb canvas{image-rendering:pixelated}.wb-vfx-name{padding:3px 4px;font-size:9.5px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wb-field-row{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;color:var(--ink-2)}.wb-field-val{font-family:var(--font-mono);font-size:10.5px;color:var(--ink);font-variant-numeric:tabular-nums;min-width:30px;text-align:right}.wb-btn-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.wb-btn-row .pxs-btn{flex:1 1 0;height:26px;padding:0 8px;font-size:11px;white-space:nowrap}.wb-hint{font-size:10.5px;line-height:1.35;color:var(--ink-3)}.wb-outline-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}.wb-outline-btn{height:24px;padding:0 6px;border:1px solid var(--line);border-radius:var(--r-xs);background:var(--shell);color:var(--ink-2);font:500 10.5px/1 var(--font-sans);cursor:pointer;display:inline-flex;align-items:center;gap:4px}.wb-outline-btn[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}.wb-outline-sw{width:8px;height:8px;border-radius:50%;border:1px solid var(--line-strong);flex-shrink:0}.wb-hair-row{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.wb-hair-row .pxs-pill{height:24px;padding:0 6px;font-size:10.5px}.wb-export-modal{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:25;width:min(520px,calc(100% - 32px));max-height:min(560px,calc(100% - 32px));display:flex;flex-direction:column;overflow:hidden}.wb-export-stage{padding:12px;border-radius:var(--r-md);border:1px solid var(--line);overflow-x:auto;display:flex;align-items:center;justify-content:center;min-height:112px}.wb-export-stage canvas{image-rendering:pixelated;max-width:none}.menu-group-label{padding:4px 8px;font-size:11px;font-weight:600;color:var(--ink-3)}.menu-item{display:flex;width:100%;align-items:center;justify-content:space-between;gap:8px;padding:4px 8px;border:0;border-radius:var(--r-xs);background:transparent;color:var(--ink);font-size:12px;text-align:left;cursor:pointer}.menu-item:hover{background:var(--surface-hover)}.menu-item[aria-selected=true]{background:var(--accent-soft);color:var(--accent)}.popover-head{min-height:44px;padding:4px 8px 4px 16px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0}.popover-title{font-size:14px;font-weight:600}.popover-close{width:26px;height:26px;padding:0;font-size:14px;font-weight:400}.popover-body{padding:12px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:12px}.spec-grid{margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 16px}.spec-item{display:flex;flex-direction:column;gap:4px;min-width:0;padding:4px 0;border-bottom:1px solid var(--line)}.spec-key{font-size:11px;color:var(--ink-2)}.spec-val{margin:0;font-family:var(--font-mono);font-size:11px;font-variant-numeric:tabular-nums;color:var(--ink);overflow-wrap:anywhere}.shortcuts-title{font-size:11px;font-weight:600;color:var(--ink-2);margin-bottom:4px}.shortcut-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 0;font-size:11px;color:var(--ink-2)}.kbd{font-family:var(--font-mono);color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:var(--r-xs);padding:0 4px}.code-tabs{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.code-tab{height:28px;padding:0 8px;border:1px solid transparent;border-radius:var(--r-sm);background:transparent;color:var(--ink-2);font-size:12px;cursor:pointer}.code-tab[aria-selected=true]{background:var(--accent-soft);color:var(--accent);border-color:var(--accent-ring)}.code-body{padding:8px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:8px}#code-path{font-size:11px;color:var(--ink-2);font-family:var(--font-mono);overflow-wrap:anywhere;display:block}#code-snippet{display:block;max-height:240px;overflow:auto;margin:0;font-size:11.5px}.code-foot{padding:0 16px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px}#code-status{font-size:11px;color:var(--ink-2)}.wb-p,.wb-pk,.wb-pc{display:inline-flex;align-items:center}.wb-p{position:absolute;bottom:12px;right:12px;z-index:6;gap:4px;padding:3px 6px;border-radius:var(--r-md);background:var(--float-bg);border:1px solid var(--float-line);max-width:94%}.wb-pt,.wb-pc,.wb-pb{border:1px solid var(--line);border-radius:var(--r-xs)}.wb-pt,.wb-pc{height:22px;cursor:pointer;font:500 10px/1 inherit}.wb-pt{padding:0 7px;font-weight:600;flex-shrink:0}.wb-pk{flex-wrap:wrap;gap:3px}.wb-pc{gap:3px;padding:0 5px;background:var(--surface);color:var(--ink-2)}.wb-pc:hover{border-color:var(--line-strong);color:var(--ink)}.wb-pt[aria-pressed=true],.wb-pc[data-on=true]{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}.wb-pb{font:600 9.5px var(--font-mono);color:var(--ink);background:var(--shell);padding:1px 3px}.wb-pc[data-on=true] .wb-pb{color:var(--accent);border-color:var(--accent-ring)}@media(max-width:1080px){.wb-p{bottom:82px;left:12px;right:auto}}#stage[data-play=true] .pxs-ground-line{left:-45vw;right:-45vw}#stage[data-play=true][data-play-2d=true] .pxs-ground-line{opacity:0}</style>\n</head><body><main id="app" data-mode="aux_pane"><header id="topbar" class="topbar"><div class="topbar-left"><button id="back-to-hub" type="button" class="pxs-btn pxs-btn-ghost header-btn" hidden>← Global Hub</button><div id="aux-switcher" class="aux-switcher"><button id="rig-switcher-btn" type="button" class="switcher-btn" aria-haspopup="listbox" aria-expanded="false"><canvas id="switcher-avatar" width="24" height="24" aria-hidden="true"></canvas><span id="switcher-label">PXS Studio</span><span class="switcher-chevron"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 6 8 10 12 6"></polyline></svg></span></button><div id="rig-switcher-menu" class="pxs-popover switcher-menu" role="listbox" hidden></div></div><div id="hub-brand" class="hub-brand" hidden><span class="hub-mark" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="4" height="4" rx="0.5"></rect><rect x="9" y="3" width="4" height="4" rx="0.5"></rect><rect x="3" y="9" width="4" height="4" rx="0.5"></rect><rect x="9" y="9" width="4" height="4" rx="0.5"></rect></svg></span><strong id="hub-title" class="hub-title">PXS Global Hub</strong><span id="hub-version" class="hub-ver pxs-mono" translate="no"></span><span id="hub-subtitle" class="hub-subtitle"></span></div><span id="status" role="status" aria-live="polite"></span></div><div class="topbar-right"><button id="refresh" type="button" class="pxs-btn pxs-btn-ghost icon-btn"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.3-3.4"></path><polyline points="13 2.5 13 5.5 10 5.5"></polyline></svg></button><button id="details-toggle" type="button" class="pxs-btn pxs-btn-ghost header-btn" aria-expanded="false">ⓘ Details</button><button id="code-toggle" type="button" class="pxs-btn header-btn" aria-expanded="false">Get Code</button></div></header><div id="body-wrap" class="wb-main"><div class="wb-stage-col"><div id="save-conflict" class="pxs-conflict-banner" role="alert" hidden><span id="save-conflict-msg"></span><button id="save-conflict-reload" type="button" class="pxs-btn" style="flex-shrink:0"></button></div><div id="stage" class="pxs-stage wb-stage" data-backdrop="darkroom"><div id="stage-rig-wrap" class="pxs-stage-rig-wrap"><canvas id="canvas" class="pxs-canvas" width="192" height="240"></canvas><div class="pxs-ground-line" aria-hidden="true"></div></div><canvas id="inspect-canvas" class="wb-inspect-canvas" width="640" height="560" aria-hidden="true" hidden></canvas><div id="appearance-panel" class="pxs-appearance-panel" data-collapsed="false"><button id="appearance-chip" type="button" class="pxs-float-capsule wb-app-chip" aria-expanded="true" hidden><span id="appearance-chip-label">Appearance</span><span id="appearance-chip-swatches" class="pxs-swatch-dots" aria-hidden="true"></span><span aria-hidden="true">▸</span></button><div id="appearance-body" class="wb-app-body"><div class="wb-app-head"><span id="appearance-title" class="wb-app-title">Appearance</span><button id="appearance-collapse" type="button" class="wb-app-collapse">‹</button></div><div class="wb-app-row"><span id="palette-label" class="wb-app-label">Palette</span><div id="palette-group" class="wb-pal-grid" role="group"></div></div><div id="outfit-group" class="wb-app-row" hidden><label id="outfit-label" class="wb-app-label" for="outfit">Outfit</label><select id="outfit" class="wb-app-select"></select></div><div id="weapon-group" class="wb-app-row" hidden><label id="weapon-label" class="wb-app-label" for="weapon-select">Weapon</label><select id="weapon-select" class="wb-app-select"></select></div><div id="headgear-group" class="wb-app-row" hidden><label id="headgear-label" class="wb-app-label" for="headgear-select">Headgear</label><select id="headgear-select" class="wb-app-select"></select><span id="headgear-reason" class="wb-headgear-reason" hidden></span></div><button id="vfx-toggle" type="button" class="pxs-pill wb-vfx-pill" aria-pressed="false" hidden><span id="vfx-label">VFX</span><span class="wb-pill-dot" aria-hidden="true"></span></button></div></div><div id="scene-capsule" class="pxs-float wb-scene-capsule"><div id="backdrop-group" class="wb-bd-row" role="group"><button id="backdrop-darkroom" type="button" class="pxs-backdrop-btn" aria-pressed="true"><span class="bd-swatch bd-darkroom"></span></button><button id="backdrop-paper" type="button" class="pxs-backdrop-btn" aria-pressed="false"><span class="bd-swatch bd-paper"></span></button><button id="backdrop-alpha" type="button" class="pxs-backdrop-btn" aria-pressed="false"><span class="bd-swatch bd-alpha"></span></button></div><span class="wb-sep" aria-hidden="true"></span><div id="zoom-group" class="wb-zoom-row" role="group"><button id="zoom-out" type="button" class="zoom-btn">−</button><button id="zoom-auto" type="button" class="zoom-btn zoom-readout"><span id="zoom-label" class="pxs-mono" translate="no">2×</span></button><button id="zoom-in" type="button" class="zoom-btn">+</button></div></div><div id="wb-bottom-stack" class="wb-bottom-stack"><div id="wb-action-compass" class="wb-action-compass"><div id="motion-group" class="wb-motion-item"><button id="action-toggle" type="button" class="pxs-btn wb-action-btn" aria-haspopup="listbox" aria-expanded="false">Idle</button><span id="action-static" class="pxs-float-capsule" translate="no" hidden></span><div id="action-menu" class="pxs-popover wb-action-menu" role="listbox" hidden></div></div><div id="direction-group" class="wb-motion-item" hidden><div id="compass-wrap" class="wb-compass-wrap"><div id="compass" class="pxs-compass" role="group"></div></div></div></div><div id="transport-bar" class="wb-transport" role="group"><div class="wb-t-btns"><button id="play" type="button" class="wb-t-btn">Pause</button><button id="prev-frame" type="button" class="wb-t-btn">‹</button><button id="step" type="button" class="wb-t-btn">›</button><button id="flip" type="button" class="wb-t-btn" aria-pressed="false">⇄</button><select id="speed-select" class="wb-speed-select"></select><button id="loop-toggle" type="button" class="wb-t-btn" aria-pressed="false">↻</button></div><div class="wb-scrub-wrap"><div id="scrub-bar" class="pxs-scrub-bar wb-scrub-bar" role="slider" aria-valuemin="1" aria-valuemax="1" aria-valuenow="1"><div class="pxs-scrub-track"><div id="scrub-fill" class="pxs-scrub-fill" style="width:0%"></div></div><span id="scrub-thumb" class="pxs-scrub-thumb" style="left:0%"></span><div id="timeline" class="wb-scrub-ticks" role="group"></div></div><span id="frame-label" class="pxs-mono wb-frame-label" translate="no">Frame 1 / 1</span></div></div></div></div><footer id="copilot-footer" class="copilot-footer"><div id="refine-composer" class="refine-composer" hidden><div id="refine-tags" class="refine-chips" role="group"><button type="button" id="refine-tag-silhouette" class="pxs-pill refine-chip" aria-pressed="false"></button><button type="button" id="refine-tag-motion" class="pxs-pill refine-chip" aria-pressed="false"></button><button type="button" id="refine-tag-colors" class="pxs-pill refine-chip" aria-pressed="false"></button><button type="button" id="refine-tag-outfit" class="pxs-pill refine-chip" aria-pressed="false"></button></div><div class="refine-input-row"><input id="refine-input" class="pxs-refine-input" type="text" maxlength="300" aria-invalid="false" /><button id="refine-send" type="button" class="pxs-btn pxs-btn-primary">Send</button><button id="refine-close" type="button" class="pxs-btn pxs-btn-ghost icon-btn">×</button></div></div><div class="copilot-actions"><button id="use-in-project" type="button" class="pxs-btn pxs-btn-primary">Use in Project</button><button id="refine-toggle" type="button" class="pxs-btn" aria-expanded="false">Refine…</button><span id="feedback-status" role="status" aria-live="polite"></span></div></footer></div><aside id="wb-drawer" class="pxs-drawer" data-drawer="none" data-floating="false" hidden><div class="pxs-drawer-head"><strong id="wb-drawer-title" class="pxs-drawer-title"></strong><button id="wb-drawer-close" type="button" class="pxs-btn pxs-btn-ghost popover-close">×</button></div><div id="wb-panel-vfx" class="pxs-drawer-body" hidden><div id="wb-vfx-filters" class="wb-vfx-filters" role="group"></div><div id="wb-vfx-grid" class="wb-vfx-grid"></div><div id="wb-vfx-empty" class="wb-hint"></div><div id="wb-vfx-controls" class="pxs-drawer-sec" hidden><div class="wb-field-row"><label id="wb-vfx-socket-label" for="wb-vfx-socket">Socket</label><select id="wb-vfx-socket" class="wb-app-select" style="width:120px"></select></div><div class="wb-field-row"><span id="wb-vfx-layer-label">Layer</span><div class="pxs-seg" style="width:120px"><button id="wb-vfx-layer-back" type="button" aria-pressed="false">Back</button><button id="wb-vfx-layer-front" type="button" aria-pressed="true">Front</button></div></div><div class="wb-field-row"><span id="wb-vfx-trigger-label">Trigger</span><span id="wb-vfx-trigger-val" class="wb-field-val">0</span></div><div class="pxs-slider-row"><input id="wb-vfx-trigger" type="range" min="0" max="3" step="1" value="0" /></div><div class="wb-field-row"><span>dx</span><span id="wb-vfx-dx-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-vfx-dx-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-vfx-dx" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-vfx-dx-plus" type="button" class="pxs-nudge-btn">+</button></div><div class="wb-field-row"><span>dy</span><span id="wb-vfx-dy-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-vfx-dy-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-vfx-dy" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-vfx-dy-plus" type="button" class="pxs-nudge-btn">+</button></div><button id="wb-vfx-clear" type="button" class="pxs-btn" style="height:26px;font-size:11px">Clear</button><code id="wb-vfx-json" class="pxs-json-box" translate="no"></code><div class="wb-btn-row"><button id="wb-vfx-copy" type="button" class="pxs-btn pxs-btn-outline">Copy JSON</button><button id="wb-vfx-send" type="button" class="pxs-btn pxs-btn-primary" hidden>Send</button><button id="wb-vfx-save" type="button" class="pxs-btn pxs-btn-primary" hidden>Save</button></div><span id="wb-vfx-send-hint" class="wb-hint"></span></div></div><div id="wb-panel-tweak" class="pxs-drawer-body" hidden><div id="wb-tweak-empty" class="wb-hint" hidden></div><div id="wb-tweak-body" style="display:flex;flex-direction:column;gap:8px"><div class="pxs-drawer-sec"><label id="wb-tweak-gear-label" class="wb-app-label" for="wb-tweak-gear">Target gear</label><select id="wb-tweak-gear" class="wb-app-select"></select><span id="wb-tweak-drag-hint" class="wb-hint"></span></div><div class="pxs-drawer-sec"><div class="wb-field-row"><span>dx</span><span id="wb-tweak-dx-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-tweak-dx-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-tweak-dx" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-tweak-dx-plus" type="button" class="pxs-nudge-btn">+</button></div><div class="wb-field-row"><span>dy</span><span id="wb-tweak-dy-val" class="wb-field-val">0px</span></div><div class="pxs-slider-row"><button id="wb-tweak-dy-minus" type="button" class="pxs-nudge-btn">−</button><input id="wb-tweak-dy" type="range" min="-32" max="32" step="1" value="0" /><button id="wb-tweak-dy-plus" type="button" class="pxs-nudge-btn">+</button></div><div class="wb-field-row"><span id="wb-tweak-layer-label">Layer</span><div class="pxs-seg" style="width:120px"><button id="wb-tweak-layer-back" type="button" aria-pressed="false">Back</button><button id="wb-tweak-layer-front" type="button" aria-pressed="false">Front</button></div></div></div><div class="pxs-drawer-sec"><div class="wb-field-row"><span id="wb-tweak-outline-title">1px Outline</span><button id="wb-tweak-outline-toggle" type="button" class="pxs-pill" style="height:22px;font-size:10.5px" aria-pressed="false">Off</button></div><div id="wb-tweak-outline-presets" class="wb-outline-grid" role="group"></div></div><div class="pxs-drawer-sec"><span id="wb-tweak-hair-title" class="wb-app-label">Hair Layers</span><span id="wb-tweak-hair-empty" class="wb-hint"></span><div id="wb-tweak-hair-row" class="wb-hair-row" hidden></div></div><div class="wb-btn-row"><button id="wb-tweak-compare" type="button" class="pxs-btn" aria-pressed="false">Compare</button><button id="wb-tweak-reset" type="button" class="pxs-btn">Reset</button></div><code id="wb-tweak-json" class="pxs-json-box" translate="no"></code><div class="wb-btn-row"><button id="wb-tweak-copy" type="button" class="pxs-btn pxs-btn-outline">Copy Delta</button><button id="wb-tweak-send" type="button" class="pxs-btn pxs-btn-primary" hidden>Send</button><button id="wb-tweak-save" type="button" class="pxs-btn pxs-btn-primary" hidden>Save</button></div><span id="wb-tweak-send-hint" class="wb-hint"></span></div></div></aside><nav id="wb-rail" class="pxs-rail"><button id="rail-vfx" type="button" class="pxs-rail-btn" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2 9.2 6.2 13.2 7.4 9.2 8.6 8 12.6 6.8 8.6 2.8 7.4 6.8 6.2Z"></path><circle cx="12.5" cy="3.5" r="0.7" fill="currentColor" stroke="none"></circle></svg><span id="rail-vfx-dot" class="pxs-rail-dot" hidden></span></button><button id="rail-tweak" type="button" class="pxs-rail-btn" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2.5" y1="4.5" x2="13.5" y2="4.5"></line><circle cx="6" cy="4.5" r="1.5" fill="var(--shell)"></circle><line x1="2.5" y1="8" x2="13.5" y2="8"></line><circle cx="10.5" cy="8" r="1.5" fill="var(--shell)"></circle><line x1="2.5" y1="11.5" x2="13.5" y2="11.5"></line><circle cx="5" cy="11.5" r="1.5" fill="var(--shell)"></circle></svg><span id="rail-tweak-dot" class="pxs-rail-dot" hidden></span></button><button id="rail-onion" type="button" class="pxs-rail-btn" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6.2" cy="8" r="4"></circle><circle cx="9.8" cy="8" r="4"></circle></svg></button><button id="rail-inspect" type="button" class="pxs-rail-btn" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="4.5"></circle><line x1="8" y1="1.8" x2="8" y2="4"></line><line x1="8" y1="12" x2="8" y2="14.2"></line><line x1="1.8" y1="8" x2="4" y2="8"></line><line x1="12" y1="8" x2="14.2" y2="8"></line></svg></button><button id="rail-export" type="button" class="pxs-rail-btn" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 5.5h2l1.2-2h4.6l1.2 2h2a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z"></path><circle cx="8" cy="9" r="2.2"></circle></svg></button></nav></div><nav id="hub-tabbar" class="hub-tabbar" hidden><div id="hub-tabs" class="hub-tabs" role="tablist"><button id="hub-tab-global" type="button" class="hub-tab" role="tab" data-hub-tab="global" aria-controls="hub-panel-global" aria-selected="true" tabindex="0"><span id="hub-tab-global-label"></span></button><button id="hub-tab-workspace" type="button" class="hub-tab" role="tab" data-hub-tab="workspace" aria-controls="hub-panel-workspace" aria-selected="false" tabindex="-1"><span id="hub-tab-workspace-label"></span><span id="hub-tab-workspace-count" class="hub-tab-count pxs-mono" translate="no" hidden>0</span></button></div></nav><section id="hub" class="hub-view" hidden><div id="hub-panel-global" class="hub-panel" role="tabpanel" aria-labelledby="hub-tab-global"><div class="hub-sec"><div class="hub-sec-head"><div class="hub-sec-title"><h2 id="hub-pipelines-title"></h2><span id="hub-pipelines-desc" class="hub-sec-desc"></span></div></div><div id="hub-pipelines-grid" class="hub-pipelines-grid"></div></div><div class="hub-sec"><div class="hub-sec-head"><div class="hub-sec-title"><h2 id="hub-modular-title"></h2><span id="hub-modular-desc" class="hub-sec-desc"></span></div></div><div id="hub-modular-grid" class="hub-modular-grid"></div></div><div class="hub-sec"><div class="hub-sec-head"><div class="hub-sec-title"><h2 id="hub-tmpl-title"></h2><span id="hub-tmpl-desc" class="hub-sec-desc"></span></div></div><div id="hub-tmpl-grid" class="hub-tmpl-groups"></div></div><div class="hub-sec"><div class="hub-sec-head"><div class="hub-sec-title"><h2 id="hub-skills-title"></h2><span id="hub-skills-desc" class="hub-sec-desc"></span></div></div><div id="hub-skills-grid" class="hub-skills-grid"></div></div><div class="hub-sec"><div class="hub-sec-head"><div class="hub-sec-title"><h2 id="hub-vfx-title"></h2><span id="hub-vfx-desc" class="hub-sec-desc"></span></div><div id="hub-vfx-filters" class="hub-filters" role="group"></div></div><div id="hub-vfx-grid" class="hub-vfx-grid"></div></div><div class="hub-sec"><div class="hub-sec-head"><div class="hub-sec-title"><h2 id="hub-ref-title"></h2></div></div><div class="hub-ref-grid"><div class="hub-ref-card"><h3 id="hub-actions-title"></h3><div id="hub-actions-list" class="hub-actions-grid"></div></div><div class="hub-ref-card"><h3 id="hub-luts-title"></h3><div id="hub-luts-list" style="display:flex;flex-direction:column;gap:8px"></div></div></div></div></div><div id="hub-panel-workspace" class="hub-panel" role="tabpanel" aria-labelledby="hub-tab-workspace" hidden><div id="hub-workspace-section" class="hub-sec"><div class="hub-sec-head"><div class="hub-sec-title"><h2 id="hub-workspace-title"></h2><span id="hub-workspace-desc" class="hub-sec-desc"></span></div><button id="hub-workspace-refresh" type="button" class="pxs-btn header-btn"></button></div><div id="hub-workspace-grid" class="hub-tmpl-grid" hidden></div><div id="hub-workspace-empty" class="hub-empty"><h3 id="hub-workspace-empty-title" class="hub-empty-title"></h3><p id="hub-workspace-empty-desc" class="hub-empty-desc"></p></div></div></div></section><div id="overlay-scrim" hidden></div><div id="export-modal" class="pxs-popover wb-export-modal" role="dialog" hidden><div class="popover-head"><strong id="export-title" class="popover-title"></strong><button id="export-close" type="button" class="pxs-btn pxs-btn-ghost popover-close">×</button></div><div class="popover-body"><div class="wb-field-row"><span id="export-format-label"></span><div class="pxs-seg" style="width:176px"><button id="export-fmt-png" type="button" aria-pressed="true">PNG</button><button id="export-fmt-gif" type="button" aria-pressed="false">GIF</button></div></div><div class="wb-field-row"><span id="export-scale-label"></span><div class="pxs-seg" style="width:140px"><button id="export-scale-1" type="button" aria-pressed="false">1×</button><button id="export-scale-2" type="button" aria-pressed="true">2×</button><button id="export-scale-4" type="button" aria-pressed="false">4×</button></div></div><div id="export-stage" class="pxs-stage wb-export-stage" data-backdrop="darkroom"><canvas id="export-canvas" class="pxs-canvas" width="128" height="64"></canvas></div><div class="wb-field-row"><span id="export-meta" class="pxs-mono" translate="no"></span><button id="export-download" type="button" class="pxs-btn pxs-btn-primary"></button></div></div></div><div id="vfx-modal" class="pxs-popover hub-modal" role="dialog" hidden><div class="popover-head"><span id="vfx-modal-title" class="popover-title"></span><button id="vfx-modal-close" type="button" class="pxs-btn pxs-btn-ghost popover-close">×</button></div><div class="popover-body"><div id="vfx-modal-stage" class="pxs-stage hub-modal-stage" data-backdrop="darkroom"><canvas id="vfx-modal-canvas" class="pxs-canvas" width="128" height="128"></canvas></div><div class="hub-modal-row"><span id="vfx-modal-meta" class="pxs-mono" style="font-size:11px;color:var(--ink-2)" translate="no"></span><div class="hub-modal-actions"><button id="vfx-speed-toggle" type="button" class="pxs-pill" aria-pressed="false">0.5×</button><button id="vfx-bd-toggle" type="button" class="pxs-pill" aria-pressed="false"></button></div></div><code id="vfx-modal-json" class="pxs-json-box" style="display:block" translate="no"></code><div class="hub-modal-actions"><button id="vfx-copy-id" type="button" class="pxs-btn"></button><button id="vfx-copy-bind" type="button" class="pxs-btn pxs-btn-primary"></button></div></div></div><div id="tmpl-modal" class="pxs-popover hub-modal" role="dialog" hidden><div class="popover-head"><div style="display:flex;align-items:center;gap:8px;min-width:0"><span id="tmpl-modal-title" class="popover-title pxs-truncate"></span><span id="tmpl-modal-badge" class="hub-ref-pill"></span></div><button id="tmpl-modal-close" type="button" class="pxs-btn pxs-btn-ghost popover-close">×</button></div><div class="popover-body"><div id="tmpl-modal-stage" class="pxs-stage hub-modal-stage" data-backdrop="darkroom"><canvas id="tmpl-modal-canvas" class="pxs-canvas" width="128" height="148"></canvas><div class="pxs-ground-line" aria-hidden="true"></div></div><div id="tmpl-modal-caps" style="font-size:11.5px;color:var(--ink-2)"></div><code id="tmpl-modal-cli" class="pxs-code-block" translate="no" style="padding:8px;font-size:11px"></code><div class="hub-modal-actions"><button id="tmpl-open-wb" type="button" class="pxs-btn pxs-btn-primary"></button><button id="tmpl-copy-prompt" type="button" class="pxs-btn"></button><button id="tmpl-copy-cli" type="button" class="pxs-btn"></button></div></div></div><div id="hub-toast" class="pxs-toast hub-toast" role="status" aria-live="polite" hidden></div><div id="details-popover" class="pxs-popover details-popover" role="dialog" hidden><div class="popover-head"><span id="details-title" class="popover-title">Details</span><button id="details-close" type="button" class="pxs-btn pxs-btn-ghost popover-close">×</button></div><div class="popover-body"><dl id="details-specs" class="spec-grid"></dl><div id="details-shortcuts"></div></div></div><div id="code-drawer" class="pxs-popover code-drawer" role="dialog" hidden><div class="popover-head"><div class="code-tabs" role="tablist"><button id="code-tab-html" type="button" class="code-tab" role="tab" aria-selected="true">HTML &lt;pxs-rig&gt;</button><button id="code-tab-js" type="button" class="code-tab" role="tab" aria-selected="false">JavaScript</button><button id="code-tab-react" type="button" class="code-tab" role="tab" aria-selected="false">React</button></div><button id="code-close" type="button" class="pxs-btn pxs-btn-ghost popover-close">×</button></div><div class="code-body"><span id="code-path" translate="no"></span><code id="code-snippet" class="pxs-code-block" translate="no"></code></div><div class="code-foot"><span class="rel-note" id="code-rel-note"></span><span id="code-status" role="status" aria-live="polite"></span><button id="code-copy" type="button" class="pxs-btn pxs-btn-outline header-btn">Copy</button></div></div></main><script>var PXSStudioUI=(()=>{var Dn=Object.defineProperty;var oo=Object.getOwnPropertyDescriptor;var so=Object.getOwnPropertyNames;var lo=Object.prototype.hasOwnProperty;var co=(e,n,t)=>n in e?Dn(e,n,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[n]=t;var uo=(e,n)=>{for(var t in n)Dn(e,t,{get:n[t],enumerable:!0})},fo=(e,n,t,r)=>{if(n&&typeof n=="object"||typeof n=="function")for(let i of so(n))!lo.call(e,i)&&i!==t&&Dn(e,i,{get:()=>n[i],enumerable:!(r=oo(n,i))||r.enumerable});return e};var po=e=>fo(Dn({},"__esModule",{value:!0}),e);var E=(e,n,t)=>co(e,typeof n!="symbol"?n+"":n,t);var os={};uo(os,{ACTION_CATEGORY_SPECS:()=>Sa,HUB_SKILLS:()=>va,MAX_ZOOM:()=>Rt,MODULAR_RECIPE_SPECS:()=>Ea,PERSPECTIVE_LABELS:()=>Zr,PIPELINE_SPECS:()=>Ma,RigPlayer:()=>qt,SHARED_LUT_STRIPS:()=>Ca,STARTER_DIRECTION_GROUPS:()=>wa,STARTER_TEMPLATE_SPECS:()=>ka,VFX_FILTER_KEYS:()=>Xn,buildDetailsSpecs:()=>ia,buildFramePlan:()=>ct,buildModularPrompt:()=>Oa,buildRigSourceRef:()=>kn,buildShortcutHints:()=>ra,buildStarterPrompt:()=>Ia,buildUserMessagePayload:()=>wn,buildVfxBindJson:()=>Lt,canSendChatMessage:()=>Ki,clampZoom:()=>xn,copyTextWithFallback:()=>Sn,createBridge:()=>ji,createCodeDrawer:()=>na,createDetailsPopover:()=>aa,createI18n:()=>Qi,createRefineComposer:()=>la,createStageModel:()=>ea,createWorkbench:()=>Da,decodeVfxAsset:()=>Un,defaultStageMaterial:()=>Yn,formatJsonCompact:()=>Tt,isBuiltinRigSource:()=>jr,markUntranslated:()=>zn,paletteDisplayName:()=>jn,renderFramePlan:()=>tn,renderRigThumbnailCanvas:()=>ba,resolveLocale:()=>Kn,rigDisplayTitle:()=>qi,sanitizeIdentifier:()=>ce,translate:()=>V,vfxDisplayName:()=>Jn,vfxMatchesFilter:()=>qn});var Tr=["S","SE","E","NE","N","NW","W","SW"],Re="original",Rt=6,Fr=[.25,.5,1,1.5,2],_i=["auto","charcoal","umber","chalk"],pt=4096,ot=16*1024*1024,Gn=4096,Hn=4096,mo={charcoal:"#1c1f26",umber:"#3b2616",chalk:"#f1efe9"};function xn(e,n=1,t=6){let r=Number(e);return Number.isFinite(r)?Math.max(n,Math.min(t,Math.round(r))):n}function Jt(e,n){return!e||e==="none"?null:e==="auto"?n==="paper"?"#231a10":"#090b10":mo[e]??null}function Ot(e,n,t,r){let i=typeof e=="number"&&Number.isFinite(e)&&e>0?Math.floor(e):n;if(i>r)throw new Error(`${t} ${i} exceeds the ${r} pixel limit`);return i}function Ar(e,n,t,r){let i=typeof n.height=="number"&&Number.isFinite(n.height)&&n.height>0&&n.height<=pt?Math.floor(n.height):t,a=Ot(e,i,`${r} cell`,pt),o=Ot(n.width,a,`${r} strip width`,ot),d=Ot(n.height,a,`${r} strip height`,pt);if(o*d>ot)throw new Error(`${r} strip dimensions ${o}x${d} exceed the ${ot} pixel limit`);let s=Math.max(1,Math.floor(o/a));if(s>Gn)throw new Error(`${r} frame count ${s} exceeds the ${Gn} frame limit`);return{cell:a,stripWidth:o,stripHeight:d,frameCount:s}}function ho(e){let n=atob(String(e||"")),t=new Uint8Array(n.length);for(let r=0;r<n.length;r++)t[r]=n.charCodeAt(r);return t}function $n(e,n){let t=typeof e.codec=="string"&&e.codec.length>0?e.codec:"raw-b64/1",r=ho(typeof e.indices=="string"?e.indices:"");if(t==="raw-b64/1"){if(typeof n=="number"&&r.length!==n)throw new Error("raw-b64/1 length mismatch");if(r.length>ot)throw new Error(`decoded sprite length ${r.length} exceeds the ${ot} pixel limit`);return r}if(t!=="rle-b64/1")throw new Error("Unsupported indices codec: "+String(t));if(r.length%2!==0)throw new Error("rle-b64/1 truncated run/value pair");let i;if(typeof n=="number"){if(!Number.isInteger(n)||n<0||n>ot)throw new Error(`declared sprite length ${n} exceeds the ${ot} pixel limit`);i=n}else if(i=go(r),i>ot)throw new Error(`RLE decoded length ${i} exceeds the ${ot} pixel limit`);let a=new Uint8Array(i),o=0;for(let d=0;d<r.length;d+=2){let s=r[d],u=r[d+1];if(s===0)throw new Error("rle-b64/1 invalid zero run");if(o+s>i)throw new Error("rle-b64/1 overrun");a.fill(u,o,o+s),o+=s}if(o!==i)throw new Error("rle-b64/1 decoded length mismatch");return a}function go(e){let n=0;for(let t=0;t<e.length;t+=2)n+=e[t];return n}var Lr={W:"E",SW:"SE",NW:"NE"};function It(e){return!!(e&&e.strip&&typeof e.strip.indices=="string")}function _r(e,n){if(!e||!e.directions||typeof e.directions!="object"||!n||Object.prototype.hasOwnProperty.call(e.directions,n)&&It(e.directions[n]))return null;let t=Object.prototype.hasOwnProperty.call(Lr,n)?Lr[n]:"";return t&&Object.prototype.hasOwnProperty.call(e.directions,t)&&It(e.directions[t])?t:null}function Ge(e){if(!e||!e.directions||typeof e.directions!="object")return[];let n=Object.keys(e.directions).filter(r=>It(e.directions[r]));for(let[r,i]of Object.entries(Lr))!n.includes(r)&&Object.prototype.hasOwnProperty.call(e.directions,i)&&It(e.directions[i])&&n.push(r);let t=Tr.filter(r=>n.includes(r));for(let r of n)t.includes(r)||t.push(r);return t}function lt(e){return e&&e.actions&&typeof e.actions=="object"?Object.keys(e.actions):[]}function mt(e,n,t){let r=lt(e);if(r.length===0)return null;let i=n&&r.includes(n)?n:r.includes("idle")?"idle":r[0],a=e.actions[i];if(!a||typeof a!="object")return null;if(a.strip&&typeof a.strip.indices=="string")return{action:a,actionName:i,directionKey:null,mirrored:!1,mirrorSource:null,entry:a,strip:a.strip,outfitSource:a.outfits&&typeof a.outfits=="object"?a.outfits:{}};if(a.directions&&typeof a.directions=="object"){let o=Object.keys(a.directions);if(o.length===0)return null;if(t){if(Object.prototype.hasOwnProperty.call(a.directions,t)&&It(a.directions[t])){let f=a.directions[t];return{action:a,actionName:i,directionKey:t,mirrored:!1,mirrorSource:null,entry:f,strip:f.strip,outfitSource:f.outfits&&typeof f.outfits=="object"?f.outfits:a.outfits||{}}}let u=_r(a,t);if(u){let f=a.directions[u];if(It(f))return{action:a,actionName:i,directionKey:t,mirrored:!0,mirrorSource:u,entry:f,strip:f.strip,outfitSource:f.outfits&&typeof f.outfits=="object"?f.outfits:a.outfits||{}}}}let d=o.includes("S")?"S":o[0],s=[d,...o.filter(u=>u!==d)];for(let u of s){let f=a.directions[u];if(It(f))return{action:a,actionName:i,directionKey:u,mirrored:!1,mirrorSource:null,entry:f,strip:f.strip,outfitSource:f.outfits&&typeof f.outfits=="object"?f.outfits:a.outfits||{}}}}return null}function bo(e,n,t){let r=Object.keys(n.outfitSource||{}),i=typeof t=="string"?t.trim():"",a="";i==="base"||i==="none"?a="":i&&r.includes(i)?a=i:typeof e.defaultOutfit=="string"&&r.includes(e.defaultOutfit)&&(a=e.defaultOutfit);let o=a&&n.outfitSource[a]||null;a&&!o&&(a="");let d=a&&e.outfits?e.outfits[a]:void 0,s=d&&d.composition==="complete"?"complete":"layered";return{id:a,composition:s,set:o}}function st(e,n,t){let r=typeof e=="string"&&e.length>0?e:Re,i=n&&n.luts?n.luts[r]:void 0;if(Array.isArray(i))return i;let a=t&&t.luts?t.luts[r]:void 0;return Array.isArray(a)?a:n&&Array.isArray(n.palette)?n.palette:t&&Array.isArray(t.palette)?t.palette:[]}function Bn(e,n){let t=Ot(e.width,0,"sprite width",pt),r=Ot(e.height,0,"sprite height",pt);if(!t||!r)throw new Error("indexed sprite is missing width or height");if(typeof e.indices!="string")throw new Error("indexed sprite is missing indices");let i=$n(e,t*r),a=typeof e.transparentIndex=="number"?e.transparentIndex:n;return{width:t,height:r,indices:i,transparentIndex:a}}function Pr(e,n,t,r,i){let a=new Uint8Array(r*i);for(let o=0;o<i;o++)for(let d=0;d<r;d++){let s=t+d;a[o*r+d]=s>=0&&s<n?e[o*n+s]??0:0}return a}function Pi(e,n,t){let r=Array.isArray(e.sockets)&&e.sockets.length>0?e.sockets:Array.isArray(n.sockets)?n.sockets:[];if(r.length===0)return{};let i=r.find(a=>a&&a.frame===t+1)||r.find(a=>a&&a.frame===t)||r[t]||r[0];return i&&i.sockets&&typeof i.sockets=="object"?i.sockets:{}}function Dr(e,n){if(!e||typeof e!="object")return[];let t=[];for(let r of Object.keys(e)){let i=e[r];if(!i||!i.sprite||typeof i.sprite.indices!="string")continue;let a=typeof i.id=="string"&&i.id.length>0?i.id:r,o=typeof i.label=="string"&&i.label.trim().length>0?i.label:a,d=typeof i.socket=="string"?i.socket:"";t.push({id:a,label:o,socket:d,kind:n,item:i})}return t}function ht(e){return Dr(e?.weapons,"weapon")}function Qt(e){return Dr(e?.hats,"hat")}function Di(e,n,t){if(!e)return[];let i=mt(e,n,t)?.entry.hairLayers?.frames;if(!Array.isArray(i)||i.length===0)return[];let a=[];for(let o of["hair_back","hair_bangs","hair_top"])i.some(d=>!!(d&&d[o]&&typeof d[o].indices=="string"))&&a.push(o);return a}function Wn(e,n,t,r,i){let a=Dr(t,r);if(a.length===0)return null;if(typeof i=="string"&&i.length>0){let o=a.find(d=>d.id===i||d.item===t?.[i]);if(o)return o}if(r==="weapon"){let o=typeof n.weaponSocket=="string"?n.weaponSocket:null;if(o){let u=a.find(f=>f.socket===o);if(u)return u}let d=e.slotSchema,s=d&&typeof d.primaryWeaponSlot=="string"?d.primaryWeaponSlot:null;if(s){let u=a.find(f=>f.socket===s);if(u)return u}}return a[0]}var Hi=e=>{let n=e?.slotOverrides;return n&&typeof n=="object"&&n.schemaVersion==="pxs-slot-overrides/1"?n:null},Xt=e=>typeof e=="number"&&Number.isFinite(e)?e:0,Vn=e=>e==="back"||e==="front"?e:void 0;function Nr(e,n){if(!e)return{dx:0,dy:0};let t=n.kind==="hat"?"headgear":n.socket==="hand_R"?"hand_R":n.socket||"weapon",r=e.slots?.[t]?.all??(n.kind==="weapon"&&t==="hand_R"?e.slots?.weapon?.all:void 0),i=e.items?.[n.id]?.all;return{dx:Xt(r?.offset?.x)+Xt(i?.offset?.x),dy:Xt(r?.offset?.y)+Xt(i?.offset?.y),ax:typeof i?.anchor?.x=="number"?i.anchor.x:typeof r?.anchor?.x=="number"?r.anchor.x:void 0,ay:typeof i?.anchor?.y=="number"?i.anchor.y:typeof r?.anchor?.y=="number"?r.anchor.y:void 0,layer:Vn(i?.layer)??Vn(r?.layer)}}function yo(e,n,t,r,i,a){let o=e.sprite;if(!o||typeof o.indices!="string")return null;let d=typeof e.socket=="string"?e.socket:"",s=d?n[d]:void 0;if(!s)return null;let u=Bn(o,typeof o.transparentIndex=="number"?o.transparentIndex:-1),f=a?.ax??(e.anchor&&typeof e.anchor.x=="number"?e.anchor.x:0),v=a?.ay??(e.anchor&&typeof e.anchor.y=="number"?e.anchor.y:0),y=(e.offset&&typeof e.offset.x=="number"?e.offset.x:0)+(a?.dx??0),M=(e.offset&&typeof e.offset.y=="number"?e.offset.y:0)+(a?.dy??0),S=Xt(i?.dx),I=Xt(i?.dy),A=Vn(i?.layer)??a?.layer??s.layer??(e.mount==="headwear"?"front":"back");return{kind:"gear",width:u.width,height:u.height,indices:u.indices,palette:st(t,o,r),transparentIndex:u.transparentIndex,x:Math.round(s.x+y+S-f),y:Math.round(s.y+M+I-v),z:A}}function xo(e,n,t,r){if(typeof e=="string"){if(e==="origin"||e==="center")return{x:t/2,y:r/2};if(e==="head_top")return n.head_top?{x:n.head_top.x,y:n.head_top.y}:{x:t/2,y:r*.22};if(e==="feet")return n.feet?{x:n.feet.x,y:n.feet.y}:{x:t/2,y:r*.88};let i=n[e];if(i)return{x:i.x,y:i.y};if(e==="weapon_tip"){let a=n.hand_main||n.main_hand||n.weapon||n.back;return a?{x:a.x,y:a.y}:{x:t*.65,y:r*.52}}return null}if(e&&typeof e=="object"){let i=e;return{x:typeof i.x=="number"?i.x:t/2,y:typeof i.y=="number"?i.y:r/2}}return{x:t/2,y:r/2}}function Bi(e,n,t,r,i,a,o,d){if(!e||!e.assets)return null;let s=e.assets[n.vfxId],u=s&&s.strip;if(!s||!u||typeof u.indices!="string")return null;let{cell:f,stripWidth:v,stripHeight:y,frameCount:M}=Ar(s.cell,u,32,"VFX"),S=typeof n.triggerFrame=="number"?n.triggerFrame:0,I=typeof d=="number"&&Number.isFinite(d)?Math.floor(d)-S:t-S,A=s.loop!==!1?(I%M+M)%M:Math.max(0,Math.min(M-1,I)),G=xo(n.anchor,r,a,o);if(!G)return null;let W=n.offset&&typeof n.offset.x=="number"?n.offset.x:0,T=n.offset&&typeof n.offset.y=="number"?n.offset.y:0,D=$n(u,v*y);return{kind:"vfx",width:f,height:y,indices:Pr(D,v,A*f,f,y),palette:st(i,u,null),transparentIndex:typeof u.transparentIndex=="number"?u.transparentIndex:-1,x:Math.round(G.x-f/2+W),y:Math.round(G.y-y/2+T),z:n.layer==="front"?"front":"back"}}function vo(e,n,t,r,i,a,o,d,s,u){if(!e||!e.assets)return[];let f=[];for(let v of Co(n,t,s,d)){if(u&&v.vfxId===u)continue;let y=Bi(e,v,t,r,i,a,o);y&&f.push(y)}return f}function ct(e,n={}){let t=mt(e,n.actionName,n.directionName);if(!t)throw new Error(\'Action "\'+(n.actionName||"idle")+\'" has no decodable strip\');let r=t.action,i=t.strip,a=typeof n.lutName=="string"&&n.lutName.length>0?n.lutName:Re,o=bo(e,t,n.outfitName),{cell:d,stripWidth:s,stripHeight:u,frameCount:f}=Ar(e.cell,i,64,"rig"),v=Object.keys(t.outfitSource||{}),y=typeof r.frameDurationMs=="number"&&r.frameDurationMs>0?r.frameDurationMs:180,M=r.loop!==!1,S=Hi(e),I=n.showWeapon===!0?Wn(e,r,e.weapons,"weapon",n.weaponId):null,A=n.showHeadgear===!0?Wn(e,r,e.hats,"hat",n.hatId):null,G=n.showVfx===!0&&!!n.vfxBank,W=n.vfxOverlay&&n.vfxOverlay.vfxId&&n.vfxBank?n.vfxOverlay:null,T=n.hairVisibility||null,D=(X,re,q)=>{let de=Pi(t.entry,r,X),ie=[],te=[];if(G)for(let _ of vo(n.vfxBank,r,X,de,a,re,q,t.actionName,S,W?.vfxId))(_.z==="front"?te:ie).push(_);if(W){let _=Bi(n.vfxBank,{vfxId:W.vfxId,layer:W.layer==="back"?"back":"front",triggerFrame:typeof W.triggerFrame=="number"?W.triggerFrame:0,anchor:W.socket||"center",offset:{x:W.dx??0,y:W.dy??0}},X,de,a,re,q,n.vfxOverlayFrame);_&&(_.z==="front"?te:ie).push(_)}for(let _ of[I,A]){if(!_)continue;let ne=n.gearTweaks?n.gearTweaks[_.id]:null,H=yo(_.item,de,a,i,ne,Nr(S,_));H&&(H.z==="front"?te:ie).push(H)}return{back:ie,front:te}};if(o.id&&o.composition==="complete"&&o.set&&Array.isArray(o.set.frames)&&o.set.frames.length>0){if(o.set.frames.length>Gn)throw new Error(`rig frame count ${o.set.frames.length} exceeds the ${Gn} frame limit`);let X=st(a,o.set,i),re=[],q=d,de=u,ie=typeof o.set.transparentIndex=="number"?o.set.transparentIndex:-1,te=0;for(let _ of o.set.frames){if(!_||typeof _.indices!="string")continue;let ne=Bn(_,ie);q=ne.width,de=ne.height;let H=D(te,ne.width,ne.height);re.push({width:ne.width,height:ne.height,layers:[...H.back,{kind:"outfit",width:ne.width,height:ne.height,indices:ne.indices,palette:X,transparentIndex:ne.transparentIndex},...H.front]}),te++}if(re.length>0)return{actionName:t.actionName,directionKey:t.directionKey,directionMirrored:t.mirrored,outfit:o.id,composition:"complete",lut:a,frameCount:re.length,frameDuration:y,loop:M,frameW:q,frameH:de,source:"outfit",outfitIds:v,frames:re}}let Y=$n(i,s*u),Z=st(a,i,null),L=typeof i.transparentIndex=="number"?i.transparentIndex:-1,$=o.set,we=$?st(a,$,i):[],ee=t.entry.hairLayers,ge=ee?st(a,ee,i):[],We=ee&&Array.isArray(ee.frames)?ee.frames:[],be=$&&Array.isArray($.frames)?$.frames:[],ke=typeof ee?.transparentIndex=="number"?ee.transparentIndex:-1,Se=typeof $?.transparentIndex=="number"?$.transparentIndex:-1,pe=[],Ce=d,ye=u;for(let X=0;X<f;X++){let re=[],q=d,de=u,ie=D(X,d,u),te=(H,Le)=>{H>q&&(q=H),Le>de&&(de=Le)},_=We[X]||We.find(H=>H&&H.frame===X+1),ne=(H,Le)=>{if(!Le||typeof Le.indices!="string"||T&&T[H]===!1)return;let Q=Bn(Le,ke);re.push({kind:H,width:Q.width,height:Q.height,indices:Q.indices,palette:ge,transparentIndex:Q.transparentIndex}),te(Q.width,Q.height)};for(let H of ie.back)re.push(H);if(_&&ne("hair_back",_.hair_back),re.push({kind:"base",width:d,height:u,indices:Pr(Y,s,X*d,d,u),palette:Z,transparentIndex:L}),o.id&&$&&be[X]&&typeof be[X].indices=="string"){let H=Bn(be[X],Se);re.push({kind:"outfit",width:H.width,height:H.height,indices:H.indices,palette:we,transparentIndex:H.transparentIndex}),te(H.width,H.height)}_&&(ne("hair_bangs",_.hair_bangs),ne("hair_top",_.hair_top));for(let H of ie.front)re.push(H);q>Ce&&(Ce=q),de>ye&&(ye=de),pe.push({width:q,height:de,layers:re})}return{actionName:t.actionName,directionKey:t.directionKey,directionMirrored:t.mirrored,outfit:o.id,composition:"layered",lut:a,frameCount:pe.length,frameDuration:y,loop:M,frameW:Ce,frameH:ye,source:o.id?"composite":"base",outfitIds:v,frames:pe}}function en(e){return(n,t)=>{let r=e||(typeof document<"u"?document:void 0);if(!r)throw new Error("document is unavailable for canvas creation");let i=r.createElement("canvas");return i.width=n,i.height=t,i}}function tn(e,n){return e.frames.map(t=>{Ot(t.width,0,"frame width",pt),Ot(t.height,0,"frame height",pt);let r=n(t.width,t.height);r.width=t.width,r.height=t.height;let i=r.getContext("2d");if(!i)throw new Error("2D canvas context is unavailable");let a=new Uint8ClampedArray(t.width*t.height*4);for(let d of t.layers){let{indices:s,width:u,height:f,palette:v,transparentIndex:y}=d,M=typeof d.x=="number"?Math.round(d.x):0,S=typeof d.y=="number"?Math.round(d.y):0,I=Math.max(0,-S),A=Math.min(f,t.height-S),G=Math.max(0,-M),W=Math.min(u,t.width-M);for(let T=I;T<A;T++)for(let D=G;D<W;D++){let Y=s[T*u+D];if(Y===y||Y>=v.length)continue;let Z=v[Y];if(!Z)continue;let L=((T+S)*t.width+(D+M))*4;a[L]=Z[0],a[L+1]=Z[1],a[L+2]=Z[2],a[L+3]=255}}let o=i.createImageData(t.width,t.height);return o.data.set(a),i.putImageData(o,0,0),r})}function Gi(e){let n=e.startsWith("#")?e.slice(1):e;return n.length<6?[9,11,16]:[parseInt(n.slice(0,2),16)||0,parseInt(n.slice(2,4),16)||0,parseInt(n.slice(4,6),16)||0]}function nn(e,n,t){let r=e.getContext("2d");if(!r||typeof r.getImageData!="function")return e;let i=e.width,a=e.height,o=r.getImageData(0,0,i,a).data,d=t(i,a);d.width=i,d.height=a;let s=d.getContext("2d");if(!s)return e;let u=s.createImageData(i,a),f=u.data,[v,y,M]=Gi(n);for(let S=0;S<a;S++)for(let I=0;I<i;I++){let A=(S*i+I)*4;o[A+3]>0?(f[A]=o[A],f[A+1]=o[A+1],f[A+2]=o[A+2],f[A+3]=o[A+3]):(I>0&&o[A-4+3]>0||I<i-1&&o[A+4+3]>0||S>0&&o[A-i*4+3]>0||S<a-1&&o[A+i*4+3]>0)&&(f[A]=v,f[A+1]=y,f[A+2]=M,f[A+3]=255)}return s.putImageData(u,0,0),d}function wo(e,n,t){let r=e.getContext("2d");if(!r||typeof r.getImageData!="function")return e;let i=e.width,a=e.height,o=r.getImageData(0,0,i,a).data,d=t(i,a);d.width=i,d.height=a;let s=d.getContext("2d");if(!s)return e;let u=s.createImageData(i,a),f=u.data,[v,y,M]=Gi(n);for(let S=0;S<o.length;S+=4)o[S+3]>0&&(f[S]=v,f[S+1]=y,f[S+2]=M,f[S+3]=o[S+3]);return s.putImageData(u,0,0),d}function Wi(e){let n={};e.gearId&&(n.gear=e.gearId);let t=typeof e.dx=="number"&&Number.isFinite(e.dx)?Math.round(e.dx):0,r=typeof e.dy=="number"&&Number.isFinite(e.dy)?Math.round(e.dy):0;if(t!==0&&(n.dx=t),r!==0&&(n.dy=r),(e.layer==="back"||e.layer==="front")&&(n.layer=e.layer),e.outline&&e.outline!=="none"&&e.outline!=="auto"&&(n.outline=e.outline),e.hairLayers){let i=["hair_back","hair_bangs","hair_top"].filter(a=>e.hairLayers[a]===!1);i.length>0&&(n.hiddenHairLayers=i)}return n}function Lt(e){let n=typeof e.dx=="number"&&Number.isFinite(e.dx)?Math.round(e.dx):0,t=typeof e.dy=="number"&&Number.isFinite(e.dy)?Math.round(e.dy):0,r={vfxId:e.vfxId,anchor:e.socket||"center",layer:e.layer==="back"?"back":"front",triggerFrame:typeof e.triggerFrame=="number"&&Number.isFinite(e.triggerFrame)?Math.max(0,Math.floor(e.triggerFrame)):0};return(n!==0||t!==0)&&(r.offset={x:n,y:t}),r}function ko(e,n={}){let t=mt(e,n.actionName,n.directionName);if(!t)return[];let r=Pi(t.entry,t.action,n.frameIndex??0),i=Hi(e),a=new Map;if(n.showWeapon){let d=Wn(e,t.action,e.weapons,"weapon",n.weaponId);d&&d.socket&&a.set(d.socket,{gearId:d.id,ov:Nr(i,d),tweak:n.gearTweaks?.[d.id]})}if(n.showHeadgear){let d=Wn(e,t.action,e.hats,"hat",n.hatId);d&&d.socket&&a.set(d.socket,{gearId:d.id,ov:Nr(i,d),tweak:n.gearTweaks?.[d.id]})}let o=[];for(let d of Object.keys(r)){let s=r[d];if(!s)continue;let u=a.get(d),f=(u?.ov.dx??0)+(u?.tweak?.dx??0),v=(u?.ov.dy??0)+(u?.tweak?.dy??0);o.push({id:d,label:d,x:s.x+f,y:s.y+v,layer:Vn(u?.tweak?.layer)??u?.ov.layer??(s.layer==="back"?"back":"front"),isGear:!!u})}return o}function Vi(e,n){let t=Math.max(.1,n.scale),r=n.frameW??n.viewportW,i=n.frameH??n.viewportH,a=Ui(n.viewportW,n.viewportH,n.offsetY,t,r,i),o=n.canvasW??a.canvasW,d=n.canvasH??a.canvasH,s=Math.round((o-a.drawW)/2),u=Math.round((d-a.canvasH)/2)+a.drawY,f=n.pillHeight??16,v=n.minGap??20,y=n.minTop??48,M=Math.max(y+40,n.maxBottom??d-96),S=n.margin??8,I=Math.round(u+(n.footPixelY??i)*t),A=n.measureLabel??(T=>Math.round(T.length*6+10)),G=e.map(T=>{let D=n.flipped?r-T.x:T.x,Y=Math.round(s+D*t),Z=Math.round(u+T.y*t),L=`${T.label} (${Math.round(T.x)},${Math.round(T.y)})`,$=Math.max(24,Math.round(A(L))),we=D<r/2?"left":"right";return{pt:T,crossX:Y,crossY:Z,tag:L,pillW:$,side:we,centerY:Z}}),W=[];for(let T of["left","right"]){let D=G.filter(L=>L.side===T).sort((L,$)=>L.crossY-$.crossY);if(D.length===0)continue;let Y=y-v;for(let L of D)L.centerY=Math.max(y,Math.max(Y+v,L.crossY)),Y=L.centerY;let Z=M+v;for(let L=D.length-1;L>=0;L--)D[L].centerY=Math.min(M,Math.min(Z-v,D[L].centerY)),Z=D[L].centerY;for(let L of D){let $=Math.round(L.centerY-f/2),we=T==="left"?Math.max(S,s-14-L.pillW):Math.min(o-S-L.pillW,s+a.drawW+14),ee=T==="left"?we+L.pillW:we,ge=T==="left"?Math.max(ee+3,L.crossX-6):Math.min(ee-3,L.crossX+6);W.push({id:L.pt.id,tag:L.tag,side:T,isGear:L.pt.isGear,crossX:L.crossX,crossY:L.crossY,elbowX:ge,anchorX:ee,pillX:we,pillY:$,pillW:L.pillW,pillH:f,centerY:L.centerY})}}return{pixelGrid:t>=4,baselineY:I,frameX:s,frameY:u,frameW:a.drawW,frameH:a.drawH,labels:W}}function vn(e,n={}){if(e.length===0)throw new Error("No frames available to export");let t=Math.max(1,Math.min(4,Math.round(n.scale??1))),r=n.createCanvas||en(),i=n.outlineHex?e.map(u=>nn(u,n.outlineHex,r)):e,a=Math.max(...i.map(u=>u.width)),o=Math.max(...i.map(u=>u.height)),d=r(a*i.length*t,o*t);d.width=a*i.length*t,d.height=o*t;let s=d.getContext("2d");if(!s)throw new Error("2D canvas context is unavailable");s.imageSmoothingEnabled=!1,s.clearRect(0,0,d.width,d.height);for(let u=0;u<i.length;u++){let f=i[u],v=u*a*t;n.flipped&&typeof s.save=="function"&&typeof s.translate=="function"&&typeof s.scale=="function"&&typeof s.restore=="function"?(s.save(),s.translate(v+a*t,0),s.scale(-1,1),s.drawImage(f,0,0,f.width*t,f.height*t),s.restore()):s.drawImage(f,v,0,f.width*t,f.height*t)}return d}function So(e,n={}){let t=vn(e,n);if(typeof t.toDataURL!="function")throw new Error("Canvas toDataURL is unavailable");return t.toDataURL("image/png")}function Un(e,n,t){let r=e.strip;if(!r||typeof r.indices!="string")throw new Error("VFX asset is missing strip");let{cell:i,stripWidth:a,stripHeight:o,frameCount:d}=Ar(e.cell,r,32,"VFX"),s=$n(r,a*o),u=st(n||Re,r,null),f=typeof r.transparentIndex=="number"?r.transparentIndex:-1,v=[];for(let M=0;M<d;M++)v.push({width:i,height:o,layers:[{kind:"vfx",width:i,height:o,indices:Pr(s,a,M*i,i,o),palette:u,transparentIndex:f}]});let y={actionName:"vfx",directionKey:null,directionMirrored:!1,outfit:"",composition:"layered",lut:n||Re,frameCount:d,frameDuration:typeof e.frameDurationMs=="number"&&e.frameDurationMs>0?e.frameDurationMs:70,loop:e.loop!==!1,frameW:i,frameH:o,source:"base",outfitIds:[],frames:v};return{id:typeof e.id=="string"?e.id:"",label:typeof e.label=="string"?e.label:typeof e.id=="string"?e.id:"",frames:tn(y,t),frameDuration:y.frameDuration,loop:y.loop,cell:i,frameW:i,frameH:o,frameCount:d}}function Co(e,n,t,r){let i=t?.vfx;return(r&&i&&Object.hasOwn(i,r)&&Array.isArray(i[r])?i[r]:e&&e.taxonomy&&Array.isArray(e.taxonomy.vfxRefs)?e.taxonomy.vfxRefs:[]).filter(o=>!(!o||typeof o.vfxId!="string"||typeof o.triggerFrame=="number"&&n<o.triggerFrame||typeof o.endFrame=="number"&&n>o.endFrame))}function Et(e){return String(e).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}function $i(e){let n=String(e.id??"rig"),t=e.src||`/api/rigs/${encodeURIComponent(n)}`,r=`pxs-rig-${n.replace(/[^a-zA-Z0-9_-]/g,"_")}`,i=Number.isFinite(Number(e.scale))&&Number(e.scale)>0?Number(e.scale):4,a=String(e.action??"idle"),o=String(e.direction??"S"),d=String(e.palette??Re),s=String(e.outfit??"none"),u=[`id="${Et(r)}"`,`src="${Et(t)}"`,`action="${Et(a)}"`,`direction="${Et(o)}"`,`palette="${Et(d)}"`,`outfit="${Et(s)}"`,`scale="${Et(i)}"`].join(" "),f=[`action: ${JSON.stringify(a)}`,`direction: ${JSON.stringify(o)}`,`palette: ${JSON.stringify(d)}`,`outfit: ${JSON.stringify(s)}`,`scale: ${i}`].join(", "),v=["import { loadRig, mountRig } from \'pxs-gen\';",`const bundle = await loadRig(${JSON.stringify(t)});`,"const canvas = document.createElement(\'canvas\');",`canvas.id = ${JSON.stringify(`${r}-canvas`)};`,"document.body.append(canvas);",`mountRig(canvas, bundle, { ${f} });`].join(`\n`);return{html:`<pxs-rig ${u}></pxs-rig>`,js:v}}function Mo(e,n,t,r){if(t<=0)return 0;let i=Math.max(1,n),a=Math.floor(e/i);return r?(a%t+t)%t:Math.max(0,Math.min(a,t-1))}function Eo(e,n,t,r,i,a){if(!a||r<=0)return{elapsed:e,playing:a};let o=e+n,d=a;if(!i){let s=Math.max(0,r-1)*t;o>=s+t&&(o=s,d=!1)}return{elapsed:o,playing:d}}function Nt(e){let n=e.viewport&&typeof e.viewport=="object"?e.viewport:{},t=typeof e.cell=="number"&&Number.isFinite(e.cell)&&e.cell>0?Math.min(pt,Math.floor(e.cell)):64,r=typeof n.width=="number"&&Number.isFinite(n.width)&&n.width>0?n.width:t,i=typeof n.height=="number"&&Number.isFinite(n.height)&&n.height>0?n.height:r,a=Math.min(Hn,r),o=Math.min(Hn,i),d=typeof n.baseOffsetY=="number"&&Number.isFinite(n.baseOffsetY)?n.baseOffsetY:0,s=Math.max(-Hn,Math.min(Hn,d));return{viewportW:a,viewportH:o,offsetY:s}}function Oo(e,n,t=240,r=6){return Math.max(1,Math.min(r,Math.floor(t/Math.max(1,e,n))))}function Ui(e,n,t,r,i,a){let o=Math.max(.1,r);return{viewportW:e,viewportH:n,offsetY:t,scale:o,canvasW:Math.max(1,Math.round(e*o)),canvasH:Math.max(1,Math.round(n*o)),frameW:i,frameH:a,drawX:Math.max(0,Math.round((e-i)/2*o)),drawY:Math.round(t*o),drawW:Math.max(1,Math.round(i*o)),drawH:Math.max(1,Math.round(a*o))}}var qt=class{constructor(n,t={}){E(this,"canvas");E(this,"ctx");E(this,"createCanvas");E(this,"maxScale");E(this,"minScale");E(this,"onFrame");E(this,"rig",null);E(this,"actionName",null);E(this,"directionKey",null);E(this,"requestedOutfit","");E(this,"lut",Re);E(this,"scale",1);E(this,"playing",!0);E(this,"flipped",!1);E(this,"directionMirrored",!1);E(this,"playbackSpeed",1);E(this,"forceLoop",!1);E(this,"showWeapon",!1);E(this,"showHeadgear",!1);E(this,"showVfx",!1);E(this,"weaponId",null);E(this,"hatId",null);E(this,"onionSkin",!1);E(this,"onionPrevColor","#38bdf8");E(this,"onionNextColor","#f59e0b");E(this,"outlinePreset","none");E(this,"outlineBackdrop","darkroom");E(this,"gearTweaks",{});E(this,"comparingOriginal",!1);E(this,"hairVisibility",{});E(this,"vfxOverlay",null);E(this,"vfxOverlayFrame",null);E(this,"vfxBank",null);E(this,"elapsed",0);E(this,"lastTs",0);E(this,"raf",0);E(this,"plan",null);E(this,"frames",[]);E(this,"frameDuration",180);E(this,"loop",!0);E(this,"frameW",0);E(this,"frameH",0);E(this,"viewportW",64);E(this,"viewportH",64);E(this,"offsetY",0);E(this,"cache",new Map);E(this,"postCache",new Map);this.canvas=n;let r=n.getContext("2d");if(!r)throw new Error("2D canvas context is unavailable");this.ctx=r,this.createCanvas=t.createCanvas||en(t.document),this.maxScale=typeof t.maxScale=="number"&&t.maxScale>0?t.maxScale:6,this.minScale=typeof t.minScale=="number"&&t.minScale>0?t.minScale:1,this.scale=typeof t.scale=="number"&&t.scale>0?t.scale:1,this.vfxBank=t.vfxBank??null,this.onFrame=t.onFrame}get effectiveFlipped(){return this.directionMirrored!==this.flipped}setRig(n,t={}){let r=lt(n);if(r.length===0)throw new Error("rig has no actions");this.stop(),this.rig=n,this.cache.clear(),this.postCache.clear(),this.weaponId=null,this.hatId=null,this.gearTweaks={},this.comparingOriginal=!1,this.hairVisibility={},this.vfxOverlay=null,this.vfxOverlayFrame=null;let i=t.actionName&&r.includes(t.actionName)?t.actionName:r.includes("idle")?"idle":r[0],a=Nt(n);this.viewportW=a.viewportW,this.viewportH=a.viewportH,this.offsetY=a.offsetY,this.lut=t.lutName||Re,this.requestedOutfit=t.outfitName||"",this.actionName=i,this.directionKey=this.pickDirection(i,t.directionName||null),this.directionMirrored=!1,t.keepScale||(this.scale=Math.max(this.minScale,Math.min(this.maxScale,Oo(this.viewportW,this.viewportH,240,this.maxScale)))),this.elapsed=0,this.lastTs=0,this.playing=!0,this.applyFrames(),this.draw()}pickDirection(n,t){let r=this.rig&&this.rig.actions?this.rig.actions[n]:void 0,i=Ge(r);return i.length===0?null:t&&i.includes(t)?t:i.includes("S")?"S":i[0]}actions(){return lt(this.rig)}directions(){let n=this.rig&&this.rig.actions&&this.actionName?this.rig.actions[this.actionName]:void 0;return Ge(n)}outfits(){return this.plan?this.plan.outfitIds.slice():[]}resolvedOutfit(){return this.plan?this.plan.outfit:""}resolvedComposition(){return this.plan?this.plan.composition:"layered"}frameCount(){return this.frames.length}selectAction(n){this.rig&&this.actions().includes(n)&&(this.actionName=n,this.directionKey=this.pickDirection(n,this.directionKey),this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw())}selectDirection(n,t){if(!(!this.rig||!this.actionName)&&this.directions().includes(n)){if(this.directionKey=n,t?.preserveElapsed===!0){this.applyFrames();let r=Math.max(1,this.frames.length*this.frameDuration);this.elapsed>=r&&(this.elapsed%=r)}else this.elapsed=0,this.lastTs=0,this.applyFrames();this.draw()}}selectOutfit(n){this.requestedOutfit=n||"",this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}selectLut(n){this.lut=n||Re,this.elapsed=0,this.lastTs=0,this.applyFrames(),this.draw()}setScale(n){let t=Number(n);!Number.isFinite(t)||t<this.minScale||(this.scale=Math.min(this.maxScale,t),this.draw())}setShowWeapon(n){this.showWeapon=!!n,this.refreshFrames()}setShowHeadgear(n){this.showHeadgear=!!n,this.refreshFrames()}setShowVfx(n){this.showVfx=!!n,this.refreshFrames()}listWeapons(){return ht(this.rig)}setWeaponId(n){this.weaponId=n&&n.length>0?n:null,this.showWeapon=!!this.weaponId,this.refreshFrames(!0)}setHatId(n){this.hatId=n&&n.length>0?n:null,this.showHeadgear=!!this.hatId,this.refreshFrames(!0)}setPlaybackSpeed(n){let t=Number(n);!Number.isFinite(t)||t<=0||(this.playbackSpeed=Math.max(.1,Math.min(4,t)))}setForceLoop(n){this.forceLoop=!!n}effectiveLoop(){return this.loop||this.forceLoop}setOnionSkin(n){this.onionSkin=!!n,this.draw()}setOnionColors(n,t){n&&(this.onionPrevColor=n),t&&(this.onionNextColor=t),this.postCache.clear(),this.onionSkin&&this.draw()}setOutlinePreset(n,t){this.outlinePreset=n,t&&(this.outlineBackdrop=t),this.postCache.clear(),this.draw()}setOutlineBackdrop(n){this.outlineBackdrop!==n&&(this.outlineBackdrop=n,this.outlinePreset==="auto"&&(this.postCache.clear(),this.draw()))}setGearTweak(n,t){let r=this.gearTweaks[n]||{dx:0,dy:0,layer:null};this.gearTweaks[n]={dx:typeof t.dx=="number"&&Number.isFinite(t.dx)?Math.round(t.dx):r.dx,dy:typeof t.dy=="number"&&Number.isFinite(t.dy)?Math.round(t.dy):r.dy,layer:t.layer!==void 0?t.layer:r.layer},this.refreshFrames(!0)}resetGearTweak(n){delete this.gearTweaks[n],this.refreshFrames(!0)}clearGearTweaks(){this.gearTweaks={},this.refreshFrames(!0)}setComparingOriginal(n){let t=!!n;this.comparingOriginal!==t&&(this.comparingOriginal=t,this.refreshFrames(!0))}setHairLayerVisibility(n,t){this.hairVisibility[n]=!!t,this.refreshFrames(!0)}setVfxOverlay(n){this.vfxOverlay=n&&n.vfxId?{...n}:null,this.refreshFrames(!0)}setVfxOverlayFrame(n){this.vfxOverlayFrame=typeof n=="number"&&Number.isFinite(n)?Math.floor(n):null,this.vfxOverlay&&this.refreshFrames(!0)}getInspectPoints(){return this.rig?ko(this.rig,{actionName:this.actionName,directionName:this.directionKey,frameIndex:this.currentFrameIndex(),weaponId:this.weaponId,hatId:this.hatId,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,gearTweaks:this.comparingOriginal?null:this.gearTweaks}):[]}exportSpriteStrip(n=1){let t=this.comparingOriginal?null:Jt(this.outlinePreset,this.outlineBackdrop);return vn(this.frames,{scale:n,outlineHex:t,flipped:this.effectiveFlipped,createCanvas:this.createCanvas})}exportSpriteStripDataUrl(n=1){let t=this.comparingOriginal?null:Jt(this.outlinePreset,this.outlineBackdrop);return So(this.frames,{scale:n,outlineHex:t,flipped:this.effectiveFlipped,createCanvas:this.createCanvas})}setFlip(n){this.flipped=!!n,this.draw()}toggleFlip(){return this.flipped=!this.flipped,this.draw(),this.flipped}refreshFrames(n=!1){n||(this.elapsed=0,this.lastTs=0),this.postCache.clear(),this.applyFrames(),this.draw()}currentCacheKey(){let n=this.comparingOriginal?"orig":JSON.stringify(this.gearTweaks),t=JSON.stringify(this.hairVisibility),r=this.vfxOverlay?`${this.vfxOverlay.vfxId}:${this.vfxOverlay.socket||""}:${this.vfxOverlay.layer||""}:${this.vfxOverlay.triggerFrame||0}:${this.vfxOverlay.dx||0}:${this.vfxOverlay.dy||0}:${this.vfxOverlayFrame??""}`:"-";return[this.actionName,this.directionKey||"-",this.lut,this.requestedOutfit||"-",this.showWeapon?`w:${this.weaponId||"*"}`:"-",this.showHeadgear?`h:${this.hatId||"*"}`:"-",this.showVfx?"v":"-",n,t,r].join("|")}applyFrames(){if(!this.rig||!this.actionName)return;let n=this.currentCacheKey(),t=this.cache.get(n);if(!t){this.cache.size>24&&this.cache.clear();let r=ct(this.rig,{actionName:this.actionName,directionName:this.directionKey,outfitName:this.requestedOutfit,lutName:this.lut,showWeapon:this.showWeapon,showHeadgear:this.showHeadgear,showVfx:this.showVfx,vfxBank:this.vfxBank,weaponId:this.weaponId,hatId:this.hatId,gearTweaks:this.comparingOriginal?null:this.gearTweaks,hairVisibility:this.hairVisibility,vfxOverlay:this.vfxOverlay,vfxOverlayFrame:this.vfxOverlayFrame}),i=tn(r,this.createCanvas);t={plan:r,frames:i},this.cache.set(n,t)}this.plan=t.plan,this.frames=t.frames,this.frameDuration=t.plan.frameDuration,this.loop=t.plan.loop,this.frameW=t.plan.frameW,this.frameH=t.plan.frameH,this.directionMirrored=t.plan.directionMirrored,t.plan.directionKey&&t.plan.directionKey!==this.directionKey&&(this.directionKey=t.plan.directionKey)}currentFrameIndex(){return Mo(this.elapsed,this.frameDuration,this.frames.length,this.effectiveLoop())}postFrame(n,t,r,i){let a=`${n}|${this.currentCacheKey()}|${t}|${i}`,o=this.postCache.get(a);if(o)return o;this.postCache.size>48&&this.postCache.clear();let d=n==="outline"?nn(r,i,this.createCanvas):wo(r,i,this.createCanvas);return this.postCache.set(a,d),d}draw(){if(this.frames.length===0)return;let n=this.frames.length,t=Math.max(0,Math.min(n-1,this.currentFrameIndex())),r=this.frames[t],i=this.comparingOriginal?null:Jt(this.outlinePreset,this.outlineBackdrop),a=i?this.postFrame("outline",t,r,i):r,o=Ui(this.viewportW,this.viewportH,this.offsetY,this.scale,this.frameW,this.frameH);(this.canvas.width!==o.canvasW||this.canvas.height!==o.canvasH)&&(this.canvas.width=o.canvasW,this.canvas.height=o.canvasH),this.ctx.imageSmoothingEnabled=!1,this.ctx.clearRect(0,0,o.canvasW,o.canvasH);let d=this.effectiveFlipped&&typeof this.ctx.save=="function"&&typeof this.ctx.translate=="function"&&typeof this.ctx.scale=="function"&&typeof this.ctx.restore=="function";d&&(this.ctx.save(),this.ctx.translate(o.canvasW,0),this.ctx.scale(-1,1));let s=typeof this.ctx.globalAlpha=="number";if(this.onionSkin&&n>1){let u=(t-1+n)%n,f=(t+1)%n,v=this.postFrame("prev",u,this.frames[u],this.onionPrevColor),y=this.postFrame("next",f,this.frames[f],this.onionNextColor);s&&(this.ctx.globalAlpha=.34),this.ctx.drawImage(v,o.drawX,o.drawY,o.drawW,o.drawH),s&&(this.ctx.globalAlpha=.28),this.ctx.drawImage(y,o.drawX,o.drawY,o.drawW,o.drawH),s&&(this.ctx.globalAlpha=1)}this.ctx.drawImage(a,o.drawX,o.drawY,o.drawW,o.drawH),d&&this.ctx.restore(),this.onFrame&&this.onFrame(t,n)}play(){if(!this.playing){let n=this.frames.length;!this.effectiveLoop()&&this.elapsed>=this.frameDuration*Math.max(0,n-1)&&(this.elapsed=0),this.lastTs=0}return this.playing=!0,this.startLoop(),!0}pause(){return this.playing=!1,!1}toggle(){return this.playing?this.pause():this.play()}stepFrame(n=1){this.playing=!1;let t=this.frames.length;if(t===0)return;let i=((this.currentFrameIndex()+n)%t+t)%t;this.elapsed=i*this.frameDuration,this.lastTs=0,this.draw()}seekFrame(n,t=!1){t||(this.playing=!1);let r=this.frames.length;if(r===0)return;let i=Math.max(0,Math.min(r-1,Math.floor(n)));this.elapsed=i*this.frameDuration,this.lastTs=0,this.draw()}setFrameIndex(n,t=!1){this.seekFrame(n,t)}startLoop(){this.raf||!this.rig||typeof requestAnimationFrame=="function"&&(this.raf=requestAnimationFrame(n=>this.tick(n)))}tick(n){this.raf=0,this.lastTs===0&&(this.lastTs=n);let t=Math.min(250,Math.max(0,n-this.lastTs));if(this.lastTs=n,this.playing&&this.frames.length>0){let r=this.currentFrameIndex(),i=Eo(this.elapsed,t*this.playbackSpeed,this.frameDuration,this.frames.length,this.effectiveLoop(),this.playing);this.elapsed=i.elapsed,this.playing=i.playing,(this.currentFrameIndex()!==r||!this.playing)&&this.draw()}this.rig&&this.playing&&(this.raf=requestAnimationFrame(r=>this.tick(r)))}stop(){this.raf&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(this.raf),this.raf=0}};function le(e){return e!==null&&typeof e=="object"&&!Array.isArray(e)}var Io="2026-01-26",Gr="ui/message",Hr="ui/notifications/host-context-changed",Ro="com.google.antigravity/resources";function wn(e){return{role:"user",content:[{type:"text",text:String(e)}]}}function ce(e,n=64){let t=String(e??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim();return t.length>n?t.slice(0,Math.max(1,n-3))+"...":t}function Ki(e,n){if(!le(e))return!1;let t=e.message;return le(t)&&n!=="global"}function Lo(e){if(!le(e))return!1;let n=e[Ro];return le(n)&&!!n.write}var Br=class{constructor(n={}){E(this,"pending",new Map);E(this,"handlers",new Map);E(this,"win");E(this,"postFn");E(this,"timeoutMs");E(this,"setTimer");E(this,"clearTimer");E(this,"seq",0);E(this,"closed",!1);E(this,"hostCapabilities",{});E(this,"hostContext",{});E(this,"hostWritable",!1);E(this,"onMessageBound");this.win=n.window!==void 0?n.window:typeof window<"u"?window:null,this.postFn=n.postMessage,this.timeoutMs=typeof n.timeoutMs=="number"&&n.timeoutMs>0?n.timeoutMs:15e3;let t=typeof setTimeout=="function"?setTimeout:void 0,r=typeof clearTimeout=="function"?clearTimeout:void 0;this.setTimer=n.setTimer||(t?(a,o)=>t(a,o):()=>{});let i=r?a=>r(a):()=>{};this.clearTimer=n.clearTimer||i,this.onMessageBound=a=>this.handleIncoming(a&&a.data),this.win&&typeof this.win.addEventListener=="function"&&this.win.addEventListener("message",this.onMessageBound)}post(n){if(this.postFn){this.postFn(n);return}this.win?.parent&&typeof this.win.parent.postMessage=="function"&&this.win.parent.postMessage(n,"*")}handleIncoming(n){if(!le(n)||n.jsonrpc!=="2.0")return;let t=typeof n.id=="string"||typeof n.id=="number"||n.id===null?n.id:void 0;if(t!=null&&this.pending.has(t)){let r=this.pending.get(t);this.pending.delete(t),r.timer!==void 0&&this.clearTimer(r.timer),le(n.error)?r.reject(new Error(String(n.error.message||"Host error"))):r.resolve(n.result);return}if(typeof n.method=="string"&&n.method.length>0){let r=le(n.params)?n.params:{};n.method===Hr&&this.adoptHostContext(r);let i=n.method===Hr?{...this.hostContext}:r,a=this.handlers.get(n.method);if(a)for(let d of[...a])d(i);let o=this.handlers.get("*");if(o)for(let d of[...o])d({method:n.method,params:i})}}adoptHostContext(n){this.hostContext={...this.hostContext,...n},typeof n.theme=="string"&&typeof document<"u"&&document.documentElement&&(document.documentElement.dataset.theme=n.theme),this.hostWritable=Lo(this.hostContext)}request(n,t,r){if(this.closed)return Promise.reject(new Error("Bridge is closed"));let i=++this.seq;return new Promise((a,o)=>{let d=typeof r=="number"&&r>0?r:this.timeoutMs,s=this.setTimer(()=>{this.pending.has(i)&&(this.pending.delete(i),o(new Error(`Host request timed out: ${n}`)))},d);this.pending.set(i,{resolve:f=>a(f),reject:o,timer:s});let u={jsonrpc:"2.0",id:i,method:n};t!==void 0&&(u.params=t),this.post(u)})}notify(n,t){if(this.closed)return;let r={jsonrpc:"2.0",method:n};t!==void 0&&(r.params=t),this.post(r)}on(n,t){let r=this.handlers.get(n);return r||(r=new Set,this.handlers.set(n,r)),r.add(t),()=>{r.delete(t)}}onHostContextChanged(n){return this.on(Hr,t=>n(t))}async initialize(n,t,r){let i=await this.request("ui/initialize",{protocolVersion:Io,appInfo:{name:n,version:t},appCapabilities:{availableDisplayModes:r||["inline","fullscreen","pip"]}}),a=le(i)?i:{};return le(a.hostCapabilities)&&(this.hostCapabilities=a.hostCapabilities),le(a.hostContext)&&this.adoptHostContext(a.hostContext),this.notify("ui/notifications/initialized",{}),i}sendMessage(n){return this.request(Gr,wn(n))}sendSizeChanged(n,t){this.notify("ui/notifications/size-changed",{width:Math.max(1,Math.ceil(n)||360),height:Math.max(1,Math.ceil(t)||240)})}pendingCount(){return this.pending.size}close(){if(!this.closed){this.closed=!0,this.win&&typeof this.win.removeEventListener=="function"&&this.win.removeEventListener("message",this.onMessageBound);for(let[,n]of this.pending)n.timer!==void 0&&this.clearTimer(n.timer),n.reject(new Error("Bridge closed"));this.pending.clear(),this.handlers.clear()}}};function ji(e){return new Br(e)}var Zi="en-US";function Kn(e,n){let t=n!==void 0?n:typeof navigator<"u"?navigator:void 0,r=[e];t&&(Array.isArray(t.languages)&&t.languages.length>0&&r.push(t.languages[0]),r.push(t.language));for(let i of r){if(typeof i!="string")continue;let a=i.trim();if(a)return/^zh/i.test(a)?"zh-CN":"en-US"}return Zi}function zi(e,n){let t=le(e)?e:{};return Kn(t.locale,n)}var Xi={useInProject:"Use in Project",refine:"Refine…",getCode:"Get Code",details:"Details",send:"Send",cancel:"Cancel",copy:"Copy",copied:"Copied",close:"Close",play:"Play",pause:"Pause",prevFrame:"Previous frame",nextFrame:"Next frame",flip:"Flip horizontal",zoomOut:"Zoom out",zoomIn:"Zoom in",zoomAuto:"Auto fit",backdrop:"Backdrop",bdDarkroom:"Darkroom backdrop",bdPaper:"Warm paper backdrop",bdAlpha:"Alpha grid backdrop",motion:"Motion",direction:"Direction",dirMirroredFrom:"Mirrored from {dir}",palette:"Palette",outfit:"Outfit",baseOutfit:"Base body",layers:"Layers",weapon:"Weapon",headgear:"Headgear",vfx:"VFX",vfxHintOn:"VFX overlay enabled",vfxHintIdle:"Visible on run, skid, roll, exhaust, attack, cast",fullHeadHint:"Full-head outfit covers standard headgear slot",frameOf:"Frame {i} / {n}",defaultOutfitClean:"Matches saved default outfit",dirtyOutfitLabel:"Unsaved default outfit change",baseBodyCannotSave:"Base body cannot be saved as default",readOnlySaveHint:"Host is read-only — cannot save",timelineLabel:"Frame timeline",frameLabel:"Frame {n}",saveDefaultOutfit:"Save as Default Outfit",saving:"Saving…",savedDefaultOutfit:"Saved as default outfit",saveOverrides:"Save",savedOverrides:"Saved overrides",saveReadOnlyBuiltin:"Built-in demo is read-only",saveConflict:"File changed on disk — reload first",conflictTitle:"File changed on disk since you opened it.",reloadFile:"Reload File",conflictReloaded:"Reloaded latest file from disk",emptyTitle:"No project characters yet",emptyDesc:"Ask the agent to generate a character, or browse a Starter Demo to test playback right away.",emptyCta:"Open Starter Demo",refinePlaceholder:"Describe what to adjust…",chipSilhouette:"Silhouette",chipMotion:"Motion",chipColors:"Colors",chipOutfit:"Outfit",catLocomotion:"Locomotion",catCombat:"Combat",catDefense:"Defense",catReaction:"Reaction",catOther:"Other",palOriginal:"Original",palEmber:"Ember",palFrost:"Frost",palForest:"Forest",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"Relative path from workspace",builtinCodeNote:"Built-in demo (not a workspace file)",specTitle:"Specs",specId:"ID",specPipeline:"Pipeline",pipelineModular:"Zero-AIGC Modular 64×64",pipelineNb3:"PXS-Rig (AIGC-Native / Starter)",specProfile:"Profile",specCell:"Cell",specViewport:"Viewport",specActions:"Actions",specOutfits:"Outfits",specFrameDuration:"Frame Duration",specSchema:"Format",specSize:"File Size",specPath:"Path",shortcutsTitle:"Shortcuts",kbSpace:"Play / Pause",kbArrows:"Step frames",kbFlip:"Flip",kbBg:"Backdrop",kbEsc:"Close panel",kbEnter:"Send note",yourProject:"Your Project",starterDemos:"Starter Demos",refresh:"Refresh list",switchChar:"Switch character",switchAction:"Switch motion",projectRigs:"Project Rigs",library:"Library",open1to1:"Inspect 1:1",openInWorkbench:"Playtest in Workbench",backToHub:"← Global Hub",modularRefBadge:"Zero-AIGC Modular 64",modularGroupLabel:"Zero-AIGC Modular 64×64",hubTitle:"PXS Global Hub",hubSubtitle:"Cross-project shared assets & skills · no workspace needed",hubWorkspace:"Your Project",hubWorkspaceDesc:"Rigs discovered in your active workspace. Click to open in Workbench.",hubWorkspaceBadge:"Workspace",hubTabsLabel:"Studio hub views",hubTabGlobal:"Global Hub",hubTabWorkspace:"Your Project",hubWorkspaceRefresh:"Refresh",hubWorkspaceEmptyTitle:"No project rigs discovered yet",hubWorkspaceEmptyDesc:"Place compiled rig.json or .pxsrig bundles under .pxs-gen/ or public/rigs/, or create one with pxs-create, then refresh.",secPipelines:"Two Creation Pipelines · One PXS-Rig Protocol",secPipelinesDesc:"Both pipelines emit identical .pxsrig bundles for Studio and runtime",secModular:"Zero-AIGC 64×64 Modular Recipes",secModularDesc:"Compiled live · 11 listed → 13 compiled actions · zero AIGC calls",secSkills:"Skills Quick Start",secSkillsDesc:"One-click starter prompts to paste into chat",copyPrompt:"Copy Prompt",secVfx:"Shared VFX Library",secVfxDesc:"19 public pxs-vfx assets · animated grid",vfxFilterAll:"All",vfxFilterLoop:"Loop",vfxFilterOnce:"Once",vfxFilterCombat:"Combat",vfxFilterMove:"Move & Env",secProfiles:"AIGC-Native Starter Templates",secProfilesDesc:"9 built-in specs · grouped by direction · loaded on demand",starterRefBadge:"Starter reference",starterCliLabel:"CLI command",copyCliCmd:"Copy CLI Command",secRef:"Shared Reference",secActions:"Action Categories (14)",secPalettes:"Shared Palettes (4)",vfxLoop:"Loop",vfxOnce:"One-shot",vfxFrames:"{n} frames",vfxDuration:"{ms} ms/frame",vfxCopyId:"Copy VFX ID",vfxCopyBind:"Copy Binding JSON",appearance:"Appearance",appearanceCollapse:"Collapse appearance panel",appearanceExpand:"Expand appearance panel",speed:"Playback speed",loopToggle:"Loop playback",scrubTimeline:"Scrub frame timeline",railVfx:"Shared VFX Library",railTweak:"Socket & Layer Tweak",railOnion:"Onion Skin",railInspect:"Inspect Overlay",railExport:"Export PNG & GIF",vfxDrawerEmpty:"Select a VFX card to overlay it live on the character.",vfxSocket:"Socket",vfxLayer:"Layer",vfxTriggerFrame:"Trigger frame",vfxClear:"Clear Overlay",vfxSendBind:"Send Binding JSON",tweakTargetGear:"Target gear",tweakDragHint:"Drag on canvas or use Arrow keys (±1px / Shift ±5px)",tweakLayer:"Layer",layerBack:"Back",layerFront:"Front",tweakOutline:"1px Outline",outlineNone:"None",outlineAuto:"Auto",outlineCharcoal:"Charcoal",outlineUmber:"Umber",outlineChalk:"Chalk",hairLayersTitle:"Hair Layers",hairLayersEmpty:"No separate hairLayers in this rig.",hairBack:"Back hair",hairBangs:"Bangs",hairTop:"Top hair",tweakCompare:"Hold to Compare",tweakComparing:"Showing original",tweakReset:"Reset",tweakCopyDelta:"Copy Delta JSON",tweakSendDelta:"Send Delta JSON",tweakNoGear:"No equipped gear to tweak on this rig.",exportTitle:"Export PNG & GIF",exportFormat:"Format",exportFmtPng:"PNG Strip",exportFmtGif:"Transparent GIF",exportScale:"Export scale",exportDownload:"Download PNG Strip",exportDownloadGif:"Download GIF",inspectBase:"base y={y}",inspectGridHint:"Pixel grid enabled at ≥4×",kbNudge:"Nudge gear ±1px (Tweak open)",kbNudgeFast:"Nudge gear ±5px",copiedItem:"Copied {item}",sentToChat:"Sent to chat",slotAll:"None"},No={useInProject:"集成到项目",refine:"微调…",getCode:"获取代码",details:"详情",send:"发送",cancel:"取消",copy:"复制",copied:"已复制",close:"关闭",play:"播放",pause:"暂停",prevFrame:"上一帧",nextFrame:"下一帧",flip:"水平翻转",zoomOut:"缩小",zoomIn:"放大",zoomAuto:"自适应",backdrop:"背景",bdDarkroom:"暗房背景",bdPaper:"暖纸草稿背景",bdAlpha:"透明棋盘格",motion:"动作",direction:"方向",dirMirroredFrom:"镜像自 {dir}",palette:"配色",outfit:"装扮",baseOutfit:"基础素体",layers:"图层",weapon:"武器",headgear:"头饰",vfx:"特效",vfxHintOn:"已开启特效叠加",vfxHintIdle:"在奔跑、急停、翻滚、力竭、攻击、施法动作中生效",fullHeadHint:"当前为全头盔装扮，会覆盖常规头饰槽位",frameOf:"帧 {i} / {n}",defaultOutfitClean:"当前与默认装扮一致",dirtyOutfitLabel:"默认装扮尚未保存",baseBodyCannotSave:"基础素体不可设为默认装扮",readOnlySaveHint:"宿主为只读，无法保存",timelineLabel:"帧时间轴",frameLabel:"第 {n} 帧",saveDefaultOutfit:"设为默认装扮",saving:"保存中…",savedDefaultOutfit:"已设为默认装扮",saveOverrides:"保存",savedOverrides:"已保存配置",saveReadOnlyBuiltin:"内置示例只读",saveConflict:"文件已被修改，请先重新加载",conflictTitle:"文件在打开后已被磁盘上的其他修改更新。",reloadFile:"重新加载",conflictReloaded:"已重新加载最新文件",emptyTitle:"当前项目还没有角色",emptyDesc:"可以在对话中让 Agent 生成角色，或先打开内置示例体验播放效果。",emptyCta:"打开内置示例",refinePlaceholder:"输入你想调整的细节…",chipSilhouette:"轮廓",chipMotion:"动作",chipColors:"配色",chipOutfit:"装扮",catLocomotion:"移动",catCombat:"战斗",catDefense:"防御",catReaction:"受击",catOther:"其他",palOriginal:"原色",palEmber:"余烬",palFrost:"霜蓝",palForest:"林绿",tabHtml:"HTML <pxs-rig>",tabJs:"JavaScript",tabReact:"React",relPathNote:"相对工作区路径",builtinCodeNote:"内置示例（非工作区文件）",specTitle:"技术规格",specId:"标识 ID",specPipeline:"生产管线",pipelineModular:"零 AIGC 模块化 64×64",pipelineNb3:"PXS-Rig（AIGC 原生 / 内置模板）",specProfile:"规格档位",specCell:"单格尺寸",specViewport:"视口尺寸",specActions:"动作数量",specOutfits:"装扮数量",specFrameDuration:"帧间隔",specSchema:"格式版本",specSize:"文件大小",specPath:"文件路径",shortcutsTitle:"键盘快捷键",kbSpace:"播放 / 暂停",kbArrows:"逐帧",kbFlip:"翻转",kbBg:"背景",kbEsc:"关闭浮层",kbEnter:"发送微调",yourProject:"项目角色",starterDemos:"内置示例",refresh:"刷新列表",switchChar:"切换角色",switchAction:"切换动作",projectRigs:"项目角色",library:"角色库",open1to1:"1:1 查看",openInWorkbench:"在工作台试玩",backToHub:"← 返回总控台",modularRefBadge:"零 AIGC 模块化 64",modularGroupLabel:"零 AIGC 模块化 64×64",hubTitle:"PXS 全局工具箱",hubSubtitle:"跨项目共享资产与技能 · 无需打开工作区",hubWorkspace:"当前项目",hubWorkspaceDesc:"当前工作区发现的角色资产，点击直接进入工作台预览与操控。",hubWorkspaceBadge:"当前项目",hubTabsLabel:"工具箱视图",hubTabGlobal:"全局资产",hubTabWorkspace:"当前项目",hubWorkspaceRefresh:"刷新",hubWorkspaceEmptyTitle:"当前仓库暂未发现角色资产",hubWorkspaceEmptyDesc:"将编译好的 rig.json 或 .pxsrig 放到 .pxs-gen/ 或 public/rigs/ 下，或用 pxs-create 创建后点击刷新即可在此查看。",secPipelines:"两条创作管线 · 同一 PXS-Rig 协议",secPipelinesDesc:"两条管线输出完全相同的 .pxsrig 包，共用同一 Studio 与运行时",secModular:"零 AIGC 64×64 模块化配方",secModularDesc:"实时编译 · 配方 11 项 → 编译 13 动作 · 零 AIGC 调用",secSkills:"技能速查",secSkillsDesc:"一键复制起手 Prompt 粘贴至对话",copyPrompt:"复制 Prompt",secVfx:"公共特效库",secVfxDesc:"19 个公共特效 · 实时动画预览",vfxFilterAll:"全部",vfxFilterLoop:"循环",vfxFilterOnce:"单次",vfxFilterCombat:"战斗斩击",vfxFilterMove:"移动与环境",secProfiles:"AIGC 原生内置模板",secProfilesDesc:"9 套内置规格 · 按方向分组 · 按需加载",starterRefBadge:"选型参考模板",starterCliLabel:"CLI 命令",copyCliCmd:"复制 CLI 命令",secRef:"共享参考",secActions:"动作分类 (14)",secPalettes:"共享配色 (4)",vfxLoop:"循环",vfxOnce:"单次",vfxFrames:"{n} 帧",vfxDuration:"{ms} ms/帧",vfxCopyId:"复制 ID",vfxCopyBind:"复制绑定 JSON",appearance:"外观",appearanceCollapse:"收起外观面板",appearanceExpand:"展开外观面板",speed:"播放倍速",loopToggle:"循环播放",scrubTimeline:"拖拽搓帧时间轴",railVfx:"公共特效库",railTweak:"组件微调",railOnion:"洋葱皮",railInspect:"审片辅助",railExport:"导出 PNG 与透明 GIF",vfxDrawerEmpty:"点击任意特效卡片即可实时试挂到当前角色。",vfxSocket:"挂点",vfxLayer:"层级",vfxTriggerFrame:"触发帧",vfxClear:"清除试挂",vfxSendBind:"发送绑定 JSON",tweakTargetGear:"目标组件",tweakDragHint:"画布直接拖拽，或方向键微调（±1px / Shift ±5px）",tweakLayer:"前后层级",layerBack:"后层",layerFront:"前层",tweakOutline:"1px 外描边",outlineNone:"无",outlineAuto:"自适应深色",outlineCharcoal:"炭黑",outlineUmber:"深褐",outlineChalk:"浅粉笔色",hairLayersTitle:"头发三层显隐",hairLayersEmpty:"当前角色无独立 hairLayers。",hairBack:"后发",hairBangs:"刘海",hairTop:"头顶",tweakCompare:"按住对比原态",tweakComparing:"正在显示原态",tweakReset:"复位",tweakCopyDelta:"复制 Delta JSON",tweakSendDelta:"发送 Delta JSON",tweakNoGear:"当前未佩戴可微调组件。",exportTitle:"导出 PNG 与透明 GIF",exportFormat:"格式",exportFmtPng:"PNG 条带",exportFmtGif:"透明 GIF",exportScale:"导出倍率",exportDownload:"下载 PNG 条带",exportDownloadGif:"下载透明 GIF",inspectBase:"基准 y={y}",inspectGridHint:"≥4× 缩放自动开启像素网格",kbNudge:"微调挂点 ±1px（微调抽屉打开时）",kbNudgeFast:"微调挂点 ±5px",copiedItem:"已复制 {item}",sentToChat:"已发送至对话",slotAll:"无"},Yi={"en-US":Xi,"zh-CN":No};function V(e,n,t){let r=Yi[e]||Yi[Zi],i=Xi,a=r[n]??i[n]??n;if(t)for(let o of Object.keys(t))a=a.split(`{${o}}`).join(String(t[o]));return a}var To={idle:{en:"Idle",zh:"待机"},walk:{en:"Walk",zh:"行走"},run:{en:"Run",zh:"奔跑"},walk_exhausted:{en:"Exhausted Walk",zh:"力竭慢走"},skid:{en:"Skid",zh:"急停"},jump:{en:"Jump",zh:"跳跃"},fall:{en:"Fall",zh:"下落"},roll:{en:"Roll",zh:"翻滚"},guard:{en:"Guard",zh:"防御"},parry_recoil:{en:"Parry Recoil",zh:"格挡后仰"},hit:{en:"Hit",zh:"受击"},death:{en:"KO",zh:"倒下"},attack_unarmed:{en:"Unarmed Strike",zh:"空手攻击"},cast:{en:"Cast",zh:"施法"}},Fo={adventurer_tunic:{en:"Adventurer Tunic",zh:"冒险者外衣"},adventure_bandana:{en:"Adventure Bandana",zh:"冒险头巾"},paladin_armor:{en:"Paladin Armor",zh:"圣骑士铠甲"},paladin_helm_armor:{en:"Paladin Helm Armor",zh:"圣骑士全盔甲"}};function rn(e,n){let t=To[e];return t?n==="zh-CN"?t.zh:t.en:String(e).replace(/_/g," ").replace(/\\b\\w/g,r=>r.toUpperCase())}function Ji(e,n,t="en-US"){if(!e)return V(t,"baseOutfit");let r=Fo[e];if(r)return t==="zh-CN"?r.zh:r.en;let i=n?.outfits?.[e]?.label;return typeof i=="string"&&i.trim()?i:e.replace(/_/g," ")}function jn(e,n){let r={original:"palOriginal",ember:"palEmber",frost:"palFrost",forest:"palForest"}[e];return r?V(n,r):e}function Wr(e){return e.replace(/(?:\\.pxsrig|\\.rig\\.json|\\.json)$/i,"").replace(/[_-]+/g," ").replace(/\\b\\w/g,n=>n.toUpperCase()).replace(/\\s+/g," ").trim()}function Ao(e,n){return n.includes(e)||/\\.(?:pxsrig|rig\\.json|json)$/i.test(e)?!0:/^[^\\s/]+(?:_[^\\s/]+)+$/.test(e)}function qi(e){let n=u=>String(u??"").replace(/[\\u0000-\\u001f\\u007f]+/g," ").replace(/\\s+/g," ").trim(),t=n(e.source&&e.source.label),r=n(e.entryLabel),i=n(e.rigId)||n(e.source&&e.source.id),a=n(e.source&&e.source.path),o=n(e.entryPath),d=a||o||n(e.path),s=[i,a,o].filter(u=>u.length>0);for(let u of[t,r])if(u&&!Ao(u,s))return u;if(d){let u=d.split(/[\\\\/]/).filter(Boolean),f=u[u.length-1]||d;if(/^rig\\.json$/i.test(f)){let y=u.length>=2?u[u.length-2]:"",M=y&&y!=="."&&y!==".."?Wr(y):"";if(M)return M}let v=Wr(f);if(v)return v}if(i){let u=Wr(i);if(u)return u}return e.fallback||"PXS Rig"}function zn(e){if(!e||typeof e!="object")return;let n=e;typeof n.setAttribute=="function"&&n.setAttribute("translate","no"),n.translate=!1}function Qi(e={}){let n=e.navigatorLike,t=e.locale??(e.hostContext!==void 0?zi(e.hostContext,n):Kn(void 0,n)),r=new Set,i={get locale(){return t},t(a,o){return V(t,a,o)},setLocale(a){if(a!=="zh-CN"&&a!=="en-US")return;let o=t!==a;if(t=a,typeof document<"u"&&document.documentElement&&(document.documentElement.lang=a,document.documentElement.dataset.locale=a),o)for(let d of[...r])d(t,i.t)},applyHostContext(a,o){let d=zi(a,o!==void 0?o:n);return i.setLocale(d),t},subscribe(a){return r.add(a),()=>r.delete(a)},applyToDom(a){let o=a??(typeof document<"u"?document:void 0);if(!o||typeof o.querySelectorAll!="function")return;let d=(s,u,f)=>{let v=o.querySelectorAll(s);for(let y=0;y<v.length;y++){let M=v[y];if(typeof M.getAttribute=="function"&&M.getAttribute("translate")==="no")continue;let S=M.getAttribute(u);if(!S)continue;let I=V(t,S);f==="text"?M.textContent=I:u==="data-i18n-placeholder"?M.setAttribute("placeholder",I):u==="data-i18n-title"?M.setAttribute("title",I):u==="data-i18n-aria"&&M.setAttribute("aria-label",I)}};d("[data-i18n]","data-i18n","text"),d("[data-i18n-placeholder]","data-i18n-placeholder","attr"),d("[data-i18n-title]","data-i18n-title","attr"),d("[data-i18n-aria]","data-i18n-aria","attr"),typeof document<"u"&&document.documentElement&&(document.documentElement.lang=t,document.documentElement.dataset.locale=t)}};return i}var Vr=["darkroom","paper","alpha"];function _o(e){return e==="darkroom"||e==="paper"||e==="alpha"}function Yn(e){return e==="light"?"paper":"darkroom"}function Po(e){let n=Vr.indexOf(e);return Vr[(n+1)%Vr.length]}function ea(e={}){let n=e.theme||"dark",t=e.material||Yn(n),r=e.material!==void 0;return{get material(){return t},get theme(){return n},get pinned(){return r},setTheme(i){return n=i,r||(t=Yn(n)),t},setMaterial(i){return _o(i)&&(t=i,r=!0),t},cycle(){return this.setMaterial(Po(t))}}}function $r(e,n={}){let t=Nt(e);try{let i=ct(e,{actionName:n.actionName??void 0,directionName:n.directionName??void 0,outfitName:n.outfitName??void 0,lutName:n.lutName??void 0}).frames[0],a=-1;if(i){let o=i.layers.filter(s=>s.kind==="outfit"||s.kind==="base"),d=o.length>0?o:i.layers;for(let s of d){let u=typeof s.y=="number"?s.y:0;for(let f=0;f<s.height;f++)for(let v=0;v<s.width;v++){let y=s.indices[f*s.width+v];if(y===s.transparentIndex||y>=s.palette.length)continue;let M=f+u;M>a&&(a=M)}}}if(a>=0&&t.viewportH>0){let o=t.offsetY+a+1;return{footPct:Math.max(40,Math.min(98,o/t.viewportH*100)),footY:o,maxPixelY:a,viewportH:t.viewportH}}}catch{}return{footPct:88,footY:Math.round(t.viewportH*.88),maxPixelY:-1,viewportH:t.viewportH}}var Do=[{id:"html",labelKey:"tabHtml"},{id:"js",labelKey:"tabJs"},{id:"react",labelKey:"tabReact"}];function ta(e){let n="";for(let t=0;t<e.length;t++){let r=e.charCodeAt(t);r>=32&&r!==127&&(n+=e[t])}return n}function Kr(e){let t=ta(e).split("\\\\").join("/").split("/").filter(Boolean);return t.length>0?t[t.length-1]:""}function Ho(e){return ta(e).trim().split("\\\\").join("/").split("/").filter(r=>r.length>0&&r!=="."&&r!=="..").join("/")}function jr(e={}){let n=e.source&&e.source.kind==="path"?e.source.path||e.source.id:e.source?.path,t=e.path||n;return t&&t.trim()||e.fileName||(le(e.file)&&typeof e.file.name=="string"?e.file.name:"")?!1:!!(e.source&&e.source.kind==="builtin")}function Bo(e={}){let n=e.source&&e.source.kind==="path"?e.source.path||e.source.id:e.source?.path,t=e.path||n;if(t&&t.trim()){let o=Ho(t);if(o)return`./${o}`}let r=e.fileName||"";if(!r&&le(e.file)&&typeof e.file.name=="string"&&(r=e.file.name),r){let o=Kr(r);if(o)return`./${o}`}let i=e.rigId||e.source?.id||"rig",a=Kr(i)||"rig";return`./${/\\.(pxsrig|json)$/i.test(a)?a:`${a}.pxsrig`}`}function kn(e={}){return jr(e)?`builtin:${ce(Kr(e.rigId||e.source?.id||"rig"),64)||"rig"}`:Bo(e)}function Ur(e){let n=kn(e),t=ce(e.id||e.rig?.id||"rig",64)||"rig",r=ce(e.action||"idle",64)||"idle",i=e.direction&&ce(e.direction,16)||"S",a=ce(e.palette||Re,64)||Re,o=e.outfit&&ce(e.outfit,64)||"none",d=Number(e.scale),s=Number.isFinite(d)&&d>0?d:4,u=$i({id:t,action:r,direction:i,palette:a,outfit:o,scale:s,src:n}),f=["import { definePxsRig } from \'pxs-gen/render-canvas2d\';","","definePxsRig();","","export function CharacterPreview() {","  return (","    <pxs-rig",`      src=${JSON.stringify(n)}`,`      action=${JSON.stringify(r)}`,...e.direction?[`      direction=${JSON.stringify(i)}`]:[],`      palette=${JSON.stringify(a)}`,`      outfit=${JSON.stringify(o)}`,`      scale={${s}}`,"    />","  );","}"].join(`\n`);return{html:u.html,js:u.js,react:f,src:n}}function na(e={}){let n=!1,t="html";return{get isOpen(){return n},get activeTab(){return t},openDrawer(){n=!0},close(){n=!1},toggle(){return n=!n,n},setTab(r){(r==="html"||r==="js"||r==="react")&&(t=r)},tabs(r="en-US"){return Do.map(i=>({id:i.id,label:V(r,i.labelKey),active:i.id===t}))},snippets(r){return Ur(r)},activeSnippet(r){return Ur(r)[t]},async copy(r){let i=Ur(r)[t],a=e.writeText||(typeof navigator<"u"&&navigator.clipboard?o=>navigator.clipboard.writeText(o):null);if(!a)throw new Error("Clipboard access is blocked by the host");return await a(i),i}}}function Go(e){return!Number.isFinite(e)||e<0?"":e<1024?`${Math.round(e)} B`:`${(e/1024).toFixed(1)} KB`}function ra(e="en-US"){return[{keys:["Space"],label:V(e,"kbSpace")},{keys:["←","→"],label:V(e,"kbArrows")},{keys:["F"],label:V(e,"kbFlip")},{keys:["B"],label:V(e,"kbBg")},{keys:["Esc"],label:V(e,"kbEsc")}]}function ia(e){let n=e.locale||"en-US",t=e.rig,r=[],i=(s,u,f)=>{f==null||f===""||r.push({key:s,label:u,value:String(f),translate:"no"})},a=t?mt(t,null,null):null,o=Ge(a?.action||null);i("id",V(n,"specId"),ce(t?.id||e.source?.id||e.rigId||"rig",80));let d=[e.rigId,e.source?.id,t?.id].some(s=>typeof s=="string"&&s.startsWith("modular:"));if(i("pipeline",V(n,"specPipeline"),V(n,d?"pipelineModular":"pipelineNb3")),i("profile",V(n,"specProfile"),ce(t?.profile||"",64)),i("cell",V(n,"specCell"),t?.cell?`${t.cell}×${t.cell}`:""),t){let s=Nt(t);i("viewport",V(n,"specViewport"),`${s.viewportW}×${s.viewportH}`),i("actions",V(n,"specActions"),t.actions?Object.keys(t.actions).length:0),i("outfits",V(n,"specOutfits"),t.outfits?Object.keys(t.outfits).length:0);let u=a?.action.frameDurationMs;typeof u=="number"&&u>0&&i("frameDuration",V(n,"specFrameDuration"),`${u} ms`)}return o.length>1&&i("directions",V(n,"direction"),o.join(" ")),i("schema",V(n,"specSchema"),ce(t?.schemaVersion||"pxs-rig-character/1",64)),typeof e.bytes=="number"&&e.bytes>0&&i("bytes",V(n,"specSize"),Go(e.bytes)),i("path",V(n,"specPath"),kn({...e,rigId:e.rigId||e.rig?.id})),r}function aa(){let e=!1;return{get isOpen(){return e},openPopover(){e=!0},close(){e=!1},toggle(){return e=!e,e}}}var zr=[{id:"silhouette",labelKey:"chipSilhouette",tag:"Silhouette"},{id:"motion",labelKey:"chipMotion",tag:"Motion"},{id:"colors",labelKey:"chipColors",tag:"Colors"},{id:"outfit",labelKey:"chipOutfit",tag:"Outfit"}];function sa(e){return zr.some(n=>n.id===e)}function oa(e,n,t={}){let r=Wo(String(e||"")).trim();if(!r)return null;let i=ce(t.fileName||t.rigLabel||t.rigId||"character",80)||"character",a=n&&sa(n)?zr.find(u=>u.id===n):void 0,o=a?`[${a.tag}] `:"",d=[];t.action&&d.push(`action=${ce(t.action,64)}`),t.direction&&d.push(`dir=${ce(t.direction,16)}`),t.palette&&d.push(`palette=${ce(t.palette,64)}`),t.outfit&&d.push(`outfit=${ce(t.outfit,64)}`);let s=d.length>0?` (${d.join(", ")})`:"";return`Refine ${i}${s}: ${o}${r}`}function Wo(e){let n="";for(let t=0;t<e.length;t++){let r=e.charCodeAt(t);(r>=32&&r!==127||r===10)&&(n+=e[t])}return n}function la(e={}){let n=!1,t="",r=null,i=()=>{e.onStateChange&&e.onStateChange()};return{get isOpen(){return n},get text(){return t},get tag(){return r},open(){n=!0,i()},close(){n=!1,i()},toggle(){return n=!n,i(),n},setText(a){t=String(a??""),i()},selectTag(a){r=a!==null&&sa(a)?a:null,i()},toggleTag(a){return r=r===a?null:a,i(),r},chips(a="en-US"){return zr.map(o=>({id:o.id,tag:o.tag,selected:r===o.id,label:V(a,o.labelKey)}))},buildMessage(a={}){return oa(t,r,a)},async submit(a={}){let o=oa(t,r,a);if(!o)return null;let d;if(e.sendMessage)d=await e.sendMessage(o);else if(e.bridge)d=await e.bridge.request(Gr,wn(o));else throw new Error("Refine composer has no bridge configured");return t="",r=null,n=!1,i(),d}}}var Zn="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";function Vo(e){if(typeof btoa=="function"){let t="";for(let r=0;r<e.length;r+=8192)t+=String.fromCharCode(...e.subarray(r,r+8192));return btoa(t)}let n="";for(let t=0;t<e.length;t+=3){let r=e[t],i=t+1<e.length?e[t+1]:0,a=t+2<e.length?e[t+2]:0,o=r<<16|i<<8|a;n+=Zn[o>>18&63]+Zn[o>>12&63]+(t+1<e.length?Zn[o>>6&63]:"=")+(t+2<e.length?Zn[o&63]:"=")}return n}function ca(e){return`data:image/gif;base64,${Vo(e)}`}function $o(e,n){let t=1<<n,r=t+1,i=n+1,a=r+1,o=new Map,d=[],s=0,u=0,f=v=>{for(s|=v<<u,u+=i;u>=8;)d.push(s&255),s>>>=8,u-=8};if(f(t),e.length>0){let v=e[0];for(let y=1;y<e.length;y++){let M=e[y],S=v<<8|M,I=o.get(S);I!==void 0?v=I:(f(v),a<4096?(o.set(S,a++),a>1<<i&&i<12&&i++):(f(t),o.clear(),i=n+1,a=r+1),v=M)}f(v)}return f(r),u>0&&d.push(s&255),d}function Uo(e,n,t,r={}){if(e.length===0)throw new Error("No frames available to encode");let i=Math.max(1,Math.floor(n)),a=Math.max(1,Math.floor(t)),o=i*a,d=[0],s=[0],u=[0],f=new Map,v=[];for(let I of e){let A=I.rgba,G=new Uint8Array(o);for(let W=0;W<o;W++){let T=W*4;if((A[T+3]??0)<128)continue;let D=A[T]??0,Y=A[T+1]??0,Z=A[T+2]??0,L=D<<16|Y<<8|Z,$=f.get(L);if($===void 0){if(d.length<256)$=d.length,d.push(D),s.push(Y),u.push(Z);else{let we=1,ee=1/0;for(let ge=1;ge<256;ge++){let We=D-d[ge],be=Y-s[ge],ke=Z-u[ge],Se=We*We+be*be+ke*ke;if(Se<ee&&(ee=Se,we=ge,Se===0))break}$=we}f.set(L,$)}G[W]=$}v.push(G)}let y=2;for(;1<<y<d.length&&y<8;)y++;let M=1<<y,S=[71,73,70,56,57,97,i&255,i>>8&255,a&255,a>>8&255,240|y-1,0,0];for(let I=0;I<M;I++)S.push(d[I]??0,s[I]??0,u[I]??0);r.loop!=="once"&&S.push(33,255,11,78,69,84,83,67,65,80,69,50,46,48,3,1,0,0,0);for(let I=0;I<e.length;I++){let A=Math.min(65535,Math.max(2,Math.round(e[I].delayMs/10)));S.push(33,249,4,9,A&255,A>>8&255,0,0),S.push(44,0,0,0,0,i&255,i>>8&255,a&255,a>>8&255,0),S.push(y);let G=$o(v[I],y);for(let W=0;W<G.length;W+=255){let T=Math.min(G.length,W+255);S.push(T-W);for(let D=W;D<T;D++)S.push(G[D])}S.push(0)}return S.push(59),new Uint8Array(S)}function da(e,n){if(e.length===0)throw new Error("No frames available to export");let t=Math.max(1,Math.min(4,Math.round(n.scale??1))),r=n.createCanvas||en(),i=n.outlineHex?e.map(y=>nn(y,n.outlineHex,r)):e,a=Math.max(...i.map(y=>y.width)),o=Math.max(...i.map(y=>y.height));if(a<=0||o<=0)throw new Error("GIF frame dimensions must be positive");let d=a*t,s=o*t,u=Math.max(20,Math.round(n.frameDurationMs)),f=!!n.flipped,v=i.map(y=>{let M=y.width,S=y.height,I=new Uint8Array(d*s*4);if(M<=0||S<=0)return{rgba:I,delayMs:u};let A=y.getContext("2d");if(!A||typeof A.getImageData!="function")throw new Error("2D canvas getImageData is unavailable for GIF export");let G=A.getImageData(0,0,M,S).data;for(let W=0;W<s;W++){let T=Math.floor(W/t);if(!(T>=S))for(let D=0;D<d;D++){let Y=Math.floor(D/t),Z=f?a-1-Y:Y;if(Z<0||Z>=M)continue;let L=(T*M+Z)*4,$=(W*d+D)*4;I[$]=G[L],I[$+1]=G[L+1],I[$+2]=G[L+2],I[$+3]=G[L+3]}}return{rgba:I,delayMs:u}});return{bytes:Uo(v,d,s,{loop:n.loop}),width:d,height:s,delayMs:u,frameCount:v.length}}var ua=520;function fa(e,n){return e<ua||n}function Yr(e){return e<ua?"floating":"docked"}function Tt(e){return JSON.stringify(e,null,2)}function pa(e,n){let t=JSON.stringify(Lt(e));return n?`Bind VFX for ${n}: ${t}`:`Bind VFX: ${t}`}function ma(e,n){let t=JSON.stringify(e);return n?`Apply socket/layer tweak for ${n}: ${t}`:`Apply socket/layer tweak: ${t}`}async function Sn(e){if(typeof navigator<"u"&&navigator.clipboard&&typeof navigator.clipboard.writeText=="function")try{return await navigator.clipboard.writeText(e),"clipboard"}catch{}if(typeof document<"u"&&document.body&&typeof document.execCommand=="function"){let n=document.createElement("textarea");n.value=e,n.setAttribute("readonly",""),n.style.position="fixed",n.style.left="-9999px",document.body.appendChild(n),n.select();try{return document.execCommand("copy")?"execCommand":"unavailable"}finally{n.remove()}}return"unavailable"}function ha(e,n){if(typeof document>"u"||typeof e.toDataURL!="function")return!1;let t=e.toDataURL("image/png");if(!t)return!1;let r=document.createElement("a");return r.href=t,r.download=n.endsWith(".png")?n:`${n}.png`,r.style.display="none",document.body?(document.body.appendChild(r),r.click(),r.remove(),!0):!1}function ga(e,n){if(typeof document>"u"||!e.length)return!1;let t=ca(e);if(!t)return!1;let r=document.createElement("a");return r.href=t,r.download=n.endsWith(".gif")?n:`${n}.gif`,r.style.display="none",document.body?(document.body.appendChild(r),r.click(),r.remove(),!0):!1}function Ko(e,n,t=32,r=2){let i=Math.max(1,e),a=Math.max(1,n),o=Math.max(1,t-r*2),d=Math.min(o/i,o/a),s=Math.max(1,Math.round(i*d)),u=Math.max(1,Math.round(a*d));return{scale:d,dx:Math.max(0,Math.round((t-s)/2)),dy:Math.max(0,Math.round(t-r-u)),dw:s,dh:u}}function ba(e,n={}){let t=Math.max(1,Math.round(n.size||32)),r=n.createCanvas||en(n.document),i=lt(e);if(i.length===0)return null;let a=n.actionName&&i.includes(n.actionName)?n.actionName:i.includes("idle")?"idle":i[0];try{let o=ct(e,{actionName:a,directionName:n.directionName??"S",outfitName:n.outfitName??e.defaultOutfit,lutName:n.lutName||Re}),d=tn(o,r);if(d.length===0)return null;let s=r(t,t);s.width=t,s.height=t;let u=s.getContext("2d");if(!u)return null;u.imageSmoothingEnabled=!1,u.clearRect(0,0,t,t);let f=Ko(o.frameW,o.frameH,t),v=d[0];return u.drawImage(v,f.dx,f.dy,f.dw,f.dh),s}catch{return null}}var va=[{id:"pxs-create",descEn:"AIGC-Native or Zero-AIGC modular creation, CLI authoring & integration",descZh:"AIGC 原生与零 AIGC 模块化创作、分步 CLI 及项目接入",promptEn:"Use pxs-create to generate a 64px side-view adventurer with idle, run and attack actions and wire it into this web app.",promptZh:"用 pxs-create 帮我生成一个横版 64px 像素冒险者角色，含待机、跑动、攻击动作并接入当前网页项目。"},{id:"pxs-action-create",descEn:"Author & compile custom pxs-action/1 keyframe specs",descZh:"编写并编译自定义关键帧动作",promptEn:"Use pxs-action-create to add a double-slash combat action bound to vfx_dual_cross.",promptZh:"用 pxs-action-create 为当前角色新增一个二连斩 combat 动作并绑定 vfx_dual_cross 特效。"},{id:"pxs-character-export",descEn:"Export PNG sequences, sprite sheets, GIF & engine metadata",descZh:"导出 PNG、图集、GIF 与引擎数据",promptEn:"Use pxs-character-export to export this .pxsrig as 2x sprite sheets, GIF previews and Godot metadata.",promptZh:"用 pxs-character-export 把当前 .pxsrig 导出为 2× 精灵图集、GIF 预览和 Godot 元数据。"},{id:"pxs-use",descEn:"60-second starter integration into React, Vue or Phaser",descZh:"60 秒接入 React、Vue 或 Phaser",promptEn:"Use pxs-use to embed builtin side_chibi_64_mvp into a playable React Canvas component.",promptZh:"用 pxs-use 把内置示例 side_chibi_64_mvp 接入到一个带方向键移动的 React Canvas 组件。"}],Xn=["all","loop","once","combat","move"],ya=new Set(["vfx_slash_arc","vfx_slash_after","vfx_cast_charge","vfx_cast_burst","vfx_arrow_shot","vfx_dual_cross","vfx_heavy_smash","vfx_lance_thrust","vfx_punch_burst","vfx_silver_rapier_thrust","vfx_silver_scythe_cleave","vfx_silver_whip_arc","vfx_silver_reabsorb"]),xa={vfx_slash_arc:"斩击弧光",vfx_slash_after:"斩击残影",vfx_cast_charge:"施法蓄力",vfx_cast_burst:"施法迸发",vfx_roll_ball:"翻滚气团",vfx_skid_dust:"急停扬尘",vfx_arrow_shot:"风矢拖尾",vfx_dual_cross:"双刃十字斩",vfx_exhaust_sweat:"力竭喘息汗珠",vfx_heavy_smash:"重劈冲击",vfx_lance_thrust:"螺旋突刺",vfx_punch_burst:"疾拳爆点",vfx_sprint_legs:"疾跑风火轮",vfx_sprint_wind:"冲刺速度线",vfx_torch_flame_stk:"贴纸火炬焰",vfx_silver_rapier_thrust:"银镜刺剑流",vfx_silver_scythe_cleave:"银月镰刃波",vfx_silver_whip_arc:"银鞭离心弧",vfx_silver_reabsorb:"银丝回收"};function Jn(e,n,t="en-US"){return t==="zh-CN"&&xa[e]?xa[e]:typeof n?.label=="string"&&n.label.trim()?n.label:e}function qn(e,n,t){return t==="all"?!0:t==="loop"?n?.loop!==!1:t==="once"?n?.loop===!1:t==="combat"?ya.has(e):!ya.has(e)}var wa=[{id:"side2",titleEn:"Side-View 2-Way",titleZh:"横版两向",descEn:"R / L (mirrored) · side-scrolling & platformer",descZh:"左右 2 向（镜像翻转）· 横版动作 / 平台跳跃"},{id:"dir4",titleEn:"4-Way Top-Down",titleZh:"四向",descEn:"S / E / N + mirrored W · top-down RPG & fine heroic portraits",descZh:"S / E / N + 镜像 W · 俯视 4 向与高精立绘"},{id:"dir8",titleEn:"8-Way Isometric & Quadruped",titleZh:"八向",descEn:"5 canonical (S / SE / E / NE / N) + 3 mirrored · iso8 & quadruped",descZh:"5 主向（S / SE / E / NE / N）+ 3 镜像 · 等距 8 向与四足"}],ka=[{id:"side_chibi_64_mvp",profile:"side_chibi_64",dirGroup:"side2",persp:"side",labelEn:"Side Chibi 64",labelZh:"横版 Q 版 64",descEn:"14-action full MVP starter",descZh:"14 动作完整 MVP 示例",cell:64,viewportW:64,viewportH:80,actionCount:14,directions:[],weapons:["spirit_grimoire"],hats:[],outfits:["adventurer_tunic"],cliCommand:"npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out public/rigs/side_chibi_64_mvp --with-vfx"},{id:"cozy_48_pilot",profile:"cozy_48",dirGroup:"dir4",persp:"topdown4",labelEn:"Cozy 48",labelZh:"舒适四向 48",descEn:"Compact 4-way top-down pixel sprite",descZh:"轻量 4 向俯视像素角色",cell:48,viewportW:48,viewportH:60,actionCount:1,directions:["S","E","N"],weapons:[],hats:["cozy_hat"],outfits:["cozy_tunic"],cliCommand:"npx -y @pxs-gen/cli rig starter --id cozy_48_pilot --out public/rigs/cozy_48_pilot --with-vfx"},{id:"studio_64_pilot",profile:"studio_64",dirGroup:"dir4",persp:"topdown4",labelEn:"Studio 64",labelZh:"工作室四向 64",descEn:"Detailed 64px 4-way proportions",descZh:"精细 4 向角色比例",cell:64,viewportW:64,viewportH:80,actionCount:1,directions:["S","E","N"],weapons:["jade_sword"],hats:["jade_crown"],outfits:["xianxia_robe"],cliCommand:"npx -y @pxs-gen/cli rig starter --id studio_64_pilot --out public/rigs/studio_64_pilot --with-vfx"},{id:"heroic_128_pilot",profile:"heroic_128",dirGroup:"dir4",persp:"heroic",labelEn:"Heroic 128",labelZh:"高精立绘 128",descEn:"Two outfits + full-helm slot cover",descZh:"双装扮 + 全头盔覆盖槽位",cell:128,viewportW:128,viewportH:148,actionCount:1,directions:["S","E","N"],weapons:[],hats:["paladin_circlet"],outfits:["paladin_armor","paladin_helm_armor"],cliCommand:"npx -y @pxs-gen/cli rig starter --id heroic_128_pilot --out public/rigs/heroic_128_pilot --with-vfx"},{id:"heroic_256_pilot",profile:"heroic_256",dirGroup:"dir4",persp:"heroic",labelEn:"Heroic 256",labelZh:"高精细像素 256",descEn:"Fine-pixel 256px CC0 mannequin starter",descZh:"256px 细像素 CC0 灰模示例",cell:256,viewportW:256,viewportH:296,actionCount:1,directions:["S","E","N"],weapons:[],hats:[],outfits:[],cliCommand:"npx -y @pxs-gen/cli rig starter --id heroic_256_pilot --out public/rigs/heroic_256_pilot --with-vfx"},{id:"chibi_32_iso8",profile:"chibi_32_iso8",dirGroup:"dir8",persp:"iso8",labelEn:"Chibi 32 Iso8",labelZh:"迷你等距 32",descEn:"Retro 32px 8-way sprite",descZh:"复古 32px 8 向精灵",cell:32,viewportW:32,viewportH:40,actionCount:1,directions:["S","SE","E","NE","N"],weapons:["chibi_wand"],hats:["chibi_beret"],outfits:["urban_jacket"],cliCommand:"npx -y @pxs-gen/cli rig starter --id chibi_32_iso8 --out public/rigs/chibi_32_iso8 --with-vfx"},{id:"cozy_48_iso8",profile:"cozy_48_iso8",dirGroup:"dir8",persp:"iso8",labelEn:"Cozy 48 Iso8",labelZh:"舒适等距 48",descEn:"8-way isometric RPG starter",descZh:"8 向等距视角 RPG",cell:48,viewportW:48,viewportH:60,actionCount:1,directions:["S","SE","E","NE","N"],weapons:[],hats:["cozy_hat"],outfits:["cozy_tunic"],cliCommand:"npx -y @pxs-gen/cli rig starter --id cozy_48_iso8 --out public/rigs/cozy_48_iso8 --with-vfx"},{id:"studio_64_iso8",profile:"studio_64_iso8",dirGroup:"dir8",persp:"iso8",labelEn:"Studio 64 Iso8",labelZh:"工作室等距 64",descEn:"8-way detailed isometric fighter",descZh:"8 向精细等距角色",cell:64,viewportW:64,viewportH:80,actionCount:1,directions:["S","SE","E","NE","N"],weapons:["jade_sword"],hats:["jade_crown"],outfits:["xianxia_robe"],cliCommand:"npx -y @pxs-gen/cli rig starter --id studio_64_iso8 --out public/rigs/studio_64_iso8 --with-vfx"},{id:"quad_pet_64_shiba",profile:"quad_pet_64",dirGroup:"dir8",persp:"quad",labelEn:"Quad Pet 64 Shiba",labelZh:"四足柴犬 64",descEn:"8-way quadruped (5 canonical) + dual weapon slots",descZh:"8 向四足（5 主向）+ 双武器挂点",cell:64,viewportW:64,viewportH:72,actionCount:1,directions:["S","SE","E","NE","N"],weapons:["mini_pack","spirit_bell"],hats:["tiny_crown"],outfits:["adventure_bandana"],cliCommand:"npx -y @pxs-gen/cli rig starter --id quad_pet_64_shiba --out public/rigs/quad_pet_64_shiba --with-vfx"}],Zr={side:{en:"Side 2-way",zh:"横版 2 向"},topdown4:{en:"4-way",zh:"俯视 4 向"},iso8:{en:"Iso 8-way",zh:"等距 8 向"},quad:{en:"Quad 8-way",zh:"四足 8 向"},heroic:{en:"Heroic 4-way",zh:"高精 4 向"}},Sa=[{id:"idle",category:"locomotion",descEn:"Looping breathing pose",descZh:"循环呼吸待机"},{id:"walk",category:"locomotion",descEn:"Steady walk cycle",descZh:"匀速行走循环"},{id:"run",category:"locomotion",descEn:"Fast sprint stride",descZh:"快速奔跑循环"},{id:"walk_exhausted",category:"locomotion",descEn:"Fatigued slow walk",descZh:"力竭慢走循环"},{id:"skid",category:"locomotion",descEn:"Stop-slide brake",descZh:"急停滑步刹车"},{id:"jump",category:"locomotion",descEn:"Upward launch arc",descZh:"起跳上升帧"},{id:"fall",category:"locomotion",descEn:"Airborne descent",descZh:"空中下落帧"},{id:"roll",category:"locomotion",descEn:"Dodge roll burst",descZh:"翻滚闪避动作"},{id:"attack_unarmed",category:"combat",descEn:"Quick melee strike",descZh:"空手近战打击"},{id:"cast",category:"combat",descEn:"Charge & spell release",descZh:"施法蓄力释放"},{id:"guard",category:"defense",descEn:"Sustained block stance",descZh:"持盾/架势格挡"},{id:"parry_recoil",category:"defense",descEn:"Block knockback",descZh:"弹反后仰硬直"},{id:"hit",category:"reaction",descEn:"Damage flinch frame",descZh:"受击闪避反应"},{id:"death",category:"reaction",descEn:"Defeat collapse pose",descZh:"倒地终结姿态"}],Ca=[{key:"original",swatches:["#9f4b45","#ca685a","#c8ab93","#fdb495","#fdbea4"],descEn:"Default balanced ramp",descZh:"默认原始色阶"},{key:"ember",swatches:["#703119","#e9aa7f","#8e2826","#f7d0b0","#f9d4b5"],descEn:"Warm forged amber",descZh:"暖炽余烬色阶"},{key:"frost",swatches:["#517596","#e3bab0","#366da2","#f5ded4","#f7e2d8"],descEn:"Cool slate & glacier",descZh:"清冷霜蓝色阶"},{key:"forest",swatches:["#5c391c","#e3b487","#4a7c41","#f2d0ae","#f4d4b3"],descEn:"Earthy moss & bark",descZh:"自然林绿色阶"}],Ma=[{id:"ai-nb3",badgeEn:"AIGC-Native",badgeZh:"AIGC 原生",titleEn:"NB3 Native-Alpha Pipeline",titleZh:"NB3 原生透明管线",descEn:"12 profiles, multi-direction (iso8 / topdown4 / 128px / 256px / quadruped), default transparent RGBA cards, Pilot Gate.",descZh:"12 档规格、多视角（等距 8 向 / 俯视 4 向 / 128px / 256px 细像素高精 / 四足）、默认原生透明底卡与 Pilot Gate 审核。",cliCommand:"npx -y @pxs-gen/cli ref --ref1 --profile side_chibi_64 --out ./.pxs-gen/hero/ref1",promptEn:"Use pxs-create to generate a custom pixel character via NB3 native-alpha cards and integrate it into this project.",promptZh:"用 pxs-create 走 NB3 原生透明管线生成一个自定义像素角色，并接入当前项目。"},{id:"modular-64",badgeEn:"Zero-AIGC · 64×64",badgeZh:"零 AIGC · 64×64",titleEn:"Modular 64×64 & base-dress",titleZh:"64×64 模块化与非破坏叠穿",descEn:"Deterministic local compiler (28 animations, 2 palettes, zero image generation) plus non-destructive base-dress overlays.",descZh:"确定性本地编译（28 套内置动画、2 套调色板、零图像生成调用），支持在素体上非破坏性叠穿换装。",cliCommand:"npx -y @pxs-gen/cli modular compile --recipe base_female --out base_female.pxsrig",promptEn:"Use pxs-create with the Zero-AIGC base-dress / modular 64x64 pipeline to compile a deterministic character into .pxsrig.",promptZh:"用 pxs-create 走零 AIGC 的 64×64 模块化 / base-dress 管线编译一个确定性像素角色并输出为 .pxsrig。"}],Ea=[{id:"modular:base_female",recipeId:"base_female",profile:"side_chibi_64",paletteId:"crimson_valkyrie",labelEn:"Base Female",labelZh:"女性素体",cell:64,viewportW:64,viewportH:80,actionCount:13,listedActions:11,cliCommand:"npx -y @pxs-gen/cli modular compile --recipe base_female --out base_female.pxsrig"},{id:"modular:base_male",recipeId:"base_male",profile:"side_chibi_64",paletteId:"dungeon_knight",labelEn:"Base Male",labelZh:"男性素体",cell:64,viewportW:64,viewportH:80,actionCount:13,listedActions:11,cliCommand:"npx -y @pxs-gen/cli modular compile --recipe base_male --out base_male.pxsrig"}];function Oa(e,n="en-US"){return n==="zh-CN"?`用 pxs-create 走零 AIGC 64×64 模块化管线编译配方 ${e.recipeId}（${e.paletteId}，${e.listedActions}→${e.actionCount} 动作）为 .pxsrig，或在此素体上执行 base-dress 叠穿换装。`:`Use pxs-create with the Zero-AIGC modular 64x64 pipeline to compile recipe ${e.recipeId} (${e.paletteId}, ${e.listedActions}→${e.actionCount} actions) to .pxsrig, or layer gear on it with base-dress.`}function Ia(e,n="en-US"){let t=Zr[e.persp];return n==="zh-CN"?`用 pxs-create 基于 ${e.profile} (${e.viewportW}×${e.viewportH} ${t.zh}) 规格生成一个像素角色，包含待机与行走动作。`:`Use pxs-create with profile ${e.profile} (${e.viewportW}×${e.viewportH} ${t.en}) to generate a pixel character with idle and walk actions.`}var jo=["NW","N","NE","W",null,"E","SW","S","SE"];function Qn(e,n){let t=[];if(Array.isArray(e))for(let o of e)typeof o=="string"&&o.length>0&&!t.includes(o)&&t.push(o);let r=Tr.filter(o=>!t.includes(o)),i=t.length<=1,a=jo.map(o=>{if(o===null)return{key:null,center:!0,available:!1,disabled:!1,selected:!1,translucent:!1};let d=t.includes(o);return{key:o,center:!1,available:d,disabled:!d,selected:d&&o===n,translucent:!d}});return{hidden:i,available:t,missing:[...r],cells:a}}var Xr=["original","ember","frost","forest"],Jr=[[102,102,102],[153,153,153],[204,204,204]];function zo(e){return .2126*e[0]+.7152*e[1]+.0722*e[2]}function Yo(e,n){return Math.hypot(e[0]-n[0],e[1]-n[1],e[2]-n[2])}function qr(e){return`rgb(${e[0]}, ${e[1]}, ${e[2]})`}function er(e){if(!e)return[...Xr];let t=mt(e,null,null)?.strip.luts;if(t&&typeof t=="object"){let r=Object.keys(t),i=Xr.filter(d=>r.includes(d)),a=r.filter(d=>!i.includes(d)),o=[...i,...a];if(o.length>0)return o}return[...Xr]}function Zo(e,n,t,r=3){let i=new Map;for(let d=0;d<e.length;d++){let s=e[d];s===t||s<0||s>=n.length||i.set(s,(i.get(s)||0)+1)}let a=[...i.entries()].sort((d,s)=>s[1]-d[1]||d[0]-s[0]).map(([d])=>d),o=[];for(let d of[0,1]){for(let s of a){if(o.length>=r)break;if(o.includes(s))continue;let u=n[s];!u||u.length<3||d===0&&(zo(u)<28||o.some(f=>n[f]&&Yo(n[f],u)<42))||o.push(s)}if(o.length>=r)break}return o}function Qr(e,n={}){let t=Math.max(1,n.limit??3),r=n.lutName||Re,i=()=>{try{let a=mt(e,n.actionName??null,n.directionName??null),o=n.outfitName&&a?a.outfitSource[n.outfitName]:null,d=st(r,o,a?a.strip:null),s=d.length>=t?d:[...d,...Jr];return Array.from({length:t},(u,f)=>[...s[f]||Jr[f%3]])}catch{return Array.from({length:t},(a,o)=>[...Jr[o%3]])}};try{let o=ct(e,{actionName:n.actionName??void 0,directionName:n.directionName??void 0,outfitName:n.outfitName??void 0,lutName:r}).frames[0];if(!o||o.layers.length===0)return i();let d=o.layers.find(f=>f.kind==="outfit")||o.layers.find(f=>f.kind==="base")||o.layers[o.layers.length-1],u=Zo(d.indices,d.palette,d.transparentIndex,t).map(f=>d.palette[f]).filter(f=>Array.isArray(f)&&f.length>=3).map(f=>[f[0],f[1],f[2]]);if(u.length===0)return i();for(;u.length<t;)u.push([...u[u.length-1]]);return u.slice(0,t)}catch{return i()}}var ei=["locomotion","combat","defense","reaction","other"],Xo={idle:"locomotion",walk:"locomotion",run:"locomotion",walk_exhausted:"locomotion",skid:"locomotion",jump:"locomotion",fall:"locomotion",roll:"locomotion",guard:"defense",parry_recoil:"defense",hit:"reaction",death:"reaction",attack_unarmed:"combat",cast:"combat"},Ra={locomotion:"catLocomotion",combat:"catCombat",defense:"catDefense",reaction:"catReaction",other:"catOther"};function ti(e,n){let t=e?.actions?.[n];return!!(t?.taxonomy&&Array.isArray(t.taxonomy.vfxRefs)&&t.taxonomy.vfxRefs.length>0)}function Jo(e){return!e||!e.actions?!1:Object.values(e.actions).some(n=>!!(n?.taxonomy?.vfxRefs&&n.taxonomy.vfxRefs.length>0))}function qo(e,n){let t=Xo[n];if(t)return t;let r=e?.actions?.[n]?.taxonomy,i=le(r)&&typeof r.category=="string"?r.category:void 0;return i&&ei.includes(i)&&ei.includes(i)?i:"other"}function Qo(e,n,t="en-US"){let r=le(e)?e:null,i=Array.isArray(e)?e.filter(d=>typeof d=="string"):lt(r),a=new Map;for(let d of i){let s=qo(r,d),u=a.get(s)||[];u.push(d),a.set(s,u)}let o=[];for(let d of ei){let s=a.get(d);!s||s.length===0||o.push({id:d,label:V(t,Ra[d]),labelKey:Ra[d],items:s.map(u=>({id:u,label:rn(u,t),selected:u===n,hasVfx:r?ti(r,u):!1}))})}return o}function ni(e,n={}){let t=n.locale||"en-US",r=lt(e);if(r.length===0)return{kind:"hidden",visible:!1};let i=n.actionName&&r.includes(n.actionName)?n.actionName:r.includes("idle")?"idle":r[0];return r.length===1?{kind:"static",visible:!0,action:r[0],label:rn(r[0],t)}:r.length>6?{kind:"menu",visible:!0,grouped:!0,groups:Qo(e,i,t)}:{kind:"menu",visible:!0,grouped:!1,groups:[{id:"all",label:V(t,"motion"),labelKey:"motion",items:r.map(a=>({id:a,label:rn(a,t),selected:a===i,hasVfx:e?ti(e,a):!1}))}]}}function es(e){return!e||typeof e!="object"?!1:Object.values(e).some(n=>!!(n&&n.sprite&&typeof n.sprite.indices=="string"))}function ts(e,n={}){let t=es(e?.hats),r=n.locale||"en-US",i=n.outfitName!==void 0?n.outfitName==="base"||n.outfitName==="none"?"":n.outfitName||"":e?.defaultOutfit||"",a=i&&e?.outfits?e.outfits[i]:void 0,o=!!(a&&(a.coverage==="full_head"||a.suppressesHeadgear===!0)),d=t&&o?V(r,"fullHeadHint"):"";return{visible:t,disabled:t&&o,suppressedByOutfit:o,forceOff:t&&o,reason:o?"helm-over-gear":null,tip:d,reasonText:d}}function ri(e,n={}){let t=e&&e.outfits&&typeof e.outfits=="object"?Object.keys(e.outfits):[],r=n.locale||"en-US",i=n.outfitName,a="";i&&i!=="base"&&i!=="none"&&t.includes(i)?a=i:i===void 0&&e?.defaultOutfit&&t.includes(e.defaultOutfit)&&(a=e.defaultOutfit);let o=[{id:"",label:V(r,"baseOutfit"),selected:a===""}];for(let d of t)o.push({id:d,label:Ji(d,e,r),selected:a===d});return{visible:t.length>0,selected:a,options:t.length>0?o:[]}}var La={spirit_grimoire:"灵能法典",mini_pack:"迷你背包",spirit_bell:"灵铃",tiny_crown:"迷你王冠",paladin_circlet:"圣骑头环",jade_sword:"玉剑",jade_crown:"玉冠",chibi_wand:"Q版法杖",chibi_beret:"贝雷帽",cozy_hat:"暖绒帽"};function Cn(e,n,t="en-US"){return t==="zh-CN"&&La[e]?La[e]:n&&typeof n.label=="string"&&n.label.trim().length>0?n.label:e.replace(/_/g," ").replace(/\\b\\w/g,r=>r.toUpperCase())}function ns(e,n={}){let t=n.locale||"en-US";return ht(e).map(r=>({id:r.id,label:Cn(r.id,r.item,t),socket:r.socket,selected:n.selectedId===r.id}))}function Na(e,n,t){return Di(e,n,t)}function ii(e,n={}){let t=n.locale||"en-US",r=lt(e),i=n.actionName&&r.includes(n.actionName)?n.actionName:r.includes("idle")?"idle":r[0]||null,a=Ge(i&&e?.actions?e.actions[i]:void 0),o=a.includes(n.directionName||"")?n.directionName:a.includes("S")?"S":a[0]??null,d=Qn(a,o),s=ri(e,{outfitName:n.outfitName,locale:t}),u=ts(e,{outfitName:s.selected||null,locale:t}),f=ns(e,{locale:t}),v=i?ti(e,i):!1;return{motion:ni(e,{actionName:i,locale:t}),direction:{visible:!d.hidden,available:a},compass:d,palette:{visible:!0,keys:er(e)},outfit:s,weapon:{visible:f.length>0,options:f,count:f.length},headgear:u,vfx:{visible:Jo(e),actionHasVfx:v,tip:v?V(t,"vfxHintOn"):V(t,"vfxHintIdle")}}}var rs="E SE S SW W NW N NE".split(" "),[an,Pe,tr,ai,on,nr,rr,sn]="idle,walk,run,skid,jump,fall,roll,guard".split(","),is="unarmed,,sword_1,dual,polearm,heavy,staff,bow".split(",").map(e=>"attack"+(e?"_"+e:"")),as={L:"a",R:"d",U:"w",D:"s"},Mn=(e,n)=>Object.prototype.hasOwnProperty.call(e,n),Ta=(e,n)=>e<-n?-n:e>n?n:e;function Fa(e){let n=e.code||e.key||"";return n===" "||n[0]==="S"&&n[2]==="a"?" ":n[0]==="S"&&n[1]==="h"?"h":n[0]==="C"&&n[1]==="o"?"c":n[0]==="A"&&n[5]?as[n[5]]||"":n[0]==="K"&&n[2]==="y"&&n[3]?n[3].toLowerCase():n.length===1?n.toLowerCase():""}function Aa(e){for(let t of["sword","heavy","bow"]){let r=[1,2,3,4].map(i=>`attack_${t}_${i}`).filter(i=>Mn(e,i));if(r.length>1)return r}let n=is.find(t=>Mn(e,t))||Object.keys(e).find(t=>t.startsWith("attack"));return n?[n]:[]}function oi(e,n,t){let r=e?.actions?.[n];if(!r)return t;let i=r.strip||Object.values(r.directions||{})[0]?.strip,a=i?.width&&e?.cell?Math.max(1,Math.round(i.width/e.cell)):4;return Math.max(180,a*Math.max(40,Number(r.frameDurationMs)||100))}function _a(e){let{doc:n,stage:t,rigWrap:r,getPlayer:i,getRig:a}=e,o=!1,d=0,s=0,u=1,f=0,v=0,y=0,M=0,S=0,I=0,A=1,G=0,W=1,T=0,D=0,Y=0,Z=null,L=1,$=0,we=1,ee=0,ge=1,We=0,be="x",ke=null,Se=0,pe=!1,Ce=null,ye=null,X=null,re=[],q=new Set,de=()=>(e.isChinese()?"操控|操控关|移动|疾跑|攻击|翻滚|跳跃|防御|操控模式：开|已切回逐帧检视":"Play|Play Off|Move|Run|Attack|Roll|Jump|Guard|Play Mode: ON|Inspect Mode").split("|"),ie=x=>q.has(x),te=()=>a()?.actions,_=x=>{let w=te();return!!(w&&Mn(w,x))},ne=()=>{let x=i();if(x&&typeof x.directions=="function"){let K=x.directions();if(K.length>0)return K}let w=te();if(!w)return[];let N=x&&x.actionName?Ge(w[x.actionName]):[];if(N.length>0)return N;if(Mn(w,Pe)){let K=Ge(w[Pe]);if(K.length>0)return K}for(let K of Object.values(w)){let z=Ge(K);if(z.length>0)return z}return[]},H=()=>{let x=te();if(!x)return!1;let w=N=>(N.includes("N")||N.includes("S"))&&(N.includes("E")||N.includes("W"));return Mn(x,Pe)&&w(Ge(x[Pe]))?!0:Object.values(x).some(N=>w(Ge(N)))},Le=(x,w,N)=>x.setAttribute(w,String(N)),Q=(x,w)=>x.appendChild(w),De=(x,w,N)=>x?.addEventListener?.(w,N),Ue=x=>typeof requestAnimationFrame=="function"?requestAnimationFrame(x):0,En=()=>{r&&(r.style.transform=o?`translate3d(${Math.round(f)}px,${Math.round(v+y)}px,0)`:"")},gt=x=>{u=x;let w=i();w&&!H()&&w.flipped!==x<0&&w.setFlip(x<0)};function ae(x,w=!1){let N=i();!N||!x||!_(x)||(pe=!1,N.actionName!==x||w?(N.selectAction(x),N.playing||N.play(),Z=x,e.onSyncActionUi()):N.playing||N.play())}function bt(){let x=te();if(!x||G>0)return;let w=Aa(x);if(!w.length)return;Y<=0&&(D=0);let N=w[D++%w.length];Y=750,T=oi(a(),N,360),I=S=0,ae(N,!0)}function yt(){H()||G>0||y<-1||!_(on)&&!_(nr)||(M=-340,y=-1,T=I=0,ae(_(on)?on:nr,!0))}function xt(){if(!te()||G>0)return;if(!_(rr))return yt();let x=H();G=oi(a(),rr,360),W=u,we=x?L:u,ee=x?$:0,T=I=S=0,ae(rr,!0)}function Ve(){f=v=y=M=S=I=G=T=0,Se=0,ke=null,pe=!1,En(),o&&_(an)&&ae(an,!0)}let Xe=()=>{for(let[x,w]of re)Le(x,"data-on",[...w].some(ie)||w==="j"&&T>0||w===" l"&&G>0||w==="kw"&&y<-.5)},Ke=()=>{o&&Xe()};function On(x){if(!o){d=0;return}let w=Math.min(50,Math.max(1,x-(s||x))),N=w/1e3,K=Te=>Te>w?Te-w:0;s=x;let z=i(),qe=a(),Qe=qe?.actions;if(z&&Qe){let Te=H();Y=K(Y);let xe=+ie("d")-+ie("a"),Fe=Te?+ie("s")-+ie("w"):0,_t=xe!==0||Fe!==0,ln=ie("c"),dt=y>=-.5,Pt=_(sn);if(G>0)G=K(G),f+=we*290*N,v+=ee*290*N;else if(T>0)T=K(T),ln&&Pt&&(T=0,ae(sn));else if(ln&&Pt&&dt)S=I=0,ae(sn);else{if(xe&&gt(xe>0?1:-1),_t){let oe=xe&&Fe?Math.SQRT2:1;L=xe/oe,$=Te?Fe/oe:0}else Se=0,ke=null;if(Te&&_t){let oe=ne(),et=oe.includes("SE")||oe.includes("SW")||oe.includes("NE")||oe.includes("NW"),tt=null;if(xe!==0&&Fe!==0)if(et){let He=rs[Math.round(Math.atan2(Fe,xe)*4/Math.PI)+8&7];oe.includes(He)&&(tt=He,ke=He,Se=65)}else{let He=be==="y"?Fe>0?"S":"N":xe>0?"E":"W",wt=be==="y"?xe>0?"E":"W":Fe>0?"S":"N";tt=oe.includes(He)?He:oe.includes(wt)?wt:null}else{let He=xe!==0?xe>0?"E":"W":Fe>0?"S":"N";et&&Se>0&&ke&&ke.includes(He)&&oe.includes(ke)?(Se=K(Se),tt=ke):(Se=0,ke=null,tt=oe.includes(He)?He:null)}tt&&z.directionKey!==tt&&(z.selectDirection(tt,{preserveElapsed:!0}),e.onSyncActionUi())}let cn=ie("h")&&_t&&_(tr)&&dt;if(cn?(S+=w,I=0,A=u,ge=Te?L:u,We=Te?$:0):(S>=260&&dt&&_(ai)&&(I=oi(qe,ai,280),ge=Te?L:A,We=Te?$:0),S=0),I>0)I=K(I),f+=ge*110*N,v+=We*110*N,dt&&ae(ai);else if(_t){let oe=xe&&Fe?Math.SQRT2:1,et=cn?245:140;f+=xe/oe*et*N,v+=Fe/oe*et*N,dt&&ae(cn?tr:_(Pe)?Pe:an)}else dt&&(_(an)?ae(an):_(Pe)?(z.actionName!==Pe&&(z.selectAction(Pe),Z=Pe,e.onSyncActionUi()),pe||(pe=!0,z.seekFrame?.(0),e.onSyncActionUi())):ae(Z||Object.keys(Qe)[0]||null))}(y<0||M<0)&&(M+=1180*N,y+=M*N,y>=0?y=M=0:G<=0&&T<=0&&ae(M<0&&_(on)?on:_(nr)?nr:null)),f=Ta(f,t?Math.max(120,t.clientWidth-120>>1):240),v=Ta(v,Te&&t?Math.max(60,t.clientHeight-160>>1):0),En(),Xe()}d=Ue(On)}let In=()=>{d&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(d),d=0},Ne=(x,w,N)=>{let K=n.createElement(x);return x==="button"&&(K.type="button"),w&&(K.className=w),N&&(K.textContent=N),K};function Je(x,w,N,K){let z=Ne("button","wb-pc"),qe=Ne("span","wb-pb",x);Le(qe,"translate","no"),Q(z,qe),Q(z,Ne("span","",w)),De(z,"click",Qe=>{Qe.stopPropagation(),K()}),Q(X,z),re.push([z,N])}function vt(){if(!t)return;Ce||(Ce=Ne("div","wb-p"),ye=Ne("button","pxs-pill wb-pt"),De(ye,"click",()=>Ft(!o)),X=Ne("div","wb-pk"),Q(Ce,ye),Q(Ce,X),Q(t,Ce));let x=te()||{},w=de(),N=H();Ce.hidden=!Object.keys(x).length,Le(t,"data-play",o),Le(t,"data-play-2d",o&&N),ye&&(Le(ye,"aria-pressed",o),ye.textContent=w[o?0:1]+" (P)"),X&&(X.hidden=!o,X.replaceChildren?X.replaceChildren():X.textContent="",re=[],o&&((_(Pe)||N)&&(N?Je("WASD",w[2],"wasd",()=>{let K=i(),z=ne();if(!K||!z.length)return;let qe=z.indexOf(K.directionKey||""),Qe=z[(qe+1)%z.length];K.selectDirection(Qe,{preserveElapsed:!0}),e.onSyncActionUi()}):Je("A/D",w[2],"ad",()=>{gt(u>0?-1:1),ae(_(Pe)?Pe:an)})),_(tr)&&Je("Shift",w[3],"h",()=>ae(tr,!0)),Aa(x).length&&Je("J",w[4],"j",bt),_(rr)&&Je("Space",w[5]," l",xt),_(on)&&!N&&Je("W/K",w[6],"kw",yt),_(sn)&&Je("Ctrl",w[7],"c",()=>ae(sn,!0))))}function Ft(x,w=!1){let N=!!x;if(o===N)return vt();if(o=N,q.clear(),o)d||(s=0,d=Ue(On));else{In();let K=pe;if(Ve(),K){let z=i();z&&!z.playing&&z.play()}}!w&&e.onToast&&e.onToast(de()[o?8:9]),vt()}let At=x=>{let w=x?Fa(x):"";w&&(q.delete(w),Ke())};return typeof window<"u"&&(De(window,"keyup",At),De(window,"blur",()=>{q.clear(),Ke()}),De(window,"pointerup",x=>{x.button===2&&(q.delete("c"),Ke())})),De(t,"pointerdown",x=>{if(!o||e.isBlocked()||x.target?.closest?.("button,select,input,.wb-bottom-stack,.pxs-appearance-panel,.wb-scene-capsule,.wb-p"))return;let N=x.button;N?N===2&&_(sn)&&(q.add("c"),Xe()):bt()}),De(t,"contextmenu",x=>{o&&x.preventDefault()}),{get enabled(){return o},setEnabled:Ft,toggle:()=>Ft(!o),onRigChanged:()=>{Ve(),vt()},handleKeydown:x=>{if(!x||x.metaKey||x.altKey||e.isBlocked())return!1;let w=Fa(x);return w==="p"&&!x.ctrlKey&&!x.repeat?(x.preventDefault?.(),Ft(!o),!0):!o||!w||x.ctrlKey&&!(x.code||x.key||"").startsWith("Control")||!"adwshc jkl".includes(w)?!1:(x.preventDefault?.(),q.add(w),x.repeat||(w==="a"||w==="d"?be="x":(w==="w"||w==="s")&&(be="y"),w==="j"?bt():w===" "||w==="l"?xt():(w==="k"||!H()&&w==="w")&&yt()),Xe(),!0)},handleKeyup:At,resetPosition:Ve,stop:()=>{In(),q.clear()}}}var Pa={dark:["#38bdf8","#f59e0b","#38bdf8","#e5a94c"],light:["#0284c7","#d97706","#0284c7","#b87014"]},b=(e,n,t)=>{e&&e.setAttribute(n,String(t))},Ze=e=>{e&&e.replaceChildren&&e.replaceChildren()},k=(e,n,t)=>{e&&e.addEventListener(n,t)};function Da(e){let n=e.doc||document,t=c=>n.getElementById(c),r=(c,p="",h="")=>{let m=n.createElement(c);return p&&(m.className=p),h&&(m.textContent=h),m},i=(c,p)=>{let h=n.createElement("canvas");return h.width=c,h.height=p,h},{i18n:a,stageModel:o}=e,d=e.vfxBank,s=(c,p)=>a.t(c,p),u=()=>a.locale==="zh-CN",f=c=>e.onToast&&e.onToast(c),v=c=>e.onError&&e.onError(c),y=t("stage"),M=t("canvas"),S=t("inspect-canvas"),I=t("appearance-panel"),A=t("appearance-chip"),G=t("appearance-chip-swatches"),W=t("appearance-chip-label"),T=t("appearance-body"),D=t("appearance-title"),Y=t("appearance-collapse"),Z=t("palette-label"),L=t("palette-group"),$=t("outfit-group"),we=t("outfit-label"),ee=t("outfit"),ge=t("weapon-group"),We=t("weapon-label"),be=t("weapon-select"),ke=t("headgear-group"),Se=t("headgear-label"),pe=t("headgear-select"),Ce=t("headgear-reason"),ye=t("vfx-toggle"),X=t("vfx-label"),re=t("backdrop-group"),q=t("backdrop-darkroom"),de=t("backdrop-paper"),ie=t("backdrop-alpha"),te=t("zoom-out"),_=t("zoom-auto"),ne=t("zoom-label"),H=t("zoom-in"),Le=t("motion-group"),Q=t("action-toggle"),De=t("action-static"),Ue=t("action-menu"),En=t("direction-group"),gt=t("compass"),ae=t("play"),bt=t("prev-frame"),yt=t("step"),xt=t("flip"),Ve=t("speed-select"),Xe=t("loop-toggle"),Ke=t("scrub-bar"),On=t("scrub-fill"),In=t("scrub-thumb"),Ne=t("timeline"),Je=t("frame-label"),vt=t("rail-vfx"),Ft=t("rail-vfx-dot"),At=t("rail-tweak"),x=t("rail-tweak-dot"),w=t("rail-onion"),N=t("rail-inspect"),K=t("rail-export"),z=t("wb-drawer"),qe=t("wb-drawer-title"),Qe=t("wb-drawer-close"),Te=t("wb-panel-vfx"),xe=t("wb-vfx-filters"),Fe=t("wb-vfx-grid"),_t=t("wb-vfx-controls"),ln=t("wb-vfx-empty"),dt=t("wb-vfx-socket-label"),Pt=t("wb-vfx-socket"),cn=t("wb-vfx-layer-label"),oe=t("wb-vfx-layer-back"),et=t("wb-vfx-layer-front"),tt=t("wb-vfx-trigger-label"),He=t("wb-vfx-trigger-val"),wt=t("wb-vfx-trigger"),Ha=t("wb-vfx-dx-val"),ir=t("wb-vfx-dx"),Ba=t("wb-vfx-dy-val"),ar=t("wb-vfx-dy"),si=t("wb-vfx-clear"),Ga=t("wb-vfx-json"),li=t("wb-vfx-copy"),Rn=t("wb-vfx-send"),ci=t("wb-vfx-save"),Wa=t("wb-vfx-send-hint"),Va=t("wb-panel-tweak"),di=t("wb-tweak-empty"),$a=t("wb-tweak-body"),Ua=t("wb-tweak-gear-label"),or=t("wb-tweak-gear"),Ka=t("wb-tweak-drag-hint"),ja=t("wb-tweak-dx-val"),sr=t("wb-tweak-dx"),za=t("wb-tweak-dy-val"),lr=t("wb-tweak-dy"),Ya=t("wb-tweak-layer-label"),cr=t("wb-tweak-layer-back"),dr=t("wb-tweak-layer-front"),Za=t("wb-tweak-outline-title"),ur=t("wb-tweak-outline-toggle"),ui=t("wb-tweak-outline-presets"),Xa=t("wb-tweak-hair-title"),fi=t("wb-tweak-hair-empty"),fr=t("wb-tweak-hair-row"),Ln=t("wb-tweak-compare"),pi=t("wb-tweak-reset"),Ja=t("wb-tweak-json"),mi=t("wb-tweak-copy"),Nn=t("wb-tweak-send"),hi=t("wb-tweak-save"),qa=t("wb-tweak-send-hint"),pr=t("export-modal"),Qa=t("export-title"),gi=t("export-close"),eo=t("export-scale-label"),to=t("export-format-label"),mr=t("export-fmt-png"),hr=t("export-fmt-gif"),bi=t("export-stage"),Dt=t("export-canvas"),gr=t("export-meta"),br=t("export-download"),l=null,P=null,Me="",U="none",ve=!1,nt="png",Ee=2,Ht=0,Ae=!1,dn=null,yi=null,kt=!1,un=!1,$e=!1,St="auto",yr="all",se="",rt="center",it="front",je=0,Oe=0,Ie=0,J="",fn={index:0,count:1},xr=null,Bt=!1,xi=0,vi=0,wi=0,ki=0,Tn=!1,pn=!1,mn=!1,Gt=0,hn=new Map,vr=[],Wt=()=>(l&&J?l.gearTweaks[J]:null)||{dx:0,dy:0,layer:null},Si=()=>!!(l&&($e||Object.values(l.gearTweaks).some(c=>c.dx||c.dy||c.layer)||Object.values(l.hairVisibility).some(c=>c===!1))),Ci=()=>{let c=fa(e.getViewportWidth()||760,U!=="none");return yi!==c&&(yi=c,dn=null),dn!==null?dn:c},Mi=()=>{let c=y&&y.getBoundingClientRect?y.getBoundingClientRect():{width:0,height:0};return{width:Math.round(c.width>80?c.width:e.getViewportWidth()||720),height:Math.round(c.height>80?c.height:560)}},wr=()=>P?[...ht(P),...Qt(P)]:[],kr=()=>{try{return!!(typeof window<"u"&&window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)}catch{return!1}};function gn(c){let p=c||P;if(!p)return 2;try{let h=Nt(p),{width:m,height:g}=Mi(),C=U!=="none"&&Yr(e.getViewportWidth()||760)==="docked"?24:0;return xn(Math.min(Math.floor(Math.max(64,m-96-C)/Math.max(1,h.viewportW)),Math.floor(Math.max(64,g*.62)/Math.max(1,h.viewportH)))||1,1,6)}catch{return 2}}function ut(c){l&&(l.setScale(xn(c,1,6)),ne.textContent=`${l.scale}×`,te.disabled=l.scale<=1,H.disabled=l.scale>=6,me(),e.onStateChange&&e.onStateChange())}function me(){if(!un||!P||!l){S.hidden=!0,xr=null,b(S,"data-label-count",0),b(S,"data-pixel-grid",!1);return}S.hidden=!1;let{width:c,height:p}=Mi();S.width!==c&&(S.width=c),S.height!==p&&(S.height=p);let h=$r(P,{actionName:l.actionName,directionName:l.directionKey,outfitName:l.requestedOutfit,lutName:l.lut}),m=Vi(l.getInspectPoints(),{viewportW:l.viewportW,viewportH:l.viewportH,offsetY:l.offsetY,scale:l.scale,canvasW:c,canvasH:p,frameW:l.frameW,frameH:l.frameH,footPixelY:h&&h.maxPixelY>=0?h.maxPixelY+1:l.frameH,flipped:l.effectiveFlipped,minTop:48,maxBottom:Math.max(88,p-108)});xr=m,b(S,"data-label-count",m.labels.length),b(S,"data-pixel-grid",m.pixelGrid),b(S,"data-baseline-y",m.baselineY);let g=S.getContext("2d");if(!g||!g.beginPath)return;g.clearRect(0,0,c,p);let[,,C,O]=Pa[o.theme==="light"?"light":"dark"],R=o.material==="paper";if(m.pixelGrid){g.save(),g.strokeStyle=R?"rgba(92,67,34,0.16)":"rgba(255,255,255,0.08)",g.lineWidth=1,g.beginPath();let F=Math.max(4,l.scale);for(let j=m.frameX;j<=m.frameX+m.frameW;j+=F)g.moveTo(j+.5,m.frameY),g.lineTo(j+.5,m.frameY+m.frameH);for(let j=m.frameY;j<=m.frameY+m.frameH;j+=F)g.moveTo(m.frameX,j+.5),g.lineTo(m.frameX+m.frameW,j+.5);g.stroke(),g.restore()}g.save(),g.strokeStyle=C,g.globalAlpha=.7,g.setLineDash&&g.setLineDash([4,3]),g.beginPath(),g.moveTo(Math.max(12,m.frameX-24),m.baselineY+.5),g.lineTo(Math.min(c-12,m.frameX+m.frameW+24),m.baselineY+.5),g.stroke(),g.restore();let B=R?"rgba(255,255,255,0.92)":"rgba(16,19,25,0.9)";for(let F of m.labels)g.save(),g.strokeStyle=F.isGear?O:C,g.lineWidth=1,g.beginPath(),g.moveTo(F.crossX-4,F.crossY+.5),g.lineTo(F.crossX+4,F.crossY+.5),g.moveTo(F.crossX+.5,F.crossY-4),g.lineTo(F.crossX+.5,F.crossY+4),g.stroke(),g.beginPath(),g.globalAlpha=.72,g.moveTo(F.crossX,F.crossY),g.lineTo(F.elbowX,F.centerY),g.lineTo(F.anchorX,F.centerY),g.stroke(),g.globalAlpha=1,g.fillStyle=B,g.fillRect(F.pillX,F.pillY,F.pillW,F.pillH),g.strokeRect(F.pillX+.5,F.pillY+.5,F.pillW-1,F.pillH-1),g.fillText&&(g.fillStyle=R?"#17191f":"#eef0f4",g.font="500 10px ui-monospace,monospace",g.textBaseline="middle",g.fillText(F.tag,F.pillX+5,F.centerY+.5)),g.restore()}function Ct(){let c=P&&l?$r(P,{actionName:l.actionName,directionName:l.directionKey,outfitName:l.requestedOutfit,lutName:l.lut}):void 0,p=o.material;if(b(y,"data-backdrop",p),y.dataset&&(y.dataset.backdrop=p),c&&y.style&&y.style.setProperty("--pxs-ground-top",`${c.footPct.toFixed(2)}%`),l){let[h,m]=Pa[o.theme==="light"?"light":"dark"];l.setOnionColors(h,m),l.setOutlineBackdrop(p)}for(let[h,m,g]of[[q,"darkroom","bdDarkroom"],[de,"paper","bdPaper"],[ie,"alpha","bdAlpha"]])b(h,"aria-pressed",p===m),b(h,"aria-label",s(g)),h.title=s(g);b(re,"aria-label",s("backdrop")),b(_,"aria-label",s("zoomAuto")),_.title=s("zoomAuto"),me()}function Vt(c,p,h){Ze(c);for(let[m,g]of p){let C=n.createElement("option");C.value=m,C.textContent=g,c.appendChild(C)}c.value=h}function ze(){let c=Ci();if(b(I,"data-collapsed",c),A.hidden=!c,T.hidden=c,D.textContent=W.textContent=s("appearance"),b(Y,"aria-label",s("appearanceCollapse")),Y.title=s("appearanceCollapse"),b(A,"aria-label",s("appearanceExpand")),b(A,"aria-expanded",!c),!P||!l)return;Ze(G);for(let C of Qr(P,{actionName:l.actionName,directionName:l.directionKey,outfitName:l.requestedOutfit,lutName:l.lut})){let O=r("i");O.style.background=qr(C),G.appendChild(O)}Z.textContent=s("palette"),Ze(L);for(let C of er(P)){let O=r("button","pxs-pill wb-pal-btn");O.type="button",O.id=`palette-btn-${C}`;let R=jn(C,a.locale);b(O,"data-palette",C),b(O,"aria-pressed",l.lut===C),b(O,"aria-label",`${s("palette")}: ${R}`),O.title=R;let B=r("span","pxs-swatch-dots");b(B,"aria-hidden",!0);for(let F of Qr(P,{actionName:l.actionName,directionName:l.directionKey,outfitName:l.requestedOutfit,lutName:C})){let j=r("i");j.style.background=qr(F),b(j,"data-rgb",F.join(",")),B.appendChild(j)}O.appendChild(B),O.appendChild(r("span","",R)),k(O,"click",()=>Ye(()=>l.selectLut(C))),L.appendChild(O)}let p=ri(P,{outfitName:Me||void 0,locale:a.locale});if($.hidden=!p.visible,we.textContent=s("outfit"),b(ee,"aria-label",s("outfit")),p.visible){let C=l.resolvedOutfit();Me=Me==="base"?"base":Me&&p.options.some(O=>O.id===Me)?Me:C||"base",Vt(ee,p.options.map(O=>[O.id||"base",O.label]),Me)}else Me="";let h=ii(P,{actionName:l.actionName,directionName:l.directionKey,outfitName:Me||void 0,locale:a.locale}),m=ht(P),g=Qt(P);ge.hidden=m.length===0,We.textContent=s("weapon"),b(be,"aria-label",s("weapon")),m.length&&Vt(be,[["",s("slotAll")],...m.map(C=>[C.id,Cn(C.id,C.item,a.locale)])],l.showWeapon&&l.weaponId?l.weaponId:""),ke.hidden=g.length===0,Se.textContent=s("headgear"),b(pe,"aria-label",s("headgear")),g.length?(h.headgear.forceOff&&(l.showHeadgear||l.hatId)&&l.setHatId(null),pe.disabled=h.headgear.disabled,pe.title=h.headgear.tip||s("headgear"),Vt(pe,[["",s("slotAll")],...g.map(C=>[C.id,Cn(C.id,C.item,a.locale)])],!h.headgear.forceOff&&l.showHeadgear&&l.hatId?l.hatId:""),Ce.hidden=!h.headgear.disabled,Ce.textContent=h.headgear.disabled?h.headgear.reasonText:""):(Ce.hidden=!0,Ce.textContent=""),ye.hidden=!h.vfx.visible,X.textContent=s("vfx"),b(ye,"aria-pressed",l.showVfx),b(ye,"aria-label",s("vfx")),ye.title=h.vfx.tip}function $t(){let c=ni(P,{actionName:l?l.actionName:null,locale:a.locale});c.kind==="static"?(Q.hidden=!0,De.hidden=!1,De.textContent=c.label,Ae=!1):c.kind==="menu"?(Q.hidden=!1,De.hidden=!0,Q.textContent=rn(l&&l.actionName||c.groups[0].items[0].id,a.locale),b(Q,"aria-label",s("switchAction")),Q.title=s("switchAction")):(Q.hidden=!0,De.hidden=!0,Ae=!1),Le.hidden=c.kind==="hidden";let p=Ae&&c.kind==="menu";if(Ue.hidden=!p,b(Q,"aria-expanded",p),Ze(Ue),!(!p||c.kind!=="menu")){b(Ue,"aria-label",s("motion"));for(let h of c.groups){if(c.grouped){let m=r("div","menu-group-label",h.label);b(m,"data-group",h.id),Ue.appendChild(m)}for(let m of h.items){let g=r("button","menu-item",m.label);g.type="button",b(g,"role","option"),b(g,"data-action",m.id),b(g,"aria-selected",!!(l&&m.id===l.actionName)),k(g,"click",()=>{Ae=!1,Ye(()=>l.selectAction(m.id))}),Ue.appendChild(g)}}}}function Sr(){let c=Qn(l?l.directions():[],l?l.directionKey:null);if(En.hidden=c.hidden,b(gt,"aria-label",s("direction")),Ze(gt),c.hidden)return;let p=P&&P.actions&&l&&l.actionName?P.actions[l.actionName]:void 0;for(let h of c.cells){if(h.center||!h.key){let O=r("span","pxs-compass-center");b(O,"aria-hidden",!0),gt.appendChild(O);continue}let m=r("button","pxs-compass-cell",h.key);m.type="button",zn(m),b(m,"data-dir",h.key),m.disabled=h.disabled,b(m,"aria-pressed",!!(h.available&&l&&h.key===l.directionKey));let g=h.available?_r(p,h.key):null;if(g){let O=s("dirMirroredFrom",{dir:g});m.title=`${h.key} · ${O}`,b(m,"aria-label",`${s("direction")} ${h.key} (${O})`),b(m,"data-mirrored-from",g)}else b(m,"aria-label",h.available?`${s("direction")} ${h.key}`:h.key);let C=h.key;k(m,"click",()=>{!m.disabled&&l&&Ye(()=>l.selectDirection(C))}),gt.appendChild(m)}}function _e(){let c=!!(l&&l.playing);ae.textContent=s(c?"pause":"play"),b(ae,"aria-label",ae.textContent),b(bt,"aria-label",s("prevFrame")),bt.title=s("prevFrame"),b(yt,"aria-label",s("nextFrame")),yt.title=s("nextFrame"),b(xt,"aria-pressed",!!(l&&l.flipped)),b(xt,"aria-label",s("flip")),xt.title=s("flip"),b(Xe,"aria-pressed",!!(l&&l.forceLoop)),b(Xe,"aria-label",s("loopToggle")),Xe.title=s("loopToggle"),b(Ve,"aria-label",s("speed")),Ve.title=s("speed")}function Fn(c,p){let h=Math.max(1,p),m=h<=1?100:Math.round(c/(h-1)*100);On.style.width=`${m}%`,In.style.left=`${m}%`,Je.textContent=s("frameOf",{i:c+1,n:h}),b(Ke,"aria-label",s("scrubTimeline")),b(Ke,"aria-valuemax",h),b(Ke,"aria-valuenow",c+1);for(let g=0;g<Ne.children.length;g++){let C=Ne.children[g];g===c?b(C,"aria-current","step"):C.removeAttribute("aria-current")}}function Cr(c){Ze(Ne),b(Ne,"aria-label",s("timelineLabel"));for(let p=0;p<c;p++){let h=r("button","wb-tick-btn");h.type="button",b(h,"data-frame-index",p),b(h,"aria-label",s("frameLabel",{n:p+1})),k(h,"click",()=>{l&&(l.seekFrame(p),_e())}),Ne.appendChild(h)}Fn(fn.index,c)}function Ei(c){if(!l||l.frameCount()<=1)return;let p=Ke.getBoundingClientRect?Ke.getBoundingClientRect():{width:100,left:0},h=Math.max(0,Math.min(1,(c-(Number(p.left)||0))/Math.max(1,p.width||100)));l.seekFrame(Math.round(h*(l.frameCount()-1))),_e()}function ue(){let c=U!=="none"&&Yr(e.getViewportWidth()||760)==="floating";z.hidden=U==="none",b(z,"data-drawer",U),b(z,"data-floating",c),Te.hidden=U!=="vfx",Va.hidden=U!=="tweak",b(vt,"aria-pressed",U==="vfx"),b(At,"aria-pressed",U==="tweak"),b(w,"aria-pressed",kt),b(N,"aria-pressed",un),b(K,"aria-pressed",ve),Ft.hidden=!se,x.hidden=!Si();for(let[p,h]of[[vt,"railVfx"],[At,"railTweak"],[w,"railOnion"],[N,"railInspect"],[K,"railExport"],[Qe,"close"]])b(p,"aria-label",s(h)),p.title=s(h);qe.textContent=U==="vfx"?s("railVfx"):U==="tweak"?s("railTweak"):"",b(M,"data-drag",U==="tweak"&&!!J),b(M,"data-dragging",Bt)}function Oi(c){let p=kr();for(let h of vr){if(!h.d.frames.length)continue;let m=h.d.frames[p?0:Math.floor(c/h.d.frameDuration)%h.d.frames.length],g=Math.max(1,Math.min(2,Math.floor(Math.min(48/Math.max(1,m.width),36/Math.max(1,m.height)))||1)),C=m.width*g,O=m.height*g;h.c.width!==C&&(h.c.width=C),h.c.height!==O&&(h.c.height=O);let R=h.c.getContext("2d");R&&(R.imageSmoothingEnabled=!1,R.clearRect(0,0,C,O),R.drawImage(m,0,0,C,O))}}let An=()=>{Gt&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(Gt),Gt=0};function no(){if(An(),U!=="vfx"||(Oi(Date.now()),kr()||typeof requestAnimationFrame!="function"))return;let c=p=>{if(U!=="vfx"){Gt=0;return}Oi(p),Gt=requestAnimationFrame(c)};Gt=requestAnimationFrame(c)}let _n=c=>Math.max(-128,Math.min(128,Number.isFinite(c)?Math.round(c):0)),Mt=c=>c&&typeof c=="object"&&!Array.isArray(c)?JSON.parse(JSON.stringify(c)):{};function Ii(){let c=P&&P.slotOverrides&&P.slotOverrides.schemaVersion==="pxs-slot-overrides/1"?Mt(P.slotOverrides):{},p={schemaVersion:"pxs-slot-overrides/1",slots:Mt(c.slots)},h=Mt(c.items);if(l)for(let[g,C]of Object.entries(l.gearTweaks)){if(!C||!C.dx&&!C.dy&&!C.layer)continue;let O=Mt(h[g]),R=Mt(O.all),B=Mt(R.offset);(C.dx||C.dy)&&(R.offset={x:_n((Number(B.x)||0)+C.dx),y:_n((Number(B.y)||0)+C.dy)}),(C.layer==="back"||C.layer==="front")&&(R.layer=C.layer),O.all=R,h[g]=O}Object.keys(h).length&&(p.items=h);let m=Mt(c.vfx);if(se&&l){let g=l.actionName||"idle",C=Array.isArray(m[g])?[...m[g]].filter(R=>R&&R.vfxId!==se):[],O={vfxId:se,layer:it==="back"?"back":"front",triggerFrame:Math.max(0,Math.floor(je)),anchor:rt||"center"};(Oe||Ie)&&(O.offset={x:_n(Oe),y:_n(Ie)}),C.push(O),m[g]=C}return Object.keys(m).length&&(p.vfx=m),p}let Ri=(c,p,h,m,g)=>{let C=!!e.onSaveOverrides,O=C&&(!e.canSaveOverrides||e.canSaveOverrides());if(c&&(c.hidden=!C,c.disabled=!O||!p||mn,c.textContent=s(mn?"saving":"saveOverrides")),h){let R=[];if(C&&!O&&e.getSaveReadOnlyHint){let B=e.getSaveReadOnlyHint();B&&R.push(B)}m||R.push(g),h.hidden=R.length===0,h.textContent=R.join(" · ")}};async function Li(){if(!(mn||!e.onSaveOverrides||!P||e.canSaveOverrides&&!e.canSaveOverrides())){mn=!0,ft(),he();try{await e.onSaveOverrides(Ii())}catch(c){let p=c instanceof Error?c.message:String(c||"save failed");v(p),f(p)}finally{mn=!1,ft(),he()}}}function ft(){let c=!!se;ln.hidden=c,_t.hidden=!c,ln.textContent=s("vfxDrawerEmpty"),dt.textContent=s("vfxSocket"),cn.textContent=s("vfxLayer"),oe.textContent=s("layerBack"),et.textContent=s("layerFront"),b(oe,"aria-pressed",it==="back"),b(et,"aria-pressed",it==="front"),tt.textContent=s("vfxTriggerFrame"),He.textContent=String(je),wt.value=String(je),b(wt,"max",Math.max(0,(l?l.frameCount():4)-1)),Ha.textContent=`${Oe}px`,ir.value=String(Oe),Ba.textContent=`${Ie}px`,ar.value=String(Ie),si.textContent=s("vfxClear"),li.textContent=s("vfxCopyBind"),Rn.textContent=s("vfxSendBind"),Ga.textContent=c?Tt(Lt({vfxId:se,socket:rt,layer:it,triggerFrame:je,dx:Oe,dy:Ie})):"";let p=e.canSendChat();Rn.hidden=!p,Rn.disabled=!p||!c||pn,Ri(ci,c,Wa,p,u()?"可复制 JSON 粘贴到对话中使用。":"Copy JSON to paste into chat.")}let Be=()=>{l&&l.setVfxOverlay(se?{vfxId:se,socket:rt,layer:it,triggerFrame:je,dx:Oe,dy:Ie}:null),ue(),ft()};function Ut(){let c=d&&d.assets||{},p=Object.keys(c);Ze(xe);for(let m of Xn){let g=r("button","pxs-pill",m==="all"?`${s("vfxFilterAll")} ${p.length}`:s(m==="loop"?"vfxFilterLoop":m==="once"?"vfxFilterOnce":m==="combat"?"vfxFilterCombat":"vfxFilterMove"));g.type="button",b(g,"data-wb-vfx-filter",m),b(g,"aria-pressed",yr===m),k(g,"click",()=>{yr=m,Ut()}),xe.appendChild(g)}Ze(Fe),vr.length=0;for(let m of p){let g=c[m];if(!qn(m,g,yr))continue;if(!hn.has(m))try{hn.set(m,Un(g,"original",i))}catch{hn.set(m,null)}let C=hn.get(m)||null,O=r("button","wb-vfx-card");O.type="button",b(O,"data-wb-vfx-id",m),b(O,"aria-pressed",se===m);let R=r("div","pxs-stage wb-vfx-thumb");b(R,"data-backdrop","darkroom");let B=i(48,36);b(B,"aria-hidden",!0),R.appendChild(B),O.appendChild(R),O.appendChild(r("span","wb-vfx-name",Jn(m,g,a.locale))),k(O,"click",()=>{se=se===m?"":m,Be(),Ut()}),Fe.appendChild(O),C&&vr.push({d:C,c:B})}let h=[...new Set(["center","head_top","feet","weapon_tip",...l?l.getInspectPoints().map(m=>m.id):[]])];h.includes(rt)||(rt="center"),Vt(Pt,h.map(m=>[m,m]),rt),ft(),no()}function Mr(c){if(!(!l||!P||!c)){if(ht(P).some(p=>p.id===c)){(!l.showWeapon||l.weaponId!==c)&&l.setWeaponId(c);return}Qt(P).some(p=>p.id===c)&&!ii(P,{actionName:l.actionName,directionName:l.directionKey,outfitName:Me||void 0,locale:a.locale}).headgear.forceOff&&(!l.showHeadgear||l.hatId!==c)&&l.setHatId(c)}}let Kt=c=>{!l||!J||(Mr(J),l.setGearTweak(J,c),me(),ze(),he(),ue(),e.onStateChange&&e.onStateChange())},bn=(c,p)=>{let h=Wt();Kt({dx:Math.max(-32,Math.min(32,h.dx+c)),dy:Math.max(-32,Math.min(32,h.dy+p))})},Er=()=>{let c=Wt();return Wi({gearId:J||void 0,dx:c.dx,dy:c.dy,layer:c.layer,outline:$e?St:"none",hairLayers:l?l.hairVisibility:null})};function he(){let c=wr();di.hidden=c.length>0,$a.hidden=c.length===0,di.textContent=s("tweakNoGear"),c.length&&(!J||!c.some(R=>R.id===J))&&(J=c[0].id),Ua.textContent=s("tweakTargetGear"),Vt(or,c.map(R=>[R.id,`${Cn(R.id,R.item,a.locale)} (${R.socket||R.kind})`]),J),Ka.textContent=s("tweakDragHint");let p=Wt();ja.textContent=`${p.dx}px`,sr.value=String(p.dx),za.textContent=`${p.dy}px`,lr.value=String(p.dy),Ya.textContent=s("tweakLayer"),cr.textContent=s("layerBack"),dr.textContent=s("layerFront"),b(cr,"aria-pressed",p.layer==="back"),b(dr,"aria-pressed",p.layer==="front"),Za.textContent=s("tweakOutline"),ur.textContent=$e?u()?"已开启":"On":u()?"已关闭":"Off",b(ur,"aria-pressed",$e),Ze(ui);let h={auto:s("outlineAuto"),charcoal:s("outlineCharcoal"),umber:s("outlineUmber"),chalk:s("outlineChalk")};for(let R of _i){let B=r("button","wb-outline-btn");B.type="button",b(B,"data-outline-preset",R),b(B,"aria-pressed",St===R);let F=r("span","wb-outline-sw");F.style.background=Jt(R,o.material)||"#090b10",B.appendChild(F),B.appendChild(r("span","",h[R]||R)),k(B,"click",()=>{St=R,$e=!0,l&&l.setOutlinePreset(R,o.material),he(),ue(),e.onStateChange&&e.onStateChange()}),ui.appendChild(B)}Xa.textContent=s("hairLayersTitle");let m=P&&l?Na(P,l.actionName,l.directionKey):[];fi.hidden=m.length>0,fr.hidden=m.length===0,fi.textContent=s("hairLayersEmpty"),Ze(fr);let g={hair_back:s("hairBack"),hair_bangs:s("hairBangs"),hair_top:s("hairTop")};for(let R of m){let B=r("button","pxs-pill",g[R]);B.type="button",b(B,"data-hair-layer",R),b(B,"aria-pressed",l?l.hairVisibility[R]!==!1:!0),k(B,"click",()=>{l&&(l.setHairLayerVisibility(R,l.hairVisibility[R]===!1),he(),ue(),e.onStateChange&&e.onStateChange())}),fr.appendChild(B)}let C=!!(l&&l.comparingOriginal);Ln.textContent=s(C?"tweakComparing":"tweakCompare"),b(Ln,"aria-pressed",C),pi.textContent=s("tweakReset"),Ja.textContent=Tt(Er()),mi.textContent=s("tweakCopyDelta"),Nn.textContent=s("tweakSendDelta");let O=e.canSendChat();Nn.hidden=!O,Nn.disabled=!O||pn,Ri(hi,!!P,qa,O,u()?"可复制 Delta JSON 粘贴到对话中使用。":"Copy Delta JSON to paste into chat.")}let Or=()=>{Ht&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(Ht),Ht=0},Ni=()=>l?Math.max(20,Math.round(l.frameDuration/Math.max(.1,l.playbackSpeed))):100,Pn=()=>l&&!l.comparingOriginal?Jt(l.outlinePreset,o.material):null;function at(){if(Or(),pr.hidden=!ve,!(!ve||!l||!P)){Qa.textContent=s("exportTitle"),eo.textContent=s("exportScale"),to.textContent=s("exportFormat"),mr.textContent=s("exportFmtPng"),hr.textContent=s("exportFmtGif"),b(mr,"aria-pressed",nt==="png"),b(hr,"aria-pressed",nt==="gif"),b(gi,"aria-label",s("close"));for(let c of["1","2","4"])b(t(`export-scale-${c}`),"aria-pressed",String(Ee)===c);try{if(nt==="gif"){if(!l.frames.length)throw new Error("No frames available to export");br.textContent=s("exportDownloadGif"),b(bi,"data-backdrop","alpha");let c=Pn(),p=c?l.frames.map(F=>nn(F,c,i)):l.frames,h=Math.max(...p.map(F=>F.width)),m=Math.max(...p.map(F=>F.height)),g=h*Ee,C=m*Ee,O=Ni(),R=l.effectiveFlipped;Dt.width=g,Dt.height=C;let B=F=>{let j=p[F];if(!j)return;let fe=Dt.getContext("2d");if(!fe)return;fe.imageSmoothingEnabled=!1,fe.clearRect(0,0,g,C),R&&typeof fe.save=="function"&&typeof fe.translate=="function"&&typeof fe.scale=="function"&&typeof fe.restore=="function"?(fe.save(),fe.translate(g,0),fe.scale(-1,1),fe.drawImage(j,0,0,j.width*Ee,j.height*Ee),fe.restore()):fe.drawImage(j,0,0,j.width*Ee,j.height*Ee)};if(B(0),!kr()&&p.length>1&&typeof requestAnimationFrame=="function"){let F=0,j=0,fe=Yt=>{if(!ve||nt!=="gif"||!l){Ht=0;return}F||(F=Yt);let Zt=Math.floor(Math.max(0,Yt-F)/O)%p.length;Zt!==j&&(j=Zt,B(Zt)),Ht=requestAnimationFrame(fe)};Ht=requestAnimationFrame(fe)}gr.textContent=`${l.frameCount()}f · ${g}×${C} px @ ${Ee}× · ${O}ms`}else{br.textContent=s("exportDownload"),b(bi,"data-backdrop",o.material);let c=vn(l.frames,{scale:Ee,outlineHex:Pn(),flipped:l.effectiveFlipped,createCanvas:i});Dt.width=c.width,Dt.height=c.height;let p=Dt.getContext("2d");p&&(p.imageSmoothingEnabled=!1,p.clearRect(0,0,c.width,c.height),p.drawImage(c,0,0,c.width,c.height)),gr.textContent=`${l.frameCount()}f · ${c.width}×${c.height} px @ ${Ee}×`}}catch(c){gr.textContent=c instanceof Error?c.message:String(c)}}}function Ye(c){if(l)try{c(),ze(),$t(),Sr(),Ct(),_e(),Ne.children.length!==l.frameCount()&&Cr(l.frameCount()),Fn(l.currentFrameIndex(),l.frameCount()),U==="vfx"&&ft(),U==="tweak"&&he(),ve&&at(),me(),e.onStateChange&&e.onStateChange()}catch(p){v("Error: "+(p instanceof Error?p.message:"decode failed"))}}function Ir(){Ve.children.length!==Fr.length&&Vt(Ve,Fr.map(c=>[String(c),`${c}×`]),String(l?l.playbackSpeed:1)),Ve.value=String(l?l.playbackSpeed:1),b(te,"aria-label",s("zoomOut")),te.title=s("zoomOut"),b(H,"aria-label",s("zoomIn")),H.title=s("zoomIn"),Ct(),ze(),$t(),Sr(),_e(),l?Cr(l.frameCount()):Fn(fn.index,fn.count),ue(),U==="vfx"&&Ut(),U==="tweak"&&he(),ve&&at(),me()}function jt(c){U=U===c&&c!=="none"?"none":c,U!=="tweak"&&l&&l.comparingOriginal&&l.setComparingOriginal(!1),U==="tweak"&&J&&Mr(J),U==="vfx"?Ut():An(),U==="tweak"&&he(),ue(),ze(),me(),e.onOverlayChange&&e.onOverlayChange()}function Ti(c,p={}){P=c,Me="",J="",se="",Oe=0,Ie=0,je=0,$e=!1,St="auto",l?(l.stop(),l.vfxBank=d):l=new qt(M,{maxScale:6,minScale:1,vfxBank:d,onFrame:(m,g)=>{fn={index:m,count:g},Ne.children.length!==g&&Cr(g),Fn(m,g),l&&(ae.textContent=l.playing?s("pause"):s("play")),me()}}),l.showWeapon=!1,l.showHeadgear=!1,l.showVfx=!1,l.flipped=!1,l.setOutlinePreset("none",o.material),l.setOnionSkin(kt),l.setRig(c,{lutName:"original",keepScale:p.keepScale});let h=wr();J=h.length?h[0].id:"",ut(p.keepScale?l.scale:gn(c)),Ir(),l.play(),_e(),zt.onRigChanged(c)}function ro(c,p={}){if(!l){Ti(c,{keepScale:p.keepScale});return}let h=p.actionName!==void 0?p.actionName:l.actionName,m=p.directionName!==void 0?p.directionName:l.directionKey,g=p.lutName!==void 0?p.lutName:l.lut,C=p.outfitName!==void 0?p.outfitName:Me,O=p.keepScale!==void 0?p.keepScale:!0,R=l.showWeapon,B=l.weaponId,F=l.showHeadgear,j=l.hatId,fe=l.showVfx;P=c,Me=C,se="",Oe=0,Ie=0,je=0,$e=!1,St="auto",l.stop(),l.vfxBank=d,l.showWeapon=!1,l.showHeadgear=!1,l.showVfx=!1,l.setOutlinePreset("none",o.material),l.setOnionSkin(kt),l.setRig(c,{actionName:h,directionName:m,outfitName:C,lutName:g,keepScale:O});let Yt=ht(c),Zt=Qt(c);B&&Yt.some(yn=>yn.id===B)?l.setWeaponId(B):R&&!B&&Yt.length>0&&l.setShowWeapon(!0),j&&Zt.some(yn=>yn.id===j)?l.setHatId(j):F&&!j&&Zt.length>0&&l.setShowHeadgear(!0),fe&&l.setShowVfx(!0);let Rr=wr();(!J||!Rr.some(yn=>yn.id===J))&&(J=Rr.length?Rr[0].id:""),ut(O?l.scale:gn(c)),Ir(),l.play(),_e(),zt.onRigChanged(c)}async function Fi(c){if(!(pn||!e.canSendChat()||!e.onSendChat)){pn=!0,ft(),he();try{await e.onSendChat(c),f(s("sentToChat"))}catch(p){let h=(u()?"发送失败：":"Failed to send: ")+(p instanceof Error?p.message:String(p||"unknown error"));v(h),f(h)}finally{pn=!1,ft(),he()}}}let zt=_a({doc:n,stage:y,rigWrap:M,getPlayer:()=>l,getRig:()=>P,isChinese:u,isBlocked:()=>U!=="none"||ve||Ae,onSyncActionUi:()=>{$t(),Sr(),_e(),me()},onToast:f});function io(c){if(!c||typeof c.key!="string"||c.metaKey||c.altKey)return!1;let p=c.target,h=p&&p.tagName?p.tagName.toUpperCase():"";if(c.key==="Escape")return ve?(ve=!1,at(),ue(),e.onOverlayChange&&e.onOverlayChange(),!0):Ae?(Ae=!1,$t(),!0):U!=="none"?(jt("none"),!0):!1;if(p&&(p.isContentEditable||h==="INPUT"||h==="TEXTAREA"||h==="SELECT")||!l)return!1;if(zt.handleKeydown(c))return!0;if(c.ctrlKey)return!1;if(U==="tweak"&&J&&/^Arrow/.test(c.key)){c.preventDefault&&c.preventDefault();let m=c.shiftKey?5:1;return bn(c.key==="ArrowLeft"?-m:c.key==="ArrowRight"?m:0,c.key==="ArrowUp"?-m:c.key==="ArrowDown"?m:0),!0}return c.key===" "||c.key==="Spacebar"?(c.preventDefault&&c.preventDefault(),l.toggle(),_e(),!0):c.key==="ArrowLeft"?(c.preventDefault&&c.preventDefault(),Ye(()=>l.stepFrame(-1)),!0):c.key==="ArrowRight"?(c.preventDefault&&c.preventDefault(),Ye(()=>l.stepFrame(1)),!0):c.key==="f"||c.key==="F"?(l.toggleFlip(),_e(),me(),!0):c.key==="b"||c.key==="B"?(o.cycle(),Ct(),!0):!1}k(Y,"click",()=>{dn=!0,ze(),me()}),k(A,"click",()=>{dn=!1,ze(),me()}),k(ee,"change",()=>{l&&(Me=ee.value||"base",Ye(()=>l.selectOutfit(Me)))}),k(be,"change",()=>{if(l){let c=be.value||null;Ye(()=>{l.setWeaponId(c),c&&(J=c)})}}),k(pe,"change",()=>{if(l&&!pe.disabled){let c=pe.value||null;Ye(()=>{l.setHatId(c),c&&(J=c)})}}),k(ye,"click",()=>{l&&(l.setShowVfx(!l.showVfx),ze())}),k(q,"click",()=>{o.setMaterial("darkroom"),Ct()}),k(de,"click",()=>{o.setMaterial("paper"),Ct()}),k(ie,"click",()=>{o.setMaterial("alpha"),Ct()}),k(te,"click",()=>l&&ut(l.scale-1)),k(H,"click",()=>l&&ut(l.scale+1)),k(_,"click",()=>P&&ut(gn(P))),k(y,"wheel",c=>{l&&(c.preventDefault&&c.preventDefault(),ut(l.scale+(c.deltaY<0?1:-1)))}),k(y,"dblclick",()=>P&&ut(gn(P))),k(Q,"click",()=>{Ae=!Ae,$t(),e.onOverlayChange&&e.onOverlayChange()}),k(ae,"click",()=>{l&&(l.toggle(),_e())}),k(bt,"click",()=>l&&Ye(()=>l.stepFrame(-1))),k(yt,"click",()=>l&&Ye(()=>l.stepFrame(1))),k(xt,"click",()=>{l&&(l.toggleFlip(),_e(),me())}),k(Ve,"change",()=>{let c=Number(Ve.value);l&&Number.isFinite(c)&&c>0&&l.setPlaybackSpeed(c)}),k(Xe,"click",()=>{l&&(l.setForceLoop(!l.forceLoop),_e())}),k(Ke,"pointerdown",c=>{let p=c;typeof p.button=="number"&&p.button!==0||(Tn=!0,Ei(p.clientX))}),k(M,"pointerdown",c=>{if(U!=="tweak"||!J||!l)return;let p=c;if(typeof p.button=="number"&&p.button!==0)return;let h=Wt();Bt=!0,xi=p.clientX,vi=p.clientY,wi=h.dx,ki=h.dy,ue()});let Ai=()=>{Tn=!1,Bt&&(Bt=!1,ue()),l&&l.comparingOriginal&&(l.setComparingOriginal(!1),he())};typeof window<"u"&&(k(window,"pointermove",c=>{let p=c;Tn&&Ei(p.clientX),Bt&&l&&J&&Kt({dx:Math.max(-32,Math.min(32,wi+Math.round((p.clientX-xi)/Math.max(1,l.scale)*(l.effectiveFlipped?-1:1)))),dy:Math.max(-32,Math.min(32,ki+Math.round((p.clientY-vi)/Math.max(1,l.scale))))})}),k(window,"pointerup",Ai),k(window,"pointercancel",Ai)),k(vt,"click",()=>jt("vfx")),k(At,"click",()=>jt("tweak")),k(w,"click",()=>{kt=!kt,l&&l.setOnionSkin(kt),ue()}),k(N,"click",()=>{un=!un,me(),ue()}),k(K,"click",()=>{ve=!ve,at(),ue(),e.onOverlayChange&&e.onOverlayChange()}),k(Qe,"click",()=>jt("none")),k(Pt,"change",()=>{rt=Pt.value||"center",Be()}),k(oe,"click",()=>{it="back",Be()}),k(et,"click",()=>{it="front",Be()}),k(wt,"input",()=>{je=Math.max(0,Math.floor(Number(wt.value)||0)),Be()}),k(ir,"input",()=>{Oe=Math.round(Number(ir.value)||0),Be()}),k(t("wb-vfx-dx-minus"),"click",()=>{Oe=Math.max(-32,Oe-1),Be()}),k(t("wb-vfx-dx-plus"),"click",()=>{Oe=Math.min(32,Oe+1),Be()}),k(ar,"input",()=>{Ie=Math.round(Number(ar.value)||0),Be()}),k(t("wb-vfx-dy-minus"),"click",()=>{Ie=Math.max(-32,Ie-1),Be()}),k(t("wb-vfx-dy-plus"),"click",()=>{Ie=Math.min(32,Ie+1),Be()}),k(si,"click",()=>{se="",Be(),Ut()}),k(li,"click",async()=>{if(!se)return;let c=Tt(Lt({vfxId:se,socket:rt,layer:it,triggerFrame:je,dx:Oe,dy:Ie})),p=await Sn(c);f(p==="unavailable"?c:s("copiedItem",{item:se}))}),k(Rn,"click",()=>{se&&Fi(pa({vfxId:se,socket:rt,layer:it,triggerFrame:je,dx:Oe,dy:Ie},e.getRigLabel()))}),k(ci,"click",()=>{Li()}),k(or,"change",()=>{J=or.value,Mr(J),ze(),he(),me()}),k(sr,"input",()=>Kt({dx:Math.round(Number(sr.value)||0)})),k(t("wb-tweak-dx-minus"),"click",()=>bn(-1,0)),k(t("wb-tweak-dx-plus"),"click",()=>bn(1,0)),k(lr,"input",()=>Kt({dy:Math.round(Number(lr.value)||0)})),k(t("wb-tweak-dy-minus"),"click",()=>bn(0,-1)),k(t("wb-tweak-dy-plus"),"click",()=>bn(0,1)),k(cr,"click",()=>Kt({layer:Wt().layer==="back"?null:"back"})),k(dr,"click",()=>Kt({layer:Wt().layer==="front"?null:"front"})),k(ur,"click",()=>{$e=!$e,l&&l.setOutlinePreset($e?St:"none",o.material),he(),ue(),e.onStateChange&&e.onStateChange()});let ao=()=>{l&&l.comparingOriginal&&(l.setComparingOriginal(!1),he())};k(Ln,"pointerdown",()=>{l&&(l.setComparingOriginal(!0),he())});for(let c of["pointerup","pointerleave","pointercancel"])k(Ln,c,ao);k(pi,"click",()=>{l&&(l.clearGearTweaks(),$e=!1,St="auto",l.setOutlinePreset("none",o.material),l.hairVisibility={},l.setComparingOriginal(!1),l.setVfxOverlay(l.vfxOverlay),me(),he(),ue(),e.onStateChange&&e.onStateChange())}),k(mi,"click",async()=>{let c=Tt(Er()),p=await Sn(c);f(p==="unavailable"?c:s("copiedItem",{item:"Delta JSON"}))}),k(Nn,"click",()=>{Fi(ma(Er(),e.getRigLabel()))}),k(hi,"click",()=>{Li()}),k(gi,"click",()=>{ve=!1,at(),ue(),e.onOverlayChange&&e.onOverlayChange()}),k(mr,"click",()=>{nt!=="png"&&(nt="png",at())}),k(hr,"click",()=>{nt!=="gif"&&(nt="gif",at())});for(let c of["1","2","4"])k(t(`export-scale-${c}`),"click",()=>{Ee=Number(c),at()});return k(br,"click",()=>{if(!(!l||!P))try{if(nt==="gif"){let c=da(l.frames,{scale:Ee,frameDurationMs:Ni(),loop:l.effectiveLoop()?"infinite":"once",outlineHex:Pn(),flipped:l.effectiveFlipped,createCanvas:i}),p=`${P.id||"rig"}-${l.actionName||"idle"}${l.directionKey?"-"+l.directionKey:""}-${Ee}x.gif`;f(ga(c.bytes,p)?p:s("copied"))}else{let c=vn(l.frames,{scale:Ee,outlineHex:Pn(),flipped:l.effectiveFlipped,createCanvas:i}),p=`${P.id||"rig"}-${l.actionName||"idle"}-${Ee}x.png`;f(ha(c,p)?p:s("copied"))}}catch(c){v(c instanceof Error?c.message:String(c))}}),{get player(){return l},get drawer(){return U},get exportOpen(){return ve},get actionMenuOpen(){return Ae},get appearanceCollapsed(){return Ci()},get inspectEnabled(){return un},get onionEnabled(){return kt},get tweakDirty(){return Si()},get lastInspectLayout(){return xr},get lastFrame(){return fn},buildSlotOverrides:Ii,setVfxBank:c=>{d=c,hn.clear(),l&&(l.vfxBank=c),U==="vfx"&&Ut(),ze()},setPlayEnabled:(c,p)=>{zt.setEnabled(c,p)},setRig:Ti,reloadRig:ro,clearRig:()=>{l&&(l.pause(),l.stop()),P=null,Bt=!1,Tn=!1,ve=!1,Ae=!1,zt.setEnabled(!1,!0),An(),Or(),pr&&(pr.hidden=!0),Ue&&(Ue.hidden=!0),b(Q,"aria-expanded",!1),me(),ue()},setDrawer:jt,closeDrawer:()=>{U!=="none"&&jt("none")},closeExport:()=>{ve&&(ve=!1,at(),ue(),e.onOverlayChange&&e.onOverlayChange())},closeActionMenu:()=>{Ae&&(Ae=!1,$t())},handleKeydown:io,applyScale:ut,computeFitScale:gn,applyStageMaterial:Ct,syncLayout:()=>{ue(),ze(),me()},syncPlayback:()=>{_e()},renderAll:Ir,updateChatHint:()=>{ft(),he()},stop:()=>{zt.stop(),An(),Or(),l&&l.stop()}}}return po(os);})();\nglobalThis.PXSPlayer = PXSStudioUI;\n</script><script>(()=>{"use strict";const l=PXSStudioUI,V="side_chibi_64_mvp",Me={name:"pxs-studio",version:__PXS_VERSION__};let R=null,re=null;const i=t=>document.getElementById(t),d=(t,n,a)=>{const o=document.createElement(t);return n&&(o.className=n),a&&(o.textContent=a),o},c=(t,n,a)=>t.setAttribute(n,String(a)),b=(t,...n)=>{for(const a of n)t.appendChild(a)},p=(t,n,a)=>t.addEventListener(n,a),I=t=>t.replaceChildren(),W=(t,n)=>{const a=document.createElement("canvas");return a.width=t,a.height=n,a},Z=i("app"),Te=i("status"),Ee=i("back-to-hub"),Xt=i("aux-switcher"),le=i("rig-switcher-btn"),Jt=i("switcher-avatar"),ot=i("switcher-label"),A=i("rig-switcher-menu"),ce=i("refresh"),Yt=i("body-wrap"),Qt=i("copilot-footer"),en=i("refine-composer"),v=i("refine-input"),Se=i("refine-send"),it=i("refine-close"),Re=i("use-in-project"),de=i("refine-toggle"),$=i("feedback-status"),st=i("overlay-scrim"),U=i("details-toggle"),tn=i("details-popover"),nn=i("details-title"),an=i("details-close"),rt=i("details-specs"),Ie=i("details-shortcuts"),X=i("code-toggle"),on=i("code-drawer"),sn=i("code-close"),rn=i("code-rel-note"),ln=i("code-path"),cn=i("code-snippet"),Pe=i("code-copy"),ue=i("code-status"),lt={html:i("code-tab-html"),js:i("code-tab-js"),react:i("code-tab-react")},Oe=i("hub"),dn=i("hub-brand"),un=i("hub-title"),hn=i("hub-version"),pn=i("hub-subtitle"),fn=i("hub-tabbar"),bn=i("hub-tabs"),J=i("hub-tab-global"),gn=i("hub-tab-global-label"),Y=i("hub-tab-workspace"),mn=i("hub-tab-workspace-label"),he=i("hub-tab-workspace-count"),yn=i("hub-panel-global"),kn=i("hub-panel-workspace"),ia=i("hub-workspace-section"),xn=i("hub-workspace-title"),Cn=i("hub-workspace-desc"),_e=i("hub-workspace-grid"),De=i("hub-workspace-refresh"),vn=i("hub-workspace-empty"),wn=i("hub-workspace-empty-title"),Mn=i("hub-workspace-empty-desc"),Tn=i("hub-pipelines-title"),En=i("hub-pipelines-desc"),ct=i("hub-pipelines-grid"),Sn=i("hub-modular-title"),Rn=i("hub-modular-desc"),dt=i("hub-modular-grid"),In=i("hub-skills-title"),Pn=i("hub-skills-desc"),Ve=i("hub-skills-grid"),On=i("hub-vfx-title"),_n=i("hub-vfx-desc"),ut=i("hub-vfx-filters"),ht=i("hub-vfx-grid"),Dn=i("hub-tmpl-title"),Vn=i("hub-tmpl-desc"),pt=i("hub-tmpl-grid"),An=i("hub-ref-title"),Ln=i("hub-actions-title"),ft=i("hub-actions-list"),Wn=i("hub-luts-title"),bt=i("hub-luts-list"),F=i("vfx-modal"),Bn=i("vfx-modal-title"),gt=i("vfx-modal-close"),Nn=i("vfx-modal-stage"),$n=i("vfx-modal-canvas"),Fn=i("vfx-modal-meta"),Ae=i("vfx-speed-toggle"),Le=i("vfx-bd-toggle"),Hn=i("vfx-modal-json"),mt=i("vfx-copy-id"),yt=i("vfx-copy-bind"),H=i("tmpl-modal"),zn=i("tmpl-modal-title"),jn=i("tmpl-modal-badge"),kt=i("tmpl-modal-close"),sa=i("tmpl-modal-stage"),qn=i("tmpl-modal-canvas"),xt=i("tmpl-modal-caps"),Gn=i("tmpl-modal-cli"),Ct=i("tmpl-open-wb"),vt=i("tmpl-copy-prompt"),wt=i("tmpl-copy-cli"),We=i("hub-toast"),Mt=i("save-conflict"),Kn=i("save-conflict-msg"),Tt=i("save-conflict-reload"),Et=typeof navigator<"u"?navigator:void 0,m=l.createI18n({navigatorLike:Et}),r=(t,n)=>m.t(t,n),Be=l.createStageModel({theme:"dark"}),M=l.createCodeDrawer(),P=l.createDetailsPopover(),x=l.createBridge({window}),e={rig:null,source:null,activeEntry:null,bytes:null,switcherMenuOpen:!1,canMessage:!1,sending:!1,hostCapabilities:{},displayMode:"",layoutMode:"aux_pane",handshakeDone:!1,ready:!1,loading:!1,loadToken:0,selectedKey:null,builtinRigs:[],workspaceRigs:[],modularRigs:[],dir:null,dirError:null,focusPath:null,listRequested:!1,hubFilter:"all",hubVfxId:null,hubVfxSlow:!1,hubVfxPaper:!1,hubTab:"global",workspaceListed:!1,hubTmplId:null,hubInspectMode:!1,resumeOnAuxPane:!1,currentRigSha256:null},Q=new Map,z=new Map,Ne=new Map,pe=new Map,ee=new Map,$e=new Map,fe=new Map,Fe=[],j=new Map,be=new Map,te=[];let q=0,He=null,ze=!1;const St=()=>{try{return!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)}catch{return!1}},Rt=()=>typeof window.innerWidth=="number"&&window.innerWidth>0?window.innerWidth:document.documentElement&&document.documentElement.clientWidth||0,ne=t=>{We.textContent=t,We.hidden=!1,clearTimeout(He),He=setTimeout(()=>{He=null,We.hidden=!0},1800)},B=async(t,n)=>{const a=await l.copyTextWithFallback(t);ne(a==="unavailable"?t:r("copiedItem",{item:n}))},S=(t,n)=>{Te.textContent=t||"",Te.classList.toggle("error",!!n),c(Te,"data-error",n?"true":"false")},je=t=>x.request("ui/message",l.buildUserMessagePayload(t)),It=()=>!!(e.rig&&e.source&&e.source.kind==="path"&&ie()&&!String(ie()).startsWith("builtin:")),G=()=>{Mt.hidden=!0};async function Zn(t){const n=ie();if(!It()||!n)return;const a={target:"rig",path:n,overrides:t};e.currentRigSha256&&(a.expectedSha256=e.currentRigSha256);const o=await x.request("tools/call",{name:"pxs_save_rig_overrides",arguments:a});if(o&&o.isError){if((o.structuredContent&&o.structuredContent.error&&o.structuredContent.error.code)==="CONFLICT"){Kn.textContent=r("saveConflict"),Tt.textContent=r("reloadFile"),Mt.hidden=!1,S(r("saveConflict"),!0),ne(r("saveConflict"));return}const w=o.content&&o.content[0]&&o.content[0].text||"Save failed";S(w,!0),ne(w);return}const s=o&&o.structuredContent||{};e.currentRigSha256=typeof s.sha256=="string"?s.sha256:null,G();const g=u.player?{actionName:u.player.actionName,directionName:u.player.directionKey,outfitName:ye()||(u.player.requestedOutfit==="base"?"base":void 0),lutName:u.player.lut,keepScale:!0}:{},f=await x.request("tools/call",{name:"pxs_read_rig",arguments:{path:n}}),h=f&&!f.isError&&f.structuredContent;h&&h.rig?(e.rig=h.rig,typeof h.sha256=="string"&&(e.currentRigSha256=h.sha256),u.reloadRig(h.rig,g),K()):e.rig&&s.slotOverrides&&(e.rig=Object.assign({},e.rig,{slotOverrides:s.slotOverrides}),u.reloadRig(e.rig,g)),S("",!1),ne(r("savedOverrides"))}const u=l.createWorkbench({doc:document,i18n:m,stageModel:Be,vfxBank:R,getViewportWidth:()=>Rt()||760,getRigLabel:()=>Xe(),canSendChat:()=>e.canMessage&&!e.sending&&e.layoutMode==="aux_pane",onSendChat:async t=>{await je(t)},canSaveOverrides:()=>It()&&!e.loading,getSaveReadOnlyHint:()=>r("saveReadOnlyBuiltin"),onSaveOverrides:Zn,onToast:ne,onError:t=>S(t,!0),onStateChange:()=>{K(),P.isOpen&&Qe()},onOverlayChange:()=>y()});function qe(t){if(Q.has(t))return Q.get(t);const n=R&&R.assets?R.assets[t]:null;if(!n)return null;try{const a=l.decodeVfxAsset(n,"original",W);return Q.set(t,a),a}catch{return Q.set(t,null),null}}function ae(t,n,a,o,s){if(!t||!n||!t.getContext)return;const g=Math.max(1,n.width),f=Math.max(1,n.height),h=Math.floor(Math.min(a/g,o/f)),E=s||(h>=1?Math.min(4,h):Math.min(1,a/g,o/f)),w=Math.max(1,Math.round(g*E)),T=Math.max(1,Math.round(f*E));t.width!==w&&(t.width=w),t.height!==T&&(t.height=T);const C=t.getContext("2d");C&&(C.imageSmoothingEnabled=!1,C.clearRect(0,0,w,T),C.drawImage(n,0,0,w,T))}function _(t){const n=St();if(e.hubTab==="global"){for(const a of Fe)a.d&&a.d.frames.length&&ae(a.c,a.d.frames[n?0:Math.floor(t/a.d.frameDuration)%a.d.frames.length],88,52);for(const[a,o]of pe){const s=z.get(a);s&&s.frames.length&&ae(o.c,s.frames[n?0:Math.floor(t/s.duration)%s.frames.length],96,84)}}else for(const[a,o]of fe){const s=ee.get(a);s&&s.frames.length&&ae(o.c,s.frames[n?0:Math.floor(t/s.duration)%s.frames.length],96,84)}if(e.hubVfxId&&!F.hidden){const a=qe(e.hubVfxId);a&&a.frames.length&&ae($n,a.frames[n?0:Math.floor(t/(e.hubVfxSlow?a.frameDuration*2:a.frameDuration))%a.frames.length],160,140,4)}if(e.hubTmplId&&!H.hidden){const a=z.get(e.hubTmplId);a&&a.frames.length&&ae(qn,a.frames[n?0:Math.floor(t/a.duration)%a.frames.length],160,140)}}const Pt=()=>{q&&typeof cancelAnimationFrame=="function"&&cancelAnimationFrame(q),q=0};function Ot(){if(Pt(),_(Date.now()),e.layoutMode!=="global"||St()||typeof requestAnimationFrame!="function")return;const t=n=>{if(e.layoutMode!=="global"){q=0;return}_(n),q=requestAnimationFrame(t)};q=requestAnimationFrame(t)}function oe(){const t=e.hubVfxId;if(!t){F.hidden=!0;return}const n=R&&R.assets?R.assets[t]:null,a=qe(t);Bn.textContent=l.vfxDisplayName(t,n,m.locale),c(gt,"aria-label",r("close")),c(Nn,"data-backdrop",e.hubVfxPaper?"paper":"darkroom"),Ae.textContent=e.hubVfxSlow?"0.5×":"1×",c(Ae,"aria-pressed",e.hubVfxSlow),Le.textContent=e.hubVfxPaper?r("bdPaper"):r("bdDarkroom"),c(Le,"aria-pressed",e.hubVfxPaper),Fn.textContent=`${t} · ${n&&n.loop===!1?r("vfxOnce"):r("vfxLoop")} · ${r("vfxFrames",{n:a?a.frameCount:0})} · ${r("vfxDuration",{ms:a?a.frameDuration:0})}`,Hn.textContent=l.formatJsonCompact(l.buildVfxBindJson({vfxId:t,socket:"center",layer:"front",triggerFrame:0})),mt.textContent=r("vfxCopyId"),yt.textContent=r("vfxCopyBind"),F.hidden=!1,_(Date.now())}function _t(){if(R||re||!e.handshakeDone)return re||Promise.resolve();const t=x.request("tools/call",{name:"pxs_read_rig",arguments:{includeVfxBank:!0}}).then(n=>{const a=n&&!n.isError&&n.structuredContent?n.structuredContent.vfxBank:null;!a||typeof a!="object"||a.schemaVersion!==["vfx-bank","1"].join("/")||!a.assets||typeof a.assets!="object"||Array.isArray(a.assets)||(R=a,Q.clear(),u.setVfxBank(R),e.layoutMode==="global"&&(Ge(),e.hubVfxId&&oe(),_(Date.now())))}).catch(()=>{}).finally(()=>{re=null});return re=t,t}function ge(t){if(!t)return null;const n=l.MODULAR_RECIPE_SPECS.find(o=>o.id===t);if(n)return{kind:"modular",spec:n};const a=l.STARTER_TEMPLATE_SPECS.find(o=>o.id===t);return a?{kind:"starter",spec:a}:null}function Dt(){const t=ge(e.hubTmplId);if(!t){H.hidden=!0;return}const n=m.locale==="zh-CN",a=t.spec;if(zn.textContent=n?a.labelZh:a.labelEn,jn.textContent=t.kind==="modular"?r("modularRefBadge"):r("starterRefBadge"),c(kt,"aria-label",r("close")),t.kind==="modular")xt.textContent=[n?"零 AIGC":"Zero-AIGC",`${a.viewportW}×${a.viewportH}`,`${a.listedActions}→${a.actionCount} ${n?"动作":"actions"}`,a.paletteId].join(" · ");else{const o=l.PERSPECTIVE_LABELS[a.persp],s=[n?o.zh:o.en,`${a.viewportW}×${a.viewportH}`,`${a.actionCount} ${n?"动作":"actions"}`];a.directions.length&&s.push(a.directions.join("/")),a.outfits.length&&s.push(`${a.outfits.length} ${n?"装扮":"outfits"}`),a.weapons.length&&s.push(`${a.weapons.length} ${n?"武器":"weapons"}`),a.hats.length&&s.push(`${a.hats.length} ${n?"头饰":"hats"}`),xt.textContent=s.join(" · ")}Gn.textContent=a.cliCommand,Ct.textContent=r("openInWorkbench"),vt.textContent=r("copyPrompt"),wt.textContent=r("copyCliCmd"),H.hidden=!1,_(Date.now())}async function Un(){const t=ge(e.hubTmplId);if(!t)return;const n=t.spec,a=m.locale==="zh-CN"?n.labelZh:n.labelEn,o={kind:"builtin",id:n.id,label:a,key:"builtin:"+n.id};N(),G(),e.currentRigSha256=null,e.selectedKey=o.key,e.activeEntry=o,e.hubInspectMode=!0,e.loading=!0,O(),y();const s=z.get(n.id);if(s&&s.rig){const g=++e.loadToken;if(qt(s.rig,{kind:"builtin",id:n.id,label:a},o),g!==e.loadToken)return}else if(!await we(o))return;e.rig&&e.hubInspectMode&&e.selectedKey===o.key&&u.setPlayEnabled(!0,!0),y()}const N=()=>{e.hubVfxId=null,e.hubTmplId=null,F.hidden=!0,H.hidden=!0};function Ge(){Fe.length=0,I(ut),I(ht);const t=R&&R.assets||{},n=Object.keys(t).length;for(const o of l.VFX_FILTER_KEYS){const s=d("button","pxs-pill",o==="all"?r("vfxFilterAll")+" "+n:r(o==="loop"?"vfxFilterLoop":o==="once"?"vfxFilterOnce":o==="combat"?"vfxFilterCombat":"vfxFilterMove"));s.type="button",c(s,"data-vfx-filter",o),c(s,"aria-pressed",e.hubFilter===o),p(s,"click",()=>{e.hubFilter=o,Ge(),_(Date.now())}),b(ut,s)}const a=Be.theme==="light"?"paper":"darkroom";for(const o of Object.keys(t)){const s=t[o];if(!l.vfxMatchesFilter(o,s,e.hubFilter))continue;const g=qe(o),f=d("button","hub-vfx-card");f.type="button",c(f,"data-vfx-id",o);const h=d("div","pxs-stage hub-vfx-stage");c(h,"data-backdrop",a);const E=W(64,48);c(E,"aria-hidden",!0);const w=d("span","hub-pill-tag");b(w,d("i","hub-dot"+(s.loop===!1?" once":"")),d("span","",s.loop===!1?r("vfxOnce"):r("vfxLoop"))),b(h,E,w);const T=d("div","hub-card-meta"),C=d("span","hub-card-sub pxs-mono",g?`${g.frameCount}f · ${g.frameDuration}ms`:o);c(C,"translate","no"),b(T,d("span","hub-card-name pxs-truncate",l.vfxDisplayName(o,s,m.locale)),C),b(f,h,T),p(f,"click",()=>{e.hubTmplId=null,H.hidden=!0,e.hubVfxId=o,oe(),y()}),b(ht,f),g&&Fe.push({d:g,c:E})}}function Xn(){I(ct);const t=m.locale==="zh-CN";for(const n of l.PIPELINE_SPECS){const a=d("div","hub-pipe-card");c(a,"data-pipeline-id",n.id);const o=d("div","hub-pipe-head");b(o,d("strong","hub-pipe-title",t?n.titleZh:n.titleEn),d("span","hub-pipe-badge",t?n.badgeZh:n.badgeEn));const s=d("div","hub-pipe-actions"),g=d("button","pxs-btn pxs-btn-primary",r("copyPrompt"));g.type="button",p(g,"click",()=>B(t?n.promptZh:n.promptEn,n.id));const f=d("button","pxs-btn",r("copyCliCmd"));f.type="button",p(f,"click",()=>B(n.cliCommand,r("copyCliCmd"))),b(s,g,f),b(a,o,d("span","hub-pipe-desc",t?n.descZh:n.descEn),s),b(ct,a)}}function Vt(t,n,a,o,s,g,f){const h=d("button","hub-tmpl-card");h.type="button",c(h,f,t);const E=d("div","pxs-stage hub-tmpl-stage");c(E,"data-backdrop","darkroom");const w=z.get(t),T=W(96,84);c(T,"aria-hidden",!0),T.hidden=!w;const C=d("span","hub-tmpl-ph pxs-mono",`${s}×${g}`);c(C,"translate","no"),C.hidden=!!w;const Kt=d("div","pxs-ground-line");c(Kt,"aria-hidden",!0),b(E,d("span","hub-tmpl-badge",n),T,C,Kt);const Zt=d("div","hub-card-meta"),Ut=d("span","hub-card-sub pxs-mono",o);return c(Ut,"translate","no"),b(Zt,d("span","hub-card-name pxs-truncate",a),Ut),b(h,E,Zt),p(h,"click",()=>{e.hubVfxId=null,F.hidden=!0,e.hubTmplId=t,Dt(),y()}),pe.set(t,{c:T,ph:C}),h}function Jn(){pe.clear(),I(dt),I(pt);const t=m.locale==="zh-CN";for(const n of l.MODULAR_RECIPE_SPECS)b(dt,Vt(n.id,r("modularRefBadge"),t?n.labelZh:n.labelEn,`${n.viewportW}×${n.viewportH} · ${n.listedActions}→${n.actionCount}a · ${n.paletteId}`,n.viewportW,n.viewportH,"data-modular-id"));for(const n of l.STARTER_DIRECTION_GROUPS){const a=l.STARTER_TEMPLATE_SPECS.filter(h=>h.dirGroup===n.id);if(!a.length)continue;const o=d("div","hub-tmpl-group");c(o,"data-template-group",n.id);const s=d("div","hub-tmpl-group-head"),g=d("span","hub-tmpl-group-count pxs-mono",String(a.length));c(g,"translate","no"),b(s,d("h3","hub-tmpl-group-title",t?n.titleZh:n.titleEn),g,d("span","hub-tmpl-group-desc",t?n.descZh:n.descEn));const f=d("div","hub-tmpl-grid");for(const h of a)b(f,Vt(h.id,t?l.PERSPECTIVE_LABELS[h.persp].zh:l.PERSPECTIVE_LABELS[h.persp].en,t?h.labelZh:h.labelEn,`${h.viewportW}×${h.viewportH} · ${h.actionCount}a · ${h.id}`,h.viewportW,h.viewportH,"data-template-id"));b(o,s,f),b(pt,o)}}const Ke=()=>e.workspaceRigs.filter(t=>{const n=String(t.path||"").replace(/\\\\/g,"/"),a=/(?:^|\\/)packages\\/pipeline\\/rigs\\/([^/]+)\\/rig\\.json$/.exec(n);return!(a&&a[1]===t.id&&e.builtinRigs.some(o=>o.id===t.id))});async function Yn(t){!t||(N(),G(),e.currentRigSha256=null,e.selectedKey=t.key,e.activeEntry=t,e.hubInspectMode=!0,e.loading=!0,O(),y(),!await we(t)||!e.rig||!e.hubInspectMode||e.selectedKey!==t.key)||(u.setPlayEnabled(!0,!0),y())}function At(){const t=e.hubTab==="workspace",n=Ke().length;c(bn,"aria-label",r("hubTabsLabel")),gn.textContent=r("hubTabGlobal"),mn.textContent=r("hubTabWorkspace"),c(J,"aria-selected",!t),c(J,"tabindex",t?-1:0),c(Y,"aria-selected",t),c(Y,"tabindex",t?0:-1),he.textContent=String(n),he.hidden=n===0,yn.hidden=t,kn.hidden=!t}function Ze(t){const n=t==="workspace"?"workspace":"global";e.hubTab!==n&&(e.hubTab=n,(e.hubVfxId||e.hubTmplId)&&(N(),y()),At(),typeof Oe.scrollTop=="number"&&(Oe.scrollTop=0),_(Date.now()),n==="workspace"&&e.handshakeDone&&e.layoutMode==="global"&&(!e.workspaceListed&&!e.listRequested?se(!1):me()))}function Lt(){fe.clear(),I(_e);const t=Ke();if(xn.textContent=r("hubWorkspace"),Cn.textContent=r("hubWorkspaceDesc"),De.textContent=r("hubWorkspaceRefresh"),c(De,"aria-label",r("refresh")),wn.textContent=r("hubWorkspaceEmptyTitle"),Mn.textContent=r("hubWorkspaceEmptyDesc"),he.textContent=String(t.length),he.hidden=t.length===0,_e.hidden=t.length===0,vn.hidden=t.length>0,!t.length)return;const n=r("hubWorkspaceBadge");for(const a of t){const o=d("button","hub-tmpl-card");o.type="button",c(o,"data-workspace-path",a.path);const s=d("div","pxs-stage hub-tmpl-stage");c(s,"data-backdrop","darkroom");const g=ee.get(a.path),f=W(96,84);c(f,"aria-hidden",!0),f.hidden=!g;const h=d("span","hub-tmpl-ph pxs-mono","RIG");c(h,"translate","no"),h.hidden=!!g;const E=d("div","pxs-ground-line");c(E,"aria-hidden",!0),b(s,d("span","hub-tmpl-badge",n),f,h,E);const w=d("div","hub-card-meta"),T=d("span","hub-card-name pxs-truncate",tt(a));l.markUntranslated(T);const C=d("span","hub-card-sub pxs-mono pxs-truncate",a.path);c(C,"translate","no"),C.title=a.path,C.style.display="block",b(w,T,C),b(o,s,w),p(o,"click",()=>{Yn(a)}),fe.set(a.path,{c:f,ph:h}),b(_e,o)}}async function me(){if(!e.handshakeDone||e.layoutMode!=="global"||e.hubTab!=="workspace")return;const t=[];for(const n of Ke()){if(ee.has(n.path)||$e.has(n.path))continue;const a=x.request("tools/call",{name:"pxs_read_rig",arguments:{path:n.path}}).then(o=>{const s=o&&!o.isError&&o.structuredContent?o.structuredContent.rig:null;if(!s||s.schemaVersion!=="pxs-rig-character/1")return;const g=l.buildFramePlan(s,{actionName:"idle",directionName:"S",lutName:"original"}),f=l.renderFramePlan(g,W);if(f.length){ee.set(n.path,{rig:s,frames:f,duration:g.frameDuration||180});const h=fe.get(n.path);h&&(h.c.hidden=!1,h.ph.hidden=!0),e.layoutMode==="global"&&_(Date.now())}}).catch(()=>{}).finally(()=>$e.delete(n.path));$e.set(n.path,a),t.push(a)}t.length&&await Promise.allSettled(t)}function Ue(){const t=m.locale==="zh-CN";un.textContent=r("hubTitle"),hn.textContent=Me.version,pn.textContent=r("hubSubtitle"),Tn.textContent=r("secPipelines"),En.textContent=r("secPipelinesDesc"),Sn.textContent=r("secModular"),Rn.textContent=r("secModularDesc"),In.textContent=r("secSkills"),Pn.textContent=r("secSkillsDesc"),On.textContent=r("secVfx"),_n.textContent=r("secVfxDesc"),Dn.textContent=r("secProfiles"),Vn.textContent=r("secProfilesDesc"),An.textContent=r("secRef"),Ln.textContent=r("secActions"),Wn.textContent=r("secPalettes"),At(),Lt(),Xn(),I(Ve);for(const n of l.HUB_SKILLS){const a=d("div","hub-skill-card");c(a,"data-skill-id",n.id);const o=d("strong","hub-skill-id pxs-mono",n.id);c(o,"translate","no");const s=d("button","pxs-btn hub-copy-sm",r("copyPrompt"));s.type="button",p(s,"click",()=>B(t?n.promptZh:n.promptEn,n.id)),b(a,o,d("span","hub-skill-desc",t?n.descZh:n.descEn),s),b(Ve,a)}Ge(),Jn(),I(ft);for(const n of l.ACTION_CATEGORY_SPECS){const a=d("div","hub-act-row");c(a,"data-action-cat",n.id);const o=d("span","hub-act-id pxs-mono",n.id);c(o,"translate","no"),b(a,o,d("span","hub-act-desc",t?n.descZh:n.descEn)),b(ft,a)}I(bt);for(const n of l.SHARED_LUT_STRIPS){const a=d("div","hub-lut-row");c(a,"data-lut-key",n.key);const o=d("span","hub-lut-swatches");for(const g of n.swatches){const f=d("i");f.style.background=g,b(o,f)}const s=d("div","hub-lut-meta");b(s,d("span","hub-lut-name",l.paletteDisplayName(n.key,m.locale)),d("span","hub-lut-desc",t?n.descZh:n.descEn)),b(a,o,s),b(bt,a)}e.hubVfxId&&oe(),e.hubTmplId&&Dt(),_(Date.now())}async function Wt(){if(!e.handshakeDone||e.layoutMode!=="global")return;const t=[];for(const n of[...l.MODULAR_RECIPE_SPECS,...l.STARTER_TEMPLATE_SPECS]){if(z.has(n.id)||Ne.has(n.id))continue;const a=x.request("tools/call",{name:"pxs_read_rig",arguments:{rigId:n.id}}).then(o=>{const s=o&&!o.isError&&o.structuredContent?o.structuredContent.rig:null;if(!s||s.schemaVersion!=="pxs-rig-character/1")return;const g=l.buildFramePlan(s,{actionName:"idle",directionName:"S",lutName:"original"}),f=l.renderFramePlan(g,W);if(f.length){z.set(n.id,{rig:s,frames:f,duration:g.frameDuration||180});const h=pe.get(n.id);h&&(h.c.hidden=!1,h.ph.hidden=!0),e.layoutMode==="global"&&_(Date.now())}}).catch(()=>{}).finally(()=>Ne.delete(n.id));Ne.set(n.id,a),t.push(a)}t.length&&await Promise.allSettled(t)}function Qn(t,n){if(e.hubInspectMode)return"aux_pane";const a=t&&typeof t.displayMode=="string"?t.displayMode:"";if(a==="global"||a==="fullscreen")return"global";if(a==="pip")return"aux_pane";const o=Rt(),s=l.canSendChatMessage(n,"inline");return a==="aux_pane"||a==="inline"?o>=800&&!s?"global":"aux_pane":o>=800?"global":"aux_pane"}const L=()=>{const t=Z.getBoundingClientRect?Z.getBoundingClientRect():{width:480,height:760};x.sendSizeChanged(t.width||(e.layoutMode==="global"?1240:480),t.height||760)},ye=()=>u.player&&u.player.resolvedOutfit?u.player.resolvedOutfit():"",ie=()=>e.activeEntry&&e.activeEntry.kind==="path"?e.activeEntry.path:e.source&&typeof e.source.path=="string"?e.source.path:void 0,Xe=()=>e.rig?l.rigDisplayTitle({source:e.source,entryLabel:e.activeEntry&&e.activeEntry.label,entryPath:e.activeEntry&&e.activeEntry.path,rigId:e.rig.id,fallback:"PXS Studio"}):"PXS Studio";function Je(){const t=e.rig&&e.rig.id?l.sanitizeIdentifier(e.rig.id,64):void 0;return{rig:e.rig,id:t,action:u.player&&u.player.actionName||"idle",direction:u.player&&u.player.directionKey||void 0,palette:u.player&&u.player.lut||"original",outfit:ye()||void 0,scale:u.player&&Number.isFinite(Number(u.player.scale))?u.player.scale:1,path:ie(),fileName:e.activeEntry&&e.activeEntry.kind==="path"?String(e.activeEntry.path).split("/").pop():void 0,source:e.source,rigId:t||V}}function ea(){const t=Je(),n=l.sanitizeIdentifier(t.id||t.rigId||V,64)||V,a=l.buildRigSourceRef(t),o=t.direction?" direction="+l.sanitizeIdentifier(t.direction,16):"";return`Use in Project: rigId=${n} path=${a} action=${l.sanitizeIdentifier(t.action,64)||"idle"}${o} palette=${l.sanitizeIdentifier(t.palette,64)||"original"} outfit=${l.sanitizeIdentifier(ye()||"none",64)||"none"} scale=${l.clampZoom(Number(t.scale)||1,1,l.MAX_ZOOM)} — embed a <pxs-rig> element with src="${a}" or call mountRig(canvas, bundle, options) with these settings.`}function O(){const t=e.layoutMode;e.layoutMode=Qn({displayMode:e.displayMode},e.hostCapabilities);const n=e.layoutMode==="global";c(Z,"data-mode",e.layoutMode),Z.dataset&&(Z.dataset.mode=e.layoutMode),fn.hidden=!n,Oe.hidden=!n,dn.hidden=!n,Yt.hidden=n,Xt.hidden=n,Qt.hidden=n,Ee.hidden=n||!e.hubInspectMode,Ee.textContent=r("backToHub"),ce.hidden=n,U.hidden=n,X.hidden=n,e.canMessage=l.canSendChatMessage(e.hostCapabilities,e.displayMode)&&!n;const a=!e.canMessage||e.sending;if(Re.disabled=a,de.disabled=a,Se.disabled=a,v.disabled=!e.canMessage,u.updateChatHint(),n)u.player?((t!=="global"||u.player.playing)&&(e.resumeOnAuxPane=!!u.player.playing),u.player.pause(),u.syncPlayback()):t!=="global"&&(e.resumeOnAuxPane=!1),e.switcherMenuOpen&&(e.switcherMenuOpen=!1,xe()),G(),u.closeDrawer(),u.closeExport(),k.close(),D(),S("",!1),(t!=="global"||!Ve.children.length)&&Ue(),Ot(),e.handshakeDone&&(_t(),Wt(),e.hubTab==="workspace"&&me());else{if(Pt(),N(),t==="global"){const o=e.resumeOnAuxPane&&!!(u.player&&e.rig);e.resumeOnAuxPane=!1,o&&u.player.play(),u.syncPlayback()}t==="global"&&e.handshakeDone&&(e.listRequested?!e.rig&&!e.loading&&zt():se(!1))}}function Ye(){const t=e.layoutMode;O(),u.syncLayout(),e.layoutMode!==t&&(e.rig&&e.layoutMode!=="global"&&u.applyScale(u.computeFitScale(e.rig)),xe()),L()}const Bt=()=>m.locale==="zh-CN"?"已发送到对话":"Sent to chat.",Nt=()=>m.locale==="zh-CN"?"发送中…":"Sending…",$t=t=>(m.locale==="zh-CN"?"发送失败：":"Failed to send: ")+(t&&t.message?t.message:String(t||"unknown error"));async function ta(t){if(!(!e.canMessage||e.sending||!t)){e.sending=!0,O(),$.textContent=Nt();try{await je(t),$.textContent=Bt()}catch(n){$.textContent=$t(n)}finally{e.sending=!1,O(),L()}}}const k=l.createRefineComposer({sendMessage:je,onStateChange:()=>D()}),na=()=>({rigLabel:Xe(),rigId:e.rig&&e.rig.id?l.sanitizeIdentifier(e.rig.id,80):V,action:u.player&&u.player.actionName||"idle",direction:u.player&&u.player.directionKey||void 0,palette:u.player&&u.player.lut||"original",outfit:ye()||"base"});async function Ft(){if(!e.canMessage||e.sending||e.layoutMode!=="aux_pane")return;k.setText(v.value);const t=na();if(!k.buildMessage(t)){c(v,"aria-invalid",!0),v.focus&&v.focus();return}c(v,"aria-invalid",!1),e.sending=!0,O(),$.textContent=Nt();try{await k.submit(t),$.textContent=Bt()}catch(n){$.textContent=$t(n)}finally{e.sending=!1,O(),D(),L()}}function D(){en.hidden=!k.isOpen||e.layoutMode!=="aux_pane",c(de,"aria-expanded",k.isOpen&&e.layoutMode==="aux_pane"),v.placeholder=r("refinePlaceholder"),c(v,"aria-label",r("refinePlaceholder")),Se.textContent=r("send"),c(it,"aria-label",r("close"));for(const t of k.chips(m.locale)){const n=i("refine-tag-"+t.id);n&&(n.textContent=t.label,c(n,"aria-pressed",t.selected))}v.value!==k.text&&(v.value=k.text)}function K(){for(const a of M.tabs(m.locale)){const o=lt[a.id];o&&(o.textContent=a.label,c(o,"aria-selected",a.active))}Pe.textContent=r("copy");const t=Je();if(rn.textContent=l.isBuiltinRigSource(t)?r("builtinCodeNote"):r("relPathNote"),!e.rig)return;const n=M.snippets(t);ln.textContent=n.src,cn.textContent=n[M.activeTab]}function Qe(){if(nn.textContent=r("details"),I(rt),I(Ie),!!e.rig){for(const t of l.buildDetailsSpecs({rig:e.rig,source:e.source,path:ie(),bytes:e.bytes,locale:m.locale})){const n=d("div","spec-item"),a=d("dd","spec-val",t.value);c(n,"data-spec",t.key),l.markUntranslated(a),b(n,d("dt","spec-key",t.label),a),b(rt,n)}b(Ie,d("div","shortcuts-title",r("shortcutsTitle")));for(const t of[...l.buildShortcutHints(m.locale),{keys:["↑↓←→"],label:r("kbNudge")},{keys:["Shift","↑↓←→"],label:r("kbNudgeFast")}]){const n=d("div","shortcut-row"),a=d("span","kbd",t.keys.join(" "));l.markUntranslated(a),b(n,a,d("span","",t.label)),b(Ie,n)}}}function y(){st.hidden=!(P.isOpen||M.isOpen||e.hubVfxId||e.hubTmplId||u.exportOpen),tn.hidden=!P.isOpen,c(U,"aria-expanded",P.isOpen),on.hidden=!M.isOpen,c(X,"aria-expanded",M.isOpen),F.hidden=!e.hubVfxId,H.hidden=!e.hubTmplId,P.isOpen&&Qe(),M.isOpen&&K()}const ke=()=>{e.switcherMenuOpen=!1,u.closeActionMenu(),A.hidden=!0,c(le,"aria-expanded",!1)},Ht=()=>{P.close(),M.close(),u.closeExport(),N(),ke(),y()};function et(t,n,a){if(!t||!n||!t.getContext)return;const o=l.renderRigThumbnailCanvas(n,{size:32}),s=o&&t.getContext("2d");s&&(s.imageSmoothingEnabled=!1,s.clearRect(0,0,a,a),s.drawImage(o,0,0,a,a),c(t,"data-thumb-rendered",!0))}function aa(){if(e.layoutMode!=="global"){for(const t of[...e.workspaceRigs,...e.builtinRigs,...e.modularRigs])!j.has(t.key)&&!te.includes(t.key)&&te.push(t.key);!ze&&te.length&&oa()}}async function oa(){ze=!0;try{for(;te.length;){const t=te.shift();if(!t||j.has(t))continue;const n=[...e.workspaceRigs,...e.builtinRigs,...e.modularRigs].find(a=>a.key===t);if(n)try{const a=await x.request("tools/call",{name:"pxs_read_rig",arguments:n.kind==="builtin"?{rigId:n.id}:{path:n.path}}),o=a&&!a.isError&&a.structuredContent?a.structuredContent.rig:null;if(o&&o.schemaVersion==="pxs-rig-character/1"){j.set(t,o);for(const s of be.get(t)||[])et(s,o,32)}}catch{}}}finally{ze=!1}}const tt=t=>l.rigDisplayTitle({entryLabel:t.label,entryPath:t.kind==="path"?t.path:void 0,rigId:t.kind==="path"?void 0:t.id,fallback:"PXS Rig"});function xe(){if(A.hidden=!e.switcherMenuOpen||e.layoutMode!=="aux_pane",c(le,"aria-expanded",!A.hidden),I(A),A.hidden)return;c(A,"aria-label",r("switchChar"));const t=[{label:r("yourProject"),items:e.workspaceRigs},{label:r("starterDemos"),items:e.builtinRigs}];e.modularRigs.length&&t.push({label:r("modularGroupLabel"),items:e.modularRigs});for(const n of t){b(A,d("div","menu-group-label",n.label));for(const a of n.items){const o=d("button","menu-item switcher-item");o.type="button",c(o,"data-rig-key",a.key),c(o,"aria-selected",e.selectedKey===a.key);const s=W(32,32);s.className="rig-thumb",c(s,"aria-hidden",!0);const g=be.get(a.key)||[];g.push(s),be.set(a.key,g),j.has(a.key)&&et(s,j.get(a.key),32);const f=d("span","rig-item-name pxs-truncate",tt(a));l.markUntranslated(f),b(o,s,f),p(o,"click",()=>ve(a)),b(A,o)}}}function Ce(){be.clear();const t=e.rig?Xe():e.activeEntry?tt(e.activeEntry):"PXS Studio";ot.textContent=t,c(ot,"title",t);const n=e.rig||e.activeEntry&&j.get(e.activeEntry.key)||null;n&&et(Jt,n,24),xe(),aa()}function nt(t,n,a){Array.isArray(t)&&(e.builtinRigs=t.filter(o=>o&&o.id).map(o=>({kind:"builtin",id:o.id,label:o.label||o.id,default:o.default===!0,key:"builtin:"+o.id}))),Array.isArray(n)&&(e.workspaceRigs=n.filter(o=>o&&o.path).map(o=>({kind:"path",id:o.id||o.path,path:o.path,label:l.rigDisplayTitle({entryLabel:o.label,entryPath:o.path,fallback:o.path.split("/").pop()||o.path}),key:"path:"+o.path}))),Array.isArray(a)&&(e.modularRigs=a.filter(o=>o&&o.id).map(o=>({kind:"builtin",id:o.id,label:o.label||o.id,pipeline:o.pipeline||"modular-64",key:"builtin:"+o.id}))),e.focusPath&&!e.workspaceRigs.some(o=>o.path===e.focusPath)&&e.workspaceRigs.unshift({kind:"path",id:e.focusPath,path:e.focusPath,label:l.rigDisplayTitle({entryPath:e.focusPath,fallback:e.focusPath}),key:"path:"+e.focusPath}),Ce(),e.layoutMode==="global"?(Lt(),e.handshakeDone&&e.hubTab==="workspace"&&me()):zt()}function zt(){if(e.hubInspectMode)return;if(e.focusPath){const n=e.workspaceRigs.find(a=>a.path===e.focusPath);if(n&&(e.selectedKey!==n.key||!e.loading&&!e.rig)){ve(n);return}}if(e.selectedKey&&(e.loading||e.rig))return;const t=e.builtinRigs.find(n=>n.default)||e.builtinRigs.find(n=>n.id===V)||e.builtinRigs[0]||e.workspaceRigs[0];t&&ve(t)}function ve(t){!t||e.selectedKey===t.key&&(e.loading||e.rig)||(e.selectedKey=t.key,e.activeEntry=t,e.switcherMenuOpen=!1,Ce(),we(t))}const jt=t=>m.locale==="zh-CN"?"目录扫描失败："+t+"，已显示内置示例":"Directory scan error: "+t+" — showing built-in demo rigs";function qt(t,n,a){e.rig=t,e.source=n||null,e.activeEntry=a||e.activeEntry,e.switcherMenuOpen=!1;try{e.bytes=new TextEncoder().encode(JSON.stringify(t)).length}catch{e.bytes=null}if(!t.actions||!Object.keys(t.actions).length){u.clearRig(),e.loading=!1,e.rig=null,S("Error: rig has no actions",!0),L();return}try{u.setRig(t)}catch(o){u.clearRig(),e.loading=!1,e.rig=null,S("Error: "+(o&&o.message?o.message:"decode failed"),!0);return}e.loading=!1,S(e.dirError?jt(e.dirError):"",!!e.dirError),Ce(),D(),K(),y(),O(),L()}async function we(t){const n=++e.loadToken;e.loading=!0,e.currentRigSha256=null,G(),S(m.locale==="zh-CN"?"载入角色…":"Loading rig…",!1);try{const a=await x.request("tools/call",{name:"pxs_read_rig",arguments:t.kind==="builtin"?{rigId:t.id}:{path:t.path}});if(n!==e.loadToken)return!1;if(!a||a.isError)throw new Error(a&&a.content&&a.content[0]&&a.content[0].text||"pxs_read_rig failed");const o=a.structuredContent&&a.structuredContent.rig;if(!o||o.schemaVersion!=="pxs-rig-character/1")throw new Error("Invalid rig payload");return e.currentRigSha256=typeof a.structuredContent.sha256=="string"?a.structuredContent.sha256:null,qt(o,a.structuredContent.source||null,t),!!e.rig}catch(a){return n!==e.loadToken||(e.loading=!1,e.rig=null,e.currentRigSha256=null,u.clearRig(),S("Error: "+(a&&a.message?a.message:"failed to load rig"),!0)),!1}}async function se(t){if(!(e.listRequested&&!t)){e.listRequested=!0;try{const n=e.dir?{dir:e.dir}:{};let a=await x.request("tools/call",{name:"pxs_list_rigs",arguments:n}),o=null;if(a&&a.isError&&n.dir&&(o=a.content&&a.content[0]&&a.content[0].text||"directory scan failed",a=await x.request("tools/call",{name:"pxs_list_rigs",arguments:{}})),!a||a.isError)return;e.dirError=o,o?S(jt(o),!0):e.loading||S("",!1);const s=a.structuredContent||{};Array.isArray(s.workspaceRigs)&&(e.workspaceListed=!0),nt(s.builtinRigs,s.workspaceRigs,s.modularRigs)}catch{}}}function at(){document.documentElement.lang=m.locale,U.textContent="ⓘ "+r("details"),c(U,"aria-label",r("details")),X.textContent=r("getCode"),c(X,"aria-label",r("getCode")),c(ce,"aria-label",r("refresh")),ce.title=r("refresh"),c(le,"aria-label",r("switchChar")),Re.textContent=r("useInProject"),de.textContent=r("refine"),u.renderAll(),Ce(),O(),e.layoutMode==="global"&&Ue(),D(),K(),P.isOpen&&Qe(),y()}function Gt(t){if(!t||typeof t!="object")return;(t.theme==="dark"||t.theme==="light")&&(document.documentElement.dataset.theme=t.theme,c(document.documentElement,"data-theme",t.theme),Be.setTheme(t.theme));const n=t.styles&&t.styles.variables;if(n&&typeof n=="object")for(const a of Object.keys(n))a.startsWith("--")&&document.documentElement.style.setProperty(a,String(n[a]));typeof t.displayMode=="string"&&t.displayMode!==e.displayMode&&(e.hubInspectMode&&u.setPlayEnabled(!1,!0),e.displayMode=t.displayMode,e.hubInspectMode=!1,(t.displayMode==="global"||t.displayMode==="fullscreen")&&(e.hubTab="global")),m.applyHostContext(t,Et),at()}p(U,"click",()=>{P.toggle(),P.isOpen&&(M.close(),u.closeExport(),ke()),y()}),p(an,"click",()=>{P.close(),y()}),p(X,"click",()=>{M.toggle(),M.isOpen&&(P.close(),u.closeExport(),ke(),ue.textContent=""),y()}),p(sn,"click",()=>{M.close(),y()}),p(gt,"click",()=>{N(),y()}),p(kt,"click",()=>{N(),y()}),p(Ae,"click",()=>{e.hubVfxSlow=!e.hubVfxSlow,oe()}),p(Le,"click",()=>{e.hubVfxPaper=!e.hubVfxPaper,oe()}),p(mt,"click",()=>e.hubVfxId&&B(e.hubVfxId,e.hubVfxId)),p(yt,"click",()=>e.hubVfxId&&B(l.formatJsonCompact(l.buildVfxBindJson({vfxId:e.hubVfxId,socket:"center",layer:"front",triggerFrame:0})),r("vfxCopyBind"))),p(J,"click",()=>Ze("global")),p(Y,"click",()=>Ze("workspace"));for(const[t,n,a]of[[J,Y,"workspace"],[Y,J,"global"]])p(t,"keydown",o=>{o&&(o.key==="ArrowRight"||o.key==="ArrowLeft")&&(o.preventDefault&&o.preventDefault(),Ze(a),n.focus&&n.focus())});p(De,"click",()=>{e.handshakeDone&&(ee.clear(),se(!0))}),p(Ct,"click",()=>{Un()}),p(Ee,"click",()=>{e.loadToken++,e.loading=!1,u.setPlayEnabled(!1,!0),e.hubInspectMode=!1,O(),y(),Ye()}),p(vt,"click",()=>{const t=ge(e.hubTmplId);t&&B(t.kind==="modular"?l.buildModularPrompt(t.spec,m.locale):l.buildStarterPrompt(t.spec,m.locale),t.spec.id)}),p(wt,"click",()=>{const t=ge(e.hubTmplId);t&&B(t.spec.cliCommand,r("copyCliCmd"))}),p(st,"click",()=>{Ht(),k.isOpen&&k.close(),D()});for(const t of["html","js","react"])p(lt[t],"click",()=>{M.setTab(t),ue.textContent="",K()});p(Pe,"click",async()=>{if(e.rig)try{await M.copy(Je()),Pe.textContent=r("copied"),ue.textContent=""}catch(t){ue.textContent=t&&t.message?t.message:String(t)}}),p(le,"click",()=>{e.switcherMenuOpen=!e.switcherMenuOpen,e.switcherMenuOpen&&u.closeActionMenu(),xe()}),p(Tt,"click",()=>{G(),e.activeEntry&&we(e.activeEntry)}),p(ce,"click",()=>se(!0)),p(Re,"click",()=>e.canMessage&&!e.sending&&e.rig&&e.layoutMode==="aux_pane"&&ta(ea())),p(de,"click",()=>{!e.canMessage||e.layoutMode!=="aux_pane"||(k.toggle(),D(),L(),k.isOpen&&v.focus&&v.focus())}),p(it,"click",()=>{k.close(),D()}),p(Se,"click",Ft),p(v,"input",()=>{k.setText(v.value),c(v,"aria-invalid",!1)}),p(v,"keydown",t=>{t&&t.key==="Enter"&&(t.preventDefault&&t.preventDefault(),Ft())});for(const t of["silhouette","motion","colors","outfit"]){const n=i("refine-tag-"+t);n&&p(n,"click",()=>k.toggleTag(t))}p(window,"keydown",t=>{if(t&&t.key==="Escape"){if(P.isOpen||M.isOpen||e.hubVfxId||e.hubTmplId){Ht();return}if(e.switcherMenuOpen){ke();return}if(u.handleKeydown(t)){y();return}k.isOpen&&(k.close(),D());return}e.layoutMode!=="global"&&u.handleKeydown(t)}),x.on("ui/notifications/tool-input",t=>{const n=t&&t.arguments||{};n.dir&&(e.dir=n.dir),n.path&&(e.focusPath=n.path),e.handshakeDone&&nt(e.builtinRigs,e.workspaceRigs,e.modularRigs)}),x.on("ui/notifications/tool-result",t=>{const n=t&&t.structuredContent;n&&(n.dir&&(e.dir=n.dir),n.path&&(e.focusPath=n.path),n.focus&&n.focus.path&&(e.focusPath=n.focus.path),Array.isArray(n.workspaceRigs)&&(e.workspaceListed=!0),nt(n.builtinRigs,n.workspaceRigs,n.modularRigs))}),x.onHostContextChanged(Gt),m.subscribe(at),typeof ResizeObserver=="function"&&new ResizeObserver(Ye).observe(i("stage")),p(window,"resize",Ye),at(),O(),L(),x.initialize(Me.name,Me.version).then(t=>{e.hostCapabilities=x.hostCapabilities||t&&t.hostCapabilities||{},Gt(x.hostContext||{}),e.handshakeDone=!0,e.ready=!0,L(),_t(),e.layoutMode==="global"?(Ue(),Ot(),Wt(),e.hubTab==="workspace"&&me()):se(!1)}).catch(t=>S("Host bridge unavailable: "+(t&&t.message?t.message:"unknown error"),!0)),setTimeout(()=>{e.layoutMode==="aux_pane"&&e.handshakeDone&&!e.rig&&!e.loading&&!e.builtinRigs.length&&!e.workspaceRigs.length&&ve({kind:"builtin",id:V,label:V,default:!0,key:"builtin:"+V})},1500)})();</script></body></html>' };

// packages/studio/src/server.ts
import { closeSync as closeSync2, constants, fstatSync as fstatSync2, openSync as openSync2, readFileSync as readFileSync6, statSync as statSync3, realpathSync as realpathSync4 } from "node:fs";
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
var HEROIC_256_1X2_SLOTS = {
  grid: [288, 216],
  centers: [72, 216],
  baseY: 196,
  xBounds: [0, 144, 288]
};
var FACE_BUDGET = {
  chibi_24: { id: "chibi_24", cell: 24, grid1x4: [72, 40], grid2x4: [78, 58], proportions: "~1.7-head micro chibi (~17-19 virtual pixel blocks tall, head ~9 blocks wide on a 72x40 1x4 grid or 78x58 2x4 grid)", faceRule: "Clean 1x2 vertical dark pixel eyes + optional 1px blush. NO white sclera, NO eyebrows, NO mouth." },
  chibi_32: { id: "chibi_32", cell: 32, grid1x4: [96, 54], grid2x4: [104, 78], proportions: "~1.8-head ultra-cute chibi (~23-26 virtual pixel blocks tall, head ~11 blocks wide on a 96x54 1x4 grid or 104x78 2x4 grid)", faceRule: "Clean 1x2 vertical dark pixel eyes + tiny 1px cheek blush only. NO white sclera, NO eyebrows, NO mouth." },
  cozy_48: { id: "cozy_48", cell: 48, grid1x4: [128, 72], grid2x4: [140, 105], proportions: "~2.2-head cozy indie RPG (~34-37 virtual pixel blocks tall, head ~13 blocks wide on a 128x72 1x4 grid or 140x105 2x4 grid)", faceRule: "Clean 1x2 vertical dark pixel eyes (+ optional 1px blush). NO white sclera, NO thick eyebrows, NO cartoon mouth." },
  studio_64: { id: "studio_64", cell: 64, grid1x4: [160, 90], grid2x4: [180, 135], proportions: "~2.7-head lush studio RPG (~54-59 virtual pixel blocks tall, head ~17-19 blocks wide on a 160x90 1x4 grid, 180x135 2x4 grid, or exact 64x64 ref1)", faceRule: "Expressive jewel 2x3 colored pixel eyes (dark top lash + colored iris + crisp 1px white specular catchlight) framed by cheek side-locks, soft colored closed 1px outline; ZERO cartoon mouth line, ZERO heavy eyebrows, NEVER simplify to 1x2 dot eyes." },
  heroic_128: { id: "heroic_128", cell: 128, grid1x4: [256, 144], grid2x4: HEROIC_128_2X4_SLOTS.grid, proportions: "~3.7-head tall heroic HD tactical pixel (~86-90 virtual pixel blocks tall, head ~21 blocks wide on a 256x144 1x4 grid or 320x240 2x4 grid)", faceRule: "Clean HD pixel anime eyes, delicate eyebrows, and subtle composed mouth; crisp armor/garment folds." },
  heroic_256: { id: "heroic_256", cell: 256, grid1x2: HEROIC_256_1X2_SLOTS.grid, grid1x4: [512, 288], proportions: "~3.7-head fine-pixel anime portrait sprite (~170-178 virtual pixel blocks tall, head ~42 blocks wide on a 288x216 1x2 grid or 512x288 1x4 grid)", faceRule: "High-detail fine-pixel anime eyes (multi-tone iris, crisp lashes, white specular catchlight), delicate eyebrows, subtle composed mouth, and crisp 1px closed outline around hair strands and garment folds." },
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
  heroic_256: { footY: 220, centers: [66, 192, 320, 446], baseY: 254, centers1x2: HEROIC_256_1X2_SLOTS.centers, baseY1x2: HEROIC_256_1X2_SLOTS.baseY },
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
var ARCH_GRID_1X2 = {
  heroic_256: {
    cell: 256,
    foot_y: 220,
    grid: HEROIC_256_1X2_SLOTS.grid,
    centers: HEROIC_256_1X2_SLOTS.centers,
    base_y: HEROIC_256_1X2_SLOTS.baseY,
    x_bounds: HEROIC_256_1X2_SLOTS.xBounds
  }
};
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
  const targetK = Math.max(8, Math.min(48, Math.round(rawColors)));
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
var HEROIC_256_PROFILE = {
  schemaVersion: "rig-profile/1",
  id: "heroic_256",
  cell: 256,
  footY: 220,
  perspective: { kind: "topdown4", pitchSin: 0.5, bodyYawDeg: 0, headYawDeg: 0 },
  directions: structuredClone(TOPDOWN4_DIRECTIONS),
  virtualGrid: {
    layout: "1x2",
    width: 288,
    height: 216,
    centers: [72, 216],
    baseY: 196,
    scale: 10
  },
  viewport: { width: 256, height: 296, baseOffsetY: 32 },
  faceBudget: FACE_BUDGET.heroic_256,
  headHairSplit: {
    headBox: { x0: 0.34, y0: 0.19, x1: 0.66, y1: 0.44 },
    crownBox: { x0: 0.34, y0: 0.19, x1: 0.66, y1: 0.28 },
    bangsBox: { x0: 0.41, y0: 0.28, x1: 0.59, y1: 0.38 },
    backBox: { x0: 0.32, y0: 0.24, x1: 0.68, y1: 0.44 }
  },
  neckY: 0.405,
  weaponFloatBob: [2, -2, 2, -2, 2, -2, 2, -2],
  body: {
    headRx: 19.6,
    headRy: 22,
    headRz: 19.2,
    headY: 157,
    chestRx: 16.6,
    chestRy: 19.6,
    chestRz: 12,
    chestY: 115,
    waistRx: 13.2,
    waistRy: 10.8,
    waistRz: 10.6,
    waistY: 89,
    hipY: 77,
    hipX: 9.4,
    shY: 123,
    shX: 18,
    creaseDz: 5.2,
    eyeW: 4,
    eyeH: 6,
    eyeRel: {
      0: [[-8, 2], [4, 2]],
      1: [[2, 2], [10, 0]],
      2: [[12, 0]],
      6: [[-14, 0]],
      7: [[-4, 2], [-12, 0]]
    }
  },
  ikParams: {
    upperArm: 25.2,
    foreArm: 23.6,
    armRa: 6.1,
    armRb: 5,
    handR: 5.4,
    legRa: 8.5,
    legRb: 6.5,
    ankleR: 5.1,
    footR: 6.1,
    toeLen: 8.8,
    ankleY0: 6.8,
    legRestLength: 70.2,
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
var HEROIC_256_ISO8_PROFILE = {
  ...structuredClone(HEROIC_256_PROFILE),
  id: "heroic_256_iso8",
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
  heroic_256: HEROIC_256_PROFILE,
  heroic_256_iso8: HEROIC_256_ISO8_PROFILE,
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
var WORKSPACES_SCHEMA = "pxs-workspaces/1";
var MAX_WORKSPACES_JSON_BYTES = 65536;
var pluginDataRootsCache = null;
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
function pickPluginDataDir(env) {
  for (const raw of [env.PXS_PLUGIN_DATA, env.PLUGIN_DATA]) {
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.includes("${") || /[\u0000-\u001f\u007f]/.test(trimmed)) continue;
    return resolve5(trimmed);
  }
  return null;
}
function resolvePluginDataWorkspaceRoots(env = process.env) {
  const dir = pickPluginDataDir(env);
  if (!dir) return [];
  const file = resolve5(dir, "workspaces.json");
  let fd = -1;
  let stat;
  let rawEntries;
  try {
    const flags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0);
    fd = openSync2(file, flags);
    stat = fstatSync2(fd);
    if (!stat.isFile() || stat.size > MAX_WORKSPACES_JSON_BYTES) {
      pluginDataRootsCache = null;
      return [];
    }
    const cacheKey = `${file}:${stat.ino}:${stat.mtimeMs}:${stat.size}`;
    if (pluginDataRootsCache && pluginDataRootsCache.key === cacheKey) {
      rawEntries = pluginDataRootsCache.roots;
    } else {
      const parsed = JSON.parse(readFileSync6(fd, "utf8"));
      if (!isObjectRecord(parsed) || parsed.schemaVersion !== WORKSPACES_SCHEMA || !Array.isArray(parsed.roots)) {
        pluginDataRootsCache = null;
        return [];
      }
      rawEntries = parsed.roots.filter((entry) => typeof entry === "string");
      pluginDataRootsCache = { key: cacheKey, roots: rawEntries };
    }
  } catch {
    pluginDataRootsCache = null;
    return [];
  } finally {
    if (fd !== -1) {
      try {
        closeSync2(fd);
      } catch {
      }
    }
  }
  const out = [];
  const seenReal = /* @__PURE__ */ new Set();
  for (const entry of rawEntries) {
    const existing = normalizeExistingDirectory(entry.trim());
    if (!existing || seenReal.has(existing.real)) continue;
    seenReal.add(existing.real);
    out.push(existing.logical);
  }
  return out;
}
function resolveActiveWorkspaceRoots() {
  if (mcpWorkspaceRoots.length > 0) return [...mcpWorkspaceRoots];
  const envRoots = resolveEnvWorkspaceRoots();
  if (envRoots.length > 0) return envRoots;
  const pluginDataRoots = resolvePluginDataWorkspaceRoots();
  if (pluginDataRoots.length > 0) return pluginDataRoots;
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
