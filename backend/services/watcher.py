"""
文件监听服务 (V1-WATCH-002)

使用 watchdog 监控指定目录的文件变化。
支持:
- 监控 Downloads、Desktop、用户自定义目录
- 文件创建、修改事件触发处理
- 事件去重和批量处理
- 作为后台任务运行
"""

import logging
from pathlib import Path
from typing import Set, Callable, Optional
from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler, FileSystemEvent

logger = logging.getLogger(__name__)


class FileEventHandler(FileSystemEventHandler):
    """文件事件处理器"""

    def __init__(self, on_file_created: Callable[[str], None] = None,
                 on_file_modified: Callable[[str], None] = None):
        self.on_file_created = on_file_created
        self.on_file_modified = on_file_modified
        self._processed_files: Set[str] = set()

    def on_created(self, event: FileSystemEvent):
        if not event.is_directory:
            logger.info(f"文件创建: {event.src_path}")
            self._processed_files.add(event.src_path)
            if self.on_file_created:
                self.on_file_created(event.src_path)

    def on_modified(self, event: FileSystemEvent):
        if not event.is_directory:
            # 防止同一事件触发多次
            if event.src_path not in self._processed_files:
                logger.info(f"文件修改: {event.src_path}")
                self._processed_files.add(event.src_path)
                if self.on_file_modified:
                    self.on_file_modified(event.src_path)

    def clear_processed(self, file_path: Optional[str] = None):
        """清除已处理文件记录"""
        if file_path:
            self._processed_files.discard(file_path)
        else:
            self._processed_files.clear()


class FileWatcherService:
    """文件监听服务"""

    def __init__(self):
        self._observer: Optional[Observer] = None
        self._watch_paths: list[str] = []
        self._handler: Optional[FileEventHandler] = None

    def start(self, watch_paths: list[str],
              on_file_created: Callable[[str], None] = None,
              on_file_modified: Callable[[str], None] = None):
        """
        启动文件监听

        Args:
            watch_paths: 要监控的目录列表
            on_file_created: 文件创建时的回调
            on_file_modified: 文件修改时的回调
        """
        if self._observer is not None:
            logger.warning("Watcher 已启动，请先停止")
            return

        self._watch_paths = list(watch_paths)
        self._handler = FileEventHandler(on_file_created, on_file_modified)
        self._observer = Observer()

        for path in watch_paths:
            path_obj = Path(path)
            if path_obj.exists() and path_obj.is_dir():
                self._observer.schedule(self._handler, str(path_obj), recursive=True)
                logger.info(f"监控目录: {path}")
            else:
                logger.warning(f"目录不存在或不是目录: {path}")

        self._observer.start()
        logger.info("文件监听服务已启动")

    def stop(self):
        """停止文件监听"""
        if self._observer:
            self._observer.stop()
            self._observer.join()
            self._observer = None
            logger.info("文件监听服务已停止")

    def add_watch_path(self, path: str):
        """动态添加监控路径"""
        if self._observer is None:
            raise RuntimeError("Watcher 未启动")

        path_obj = Path(path)
        if path_obj.exists() and path_obj.is_dir():
            self._observer.schedule(self._handler, str(path_obj), recursive=True)
            self._watch_paths.append(path)
            logger.info(f"添加监控目录: {path}")
        else:
            raise ValueError(f"目录不存在或不是目录: {path}")

    def remove_watch_path(self, path: str):
        """移除监控路径（需要重启服务才能生效）"""
        if path in self._watch_paths:
            self._watch_paths.remove(path)
            logger.info(f"移除监控路径（下次启动生效）: {path}")
        else:
            logger.warning(f"监控路径不存在: {path}")

    def is_running(self) -> bool:
        """检查监听服务是否正在运行"""
        return self._observer is not None and self._observer.is_alive()

    @property
    def watch_paths(self) -> list[str]:
        """获取当前监控的路径列表"""
        return list(self._watch_paths)


# 全局单例
_watcher_service: Optional[FileWatcherService] = None


def get_watcher_service() -> FileWatcherService:
    """获取文件监听服务单例"""
    global _watcher_service
    if _watcher_service is None:
        _watcher_service = FileWatcherService()
    return _watcher_service
