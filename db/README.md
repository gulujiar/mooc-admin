# 共享数据库（群晖 MariaDB 10）

把「一份 md 全员重写」换成「一台数据库、一行一讲、字段级乐观锁」。

> **为什么不用 SQLite 文件**：SQLite 依赖文件锁，放在 SMB 共享盘（`\\NAS\共享`）上锁不可靠，
> 多机同时写有真的把库写坏的风险。要用数据库，就用在 NAS 上跑的数据库服务。

## 一、在群晖上开启（按顺序点）

1. **开 TCP**：主菜单 → **MariaDB 10** → 勾选「启用 TCP/IP 连接」→ 应用。
   群晖默认端口 **3307**（不是 3306）。
2. **装管理台**：套件中心 → 搜 **phpMyAdmin** → 安装。
3. **建库建用户**：phpMyAdmin 用 `root` + 安装 MariaDB 时设的密码登录 →
   用户账户 → 新增用户：
   - 用户名 `mooc`，主机 `%（任意）`，强密码；
   - 勾选「创建与用户同名的数据库并授予全部权限」。
4. **建表**：phpMyAdmin 选 `mooc` 库 → SQL → 粘贴 `schema.sql` → 执行。
5. **收口**：控制面板 → 安全性 → 防火墙 → 只放行内网网段访问 3307；
   **不要**在路由器上做端口映射，别把数据库暴露到公网。

## 二、验证连通

在任一台电脑（PowerShell）：

```powershell
Test-NetConnection 192.168.3.25 -Port 3307
```

或直接：

```bash
mysql -h 192.168.3.25 -P 3307 -u mooc -p -e "select count(*) from mooc.projects;"
```

## 三、表结构要点

| 表 | 说明 |
|---|---|
| `colleges` | 学院；`read_only=1` 表示本机只读（不写库） |
| `courses` | 课程，挂 `college_id` |
| `projects` | **一讲一行**，12 个字段 + `deleted` 软删 + `rev` 版本 + `updated_by/at` |
| `ops` | 审计流水：谁在什么时候改了哪个字段，从什么改成什么 |

字段名是 `snake_case`，与插件 `state.json` 的 `camelCase` 一一对应
（`teacher_bar ↔ teacherBar`、`sample_audio ↔ sampleAudio` …）。

## 四、并发怎么写

乐观锁，一条语句即可：

```sql
UPDATE projects
   SET srt = ?, rev = rev + 1, updated_by = ?
 WHERE id = ? AND rev = ?;
```

- 影响 1 行 → 写入成功；
- 影响 0 行 → 别人刚改过这一行 → 重新拉取该行，提示用户合并**这一格**（不是整份合并）。

读取用：

```sql
SELECT * FROM projects WHERE course_id = ? AND deleted = 0 ORDER BY title;
```

80 讲在一次查询里就是几十 KB，不需要增量同步。

## 五、插件怎么接

1. 插件加 `mysql2` 依赖，配置（NAS 地址、库名、用户、密码）存在本机
   `~/.dsh/storages/mooc-admin/db.json`；
2. 启动时先读本地缓存把界面点亮，再拉数据库覆盖（**断网也能用**）；
3. 写：只更新改动的那几行，带 `rev` 校验；冲突弹「这一格被谁改成了什么」；
4. md 降级为**导出报表**（只写不回读），AI 读记录改成读数据库或导出的 md；
5. 迁移：一次性把 `state.json` 灌进库（`db/migrate.mjs`）。

## 六、和现在的 md 方案对比

| | md 整份重写 | 数据库 |
|---|---|---|
| 冲突粒度 | 整份文件 | 一行 / 一个字段 |
| 互相覆盖 | 会 | 不会（`rev` 挡住） |
| 断网 | 能写本地 | 本地缓存 + 恢复后合并 |
| 审计 | 无 | `ops` 表 |
| 部署 | 零 | NAS 开端口 + 建库 |
