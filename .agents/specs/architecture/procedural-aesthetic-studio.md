# Architecture: procedural aesthetic studio (historical 1.0 record)

The previous-generation multi-tier aesthetic studio — layered 48/72/128/256 templates, craft metrics, adaptive concept import, structural under-drawing generation, procedural motion/VFX and `.aseprite` round-trip — was removed in the `pxs-gen/2.0` core convergence. Its packages, templates, example workspaces and showcase assets are no longer shipped and are not valid entry points.

Current authoring surface:

- One fixed 64×64 base (`humanoid-64`) with the `1.0.0` preset action library; see [character-protocol.md](character-protocol.md) and [character-bank.md](character-bank.md).
- One built-in template `starter-humanoid` (`fixtures/starter-humanoid/character.json`) initialized with `pxs-gen init --template starter-humanoid <dir>`; see [skill-and-starter-pack.md](skill-and-starter-pack.md).
- Preview and build through `pxs-gen render --mode single|inspect` and `pxs-gen build`; see [character-workspace-and-tools.md](character-workspace-and-tools.md).

This page is retained only as a historical pointer; the full documentation refresh is deferred.
