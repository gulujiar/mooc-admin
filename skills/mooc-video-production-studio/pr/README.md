# PR 工程读写（不含剪辑台）

从剪辑台源码里抽出来的两个文件，只做一件事：**读 `.prproj`、按同课程模板写回 `.prproj`**。

| 文件 | 作用 |
|---|---|
| `native-premiere.ts` | 核心：`exportNativePremiere(xmeml, templateBytes, options)` —— 解开模板工程（gzip），按 XMEML 时间线改切镜/位置/源入出，再压回 `.prproj` |
| `export-native-premiere.mjs` | 命令行包装：读 XML + 模板工程，写新工程 |

## 用法

```bash
npm i fflate jsdom tsx
npx tsx export-native-premiere.mjs <时间线.xml> <同课程模板.prproj> <新工程.prproj>
```

也可以在自己的代码里直接调：

```ts
import { exportNativePremiere } from './native-premiere.ts';
const result = exportNativePremiere(xmemlText, templateBytes);
// result.bytes  → 新 .prproj 的字节
// result.report → 序列名、轨道数、替换了多少切镜
```

## 边界（很重要）

- 这是**同课程模板适配器**：要求模板与当前时间线是同一门课、相同尺寸/帧率/轨道数，
  且每条轨道已有对应素材原型。素材、构图、原生效果、媒体元数据沿用模板。
- 只覆盖：切镜启用状态、时间线位置、源入出点、序列标记。
- **不会**凭空造导入器元数据，也不会给新素材编 PR 私有结构。
- 不能替代 Ultra Key、遮罩、Lumetri 等 PR 专有效果 —— 那些仍需在 PR 里补。

README 之外的行为细节见 `references/gpu-and-export.md` 的「PR 原生工程导出」一节。
