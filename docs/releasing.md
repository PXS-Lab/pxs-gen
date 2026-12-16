# Releasing & npm Trusted Publishing (OIDC)

`pxs-gen` publishes **6 lockstep-versioned public packages** from one monorepo while keeping **9 internal workspace modules** private and out of the public npm registry.

---

## 1. Public vs. Internal Package Matrix

### Public npm Packages (6)

| Package | Audience | Purpose | Install / Invocation |
| :--- | :--- | :--- | :--- |
| `pxs-gen` | App & game developers | Zero-dependency ESM + `.d.ts` core (`./protocol`, `./pixel`, `./runtime`, `./render-canvas2d`) | `npm install pxs-gen` |
| `@pxs-gen/cli` | Creators, agents, CI | CLI studio (`pxs-gen` binary), bundled archetype templates, and local browser previewer | `npx -y @pxs-gen/cli` / `npm install -g @pxs-gen/cli` |
| `@pxs-gen/mcp` | AI coding agents | Lightweight `stdio` MCP server (`pxs-gen-mcp` binary) exposing 18 character tools | `npx -y @pxs-gen/mcp` |
| `@pxs-gen/voxel` | Three.js / voxel users | MagicaVoxel `.vox` importer and Three.js voxel scene adapter (`three` peer dep) | `npm install pxs-gen @pxs-gen/voxel three` |
| `@pxs-gen/render-pixi` | PixiJS games | PixiJS v8 character adapter (`pixi.js` optional peer dep) | `npm install pxs-gen @pxs-gen/render-pixi pixi.js` |
| `@pxs-gen/matter` | Gameplay extension authors | Optional `pxs.matter` schema validator and deterministic runtime plugin | `npm install pxs-gen @pxs-gen/matter` |

### Internal Workspace Modules (9, Private)

These remain `"private": true` in `packages/*` and are compiled directly into the public distributions above—never published separately:

- **Compiled into `pxs-gen`**: `@pxs-gen/protocol`, `@pxs-gen/pixel`, `@pxs-gen/runtime`, `@pxs-gen/render-canvas2d`
- **Compiled into `@pxs-gen/cli` / `@pxs-gen/mcp`**: `@pxs-gen/craft`, `@pxs-gen/bakery`, `@pxs-gen/workspace`, `@pxs-gen/viewer` (CLI only)
- **Test fixture only**: `@pxs-gen/voxel-fixture`

---

## 2. One-Time Bootstrap & npm OIDC Configuration

npm Trusted Publishers (OIDC) can only be configured on packages that already exist in the npm registry. Before running automated GitHub Actions releases, perform a single local bootstrap release under the prerelease `next` tag, then bind OIDC for each of the 6 packages.

### Step A — Create the `@pxs-gen` npm Organization (if needed)

1. Log in to [npmjs.com](https://www.npmjs.com/) and create an organization named `pxs-gen` (free tier supports unlimited public scoped packages).
2. Ensure your npm user has publish permissions for both the unscoped `pxs-gen` package and the `@pxs-gen` org.

### Step B — Run the One-Time Local Bootstrap Publish

From the repository root on `main`:

```bash
npm login
npm ci
npm run typecheck
npm run build
npm run build:packages
npm run verify:package
npm run verify:release-packages
npm run release:bootstrap
```

`npm run release:bootstrap` publishes the initial prerelease snapshot from `package.json` across all 6 packages under the `next` dist-tag (`--access public --tag next`), leaving `latest` clean for the first automated OIDC release.

### Step C — Configure Trusted Publisher (OIDC) on npmjs.com

For **each** of the 6 packages:

- `https://www.npmjs.com/package/pxs-gen/settings`
- `https://www.npmjs.com/package/@pxs-gen/cli/settings`
- `https://www.npmjs.com/package/@pxs-gen/mcp/settings`
- `https://www.npmjs.com/package/@pxs-gen/voxel/settings`
- `https://www.npmjs.com/package/@pxs-gen/render-pixi/settings`
- `https://www.npmjs.com/package/@pxs-gen/matter/settings`

Under **Trusted Publisher**, click **GitHub Actions** and enter:

| Field | Value |
| :--- | :--- |
| **Organization or user** | `PXS-Lab` |
| **Repository** | `pxs-gen` |
| **Workflow filename** | `release-publish.yml` |
| **Environment name** | *(leave blank)* |

Under **Publishing access**, select **Require two-factor authentication and disallow tokens (recommended)**. Do **not** store any `NPM_TOKEN` secret in GitHub Actions.

---

## 3. Automated Release Workflow (Cut → Review → Publish)

Every normal release follows a two-stage GitHub Actions flow:

### Stage 1 — Cut a Release PR (`.github/workflows/release-cut.yml`)

1. Open **Actions → Cut Release PR → Run workflow** on GitHub.
2. Choose `bump`:
   - `auto` (default): promotes an initial prerelease to stable or lets `git-cliff` derive the next version from Conventional Commits.
   - `patch` / `minor` / `major` / `prerelease`: explicit semver bump.
   - `version`: optional explicit override.
3. The workflow computes the version, updates root `package.json` and `package-lock.json`, updates `CHANGELOG.md` via `git-cliff` (`cliff.toml`), runs full package verification, and opens a PR on `release/v<version>` against `main`.

> **Note:** If branch protection on `main` prevents workflows triggered with `GITHUB_TOKEN` from triggering CI on the Release PR, configure a repository secret named `RELEASE_PR_TOKEN` with a fine-grained PAT (`Contents: Read & Write`, `Pull requests: Read & Write`) or re-trigger checks manually.

### Stage 2 — Merge PR to Publish (`.github/workflows/release-publish.yml`)

1. Review the Release PR (`CHANGELOG.md`, version bump, and CI status checks).
2. Merge the `release/v<version>` PR into `main`.
3. `release-publish.yml` runs automatically with `id-token: write`:
   - Verifies the merged branch matches the root `package.json` version.
   - Runs `typecheck`, `build`, `build:packages`, `verify:package`, and `verify:release-packages`.
   - Publishes all 6 packages in lockstep order (`pxs-gen` first, then the 5 `@pxs-gen/*` companions) via npm OIDC + automatic provenance (`--provenance`), automatically selecting `--tag latest` for stable versions and `--tag next` for prereleases. Already-published package versions are skipped idempotently.
   - Creates and pushes annotated tag `v<version>` and publishes the GitHub Release with notes extracted from `git-cliff`.

### Manual Recovery / Dry-Run

You can also run **Actions → Publish Release → Run workflow**:

- With `dry_run: true`: builds, verifies all 6 tarballs, and runs `npm publish --dry-run` without publishing or tagging.
- With `dry_run: false`: idempotently finishes publishing any remaining packages or creating the GitHub tag/release for the version currently on `main`.
