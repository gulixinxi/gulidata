# 谷粒资料宝桌面端构建与运行排障备忘

最后更新：2026-06-14

这份备忘记录本次已经跑通的桌面端构建、静态预览、本地后端、Ollama 本地模型排障结论。后续如果再次遇到白屏、菜单卡死、构建卡住或本地模型不显示，优先按这里复核，不要先盲目更换启动方式。

## 当前稳定基线

- 静态预览模式可用：前端静态页面由 `http://127.0.0.1:3000` 提供。
- 后端可用：桌面端 API 指向 `http://127.0.0.1:3001`。
- Ollama 可用：本地模型 API 指向 `http://127.0.0.1:11434`。
- 已检测模型：`qwen2.5:1.5b`、`qwen2.5:0.5b`。
- 桌面壳当前可加载静态预览页面，菜单点击不应再因为 API 走错地址而卡住。
- `next dev` 的 `spawn EPERM` 暂不作为当前交付主线，除非明确回到开发热更新模式排查。

## 正常打包顺序

在产品目录执行：

```powershell
cd D:/guli/projects/gulidata/products/gulidata
npm run desktop:doctor
npm run desktop:preflight
npm run desktop:build
```

`desktop:build` 会先构建后端可执行文件，再调用 Tauri 打包。Tauri 的 `beforeBuildCommand` 会调用：

```powershell
npm run desktop:build:web
```

`desktop:build:web` 会设置桌面静态导出所需环境：

```text
GULIDATA_DESKTOP_EXPORT=1
NEXT_PUBLIC_GULIDATA_API_ORIGIN=http://127.0.0.1:3001
```

这一步的产物是 `products/gulidata/out`，Tauri 打包配置读取 `../out`。

## 服务拓扑

| 端口 | 服务 | 用途 | 注意 |
| --- | --- | --- | --- |
| `3000` | Python 静态服务或 Tauri dev web | 提供 `out` 静态页面 | 不要重复启动第二个 3000 服务 |
| `3001` | Gulidata 后端 | 提供 `/api/v1/*` | 前端必须显式指向这个 API origin |
| `11434` | Ollama | 本地模型检测和推理 | 必须能返回 `/api/tags` |

快速验证：

```powershell
Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:3000" | Select-Object StatusCode
Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:3001/api/v1/settings/model-runtime" -Headers @{Origin="http://127.0.0.1:3000"} | Select-Object StatusCode,Content
Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:11434/api/tags" | Select-Object StatusCode,Content
```

## 已确认问题原因

### 1. Next 构建看似卡死

现象：`npm run desktop:build:web` 卡在 Next 自身构建阶段，长时间无输出。

本次真实原因：Next build 在清理 `.next` 时被 Windows 权限拦住，出现 `EPERM` / `Access denied`。在受限运行环境里，即使新建文件也可能删不掉，Next 的 Windows 删除重试逻辑会表现得像卡死。

处理原则：

- 不要反复换 3000 启动方式。
- 先确认 `.next` / `out` 是否被权限、杀毒、文件占用拦住。
- 当前 `scripts/desktop-next-build.mjs` 已经改为直接调用 Next CLI，并对 `.next` / `out` 做受控清理和 `icacls` 权限修复。
- 如果仍然卡住，优先换到正常用户权限或管理员终端执行构建，而不是继续改服务启动方式。

### 2. `next dev` 报 `spawn EPERM`

现象：开发热更新模式无法启动。

当前结论：这不是静态预览和正式打包的主阻塞。静态预览已经通过 `out` + 3000 服务跑通，正式打包走静态导出。除非要恢复热更新开发体验，否则暂不扩大排查。

### 3. 3000 访问不到

本次验证过的检查顺序：

```powershell
Test-Path "D:/guli/projects/gulidata/products/gulidata/out"
Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue
Get-Process python -ErrorAction SilentlyContinue
Get-Content -LiteralPath "D:/guli/projects/gulidata/py-web.out.log" -Tail 80 -ErrorAction SilentlyContinue
Get-Content -LiteralPath "D:/guli/projects/gulidata/py-web.err.log" -Tail 80 -ErrorAction SilentlyContinue
```

结论：

- `out` 存在才有静态页面可服务。
- 3000 只能保留一个确认属于当前项目的服务。
- 不要盲杀 `python`、`node`、`cmd`。

### 4. 桌面端菜单点击卡死或右侧无变化

本次根因：桌面壳加载 `http://127.0.0.1:3000`，但前端 API 如果走相对路径 `/api/v1`，请求会打到 3000 静态服务，结果接口 404 或无响应，表现为菜单点击后页面不更新。

已修复点：

- 前端 API origin 使用 `NEXT_PUBLIC_GULIDATA_API_ORIGIN=http://127.0.0.1:3001`。
- 后端 CORS 放行 `http://127.0.0.1:3000` 和 `http://127.0.0.1:3001`。
- 桌面桥接在 `127.0.0.1:3000` 静态预览模式下不再强制 reload，避免窗口消失或 WebView2 子进程残留。

### 5. 从临时目录启动对正式版的影响

临时目录启动通常来自 Tauri debug/dev 流程，例如 `cargo-target/debug/gulidata-shell.exe`。它只影响当前调试会话，不会自动更新用户已经安装的正式版本。

结论：

