# 拾刻 SHIKE

> 校园活动聚合与时间轴系统 · 2026 年桑梓实验室纳新题提交作品

**这周，校园里有什么事？** 拾刻把学院、学生组织与个人发布的校园活动收进一条以「天」为单位的时间轴：一眼看清哪天开始、哪天截止报名、要注意什么。

- 仓库地址：<https://github.com/Firework-133/shike>
- 需求与规划：[docs/](./docs/)（任务书原文 + 项目规划）
- 在线演示：未部署，按下方「本地运行」在本地启动

## 功能

### 时间轴（核心）

- 月视图甘特式时间轴：每行一个活动，左栏是信息，右栏按天分列；活动条按起止日跨列铺开，跨月的活动用 ◀ / ▶ 标出仍在延续；
- 报名截止是独立轨道：截止日画成菱形，和活动持续区间分开，避免「开始」和「截止」混为一谈；
- 今天一条竖虚线、周末浅色底、已结束活动降透明度但不隐藏，切换月份时保留在 URL（`/?month=2026-12`）；
- 时间按 `Asia/Shanghai` 取日期，23:30 这类临界时间不会跨到第二天。

### 全部活动

- 关键词搜索标题、描述与发布者，按活动类型、发布者类型、受众范围筛选，可按开始时间或报名截止排序；
- 筛选条件全部写进 URL，刷新、分享、后退都保持同一视图；列表分页展示总数。

### 活动详情与评论

- 完整时间地点、发布者、报名截止与外链；报名截止临近时用朱砂色提示；
- 评论区支持昵称 + 内容发表，无需登录，刷新后仍在。

### 发布活动

- 不注册、不登录，填写信息即可发布到同一条时间轴；
- 前后端都校验时间关系：结束时间必须晚于开始时间，报名截止不能晚于结束时间。

### 派生状态

报名中 / 即将截止（距截止 ≤ 72 小时）/ 报名已截止 / 进行中 / 已结束——全部由时间实时推导，不落库、不手工维护。

### 示例数据

内置 12 条示例活动与 6 条评论（标题带「示例｜」前缀、`is_sample` 标记，页面显示「示例」角标），与真实发布共用同一条时间轴。

## 界面

截图来自生产构建（`cd frontend && bun run build` 后由 `bun run preview` 提供），视口 1280×900。

| 时间轴（核心） | 全部活动 |
|---|---|
| ![时间轴](docs/screenshots/timeline.png) | ![全部活动](docs/screenshots/events.png) |

| 发布活动 | 活动详情与评论 |
|---|---|
| ![发布活动](docs/screenshots/publish.png) | ![活动详情](docs/screenshots/event-detail.png) |

窄屏（390px）下时间轴改为横向滚动：

![移动端时间轴](docs/screenshots/timeline-mobile.png)

## 技术栈

| 层 | 选型 |
|---|---|
| 后端 | FastAPI · SQLModel · PostgreSQL 18 · Alembic |
| 前端 | React 19 · Vite · TanStack Router / Query · Tailwind CSS 4 · shadcn/ui |
| 表单与校验 | zod · react-hook-form |
| 测试 | pytest（后端接口）· Playwright（端到端） |
| 工具链 | uv（Python）· bun 工作区（前端）· Docker Compose（本地依赖） |

前端不引入日历/图表库：时间轴用 CSS Grid 手写，日期处理用原生 `Intl`。

## 本地运行

### 前置

