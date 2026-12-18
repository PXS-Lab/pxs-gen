import { createHash } from 'node:crypto';

export type WorkspaceErrorCode =
  | 'WORKSPACE_INVALID'
  | 'STALE_REVISION'
  | 'PNG_INVALID'
  | 'PREVIEW_INVALID'
  | 'VALIDATION_FAILED'
  | 'TEMPLATE_UNKNOWN'
  | 'GIF_PALETTE_EXCEEDED'
  | 'EXTENSION_INVALID'
  | 'ACTION_UNKNOWN'
  | 'EXPORT_OUT_NOT_EMPTY'
  | 'ZIP_TOO_LARGE';

export class WorkspaceError extends Error {
  readonly code: WorkspaceErrorCode;
  readonly details?: unknown;

  constructor(code: WorkspaceErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'WorkspaceError';
    this.code = code;
    this.details = details;
  }
}

export function sha256(content: string | Uint8Array): string {
  return createHash('sha256').update(content).digest('hex');
}
