# 谷粒资料宝技术交接说明

更新时间：2026-06-19

## 1. 关键目录结构

```text
products/gulidata/app
products/gulidata/components
products/gulidata/lib
products/gulidata/tests
products/gulidata/scripts
```

## 2. 关键页面文件

- `products/gulidata/app/page.tsx`
- `products/gulidata/components/organize/real-organize-mvp.tsx`
- `products/gulidata/app/assets/page.tsx`
- `products/gulidata/app/search/page.tsx`
- `products/gulidata/app/auto-archive/page.tsx`
- `products/gulidata/app/settings/page.tsx`

## 3. 关键组件

- `@/components/onboarding/OnboardingWizard`
- `@/components/onboarding/OnboardingProgressFlow`
- `components/common/status/StatusBadge.tsx`
- `components/common/status/StatusBadgeGroup.tsx`
- `components/common/status/SafetyNotice.tsx`
- `components/common/status/FallbackNotice.tsx`
- `components/common/status/RiskBadge.tsx`
- `products/gulidata/components/settings/WorkspaceSettingsCard.tsx`
- `products/gulidata/components/settings/SettingsStatusPanel.tsx`

## 4. 状态存储 key

请保持以下 key 不变：

- onboarding storage key: `gulidata:onboarding-state:v2`
- organize history key: `gulidata:organize-history:v1`
- assets key: `gulidata:assets:v1`

## 5. 本地整理历史说明

本地整理历史用于保存整理执行记录、fallback 记录和回滚信息。

相关位置：

- `products/gulidata/lib/organize-history.ts`
- `products/gulidata/lib/api/files.ts`

交接要点：

- 本地记录不等于真实文件一定已移动
- fallback 记录会与真实执行记录区分展示
- 回滚记录应保持可追踪

## 6. API adapter 说明

当前前端整理闭环依赖 `products/gulidata/lib/api/files.ts` 的接口适配层。

交接原则：

- 不要在页面里直接散落接口字段映射
- 预览、执行、回滚、历史读取应继续通过统一 adapter 进入
- fallback 状态必须保留明确标识

## 7. fallback 机制说明

当前 fallback 机制用于以下场景：

- 本地文件环境不可用
- 真实接口暂不可用
- 仅需演示主流程

约束：

- fallback / 演示建议不会伪装成真实执行结果
- 资料库里 fallback 数据必须有明确来源状态
- 自动规则推荐只来自确认记录，不会自动接管文件整理

## 8. 测试命令

```bash
npm test
npm run type-check
npm run build
```

## 9. 构建命令

```bash
npm run build
```

如需本地开发或桌面端联调，可参考：

```bash
npm run dev
npm run desktop:dev
```

## 10. 当前已知环境问题

1. Windows 环境下，Playwright runner 仍可能遇到 `spawn EPERM`。
2. 标准 Playwright 浏览器启动依赖本机环境，若本机浏览器或扩展未就绪，runner 可能失败。
3. 当前真实浏览器 smoke 已通过，但更标准的自动化 runner 可能需要单独处理环境。
4. 某些目录下 `.next/types` 需要先构建后再做类型检查，建议保持 `build -> type-check` 或先生成构建产物。
5. 运行时目录可能受到本机杀毒或文件占用影响，构建和 Tauri 相关产物偶发会出现权限问题。

