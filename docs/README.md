# 文档索引

当前 `docs/` 目录里最常用的文档如下。

## 桌面壳

- `pc-main-transformation.md`：PC 主端化需求、阶段计划、验收口径和推广形态建议
- `desktop-shell-implementation.md`：桌面壳能力设计、当前实现状态、命令约定
- `desktop-shell-windows-setup.md`：Windows 机器缺 `rustc` / `cargo` 时的最短恢复路径
- `beta-web-desktop-alignment.md`：网页端 / 桌面端 Beta 对齐矩阵与执行顺序

建议命令顺序：

```powershell
npm run desktop:doctor
npm run desktop:preflight
npm run desktop:dev
```

## 测试与验收

- `QA_TEST_PLAN.md`：测试计划
- `CODEX_TEST_REPORT.md`：阶段测试记录
- `UI_AUDIT_CHECKLIST.md`：界面审查清单
- `BUG_REPORT_TEMPLATE.md`：问题反馈模板
