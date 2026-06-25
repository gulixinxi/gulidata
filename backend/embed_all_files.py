"""
Bulk embed all files from database into ChromaDB vector store.
Run once to backfill embeddings for existing files.
"""
import sys
import logging
from pathlib import Path

# Setup paths
sys.path.insert(0, str(Path(__file__).parent.parent))

from core.database import SessionLocal
from repositories import FileRepo
from packages.ai_core.pipeline import embed_file
from packages.ai_core.vector_store import VectorStore

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(message)s')
logger = logging.getLogger(__name__)

def main():
    db = SessionLocal()
    file_repo = FileRepo(db)

    # Count total files
    total = file_repo.count()
    logger.info(f"Found {total} files to process")

    embedded = 0
    failed = 0
    skipped = 0
    processed = 0

    # Paginate through all files (batch of 100)
    batch_size = 100
    offset = 0

    while offset < total:
        files = file_repo.list_all(skip=offset, limit=batch_size)
        if not files:
            break

        for file in files:
            if not file.path or not Path(file.path).exists():
                logger.info(f"Skipping {file.id}: path does not exist on disk ({file.path})")
                skipped += 1
                continue

            metadata = {
                "file_name": file.name,
                "file_type": file.file_type or "unknown",
                "project_id": file.project_id or "",
                "client_id": file.client_id or "",
                "status": file.status.value if file.status else "PENDING",
            }

            try:
                success = embed_file(file.id, file.path, metadata)
                if success:
                    embedded += 1
                    logger.info(f"[{processed+1}/{total}] Embedded: {file.name}")
                else:
                    skipped += 1
                    logger.info(f"[{processed+1}/{total}] Skipped (no text): {file.name}")
            except Exception as e:
                failed += 1
                logger.error(f"[{processed+1}/{total}] Failed: {file.name} - {e}")

            processed += 1

        offset += batch_size
        logger.info(f"Processed batch: offset={offset}, embedded={embedded}, failed={failed}, skipped={skipped}")

    logger.info(f"Done: embedded={embedded}, failed={failed}, skipped={skipped}")
    logger.info(f"ChromaDB collection count: {VectorStore()._collection.count()}")

    db.close()

if __name__ == "__main__":
    main()