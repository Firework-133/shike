# AGENTS.md — 拾刻 SHIKE 开发入口

> 面向后续接手本仓库的开发 Agent。项目 owner 会运行、验收并在答辩中讲解全部代码，因此每一行改动都要能解释「为什么」。
> 本文件只写「怎么开工」和硬约束；需求与设计以 `docs/` 里的两份文档为准，不在这里复述。

## 0. 一句话

校园活动聚合与时间轴系统（2026 桑梓实验室纳新题）：把学院、学生组织、个人发布的校园活动收进一条时间轴，扫一眼就知道「哪天开始、哪天截止报名、要注意什么」。

- 名字：**拾刻 SHIKE**；项目代号（目录 / 镜像名）：`shike`
- 技术栈：FastAPI + SQLModel + PostgreSQL 18 + Alembic ／ React 19 + Vite + TanStack Router/Query + Tailwind 4 + shadcn/ui，bun 工作区
- 截止：**2026-12-07 23:59**，计划 18:00 冻结提交

## 1. 读文档顺序

1. 本文件（开工约束与当前状态）；
2. [`docs/26年桑梓纳新_项目任务书.md`](docs/26年桑梓纳新_项目任务书.md) §一、§二、§三 —— 评分依据，**权威性最高**；
3. [`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md) —— 执行依据：范围、数据模型（§4.4）、接口契约（§4.5）、时间轴算法（§4.7）、里程碑（§5）、降级预案（§5.3）；
4. `development.md` —— 模板的本地开发方式；`backend/README.md` / `frontend/README.md` —— 各自结构与脚本。

冲突时的优先级：**任务书原文 > PROJECT_PLAN.md > 模板惯例**。仍不确定就选更简单的方案，并在 commit message 里记一句取舍。

## 2. 范围红线（违反即返工）

- **只做**任务书「二、基础要求」6 条 + `PROJECT_PLAN.md` §3.2 的 P1 打磨；「三、选做进阶」**一律不实现**，统一写进 PLAN 第 6 节路线图。任何「顺手加一个」都先记到第 6 节。
- **不换栈**，**不新增前端依赖**：日期用原生 `Intl` + 手写工具函数；时间轴用 CSS Grid 自研（PLAN §4.7），不引入日历/图表库。
- **不做账号**：发布时直接选身份；`/api/v1` 读写接口公开是已接受的取舍（写进 README「已知问题」）。
- **不改**：`frontend/src/components/ui/*`（shadcn 生成物）、已有 Alembic 历史迁移、`.github/`、`compose*.yml`。
- **不删**：`LICENSE`、模板版权声明。
- 后端保留模板自带的 items/users 接口，前端删净；`/docs` 里的模板接口在 README 注明「模板遗留、未使用」。
- 文案中文、全角标点；代码注释只写**为什么**，不写是什么。
- 交付前：核心路径无 `TODO`/`FIXME`，浏览器控制台无红色报错。

## 3. 当前状态（2026-12-05 预处理完成，M0 尚未开始）

已做：

- 以 `fastapi/full-stack-fastapi-template@77e550a`（master）为基线复制出本仓库，**独立 git 历史**，分支 `main`，首个提交为原样模板，便于对照上游 diff。上游完整克隆仍留在 `../full-stack-fastapi-template`，需要比对时用 `diff -r` 或 `git diff --no-index`。
- 修复模板自带的**阻塞性语法错误**：`backend/app/api/deps.py:36` 由 `except InvalidTokenError, ValidationError:` 改为 `except (InvalidTokenError, ValidationError):`。不修则 `import app.main` 直接失败，后续全部无法开始。已用 `python -m compileall` 与 `ruff check` 验证。
- 文档迁入：任务书与规划原本散在 `~/Documents/deepseek-harness/default-workspace/`，现已移动到 `docs/`（见 [`docs/README.md`](docs/README.md)）。
- 依赖已预装：`.venv`（uv 工作区根目录）与 `node_modules`（bun 工作区），两者都在 gitignore 内，**不入库**。
- 跑过一次 `cd frontend && bun run build`，产物落在 `backend/app/frontend/`（gitignore）。**这不是可选项**：`backend/app/main.py` 末尾的 `app.frontend("/", directory=FRONTEND_DIR)` 在导入时就要求该目录存在，否则 `import app.main` 直接抛 `RuntimeError: Frontend directory ... does not exist`。新克隆想跑后端，先跑一次前端构建，或自己 `mkdir -p backend/app/frontend`。已验证 `import app.main` 成功，`title` 仍为模板默认值 `Full Stack FastAPI Project`。

未做（刻意留给开发阶段，按 PLAN §5.1 的 M0 起）：

- 一切业务改造：改名生效（`.env` 的 `PROJECT_NAME`、`index.html` 的 `<title>`、Logo 组件）、前端去模板化、`Event`/`Comment` 模型与接口、时间轴、发布、评论、搜索。
- **Docker 尚未启动**：本机 Docker Desktop 当前未运行，`docker compose up -d db` 前需先启动它；因此 `pytest` 与迁移尚未跑过。
- 未生成前端 OpenAPI 客户端（要等后端起来后再跑 `bash ./scripts/generate-client.sh`）。

### 两个本机环境的坑

- **PyPI 镜像会改写 `uv.lock`**：`~/.config/uv/uv.toml` 把默认索引设成了清华镜像，因此每次 `uv sync` 都会把 `uv.lock` 里数百行 `files.pythonhosted.org` 改写成 `mirrors.tuna.tsinghua.edu.cn`（版本不变，只是 URL）。**不要把这类改动提交**：同步后 `git status` 看到 `uv.lock` 变了，就用 `git stash push -- uv.lock` 或从 HEAD 取回，只提交 `pyproject.toml` 的真实依赖变更。
- **根目录没有 `build` 脚本**：`package.json` 只有 `dev/lint/test/test:ui/email:*`。构建前端要 `cd frontend && bun run build`（PLAN §4.11 里写成根目录 `bun run build`，按实际为准）。

## 4. 开工顺序（M0 起点）

1. 启动 Docker Desktop，然后项目根目录 `docker compose up -d db mailpit`；
2. 后端：`cd backend && uv run bash scripts/prestart.sh && uv run fastapi dev`（8000 端口，`/docs` 能打开即算跑通）；
3. 前端：另开终端在项目根目录 `bun run dev`（5173）；
4. 先按 PLAN §3.2 / §5.2 的 D-2 清单做「改名 + 前端去模板化」，再动后端数据模型——**不要先写业务代码**，先确认模板本身能跑通。

## 5. 命令速查

```bash
# 服务
docker compose up -d db mailpit        # 数据库 + 邮件（Mailpit 界面 8025）
cd backend && uv run fastapi dev       # http://localhost:8000 ，文档 /docs
bun run dev                            # http://localhost:5173 （项目根目录）

# 数据库与示例数据
cd backend && uv run bash scripts/prestart.sh          # 迁移 + 初始超级用户
cd backend && uv run python -m app.seed_demo           # 示例数据（改造后新增，见 PLAN §4.10）

# 生成前端类型（改完后端 schema 后必须跑）
bash ./scripts/generate-client.sh

# 校验
cd backend && uv run bash scripts/test.sh   # pytest + coverage（需 db 已起）
cd backend && uv run ruff check .           # 后端 lint
bun run lint                                # 前端 biome（根目录，过滤到 frontend）
cd frontend && bun run build                # 前端构建 + tsc（改前端必跑，根目录没有这个脚本）
bun run test                                # Playwright（需 8000 与 5173 已启动）
```

端口占用：8000 后端、5173 前端、8080 Adminer、8025 Mailpit、1025 SMTP。前后端同时用 Docker Compose 起会与本地 8000 冲突，二选一。

## 6. 提交约定

- 一个可验证行为一个 commit，格式 `feat(events): 列表接口支持类型筛选` / `fix(ui): ...` / `docs: ...`；
- 只本地提交，不 push、不改远端；
- 每个里程碑跑一遍 `ruff check`、`bun run lint`、必要时 `bun run build` 与 `pytest`，报错先修再继续，不留「先留着」；
- 每天 22:00 按 PLAN §5.3 判定进度，到点不达标就降级，不熬夜重写第二套方案。
