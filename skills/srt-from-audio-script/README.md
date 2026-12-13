# srt-from-audio-script

一个 DSH 技能：**音频 → 逐块语音识别 → 与文稿逐字对齐 → SRT 字幕 → 校验 → 整体位移微调**。

时间轴来自音频，文字来自文稿。适用于「录音是对着文稿念的」场景（TTS 配音、演讲词、课程旁白）。

## 安装

把整个 `srt-from-audio-script` 目录放到 DSH 的用户技能目录：

```
%USERPROFILE%\.dsh\skills\srt-from-audio-script\
```

重启会话后，技能清单里会出现 `srt-from-audio-script`（显示名「语音转字幕」），也可以直接说「用文稿校验出 SRT」来触发。

## 一次性环境准备

```powershell
python scripts/setup_env.py --work-dir C:\work\srt
```

- 建 `<work-dir>\.venv-srt`，装 `sherpa-onnx / numpy / soundfile`
- 下载并解压 `sherpa-onnx-paraformer-zh-int8-2025-10-07`（约 240 MB）到 `<work-dir>\models`
- 输出 `PY` 与 `MODEL` 两个路径，后续命令都用它们

只依赖 Python 3.9+ 标准库；`ffmpeg` 需在 PATH 上（输入不是 16 kHz 单声道时用于转码）。

## 用法

```powershell
# 一步到底：音频 + 文稿 -> SRT
& $PY scripts\srtkit.py build --wav 6-3.wav --script 6-3.txt --out 6-3.srt --model-dir $MODEL

# 分步（想复用转录结果时）
& $PY scripts\srtkit.py transcribe --wav 6-3.wav --out chunks.json --model-dir $MODEL
& $PY scripts\srtkit.py align --script 6-3.txt --chunks chunks.json --out 6-3.srt

# 校验
& $PY scripts\srtkit.py verify --wav 6-3.wav --script 6-3.txt --srt 6-3.srt --model-dir $MODEL

# 只改时间轴（已交付的字幕再微调）
& $PY scripts\srtkit.py retime --srt 6-3.srt --start-shift -0.06 --end-shift -0.20

# 批量
& $PY scripts\srtkit.py batch --input-dir C:\work\pairs --output-dir C:\work\out --model-dir $MODEL
```

## 时间轴参数

负数 = 提前。

| 参数 | 含义 | 常用 |
|---|---|---|
| `--start-shift` | 字幕出现整体位移 | 提前 `-0.16`，延后 `+0.10` |
| `--end-shift` | 字幕消失整体位移 | 与起点独立 |
| `--floor-dur` | 位移后的最短显示时长 | `0.60` |
| `--min-dur` | 位移前的延展下限 | `0.70` |
| `--gap` | 相邻字幕最小间隔 | `0.06` |
| `--tail` / `--lead-gap` | 允许伸入后续停顿的长度 / 距下一条的余量 | `0.30` / `0.05` |

请求会叠加：先「往前 0.16 秒」，再「出现往后 0.1、消失提前 0.1」，等价于 `--start-shift -0.06 --end-shift -0.26`。详见 `references/timing-knobs.md`。

## 交付前必须过闸

- 文稿与转录的字符匹配率 ≥ 0.90（同音差异属正常，0.90–0.95 常见）
- `verify` 结构检查 0 问题：条数一致、文字一致、无重叠、时长与语速合理
- 逐条回读一致率多数 ≥ 0.80（低于此通常是同音误识，以文稿为准）
- 字幕起点落在真实语音起始（停顿）处

## 目录

```
srt-from-audio-script/
  SKILL.md                    技能说明（DSH 加载入口）
  agents/openai.yaml          显示名与默认提示词
  scripts/setup_env.py        建 venv、装依赖、下模型
  scripts/srtkit.py           transcribe / align / build / retime / verify / batch
  references/timing-knobs.md  位移算法、算例、批量用法
  references/troubleshooting.md 串词、同音、权限、解压等故障处理
```

## 常见坑（详见 troubleshooting）

1. **整段一次性识别会串词**：2 分钟音频单次解码出现乱序重复，必须按静音切块（本工具默认就是切块）。
2. **模型是川话微调版**（Paraformer-large-Chuan），普通话可用但同音字会错，所以文字一律取文稿。
3. **Python 可能写不进用户目录**：沙箱里 Python 写 `Documents` 被拒时，先写工作区再用 PowerShell `Copy-Item` 复制。
4. **`tar.exe` 不支持 .tar.bz2**：用 Python 的 `tarfile` 解压（setup 脚本已处理）。
5. **两端同时内缩会让短句过短**：`--floor-dur` 兜底，并输出 `note: cue N: kept ... minimum`，需向用户说明或改为并入相邻条。
