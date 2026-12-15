import {
  BACKEND_CAPABILITIES,
  RENDER_STYLES,
  validateBundle,
  validateCapabilities,
} from '@pxs-gen/protocol';
import type {
  CharacterBundle,
  ClipState,
  DirectionId,
  PartAsset,
  PxsPbr3DExtension,
  RGBA,
} from '@pxs-gen/protocol';
import type { Runtime } from '@pxs-gen/runtime';
import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Scene } from 'three';

import { planVoxelDraws, sampleVoxelCharacter } from './sample.ts';
import type { VoxelEntry, VoxelSample, VoxelSampleOptions } from './sample.ts';
import { socketTransform } from './transforms.ts';
import type { AffineTransform } from './transforms.ts';

export interface VoxelSceneOptions {
  bundle: CharacterBundle;
  facing?: DirectionId;
  hideEquipment?: boolean;
}

export interface VoxelScene {
  readonly scene: Scene;
  /** One `Group` per `bundle.rig.sockets` entry, keyed by socket id; `name === socketId`. */
  readonly sockets: ReadonlyMap<string, Group>;
  /** One `InstancedMesh` per drawn `(slot, partId, material)`, keyed `${slot}:${partId}:${material}`; `name === key`. */
  readonly parts: ReadonlyMap<string, InstancedMesh>;
  /** `palette.extensions['pxs.pbr'].silhouetteOutline === true`; informational only. */
  readonly silhouetteOutline: boolean;
  update(actionId: string, elapsedMs: number, options?: VoxelSampleOptions): VoxelSample;
  updateFromRuntime(runtime: Runtime, options?: Pick<VoxelSampleOptions, 'hideEquipment'>): VoxelSample | null;
  dispose(): void;
}

function assertSceneBundle(bundle: CharacterBundle): void {
  const validation = validateBundle(bundle);
  if (!validation.ok) {
    throw new Error(`voxel scene refused: ${validation.issues.map((issue) => issue.code).join(', ')}`);
  }
  const backend = BACKEND_CAPABILITIES['vox-3d'].backend;
  const style = RENDER_STYLES.find(
    (entry) => entry.id === 'pbr' && entry.supportedBackends.includes(backend),
  );
  if (!style) throw new Error('voxel scene refused: no vox-3d render style');
  const capabilities = validateCapabilities(bundle, backend, style);
  if (!capabilities.ok) {
    throw new Error(`voxel scene refused: ${capabilities.issues.map((issue) => issue.code).join(', ')}`);
  }
}

function affineToMatrix4(affine: AffineTransform): Matrix4 {
  const [[m00, m01, m02], [m10, m11, m12], [m20, m21, m22]] = affine.linear;
  const [tx, ty, tz] = affine.translation;
  return new Matrix4().set(
    m00, m01, m02, tx,
    m10, m11, m12, ty,
    m20, m21, m22, tz,
    0, 0, 0, 1,
  );
}

function createMaterial(
  bundle: CharacterBundle,
  part: PartAsset,
  materialName: string,
  pbr: PxsPbr3DExtension | undefined,
): MeshStandardMaterial {
  const base: RGBA =
    part.slotColorOverrides?.[materialName]?.baseColor ??
    bundle.palette.slots[materialName]?.baseColor ??
    [0, 0, 0, 0];
  const material = new MeshStandardMaterial({
    color: new Color(base[0] / 255, base[1] / 255, base[2] / 255),
    opacity: base[3] / 255,
    transparent: base[3] < 255,
    roughness: 1,
    metalness: 0,
    emissive: new Color(0, 0, 0),
  });
  if (pbr?.defaultShading === 'pbr') {
    const params = pbr.slotParams?.[materialName];
    material.roughness = params?.roughness ?? 1;
    material.metalness = params?.metallic ?? 0;
    const emissive = params?.emissive;
    if (emissive) {
      material.emissive.setRGB(emissive[0] / 255, emissive[1] / 255, emissive[2] / 255);
    }
  }
  return material;
}

