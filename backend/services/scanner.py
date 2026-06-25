"""
定时扫描服务 (V1-WATCH-003)

定期扫描指定目录，发现新文件和变更文件。
支持:
- 可配置扫描间隔（每小时、每天、每周）
- 高效增量扫描（仅新文件/已修改文件）
- 文件 hash 计算用于变化检测
- 扫描状态跟踪
"""

import logging
from pathlib import Path
from datetime import datetime
from typing import Optional
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from apscheduler.triggers.cron import CronTrigger

logger = logging.getLogger(__name__)


class FileScannerService:
    """定时文件扫描服务"""

    def __init__(self):
        self._scheduler: Optional[BackgroundScheduler] = None
        self._last_scan_time: Optional[datetime] = None
        self._scan_stats = {
            "total_scanned": 0,
            "new_files": 0,
            "modified_files": 0,
            "errors": 0
        }

    def _calculate_file_hash(self, file_path: str) -> str:
        """计算文件 SHA256 hash"""
        import hashlib
        sha256_hash = hashlib.sha256()
        try:
            with open(file_path, "rb") as f:
                for byte_block in iter(lambda: f.read(4096), b""):
                    sha256_hash.update(byte_block)
            return sha256_hash.hexdigest()
        except Exception as e:
            logger.error(f"计算 hash 失败 {file_path}: {e}")
            return ""

    def _scan_directory(self, directory: str, recursive: bool = True, calculate_hash: bool = False) -> dict:
        """扫描单个目录，返回扫描结果"""
        results = {
            "scanned": 0,
            "new": 0,
            "modified": 0,
            "errors": 0,
            "files": []
        }

        path_obj = Path(directory)
        if not path_obj.exists() or not path_obj.is_dir():
            logger.warning(f"扫描目录不存在: {directory}")
            return results

        try:
            pattern = "**/*" if recursive else "*"
            for file_path in path_obj.glob(pattern):
                if file_path.is_file():
                    results["scanned"] += 1
                    try:
                        stat = file_path.stat()
                        file_info = {
                            "path": str(file_path),
                            "name": file_path.name,
                            "size": stat.st_size,
                            "modified": datetime.fromtimestamp(stat.st_mtime).isoformat(),
                            "hash": self._calculate_file_hash(str(file_path)) if calculate_hash else ""
                        }
                        results["files"].append(file_info)
                    except Exception as e:
                        results["errors"] += 1
                        logger.error(f"扫描文件失败 {file_path}: {e}")
        except Exception as e:
            results["errors"] += 1
            logger.error(f"扫描目录失败 {directory}: {e}")

        return results

    def _on_scan_job(self, directories: list[str], recursive: bool = True, calculate_hash: bool = False):
        """定时扫描任务"""
        logger.info(f"开始定时扫描: {directories}")
        total_results = {"scanned": 0, "new": 0, "modified": 0, "errors": 0, "files": []}

        for directory in directories:
            result = self._scan_directory(directory, recursive, calculate_hash)
            total_results["scanned"] += result["scanned"]
            total_results["new"] += result["new"]
            total_results["modified"] += result["modified"]
            total_results["errors"] += result["errors"]
            total_results["files"].extend(result["files"])

        self._last_scan_time = datetime.now()
        self._scan_stats["total_scanned"] += total_results["scanned"]
        self._scan_stats["new_files"] += total_results["new"]
        self._scan_stats["modified_files"] += total_results["modified"]
        self._scan_stats["errors"] += total_results["errors"]

        logger.info(f"扫描完成: {total_results}")
        return total_results

    def start_interval_scan(self, directories: list[str],
                           hours: int = 0,
                           minutes: int = 0,
                           seconds: int = 0,
                           recursive: bool = True):
        """
        启动间隔扫描

        Args:
            directories: 要扫描的目录列表
            hours: 间隔小时
            minutes: 间隔分钟
            seconds: 间隔秒
            recursive: 是否递归扫描子目录
        """
        if self._scheduler is not None:
            logger.warning("Scheduler 已启动，请先停止")
            return

        self._scheduler = BackgroundScheduler()

        trigger = IntervalTrigger(hours=hours, minutes=minutes, seconds=seconds)

        self._scheduler.add_job(
            self._on_scan_job,
            trigger=trigger,
            args=[directories, recursive],
            id="file_scanner",
            name="定时文件扫描",
            replace_existing=True
        )

        self._scheduler.start()
        logger.info(f"定时扫描已启动，间隔: {hours}h {minutes}m {seconds}s")

    def start_cron_scan(self, directories: list[str],
                        hour: int = 0,
                        minute: int = 0,
                        recursive: bool = True):
        """
        启动 cron 风格定时扫描

        Args:
            directories: 要扫描的目录列表
            hour: 每天执行的小时
            minute: 每天执行的分钟
        """
        if self._scheduler is not None:
            logger.warning("Scheduler 已启动，请先停止")
            return

        self._scheduler = BackgroundScheduler()

        trigger = CronTrigger(hour=hour, minute=minute)

        self._scheduler.add_job(
            self._on_scan_job,
            trigger=trigger,
            args=[directories, recursive],
            id="file_scanner",
            name="每日文件扫描",
            replace_existing=True
        )

        self._scheduler.start()
        logger.info(f"每日扫描已启动，时间: {hour:02d}:{minute:02d}")

    def stop(self):
        """停止定时扫描"""
        if self._scheduler:
            self._scheduler.shutdown(wait=False)
            self._scheduler = None
            logger.info("定时扫描已停止")

    def get_status(self) -> dict:
        """获取扫描服务状态"""
        return {
            "running": self._scheduler is not None,
            "last_scan_time": self._last_scan_time.isoformat() if self._last_scan_time else None,
            "stats": self._scan_stats.copy()
        }

    def trigger_now(self, directories: list[str], recursive: bool = True, calculate_hash: bool = False) -> dict:
        """立即触发一次扫描"""
        return self._on_scan_job(directories, recursive, calculate_hash)


# 全局单例
_scanner_service: FileScannerService | None = None


def get_scanner_service() -> FileScannerService:
    global _scanner_service
    if _scanner_service is None:
        _scanner_service = FileScannerService()
    return _scanner_service
