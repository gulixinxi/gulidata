# 谷粒资料宝 (GuliData)

本地优先的智能资料整理工具，支持 AI 辅助分类、摘要、OCR 搜索和安全归档。

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | Next.js 15 + React + Tailwind CSS |
| 桌面壳 | Tauri 2 (Rust) |
| 后端 | Python FastAPI (PyInstaller 打包) |
| 数据库 | SQLite |
| AI | 支持 Ollama 本地模型 + 云端 OpenAI 兼容 API |

## 快速启动

### Web 开发模式

```bash
cd products/gulidata
npm run dev
# 访问 http://localhost:3000
```

### 桌面开发模式（推荐）

```bash
cd products/gulidata
npm run desktop:dev
# 自动启动 Tauri 桌面窗口 + 前端 + 后端
```

### 诊断

```bash
cd products/gulidata
npm run desktop:doctor    # 检查环境依赖
npm run desktop:preflight  # 前置检查
```

## 构建

### Web 构建

```bash
cd products/gulidata
npm run build
# 输出到 products/gulidata/out/
```

### 桌面构建

```bash
cd products/gulidata
npm run backend:build:exe       # 构建后端 Python exe
node scripts/desktop-tauri-run.mjs build
# 或一键构建: npm run desktop:build
```

### NSIS 安装包构建

```bash
cd products/gulidata
npm run backend:build:exe
node scripts/desktop-tauri-run.mjs build --bundles nsis
```

## 目录结构

```
products/gulidata/
├── app/                  # Next.js App Router 页面
│   ├── page.tsx          # 概览页（首页）
│   ├── organize/        # 整理工作台
│   ├── assets/          # 资料库
│   ├── search/          # AI 搜索
│   ├── auto-archive/     # 自动规则
│   └── ai/              # AI 配置
├── components/          # React 组件
├── lib/                 # 工具函数、API、hooks
├── scripts/             # 构建脚本
└── src-tauri/          # Tauri 桌面壳

backend/
├── main.py              # FastAPI 后端入口
├── api/                 # API 路由
├── services/           # 业务服务
└── data/               # 运行时数据（tmp*, settings.json）

docs/                   # 项目文档
├── prd/                # 产品需求文档
├── plan/                # 路线图、验收清单
├── design/             # UI 设计规范
├── test/               # 测试检查清单
├── release/             # 发布说明
└── customer/           # 客户/销售资料

scripts/                # 项目级脚本
```

## 核心设计原则

### 安全整理

- **确认后才归档**：扫描 → 建议 → 确认 → 归档，文件移动前必须用户确认
- **回滚记录**：每次归档生成回滚记录，可逆向恢复
- **不删除原文件**：默认只归档，不删除

### AI 模式

- **本地优先**：优先使用 Ollama 本地模型，保护隐私
- **云端备用**：支持 OpenAI 兼容 API
- **无 AI 降级**：无 AI 时可使用规则引擎进行基础分类

## 文档索引

- [产品需求文档](docs/prd/gulidata-prd-current.md)
- [路线图](docs/plan/gulidata-roadmap.md)
- [验收清单](docs/plan/gulidata-acceptance.md)
- [测试计划](docs/test/QA_TEST_PLAN.md)
- [桌面构建检查清单](docs/test/desktop-build-checklist.md)

## 下一步开发建议

1. **完善 AI 流程**：本地模型对接、embedding 索引优化
2. **定期整理**：基于规则的定时扫描和归档
3. **移动端适配**：响应式布局优化
4. **多语言**：i18n 国际化框架
