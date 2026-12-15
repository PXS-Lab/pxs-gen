/**
 * Deterministic Pixel fixtures: a 16x16 canvas with groundY 12 and 8 px per
 * unit, so the root socket projects to (8, 12) and every expected pixel can be
 * written by hand in the tests.
 */

import { SCHEMA_VERSION } from '@pxs-gen/protocol';

export type Json = Record<string, any>;

export const INK = [20, 20, 20, 255];

export const ARMOR_BASE = [128, 128, 128, 255];
export const SKIN_BASE = [200, 150, 130, 255];

/** Sockets: root -> (8, 12), head -> (8, 8), feet -> (8, 14). */
export function baseBundle(): Json {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'pixel.hero',
    rig: {
      id: 'humanoid.standard',
      referenceHeight: 1,
      facing: { mode: '2dir', canonicalDirection: 'e' },
      sockets: {
        root: { pivot: [0, 0, 0] },
        head: { parent: 'root', pivot: [0, 0.5, 0] },
        feet: { parent: 'root', pivot: [0, -0.25, 0] },
      },
      slots: {
        body: { socket: 'root', group: 'body' },
        hair: { socket: 'head', group: 'body' },
        legs: { socket: 'feet', group: 'body' },
        helmet: { socket: 'head', group: 'gear' },
        weapon: { socket: 'root', group: 'gear' },
      },
      extensions: {
        'pxs.rig2d': {
          defaultProjection: { cellWidth: 16, cellHeight: 16, groundY: 12, pixelsPerUnit: 8 },
          batches: [
            { id: 'body', slots: ['body'] },
            { id: 'legs', slots: ['legs'] },
            { id: 'hair', slots: ['hair'] },
            { id: 'helmet', slots: ['helmet'] },
            { id: 'weapon', slots: ['weapon'] },
          ],
        },
      },
    },
    palette: {
      id: 'hero',
      name: 'Hero',
      slots: {
        armor: { baseColor: ARMOR_BASE },
        skin: { baseColor: SKIN_BASE },
      },
      extensions: { 'pxs.shading2d': { ink: INK } },
    },
    parts: {
      torso: part('torso', 'body', ['AA']),
      hair: part('hair', 'hair', ['s']),
      legs: part('legs', 'legs', ['A']),
      blade: part('blade', 'weapon', ['A']),
    },
    actions: {
      idle: { id: 'idle', priority: 0, loop: true, clipId: 'idle' },
    },
    clips: {
      idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: {} }] },
    },
    equipment: { body: 'torso' },
  };
}

/** A pxs-2d part: `A` = armor slot, `s` = skin slot, both at shade mid. */
export function part(id: string, slot: string, grid: string[], gridSymbols: Json = defaultSymbols()): Json {
  return {
    id,
    name: id,
    slot,
    representations: {
      'pxs-2d': { anchor: [0, 0], symbols: gridSymbols, grid },
    },
  };
}

export function defaultSymbols(): Json {
  return {
    A: { kind: 'color', slot: 'armor' },
    s: { kind: 'color', slot: 'skin' },
  };
}

export function pixelAt(frame: { width: number; rgba: Uint8ClampedArray }, x: number, y: number): number[] {
  const offset = (y * frame.width + x) * 4;
  return [frame.rgba[offset], frame.rgba[offset + 1], frame.rgba[offset + 2], frame.rgba[offset + 3]];
}