function disposeMesh(mesh: InstancedMesh): void {
  const material = mesh.material;
  if (Array.isArray(material)) {
    for (const entry of material) entry.dispose();
  } else {
    material.dispose();
  }
  mesh.dispose();
}

class ThreeVoxelScene implements VoxelScene {
  readonly scene = new Scene();
  readonly sockets = new Map<string, Group>();
  readonly parts = new Map<string, InstancedMesh>();
  readonly silhouetteOutline: boolean;

  private readonly bundle: CharacterBundle;
  private readonly facing: DirectionId | undefined;
  private readonly hideEquipment: boolean | undefined;
  private readonly geometry: BoxGeometry;
  private readonly socketOrder: string[] = [];
  private readonly parentSocket = new Map<string, string | null>();
  private disposed = false;

  constructor(options: VoxelSceneOptions) {
    this.bundle = options.bundle;
    this.facing = options.facing;
    this.hideEquipment = options.hideEquipment;
    assertSceneBundle(options.bundle);
    const pbr = options.bundle.palette.extensions?.['pxs.pbr'] as PxsPbr3DExtension | undefined;
    this.silhouetteOutline = pbr?.silhouetteOutline === true;
    this.geometry = new BoxGeometry(1, 1, 1);

    for (const socketId of Object.keys(options.bundle.rig.sockets)) {
      const group = new Group();
      group.name = socketId;
      group.matrixAutoUpdate = false;
      this.sockets.set(socketId, group);
    }
    for (const [socketId, socket] of Object.entries(options.bundle.rig.sockets)) {
      const group = this.sockets.get(socketId);
      if (!group) continue;
      const parentGroup =
        socket.parent !== undefined && socket.parent !== socketId ? this.sockets.get(socket.parent) : undefined;
      (parentGroup ?? this.scene).add(group);
      const parentSocketId = parentGroup && socket.parent !== undefined ? socket.parent : null;
      this.parentSocket.set(socketId, parentSocketId);
    }
    this.buildSocketOrder();
  }

