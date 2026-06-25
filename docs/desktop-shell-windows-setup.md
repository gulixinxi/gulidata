# Gulidata 桌面壳 Windows 安装最短路径

这份文档只解决一件事：

**当 Windows 机器缺少 `rustc` / `cargo` 或桌面端交付资源时，如何用最短路径恢复到可开发、可预检状态。**

## 当前机器应具备

`desktop:doctor` 会检查：

- `node`
- `npm`
- `rustc`
- `cargo`
- `@tauri-apps/cli`
- `src-tauri/tauri.conf.json`
- Tauri 主端配置
- 内置后端资源
- 桌面桥接命令
- 权限能力、静态前端产物和图标资源

## 最短恢复路径

### 1. 安装 Rust

访问 Rust 官方安装页并安装默认工具链：

- [https://www.rust-lang.org/tools/install](https://www.rust-lang.org/tools/install)

安装完成后，**关闭并重新打开终端**。

### 2. 验证 Rust 是否进入 PATH

在 `D:/guli/projects/gulidata/products/gulidata` 执行：

```powershell
rustc --version
cargo --version
```

如果两条命令都能返回版本号，说明最核心阻塞已解除。

如果 Rust 已经安装，但当前终端仍然提示找不到 `rustc` / `cargo`，现在也可以直接先运行：

```powershell
npm run desktop:doctor
```

项目会优先尝试把常见的 `C:\Users\Administrator\.cargo\bin` 自动补进当前进程 PATH。

### 3. 运行桌面前置验收

继续执行：

```powershell
npm run desktop:preflight
npm run desktop:cargo-check
```

预期顺序是：

1. `desktop:doctor`
2. `desktop:cargo-check`
3. `test:desktop`
4. `test`
5. `type-check`
6. `lint`
7. `build`

只要这条命令全绿，说明 PC 主端前置、桌面桥接层、核心测试和前端生产构建都已经可用。

### 4. 启动桌面壳

最后执行：

```powershell
npm run desktop:dev
```

## 如果仍然失败，优先看哪里

### `rustc` / `cargo` 找不到

通常先做这两件事：

- 关闭当前终端，重新打开
- 再次执行 `rustc --version` 与 `cargo --version`

如果 Rust 已安装但仍找不到，运行 `npm run desktop:doctor`，脚本会尝试把常见的 Cargo 安装目录临时补进当前进程 PATH。

### `desktop:preflight` 卡在 doctor

直接看：

```powershell
npm run desktop:doctor
```

它会明确指出是哪一项前置没过。

### `desktop:preflight` 过了，但 `desktop:dev` 失败

这时再看：

- `src-tauri/` 的 Rust/Tauri 报错
- 当前系统是否存在额外本地依赖缺失

## 当前仓库里的推荐命令顺序

对这台 Windows 机器，建议以后固定按这个顺序：

```powershell
npm run desktop:doctor
npm run desktop:preflight
npm run desktop:dev
```

这样最省时间，也最容易定位到底是前置没装、桥接回归了，还是 Tauri 运行态本身出错。
