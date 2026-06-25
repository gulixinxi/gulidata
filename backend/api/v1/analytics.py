"""
Analytics API Endpoints

Provides dashboard statistics and overview data.
"""

from typing import Any, Dict, List
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from core.database import get_db
from models.models import File, Archive, Project, Client, Tag, FileStatus

router = APIRouter()


@router.get("")
async def get_analytics(
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """
    Get analytics overview for dashboard.

    Returns:
        {
            "success": true,
            "data": {
                "overview": {
                    "total_files": 100,
                    "total_size": 1024000,
                    "total_projects": 5,
                    "total_clients": 10,
                    "archived_files": 50,
                    "pending_files": 20
                },
                "file_types": [
                    {"type": "pdf", "count": 30, "total_size": 500000}
                ],
                "recent_activity": [
                    {"date": "2024-01-01", "files_archived": 5, "files_scanned": 10, "files_deleted": 2}
                ]
            },
            "message": "OK"
        }
    """
    # Get total files count
    total_files = db.query(func.count(File.id)).scalar() or 0

    # Get total file size
    total_size = db.query(func.sum(File.size)).scalar() or 0

    # Get projects count
    total_projects = db.query(func.count(Project.id)).scalar() or 0

    # Get clients count
    total_clients = db.query(func.count(Client.id)).scalar() or 0

    # Get archived files count
    archived_files = db.query(func.count(File.id)).filter(
        File.status == FileStatus.ARCHIVED
    ).scalar() or 0

    # Get pending files count
    pending_files = db.query(func.count(File.id)).filter(
        File.status == FileStatus.PENDING
    ).scalar() or 0

    # Get file type stats
    file_type_stats = db.query(
        File.file_type,
        func.count(File.id).label('count'),
        func.sum(File.size).label('total_size')
    ).filter(
        File.file_type.isnot(None)
    ).group_by(File.file_type).all()

    file_types = [
        {
            "type": stat[0] or "unknown",
            "count": stat[1] or 0,
            "total_size": stat[2] or 0
        }
        for stat in file_type_stats
    ]

    # Generate recent activity (last 7 days)
    recent_activity = []
    today = datetime.now().date()

    for i in range(7):
        date = today - timedelta(days=i)
        date_str = date.isoformat()

        # Count archived files on this date
        files_archived = db.query(func.count(Archive.id)).filter(
            func.date(Archive.created_at) == date
        ).scalar() or 0

        # Count scanned files (new files created on this date)
        files_scanned = db.query(func.count(File.id)).filter(
            func.date(File.created_at) == date
        ).scalar() or 0

        # Count deleted files
        files_deleted = db.query(func.count(File.id)).filter(
            File.status == FileStatus.DELETED,
            func.date(File.updated_at) == date
        ).scalar() or 0

        recent_activity.append({
            "date": date_str,
            "files_archived": files_archived,
            "files_scanned": files_scanned,
            "files_deleted": files_deleted
        })

    return {
        "success": True,
        "data": {
            "overview": {
                "total_files": total_files,
                "total_size": total_size,
                "total_projects": total_projects,
                "total_clients": total_clients,
                "archived_files": archived_files,
                "pending_files": pending_files
            },
            "file_types": file_types,
            "recent_activity": recent_activity
        },
        "message": "OK"
    }