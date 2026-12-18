# pxs-gen

<p align="center">
  <strong>简体中文</strong> | <a href="./README.md">English</a>
</p>

纯像素 64×64 角色协议（`pxs-gen/2.0`）、确定性编译器、播放运行时、Canvas 2D 渲染器、CLI、导出管线与静态 Viewer。

## 包结构

| 包 | 职责 |
| :--- | :--- |
| `@pxs-gen/protocol` | 固定 64×64 `pxs-gen/2.0` 角色包协议、28 动作库、校验与确定性回退。 |
| `@pxs-gen/pixel` | 确定性编译器、合成器、色阶、描边与诊断。 |
| `@pxs-gen/runtime` | 确定性播放运行时（`createV2Playback`）。 |
| `@pxs-gen/render-canvas2d` | 零依赖 Canvas 2D 渲染器、控制器与自定义元素。 |
| `@pxs-gen/workspace` | 工作区存储、PNG/GIF/ZIP 编解码、构建产物与导出格式。 |
| `@pxs-gen/viewer` | 回环静态 Viewer 服务与浏览器资源。 |
| `@pxs-gen/cli` | CLI：`init`、`validate`、`render`、`build`、`simulate`、`preview`、`export`。 |

发布产物：`pxs-gen`（核心子路径）与 `@pxs-gen/cli`（CLI 与 Viewer）。

## 快速开始

需要 Node.js `>=22.18.0`。

```bash
npm install
npm run typecheck
npm run build
npm test
```

初始化工作区并导出：

```bash
pxs-gen init ./hero --template humanoid-64
pxs-gen validate ./hero --strict
pxs-gen export ./hero --out ./hero-export --formats png,gif,aseprite,texturepacker,godot,manifest
```

- `pxs-gen render <dir> --action <id> --frame <n> --out <file>`：写出 4 倍单帧 PNG 并打印 `pxs-gen/spatial-manifest/2.0`。
- `pxs-gen build <dir> --out <dir>`：写出规范源文件与 `pxs-gen/build/2.0` 产物。
- `pxs-gen simulate --workspace <dir> --ticks <n>`：输出确定性播放采样。
- `pxs-gen preview [--port <n>] [--dist <dir>]`：在 `127.0.0.1` 提供静态 Viewer。
- `pxs-gen export <dir|bundle.json> --out <dir>`：写出 PNG 精灵表、GIF、逐帧序列、Aseprite/TexturePacker/Godot 元数据、manifest 与可选 ZIP。

## 库用法

```ts
import { readFile } from 'node:fs/promises';
import { validateV2Bundle, type V2Bundle } from 'pxs-gen/protocol';
import { compileV2Character } from 'pxs-gen/pixel';
import { createV2Playback } from 'pxs-gen/runtime';

const bundle = JSON.parse(await readFile('./character.json', 'utf8')) as V2Bundle;
const validation = validateV2Bundle(bundle);
if (!validation.ok) throw new Error(validation.issues.map((issue) => issue.path).join(', '));

const character = compileV2Character(bundle);
const runtime = createV2Playback(character);
runtime.play('idle');
const sample = runtime.step(16);
```

## 导出格式

`png`、`gif`、`frames`、`aseprite`、`texturepacker`、`godot`、`manifest`、`zip`。默认格式包含除 `zip` 外的全部格式。

## 发布管线

- `npm run build:packages`：在 `dist-packages/cli` 暂存 `@pxs-gen/cli` 的编译产物与 Viewer 资源。
- `npm run release:publish`：按锁步顺序通过 npm OIDC Trusted Publishing 发布 `pxs-gen` 与 `@pxs-gen/cli`；`npm run release:bootstrap` 用于首次本地发布。
- `.github/workflows/release-cut.yml` 基于 `cliff.toml` / `CHANGELOG.md` 生成发布 PR 与变更日志；`.github/workflows/release-publish.yml` 发布两个 npm 包并创建 GitHub Release。
- `node scripts/release-version.ts --bump patch --json` 只读计算下一个锁步版本（追加 `--apply` 才会写回文件）。

## 开发说明

- 构建输出位于 `dist/`；Viewer 资源暂存到 `packages/viewer/dist/`。
- CI 运行 `npm run typecheck`、`npm run build` 与 `npm test`。
- 内置技能基座 `skills/nb3-pixel-character-craft` 以 git submodule 方式跟踪；可通过 `git clone --recurse-submodules` 或 `git submodule update --init --recursive` 拉取。核心包与 CLI 的构建和运行不依赖该 submodule 检出。
- 开源协议：双许可 —— 代码、工具、Viewer 与文档采用 MIT；原始美术资产、人偶（mannequins）与示例精灵采用 CC0 1.0 Universal。详见 [LICENSE](./LICENSE)。
