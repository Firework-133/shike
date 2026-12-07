# 拾刻 SHIKE

> 校园活动聚合与时间轴 · 2026 年桑梓实验室纳新题提交作品

**这周校园里有什么事？** 拾刻把学院、学生组织与个人发布的校园活动收进一条按天排列的时间轴：哪天开始、哪天截止报名、要注意什么，一眼看清。

- 仓库：<https://github.com/Firework-133/shike>
- 需求与规划：[docs/](./docs/)
- 在线演示：未部署，按下方「快速开始」本地启动

## 功能

**时间轴（核心）**

- 月视图甘特图：每行一个活动，活动条按起止日跨列铺开；跨月仍在延续的用 ◀ / ▶ 标出。
- 报名截止单独成轨：截止日画成菱形，与活动持续区间分开。
- 今天一条竖虚线、周末浅色底、已结束活动降透明度；当前月份保存在 URL（`/?month=2026-12`）。
- 日期按 `Asia/Shanghai` 计算，23:30 这类临界时间不会跨到第二天。

**全部活动**：搜索标题、描述与发布者，按活动类型、发布者类型、受众范围筛选，按开始时间或报名截止排序；条件全部写进 URL，刷新、分享、后退保持同一视图。

**详情与评论**：完整时间地点、发布者、报名截止与外链，临近截止用朱砂色提示；登录后可发表评论，昵称由服务端按账号记录。

**发布与我的发布**：登录后发布并跳转详情；在「我的发布」里编辑、删除自己的活动（删除前二次确认）。前后端都会校验结束时间晚于开始时间、报名截止不晚于结束。

**账号**：只做注册、登录、会话与内容归属，由模板自带的账号能力裁剪而来；浏览、搜索与时间轴无需登录。

**派生状态**：报名中 / 即将截止（距截止 ≤ 72 小时）/ 报名已截止 / 进行中 / 已结束，全部实时推导，不落库。

**示例数据**：12 条示例活动与 6 条评论，带「示例」角标，与真实发布共用同一条时间轴。

## 界面

生产构建截图，视口 1280×900。

| 时间轴 | 全部活动 |
|---|---|
| ![时间轴](docs/screenshots/timeline.png) | ![全部活动](docs/screenshots/events.png) |

| 发布活动 | 活动详情与评论 |
|---|---|
| ![发布活动](docs/screenshots/publish.png) | ![活动详情](docs/screenshots/event-detail.png) |

| 登录 | 我的发布 |
|---|---|
| ![登录](docs/screenshots/login.png) | ![我的发布](docs/screenshots/my-events.png) |

![详情页的编辑与删除](docs/screenshots/event-manage.png)

窄屏（390px）下时间轴横向滚动：

![移动端时间轴](docs/screenshots/timeline-mobile.png)

## 技术栈

| 层 | 选型 |
|---|---|
| 后端 | FastAPI · SQLModel · PostgreSQL 18 · Alembic |
| 前端 | React 19 · Vite · TanStack Router / Query · Tailwind CSS 4 · shadcn/ui |
| 表单与校验 | zod · react-hook-form |
| 测试 | pytest（接口）· Playwright（端到端） |
| 工具链 | uv · bun 工作区 · Docker Compose |

前端不引入日历或图表库：时间轴用 CSS Grid 手写，日期处理用原生 `Intl`。

## 快速开始

