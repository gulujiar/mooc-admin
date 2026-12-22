# 慕课管理（mooc-admin）+ 慕课制作预设 + 技能

一个仓库三组东西，配套使用：

| 目录 | 组件 | 装到哪 |
|---|---|---|
| 根目录 | 插件 `@local/mooc-admin` | `%USERPROFILE%\.dsh\profiles\desktop\node_modules\@local\mooc-admin` |
| `preset/` | 预设 `@local/dsh-mooc-preset` | 同一 `@local` 目录下 `dsh-mooc-preset` |
| `skills/` | 两个技能 | `%USERPROFILE%\.agents\skills\<技能名>\` |

插件负责「记什么、在哪」（数据与文件），预设负责「怎么做」（同一套制作规矩）。
技能负责「怎么干具体的活」：字幕对齐（`srt-from-audio-script`）与三机位剪辑
（`mooc-video-production-studio`，**不含剪辑台程序，只保留 PR 工程读写**）。

详见 [preset/README.md](preset/README.md) 与 [skills/README.md](skills/README.md)。

---

## 慕课管理（插件，仓库根目录）

DeepSeek Harness 插件：侧边栏里的「慕课管理」面板，按 **学院 → 课程 → 项目** 三级
管理慕课制作，把每一讲的 12 个字段（教师名、人名条、文稿、PPT、采样声音、采样视频、
计算声音、数字人、SRT、片头、标题、片尾）记进一台机器的 `state.json`，
同时在学院文件夹里维护一份人来可读的 `.md` 记录。

## 功能

- **三级树 + 字段表**：12 列，路径列只显示绿点（悬停看完整路径，点格子编辑）。
- **记录文件双向同步**：面板保存 → 写 `state.json` → 重写 `<学院>.md` → 更新指纹。
- **共享文件夹安全**：只覆盖「能证明是自己写的」记录；别人的记录先备份到
  `<学院>\.mooc-backup\`，交回页面让用户选「读入合并 / 用我的覆盖」。绑定文件夹
  **默认只读**，并把文件夹里已有记录的内容读进面板 —— 别人绑同一个文件夹不会把你的记录写坏。
- **导入 .md**：点「选 .md 文件…」弹原生对话框选一份记录，**自动用该文件所在文件夹当学院文件夹**；课程、项目、12 个字段整份装进来（也可粘贴路径）。
- **打开目录**：仅选中学院时出现，在资源管理器打开该学院文件夹。
- **对话框合并**：同一份记录被两边改过时提示合并，而不是覆盖。
- **课程底栏**：统计该课程「计算声音总时长」，并提供课程级备注（支持回车换行；平时单行高度，鼠标悬停按内容行数展开、移开缩回，自动保存）。
- **数据库模式（可选）**：配好 PostgreSQL 后，面板直接读写数据库（一讲一行、字段级乐观锁），
  断网自动退回本地缓存；md 降级成历史记录。见 [db/README.md](db/README.md)。

## 安装

1. 把这个目录放到任意位置，例如 `E:\插件\mooc-admin`。
2. 建 junction（推荐，改源码即时生效）：

```cmd
set LOCAL=%USERPROFILE%\.dsh\profiles\desktop\node_modules\@local
if not exist "%LOCAL%" mkdir "%LOCAL%"
mklink /J "%LOCAL%\mooc-admin" E:\插件\mooc-admin
mklink /J "%LOCAL%\dsh-mooc-preset" E:\插件\mooc-admin\preset
```

3. **完全退出应用再启动**（宿主只在启动时加载 `index.js`；只刷新面板不算）。

## 数据

| 文件 | 作用 |
|---|---|
| `~/.dsh/storages/mooc-admin/state.json` | 数据源，面板读写的就是它 |
| `<学院>\<学院名>.md` | 可读副本，每次保存整份重写（勿手改） |
| `~/.dsh/storages/mooc-admin/marks.json` | 记录 md 的指纹，用来发现外部改动 |
| `<学院>\.mooc-backup\*.md` | 被拦截/冲突时的原始快照，回滚点 |

## 接口

| 方法 | 路径 | 作用 |
|---|---|---|
| GET/POST | `/mooc-admin/api/state` | 读 / 写全量数据（GET 返回 `host` 版本标记） |
| POST | `/mooc-admin/api/mark` | 校验或重建记录 md |
| GET | `/mooc-admin/api/poll` | 轮询 md 是否被外部改动 |
| POST | `/mooc-admin/api/chat` | 为选中学院建工作区并开新对话 |
| POST | `/mooc-admin/api/open` | 在资源管理器打开某个目录 |
| POST | `/mooc-admin/api/adopt` | 读一份 `.md`（或文件夹里的记录），返回课程与项目 |

## 目录约定

插件在课程的「制作内容」目录下按固定骨架建目录，方便脚本批量处理：

```
<学院>\
├─ <学院名>.md                 ← 记录（插件维护）
├─ .mooc-backup\               ← 记录的快照
└─ 制作内容\《课程名》\
   ├─ 通用\                    ← 片头、片尾、标题、人名条、音效
   └─ <项目>\
      └─ A_工程 B_素材 C_拍摄 D_合成 F_文档 G_输出
```

## 开发

```bash
node --check index.js
node --check client.js
```

宿主半 `index.js`（Node，注册 web 路由）＋ 浏览器半 `client.js`
（`window.__ModuleLoader__.load` 自注册的面板）。改了任一半都要**完全重启应用**。

## 许可

MIT
