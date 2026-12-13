# 用 Docker 部署 Postgres（群晖）

> 「查询注册表失败」是 DSM **搜索**走 Docker 废弃的 v1 API 导致的，**不影响拉取**。
> 绕开搜索直接指定镜像名即可。

## 一、拉镜像（三种，任选）

**① Container Manager 界面（最简单）**

映像 → **新增** → 「从注册表下载映像」→ 映像名填下面对应的一行 → 下一步：

| 用途 | 映像名 |
|---|---|
| Postgres 16 | `postgres:16` |
| 国内加速（若上面卡住） | `docker.m.daocloud.io/library/postgres:16` |
| 备用加速 | `docker.1ms.run/library/postgres:16` |

**② SSH 里拉**

```bash
ssh admin@192.168.3.25
sudo docker pull postgres:16
# 拉不动就换源
sudo docker pull docker.m.daocloud.io/library/postgres:16
sudo docker tag  docker.m.daocloud.io/library/postgres:16 postgres:16
```

**③ 给 DSM 配镜像加速**

Docker → 注册表 → **设置** → 添加镜像源（如 `https://docker.m.daocloud.io`）→ 应用。
配完搜索也能用了，但**搜索坏不影响拉取**，不配也行。

## 二、部署（推荐 compose）

1. File Station：`/volume1/docker/mooc-db/init/` 放 `db/schema.postgres.sql`，
   改名 `01-schema.sql`（容器首次启动会自动执行该目录里的 `.sql`）；
2. Container Manager → **项目** → 新增：
   - 项目名 `mooc-db`，路径 `/volume1/docker/mooc-db`；
   - 粘贴仓库里的 `db/docker-compose.yml`，把 `POSTGRES_PASSWORD` 改掉；
3. 启动后看日志出现 `database system is ready to accept connections` 即 OK。

不想用 compose 的话，界面点「容器 → 新增」也行，四个参数：

| 项 | 值 |
|---|---|
| 映像 | `postgres:16` |
| 端口 | 本地 `5432` → 容器 `5432` |
| 环境变量 | `POSTGRES_DB=mooc` `POSTGRES_USER=mooc` `POSTGRES_PASSWORD=强密码` `PGDATA=/var/lib/postgresql/data/pgdata` |
| 存储 | `/volume1/docker/mooc-db/data` → `/var/lib/postgresql/data` |

## 三、建表（二选一）

**A. 自动**：init 目录里的 `01-schema.sql` 会在**首次启动**执行。已经启动过的话，
删掉 `/volume1/docker/mooc-db/data` 重来，或手动执行下一步。

**B. 手动**：

```bash
sudo docker exec -i mooc-db psql -U mooc -d mooc < /volume1/docker/mooc-db/init/01-schema.sql
sudo docker exec -it mooc-db psql -U mooc -d mooc -c '\dt'
# 应看到 colleges / courses / projects / ops / project_view
```

## 四、验证

```powershell
Test-NetConnection 192.168.3.25 -Port 5432
```

```bash
sudo docker exec -it mooc-db psql -U mooc -d mooc -c "select count(*) from projects;"
```

## 五、安全

- 只在局域网开 5432；**不要**在路由器做端口映射；
- 密码用强密码，别复用 DSM 密码；
- 需要外部临时查看时用 `docker exec` 进 psql，别把端口放开到公网。

## 六、和插件的关系

插件侧会用 `pg` 连接：

```js
const { Client } = require('pg');
const client = new Client({ host: '192.168.3.25', port: 5432, database: 'mooc', user: 'mooc', password: '...' });
```

写入走乐观锁：

```sql
UPDATE projects SET srt = $1, rev = rev + 1, updated_by = $2
 WHERE id = $3 AND rev = $4;
-- 0 行受影响 = 别人刚改过 → 只提示合并这一格
```
