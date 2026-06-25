"""
Duplicates API Endpoints

Handles duplicate file detection and management.
"""

from typing import Any, Dict, List
from collections import defaultdict

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from core.database import get_db
from models.models import File, FileStatus

router = APIRouter()


@router.get("")
async def get_duplicates(
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """
    Get duplicate file groups.

    Returns:
        {
            "success": true,
            "data": {
                "groups": [
                    {
                        "id": "group-1",
                        "files": [
                            {"id": "f1", "name": "合同.pdf", "path": "/path/f1.pdf", "size": 1024, "hash": "abc", "created_at": "..."}
                        ],
                        "total_size": 3072,
                        "file_count": 3
                    }
                ],
                "total_groups": 5,
                "total_wasted_space": 10240
            }
        }
    """
    # Get all files with the same hash (duplicates)
    hash_groups = db.query(
        File.hash,
        func.count(File.id).label('count')
    ).filter(
        File.hash.isnot(None),
        File.hash != ''
    ).group_by(File.hash).having(func.count(File.id) > 1).all()

    groups = []
    total_wasted_space = 0

    for hash_value, count in hash_groups:
        if count <= 1:
            continue

        # Get all files with this hash
        files_with_hash = db.query(File).filter(File.hash == hash_value).all()

        if len(files_with_hash) <= 1:
            continue

        files = []
        total_size = 0

        for f in files_with_hash:
            files.append({
                "id": f.id,
                "name": f.name,
                "path": f.path,
                "size": f.size,
                "hash": f.hash,
                "created_at": f.created_at.isoformat() if f.created_at else None,
            })
            total_size += f.size

        # Wasted space is all but one copy
        wasted = total_size - files[0]["size"] if files else 0
        total_wasted_space += wasted

        groups.append({
            "id": hash_value,
            "files": files,
            "total_size": total_size,
            "file_count": len(files)
        })

    return {
        "success": True,
        "data": {
            "groups": groups,
            "total_groups": len(groups),
            "total_wasted_space": total_wasted_space
        },
        "message": "OK"
    }