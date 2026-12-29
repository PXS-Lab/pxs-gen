/**
 * Antigravity plugin hook helper: records active workspace roots into
 * `${PLUGIN_DATA}/workspaces.json` so the PXS Studio MCP server can discover
 * project rigs when the host does not advertise MCP `roots/list`.
 *
 * Fail-open: always prints `{}` to stdout and exits 0.
 */

import { randomBytes } from 'node:crypto';
import {
  closeSync,
  constants,
  fstatSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';

const WORKSPACES_SCHEMA = 'pxs-workspaces/1';
const MAX_EXISTING_BYTES = 65536;

function finish() {
  process.stdout.write('{}\n');
}

function readStdinText() {
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function cleanDir(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes('${') || /[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  const lexical = resolve(trimmed);
  try {
    const real = realpathSync(lexical);
    if (!statSync(real).isDirectory()) return null;
    return { lexical, real };
  } catch {
    return null;
  }
}

function collectRoots(payload) {
  const candidates = Array.isArray(payload?.workspacePaths) && payload.workspacePaths.length > 0
    ? payload.workspacePaths
    : (typeof payload?.cwd === 'string' ? [payload.cwd] : []);
  const out = [];
  const seen = new Set();
  for (const raw of candidates) {
    const dir = cleanDir(raw);
    if (!dir || seen.has(dir.real)) continue;
    seen.add(dir.real);
    out.push(dir.real);
  }
  const pluginRoot = cleanDir(process.env.PLUGIN_ROOT);
  if (pluginRoot && out.length > 1) {
    const nonPlugin = out.filter((entry) => entry !== pluginRoot.real);
    if (nonPlugin.length > 0) return nonPlugin;
  }
  return out;
}

function arraysEqual(a, b) {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);
}

function main() {
  const rawInput = readStdinText();
  if (!rawInput.trim()) return finish();
  let payload;
  try {
    payload = JSON.parse(rawInput);
  } catch {
    return finish();
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return finish();

  if (
    payload.hookEventName === 'PreInvocation'
    && typeof payload.invocationNum === 'number'
    && payload.invocationNum > 0
  ) {
    return finish();
  }

  let pluginDataDir = null;
  for (const raw of [process.env.PXS_PLUGIN_DATA, process.env.PLUGIN_DATA]) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.includes('${') || /[\u0000-\u001f\u007f]/.test(trimmed)) continue;
    pluginDataDir = resolve(trimmed);
    break;
  }
  if (!pluginDataDir) return finish();

  const roots = collectRoots(payload);
  if (roots.length === 0) return finish();

  mkdirSync(pluginDataDir, { recursive: true, mode: 0o700 });
  const targetPath = join(pluginDataDir, 'workspaces.json');

  let readFd = -1;
  try {
    const readFlags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0);
    readFd = openSync(targetPath, readFlags);
    const existingStat = fstatSync(readFd);
    if (!existingStat.isFile()) return finish();
    if (existingStat.size <= MAX_EXISTING_BYTES) {
      const existing = JSON.parse(readFileSync(readFd, 'utf8'));
      if (existing?.schemaVersion === WORKSPACES_SCHEMA && arraysEqual(existing.roots, roots)) {
        return finish();
      }
    }
  } catch (err) {
    if (err && (err.code === 'ELOOP' || err.code === 'EMLINK')) return finish();
  } finally {
    if (readFd !== -1) {
      try { closeSync(readFd); } catch {}
    }
  }

  const body = JSON.stringify(
    {
      schemaVersion: WORKSPACES_SCHEMA,
      updatedAt: new Date().toISOString(),
      roots,
    },
    null,
    2,
  ) + '\n';

  const tmpPath = join(pluginDataDir, `workspaces.${process.pid}.${randomBytes(6).toString('hex')}.tmp`);
  let fd = -1;
  try {
    const flags = constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0);
    fd = openSync(tmpPath, flags, 0o600);
    writeFileSync(fd, body, 'utf8');
    fsyncSync(fd);
    closeSync(fd);
    fd = -1;
    renameSync(tmpPath, targetPath);
  } catch {
    if (fd !== -1) {
      try { closeSync(fd); } catch {}
    }
    try { unlinkSync(tmpPath); } catch {}
  }

  finish();
}

try {
  main();
} catch {
  finish();
}
