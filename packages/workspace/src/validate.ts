import { compileV2Character, type StructuralDiagnostic } from '@pxs-gen/pixel';
import { V2ValidationError, validateV2Bundle } from '@pxs-gen/protocol';
import type { V2Bundle, V2Issue, V2IssueCode } from '@pxs-gen/protocol';

export interface WorkspaceIssue extends Omit<V2Issue, 'code'> {
  code: V2IssueCode | StructuralDiagnostic['code'];
  actionId?: string;
  frameIndex?: number;
}

export interface WorkspaceValidation {
  ok: boolean;
  issues: WorkspaceIssue[];
}

export interface WorkspaceValidationOptions {
  strict?: boolean;
}

function copyIssues(issues: readonly V2Issue[]): WorkspaceIssue[] {
  return issues.map((issue) => ({ ...issue }));
}

export function validateWorkspaceBundle(
  bundle: V2Bundle,
  options: WorkspaceValidationOptions = {},
): WorkspaceValidation {
  const shape = validateV2Bundle(bundle);
  if (!shape.ok || options.strict !== true) {
    return { ok: shape.ok, issues: copyIssues(shape.issues) };
  }
  try {
    const character = compileV2Character(bundle);
    const unique = new Map<string, WorkspaceIssue>();
    for (const diagnostic of character.diagnostics) {
      if (diagnostic.severity !== 'error') continue;
      const issue: WorkspaceIssue = {
        code: diagnostic.code,
        severity: diagnostic.severity,
        path: diagnostic.path,
        message: `${diagnostic.code} at ${diagnostic.actionId}[${String(diagnostic.frameIndex)}]`,
        actionId: diagnostic.actionId,
        frameIndex: diagnostic.frameIndex,
      };
      const key = `${issue.path}\u0000${issue.code}\u0000${issue.message}`;
      if (!unique.has(key)) unique.set(key, issue);
    }
    const issues = [...unique.values()].sort((left, right) =>
      left.path < right.path ? -1 : left.path > right.path ? 1
        : left.code < right.code ? -1 : left.code > right.code ? 1
          : left.message < right.message ? -1 : left.message > right.message ? 1 : 0);
    return { ok: issues.length === 0, issues };
  } catch (error) {
    if (error instanceof V2ValidationError) {
      return { ok: false, issues: copyIssues(error.issues) };
    }
    throw error;
  }
}
