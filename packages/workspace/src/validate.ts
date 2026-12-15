import { RENDER_STYLES, validateBundle, validateCapabilities } from '@pxs-gen/protocol';
import type { CharacterBundle, Issue, Pxs2DRepresentation } from '@pxs-gen/protocol';

export interface WorkspaceIssue extends Issue {
  row?: number;
  col?: number;
  symbol?: string;
  variant?: string;
  details?: unknown;
}

export interface WorkspaceValidation {
  ok: boolean;
  issues: WorkspaceIssue[];
}

interface GridInfo {
  grid: string[];
  path: string;
  variant?: string;
}

function isStringGrid(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((row) => typeof row === 'string');
}

function gridsOf(bundle: CharacterBundle): GridInfo[] {
  const grids: GridInfo[] = [];
  for (const [partId, part] of Object.entries(bundle.parts)) {
    const representation = part?.representations?.['pxs-2d'] as Pxs2DRepresentation | undefined;
    if (!representation) continue;
    const base = `parts.${partId}.representations["pxs-2d"]`;
    if (isStringGrid(representation.grid)) grids.push({ grid: representation.grid, path: `${base}.grid` });
    for (const [variant, payload] of Object.entries(representation.variants ?? {})) {
      if (isStringGrid(payload?.grid)) grids.push({ grid: payload.grid, path: `${base}.variants.${variant}.grid`, variant });
    }
  }
  return grids;
}

function firstMismatchedRow(grid: string[]): number | undefined {
  const width = grid[0]?.length ?? 0;
  return grid.findIndex((row) => row.length !== width);
}

function occupiedCells(grid: string[], anchor: [number, number]): Set<string> {
  const cells = new Set<string>();
  for (let row = 0; row < grid.length; row += 1) {
    for (let col = 0; col < grid[row].length; col += 1) {
      const symbol = grid[row][col];
      if (symbol === '.' || symbol === ' ') continue;
      cells.add(`${String(col - anchor[0])},${String(row - anchor[1])}`);
    }
  }
  return cells;
}

function usedSymbols(grid: string[]): Set<string> {
  return new Set([...grid.join('')].filter((symbol) => symbol !== '.' && symbol !== ' '));
}

function poseDrift(bundle: CharacterBundle): WorkspaceIssue[] {
  const issues: WorkspaceIssue[] = [];
  for (const [partId, part] of Object.entries(bundle.parts)) {
    const representation = part?.representations?.['pxs-2d'] as Pxs2DRepresentation | undefined;
    if (!representation || !isStringGrid(representation.grid)) continue;
    const baseGrid = representation.grid;
    const baseAnchor: [number, number] = representation.anchor ?? [0, 0];
    const baseOccupied = occupiedCells(baseGrid, baseAnchor);
    const baseSymbols = usedSymbols(baseGrid);
    for (const [variant, payload] of Object.entries(representation.variants ?? {})) {
      if (!isStringGrid(payload?.grid)) continue;
      const path = `parts.${partId}.representations["pxs-2d"].variants.${variant}.grid`;
      const variantAnchor = payload.anchor ?? baseAnchor;
      const add = (details: unknown, message: string): void => {
        issues.push({ code: 'POSE_DRIFT', severity: 'warning', path, message, variant, details });
      };
      if (payload.grid.length !== baseGrid.length || (payload.grid[0]?.length ?? 0) !== (baseGrid[0]?.length ?? 0)) {
        add(
          { kind: 'size', base: { rows: baseGrid.length, cols: baseGrid[0]?.length ?? 0 }, variant: { rows: payload.grid.length, cols: payload.grid[0]?.length ?? 0 } },
          `variant "${variant}" changes grid size`,
        );
      }
      if (variantAnchor[0] !== baseAnchor[0] || variantAnchor[1] !== baseAnchor[1]) {
        add({ kind: 'anchor', base: baseAnchor, variant: variantAnchor }, `variant "${variant}" changes the effective anchor`);
      }
      const variantOccupied = occupiedCells(payload.grid, variantAnchor);
      const intersection = [...variantOccupied].filter((cell) => baseOccupied.has(cell)).length;
      const union = new Set([...baseOccupied, ...variantOccupied]).size;
      const overlap = union === 0 ? 1 : intersection / union;
      if (overlap < 0.5) {
        add({ kind: 'bbox', base: baseOccupied.size, variant: variantOccupied.size, overlap }, `variant "${variant}" has low occupied-cell overlap`);
      }
      const variantSymbols = usedSymbols(payload.grid);
      const introduced = [...variantSymbols].filter((symbol) => !baseSymbols.has(symbol));
      if (introduced.length > 0) {
        add({ kind: 'palette', base: [...baseSymbols], variant: [...variantSymbols] }, `variant "${variant}" introduces symbols absent from the base grid`);
      }
    }
  }
  return issues;
}

export function validateWorkspaceBundle(bundle: CharacterBundle, options: { strict?: boolean } = {}): WorkspaceValidation {
  const mode = options.strict === true ? 'strict' : 'lenient';
  const shading = bundle.palette.extensions?.['pxs.shading2d'] as { defaultOutlineStyle?: string } | undefined;
  const style = RENDER_STYLES.find((entry) => entry.id === (shading?.defaultOutlineStyle ?? 'classic_ink')) ?? RENDER_STYLES[0];
  const issues: WorkspaceIssue[] = [
    ...validateBundle(bundle, mode).issues,
    ...validateCapabilities(bundle, 'pxs-2d', style, mode).issues,
  ];

  for (const issue of issues) {
    if (issue.code !== 'GRID_RECT' || !issue.path.endsWith('.grid')) continue;
    const match = /^parts\.(.+)\.representations(?:\["pxs-2d"\]|\.pxs-2d)(?:\.variants\.(.+))?\.grid$/.exec(issue.path);
    const representation = match ? bundle.parts[match[1]]?.representations?.['pxs-2d'] as Pxs2DRepresentation | undefined : undefined;
    const grid = match?.[2] ? representation?.variants?.[match[2]]?.grid : representation?.grid;
    if (!isStringGrid(grid)) continue;
    const row = firstMismatchedRow(grid);
    if (row === undefined || row < 0) continue;
    issue.code = 'RAGGED_ROW';
    issue.path = `${issue.path}[${String(row)}]`;
    issue.message = `grid row ${String(row)} has length ${grid[row].length}; expected ${grid[0].length}`;
    issue.row = row;
  }

  for (const info of gridsOf(bundle)) {
    const partId = /^parts\.(.+)\.representations/.exec(info.path)?.[1];
    const representation = partId ? bundle.parts[partId]?.representations?.['pxs-2d'] as Pxs2DRepresentation | undefined : undefined;
    for (let row = 0; row < info.grid.length; row += 1) {
      const line = info.grid[row];
      if (typeof line !== 'string') continue;
      for (let col = 0; col < line.length; col += 1) {
        const symbol = line[col];
        if (symbol === '.' || symbol === ' ' || representation?.symbols?.[symbol]) continue;
        issues.push({
          code: 'UNKNOWN_SYMBOL',
          severity: 'error',
          path: `${info.path}[${String(row)}][${String(col)}]`,
          message: `grid symbol "${symbol}" is not declared`,
          row,
          col,
          symbol,
          ...(info.variant === undefined ? {} : { variant: info.variant }),
        });
      }
    }
  }

  issues.push(...poseDrift(bundle));
  return { ok: !issues.some((issue) => issue.severity === 'error'), issues };
}
