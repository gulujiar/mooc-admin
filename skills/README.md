# 技能（skills/）

三个技能，按 DSH 的技能格式（`SKILL.md` + `agents/` + `references/` + `scripts/`）放在
`%USERPROFILE%\.agents\skills\<技能名>\` 下即可被识别。

```cmd
mklink /J "%USERPROFILE%\.agents\skills\srt-from-audio-script" <本目录>\srt-from-audio-script
mklink /J "%USERPROFILE%\.agents\skills\mooc-video-production-studio" <本目录>\mooc-video-production-studio
mklink /J "%USERPROFILE%\.agents\skills\digital-human-tts-normalize" <本目录>\digital-human-tts-normalize
```

---

## digital-human-tts-normalize —— 源文稿 → 数字人讲稿（TTS 特调稿）

把中文源文稿改写成能直接送进 TTS 的口播稿：删标题/PPT 与屏显标记/页码页脚，
数字、范围、公式、国标号、单位、缩写按语境改读法，破折号与叙述冒号改中文逗号、补句末句号。

```
python -X utf8 scripts/audit_docx.py "待检查的文件或目录"   # 扫残留阿拉伯数字/上下标/版面标记
```

领域细则在 `references/`：`statistics.md`（统计与试验设计）、`network.md`（协议端口地址）、
`environmental.md`（单位、环保缩写、化学式）。产物命名：原名 + `_数字人.docx`。

**只喂 TTS**：慕课管理的「文稿」字段仍填源文稿，SRT 文字也取自源文稿。

---

## srt-from-audio-script —— 音频 + 讲稿 → SRT

完整技能。核心是 `scripts/srtkit.py`：

```bash
python srtkit.py build  --wav 讲.wav --script 字幕行.txt --out 讲.srt --chunks 缓存.json --model-dir <ASR模型>
python srtkit.py verify --wav 讲.wav --script 字幕行.txt --srt 讲.srt
python srtkit.py retime --srt 讲.srt --shift 0.5
python srtkit.py batch  --dir <一组 wav+txt 的目录>
```

依赖：`sherpa-onnx`（含中文 paraformer 模型）、`numpy`、`soundfile`。
细则见技能内 `SKILL.md` 与 `references/`。

---

## mooc-video-production-studio —— 三机位慕课剪辑（**不含剪辑台程序**）

这个目录**只保留技能本体和 PR 工程读写实现**，不带网页版剪辑台（原技能里的
`assets/mooc-studio/`，约 80 MB，包含前端产物与源码）。

| 保留 | 作用 |
|---|---|
| `SKILL.md` | 剪法规则：三机位互斥、PPT 动画节奏、停顿气口、字幕对齐、交付清单 |
| `references/workflow.md` | 读现有 XML/prproj 的规则（轨道、clip、enabled、源入出、音轨） |
| `references/gpu-and-export.md` | Premiere XML（FCP7 / XMEML v5）限制、PR 原生工程导出说明 |
| `references/timing-helper.md` | 时间轴换算（fps/帧号/时间码、TICKS） |
| `references/local-mooc-studio.md` | 剪辑台项目结构（`.mooc.json`、图层、媒体引用）—— 读懂旧项目的参照 |
| `scripts/plan_course.py` | 由 SRT 规划「保留字幕」的连剪方案（不动媒体、不渲染，输出计划/CSV） |
| `pr/native-premiere.ts` | **PR 原生工程读写**：解 `.prproj`（gzip → XML），按同课程模板写回（gzip） |
| `pr/export-native-premiere.mjs` | 命令行入口：`xmeml + 模板.prproj → 新.prproj` |

### 用 PR 读写需要装什么

```bash
npm i fflate jsdom tsx
npx tsx pr/export-native-premiere.mjs <时间线.xml> <同课程模板.prproj> <新工程.prproj>
```

`pr/native-premiere.ts` 只依赖 `fflate`（解压/压缩 PR 的私有容器），
`export-native-premiere.mjs` 额外需要 `jsdom` 来解析 XMEML。

### 为什么没有剪辑台

剪辑台是浏览器应用（`assets/mooc-studio/`），负责预览、分镜编辑、导出 MP4。
它体积大且与技能规则耦合弱；要完整使用请单独部署那个目录，或在技能包里恢复 `assets/`。
本仓库只保证：**没有剪辑台，也能读 PR 工程、也能生成 PR 工程**。

### 去掉了什么

- `assets/mooc-studio/`（前端产物 + 源码 + 示例素材，约 80 MB）
- `scripts/setup_studio.py`（部署剪辑台的脚本，没有 assets 就没意义）

---

## 许可

技能内容按原技能包许可使用；本仓库打包部分见根目录 `LICENSE`。
