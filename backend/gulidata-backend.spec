# -*- mode: python ; coding: utf-8 -*-


a = Analysis(
    ['main.py'],
    pathex=['D:\\guli\\projects\\gulidata\\backend', 'D:\\guli\\projects\\gulidata', 'D:\\guli\\projects\\gulidata\\packages'],
    binaries=[],
    datas=[],
    hiddenimports=['api.v1.actions', 'api.v1.ai', 'api.v1.analytics', 'api.v1.archive', 'api.v1.assets', 'api.v1.clients', 'api.v1.duplicates', 'api.v1.favorites', 'api.v1.files', 'api.v1.knowledge_items', 'api.v1.projects', 'api.v1.recent', 'api.v1.rules', 'api.v1.search', 'api.v1.settings', 'api.v1.source_assets', 'api.v1.tags', 'core.config', 'core.database', 'core.runtime', 'models.models', 'repositories', 'schemas.schemas', 'services.archive_service', 'services.asset_search', 'services.asset_service', 'services.model_recommender', 'services.model_setup', 'services.resource_detector', 'services.rule_learner', 'services.scanner', 'services.watcher', 'packages.ai_core.embeddings', 'packages.ai_core.file_processor', 'packages.ai_core.pipeline', 'packages.ai_core.vector_store', 'ai_core.embeddings', 'ai_core.file_processor', 'ai_core.pipeline', 'ai_core.vector_store'],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=['chromadb', 'cv2', 'dask', 'easyocr', 'fitz', 'matplotlib', 'onnxruntime', 'openpyxl', 'paddle', 'paddleocr', 'pandas', 'scipy', 'sentence_transformers', 'sklearn', 'tensorflow', 'torch', 'torchvision', 'transformers', 'yt_dlp'],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name='gulidata-backend',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=True,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
