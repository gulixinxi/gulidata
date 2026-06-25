# backend 主链路真实化设计

Date: 2026-05-23
Status: draft

## 背景

`backend/main.py` 所有端点使用内存 mock 数据。`backend/api/v1/` 下各 router 是独立存根，从未接入。两个问题需要同时解决：(1) 建立 repository 层打通数据库；(2) 统一路由注册消除双轨。

## 决策

- **repository 优先于 service**：先让数据层真实可用，再往上封装业务逻辑
- **api/v1 作为真实数据锚点**：main.py 最终降级为仅做 app 启动和路由汇总
- **Alembic 管理 schema**：初始迁移 + 后续 schema 变更
- **Alembic 直连 PostgreSQL**：开发机直连 5432，不走 proxy

---

## 第一步：修复 Base 重复声明（Bug Fix）

**文件**: `backend/core/database.py`

现状：`core/database.py` 和 `models/models.py` 各自声明 `Base = declarative_base()`，导致 ORM relationships 失效。

修复方案：
```python
# backend/core/database.py
# 删除 Base = declarative_base() 整行
# 改为从 models.models 导入：
from models.models import Base
```

---

## 第二步：数据库初始化

### 当前状态

PostgreSQL 尚未在开发机上安装完毕。**开发阶段使用 SQLite**，生产阶段切换 PostgreSQL。

### 目录结构

```
backend/
├── data/                  # SQLite 本地开发数据库
│   └── gulidata_dev.db
├── migrations/            # Alembic 迁移目录（直连 PostgreSQL 时使用）
```

### SQLite 初始化（开发阶段，先跑通）

```python
# backend/core/database.py
import os

if os.getenv("DATABASE_URL") and "localhost" not in os.getenv("DATABASE_URL", ""):
    # 生产：直连 PostgreSQL
    database_url = os.getenv("DATABASE_URL")
    engine = create_engine(database_url, pool_pre_ping=True, ...)
else:
    # 开发：SQLite
    sqlite_path = Path(__file__).parent.parent / "data" / "gulidata_dev.db"
    sqlite_path.parent.mkdir(exist_ok=True)
    engine = create_engine(f"sqlite:///{sqlite_path}", connect_args={"check_same_thread": False})
```

### Alembic 初始化（DB 就绪后执行）

```bash
cd backend
alembic init migrations
# 修改 alembic.ini sqlalchemy.url = postgresql://postgres:postgres@localhost:5432/gulidata
alembic revision --autogenerate -m "init all tables"
alembic upgrade head
```

### 归档存储路径

默认根目录：`/gulidata/archives/`
可配置 via `.env`：`ARCHIVE_ROOT=/自定义路径/`

逻辑：
- 文件被归档时，复制/移动到 `$ARCHIVE_ROOT/<year>/<project>/<file_name>`
- 数据库只记录 `archived_path`，不记录原始文件内容

---

## 第三步：Repository 层

每张表一个 repository，放在 `backend/repositories/`：

```
backend/repositories/
├── __init__.py
├── base.py          # 通用 CRUD 基类
├── file.py          # FileRepo
├── project.py       # ProjectRepo
├── client.py        # ClientRepo
├── tag.py           # TagRepo
├── archive.py       # ArchiveRepo
├── suggestion.py    # SuggestionRepo
└── rule.py          # RuleRepo
```

### base.py（通用 CRUD）

```python
from sqlalchemy.orm import Session
from typing import Generic, TypeVar, Type, List, Optional
from models.models import Base

ModelType = TypeVar("ModelType", bound=Base)

class BaseRepo(Generic[ModelType]):
    def __init__(self, db: Session, model: Type[ModelType]):
        self._db = db
        self._model = model

    def get(self, id: str) -> Optional[ModelType]: ...
    def list_all(self, skip: int = 0, limit: int = 100) -> List[ModelType]: ...
    def create(self, obj: ModelType) -> ModelType: ...
    def update(self, obj: ModelType) -> ModelType: ...
    def delete(self, id: str) -> bool: ...
```

### FileRepo 特有方法

```python
class FileRepo(BaseRepo[File]):
    def list_by_status(self, status: str, skip: int = 0, limit: int = 100) -> List[File]: ...
    def list_by_project(self, project_id: str, skip: int = 0, limit: int = 100) -> List[File]: ...
    def update_status(self, file_id: str, status: str) -> Optional[File]: ...
    def count_by_status(self) -> dict: ...
```

### ArchiveRepo 特有方法