前置：Docker、Python 3.12+ 与 [uv](https://docs.astral.sh/uv/)、Node.js 20+ 与 [bun](https://bun.sh)。只想用 Docker 跑完整站点，见[一键构建部署](#一键构建部署)。

```bash
cp .env.example .env
```

在 `.env` 里填三个随机密码（生成方法：`openssl rand -hex 32`）：

| 变量 | 用途 |
| --- | --- |
| `SECRET_KEY` | 登录令牌签名 |
| `POSTGRES_PASSWORD` | 本地 PostgreSQL |
| `FIRST_SUPERUSER_PASSWORD` | 管理员 `admin@example.com` 的密码 |

然后：

```bash
docker compose up -d db mailpit        # 数据库；Mailpit 为模板遗留，本项目不发邮件

# 后端
cd backend
uv sync
uv run bash scripts/prestart.sh        # 迁移 + 创建初始管理员
uv run python -m app.seed_demo         # 可选：写入示例数据
uv run fastapi dev                     # http://localhost:8000，接口文档 /docs
```

```bash
# 前端：另开终端，在项目根目录
bun install && bun run dev             # http://localhost:5173
```

后端导入时会挂载 `backend/app/frontend` 静态目录，目录不存在会导致启动失败。新克隆先跑一次 `cd frontend && bun run build`，或在 `backend/app/frontend` 放一个占位 `index.html`。

## 一键构建部署

不装 Python 与 Node、只用 Docker 跑完整站点时，用 Compose 构建并启动（后端镜像里已构建好前端静态文件，由后端直接托管；Traefik 代理用于按域名部署）：

```bash
cp .env.example .env      # 首次运行：填写 SECRET_KEY、POSTGRES_PASSWORD、FIRST_SUPERUSER_PASSWORD

docker compose up -d --build      # 构建后端（含前端）并启动数据库、代理与辅助服务
docker compose exec backend bash scripts/prestart.sh    # 首次运行：迁移 + 创建初始管理员
docker compose exec backend python -m app.seed_demo     # 可选：写入示例数据
```

打开：

- 应用：<http://localhost:8000>
- 接口文档：<http://localhost:8000/docs>
- Adminer：<http://localhost:8080>；Mailpit：<http://localhost:8025>

日常操作：

```bash
docker compose ps               # 查看容器状态（playwright 启动后立即退出属正常，仅用于端到端测试）
docker compose logs -f backend  # 跟随后端日志
docker compose down             # 停止（数据卷保留；加 -v 一并删除数据库数据）
```

改了代码后重新 `docker compose up -d --build` 即可。默认会加载 `compose.override.yml` 的开发配置（后端以 `fastapi dev` 运行、暴露 8000，并带一个仅用于端到端测试的 Playwright 容器）；不需要 Adminer 和 Mailpit 时，可以只启动 `docker compose up -d --build db backend`。部署到自己的服务器并启用 HTTPS 时，改用 `docker compose -f compose.yml -f compose.deploy.yml up -d --build` 并配置 `DOMAIN`，详见 [deployment-docker-compose.md](./deployment-docker-compose.md)。

## 示例数据与账号

`uv run python -m app.seed_demo` 会创建 14 个演示账号（密码统一为 `shike-demo-2026`），示例活动与示例评论都归属它们：登录任一账号，就能在「我的发布」里编辑、删除自己名下的示例活动。已有数据时重复执行会跳过，加 `--reset` 清空重建。

| 账号 | 邮箱 |
| --- | --- |
| 王同学 | wang@example.com |
| 李同学 | li@example.com |
| 赵同学 | zhao@example.com |
| 桑梓学长 | sangzi@example.com |
| 摄影社 | photography@example.com |
| 陈同学 | chen@example.com |
| 计算机学院 | cs@example.com |
| 人工智能学院 | ai@example.com |
| 桑梓实验室 | sangzi.lab@example.com |
| 校青年志愿者协会 | volunteer@example.com |
| 教务处 | jwc@example.com |
| 周同学 | zhou@example.com |
| 校红十字会 | redcross@example.com |
| 校学生会 | union@example.com |

管理员 `admin@example.com` 可编辑任意活动。演示账号密码仅用于本地，公开部署前请删除或改掉。

## 测试

| 命令 | 说明 |
| --- | --- |
| `cd backend && uv run bash scripts/test.sh` | pytest，87 个用例、覆盖率 89%（需 `db` 已启动） |
| `cd frontend && bun run build` | tsc 类型检查 + 构建 |
| `cd backend && uv run ruff check .` | 后端 lint |
| `bun run lint` | 前端 lint（项目根目录） |
| `bun run test` | Playwright 端到端，7 个用例（需 8000 与 5173 已启动） |

端到端用例默认用 `admin@example.com` / `changethis` 登录，可用 `ADMIN_EMAIL` / `ADMIN_PASSWORD` 覆盖（默认值在 `frontend/tests/utils/auth.ts`）。WSL 下首次运行若缺 `libnspr4` / `libnss3`，按 [docs/测试记录.md](./docs/测试记录.md) 第 2 节处理。逐条验收记录同样见该文件。

## 目录结构

```text
shike/
├── backend/            # FastAPI 应用、模型、路由、Alembic 迁移、pytest
│   ├── app/api/routes/ # 活动与评论接口（events.py）
│   ├── app/models.py   # Event / Comment / 枚举与约束
│   └── app/seed_demo.py
├── frontend/           # React 应用
│   ├── src/components/Events/  # 时间轴、活动卡片、状态徽章、评论、发布表单
│   ├── src/lib/               # 日期、枚举元数据、URL 解析等纯函数
│   ├── src/routes/            # / 时间轴、/events、/events/$eventId(/edit)、/publish、/my-events、/login、/signup
│   └── src/client/            # 由 OpenAPI 生成的接口客户端
├── docs/               # 任务书、项目规划、测试记录、截图
├── .env.example        # 环境变量模板，复制为 .env 后填写密码
└── compose.yml         # 本地 PostgreSQL / Mailpit
```

更多开发说明见 [development.md](./development.md)、[backend/README.md](./backend/README.md) 与 [frontend/README.md](./frontend/README.md)。

## 已知问题

- **账号是简化版**：没有邮箱验证、找回密码与第三方登录；访问令牌存在浏览器本地，适合校园内网或作品展示，不是生产级认证方案。
- **读接口公开**：浏览、搜索、详情与评论读取无需登录；写操作（发布、编辑、删除、评论）必须登录并校验归属。
- **模板遗留**：`/api/v1/users/`、`/api/v1/items/` 与邮件能力仍留在后端，前端未使用。
- **`.env` 不入库**：仓库只有 `.env.example`，新克隆需自行创建并填密码，否则后端因缺少变量启动失败。
- **移动端**：窄屏下时间轴横向滚动，没有专用移动视图。
- **示例数据为虚构内容**，不代表任何真实活动或组织。
- **构建产物与本地依赖**（`backend/app/frontend`、`.venv`、`node_modules`）均在 `.gitignore` 中。
- 若本机配置了 PyPI 镜像，`uv sync` 可能改写 `uv.lock` 里的下载地址（版本不变），不要把这部分 diff 提交。

## 来源与声明

- 基于 [fastapi/full-stack-fastapi-template](https://github.com/fastapi/full-stack-fastapi-template)（MIT，基线提交 `77e550a`）改造，保留原始 `LICENSE` 与版权声明；本项目以 MIT 许可发布，见 [LICENSE](./LICENSE)。
- 需求拆解、编码与文档在 AI 编程代理（DeepSeek Harness）辅助下完成；每次提交都由项目 owner 运行、验收，并可在答辩中逐行讲解。
- 除 `package.json` / `pyproject.toml` 声明的依赖外未引入其他第三方库；示例数据均为虚构，不含真实个人信息。
- 任务书的选做方向除账号外均未实现，路线图见 [docs/PROJECT_PLAN.md](./docs/PROJECT_PLAN.md) 第 6 节，账号范围见 [docs/账号功能规划.md](./docs/账号功能规划.md)。
