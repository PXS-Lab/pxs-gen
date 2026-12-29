/// <reference lib="dom" />

import { directionKeys } from './player.ts';
import type { RigBundle, RigPlayer } from './player.ts';

export interface PlayControllerOptions {
  doc: Document;
  stage: HTMLElement | null;
  rigWrap: HTMLElement | null;
  getPlayer: () => RigPlayer | null;
  getRig: () => RigBundle | null;
  isChinese: () => boolean;
  isBlocked: () => boolean;
  onSyncActionUi: () => void;
  onToast?: (msg: string) => void;
}

export interface PlayController {
  readonly enabled: boolean;
  setEnabled(next: boolean, silent?: boolean): void;
  toggle(): void;
  onRigChanged(rig: RigBundle | null): void;
  handleKeydown(ev: KeyboardEvent | { key?: string; code?: string; repeat?: boolean; shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; target?: unknown; preventDefault?: () => void }): boolean;
  handleKeyup(ev: KeyboardEvent | { key?: string; code?: string }): void;
  resetPosition(): void;
  stop(): void;
}

const COMPASS = 'E SE S SW W NW N NE'.split(' ');
const [I, W, RN, SK, J, F, R, G] = 'idle,walk,run,skid,jump,fall,roll,guard'.split(',') as [string, string, string, string, string, string, string, string];
const ATK = 'unarmed,,sword_1,dual,polearm,heavy,staff,bow'.split(',').map((s) => 'attack' + (s ? '_' + s : ''));
const ARROWS: Record<string, string> = { L: 'a', R: 'd', U: 'w', D: 's' };
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const clamp = (v: number, m: number) => (v < -m ? -m : v > m ? m : v);

function norm(ev: { key?: string; code?: string }): string {
  const s = ev.code || ev.key || '';
  if (s === ' ' || (s[0] === 'S' && s[2] === 'a')) return ' ';
  if (s[0] === 'S' && s[1] === 'h') return 'h';
  if (s[0] === 'C' && s[1] === 'o') return 'c';
  if (s[0] === 'A' && s[5]) return ARROWS[s[5]] || '';
  if (s[0] === 'K' && s[2] === 'y' && s[3]) return s[3].toLowerCase();
  return s.length === 1 ? s.toLowerCase() : '';
}

function getCombo(acts: Record<string, unknown>): string[] {
  for (const p of ['sword', 'heavy', 'bow']) {
    const c = [1, 2, 3, 4].map((i) => `attack_${p}_${i}`).filter((id) => own(acts, id));
    if (c.length > 1) return c;
  }
  const s = ATK.find((id) => own(acts, id)) || Object.keys(acts).find((k) => k.startsWith('attack'));
  return s ? [s] : [];
}

function actMs(rig: RigBundle | null, id: string, fb: number): number {
  const a = rig?.actions?.[id];
  if (!a) return fb;
  const st = a.strip || Object.values(a.directions || {})[0]?.strip;
  const n = st?.width && rig?.cell ? Math.max(1, Math.round(st.width / rig.cell)) : 4;
  return Math.max(180, n * Math.max(40, Number(a.frameDurationMs) || 100));
}

