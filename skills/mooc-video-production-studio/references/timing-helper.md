# 时间规划脚本

`scripts/plan_course.py` 使用 Python 3 标准库。`--verify-audio` 另外需要可执行的 FFmpeg。脚本只读取输入并写出规划文件，不改原视频，不渲染成片。

每个时间先用 Decimal 的 ROUND_HALF_UP 量化到帧。不要混用 Python 的半偶数舍入与 JavaScript 的 Math.round，否则半帧边界会差一帧，也会影响长停顿阈值。新计划以自身帧表为准，不追求复现旧工程混合舍入造成的一帧误差。

## 只剪换页停顿

准备 `change-frames.json`，坐标必须是当前 fps 下的人物原片帧：

```json
{"changeFrames": [625, 1128, 1512]}
```

也接受整数列表，或 `{"steps":[{"sourceFrame":625}, ...]}`（可直接读取已确认 PPT 锚点的 plan.json）。只传本次要识别的换页/步骤切换，不能未经检查混入正文时间或成片时间。

```powershell
python <技能目录>/scripts/plan_course.py --srt <原片字幕.srt> --out <当前课程工作目录>/timing --fps 25 --intro-frames 406 --outro-frames 406 --pause-scope changes --change-frames <change-frames.json> --voice <人物原片.mp4> --verify-audio --opening source
```

路径含空格时用 PowerShell 的单引号包住完整路径。`--intro-frames/--outro-frames` 使用实际规范化后长度，上例 406 只是旧课案例。不要为了套命令给新片头强行截成旧课长度。

## 压缩所有授权的较长字幕间停顿

改用 `--pause-scope all`，不需要换页锚点。只有用户要求这一范围时才使用。`none` 保留所有内部停顿，只规划字幕与气口。

主要参数：

| 参数 | 默认 | 作用 |
|---|---|---|
| `--fps` | 25 | 整数序列帧率，按新课程实际要求修改 |
| `--keep-pause` | 0.32 | 选中长停顿保留秒数，按 fps 量化 |
| `--min-gap` | 0.48 | 长停顿候选最短秒数，需大于保留值 |
| `--breath` | 1 | 正文首尾分别保留的秒数 |
| `--opening` | freeze | 首句前使用静音定格；source 使用可检查的原片静音，不足时前补定格 |
| `--change-window` | 0.36 | 换页锚点与字幕空隙匹配的边界容差秒数 |
| `--source-offset-seconds` | 0 | SRT 时间加此偏移后才是原片时间；例如成片 SRT 去片头时用负值 |
| `--quiet-db` | -45 | 候选删除区间 RMS dBFS 上限，需结合实际原声核对 |

声音检查取两个声道中较高的 RMS，避免先混为单声道造成反相信号抵消。低电平也不是语义证明；底噪高、字幕不准或仍有可听说话的剪口应人工检查并保留。

## 输出与验收

- `time-remap.json`：`cuts`、被保留的 `rejectedCuts`、`keeps`、字幕源/正文/成片坐标、气口及总帧数。`draft_unchecked_audio` 只表示草案；`needs_review` 表示有声候选保留且仍需核对；`audio_checked` 只证明候选经过音量检查，不代表整条视频已经完成验收。
- `retimed.srt`：已经加片头、剪掉授权停顿并保留气口后的字幕。不得再重复加片头偏移。
- `pause-edits.csv`：原停顿、保留时间、删除时间、成片剪口和相邻文字。

`bodyPrefixFrames` 是正文开头用定格补足的部分；`keeps` 覆盖可用原片区间；`closing` 总是独立静音定格。源帧映射到正文时必须把前缀计入，再加片头得到成片帧。

修改脚本后可运行 `python <技能目录>/scripts/test_plan_course.py`，检查字幕完整性、换页范围、气口、拒绝有声剪口和 SRT 往返。还应对当前课程生成计划并核对实际素材，不能只跑合成样例。

脚本拒绝重叠/乱序、空内容、负时间或量化后无长度字幕，避免猜测修复后切错。结尾气口固定规划为最后有效帧的静音定格，不向字幕外继续取可能含说话的原片。

## 输出与状态

- `time-remap.json`：`cuts/keeps`、三个时间域的字幕、前后气口、总帧数和声音检查状态。
- `retimed.srt`：已加片头的成片时间字幕，文字内容及每句讲解帧数保持一致，不含气口标签。
- `pause-edits.csv`：原停顿范围、删除量及成片剪口，方便回看。

`draft_unchecked_audio` 表示只做时间规划，不能据此声称已确认没剪到声音。`audio_checked` 表示候选剪口和使用的原片开头气口通过音量检查，仍需看/听剪口，不能把低音量一律等同于无语音。`needs_review` 表示有候选包含超过阈值的声音：这些区间会保留并写入 `rejectedCuts`，其余安静候选才进入 `cuts`。原片开场气口有声时脚本拒绝该模式，检查后改用 `--opening freeze` 即可继续规划。

`bodyPrefixFrames` 是正文前补的合成定格；`keeps` 从该帧开始接原片。结尾 `closing` 另有指定的定格源帧。构建所有机位和音轨时需实现这些气口，不能只加字幕偏移。任意原片锚点用主技能所列时间映射公式转换；裁切后不足容纳动画的步骤需重新安排。
