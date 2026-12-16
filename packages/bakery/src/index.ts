export {
  BAKE_ACTIONS,
  BakeryError,
  FACE_DETAIL,
  SHADE_BANDS,
  TIER_DETAIL,
  TIER_PROJECTION,
  YAW,
  validateBakeSpec,
} from './spec.ts';
export type {
  BakeActionId,
  BakeJoint,
  BakeJointTransform,
  BakePose,
  BakeResult,
  BakeRigSpec,
  BakeShape,
  BakeryErrorCode,
  CelReport,
  FaceDetailMinimum,
} from './spec.ts';
export { JOINT_HIERARCHY, POSE_LIBRARY, posesFor } from './pose.ts';
export { bakeCharacter, bakeToBundle, headBoundsForFrame } from './bake.ts';
export {
  ARC_TABLE,
  MOTION_INPUT_INVALID,
  composeProceduralMotion,
  slashArc,
} from './motion.ts';
export type { MotionArc, MotionPatch, MotionSpec } from './motion.ts';
export {
  assertVoxProjectionCorrespondence,
  bakeWorkspaceFiles,
  projectVoxels,
  voxRepresentationKey,
} from './vox-3d.ts';
export type { Vox3DCell, Vox3DPayload, Vox3DRepresentation } from './vox-3d.ts';
export type { DetailDensityReport } from '@pxs-gen/craft';
