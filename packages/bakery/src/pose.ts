import { BAKE_JOINT_IDS, BakeryError } from './spec.ts';
import type { BakeActionId, BakeJoint, BakeJointTransform, BakePose } from './spec.ts';

export const JOINT_HIERARCHY: Readonly<Record<Exclude<BakeJoint, 'root'>, BakeJoint>> = Object.freeze({
  torso: 'root',
  head: 'torso',
  arm_r: 'torso',
  arm_l: 'torso',
  hand_r: 'arm_r',
  hand_l: 'arm_l',
  leg_r: 'root',
  leg_l: 'root',
  cape: 'torso',
});

type PoseInput = Partial<Record<BakeJoint, BakeJointTransform>>;

function fullPose(partial: PoseInput): BakePose {
  const pose = {} as Record<BakeJoint, BakeJointTransform>;
  for (const joint of BAKE_JOINT_IDS) pose[joint] = partial[joint] ?? {};
  return Object.freeze(pose);
}

const REST: PoseInput = {
  root: {},
  torso: {},
  head: {},
  arm_r: {},
  arm_l: {},
  hand_r: { pitch: 45 },
  hand_l: { pitch: 30 },
  leg_r: { offset: [-0.09, 0, 0] },
  leg_l: { offset: [0.09, 0, 0] },
  cape: {},
};

const ATTACK_WINDUP: PoseInput = {
  torso: { yaw: -15, pitch: -5, roll: -4 },
  root: { offset: [0, -0.02, 0] },
  leg_r: { offset: [-0.1, 0, 0] },
  leg_l: { offset: [0.1, 0, 0] },
  hand_r: { pitch: -60, yaw: -35, roll: -20 },
  hand_l: { pitch: 40, yaw: -10 },
  cape: { pitch: 8 },
};
const ATTACK_STRIKE: PoseInput = {
  torso: { yaw: 20, pitch: 8, roll: 5 },
  root: { offset: [0, -0.05, 0] },
  leg_r: { offset: [-0.06, 0, 0] },
  leg_l: { offset: [0.18, 0, 0] },
  hand_r: { pitch: 50, yaw: 60, roll: 15 },
  hand_l: { pitch: 10, yaw: 15 },
  cape: { pitch: -6 },
};
const ATTACK_FOLLOW: PoseInput = {
  torso: { yaw: 10, pitch: 4, roll: 2 },
  root: { offset: [0, -0.03, 0] },
  leg_r: { offset: [-0.08, 0, 0] },
  leg_l: { offset: [0.14, 0, 0] },
  hand_r: { pitch: 70, yaw: 75, roll: 10 },
  hand_l: { pitch: 20, yaw: 10 },
  cape: { pitch: -3 },
};

const SLASH_WINDUP: PoseInput = {
  torso: { yaw: -20, pitch: -8, roll: -6 },
  root: { offset: [0, -0.03, 0] },
  leg_r: { offset: [-0.11, 0, 0] },
  leg_l: { offset: [0.11, 0, 0] },
  hand_r: { pitch: -75, yaw: -45, roll: -25 },
  hand_l: { pitch: 40, yaw: -10 },
  cape: { pitch: 10 },
};
const SLASH_STRIKE: PoseInput = {
  torso: { yaw: 25, pitch: 10, roll: 6 },
  root: { offset: [0, -0.06, 0] },
  leg_r: { offset: [-0.05, 0, 0] },
  leg_l: { offset: [0.2, 0, 0] },
  hand_r: { pitch: 40, yaw: 70, roll: 20 },
  hand_l: { pitch: 10, yaw: 15 },
  cape: { pitch: -8 },
};
const SLASH_FOLLOW: PoseInput = {
  torso: { yaw: 12, pitch: 5, roll: 3 },
  root: { offset: [0, -0.03, 0] },
  leg_r: { offset: [-0.08, 0, 0] },
  leg_l: { offset: [0.14, 0, 0] },
  hand_r: { pitch: 60, yaw: 85, roll: 12 },
  hand_l: { pitch: 20, yaw: 10 },
  cape: { pitch: -4 },
};

