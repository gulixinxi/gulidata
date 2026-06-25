# GuliData Heavy AI Bundle

## Purpose

The default PC package is a slim desktop bundle. It excludes optional local AI
dependencies and falls back to lightweight hash embeddings and database search.

The heavy AI bundle is a separate build mode for offline semantic search and
local embedding support. It is opt-in because it brings large native
dependencies such as PyTorch and ChromaDB.

## Commands

Run the preflight first:

```powershell
npm run backend:setup:heavy-ai
npm run backend:doctor:heavy-ai
```

Build only the heavy backend executable:

```powershell
npm run backend:build:exe:heavy-ai
```

Build the full heavy AI PC installer:

```powershell
npm run desktop:build:heavy-ai
```

The normal commands stay slim:

```powershell
npm run backend:build:exe
npm run desktop:build
```

## Required Runtime Imports

The heavy AI preflight requires these modules to import successfully:

- `torch`
- `transformers`
- `sentence_transformers`
- `chromadb`

Optional modules are reported but do not block:

- `sklearn`
- `onnxruntime`
- `cv2`
- `paddleocr`

## Current Machine Status

On the current Windows machine, the heavy bundle is blocked by native dependency
issues:

- `torch`, `transformers`, and `sentence_transformers` fail while loading
  `torch/lib/c10.dll`.
- `chromadb` fails with the installed NumPy 2.x runtime.
- `paddleocr` is not installed.

The slim desktop package is unaffected.

## Recommended Dependency Lane

Use a dedicated Python environment for the heavy bundle instead of the global
Python installation. Pin a compatible CPU-only stack, then run the preflight.

Suggested baseline:

```text
python 3.11.x
numpy < 2
torch CPU build compatible with Python 3.11 and Windows
transformers
sentence-transformers
chromadb compatible with the selected numpy version
```

The helper script creates `D:/guli/projects/gulidata/.venv-heavy-ai` by default
and installs:

- backend runtime dependencies needed by PyInstaller
- file watcher / scheduled scan dependencies (`watchdog`, `apscheduler`)
- `pyinstaller`
- CPU-only `torch`
- `numpy==1.26.4`
- `transformers`, `sentence-transformers`, `chromadb`, `scikit-learn`,
  and `onnxruntime`

Override paths when needed:

```powershell
$env:GULIDATA_HEAVY_AI_VENV="D:/custom/heavy-ai-venv"
$env:GULIDATA_BACKEND_PYTHON="D:/custom/heavy-ai-venv/Scripts/python.exe"
```

Keep OCR engines such as PaddleOCR as a later optional lane unless the package
must include offline OCR.

## Build Behavior

The slim build excludes heavy AI modules by default.

The heavy build sets:

```text
GULIDATA_BACKEND_BUNDLE_HEAVY_AI=1
GULIDATA_ENABLE_SENTENCE_TRANSFORMERS=1
GULIDATA_DISABLE_VECTOR_SEARCH=0
```

The heavy build also runs preflight before PyInstaller so broken native
dependencies fail quickly with a readable diagnosis.

Heavy build scripts auto-detect the project venv. The default slim build does
not use it and remains small.

Heavy PyInstaller builds reuse the previous analysis cache by default to reduce
repeat build time. Force a clean heavy build when diagnosing packaging issues:

```powershell
$env:GULIDATA_PYINSTALLER_CLEAN="1"
npm run backend:build:exe:heavy-ai
```
