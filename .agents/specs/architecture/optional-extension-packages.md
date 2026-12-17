# Architecture: optional extension packages (historical 1.0 record)

The optional ecosystem workspaces described by the previous-generation specifications were removed in the `pxs-gen/2.0` core convergence. They are not shipped, not published, and not importable; the core package graph stays at exactly four subpaths.

Current shipped topology:

- Three public packages (`pxs-gen`, `@pxs-gen/cli`, `@pxs-gen/mcp`) and six private internal modules; see [docs/releasing.md](../../../docs/releasing.md).
- Core exports remain `pxs-gen/{protocol,pixel,runtime,render-canvas2d}`; workspace/CLI/MCP boundaries are described in [character-workspace-and-tools.md](character-workspace-and-tools.md).

This page is retained only as a historical pointer; the full documentation refresh is deferred.
