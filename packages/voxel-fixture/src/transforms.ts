import type { CharacterBundle, ClipState, Vec3 } from '@pxs-gen/protocol';

type Mat3 = [Vec3, Vec3, Vec3];

export interface AffineTransform {
  linear: Mat3;
  translation: Vec3;
}

const IDENTITY: Mat3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

function multiply3(left: Mat3, right: Mat3): Mat3 {
  const out: Mat3 = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      out[row][column] =
        left[row][0] * right[0][column] +
        left[row][1] * right[1][column] +
        left[row][2] * right[2][column];
    }
  }
  return out;
}

export function transformPoint(matrix: Mat3, point: Vec3): Vec3 {
  return [
    matrix[0][0] * point[0] + matrix[0][1] * point[1] + matrix[0][2] * point[2],
    matrix[1][0] * point[0] + matrix[1][1] * point[1] + matrix[1][2] * point[2],
    matrix[2][0] * point[0] + matrix[2][1] * point[1] + matrix[2][2] * point[2],
  ];
}

export function composeAffine(parent: AffineTransform, local: AffineTransform): AffineTransform {
  const rotated = transformPoint(parent.linear, local.translation);
  return {
    linear: multiply3(parent.linear, local.linear),
    translation: [
      parent.translation[0] + rotated[0],
      parent.translation[1] + rotated[1],
      parent.translation[2] + rotated[2],
    ],
  };
}

/** Intrinsic XYZ Euler angles in radians: R = Rx * Ry * Rz. */
function eulerXYZ(rotate: Vec3): Mat3 {
  const [x, y, z] = rotate;
  const cx = Math.cos(x);
  const sx = Math.sin(x);
  const cy = Math.cos(y);
  const sy = Math.sin(y);
  const cz = Math.cos(z);
  const sz = Math.sin(z);
  const rx: Mat3 = [
    [1, 0, 0],
    [0, cx, -sx],
    [0, sx, cx],
  ];
  const ry: Mat3 = [
    [cy, 0, sy],
    [0, 1, 0],
    [-sy, 0, cy],
  ];
  const rz: Mat3 = [
    [cz, -sz, 0],
    [sz, cz, 0],
    [0, 0, 1],
  ];
  return multiply3(multiply3(rx, ry), rz);
}

function localTransform(bundle: CharacterBundle, state: ClipState, socketId: string): AffineTransform {
  const socket = bundle.rig.sockets[socketId];
  const pivot: Vec3 = socket?.pivot ?? [0, 0, 0];
  const channel = state.sockets[socketId];
  const translate: Vec3 = channel?.translate ?? [0, 0, 0];
  const rotate: Vec3 = channel?.rotate ?? [0, 0, 0];
  const scale: Vec3 = channel?.scale ?? [1, 1, 1];
  const motionScale = bundle.rig.motionScale ?? 1;
  const rotation = eulerXYZ(rotate);
  const linear: Mat3 = [
    [rotation[0][0] * scale[0], rotation[0][1] * scale[1], rotation[0][2] * scale[2]],
    [rotation[1][0] * scale[0], rotation[1][1] * scale[1], rotation[1][2] * scale[2]],
    [rotation[2][0] * scale[0], rotation[2][1] * scale[1], rotation[2][2] * scale[2]],
  ];
  return {
    linear,
    translation: [
      pivot[0] + translate[0] * motionScale,
      pivot[1] + translate[1] * motionScale,
      pivot[2] + translate[2] * motionScale,
    ],
  };
}

/** Rig-Local transform of a socket, composing parents according to inheritTransform. */
export function socketTransform(
  bundle: CharacterBundle,
  state: ClipState,
  socketId: string,
  cache: Map<string, AffineTransform> = new Map(),
  visiting: Set<string> = new Set(),
): AffineTransform {
  const cached = cache.get(socketId);
  if (cached) return cached;
  const socket = bundle.rig.sockets[socketId];
  const local = localTransform(bundle, state, socketId);
  if (!socket || socket.parent === undefined || visiting.has(socket.parent)) {
    cache.set(socketId, local);
    return local;
  }
  visiting.add(socketId);
  const parent = socketTransform(bundle, state, socket.parent, cache, visiting);
  visiting.delete(socketId);
  const mode = socket.inheritTransform ?? 'full';
  let world: AffineTransform;
  if (mode === 'full') world = composeAffine(parent, local);
  else if (mode === 'position') world = composeAffine({ linear: IDENTITY, translation: parent.translation }, local);
  else world = local;
  cache.set(socketId, world);
  return world;
}
