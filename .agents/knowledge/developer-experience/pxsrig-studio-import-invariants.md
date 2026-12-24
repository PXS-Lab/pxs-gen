---
module: pxs-gen
date: 2026-12-24
problem_type: developer_experience
category: developer-experience
severity: low
plan_id: pm-pxs-w14-dx
tags: [pxsrig, studio, api-allowlist, rig-pack, incremental-pack]
applies_when:
  - extending bundle file suffixes across runtime, CLI, or Viewer
  - adding user rig sources to Character Studio
  - changing incremental rig pack --base semantics
---

# PXS-Rig bundle suffix, Studio user-rig, and incremental pack invariants

## Context

Wave 14 Track 1 added `.pxsrig` as a first-class rig bundle suffix, Studio user rig loading through `/api/rigs`, `rig starter`/`rig inspect`, and incremental `rig pack --base`. Two review findings showed that checking only catalog shape or shallow schema is not enough: per-outfit pixel data and mountability before state mutation are part of the contract.

## Guidance

- Treat `.pxsrig` identically to `.json`/`.rig.json` everywhere a bundle is read: `loadRig` must parse by content rather than response `Content-Type`; CLI bundle detection accepts `.json`/`.pxsrig`; directory mode prefers `rig.json`, then exactly one top-level `*.pxsrig`, else errors; Viewer maps `.pxsrig` to `application/json; charset=utf-8`.
- Serve user rigs through an exact-id allowlist `Map`. Never build a filesystem path from the request path. Resolve `realpath`, verify `lstat` is not a symlink, open with `O_NOFOLLOW`, enforce a 10 MiB cap, and validate `schemaVersion === 'pxs-rig-character/1'`. Keep host/origin/`sec-fetch-site`/safe-path checks ahead of route dispatch. User rigs sort first with exactly one `default: true`; collision suffixes must stay within the client's rig-id length rule.
- `rig pack --base` changes only the target outfit(s) the caller supplied art for. On a multi-outfit base without an explicit target outfit, refuse with exit 2 rather than applying one raw sheet to every outfit. Untouched actions and outfits stay byte-identical after `canonicalStringify`. A newly added `composition: 'complete'` outfit must carry layer data for every action in the bundle; if any base action lacks supplied art, refuse with exit 2 before writing the output file.
- Studio local import preflights mountability (cell/viewport, `createRigState`, sockets, frame-0 compose) before mutating `bundleCache`, the rig list, or the switcher. On failure, keep the previous rig active, add no switcher entry, show an actionable error, and keep the render loop alive.

## Why This Matters

A `composition: 'complete'` outfit without layer data for every action falls back to a bare strip at runtime, so catalog-level assertions pass while the character renders unclothed. Similarly, committing Studio state before the bundle is mountable leaves a broken render loop with no rollback. The allowlist route keeps arbitrary file reads out of the local Viewer server while still supporting live editing of served rigs.

## When to Apply

- Adding or renaming bundle suffixes across packages.
- Extending Studio with new rig sources, import paths, or server APIs.
- Changing `rig pack --base`, outfit catalogs, or incremental merge behavior.

## Examples

### Before

```ts
// Multi-outfit base: every outfit gets the same action raw sheet.
const outfits = baseOutfits.map((info) => buildPackOutfit(info.id, info.label, options.actions));
```

### After

```ts
// Scope to the target outfit; refuse ambiguous multi-outfit targets (exit 2).
if (baseOutfits.length > 1 && targetOutfitId === undefined) {
  throw new CliError('INPUT_INVALID', 'multi-outfit base requires --outfit-id');
}
```
