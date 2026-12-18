# Releasing & npm Trusted Publishing (OIDC)

`pxs-gen` publishes **3 lockstep-versioned public packages** from one monorepo while keeping **6 internal workspace modules** private and out of the public npm registry. The published packages are Pixel-only 64×64 `pxs-gen/2.0`; the accepted static Viewer ships as `@pxs-gen/cli` Viewer server + assets rather than a separate package.

---

## 1. Public vs. Internal Package Matrix

### Public npm Packages (3)

| Package | Audience | Purpose | Install / Invocation |
| :--- | :--- | :--- | :--- |
| `pxs-gen` | App & game developers | Zero-dependency ESM + `.d.ts` core (`./protocol`, `./pixel`, `./runtime`, `./render-canvas2d`) with `dist/protocol/src/v2-assets/**` provenance | `npm install pxs-gen` |
| `@pxs-gen/cli` | Creators, agents, CI | CLI workspace commands (`init`, `validate`, `render`, `build`, `checkpoint`, `undo`, `simulate`, `preview`, `export`, `guide`, `import`, `slice`), built-in `humanoid-64` template (staging the `starter-humanoid` bundle), and the static loopback browser Viewer server + assets (`preview`) | `npx -y @pxs-gen/cli` / `npm install -g @pxs-gen/cli` |
| `@pxs-gen/mcp` | AI coding agents | Lightweight `stdio` MCP server (`pxs-gen-mcp` binary) exposing eight character tools (`pxs_init`, `pxs_validate`, `pxs_render`, `pxs_build`, `pxs_checkpoint`, `pxs_undo`, `pxs_preview`, `pxs_export`) | `npx -y @pxs-gen/mcp` |

### Internal Workspace Modules (6, Private)

These remain `"private": true` in `packages/*` and are compiled directly into the public distributions above—never published separately:

- **Compiled into `pxs-gen`**: `@pxs-gen/protocol`, `@pxs-gen/pixel`, `@pxs-gen/runtime`, `@pxs-gen/render-canvas2d`
- **Compiled into `@pxs-gen/cli`**: `@pxs-gen/workspace`, `@pxs-gen/viewer` (static browser previewer: Viewer server + assets; the CLI stages `packages/viewer/dist` and the `humanoid-64` template under `templates/starter-humanoid/`)
- **Compiled into `@pxs-gen/mcp`**: `@pxs-gen/workspace`

---

## 2. One-Time Bootstrap & npm OIDC Configuration

npm Trusted Publishers (OIDC) can only be configured on packages that already exist in the npm registry. Before running automated GitHub Actions releases, perform a single local bootstrap release under the prerelease `next` tag, then bind OIDC for each of the 3 packages.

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
npm run test:examples
npm run release:bootstrap
```

`npm run release:bootstrap` publishes the initial prerelease snapshot from `package.json` across all 3 packages under the `next` dist-tag (`--access public --tag next`), leaving `latest` clean for the first automated OIDC release.

### Step C — Configure Trusted Publisher (OIDC) on npmjs.com

For **each** of the 3 packages:

- `https://www.npmjs.com/package/pxs-gen/settings`
- `https://www.npmjs.com/package/@pxs-gen/cli/settings`
- `https://www.npmjs.com/package/@pxs-gen/mcp/settings`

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
   - Publishes all 3 packages in lockstep order (`pxs-gen` first, then `@pxs-gen/cli` and `@pxs-gen/mcp`) via npm OIDC + automatic provenance (`--provenance`), automatically selecting `--tag latest` for stable versions and `--tag next` for prereleases. Already-published package versions are skipped idempotently.
   - Creates and pushes annotated tag `v<version>` and publishes the GitHub Release with notes extracted from `git-cliff`.

### Manual Recovery / Dry-Run

You can also run **Actions → Publish Release → Run workflow**:

- With `dry_run: true`: builds, verifies all 3 tarballs, and runs `npm publish --dry-run` without publishing or tagging.
- With `dry_run: false`: idempotently finishes publishing any remaining packages or creating the GitHub tag/release for the version currently on `main`.
