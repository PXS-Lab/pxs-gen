import { validateV2Bundle } from '@pxs-gen/protocol';
import type { V2Bundle, V2Issue } from '@pxs-gen/protocol';

export interface WorkspaceIssue extends V2Issue {}

export interface WorkspaceValidation {
  ok: boolean;
  issues: WorkspaceIssue[];
}

export function validateWorkspaceBundle(bundle: V2Bundle): WorkspaceValidation {
  const result = validateV2Bundle(bundle);
  return {
    ok: result.ok,
    issues: result.issues.map((issue) => ({ ...issue })),
  };
}
