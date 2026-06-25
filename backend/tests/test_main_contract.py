import unittest
import os
import tempfile
import time
import zipfile
from datetime import datetime
from pathlib import Path
from unittest.mock import patch

os.environ["GULIDATA_DISABLE_VECTOR_SEARCH"] = "1"

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.main import app
from core.config import settings
from core.database import get_db
from models.models import (
    Archive,
    ArchiveOperation,
    Base,
    Client,
    File,
    FileStatus,
    OperationLog,
    Project,
)
from api.v1 import settings as settings_api


def write_minimal_docx(path: Path, paragraphs: list[str]) -> None:
    document_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        "<w:body>"
        + "".join(
            f"<w:p><w:r><w:t>{paragraph}</w:t></w:r></w:p>"
            for paragraph in paragraphs
        )
        + "<w:sectPr><w:pgSz w:w=\"11906\" w:h=\"16838\"/></w:sectPr>"
        "</w:body></w:document>"
    )

    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(
            "[Content_Types].xml",
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
            "</Types>",
        )
        archive.writestr(
            "word/document.xml",
            document_xml,
        )


class MainContractTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.temp_path = Path(self.temp_dir.name)
        self.source_dir = self.temp_path / "source"
        self.archive_dir = self.temp_path / "archive"
        self.source_dir.mkdir(parents=True)
        self.archive_dir.mkdir(parents=True)
        self.previous_archive_root = settings.archive_root
        settings.archive_root = str(self.archive_dir)
        self.previous_settings_file = settings_api.SETTINGS_FILE
        settings_api.SETTINGS_FILE = self.temp_path / "settings.json"

        self.project_file = self.source_dir / "项目方案.docx"
        self.contract_file = self.source_dir / "合同模板.docx"
        self.meeting_file = self.source_dir / "会议纪要.pdf"
        write_minimal_docx(self.project_file, ["project plan", "milestone overview"])
        write_minimal_docx(self.contract_file, ["contract template", "commercial terms"])
        self.meeting_file.write_text("meeting notes", encoding="utf-8")

        engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        TestingSessionLocal = sessionmaker(
            autocommit=False,
            autoflush=False,
            bind=engine,
        )
        self.TestingSessionLocal = TestingSessionLocal
        Base.metadata.create_all(bind=engine)

        db = TestingSessionLocal()
        now = datetime.utcnow()
        db.add(Client(id="c1", name="谷粒科技", created_at=now, updated_at=now))
        db.add(Project(id="p1", name="知识宝", client_id="c1", created_at=now, updated_at=now))
        db.add_all(
            [
                File(
                    id="f1",
                    name="项目方案.docx",
                    path=str(self.project_file),
                    size=2048,
                    file_type="document",
                    status=FileStatus.PENDING,
                    hash="hash-f1",
                    summary="谷粒知识宝项目方案",
                    project_id="p1",
                    client_id="c1",
                    created_at=now,
                    updated_at=now,
                ),
                File(
                    id="f2",
                    name="合同模板.docx",
                    path=str(self.contract_file),
                    size=1024,
                    file_type="document",
                    status=FileStatus.PENDING,
                    hash="hash-f2",
                    summary="合同模板和商务条款",
                    project_id="p1",
                    client_id="c1",
                    created_at=now,
                    updated_at=now,
                ),
                File(
                    id="f3",
                    name="会议纪要.pdf",
                    path=str(self.meeting_file),
                    size=512,
                    file_type="pdf",
                    status=FileStatus.ARCHIVED,
                    hash="hash-f3",
                    summary="项目会议纪要",
                    project_id="p1",
                    client_id="c1",
                    created_at=now,
                    updated_at=now,
                    archived_at=now,
                ),
            ]
        )
        db.add(
            Archive(
                id="a1",
                file_id="f3",
                original_path="uploads/demo/meeting.pdf",
                archived_path="archives/2026/p1/meeting.pdf",
                operation=ArchiveOperation.COPY,
                project_id="p1",
                client_id="c1",
                created_at=now,
            )
        )
        db.commit()
        db.close()

        def override_get_db():
            session = TestingSessionLocal()
            try:
                yield session
            finally:
                session.close()

        app.dependency_overrides[get_db] = override_get_db
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        settings.archive_root = self.previous_archive_root
        settings_api.SETTINGS_FILE = self.previous_settings_file
        self.temp_dir.cleanup()

    def wait_for_summary_task(self, file_id: str, task_id: str, timeout_seconds: float = 5.0) -> dict:
        deadline = time.time() + timeout_seconds
        while time.time() < deadline:
            response = self.client.get(f"/api/v1/files/{file_id}/summary/refresh/{task_id}")
            self.assertEqual(response.status_code, 200)
            payload = response.json()["data"]
            if payload["status"] in {"completed", "failed"}:
                return payload
            time.sleep(0.05)
        self.fail("summary refresh task did not finish in time")

    def test_get_files_returns_expected_shape(self) -> None:
        response = self.client.get("/api/v1/files", params={"status": "pending"})

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["success"])
        self.assertIn("files", payload["data"])
        self.assertIn("items", payload["data"])
        self.assertIn("total", payload["data"])
        self.assertIn("page", payload["data"])
        self.assertIn("page_size", payload["data"])
        self.assertEqual(payload["data"]["total"], 2)
        self.assertTrue(all(item["status"] == "pending" for item in payload["data"]["files"]))
        self.assertEqual(payload["data"]["files"][0]["suggestion"]["source"], "heuristic")
        self.assertEqual(payload["data"]["files"][0]["suggestion"]["source_label"], "系统启发式")

    def test_get_files_applies_file_type_filter(self) -> None:
        response = self.client.get("/api/v1/files", params={"file_type": "pdf"})

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["success"])
        self.assertEqual(payload["data"]["total"], 1)
        self.assertEqual(payload["data"]["files"][0]["id"], "f3")

    def test_confirm_files_accepts_snake_case_contract_and_updates_status(self) -> None:
        confirm_response = self.client.post(
            "/api/v1/files/confirm",
            json={"file_ids": ["f1", "f2"], "action": "archive"},
        )

        self.assertEqual(confirm_response.status_code, 200)
        confirm_payload = confirm_response.json()
        self.assertTrue(confirm_payload["success"])
        self.assertEqual(confirm_payload["data"]["affected"], 2)
        self.assertEqual(confirm_payload["data"]["processed"], 2)
        self.assertEqual(len(confirm_payload["data"]["results"]), 2)
        self.assertTrue(all(item["status"] == "success" for item in confirm_payload["data"]["results"]))
        self.assertTrue(all(Path(item["target_path"]).exists() for item in confirm_payload["data"]["results"]))

        files_response = self.client.get("/api/v1/files", params={"status": "archived"})
        archived_ids = {item["id"] for item in files_response.json()["data"]["files"]}
        self.assertTrue({"f1", "f2"}.issubset(archived_ids))

        archive_response = self.client.get("/api/v1/archives", params={"project_id": "p1"})
        archive_file_ids = {item["file_id"] for item in archive_response.json()["data"]["files"]}
        self.assertTrue({"f1", "f2"}.issubset(archive_file_ids))

        history_response = self.client.get("/api/v1/actions/history")
        history_payload = history_response.json()
        self.assertTrue(history_payload["success"])
        archive_logs = [
            item for item in history_payload["data"]["actions"]
            if item["action_type"] == "archive" and item["status"] == "success"
        ]
        self.assertEqual(len(archive_logs), 2)
        self.assertTrue(all(item["target_path"] for item in archive_logs))

    def test_archive_endpoint_uses_same_transaction_service(self) -> None:
        response = self.client.post(
            "/api/v1/archives",
            json={"file_id": "f1", "project_id": "p1", "client_id": "c1"},
        )

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["success"])
        self.assertEqual(payload["data"]["archived"], 1)
        result = payload["data"]["results"][0]
        self.assertEqual(result["status"], "success")
        self.assertTrue(Path(result["target_path"]).exists())

    def test_copy_organize_rollback_removes_copied_archive_file(self) -> None:
        source = self.temp_path / "copy-source"
        target = self.temp_path / "copy-target"
        source.mkdir()
        target.mkdir()
        original = source / "报表测试.txt"
        original.write_text("copy rollback contract", encoding="utf-8")

        scan_response = self.client.post(
            "/api/v1/files/scan-folder",
            json={"folder_path": str(source), "recursive": True, "max_depth": 2},
        )
        self.assertEqual(scan_response.status_code, 200)
        scan_payload = scan_response.json()
        self.assertTrue(scan_payload["success"])

        task_id = "test-copy-rollback"
        preview_response = self.client.post(
            "/api/v1/files/organize-preview",
            json={
                "task_id": task_id,
                "source_path": str(source),
                "target_base_path": str(target),
                "action_mode": "copy_to_archive",
                "items": scan_payload["data"]["items"],
            },
        )
        self.assertEqual(preview_response.status_code, 200)
        preview_payload = preview_response.json()
        copied_target = Path(preview_payload["data"]["items"][0]["targetPath"])

        execute_response = self.client.post(
            "/api/v1/files/execute-organize",
            json={"task_id": task_id, "preview_id": task_id, "confirmed": True},
        )
        self.assertEqual(execute_response.status_code, 200)
        execute_payload = execute_response.json()
        self.assertTrue(execute_payload["success"])
        self.assertTrue(execute_payload["data"]["can_rollback"])
        self.assertTrue(original.exists())
        self.assertTrue(copied_target.exists())

        rollback_id = execute_payload["data"]["rollback_id"]
        rollback_response = self.client.post(
            "/api/v1/files/rollback-organize",
            json={"rollback_id": rollback_id, "batch_id": rollback_id},
        )
        self.assertEqual(rollback_response.status_code, 200)
        rollback_payload = rollback_response.json()
        self.assertTrue(rollback_payload["success"])
        self.assertEqual(rollback_payload["data"]["restored"], 1)
        self.assertEqual(rollback_payload["data"]["failed"], 0)
        self.assertTrue(original.exists())
        self.assertFalse(copied_target.exists())
        self.assertEqual(list(target.rglob("*")), [])

    def test_organize_preview_handles_null_extension(self) -> None:
        source = self.temp_path / "null-extension-source"
        target = self.temp_path / "null-extension-target"
        source.mkdir()
        target.mkdir()
        original = source / "客户A_2026服务合同.docx"
        original.write_text("contract preview with nullable extension", encoding="utf-8")

        task_id = "test-null-extension-preview"
        preview_response = self.client.post(
            "/api/v1/files/organize-preview",
            json={
                "task_id": task_id,
                "source_path": str(source),
                "target_base_path": str(target),
                "action_mode": "copy_to_archive",
                "items": [
                    {
                        "name": original.name,
                        "path": str(original),
                        "type": "normal_file",
                        "extension": None,
                        "protected": False,
                        "size": original.stat().st_size,
                    }
                ],
            },
        )

        self.assertEqual(preview_response.status_code, 200)
        payload = preview_response.json()
        self.assertTrue(payload["success"])
        self.assertEqual(payload["data"]["total_count"], 1)
        self.assertIn("文档", payload["data"]["items"][0]["targetPath"])

    def test_failed_archive_writes_operation_log(self) -> None:
        missing = self.source_dir / "missing.docx"
        missing.unlink(missing_ok=True)

        db = self.TestingSessionLocal()
        file_obj = db.get(File, "f2")
        file_obj.path = str(missing)
        db.commit()
        db.close()

        response = self.client.post(
            "/api/v1/archives",
            json={"file_id": "f2", "project_id": "p1", "client_id": "c1"},
        )

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["success"])
        self.assertEqual(payload["data"]["archived"], 0)
        self.assertEqual(payload["data"]["results"][0]["status"], "failed")

        history_response = self.client.get("/api/v1/actions/history")
        history_payload = history_response.json()
        failed_logs = [
            item for item in history_payload["data"]["actions"]
            if item["file_id"] == "f2" and item["status"] == "failed"
        ]
        self.assertEqual(len(failed_logs), 1)
        self.assertIn("Source file not found", failed_logs[0]["error_message"])

    def test_get_archives_uses_frontend_and_prd_contracts(self) -> None:
        response = self.client.get("/api/v1/archives", params={"project_id": "p1"})

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["success"])
        self.assertIn("files", payload["data"])
        self.assertIn("items", payload["data"])
        self.assertIn("total", payload["data"])
        self.assertIn("page", payload["data"])
        self.assertTrue(all(item["project_id"] == "p1" for item in payload["data"]["files"]))
        self.assertIn("target_path", payload["data"]["items"][0])

    def test_legacy_archive_alias_matches_archives_shape(self) -> None:
        response = self.client.get("/api/v1/archive")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["success"])
        self.assertIn("files", payload["data"])

    def test_search_supports_get_and_post_contracts(self) -> None:
        get_response = self.client.get("/api/v1/search", params={"q": "合同"})
        post_response = self.client.post("/api/v1/search", json={"query": "合同"})

        for response in (get_response, post_response):
            self.assertEqual(response.status_code, 200)
            payload = response.json()
            self.assertTrue(payload["success"])
            self.assertEqual(payload["data"]["query"], "合同")
            self.assertGreaterEqual(payload["data"]["total"], 1)
            first = payload["data"]["results"][0]
            self.assertEqual(
                sorted(first.keys()),
                ["content_preview", "distance", "file_id", "file_name", "relevance"],
            )

    def test_source_assets_contract_for_guliqiao_consumption(self) -> None:
        response = self.client.get("/api/v1/source-assets", params={"tenant_id": "default"})

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["success"])
        self.assertIn("source_assets", payload["data"])
        self.assertIn("items", payload["data"])
        self.assertEqual(payload["data"]["tenant_id"], "default")
        first = payload["data"]["source_assets"][0]
        for key in [
            "asset_id",
            "title",
            "asset_type",
            "status",
            "tenant_id",
            "created_at",
            "source_url",
            "summary",
            "tags",
        ]:
            self.assertIn(key, first)

        detail = self.client.get(f"/api/v1/source-assets/{first['asset_id']}")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.json()["data"]["asset_id"], first["asset_id"])

    def test_assets_api_exposes_independent_asset_entities(self) -> None:
        response = self.client.get("/api/v1/assets")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["success"])
        self.assertGreaterEqual(payload["data"]["total"], 1)
        first = payload["data"]["items"][0]
        for key in [
            "id",
            "workspaceId",
            "type",
            "title",
            "origin",
            "metadata",
            "createdAt",
            "updatedAt",
        ]:
            self.assertIn(key, first)

        detail = self.client.get(f"/api/v1/assets/{first['id']}")
        self.assertEqual(detail.status_code, 200)
        detail_payload = detail.json()["data"]
        self.assertEqual(detail_payload["asset"]["id"], first["id"])
        self.assertIn("knowledgeItems", detail_payload)
        self.assertIn("relations", detail_payload)

    def test_asset_search_and_relations_contracts(self) -> None:
        list_response = self.client.get("/api/v1/assets")
        asset_id = list_response.json()["data"]["items"][0]["id"]

        search_response = self.client.get("/api/v1/assets/search", params={"q": "合同"})
        relations_response = self.client.get("/api/v1/assets/relations", params={"asset_id": asset_id})

        self.assertEqual(search_response.status_code, 200)
        self.assertEqual(relations_response.status_code, 200)

        search_payload = search_response.json()["data"]
        relations_payload = relations_response.json()["data"]

        self.assertIn("results", search_payload)
        self.assertIn("total", search_payload)
        self.assertIn("query", search_payload)
        self.assertIn("relations", relations_payload)
        self.assertIn("items", relations_payload)

    def test_knowledge_items_contract_for_guliqiao_consumption(self) -> None:
        response = self.client.get("/api/v1/knowledge-items", params={"tenant_id": "default"})

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["success"])
        self.assertIn("knowledge_items", payload["data"])
        self.assertIn("items", payload["data"])
        self.assertGreaterEqual(payload["data"]["total"], 1)
        first = payload["data"]["knowledge_items"][0]
        for key in [
            "knowledge_id",
            "title",
            "summary",
            "tenant_id",
            "source_asset_id",
            "tags",
            "created_at",
            "confidence",
        ]:
            self.assertIn(key, first)
        self.assertIn("citation", first)
        self.assertIn("file_id", first["citation"])

        detail = self.client.get(f"/api/v1/knowledge-items/{first['knowledge_id']}")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.json()["data"]["knowledge_id"], first["knowledge_id"])

    def test_analytics_returns_frontend_summary_shape(self) -> None:
        response = self.client.get("/api/v1/analytics")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["success"])
        self.assertIn("overview", payload["data"])
        self.assertIn("file_types", payload["data"])
        self.assertIn("recent_activity", payload["data"])
        self.assertEqual(payload["data"]["overview"]["total_projects"], 1)
        self.assertEqual(payload["data"]["overview"]["total_clients"], 1)

    def test_projects_and_clients_are_compatible_with_frontend_hooks(self) -> None:
        project_response = self.client.get("/api/v1/projects")
        client_response = self.client.get("/api/v1/clients")

        self.assertEqual(project_response.status_code, 200)
        self.assertEqual(client_response.status_code, 200)
        self.assertIn("projects", project_response.json()["data"])
        self.assertIn("clients", client_response.json()["data"])

    def test_rules_can_be_created_and_listed_for_auto_archive(self) -> None:
        create_response = self.client.post(
            "/api/v1/rules",
            json={
                "name": "合同资料自动归档",
                "description": "将合同类文件建议归档到统一目录",
                "conditions": {"name_contains": "合同"},
                "actions": [{"action": "archive", "target_path": "资料库/合同与协议"}],
                "priority": 10,
                "enabled": True,
            },
        )
        list_response = self.client.get("/api/v1/rules")

        self.assertEqual(create_response.status_code, 200)
        self.assertTrue(create_response.json()["success"])
        self.assertEqual(list_response.status_code, 200)
        list_payload = list_response.json()
        self.assertTrue(list_payload["success"])
        self.assertGreaterEqual(list_payload["data"]["total"], 1)
        first = list_payload["data"]["rules"][0]
        self.assertIn("conditions", first)
        self.assertIn("actions", first)
        self.assertEqual(first["name"], "合同资料自动归档")

    def test_confirm_archive_learns_rule_from_user_confirmation(self) -> None:
        confirm_response = self.client.post(
            "/api/v1/files/confirm",
            json={"file_ids": ["f2"], "action": "archive"},
        )
        rules_response = self.client.get("/api/v1/rules", params={"enabled": True})

        self.assertEqual(confirm_response.status_code, 200)
        self.assertTrue(confirm_response.json()["success"])
        self.assertEqual(rules_response.status_code, 200)
        learned_rules = rules_response.json()["data"]["rules"]
        learned_rule = next(
            (
                rule
                for rule in learned_rules
                if rule["conditions"].get("name_contains") == "合同"
                and rule["actions"]
                and rule["actions"][0].get("action") == "archive"
                and rule["actions"][0].get("target_path") == "资料库/合同与协议"
            ),
            None,
        )
        self.assertIsNotNone(learned_rule)
        self.assertEqual(learned_rule["description"], "根据用户确认动作自动学习")

    def test_enabled_rules_override_pending_file_suggestions(self) -> None:
        create_response = self.client.post(
            "/api/v1/rules",
            json={
                "name": "合同优先归档规则",
                "description": "命中合同关键词时，优先归档到合同资料区",
                "conditions": {"name_contains": "合同"},
                "actions": [
                    {
                        "action": "archive",
                        "target_path": "资料库/合同规则命中",
                        "tags": ["规则命中", "合同"],
                    }
                ],
                "priority": 99,
                "enabled": True,
            },
        )
        self.assertEqual(create_response.status_code, 200)

        files_response = self.client.get("/api/v1/files", params={"status": "pending"})

        self.assertEqual(files_response.status_code, 200)
        payload = files_response.json()
        contract_item = next(item for item in payload["data"]["files"] if item["id"] == "f2")
        self.assertEqual(contract_item["suggestion"]["label"], "合同优先归档规则")
        self.assertEqual(contract_item["suggestion"]["target_path"], "资料库/合同规则命中")
        self.assertEqual(contract_item["suggestion"]["action"], "archive")
        self.assertEqual(contract_item["ai_tags"], ["规则命中", "合同"])
        self.assertEqual(contract_item["suggestion"]["source"], "rule")
        self.assertEqual(contract_item["suggestion"]["source_label"], "整理规则")
        self.assertFalse(contract_item["suggestion"]["learned_from_action"])

    def test_file_summary_contract_exposes_generation_state(self) -> None:
        response = self.client.get("/api/v1/files/f1/summary")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["success"])
        data = payload["data"]
        self.assertEqual(data["file_id"], "f1")
        self.assertEqual(data["summary_source"], "generated")
        self.assertEqual(data["content_source"], "docx_xml")
        self.assertEqual(data["generation_status"], "completed")
        self.assertIn("generation_hint", data)
        self.assertIn("summary_updated_at", data)
        self.assertGreaterEqual(len(data["key_points"]), 1)
        self.assertIn("项目方案.docx", data["related_queries"])

    def test_file_summary_refresh_regenerates_and_persists_summary(self) -> None:
        response = self.client.post("/api/v1/files/f1/summary/refresh")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["success"])
        data = payload["data"]
        self.assertEqual(data["status"], "pending")
        self.assertIn("task_id", data)

        task = self.wait_for_summary_task("f1", data["task_id"])
        self.assertEqual(task["status"], "completed")
        self.assertEqual(task["result"]["summary_source"], "generated")
        self.assertEqual(task["result"]["content_source"], "docx_xml")
        self.assertEqual(task["result"]["generation_status"], "completed")
        self.assertIn("本地摘要刷新", task["result"]["summary"])
        self.assertIn("project plan", task["result"]["summary"])
        self.assertIn("内容来源：Word 正文解析", task["result"]["summary"])

        detail_response = self.client.get("/api/v1/files/f1/summary")
        detail = detail_response.json()["data"]
        self.assertIn("本地摘要刷新", detail["summary"])
        self.assertEqual(detail["content_source"], "docx_xml")

        history_response = self.client.get("/api/v1/actions/history")
        history = history_response.json()["data"]["actions"]
        self.assertTrue(
            any(item["action_type"] == "summary_refresh" and item["file_id"] == "f1" for item in history)
        )

    def test_settings_never_echo_plaintext_api_key(self) -> None:
        update_response = self.client.patch(
            "/api/v1/settings/preferences",
            json={"ai_api_key": "sk-secret-demo", "ai_model": "deepseek-chat"},
        )
        get_response = self.client.get("/api/v1/settings/preferences")

        self.assertEqual(update_response.status_code, 200)
        update_payload = update_response.json()
        get_payload = get_response.json()

        self.assertIsNone(update_payload["data"]["ai_api_key"])
        self.assertTrue(update_payload["data"]["has_ai_api_key"])
        self.assertIsNone(get_payload["data"]["ai_api_key"])
        self.assertTrue(get_payload["data"]["has_ai_api_key"])

    def test_settings_preserves_api_key_when_structured_config_is_masked(self) -> None:
        self.client.patch(
            "/api/v1/settings/preferences",
            json={"ai_api_key": "sk-secret-demo"},
        )

        response = self.client.patch(
            "/api/v1/settings/preferences",
            json={
                "system_config": {
                    "ai_confidence_threshold": 0.82,
                    "auto_archive": True,
                    "ai_api_key": None,
                    "ai_model": "deepseek-chat",
                    "ai_temperature": 0.3,
                    "vector_db": "chroma",
                    "chroma_host": "localhost",
                    "chroma_port": "8000",
                    "extraction": {
                        "include_summary": True,
                        "include_tags": True,
                        "include_entities": True,
                        "include_relations": True,
                    },
                    "embedding": {
                        "provider": "local",
                        "model": "hash-fallback",
                        "enabled": False,
                    },
                }
            },
        )
        get_response = self.client.get("/api/v1/settings/preferences")

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["data"]["has_ai_api_key"])
        self.assertTrue(get_response.json()["data"]["has_ai_api_key"])

    def test_settings_support_multiple_ai_providers_without_echoing_keys(self) -> None:
        response = self.client.patch(
            "/api/v1/settings/preferences",
            json={
                "ai_providers": [
                    {
                        "id": "text-main",
                        "name": "DeepSeek 文本",
                        "provider": "deepseek",
                        "base_url": "https://api.deepseek.com",
                        "model": "deepseek-chat",
                        "api_key": "sk-text-secret",
                        "enabled": True,
                        "capabilities": ["text"],
                        "weight": 2,
                    },
                    {
                        "id": "video-main",
                        "name": "视频模型",
                        "provider": "custom",
                        "base_url": "https://video.example.com",
                        "model": "video-model",
                        "api_key": "sk-video-secret",
                        "enabled": True,
                        "capabilities": ["video"],
                        "weight": 1,
                    },
                ],
                "ai_routing": {
                    "text_model_id": "text-main",
                    "vision_model_id": "text-main",
                    "video_model_id": "video-main",
                    "embedding_model_id": "text-main",
                    "rotation_enabled": True,
                },
            },
        )
        payload = response.json()["data"]

        self.assertEqual(response.status_code, 200)
        self.assertEqual(payload["ai_routing"]["video_model_id"], "video-main")
        self.assertTrue(payload["ai_routing"]["rotation_enabled"])
        self.assertTrue(payload["ai_providers"][0]["has_api_key"])
        self.assertTrue(payload["ai_providers"][1]["has_api_key"])
        self.assertIsNone(payload["ai_providers"][0]["api_key"])
        self.assertIsNone(payload["ai_providers"][1]["api_key"])

        preserved_response = self.client.patch(
            "/api/v1/settings/preferences",
            json={
                "ai_providers": [
                    {
                        "id": "text-main",
                        "name": "DeepSeek 文本主力",
                        "provider": "deepseek",
                        "base_url": "https://api.deepseek.com",
                        "model": "deepseek-chat",
                        "enabled": True,
                        "capabilities": ["text"],
                        "weight": 2,
                    },
                    {
                        "id": "video-main",
                        "name": "视频模型",
                        "provider": "custom",
                        "base_url": "https://video.example.com",
                        "model": "video-model",
                        "enabled": True,
                        "capabilities": ["video"],
                        "weight": 1,
                    },
                ],
            },
        )
        preserved_payload = preserved_response.json()["data"]

        self.assertEqual(preserved_response.status_code, 200)
        self.assertEqual(preserved_payload["ai_providers"][0]["name"], "DeepSeek 文本主力")
        self.assertTrue(preserved_payload["ai_providers"][0]["has_api_key"])
        self.assertTrue(preserved_payload["ai_providers"][1]["has_api_key"])

    def test_settings_support_structured_workspace_and_preference_payload(self) -> None:
        response = self.client.patch(
            "/api/v1/settings/preferences",
            json={
                "workspace_name": "Beta 空间",
                "home_page": "/knowledge",
                "sidebar_collapsed": True,
                "search_preferences": {
                    "default_mode": "semantic",
                    "show_history": False,
                    "recent_queries": ["合同", "AI 方案"],
                },
                "duplicate_preferences": {
                    "threshold": 0.95,
                    "auto_group": False,
                },
            },
        )

        self.assertEqual(response.status_code, 200)
        payload = response.json()["data"]
        self.assertEqual(payload["workspace_name"], "Beta 空间")
        self.assertEqual(payload["home_page"], "/knowledge")
        self.assertTrue(payload["sidebar_collapsed"])
        self.assertEqual(payload["search_preferences"]["default_mode"], "semantic")
        self.assertFalse(payload["search_preferences"]["show_history"])
        self.assertEqual(payload["duplicate_preferences"]["threshold"], 0.95)
        self.assertFalse(payload["duplicate_preferences"]["auto_group"])
        self.assertEqual(payload["workspace_settings"]["workspace_name"], "Beta 空间")
        self.assertTrue(payload["user_preferences"]["sidebar_collapsed"])

    def test_model_runtime_exposes_local_and_cloud_status(self) -> None:
        with patch("api.v1.settings.get_model_runtime_status") as mock_runtime:
            mock_runtime.return_value = {
                "local": {
                    "runtime": "ollama",
                    "installed": True,
                    "reachable": False,
                    "base_url": "http://127.0.0.1:11434",
                    "detected_models": [],
                    "download_url": "https://ollama.com/download",
                    "serve_command": "ollama serve",
                    "error": "connection refused",
                },
                "cloud": {
                    "ready": True,
                    "configured_providers": [
                        {
                            "id": "primary",
                            "name": "默认文本模型",
                            "provider": "openai",
                            "model": "gpt-4o",
                            "base_url": "https://api.openai.com/v1",
                            "has_api_key": True,
                            "enabled": True,
                        }
                    ],
                },
            }
            response = self.client.get("/api/v1/settings/model-runtime")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["success"])
        self.assertIn("local", payload["data"])
        self.assertIn("cloud", payload["data"])
        self.assertFalse(payload["data"]["local"]["reachable"])
        self.assertTrue(payload["data"]["cloud"]["ready"])

    def test_model_setup_state_persists_active_download(self) -> None:
        response = self.client.patch(
            "/api/v1/settings/model-setup",
            json={
                "strategy": "local",
                "current_step": "download",
                "candidate_provider_id": "candidate-1",
                "candidate_model": "qwen2.5:7b",
                "candidate_source": "local",
                "active_download": {
                    "task_id": "task-1",
                    "model": "qwen2.5:7b",
                    "status": "running",
                    "stage": "download",
                    "progress": 45,
                    "message": "本地模型下载已开始。",
                    "detail": "pulling manifest",
                    "logs": ["pulling manifest"],
                    "created_at": datetime.utcnow().isoformat(),
                    "updated_at": datetime.utcnow().isoformat(),
                },
            },
        )

        self.assertEqual(response.status_code, 200)
        payload = response.json()["data"]
        self.assertEqual(payload["current_step"], "download")
        self.assertEqual(payload["active_download"]["task_id"], "task-1")
        self.assertEqual(payload["active_download"]["progress"], 45)
        self.assertEqual(payload["candidate_provider_id"], "candidate-1")
        self.assertEqual(payload["candidate_model"], "qwen2.5:7b")
        self.assertEqual(payload["candidate_source"], "local")

    def test_model_verify_persists_last_verification(self) -> None:
        self.client.patch(
            "/api/v1/settings/preferences",
            json={
                "ai_providers": [
                    {
                        "id": "cloud-main",
                        "name": "OpenAI 主模型",
                        "provider": "openai",
                        "base_url": "https://api.openai.com/v1",
                        "model": "gpt-4o",
                        "api_key": "sk-secret-demo",
                        "enabled": True,
                        "capabilities": ["text"],
                        "weight": 1,
                    }
                ]
            },
        )

        with patch("api.v1.settings.verify_model_setup") as mock_verify:
            mock_verify.return_value = {
                "success": True,
                "source": "cloud",
                "stage": "verify",
                "message": "云端模型验证通过。",
                "detail": "pong",
                "base_url": "https://api.openai.com/v1",
            }
            response = self.client.post(
                "/api/v1/settings/model-verify",
                json={
                    "source": "cloud",
                    "provider_id": "cloud-main",
                    "provider": "openai",
                    "model": "gpt-4o",
                },
            )

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertTrue(payload["success"])
        model_setup = self.client.get("/api/v1/settings/model-setup").json()["data"]
        self.assertEqual(model_setup["current_step"], "apply")
        self.assertEqual(model_setup["steps"]["verify"]["status"], "done")
        self.assertEqual(model_setup["last_verification"]["message"], "云端模型验证通过。")

    def test_model_download_start_and_status_contract(self) -> None:
        task = {
            "task_id": "download-task-1",
            "model": "qwen2.5:7b",
            "status": "queued",
            "stage": "download",
            "progress": 0,
            "message": "本地模型下载任务已启动。",
            "detail": "等待启动下载进程。",
            "logs": [],
            "created_at": datetime.utcnow().isoformat(),
            "updated_at": datetime.utcnow().isoformat(),
            "started_at": None,
            "finished_at": None,
            "process_id": None,
        }
        finished_task = {
            **task,
            "status": "done",
            "progress": 100,
            "message": "本地模型下载完成。",
            "detail": "success",
            "logs": ["pulling", "success"],
        }

        with patch("api.v1.settings.start_local_model_download") as mock_start, patch(
            "api.v1.settings.get_local_model_download_task"
        ) as mock_get_task:
            mock_start.return_value = {
                "success": True,
                "stage": "download",
                "status": "queued",
                "message": "本地模型下载任务已启动。",
                "task": task,
            }
            mock_get_task.return_value = finished_task

            start_response = self.client.post(
                "/api/v1/settings/model-download",
                json={"model": "qwen2.5:7b"},
            )
            status_response = self.client.get("/api/v1/settings/model-download/download-task-1")

        self.assertEqual(start_response.status_code, 200)
        start_payload = start_response.json()
        self.assertTrue(start_payload["success"])
        self.assertEqual(start_payload["data"]["task"]["task_id"], "download-task-1")
        self.assertEqual(start_payload["data"]["status"], "queued")

        self.assertEqual(status_response.status_code, 200)
        status_payload = status_response.json()
        self.assertTrue(status_payload["success"])
        self.assertEqual(status_payload["data"]["status"], "done")
        self.assertEqual(status_payload["data"]["progress"], 100)

        model_setup = self.client.get("/api/v1/settings/model-setup").json()["data"]
        self.assertEqual(model_setup["current_step"], "verify")
        self.assertEqual(model_setup["steps"]["download"]["status"], "done")
        self.assertEqual(model_setup["active_download"]["task_id"], "download-task-1")


if __name__ == "__main__":
    unittest.main()
