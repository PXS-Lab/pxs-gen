/**
 * Backend fitness.
 *
 * A bundle is compilable for a backend and render style only when the style
 * targets that backend, every equipped part can be drawn by it, every clip
 * channel it uses is supported, and every extension the style requires is
 * present and valid. Style choice stays declarative: the caller picks a
 * `RenderStyleDescriptor`, this module only judges whether it can run.
 */

import { validateExtensions } from './extensions.ts';
import type { ExtensionHost } from './extensions.ts';
import type { CharacterBundle, SocketChannelTransform } from './types.ts';
import type { Issue, ValidationMode, ValidationResult } from './validate.ts';

export type BackendId = 'pxs-2d' | 'vox-3d' | (string & {});

/** Named transform and visibility channels a backend may or may not honour. */
export type ChannelId =
  | 'translateXY'
  | 'translate3D'
  | 'rotateEuler'
  | 'scale3D'
  | 'pose'
  | 'partOverride'
  | 'hidden';

export interface BackendCapability {
  backend: BackendId;
  supportedChannels: readonly ChannelId[];
}

export interface RenderStyleDescriptor {
  id: string;
  supportedBackends: readonly BackendId[];
  requiredExtensionNamespaces: readonly string[];
  fallbackStyle?: string;
}

export const BACKEND_CAPABILITIES: Readonly<Record<'pxs-2d' | 'vox-3d', BackendCapability>> = Object.freeze({
  'pxs-2d': {
    backend: 'pxs-2d',
    supportedChannels: ['translateXY', 'pose', 'partOverride', 'hidden'],
  },
  'vox-3d': {
    backend: 'vox-3d',
    supportedChannels: ['translateXY', 'translate3D', 'rotateEuler', 'scale3D', 'pose', 'partOverride', 'hidden'],
  },
});

export const RENDER_STYLES: readonly RenderStyleDescriptor[] = Object.freeze([
  { id: 'classic_ink', supportedBackends: ['pxs-2d'], requiredExtensionNamespaces: [] },
  { id: 'sel_out_unified', supportedBackends: ['pxs-2d'], requiredExtensionNamespaces: ['pxs.shading2d'] },
  { id: 'sticker_unified', supportedBackends: ['pxs-2d'], requiredExtensionNamespaces: ['pxs.shading2d'] },
  { id: 'pbr', supportedBackends: ['vox-3d'], requiredExtensionNamespaces: ['pxs.pbr'] },
]);

const add = (issues: Issue[], code: string, path: string, message: string): void => {
  issues.push({ code, severity: 'error', path, message });
};

const isZero = (value: unknown): boolean => !Array.isArray(value) || value.every((entry) => entry === 0);

const isUnit = (value: unknown): boolean => !Array.isArray(value) || value.every((entry) => entry === 1);

/** Channels a single frame transform actually uses; untouched fields cost nothing. */
function usedChannels(transform: SocketChannelTransform): ChannelId[] {
  const channels: ChannelId[] = [];
  const translate = transform.translate;
  if (Array.isArray(translate)) {
    if (translate[0] !== 0 || translate[1] !== 0) channels.push('translateXY');
    if (translate[2] !== 0) channels.push('translate3D');
  }
  if (!isZero(transform.rotate)) channels.push('rotateEuler');
  if (!isUnit(transform.scale)) channels.push('scale3D');
  if (transform.pose !== undefined) channels.push('pose');
  if (transform.partOverride !== undefined) channels.push('partOverride');
  if (transform.hidden !== undefined) channels.push('hidden');
  return channels;
}

function checkClipChannels(
  frames: readonly unknown[] | undefined,
  base: string,
  supported: ReadonlySet<ChannelId>,
  issues: Issue[],
): void {
  for (const [index, frame] of (Array.isArray(frames) ? frames : []).entries()) {
    const sockets = (frame as { sockets?: Record<string, SocketChannelTransform> } | undefined)?.sockets;
    for (const [socket, transform] of Object.entries(sockets ?? {})) {
      for (const channel of usedChannels(transform)) {
        if (supported.has(channel)) continue;
        add(
          issues,
          'CAP_UNSUPPORTED_CHANNEL',
          `${base}.${index}.sockets.${socket}.${channel}`,
          `channel "${channel}" is not supported by this backend`,
        );
      }
    }
  }
}

export function validateCapabilities(
  bundle: CharacterBundle,
  backend: BackendId,
  style: RenderStyleDescriptor,
  mode: ValidationMode = 'lenient',
): ValidationResult {
  const issues: Issue[] = [];

  if (!style.supportedBackends.includes(backend)) {
    add(issues, 'CAP_STYLE_BACKEND', 'style', `style "${style.id}" does not target backend "${String(backend)}"`);
  }

  for (const [slot, partId] of Object.entries(bundle.equipment)) {
    const part = bundle.parts[partId];
    if (!part || part.representations?.[backend] !== undefined) continue;
    add(
      issues,
      'CAP_MISSING_REPRESENTATION',
      `parts.${partId}.representations["${String(backend)}"]`,
      `part "${partId}" equipped at slot "${slot}" has no "${String(backend)}" representation`,
    );
  }

  const capability = BACKEND_CAPABILITIES[backend as 'pxs-2d' | 'vox-3d'];
  const supported = new Set<ChannelId>(capability?.supportedChannels ?? []);
  for (const [clipId, clip] of Object.entries(bundle.clips)) {
    const base = `clips.${clipId}`;
    checkClipChannels(clip.frames, `${base}.frames`, supported, issues);
    for (const [direction, frames] of Object.entries(clip.facingClips ?? {})) {
      checkClipChannels(frames, `${base}.facingClips.${direction}`, supported, issues);
    }
  }

  const hosts: Array<[ExtensionHost, Array<{ id: string; extensions?: Record<string, unknown> }>]> = [
    ['rig', [bundle.rig]],
    ['palette', [bundle.palette]],
    ['part', Object.values(bundle.parts)],
    ['action', Object.values(bundle.actions)],
    ['clip', Object.values(bundle.clips)],
  ];
  // A required extension must be present and shape-valid on some host.
  const valid = new Set<string>();
  for (const [kind, records] of hosts) {
    for (const host of records) {
      const found = validateExtensions(host, kind, mode);
      issues.push(...found);
      for (const namespace of Object.keys(host.extensions ?? {})) {
        if (!found.some((issue) => issue.severity === 'error' && issue.path.startsWith(namespace))) valid.add(namespace);
      }
    }
  }

  for (const namespace of style.requiredExtensionNamespaces) {
    if (valid.has(namespace)) continue;
    add(
      issues,
      'CAP_MISSING_EXTENSION',
      `extensions["${namespace}"]`,
      `style "${style.id}" requires a valid "${namespace}" extension on the bundle`,
    );
  }

  return { ok: !issues.some((issue) => issue.severity === 'error'), issues };
}