export function createPlayController(opts: PlayControllerOptions): PlayController {
  const { doc, stage, rigWrap, getPlayer: gp, getRig: gr } = opts;
  let enabled = false, raf = 0, lastTs = 0, facing: 1 | -1 = 1;
  let px = 0, py = 0, ay = 0, avy = 0, spMs = 0, skMs = 0, skDir: 1 | -1 = 1;
  let rlMs = 0, rlDir: 1 | -1 = 1, atkMs = 0, cIdx = 0, cRst = 0, lastAct: string | null = null;
  let fx = 1, fy = 0, rlFx = 1, rlFy = 0, skFx = 1, skFy = 0;
  let lastAxis: 'x' | 'y' = 'x', diagDir: string | null = null, diagGraceMs = 0, walkStandPaused = false;
  let hud: HTMLElement | null = null, togBtn: HTMLButtonElement | null = null, row: HTMLElement | null = null;
  let chips: Array<[HTMLButtonElement, string]> = [];
  const down = new Set<string>();

  const labels = () => (opts.isChinese()
    ? '操控|操控关|移动|疾跑|攻击|翻滚|跳跃|防御|操控模式：开|已切回逐帧检视'
    : 'Play|Play Off|Move|Run|Attack|Roll|Jump|Guard|Play Mode: ON|Inspect Mode').split('|');
  const dn = (k: string) => down.has(k);
  const acts = () => gr()?.actions;
  const has = (id: string) => { const a = acts(); return Boolean(a && own(a, id)); };
  const dirs = () => {
    const p = gp();
    if (p && typeof p.directions === 'function') {
      const activeDirs = p.directions();
      if (activeDirs.length > 0) return activeDirs;
    }
    const a = acts();
    if (!a) return [];
    const cur = p && p.actionName ? directionKeys(a[p.actionName]) : [];
    if (cur.length > 0) return cur;
    if (own(a, W)) {
      const walkDirs = directionKeys(a[W]);
      if (walkDirs.length > 0) return walkDirs;
    }
    for (const act of Object.values(a)) {
      const actDirs = directionKeys(act);
      if (actDirs.length > 0) return actDirs;
    }
    return [];
  };
  const isTopDown = () => {
    const a = acts();
    if (!a) return false;
    const is2d = (ds: string[]) => (ds.includes('N') || ds.includes('S')) && (ds.includes('E') || ds.includes('W'));
    if (own(a, W) && is2d(directionKeys(a[W]))) return true;
    return Object.values(a).some((act) => is2d(directionKeys(act)));
  };
  const attr = (el: Element, k: string, v: unknown) => el.setAttribute(k, String(v));
  const ap = (p: Node, c: Node) => p.appendChild(c);
  const onEv = (t: EventTarget | null | undefined, ev: string, fn: (e: Event) => void) => t?.addEventListener?.(ev, fn);
  const reqRaf = (fn: FrameRequestCallback) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : 0);
  const syncTx = () => { if (rigWrap) rigWrap.style.transform = enabled ? `translate3d(${Math.round(px)}px,${Math.round(py + ay)}px,0)` : ''; };
  const face = (d: 1 | -1) => { facing = d; const p = gp(); if (p && !isTopDown() && p.flipped !== (d < 0)) p.setFlip(d < 0); };

  function setAct(id: string | null, rst = false): void {
    const p = gp();
    if (!p || !id || !has(id)) return;
    walkStandPaused = false;
    if (p.actionName !== id || rst) { p.selectAction(id); if (!p.playing) p.play(); lastAct = id; opts.onSyncActionUi(); }
    else if (!p.playing) p.play();
  }

  function atk(): void {
    const a = acts();
    if (!a || rlMs > 0) return;
    const c = getCombo(a);
    if (!c.length) return;
    if (cRst <= 0) cIdx = 0;
    const id = c[cIdx++ % c.length]!;
    cRst = 750; atkMs = actMs(gr(), id, 360); skMs = spMs = 0;
    setAct(id, true);
  }

  function jump(): void {
    if (isTopDown() || rlMs > 0 || ay < -1 || (!has(J) && !has(F))) return;
    avy = -340; ay = -1; atkMs = skMs = 0;
    setAct(has(J) ? J : F, true);
  }

  function roll(): void {
    if (!acts() || rlMs > 0) return;
    if (!has(R)) return jump();
    const td = isTopDown();
    rlMs = actMs(gr(), R, 360); rlDir = facing; rlFx = td ? fx : facing; rlFy = td ? fy : 0; atkMs = skMs = spMs = 0;
    setAct(R, true);
  }

  function resetPosition(): void {
    px = py = ay = avy = spMs = skMs = rlMs = atkMs = 0;
    diagGraceMs = 0; diagDir = null; walkStandPaused = false;
    syncTx();
    if (enabled && has(I)) setAct(I, true);
  }

  const syncChips = () => {
    for (const [el, cs] of chips) attr(el, 'data-on', [...cs].some(dn) || (cs === 'j' && atkMs > 0) || (cs === ' l' && rlMs > 0) || (cs === 'kw' && ay < -0.5));
  };
  const syncOn = () => { if (enabled) syncChips(); };

  function step(ts: number): void {
    if (!enabled) { raf = 0; return; }
    const dtMs = Math.min(50, Math.max(1, ts - (lastTs || ts))), dt = dtMs / 1000;
    const dec = (v: number) => (v > dtMs ? v - dtMs : 0);
    lastTs = ts;
    const p = gp(), rig = gr(), a = rig?.actions;
    if (p && a) {
      const td = isTopDown();
      cRst = dec(cRst);
      const mx = +dn('d') - +dn('a'), my = td ? +dn('s') - +dn('w') : 0;
      const mv = mx !== 0 || my !== 0, gd = dn('c'), grd = ay >= -0.5, gOk = has(G);
      if (rlMs > 0) { rlMs = dec(rlMs); px += rlFx * 290 * dt; py += rlFy * 290 * dt; }
      else if (atkMs > 0) { atkMs = dec(atkMs); if (gd && gOk) { atkMs = 0; setAct(G); } }
      else if (gd && gOk && grd) { spMs = skMs = 0; setAct(G); }
      else {
        if (mx) face(mx > 0 ? 1 : -1);
        if (mv) {
          const l = mx && my ? Math.SQRT2 : 1;
          fx = mx / l; fy = td ? my / l : 0;
        } else {
          diagGraceMs = 0; diagDir = null;
        }
        if (td && mv) {
          const ds = dirs();
          const hasDiag = ds.includes('SE') || ds.includes('SW') || ds.includes('NE') || ds.includes('NW');
          let nd: string | null = null;
          if (mx !== 0 && my !== 0) {
            if (hasDiag) {
              const w = COMPASS[(Math.round(Math.atan2(my, mx) * 4 / Math.PI) + 8) & 7]!;
              if (ds.includes(w)) { nd = w; diagDir = w; diagGraceMs = 65; }
            } else {
              const prim = lastAxis === 'y' ? (my > 0 ? 'S' : 'N') : (mx > 0 ? 'E' : 'W');
              const alt = lastAxis === 'y' ? (mx > 0 ? 'E' : 'W') : (my > 0 ? 'S' : 'N');
              nd = ds.includes(prim) ? prim : (ds.includes(alt) ? alt : null);
            }
          } else {
            const cardinal = mx !== 0 ? (mx > 0 ? 'E' : 'W') : (my > 0 ? 'S' : 'N');
            if (hasDiag && diagGraceMs > 0 && diagDir && diagDir.includes(cardinal) && ds.includes(diagDir)) {
              diagGraceMs = dec(diagGraceMs);
              nd = diagDir;
            } else {
              diagGraceMs = 0;
              diagDir = null;
              nd = ds.includes(cardinal) ? cardinal : null;
            }
          }
          if (nd && p.directionKey !== nd) {
            p.selectDirection(nd, { preserveElapsed: true });
            opts.onSyncActionUi();
          }
        }
        const sp = dn('h') && mv && has(RN) && grd;
        if (sp) { spMs += dtMs; skMs = 0; skDir = facing; skFx = td ? fx : facing; skFy = td ? fy : 0; }
        else {
          if (spMs >= 260 && grd && has(SK)) { skMs = actMs(rig, SK, 280); skFx = td ? fx : skDir; skFy = td ? fy : 0; }
          spMs = 0;
        }
        if (skMs > 0) { skMs = dec(skMs); px += skFx * 110 * dt; py += skFy * 110 * dt; if (grd) setAct(SK); }
        else if (mv) {
          const l = mx && my ? Math.SQRT2 : 1, v = sp ? 245 : 140;
          px += (mx / l) * v * dt; py += (my / l) * v * dt;
          if (grd) setAct(sp ? RN : has(W) ? W : I);
        } else if (grd) {
          if (has(I)) setAct(I);
          else if (has(W)) {
            if (p.actionName !== W) { p.selectAction(W); lastAct = W; opts.onSyncActionUi(); }
            if (!walkStandPaused) { walkStandPaused = true; p.seekFrame?.(0); opts.onSyncActionUi(); }
          } else setAct(lastAct || Object.keys(a)[0] || null);
        }
      }
      if (ay < 0 || avy < 0) {
        avy += 1180 * dt; ay += avy * dt;
        if (ay >= 0) ay = avy = 0;
        else if (rlMs <= 0 && atkMs <= 0) setAct(avy < 0 && has(J) ? J : has(F) ? F : null);
      }
      px = clamp(px, stage ? Math.max(120, (stage.clientWidth - 120) >> 1) : 240);
      py = clamp(py, td && stage ? Math.max(60, (stage.clientHeight - 160) >> 1) : 0);
      syncTx(); syncChips();
    }
    raf = reqRaf(step);
  }

  const stopLoop = () => { if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf); raf = 0; };
  const mk = <K extends keyof HTMLElementTagNameMap>(t: K, cls?: string, txt?: string) => {
    const n = doc.createElement(t);
    if (t === 'button') (n as HTMLButtonElement).type = 'button';
    if (cls) n.className = cls;
    if (txt) n.textContent = txt;
    return n;
  };

  function addChip(k: string, lb: string, cs: string, fn: () => void): void {
    const b = mk('button', 'wb-pc'), kb = mk('span', 'wb-pb', k);
    attr(kb, 'translate', 'no');
    ap(b, kb); ap(b, mk('span', '', lb));
    onEv(b, 'click', (e) => { e.stopPropagation(); fn(); });
    ap(row!, b); chips.push([b, cs]);
  }

  function rebuildHud(): void {
    if (!stage) return;
    if (!hud) {
      hud = mk('div', 'wb-p');
      togBtn = mk('button', 'pxs-pill wb-pt');
      onEv(togBtn, 'click', () => setEnabled(!enabled));
      row = mk('div', 'wb-pk');
      ap(hud, togBtn); ap(hud, row); ap(stage, hud);
    }
    const a = acts() || {}, L = labels(), td = isTopDown();
    hud.hidden = !Object.keys(a).length;
    attr(stage, 'data-play', enabled);
    attr(stage, 'data-play-2d', enabled && td);
    if (togBtn) { attr(togBtn, 'aria-pressed', enabled); togBtn.textContent = L[enabled ? 0 : 1] + ' (P)'; }
    if (!row) return;
    row.hidden = !enabled;
    if (row.replaceChildren) row.replaceChildren(); else row.textContent = '';
    chips = [];
    if (!enabled) return;

    if (has(W) || td) {
      if (td) {
        addChip('WASD', L[2]!, 'wasd', () => {
          const p = gp(), ds = dirs();
          if (!p || !ds.length) return;
          const idx = ds.indexOf(p.directionKey || '');
          const next = ds[(idx + 1) % ds.length]!;
          p.selectDirection(next, { preserveElapsed: true });
          opts.onSyncActionUi();
        });
      } else {
        addChip('A/D', L[2]!, 'ad', () => { face(facing > 0 ? -1 : 1); setAct(has(W) ? W : I); });
      }
    }
    if (has(RN)) addChip('Shift', L[3]!, 'h', () => setAct(RN, true));
    if (getCombo(a).length) addChip('J', L[4]!, 'j', atk);
    if (has(R)) addChip('Space', L[5]!, ' l', roll);
    if (has(J) && !td) addChip('W/K', L[6]!, 'kw', jump);
    if (has(G)) addChip('Ctrl', L[7]!, 'c', () => setAct(G, true));
  }

  function setEnabled(next: boolean, silent = false): void {
    const tgt = Boolean(next);
    if (enabled === tgt) return rebuildHud();
    enabled = tgt; down.clear();
    if (enabled) {
      if (!raf) { lastTs = 0; raf = reqRaf(step); }
    } else {
      stopLoop();
      const resumePlay = walkStandPaused;
      resetPosition();
      if (resumePlay) { const p = gp(); if (p && !p.playing) p.play(); }
    }
    if (!silent && opts.onToast) opts.onToast(labels()[enabled ? 8 : 9]!);
    rebuildHud();
  }

  const handleKeyup = (ev: KeyboardEvent | { key?: string; code?: string }) => {
    const c = ev ? norm(ev) : '';
    if (c) { down.delete(c); syncOn(); }
  };

  if (typeof window !== 'undefined') {
    onEv(window, 'keyup', handleKeyup as (e: Event) => void);
    onEv(window, 'blur', () => { down.clear(); syncOn(); });
    onEv(window, 'pointerup', (e) => { if ((e as PointerEvent).button === 2) { down.delete('c'); syncOn(); } });
  }
  onEv(stage, 'pointerdown', (e) => {
    if (!enabled || opts.isBlocked()) return;
    const t = e.target as HTMLElement | null;
    if (t?.closest?.('button,select,input,.wb-bottom-stack,.pxs-appearance-panel,.wb-scene-capsule,.wb-p')) return;
    const b = (e as PointerEvent).button;
    if (!b) atk(); else if (b === 2 && has(G)) { down.add('c'); syncChips(); }
  });
  onEv(stage, 'contextmenu', (e) => { if (enabled) e.preventDefault(); });

  return {
    get enabled() { return enabled; },
    setEnabled,
    toggle: () => setEnabled(!enabled),
    onRigChanged: () => { resetPosition(); rebuildHud(); },
    handleKeydown: (ev) => {
      if (!ev || ev.metaKey || ev.altKey || opts.isBlocked()) return false;
      const c = norm(ev);
      if (c === 'p' && !ev.ctrlKey && !ev.repeat) { ev.preventDefault?.(); setEnabled(!enabled); return true; }
      if (!enabled || !c || (ev.ctrlKey && !(ev.code || ev.key || '').startsWith('Control')) || !'adwshc jkl'.includes(c)) return false;
      ev.preventDefault?.();
      down.add(c);
      if (!ev.repeat) {
        if (c === 'a' || c === 'd') lastAxis = 'x';
        else if (c === 'w' || c === 's') lastAxis = 'y';
        if (c === 'j') atk();
        else if (c === ' ' || c === 'l') roll();
        else if (c === 'k' || (!isTopDown() && c === 'w')) jump();
      }
      syncChips();
      return true;
    },
    handleKeyup,
    resetPosition,
    stop: () => { stopLoop(); down.clear(); },
  };
}
