"""
Seed more demo data for better frontend demonstration
添加更多演示数据以丰富前端展示效果

Run: python seed_more.py
"""

import uuid
from datetime import datetime, timedelta
from sqlalchemy import text
from core.config import settings
from core.database import engine


def run_seed():
    with engine.begin() as conn:
        # ============ 1. MORE CLIENTS ============
        clients_data = [
            {
                "id": str(uuid.uuid4()),
                "name": "深圳科技创新有限公司",
                "description": "专注于人工智能和大数据服务的科技企业",
                "created_at": datetime.utcnow() - timedelta(days=120)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "北京智慧教育集团",
                "description": "国内领先的教育信息化解决方案提供商",
                "created_at": datetime.utcnow() - timedelta(days=90)
            }
        ]

        for c in clients_data:
            conn.execute(text(f"""
                INSERT INTO clients (id, name, description, created_at, updated_at)
                VALUES ('{c['id']}', '{c['name']}', '{c['description']}', '{c['created_at']}', '{c['created_at']}')
                ON CONFLICT DO NOTHING
            """))

        print(f"Added {len(clients_data)} clients")

        # ============ 2. MORE PROJECTS ============
        projects_data = [
            {
                "id": str(uuid.uuid4()),
                "name": "智慧城市数据平台",
                "description": "城市级数据汇聚与智能分析平台",
                "client_id": clients_data[0]["id"],
                "color": "#3b82f6",
                "created_at": datetime.utcnow() - timedelta(days=100)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "用户增长分析系统",
                "description": "基于大数据的用户行为分析与增长策略系统",
                "client_id": clients_data[0]["id"],
                "color": "#10b981",
                "created_at": datetime.utcnow() - timedelta(days=80)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "供应链优化项目",
                "description": "智能化供应链管理与成本优化",
                "client_id": clients_data[1]["id"],
                "color": "#f59e0b",
                "created_at": datetime.utcnow() - timedelta(days=60)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "品牌形象升级计划",
                "description": "企业VI系统升级与品牌数字化转型",
                "client_id": None,
                "color": "#8b5cf6",
                "created_at": datetime.utcnow() - timedelta(days=45)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "年度审计报告汇总",
                "description": "2024年度财务审计与合规性检查",
                "client_id": None,
                "color": "#ef4444",
                "created_at": datetime.utcnow() - timedelta(days=30)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "产品研发知识库",
                "description": "研发文档管理与知识沉淀系统",
                "client_id": clients_data[1]["id"],
                "color": "#06b6d4",
                "created_at": datetime.utcnow() - timedelta(days=20)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "市场调研数据分析",
                "description": "竞品分析与市场趋势洞察",
                "client_id": None,
                "color": "#ec4899",
                "created_at": datetime.utcnow() - timedelta(days=15)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "客户关系管理优化",
                "description": "CRM系统升级与客户体验提升",
                "client_id": clients_data[0]["id"],
                "color": "#84cc16",
                "created_at": datetime.utcnow() - timedelta(days=10)
            }
        ]

        for p in projects_data:
            conn.execute(text(f"""
                INSERT INTO projects (id, name, description, client_id, color, created_at, updated_at)
                VALUES ('{p['id']}', '{p['name']}', '{p['description']}', {f"'{p['client_id']}'" if p['client_id'] else 'NULL'}, '{p['color']}', '{p['created_at']}', '{p['created_at']}')
                ON CONFLICT DO NOTHING
            """))

        print(f"Added {len(projects_data)} projects")

        # ============ 3. TAGS ============
        tags_data = [
            {"id": str(uuid.uuid4()), "name": "合同", "color": "#ef4444"},
            {"id": str(uuid.uuid4()), "name": "报表", "color": "#f59e0b"},
            {"id": str(uuid.uuid4()), "name": "培训", "color": "#3b82f6"},
            {"id": str(uuid.uuid4()), "name": "图片", "color": "#8b5cf6"},
            {"id": str(uuid.uuid4()), "name": "视频", "color": "#ec4899"},
            {"id": str(uuid.uuid4()), "name": "归档", "color": "#10b981"},
            {"id": str(uuid.uuid4()), "name": "重要", "color": "#f97316"},
            {"id": str(uuid.uuid4()), "name": "待处理", "color": "#6b7280"},
        ]

        for t in tags_data:
            conn.execute(text(f"""
                INSERT INTO tags (id, name, color, created_at)
                VALUES ('{t['id']}', '{t['name']}', '{t['color']}', '{datetime.utcnow()}')
                ON CONFLICT DO NOTHING
            """))

        print(f"Added {len(tags_data)} tags")

        # ============ 4. MORE FILES ============
        files_data = [
            # PDF files
            {
                "id": str(uuid.uuid4()),
                "name": "Q3营收报告.pdf",
                "path": "/uploads/2024/q3-report.pdf",
                "size": 5242880,
                "file_type": "pdf",
                "mime_type": "application/pdf",
                "hash": "abc123def456789",
                "status": "pending",
                "topic": "财务报告",
                "summary": "2024年第三季度营收分析报告，显示营收同比增长15%",
                "risk_level": "low",
                "risk_reason": None,
                "project_id": projects_data[4]["id"],
                "client_id": None,
                "created_at": datetime.utcnow() - timedelta(days=5)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "用户画像分析.docx",
                "path": "/uploads/2024/user-profile.docx",
                "size": 1048576,
                "file_type": "docx",
                "mime_type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "hash": "def456ghi789012",
                "status": "organized",
                "topic": "用户分析",
                "summary": "基于行为数据的用户画像分析，包含18-35岁核心用户群体特征",
                "risk_level": "low",
                "risk_reason": None,
                "project_id": projects_data[1]["id"],
                "client_id": clients_data[0]["id"],
                "created_at": datetime.utcnow() - timedelta(days=10)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "产品路线图.png",
                "path": "/uploads/2024/product-roadmap.png",
                "size": 2097152,
                "file_type": "png",
                "mime_type": "image/png",
                "hash": "ghi789jkl012345",
                "status": "pending",
                "topic": "产品规划",
                "summary": "2024-2025产品路线图，包含AI功能升级计划",
                "risk_level": "medium",
                "risk_reason": "包含未发布产品信息",
                "project_id": projects_data[5]["id"],
                "client_id": clients_data[1]["id"],
                "created_at": datetime.utcnow() - timedelta(days=3)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "培训课程.mp4",
                "path": "/uploads/2024/training.mp4",
                "size": 104857600,
                "file_type": "mp4",
                "mime_type": "video/mp4",
                "hash": "jkl012mno345678",
                "status": "pending",
                "topic": "培训资料",
                "summary": "新员工入职培训视频课程，时长约45分钟",
                "risk_level": "low",
                "risk_reason": None,
                "project_id": projects_data[5]["id"],
                "client_id": None,
                "created_at": datetime.utcnow() - timedelta(days=7)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "合同模板.zip",
                "path": "/uploads/2024/contract-template.zip",
                "size": 102400,
                "file_type": "zip",
                "mime_type": "application/zip",
                "hash": "mno345pqr456789",
                "status": "organized",
                "topic": "合同文档",
                "summary": "标准业务合同模板库，包含12类常用合同模板",
                "risk_level": "high",
                "risk_reason": "包含法律风险条款，需法务审核",
                "project_id": None,
                "client_id": None,
                "created_at": datetime.utcnow() - timedelta(days=15)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "年度审计报告.pdf",
                "path": "/uploads/2024/annual-audit.pdf",
                "size": 8388608,
                "file_type": "pdf",
                "mime_type": "application/pdf",
                "hash": "pqr456stu567890",
                "status": "archived",
                "topic": "审计文档",
                "summary": "2024年度财务审计报告初稿",
                "risk_level": "medium",
                "risk_reason": "审计敏感信息",
                "project_id": projects_data[4]["id"],
                "client_id": None,
                "created_at": datetime.utcnow() - timedelta(days=20),
                "archived_at": datetime.utcnow() - timedelta(days=2)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "竞品分析报告.xlsx",
                "path": "/uploads/2024/competitor-analysis.xlsx",
                "size": 512000,
                "file_type": "xlsx",
                "mime_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "hash": "stu567vwx678901",
                "status": "pending",
                "topic": "市场分析",
                "summary": "主要竞品功能对比分析，包含价格策略研究",
                "risk_level": "low",
                "risk_reason": None,
                "project_id": projects_data[6]["id"],
                "client_id": None,
                "created_at": datetime.utcnow() - timedelta(days=4)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "智慧城市建设方案.pdf",
                "path": "/uploads/2024/smart-city-proposal.pdf",
                "size": 15728640,
                "file_type": "pdf",
                "mime_type": "application/pdf",
                "hash": "vwx678yza789012",
                "status": "organized",
                "topic": "项目方案",
                "summary": "智慧城市整体解决方案，包含技术架构和实施计划",
                "risk_level": "medium",
                "risk_reason": "涉及政府项目信息",
                "project_id": projects_data[0]["id"],
                "client_id": clients_data[0]["id"],
                "created_at": datetime.utcnow() - timedelta(days=25)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "培训讲师手册.docx",
                "path": "/uploads/2024/trainer-manual.docx",
                "size": 786432,
                "file_type": "docx",
                "mime_type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "hash": "yza789abc890123",
                "status": "organized",
                "topic": "培训文档",
                "summary": "内部培训讲师操作手册，包含课程设计和评估方法",
                "risk_level": "low",
                "risk_reason": None,
                "project_id": projects_data[5]["id"],
                "client_id": clients_data[1]["id"],
                "created_at": datetime.utcnow() - timedelta(days=18)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "供应链优化方案.pdf",
                "path": "/uploads/2024/supply-chain.pdf",
                "size": 4194304,
                "file_type": "pdf",
                "mime_type": "application/pdf",
                "hash": "abc890def901234",
                "status": "pending",
                "topic": "项目方案",
                "summary": "供应链优化实施方案，预计可降低运营成本20%",
                "risk_level": "low",
                "risk_reason": None,
                "project_id": projects_data[2]["id"],
                "client_id": clients_data[1]["id"],
                "created_at": datetime.utcnow() - timedelta(days=8)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "品牌设计素材.zip",
                "path": "/uploads/2024/brand-assets.zip",
                "size": 52428800,
                "file_type": "zip",
                "mime_type": "application/zip",
                "hash": "def901ghi012345",
                "status": "pending",
                "topic": "品牌资产",
                "summary": "品牌形象升级设计源文件，包括LOGO、VI系统等",
                "risk_level": "medium",
                "risk_reason": "未发布的品牌形象资料",
                "project_id": projects_data[3]["id"],
                "client_id": None,
                "created_at": datetime.utcnow() - timedelta(days=6)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "系统架构图.png",
                "path": "/uploads/2024/architecture.png",
                "size": 1536000,
                "file_type": "png",
                "mime_type": "image/png",
                "hash": "ghi012jkl123456",
                "status": "organized",
                "topic": "技术文档",
                "summary": "系统整体技术架构图，包含微服务部署架构",
                "risk_level": "low",
                "risk_reason": None,
                "project_id": projects_data[0]["id"],
                "client_id": clients_data[0]["id"],
                "created_at": datetime.utcnow() - timedelta(days=22)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "客户需求文档.txt",
                "path": "/uploads/2024/requirements.txt",
                "size": 10240,
                "file_type": "txt",
                "mime_type": "text/plain",
                "hash": "jkl123mno234567",
                "status": "deleted",
                "topic": "需求文档",
                "summary": "客户原始需求记录，待确认后整理归档",
                "risk_level": "low",
                "risk_reason": None,
                "project_id": projects_data[7]["id"],
                "client_id": clients_data[0]["id"],
                "created_at": datetime.utcnow() - timedelta(days=35)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "项目周报_第42周.xlsx",
                "path": "/uploads/2024/weekly-report-42.xlsx",
                "size": 256000,
                "file_type": "xlsx",
                "mime_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "hash": "mno234pqr345678",
                "status": "pending",
                "topic": "项目周报",
                "summary": "本周项目进展汇报，完成率85%，下周计划明确",
                "risk_level": "low",
                "risk_reason": None,
                "project_id": projects_data[0]["id"],
                "client_id": clients_data[0]["id"],
                "created_at": datetime.utcnow() - timedelta(days=1)
            },
            {
                "id": str(uuid.uuid4()),
                "name": "产品演示视频.mp4",
                "path": "/uploads/2024/demo-video.mp4",
                "size": 73400320,
                "file_type": "mp4",
                "mime_type": "video/mp4",
                "hash": "pqr345stu456789",
                "status": "archived",
                "topic": "产品演示",
                "summary": "产品功能演示视频，包含核心AI能力展示",
                "risk_level": "low",
                "risk_reason": None,
                "project_id": projects_data[5]["id"],
                "client_id": clients_data[1]["id"],
                "created_at": datetime.utcnow() - timedelta(days=30),
                "archived_at": datetime.utcnow() - timedelta(days=5)
            }
        ]

        for f in files_data:
            archived_at = f.get("archived_at")
            conn.execute(text(f"""
                INSERT INTO files (id, name, path, size, file_type, mime_type, hash, status, topic, summary, risk_level, risk_reason, project_id, client_id, created_at, updated_at, archived_at)
                VALUES (
                    '{f['id']}',
                    '{f['name']}',
                    '{f['path']}',
                    {f['size']},
                    '{f['file_type']}',
                    '{f['mime_type']}',
                    '{f['hash']}',
                    '{f['status']}',
                    '{f['topic']}',
                    '{f['summary']}',
                    '{f['risk_level']}',
                    {f"'{f['risk_reason']}'" if f['risk_reason'] else 'NULL'},
                    {f"'{f['project_id']}'" if f['project_id'] else 'NULL'},
                    {f"'{f['client_id']}'" if f['client_id'] else 'NULL'},
                    '{f['created_at']}',
                    '{f['created_at']}',
                    {f"'{archived_at}'" if archived_at else 'NULL'}
                )
                ON CONFLICT DO NOTHING
            """))

        print(f"Added {len(files_data)} files")

        # ============ 5. FILE-TAG ASSOCIATIONS ============
        file_tag_data = []
        # Associate tags with files
        for i, f in enumerate(files_data[:8]):  # First 8 files get tags
            # Give each file 1-3 random tags
            tag_indices = [(i + j) % len(tags_data) for j in range(1, 4)]
            for ti in tag_indices:
                file_tag_data.append({
                    "file_id": f["id"],
                    "tag_id": tags_data[ti]["id"],
                    "created_at": datetime.utcnow() - timedelta(days=i)
                })

        for ft in file_tag_data:
            conn.execute(text(f"""
                INSERT INTO file_tags (file_id, tag_id, created_at)
                VALUES ('{ft['file_id']}', '{ft['tag_id']}', '{ft['created_at']}')
                ON CONFLICT DO NOTHING
            """))

        print(f"Added {len(file_tag_data)} file-tag associations")

        # ============ 6. SUGGESTIONS ============
        suggestions_data = []
        pending_files = [f for f in files_data if f["status"] == "pending"][:5]

        suggestion_templates = [
            ("archive", "/archive/财务报告/2024/", 92, "文件类型为财务报告，建议归档至财务报告目录"),
            ("move", "/archive/培训资料/课程/", 85, "培训类文件建议统一归类管理"),
            ("delete", None, 78, "重复文件检测到相似内容，可考虑清理"),
            ("archive", "/archive/项目文档/智慧城市/", 95, "重要项目文件建议归档保存"),
            ("merge", "/archive/整合文档/", 68, "检测到多个相关文档，建议合并整理"),
        ]

        for i, pf in enumerate(pending_files):
            tmpl = suggestion_templates[i % len(suggestion_templates)]
            suggestions_data.append({
                "id": str(uuid.uuid4()),
                "file_id": pf["id"],
                "action": tmpl[0],
                "target_path": tmpl[1],
                "confidence": tmpl[2],
                "reason": tmpl[3],
                "status": "pending",
                "created_at": datetime.utcnow() - timedelta(days=2, hours=i * 3)
            })

        for s in suggestions_data:
            conn.execute(text(f"""
                INSERT INTO suggestions (id, file_id, action, target_path, confidence, reason, status, created_at, updated_at)
                VALUES ('{s['id']}', '{s['file_id']}', '{s['action']}', {f"'{s['target_path']}'" if s['target_path'] else 'NULL'}, {s['confidence']}, '{s['reason']}', '{s['status']}', '{s['created_at']}', '{s['created_at']}')
                ON CONFLICT DO NOTHING
            """))

        print(f"Added {len(suggestions_data)} suggestions")

        # ============ 7. ARCHIVES ============
        archives_data = []
        archived_files = [f for f in files_data if f["status"] == "archived"]

        for i, af in enumerate(archived_files):
            archives_data.append({
                "id": str(uuid.uuid4()),
                "file_id": af["id"],
                "original_path": af["path"],
                "archived_path": f"/archive/归档库/{af['name']}",
                "operation": "move",
                "project_id": af["project_id"],
                "client_id": af["client_id"],
                "created_at": af.get("archived_at", datetime.utcnow() - timedelta(days=3))
            })

        # Add a few more archive entries for files that were organized
        organized_files = [f for f in files_data if f["status"] == "organized"][:2]
        for i, of in enumerate(organized_files):
            archives_data.append({
                "id": str(uuid.uuid4()),
                "file_id": of["id"],
                "original_path": of["path"],
                "archived_path": f"/archive/整理归档/{of['name']}",
                "operation": "copy",
                "project_id": of["project_id"],
                "client_id": of["client_id"],
                "created_at": datetime.utcnow() - timedelta(days=8 + i)
            })

        for a in archives_data:
            conn.execute(text(f"""
                INSERT INTO archives (id, file_id, original_path, archived_path, operation, project_id, client_id, created_at)
                VALUES (
                    '{a['id']}',
                    '{a['file_id']}',
                    '{a['original_path']}',
                    '{a['archived_path']}',
                    '{a['operation']}',
                    {f"'{a['project_id']}'" if a['project_id'] else 'NULL'},
                    {f"'{a['client_id']}'" if a['client_id'] else 'NULL'},
                    '{a['created_at']}'
                )
                ON CONFLICT DO NOTHING
            """))

        print(f"Added {len(archives_data)} archive records")

        # ============ 8. ACTION HISTORY (stored in suggestions as proxy since no action_history table) ============
        # NOTE: The models.py doesn't have an action_history table, so we use accepted suggestions as history
        history_suggestions = [
            {
                "id": str(uuid.uuid4()),
                "file_id": files_data[1]["id"],  # user-profile.docx
                "action": "archive",
                "target_path": "/archive/用户分析/画像报告/",
                "confidence": 88,
                "reason": "用户分析文档建议长期归档保存",
                "status": "accepted",
                "created_at": datetime.utcnow() - timedelta(days=8)
            },
            {
                "id": str(uuid.uuid4()),
                "file_id": files_data[4]["id"],  # contract-template.zip
                "action": "move",
                "target_path": "/archive/合同模板/标准库/",
                "confidence": 75,
                "reason": "合同模板需妥善保管便于后续使用",
                "status": "accepted",
                "created_at": datetime.utcnow() - timedelta(days=12)
            },
            {
                "id": str(uuid.uuid4()),
                "file_id": files_data[7]["id"],  # smart-city-proposal.pdf
                "action": "archive",
                "target_path": "/archive/项目方案/智慧城市/",
                "confidence": 91,
                "reason": "重要项目方案建议加密归档",
                "status": "accepted",
                "created_at": datetime.utcnow() - timedelta(days=20)
            },
            {
                "id": str(uuid.uuid4()),
                "file_id": files_data[8]["id"],  # trainer-manual.docx
                "action": "move",
                "target_path": "/archive/培训资料/讲师手册/",
                "confidence": 82,
                "reason": "培训资料统一归类便于查找",
                "status": "accepted",
                "created_at": datetime.utcnow() - timedelta(days=15)
            },
            {
                "id": str(uuid.uuid4()),
                "file_id": files_data[11]["id"],  # architecture.png
                "action": "archive",
                "target_path": "/archive/技术文档/架构图/",
                "confidence": 89,
                "reason": "技术架构文档需版本化管理",
                "status": "accepted",
                "created_at": datetime.utcnow() - timedelta(days=18)
            },
        ]

        for h in history_suggestions:
            conn.execute(text(f"""
                INSERT INTO suggestions (id, file_id, action, target_path, confidence, reason, status, created_at, updated_at)
                VALUES ('{h['id']}', '{h['file_id']}', '{h['action']}', {f"'{h['target_path']}'" if h['target_path'] else 'NULL'}, {h['confidence']}, '{h['reason']}', '{h['status']}', '{h['created_at']}', '{h['created_at']}')
                ON CONFLICT DO NOTHING
            """))

        print(f"Added {len(history_suggestions)} action history records (as accepted suggestions)")

        print("\n=== Seed completed successfully ===")


if __name__ == "__main__":
    run_seed()