function idlePose(pitch: number, capePitch: number): BakePose {
  return fullPose({ ...REST, torso: { pitch }, cape: { pitch: capePitch } });
}

function walkPose(rootY: number, legRX: number, legLX: number, capePitch: number): BakePose {
  return fullPose({
    ...REST,
    torso: { pitch: 3 },
    root: { offset: [0, rootY, 0] },
    leg_r: { offset: [legRX, 0, 0] },
    leg_l: { offset: [legLX, 0, 0] },
    cape: { pitch: capePitch },
  });
}

function rollPose(pitch: number, rootY: number, capePitch: number): BakePose {
  return fullPose({
    ...REST,
    torso: { pitch },
    root: { offset: [0, rootY, 0] },
    hand_r: { pitch: 20 },
    hand_l: { pitch: 20 },
    cape: { pitch: capePitch },
  });
}

function dashPose(rootY: number, legRX: number, legLX: number, handRPitch: number, handRYaw: number, handLPitch: number, capePitch: number): BakePose {
  return fullPose({
    ...REST,
    torso: { pitch: 25 },
    root: { offset: [0, rootY, 0] },
    leg_r: { offset: [legRX, 0, 0] },
    leg_l: { offset: [legLX, 0, 0] },
    hand_r: { pitch: handRPitch, yaw: handRYaw },
    hand_l: { pitch: handLPitch },
    cape: { pitch: capePitch },
  });
}

export const POSE_LIBRARY: Readonly<Record<BakeActionId, readonly BakePose[]>> = Object.freeze({
  idle: Object.freeze([idlePose(0, 0), idlePose(0, 0), idlePose(2, 1), idlePose(0, 0)]),
  walk: Object.freeze([
    walkPose(-0.01, -0.14, 0.04, -4),
    walkPose(0, -0.09, 0.09, 0),
    walkPose(-0.01, 0.04, -0.14, -4),
    walkPose(0, -0.09, 0.09, 0),
  ]),
  attack: Object.freeze([
    fullPose(REST),
    fullPose(ATTACK_WINDUP),
    fullPose(ATTACK_STRIKE),
    fullPose(ATTACK_FOLLOW),
    fullPose(REST),
  ]),
  slash: Object.freeze([
    fullPose(REST),
    fullPose(SLASH_WINDUP),
    fullPose(SLASH_STRIKE),
    fullPose(SLASH_FOLLOW),
    fullPose(REST),
  ]),
  roll: Object.freeze([
    rollPose(0, 0, 6),
    rollPose(40, -0.08, 12),
    rollPose(80, -0.15, 18),
    rollPose(40, -0.08, 12),
    rollPose(0, 0, 6),
  ]),
  dash: Object.freeze([
    dashPose(0, -0.09, 0.09, 45, 0, 30, 0),
    dashPose(-0.05, -0.16, 0.16, 70, 20, 10, -10),
    dashPose(-0.05, -0.16, 0.16, 70, 20, 10, -10),
  ]),
});

export function posesFor(action: BakeActionId, frameCount: number): readonly BakePose[] {
  if (!Object.prototype.hasOwnProperty.call(POSE_LIBRARY, action)) {
    throw new BakeryError('BAKE_ACTION_UNKNOWN', `action "${String(action)}" is unknown`, { action });
  }
  if (!Number.isInteger(frameCount) || frameCount < 1) {
    throw new BakeryError('BAKE_INPUT_INVALID', 'frameCount must be a positive integer', { frameCount });
  }
  const phases = POSE_LIBRARY[action];
  let base: readonly BakePose[] = phases;
  if ((action === 'attack' || action === 'slash') && frameCount >= 6) {
    base = [...phases.slice(0, 3), phases[2], ...phases.slice(3)];
  }
  const result: BakePose[] = [];
  for (let index = 0; index < frameCount; index += 1) {
    result.push(index < base.length ? base[index] : base[base.length - 1]);
  }
  return Object.freeze(result);
}
