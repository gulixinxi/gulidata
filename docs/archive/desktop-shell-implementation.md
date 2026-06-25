# 桌面壳能力实现方案

相关索引可见：

- `docs/README.md`

## 目标

让谷粒资料宝在保留现有 Web 工作台的同时，补齐以下桌面能力：

- 打开文件
- 打开所在位置
- 移入系统回收站
- 后续扩展：拖拽导入、系统托盘、开机自启、文件监听常驻

当前仓库已经先补了一层前端抽象：

- `products/gulidata/lib/runtime/local-shell.ts`

页面现在不再直接假定浏览器能操作本地文件，而是优先调用桌面桥接；桥接不存在时自动回退到当前 Web 行为。

## 推荐路线

### 路线 A：Tauri

更适合当前项目，原因：

- 安装包更轻
- Rust command 边界清晰
- 做本地文件能力、系统回收站、打开目录这类操作足够
- 前端仍可继续复用现在的 Next/React 工作台

适合谷粒资料宝这种“本地文件治理工具”。

### 路线 B：Electron

更适合以下情况：

- 后续要大量依赖 Node 生态
- 需要更复杂的 preload / native module
- 团队更熟悉 Electron

如果只是补文件打开、打开目录、回收站，Electron 能做，但相对更重。

## 前端桥接契约

当前前端约定的桌面桥接对象是：

```ts
window.__GULIDATA_DESKTOP__ = {
  openFile(path: string),
  revealInFolder(path: string),
  moveToTrash(path: string),
}
```

页面通过 `runLocalShellAction()` 调用，不直接感知底层是 Tauri 还是 Electron。

这意味着：

- 桌面壳落地时，优先实现这个对象
- 页面层基本不需要再重写

## 当前仓库已落地的准备层

目前已经存在这些落地点：

- 前端动作抽象：`products/gulidata/lib/runtime/local-shell.ts`
- 前端桥接 bootstrap：`products/gulidata/components/desktop-bridge-bootstrap.tsx`
- Tauri 壳层骨架：`products/gulidata/src-tauri/`
- 首页已优先尝试桌面桥接的入口：
  - 打开所在位置
  - 双击文件
  - 单个与批量删除
- 当前已接通的 Tauri command：
  - `reveal_in_folder`
  - `open_file`
  - `move_to_trash`

也就是说，现在不是“从零开始设计”，而是已经进入“补运行环境并逐步接真实 command”的阶段。

## Tauri 实现方式

### 1. 新建壳层

建议目录：

- `desktop/tauri/`

内部包含：

- `src-tauri/`
- 前端入口可直接指向 `products/gulidata`

### 2. Rust commands

至少提供三个 command：

- `open_file(path)`
- `reveal_in_folder(path)`
- `move_to_trash(path)`

推荐行为：

- `open_file`：调用系统默认程序打开文件
- `reveal_in_folder`：Windows 用资源管理器选中文件，macOS 用 Finder reveal，Linux 按桌面环境回退
- `move_to_trash`：不要直接 `delete`，统一走系统回收站

### 3. preload 注入

在前端启动时注入：

```ts
window.__GULIDATA_DESKTOP__ = {
  openFile: (path) => invoke("open_file", { path }),
  revealInFolder: (path) => invoke("reveal_in_folder", { path }),
  moveToTrash: (path) => invoke("move_to_trash", { path }),
}
```

### 4. 安全限制

必须加白名单：

- 仅允许操作 `uploads/`、配置的扫描目录、归档目录
- 禁止任意路径执行危险删除
- 对回收站操作保留审计日志

## Electron 实现方式

### 1. preload 暴露 API

通过 `contextBridge.exposeInMainWorld()` 注入：

```ts
contextBridge.exposeInMainWorld("__GULIDATA_DESKTOP__", {
  openFile: (path) => ipcRenderer.invoke("open-file", path),
  revealInFolder: (path) => ipcRenderer.invoke("reveal-in-folder", path),
  moveToTrash: (path) => ipcRenderer.invoke("move-to-trash", path),
});
```

### 2. main process

推荐 API：

- 打开文件：`shell.openPath(path)`
- 打开所在位置：`shell.showItemInFolder(path)`
- 回收站：`shell.trashItem(path)`

### 3. 权限边界

与 Tauri 一样，主进程必须校验：

- 目标路径是否在允许目录内
- 是否命中工作区或归档目录
- 是否需要额外确认

## 与当前业务的接法

已经可直接接入的入口：

- 首页最近文件双击：优先 `openFile`
- 首页菜单“复制所在目录”：桌面壳存在时优先 `revealInFolder`
- 删除动作：后续可把“标记删除”升级为 `moveToTrash`

建议的渐进顺序：

1. 先接 `revealInFolder`
2. 再接 `openFile`
3. 最后接 `moveToTrash`

原因：

- 打开目录风险最低
- 打开文件体验价值高
- 回收站涉及安全和回滚策略，最后补最稳

## 推荐的下一步开发顺序

### P1：桥接验证

- 已完成：新建桌面壳最小 Demo
- 已完成：接通 `revealInFolder`
- 已完成：首页菜单在桌面环境优先打开目录

### P2：文件打开

- 已完成：接通 `openFile`
- 已完成：首页双击文件在桌面环境优先走系统打开
- 待继续补充：更细的失败提示（程序关联缺失、权限不足）

### P3：系统回收站

- 已接 `moveToTrash`
- 已让首页单个与批量删除在桌面模式下优先走系统回收站，浏览器模式下安全回退到业务状态删除
- 待继续补：更细的操作日志与回滚线索

## 当前结论

如果你问“这部分能力如何实现”，最 practical 的答案是：

**先保留现在的 Web 工作台，外面包一层 Tauri，按 `__GULIDATA_DESKTOP__` 契约逐步接 `revealInFolder -> openFile -> moveToTrash`。**

这样改动最小，风险最低，也最符合谷粒资料宝的产品形态。

## 当前可用自检

前端包现在新增了一个轻量自检入口：

- `npm run desktop:doctor`
- `npm run desktop:preflight`
- `npm run desktop:cargo-check`

它会检查：

- `node`
- `npm`
- `rustc`
- `cargo`
- `npx @tauri-apps/cli --version`
- `src-tauri/tauri.conf.json`
- Tauri 主端配置、内置后端资源、桌面桥接命令、权限能力、静态前端产物和图标资源

如果缺少 Rust / Cargo，会直接给出下一步修复建议，方便在真正运行 `npm run desktop:dev` 前先排障。

其中：

- `desktop:doctor`：检查本机前置、Tauri 主端配置、桌面资源和桥接命令
- `desktop:preflight`：按顺序运行主端自检、Tauri 编译检查、桌面桥接回归、单元测试、`type-check`、`lint` 和生产构建
- `desktop:cargo-check`：直接验证 `src-tauri` 的 Rust 编译状态

在 Windows 下，这些桌面命令现在会优先尝试把 `C:/Users/<user>/.cargo/bin` 自动补进当前进程 PATH，减少“Rust 已安装但终端未刷新”的卡点。

如果当前是 Windows 机器，并且 `doctor` 明确提示缺少 `rustc` / `cargo`，可直接看：

- `docs/desktop-shell-windows-setup.md`