- Docker 与 Docker Compose
- Python 3.12+ 与 [uv](https://docs.astral.sh/uv/)
- Node.js 20+ 与 [bun](https://bun.sh)（推荐 bun 1.2+）

### 步骤

1. 启动依赖服务（PostgreSQL；Mailpit 是模板遗留的邮件调试服务，本项目不发邮件）：

   ```bash
   docker compose up -d db mailpit
   ```

2. 安装后端依赖并执行迁移：

   ```bash
   cd backend
   uv sync
   uv run bash scripts/prestart.sh
   ```

3. 写入示例数据（可跳过；重复执行会自动跳过，`--reset` 清空重建）：

   ```bash
   cd backend
   uv run python -m app.seed_demo
   ```

4. 启动后端（<http://localhost:8000>，接口文档在 `/docs`）：

   ```bash
   cd backend
   uv run fastapi dev
   ```

5. 另开终端，在项目根目录安装并启动前端（<http://localhost:5173>）：

   ```bash
   bun install
   bun run dev
   ```

前端通过 `frontend/.env` 的 `VITE_API_URL=http://localhost:8000` 访问后端。

### 单端口 / 生产式运行

`cd frontend && bun run build` 后，FastAPI 会把 `backend/app/frontend` 作为静态站点挂在 8000 端口。构建产物不入库：新克隆的仓库在跑后端前必须先构建一次前端（或在 `backend/app/frontend` 放一个占位 `index.html`），否则后端启动时会因为静态目录不存在而报错。

## 测试

### 后端接口测试（pytest）

```bash
cd backend
uv run bash scripts/test.sh
```

覆盖活动列表的搜索/筛选/排序/分页与区间重叠、详情 404、创建校验、评论读写等；需要 `db` 容器已启动。当前共 68 个用例通过，覆盖率 87%。

### 前端类型检查与构建

```bash
cd frontend
bun run build     # tsc + vite build
```

### 代码风格

```bash
cd backend && uv run ruff check .   # 后端
bun run lint                        # 前端（biome，项目根目录执行）
```

### 端到端测试（Playwright）

先启动 db、后端（8000）与前端（5173），然后在项目根目录：

```bash
bun run test
```

覆盖三条核心链路：发布活动、搜索筛选、发表评论，另有一条首页冒烟用例；当前 4 条用例全部通过。WSL 下首次运行若报缺 `libnspr4.so` / `libnss3.so`，先 `sudo apt install libnspr4 libnss3`，或按 [docs/测试记录.md](./docs/测试记录.md) 第 2 节用 `LD_LIBRARY_PATH` 指向解包到本地的库。

### 测试记录

逐条人工验证记录（环境、命令、结果、截图）见 [docs/测试记录.md](./docs/测试记录.md)。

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
│   ├── src/routes/            # / 时间轴、/events、/events/$eventId、/publish
│   └── src/client/            # 由 OpenAPI 生成的接口客户端
├── docs/               # 任务书、项目规划、测试记录、截图
└── compose.yml         # 本地 PostgreSQL / Mailpit
```

## 已知问题与取舍

- **不做账号体系**：发布时直接选择身份（学院 / 学生组织 / 个人）。`/api/v1` 的读写接口公开是本项目的取舍，仅适合校园内网或作品展示场景。
- **模板遗留接口**：`/api/v1/users/`、`/api/v1/items/` 仍保留在后端（模板自带、有测试覆盖），前端已完全移除、本产品未使用；模板的邮件/找回密码能力同样未使用。
- **模板 `.env` 未改名**：环境变量里的 `PROJECT_NAME` 仍是模板默认值；页面标题、Logo、文案均已改为「拾刻」，不影响运行。
- **移动端时间轴**：窄屏下时间轴横向滚动查看，尚未提供移动端专用视图。
- **示例数据为虚构内容**：页面标注「示例」，不代表任何真实活动或组织。
- **构建产物与数据不入库**：`backend/app/frontend`、`.venv`、`node_modules` 均在 `.gitignore` 中。
- 若本机配置了 PyPI 镜像，`uv sync` 可能把 `uv.lock` 里的下载地址改写成镜像地址（版本不变），提交前不要把这部分改动入库。

## AI 与开源声明

- 本项目基于 [fastapi/full-stack-fastapi-template](https://github.com/fastapi/full-stack-fastapi-template)（MIT，基线提交 `77e550a`）改造，保留原始 `LICENSE` 与版权声明。
- 需求拆解、编码与文档在 AI 编程代理（DeepSeek Harness）辅助下完成；每次提交都由项目 owner 运行、验收，并可在答辩中逐行讲解。
- 除 `package.json` / `pyproject.toml` 中声明的依赖外，未引入其他第三方库；示例数据均为虚构，不含真实个人信息。
- 任务书里的选做方向（登录、收藏、订阅、通知、多校区分站等）按规划**未实现**，路线图见 [docs/PROJECT_PLAN.md](./docs/PROJECT_PLAN.md) 第 6 节。

## 许可

MIT，见 [LICENSE](./LICENSE)。