- 临时目录验证通过，说明当前源码和静态预览路径可用。
- 要让正式安装包也包含修复，必须重新执行 `npm run desktop:build` 并安装新的产物。
- 如果正式版仍白屏或卡死，先确认它是否还是旧包，而不是继续改临时预览服务。

### 6. PowerShell `0xe0434352` 异常

现象：出现 `pwsh.exe - 应用程序错误`，异常码 `0xe0434352`。

当前判断：这是 PowerShell/.NET 宿主异常，不是前端业务代码本身的直接报错。遇到时优先保留当时日志，再重新从正常终端执行构建或启动命令。

## Ollama 本地模型不显示

本次真实原因：模型文件在 `D:/Ollama/models`，但运行中的 Ollama 没有设置 `OLLAMA_MODELS`，默认读取的是用户目录下的空模型池，因此：

- `ollama list` 返回空。
- `http://127.0.0.1:11434/api/tags` 返回 `{"models":[]}`。
- 后端 `/api/v1/settings/model-runtime` 返回 `detected_models: []`。
- 桌面端本地模型页自然不显示 `qwen2.5:0.5b` 和 `qwen2.5:1.5b`。

修复命令：

```powershell
[Environment]::SetEnvironmentVariable("OLLAMA_MODELS", "D:\Ollama\models", "User")
$env:OLLAMA_MODELS = "D:\Ollama\models"
Get-Process ollama* -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -in @("ollama", "ollama app") } | Stop-Process -Force
Start-Process -FilePath (Get-Command ollama).Source -ArgumentList "serve" -WindowStyle Hidden -WorkingDirectory "D:\Ollama"
```

修复后验证：

```powershell
ollama list
Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:11434/api/tags" | Select-Object StatusCode,Content
Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:3001/api/v1/settings/model-runtime" -Headers @{Origin="http://127.0.0.1:3000"} | Select-Object StatusCode,Content
```

预期：

- `ollama list` 能看到 `qwen2.5:1.5b` 和 `qwen2.5:0.5b`。
- `/api/tags` 返回两个模型。
- `/model-runtime` 返回 `detected_models` 包含两个模型。

如果设置页保留旧的“模型尚未下载”提示，重新验证一次模型即可刷新状态：

```powershell
$body = @{ source = "local"; provider = "local"; model = "qwen2.5:1.5b"; base_url = "http://127.0.0.1:11434" } | ConvertTo-Json
Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:3001/api/v1/settings/model-verify" -Method POST -Headers @{Origin="http://127.0.0.1:3000"; "Content-Type"="application/json"} -Body $body
```

## 打包前系统依赖注意

只有出现匹配症状时才处理，不要每次都重装：

- `0xC0000135` 或缺 `vcruntime140_1.dll`：安装 Microsoft Visual C++ 2015-2022 Redistributable x64，然后重启。
- WebView2 相关闪退、空白或损坏：修复或重装 Microsoft Edge WebView2 Runtime Evergreen。
- 构建期被杀毒拦截：临时关闭实时保护或把项目目录加入信任，但打包后要恢复防护。
- Node 版本差异导致依赖异常：优先按 `package.json` 和锁文件使用当前项目依赖，不要在没有证据时盲目切 Node。
- 路径问题：正式构建建议放在短英文路径；本项目当前路径是英文路径，可继续使用。

## 不要做的事

- 不要在 3000 已经返回 200 时再次启动第二个 3000 服务。
- 不要盲杀所有 `python`、`node`、`cmd`、`pwsh`。
- 不要把浏览器能打开误认为桌面端一定没问题；桌面端还受 WebView2、Tauri bridge、API origin、CORS 影响。
- 不要把临时目录 debug shell 的成功等同于正式安装包已经更新。
- 不要把 `next dev spawn EPERM` 扩大成当前打包阻塞，除非目标明确切回热更新开发模式。
- 不要在日志或文档里写入真实 API Key。

## 偶发卡死的下一步排查

如果运行总体流畅但偶发卡死，优先收集以下证据：

```powershell
Get-Process gulidata-shell,python,ollama -ErrorAction SilentlyContinue | Select-Object Id,ProcessName,CPU,WorkingSet,StartTime,Responding
Get-Content -LiteralPath "D:/guli/projects/gulidata/gulidata-shell.err.log" -Tail 120 -ErrorAction SilentlyContinue
Get-Content -LiteralPath "D:/guli/projects/gulidata/gulidata-shell.out.log" -Tail 120 -ErrorAction SilentlyContinue
Get-Content -LiteralPath "D:/guli/projects/gulidata/backend-launcher-restart.err.log" -Tail 120 -ErrorAction SilentlyContinue
```

判断方向：

- 如果点击菜单后 API 请求慢或失败，先查 3001 后端和 CORS。
- 如果只在本地模型测试时卡顿，先查 Ollama 是否在首次加载模型、CPU/内存是否被占满。
- 如果窗口无响应但后端正常，查 Tauri/WebView2 日志和前端控制台。
- 如果正式安装版卡而静态预览不卡，优先确认安装包是否已重新打包并安装。

## 最小恢复顺序

当状态乱掉时，按这个顺序恢复：

1. 保留当前 3000 服务，确认 `out` 存在且 3000 返回 200。
2. 确认 3001 后端健康，并且 3000 origin 能访问后端接口。
3. 确认 Ollama `/api/tags` 能返回本地模型。
4. 刷新或重启桌面壳，只终止确认属于 `gulidata-shell` 的进程。
5. 静态预览确认通过后，再决定是否重新打正式安装包。
