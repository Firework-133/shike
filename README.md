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
- 评论需要登录：登录后以当前账号身份发表，昵称由服务端按账号记录，刷新后仍在。

### 发布活动

- 登录后填写信息即可发布到同一条时间轴，发布成功直接跳到活动详情；
- 前后端都校验时间关系：结束时间必须晚于开始时间，报名截止不能晚于结束时间。

### 账号与我的发布

> **为什么还是做了账号**：任务书允许「发布时直接选择身份、不做真实账号体系」，本版原本也可以让发布完全匿名。但本项目的基线模板（fastapi/full-stack-fastapi-template）本身就自带账号能力——`User` 模型、JWT 登录、注册与会话、前端鉴权——把这套能力删干净的成本反而高于裁剪成简化版。因此保留并简化为：只做注册、登录、会话与内容归属，去掉邮箱验证、找回密码、第三方登录与邮件能力；访客浏览、搜索、时间轴完全不需要账号。

- 注册 / 登录后可发布、编辑、删除自己发布的活动，评论也绑定登录身份；访客仍可浏览时间轴、列表、详情与评论，无需账号；
- 「我的发布」集中管理自己发布的活动：查看、编辑、删除，删除前二次确认，不会误删别人的活动；
- 登录状态保存在浏览器本地（`localStorage` 中的访问令牌），刷新后保持；访问令牌丢失或过期会提示重新登录。

> **测试账号**：本地管理员为 `admin@example.com`，密码取根目录 `.env` 的 `FIRST_SUPERUSER_PASSWORD`（模板默认 `changethis`；若已按上文生成随机密码，本地登录和 Playwright 都要用新密码：`ADMIN_PASSWORD=<新密码> bun run test`）。Playwright 用例默认按 `admin@example.com` / `changethis` 登录，见 `frontend/tests/utils/auth.ts`；公网部署前务必换掉默认密码。

### 派生状态

报名中 / 即将截止（距截止 ≤ 72 小时）/ 报名已截止 / 进行中 / 已结束——全部由时间实时推导，不落库、不手工维护。

### 示例数据

内置 12 条示例活动与 6 条评论（标题带「示例｜」前缀、`is_sample` 标记，页面显示「示例」角标），与真实发布共用同一条时间轴。示例活动与示例评论都归属下面这些实体账号：登录任一账号，就能在「我的发布」里看到并编辑、删除自己名下的示例活动，也能以该身份发表评论。密码仅用于本地演示，公开部署前请删除这些账号或改掉密码：

| 账号 | 邮箱 | 密码 | 用于 |
| --- | --- | --- | --- |
| 王同学 | wang@example.com | `shike-demo-2026` | 评论、发布（四六级模考） |
| 李同学 | li@example.com | `shike-demo-2026` | 评论 |
| 赵同学 | zhao@example.com | `shike-demo-2026` | 评论 |
| 桑梓学长 | sangzi@example.com | `shike-demo-2026` | 评论 |
| 摄影社 | photography@example.com | `shike-demo-2026` | 评论、发布（摄影社周三外拍） |
| 陈同学 | chen@example.com | `shike-demo-2026` | 评论、发布（数学建模校赛） |
| 计算机学院 | cs@example.com | `shike-demo-2026` | 发布（挑战杯校内选拔赛） |
| 人工智能学院 | ai@example.com | `shike-demo-2026` | 发布（人工智能前沿讲座） |
| 桑梓实验室 | sangzi.lab@example.com | `shike-demo-2026` | 发布（桑梓实验室 2026 纳新） |
| 校青年志愿者协会 | volunteer@example.com | `shike-demo-2026` | 发布（校园马拉松志愿者招募） |
| 教务处 | jwc@example.com | `shike-demo-2026` | 发布（期末自习室延长开放） |
| 周同学 | zhou@example.com | `shike-demo-2026` | 发布（开源软件交流会） |
| 校红十字会 | redcross@example.com | `shike-demo-2026` | 发布（冬季献血活动） |
| 校学生会 | union@example.com | `shike-demo-2026` | 发布（迎新晚会、跨年观影） |

这些账号由 `uv run python -m app.seed_demo` 一并创建。已有旧示例数据时，直接再执行一次即可把示例活动补上发布者归属；想连评论一起重建则加 `--reset`。跑后端 pytest 不会删除这些演示账号（`backend/tests/conftest.py` 已保留）。

## 界面

截图来自生产构建（`cd frontend && bun run build` 后由 `bun run preview` 提供），视口 1280×900。

| 时间轴（核心） | 全部活动 |
|---|---|
| ![时间轴](docs/screenshots/timeline.png) | ![全部活动](docs/screenshots/events.png) |

| 发布活动 | 活动详情与评论 |
|---|---|
| ![发布活动](docs/screenshots/publish.png) | ![活动详情](docs/screenshots/event-detail.png) |

| 登录 | 我的发布 |
|---|---|
| ![登录](docs/screenshots/login.png) | ![我的发布](docs/screenshots/my-events.png) |

登录后，自己发布的活动在详情页会出现「编辑」「删除」入口（超级管理员对示例活动也可见）：

![详情页的编辑与删除](docs/screenshots/event-manage.png)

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

### 配置环境变量

仓库只提交不含密码的 `.env.example`；`.env` 含本地密码，已被 `.gitignore` 忽略，不会入库。首次运行先复制模板：

```bash
cp .env.example .env
```

然后编辑 `.env`，把三个密码类变量填成随机值（三者分别生成，不要复用）：

| 变量 | 用途 |
| --- | --- |
| `SECRET_KEY` | 登录令牌的签名密钥 |
| `POSTGRES_PASSWORD` | 本地 PostgreSQL 密码，`DATABASE_URL` 会自动引用 |
| `FIRST_SUPERUSER_PASSWORD` | 初始超级用户密码，本地测试账号 `admin@example.com` 的密码 |