  update(actionId: string, elapsedMs: number, options: VoxelSampleOptions = {}): VoxelSample {
    if (this.disposed) throw new Error('voxel scene is disposed');
    const resolved: VoxelSampleOptions = {
      facing: options.facing ?? this.facing,
      hideEquipment: options.hideEquipment ?? this.hideEquipment,
      ...(options.equipment !== undefined ? { equipment: options.equipment } : {}),
      ...(options.state !== undefined ? { state: options.state } : {}),
    };
    const sample = sampleVoxelCharacter(this.bundle, actionId, elapsedMs, resolved);
    this.updateSockets(sample.state);
    const plans = planVoxelDraws(this.bundle, sample.state, {
      hideEquipment: resolved.hideEquipment,
      equipment: resolved.equipment,
      actionId,
    });
    const pbr = this.bundle.palette.extensions?.['pxs.pbr'] as PxsPbr3DExtension | undefined;
    for (const mesh of this.parts.values()) mesh.visible = false;

    const instanceMatrix = new Matrix4();
    for (let drawIndex = 0; drawIndex < plans.length; drawIndex += 1) {
      const plan = plans[drawIndex]!;
      const entriesByMaterial = new Map<string, VoxelEntry[]>();
      for (const entry of plan.entries) {
        const materialName = entry[3];
        const entries = entriesByMaterial.get(materialName);
        if (entries) entries.push(entry);
        else entriesByMaterial.set(materialName, [entry]);
      }
      const socketGroup = this.sockets.get(plan.socketId) ?? this.scene;
      for (const [materialName, entries] of entriesByMaterial) {
        const key = `${plan.slot}:${plan.partId}:${materialName}`;
        let mesh = this.parts.get(key);
        if (mesh && entries.length > mesh.instanceMatrix.count) {
          mesh.removeFromParent();
          disposeMesh(mesh);
          this.parts.delete(key);
          mesh = undefined;
        }
        if (!mesh) {
          const material = createMaterial(this.bundle, plan.part, materialName, pbr);
          mesh = new InstancedMesh(this.geometry, material, entries.length);
          mesh.name = key;
          mesh.renderOrder = drawIndex;
          mesh.visible = true;
          socketGroup.add(mesh);
          this.parts.set(key, mesh);
        } else {
          mesh.count = entries.length;
          mesh.renderOrder = drawIndex;
          mesh.visible = true;
          if (mesh.parent !== socketGroup) {
            mesh.removeFromParent();
            socketGroup.add(mesh);
          }
        }
        for (let index = 0; index < entries.length; index += 1) {
          const [vx, vy, vz] = entries[index]!;
          instanceMatrix.makeScale(plan.voxelSize, plan.voxelSize, plan.voxelSize);
          instanceMatrix.setPosition(
            plan.pivot[0] + vx * plan.voxelSize,
            plan.pivot[1] + vy * plan.voxelSize,
            plan.pivot[2] + vz * plan.voxelSize,
          );
          mesh.setMatrixAt(index, instanceMatrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
    this.scene.updateMatrixWorld(true);
    return sample;
  }

  updateFromRuntime(runtime: Runtime, options?: Pick<VoxelSampleOptions, 'hideEquipment'>): VoxelSample | null {
    if (this.disposed) throw new Error('voxel scene is disposed');
    const runtimeSample = runtime.sample();
    if (!runtimeSample) return null;
    const sampleOptions: VoxelSampleOptions = {
      state: runtimeSample.clip,
      equipment: runtime.snapshot().equipment,
      facing: runtime.facing ?? undefined,
    };
    if (options?.hideEquipment !== undefined) sampleOptions.hideEquipment = options.hideEquipment;
    return this.update(runtimeSample.actionId, runtimeSample.sampleElapsedMs, sampleOptions);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const mesh of this.parts.values()) {
      mesh.removeFromParent();
      disposeMesh(mesh);
    }
    this.parts.clear();
    this.geometry.dispose();
    for (const group of this.sockets.values()) group.removeFromParent();
    this.sockets.clear();
  }

  private buildSocketOrder(): void {
    const visited = new Set<string>();
    const visit = (socketId: string, path: Set<string>): void => {
      if (visited.has(socketId) || path.has(socketId)) return;
      path.add(socketId);
      const parent = this.parentSocket.get(socketId) ?? null;
      if (parent !== null) visit(parent, path);
      path.delete(socketId);
      if (!visited.has(socketId)) {
        visited.add(socketId);
        this.socketOrder.push(socketId);
      }
    };
    for (const socketId of this.sockets.keys()) visit(socketId, new Set());
  }

  private updateSockets(state: ClipState): void {
    const cache = new Map<string, AffineTransform>();
    for (const socketId of this.socketOrder) {
      const group = this.sockets.get(socketId);
      if (!group) continue;
      const world = affineToMatrix4(socketTransform(this.bundle, state, socketId, cache));
      const parentSocketId = this.parentSocket.get(socketId) ?? null;
      const parentGroup = parentSocketId !== null ? this.sockets.get(parentSocketId) : undefined;
      if (parentGroup) {
        group.matrix.copy(parentGroup.matrixWorld).invert().multiply(world);
      } else {
        group.matrix.copy(world);
      }
      if (group.parent === this.scene) group.matrixWorld.copy(group.matrix);
      else if (group.parent) group.matrixWorld.multiplyMatrices(group.parent.matrixWorld, group.matrix);
      group.matrixWorldNeedsUpdate = false;
    }
    this.scene.updateMatrixWorld(true);
  }
}

export function createVoxelScene(options: VoxelSceneOptions): VoxelScene {
  return new ThreeVoxelScene(options);
}
