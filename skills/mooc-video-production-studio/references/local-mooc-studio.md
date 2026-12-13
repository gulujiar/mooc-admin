# 随包剪辑台部署与接入

## 运行现成程序

软件资源位于技能相对目录 `assets/mooc-studio`。它包含 `web` 预编译页面、无第三方运行依赖的 `server.mjs`、启停脚本、演示素材和 `source` 源码；不需要原来的 E 盘工程即可启动。

优先复制到当前工作区使用：

```powershell
python '<技能目录>/scripts/setup_studio.py' --destination '<工作区>/mooc-studio'
node '<工作区>/mooc-studio/launch-studio.mjs' --no-browser
```

需要 Node.js 22+。默认地址 `http://127.0.0.1:5198/`，只监听本机；端口冲突可传 `--port 5208`，停止时给 `node stop-studio.mjs` 相同端口。启动器复用同目录实例，停止器检查进程身份，不会关闭另一份剪辑台。

Windows 用户可双击应用目录的 `启动慕课剪辑台.cmd`。Windows 入口直接调用 Node，不依赖 PowerShell 执行策略；其他系统也可运行 `node launch-studio.mjs`。日常运行不用 npm install；开发和改代码才在 `source` 中执行 `npm ci`。

点“打开示例”加载包内 16 秒三机位样例。演示使用可移植的相对路径，三路同步视频、主声和片头片尾均已包含。它是操作样例，不是用户原课程成片。

## 接入当前课程

使用“打开项目”载入 `.mooc.json`，或导入可识别的多层 XML；原素材未关联时用“关联素材文件夹”选择对应目录。可以分次关联多个目录，避免重名文件猜配。

若要让本地服务按项目明确引用读取原素材，把 `.mooc.json` 或源 `.xml` 放在应用的 `courses` 文件夹。也可部署时加 `setup_studio.py --project '<课程名.mooc.json>'`，脚本只复制项目，不复制其大视频。项目内嵌的 `layered.xml` 也会登记素材引用。原素材跨电脑后需重新关联/修改当前路径，不能复用另一台电脑的盘符。

`courses/<id>.mooc.json` 可以通过 `/?course=<id>` 载入；中文文件名也可用。明确课程 URL 首次加载，当前课程的后续编辑会自动保存。“打开示例”可以显式重置到演示。项目文件本身不内嵌视频。

不要把文件服务改成任意磁盘读取接口。当前服务仅允许项目或 XML 明确引用的媒体，支持 GET/HEAD 和视频 Range；新增课程无需改程序按钮或为整个盘开放访问。

## 可编辑数据与渲染

`source/src/features/mooc-editor/model.ts` 定义项目、字幕、机位编号和 SRT；`layered.ts` 定义源 XML、组合机位、声音和 XMEML 输出；`LayeredPreview.tsx` / `Preview.tsx` / `gpu-preview.ts` 处理 GPU 预览与源时间同步。

构建 `LayeredSource` 时明确 mapping、bodyStart/bodyEnd/sourceFrames、cameraLabels/cameraOrder、teacherClips、titleInBackground。按统一剪辑表构建项目，用 `parseProject` 验证后再导出项目/XML/SRT。剪辑台本身不提供通用 MP4 渲染按钮；最终 MP4 由本技能结合当前素材用 FFmpeg 合成，见制作和 GPU 参考。

如果原本的 `E:/自动剪辑项目_xml/mooc-studio/courses/three-d-intro` 仍在，可以把它当作已经验证的实现示例；这个技能包不依赖那个目录，也不包含原课程素材。旧课脚本含固定路径与几何，不能原样运行去覆盖旧成片；新课需要独立配置和渲染目录。

## 修改源码

在应用的 `source` 执行：

```powershell
npm ci
npm run typecheck:mooc
npm run test:mooc
npm run build:bundle
```

`build:bundle` 将编译结果写入应用 `web`；保留已有第三方许可。不要把 node_modules、运行日志或用户课程素材打进共享技能包。服务自身测试为应用目录的 `node --test server.test.mjs`。改前端后实际打开编译后的独立服务验证，不只测试开发服务器。

原生 `.prproj` 导出使用本课程已保存的 PR 工程作模板；入口在“导出 Premiere”弹窗的格式选择中。范围、限制及命令见 [GPU 与交换格式](gpu-and-export.md#pr-原生工程导出)。

用户回传的 PR 工程是原生效果参考。在导出弹窗选择该参考工程，“按机位复用用户 PR 效果”保留其超级键、构图和完整小窗蒙版；小窗边框自动识别入口已移除。