生成随机密码（任选一种，缺 OpenSSL 时用第二种）：

```bash
openssl rand -hex 32
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

`openssl rand -hex 32` 生成 64 个字符的十六进制串；`secrets.token_urlsafe(32)` 生成约 43 个字符的 URL 安全串。填好后重启后端生效。如果复用旧的本地数据库容器，`POSTGRES_PASSWORD` 要与容器创建时一致，或 `docker compose down -v` 后重建（会清空本地数据库，示例数据可用 `python -m app.seed_demo` 重新生成）。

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

   `prestart.sh` 会执行数据库迁移并创建初始超级用户，邮箱与密码取自根目录 `.env` 的 `FIRST_SUPERUSER` / `FIRST_SUPERUSER_PASSWORD`（本地演示用，部署前务必改成强密码）；用它登录即可体验「我的发布」、编辑与删除。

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

覆盖活动列表的搜索/筛选/排序/分页与区间重叠、详情 404、创建校验、评论读写，以及账号鉴权：未登录写接口返回 401、非发布者修改/删除返回 403、`/api/v1/events/mine/` 只返回本人活动、发布/编辑/删除的归属校验等；需要 `db` 容器已启动。当前共 87 个用例通过，覆盖率 89%。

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

覆盖三条核心链路（发布活动、搜索筛选、发表评论）、三条账号链路（未登录引导、登录与退出、发布 → 编辑 → 我的发布 → 删除）和首页冒烟，当前 7 条用例全部通过。用例默认使用测试账号 `admin@example.com` / `changethis`（可用 `ADMIN_EMAIL` / `ADMIN_PASSWORD` 环境变量覆盖，默认值在 `frontend/tests/utils/auth.ts`；若 `.env` 的密码改过，跑测试前用环境变量覆盖）。发布与评论用例先调用登录接口拿到访问令牌、注入浏览器 `localStorage`，再以登录态操作页面。WSL 下首次运行若报缺 `libnspr4.so` / `libnss3.so`，先 `sudo apt install libnspr4 libnss3`，或按 [docs/测试记录.md](./docs/测试记录.md) 第 2 节用 `LD_LIBRARY_PATH` 指向解包到本地的库。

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
│   ├── src/routes/            # / 时间轴、/events、/events/$eventId(/edit)、/publish、/my-events、/login、/signup
│   └── src/client/            # 由 OpenAPI 生成的接口客户端
├── docs/               # 任务书、项目规划、测试记录、截图
├── .env.example        # 环境变量模板，复制为 .env 后填写密码（.env 不入库）
└── compose.yml         # 本地 PostgreSQL / Mailpit
```

## 已知问题与取舍

- **账号体系是本轮例外（简化版）**：任务书原本只要求「发布时选身份」，但基线模板自带完整账号能力（`User`、JWT、注册/登录、前端鉴权），删净成本高于裁剪，所以保留了简化版账号：只用于发布、编辑、删除活动与发表评论，没有邮箱验证、找回密码和第三方登录（模板自带的邮件能力未接入）；令牌存在浏览器本地，适合校园内网或作品展示场景，不是生产级认证方案。
- **示例活动归属演示账号**：示例活动的 `owner_id` 指向上面这些演示账号，登录对应账号即可在「我的发布」里查看、编辑或删除示例活动；示例数据只用于本地演示，公开部署前请删除演示账号或改掉密码。
- **读接口仍公开**：`/api/v1/events/` 的浏览、搜索、详情和评论读取无需登录，写操作（发布、编辑、删除、评论）必须登录并校验归属，这是展示场景的取舍。
- **模板遗留接口**：`/api/v1/users/`、`/api/v1/items/` 仍保留在后端（模板自带、有测试覆盖），前端已完全移除、本产品未使用；模板的邮件/找回密码能力同样未使用。
- **`.env` 不入库**：仓库只保存不含密码的 `.env.example`，`.env` 被 `.gitignore` 忽略；新克隆必须按上文「配置环境变量」自行创建并填随机密码，否则后端会因缺少 `SECRET_KEY` 等变量启动失败。旧提交历史中的 `.env` 只有模板占位值，没有真实密码。
- **移动端时间轴**：窄屏下时间轴横向滚动查看，尚未提供移动端专用视图。
- **示例数据为虚构内容**：页面标注「示例」，不代表任何真实活动或组织。
- **构建产物与数据不入库**：`backend/app/frontend`、`.venv`、`node_modules` 均在 `.gitignore` 中。
- 若本机配置了 PyPI 镜像，`uv sync` 可能把 `uv.lock` 里的下载地址改写成镜像地址（版本不变），提交前不要把这部分改动入库。

## AI 与开源声明

- 本项目基于 [fastapi/full-stack-fastapi-template](https://github.com/fastapi/full-stack-fastapi-template)（MIT，基线提交 `77e550a`）改造，保留原始 `LICENSE` 与版权声明。
- 需求拆解、编码与文档在 AI 编程代理（DeepSeek Harness）辅助下完成；每次提交都由项目 owner 运行、验收，并可在答辩中逐行讲解。
- 除 `package.json` / `pyproject.toml` 中声明的依赖外，未引入其他第三方库；示例数据均为虚构，不含真实个人信息。
- 任务书里的选做方向（登录、收藏、订阅、通知、多校区分站等）按规划**未实现**，仅「账号」一项作为本轮范围例外实现（见 [docs/账号功能规划.md](./docs/账号功能规划.md)）；其余路线图见 [docs/PROJECT_PLAN.md](./docs/PROJECT_PLAN.md) 第 6 节。

## 许可

MIT，见 [LICENSE](./LICENSE)。