```python
class ArchiveRepo(BaseRepo[Archive]):
    def list_by_project(self, project_id: str, skip: int = 0, limit: int = 100) -> List[Archive]: ...
    def create_archive(self, file: File, archived_path: str, operation: str, project_id, client_id) -> Archive: ...
```

---

## 第四步：路由接入（消除双轨）

### 4a. main.py 改为纯启动文件

```python
# backend/main.py
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api.v1 import files, archive, search, projects, clients, tags, rules, actions, ai, settings

app = FastAPI(title="GuliData API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

app.include_router(files.router, prefix="/api/v1", tags=["files"])
app.include_router(archive.router, prefix="/api/v1", tags=["archive"])
app.include_router(search.router, prefix="/api/v1", tags=["search"])
app.include_router(projects.router, prefix="/api/v1", tags=["projects"])
app.include_router(clients.router, prefix="/api/v1", tags=["clients"])
app.include_router(tags.router, prefix="/api/v1", tags=["tags"])
app.include_router(rules.router, prefix="/api/v1", tags=["rules"])
app.include_router(actions.router, prefix="/api/v1", tags=["actions"])
app.include_router(ai.router, prefix="/api/v1", tags=["ai"])
app.include_router(settings.router, prefix="/api/v1", tags=["settings"])

@app.get("/api/v1/health")
async def health():
    return {"status": "ok", "service": "gulidata"}
```

### 4b. 各 router 注入真实 repository

以 `files.py` `/confirm` 为例：

```python
@router.post("/confirm")
async def confirm_files(
    request: ConfirmRequest,
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    repo = FileRepo(db)
    action_map = {"organize": "organized", "archive": "archived", "delete": "deleted"}
    affected = 0
    for file_id in request.file_ids:
        file = repo.get(file_id)
        if not file:
            continue
        file.status = FileStatus(action_map[request.action])
        repo.update(file)
        affected += 1
    return {"success": True, "data": {"processed": affected, "results": []}}
```

---

## 第五步：逐链路替换 mock（优先级顺序）

| 优先级 | 端点 | 现状 | 目标 |
|--------|------|------|------|
| P1 | `GET /api/v1/files` | mock list | `FileRepo.list_by_status()` |
| P1 | `POST /api/v1/files/confirm` | mock status 改写 | `FileRepo.update_status()` |
| P1 | `POST /api/v1/archives` | mock 数据写入 | `ArchiveRepo.create_archive()` |
| P1 | `GET /api/v1/archives` | mock list | `ArchiveRepo.list_by_project()` |
| P2 | `GET /api/v1/search` | mock results | 集成 `packages/ai-core` 向量搜索 |
| P2 | `GET /api/v1/projects` | mock list | `ProjectRepo.list_all()` |
| P2 | `GET /api/v1/clients` | mock list | `ClientRepo.list_all()` |
| P3 | `GET /api/v1/analytics` | mock 计算 | 聚合查询 |
| P3 | `GET /api/v1/duplicates` | mock | `FileRepo.find_duplicates_by_hash()` |

---

## 第六步：统一响应格式

所有 api/v1 端点返回结构统一为：

```python
# 成功
{"success": True, "data": {...}, "message": "..."}
# 错误
{"success": False, "message": "错误描述", "data": None}
```

---

## 第七步：Seed 演示数据

初始迁移后自动创建以下演示数据：

**Projects:**
- 年度总结 (id: p1)
- 客户A项目 (id: p2)
- 技术选型 (id: p3)

**Clients:**
- 谷粒科技 (id: c1)
- 客户A (id: c2)

**Sample Files (用于演示扫描结果):**
- 项目方案.docx — 路径 `uploads/demo/项目方案.docx`，status=pending
- 数据报表.xlsx — 路径 `uploads/demo/数据报表.xlsx`，status=pending
- 会议纪要.pdf — 路径 `uploads/demo/会议纪要.pdf`，status=organized
- 产品图片.jpg — 路径 `uploads/demo/产品图片.jpg`，status=pending
- 合同模板.docx — 路径 `uploads/demo/合同模板.docx`，status=archived
- 财务数据.xlsx — 路径 `uploads/demo/财务数据.xlsx`，status=pending
- 培训视频.mp4 — 路径 `uploads/demo/培训视频.mp4`，status=pending
- 备份文件.zip — 路径 `uploads/demo/备份文件.zip`，status=duplicate

Seed 数据通过 Alembic migration 生成（`ops.py` 或 `env.py` 中注入）。