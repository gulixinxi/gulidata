import json
import os
import shutil
from dataclasses import asdict, dataclass
from datetime import datetime
from pathlib import Path
import tkinter as tk
from tkinter import filedialog, messagebox, ttk


STATE_DIR = Path.home() / ".filo_py_demo"
STATE_FILE = STATE_DIR / "state.json"


@dataclass
class Suggestion:
    source_path: str
    file_name: str
    file_type: str
    size_bytes: int
    category: str
    confidence: float
    reason: str
    target_path: str
    status: str = "pending"


class DemoState:
    def __init__(self) -> None:
        self.data = {"batches": []}
        self.load()

    def load(self) -> None:
        STATE_DIR.mkdir(parents=True, exist_ok=True)
        if STATE_FILE.exists():
            with STATE_FILE.open("r", encoding="utf-8") as fh:
                self.data = json.load(fh)

    def save(self) -> None:
        STATE_DIR.mkdir(parents=True, exist_ok=True)
        with STATE_FILE.open("w", encoding="utf-8") as fh:
            json.dump(self.data, fh, ensure_ascii=False, indent=2)

    def record_batch(self, batch: dict) -> None:
        self.data["batches"].insert(0, batch)
        self.data["batches"] = self.data["batches"][:20]
        self.save()

    def list_batches(self) -> list[dict]:
        return self.data.get("batches", [])

    def latest_batch(self) -> dict | None:
        batches = self.list_batches()
        return batches[0] if batches else None


class FiloDemoApp:
    CATEGORY_RULES = [
        ("合同资料", ("合同", "报价", "协议", "invoice", "contract"), ("pdf", "doc", "docx")),
        ("运营方案", ("方案", "策划", "投放", "campaign", "plan"), ("doc", "docx", "md", "ppt", "pptx")),
        ("数据报表", ("报表", "数据", "复盘", "report", "data"), ("xlsx", "csv", "xls")),
        ("图片素材", ("海报", "封面", "截图", "image", "banner"), ("png", "jpg", "jpeg", "webp")),
        ("视频素材", ("视频", "剪辑", "口播", "video"), ("mp4", "mov", "mkv")),
        ("压缩归档", ("备份", "archive", "压缩", "zip"), ("zip", "rar", "7z")),
    ]

    def __init__(self, root: tk.Tk) -> None:
        self.root = root
        self.root.title("Filo Python Demo")
        self.root.geometry("1360x860")
        self.root.minsize(1180, 760)

        self.state = DemoState()
        self.selected_dir = tk.StringVar()
        self.target_dir = tk.StringVar()
        self.status_text = tk.StringVar(value="准备就绪，先选择一个目录。")
        self.summary_text = tk.StringVar(value="等待扫描")
        self.mode_text = tk.StringVar(value="预览模式")
        self.suggestions: list[Suggestion] = []
        self.selected_index: int | None = None

        self._build_ui()
        self.refresh_history()

    def _build_ui(self) -> None:
        self.root.configure(bg="#f5f7fa")
        main = ttk.Frame(self.root, padding=14)
        main.pack(fill="both", expand=True)
        main.columnconfigure(1, weight=1)
        main.columnconfigure(2, weight=1)
        main.rowconfigure(1, weight=1)

        header = ttk.Frame(main)
        header.grid(row=0, column=0, columnspan=3, sticky="ew", pady=(0, 12))
        header.columnconfigure(1, weight=1)
        ttk.Label(header, text="Filo Python Demo", font=("Microsoft YaHei UI", 18, "bold")).grid(
            row=0, column=0, sticky="w"
        )
        ttk.Label(
            header,
            text="先看界面和操作流：扫描、建议、预览执行、撤销批次。",
            foreground="#5b6470",
        ).grid(row=1, column=0, sticky="w", pady=(4, 0))
        ttk.Label(header, textvariable=self.mode_text, foreground="#0f62fe").grid(row=0, column=2, sticky="e")

        self._build_left_panel(main)
        self._build_center_panel(main)
        self._build_right_panel(main)

        footer = ttk.Frame(main)
        footer.grid(row=2, column=0, columnspan=3, sticky="ew", pady=(12, 0))
        footer.columnconfigure(0, weight=1)
        ttk.Label(footer, textvariable=self.status_text, foreground="#4b5563").grid(row=0, column=0, sticky="w")
        ttk.Label(footer, textvariable=self.summary_text, foreground="#0f62fe").grid(row=0, column=1, sticky="e")

    def _build_left_panel(self, parent: ttk.Frame) -> None:
        frame = ttk.LabelFrame(parent, text="整理控制台", padding=12)
        frame.grid(row=1, column=0, sticky="nsew", padx=(0, 12))
        frame.columnconfigure(0, weight=1)

        ttk.Label(frame, text="源目录").grid(row=0, column=0, sticky="w")
        entry = ttk.Entry(frame, textvariable=self.selected_dir)
        entry.grid(row=1, column=0, sticky="ew", pady=(6, 8))

        btns = ttk.Frame(frame)
        btns.grid(row=2, column=0, sticky="ew")
        btns.columnconfigure((0, 1), weight=1)
        ttk.Button(btns, text="浏览目录", command=self.choose_directory).grid(row=0, column=0, sticky="ew", padx=(0, 6))
        ttk.Button(btns, text="快速扫描", command=self.scan_directory).grid(row=0, column=1, sticky="ew")

        ttk.Label(frame, text="目标目录").grid(row=3, column=0, sticky="w", pady=(12, 0))
        ttk.Entry(frame, textvariable=self.target_dir).grid(row=4, column=0, sticky="ew", pady=(6, 8))

        action_row = ttk.Frame(frame)
        action_row.grid(row=5, column=0, sticky="ew")
        action_row.columnconfigure((0, 1), weight=1)
        ttk.Button(action_row, text="预览计划", command=self.preview_plan).grid(row=0, column=0, sticky="ew", padx=(0, 6))
        ttk.Button(action_row, text="执行整理", command=self.execute_plan).grid(row=0, column=1, sticky="ew")

        action_row2 = ttk.Frame(frame)
        action_row2.grid(row=6, column=0, sticky="ew", pady=(8, 0))
        action_row2.columnconfigure((0, 1), weight=1)
        ttk.Button(action_row2, text="撤销最近批次", command=self.undo_latest_batch).grid(
            row=0, column=0, sticky="ew", padx=(0, 6)
        )
        ttk.Button(action_row2, text="重新加载历史", command=self.refresh_history).grid(row=0, column=1, sticky="ew")

        ttk.Separator(frame, orient="horizontal").grid(row=7, column=0, sticky="ew", pady=14)
        ttk.Label(frame, text="最近批次", font=("Microsoft YaHei UI", 10, "bold")).grid(row=8, column=0, sticky="w")

        self.history_list = tk.Listbox(frame, height=16, activestyle="none")
        self.history_list.grid(row=9, column=0, sticky="nsew", pady=(8, 0))
        self.history_list.bind("<<ListboxSelect>>", self.on_history_selected)
        frame.rowconfigure(9, weight=1)

    def _build_center_panel(self, parent: ttk.Frame) -> None:
        frame = ttk.LabelFrame(parent, text="整理建议", padding=12)
        frame.grid(row=1, column=1, sticky="nsew", padx=(0, 12))
        frame.columnconfigure(0, weight=1)
        frame.rowconfigure(1, weight=1)

        toolbar = ttk.Frame(frame)
        toolbar.grid(row=0, column=0, sticky="ew", pady=(0, 8))
        toolbar.columnconfigure(0, weight=1)
        ttk.Label(toolbar, text="扫描后会生成可审查的整理计划。", foreground="#5b6470").grid(row=0, column=0, sticky="w")

        columns = ("file_name", "category", "confidence", "target")
        self.tree = ttk.Treeview(frame, columns=columns, show="headings", selectmode="browse")
        self.tree.heading("file_name", text="文件")
        self.tree.heading("category", text="建议分类")
        self.tree.heading("confidence", text="置信度")
        self.tree.heading("target", text="目标路径")
        self.tree.column("file_name", width=220, anchor="w")
        self.tree.column("category", width=120, anchor="center")
        self.tree.column("confidence", width=80, anchor="center")
        self.tree.column("target", width=320, anchor="w")
        self.tree.grid(row=1, column=0, sticky="nsew")
        self.tree.bind("<<TreeviewSelect>>", self.on_tree_selected)

        yscroll = ttk.Scrollbar(frame, orient="vertical", command=self.tree.yview)
        self.tree.configure(yscrollcommand=yscroll.set)
        yscroll.grid(row=1, column=1, sticky="ns")

    def _build_right_panel(self, parent: ttk.Frame) -> None:
        frame = ttk.LabelFrame(parent, text="分析详情", padding=12)
        frame.grid(row=1, column=2, sticky="nsew")
        frame.columnconfigure(0, weight=1)
        frame.rowconfigure(1, weight=1)

        metrics = ttk.Frame(frame)
        metrics.grid(row=0, column=0, sticky="ew", pady=(0, 12))
        metrics.columnconfigure((0, 1, 2), weight=1)
        self.metric_labels = []
        for idx, title in enumerate(("扫描文件", "高置信度", "待确认")):
            card = ttk.LabelFrame(metrics, text=title, padding=10)
            card.grid(row=0, column=idx, sticky="ew", padx=(0, 8 if idx < 2 else 0))
            label = ttk.Label(card, text="0", font=("Microsoft YaHei UI", 16, "bold"))
            label.pack(anchor="w")
            self.metric_labels.append(label)

        self.detail_text = tk.Text(
            frame,
            wrap="word",
            height=30,
            bg="#fbfcfe",
            relief="flat",
            padx=12,
            pady=12,
            font=("Consolas", 10),
        )
        self.detail_text.grid(row=1, column=0, sticky="nsew")
        self.detail_text.insert("1.0", "选择一条建议后，这里会显示分类原因、目标路径和执行说明。")
        self.detail_text.configure(state="disabled")

    def choose_directory(self) -> None:
        picked = filedialog.askdirectory(title="选择要整理的目录")
        if not picked:
            return
        self.selected_dir.set(picked)
        if not self.target_dir.get():
            self.target_dir.set(str(Path(picked) / "已整理"))
        self.status_text.set(f"已选择目录: {picked}")

    def scan_directory(self) -> None:
        source = Path(self.selected_dir.get().strip())
        if not source.exists() or not source.is_dir():
            messagebox.showwarning("提示", "请先选择有效目录。")
            return

        target = self.target_dir.get().strip()
        if not target:
            self.target_dir.set(str(source / "已整理"))
            target = self.target_dir.get()

        collected: list[Suggestion] = []
        for item in sorted(source.iterdir(), key=lambda p: p.name.lower()):
            if item.name == "已整理" or item.is_dir():
                continue
            category, confidence, reason = self.classify_file(item)
            destination = Path(target) / category / item.name
            collected.append(
                Suggestion(
                    source_path=str(item),
                    file_name=item.name,
                    file_type=item.suffix.lower().lstrip(".") or "unknown",
                    size_bytes=item.stat().st_size,
                    category=category,
                    confidence=confidence,
                    reason=reason,
                    target_path=str(destination),
                )
            )

        self.suggestions = collected
        self.selected_index = None
        self.refresh_suggestions()
        self.status_text.set(f"扫描完成: {source}")
        self.mode_text.set("预览模式")

    def classify_file(self, path: Path) -> tuple[str, float, str]:
        name = path.stem.lower()
        ext = path.suffix.lower().lstrip(".")
        for category, keywords, exts in self.CATEGORY_RULES:
            if any(key in name for key in keywords) or ext in exts:
                confidence = 0.93 if any(key in name for key in keywords) else 0.84
                reason = f"文件名命中关键词或扩展名规则，建议进入「{category}」。"
                return category, confidence, reason

        if path.stat().st_size > 50 * 1024 * 1024:
            return "大文件待审", 0.62, "体积较大，先单独归类，避免误整理。"

        return "通用收纳", 0.58, "未命中明显规则，放入通用收纳，建议人工复核。"

    def refresh_suggestions(self) -> None:
        for item in self.tree.get_children():
            self.tree.delete(item)

        high_conf = 0
        pending = 0
        for idx, suggestion in enumerate(self.suggestions):
            if suggestion.confidence >= 0.8:
                high_conf += 1
            if suggestion.confidence < 0.8:
                pending += 1
            self.tree.insert(
                "",
                "end",
                iid=str(idx),
                values=(
                    suggestion.file_name,
                    suggestion.category,
                    f"{int(suggestion.confidence * 100)}%",
                    suggestion.target_path,
                ),
            )

        self.metric_labels[0].configure(text=str(len(self.suggestions)))
        self.metric_labels[1].configure(text=str(high_conf))
        self.metric_labels[2].configure(text=str(pending))
        self.summary_text.set(f"{len(self.suggestions)} 个文件，{high_conf} 个高置信度建议")

    def preview_plan(self) -> None:
        if not self.suggestions:
            messagebox.showinfo("提示", "先扫描目录，才能预览整理计划。")
            return
        self.mode_text.set("预览模式")
        self.status_text.set("当前为预览模式，还没有移动任何文件。")
        self.show_detail_summary()

    def execute_plan(self) -> None:
        if not self.suggestions:
            messagebox.showinfo("提示", "没有可执行的整理计划。")
            return
        if not messagebox.askyesno("确认整理", "确认按照当前计划移动文件吗？"):
            return

        batch_id = datetime.now().strftime("%Y%m%d_%H%M%S")
        executed = []
        errors = []
        for suggestion in self.suggestions:
            src = Path(suggestion.source_path)
            dst = Path(suggestion.target_path)
            try:
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.move(str(src), str(dst))
                suggestion.status = "done"
                executed.append(
                    {
                        "file_name": suggestion.file_name,
                        "source_path": suggestion.source_path,
                        "dest_path": str(dst),
                        "category": suggestion.category,
                    }
                )
            except Exception as exc:  # noqa: BLE001
                suggestion.status = "failed"
                errors.append(f"{suggestion.file_name}: {exc}")

        if executed:
            self.state.record_batch(
                {
                    "batch_id": batch_id,
                    "created_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                    "file_count": len(executed),
                    "categories": ", ".join(sorted({item["category"] for item in executed})),
                    "operations": executed,
                }
            )
            self.refresh_history()

        self.mode_text.set("已执行")
        if errors:
            self.status_text.set(f"已完成 {len(executed)} 个文件，另有 {len(errors)} 个失败。")
            messagebox.showwarning("部分失败", "\n".join(errors[:8]))
        else:
            self.status_text.set(f"整理完成，批次 {batch_id} 已记录。")
        self.show_detail_summary(batch_id=batch_id, executed=len(executed), errors=errors)

    def undo_latest_batch(self) -> None:
        batch = self.state.latest_batch()
        if not batch:
            messagebox.showinfo("提示", "还没有可撤销的批次。")
            return
        if not messagebox.askyesno("确认撤销", f"撤销最近批次 {batch['batch_id']} 吗？"):
            return

        restored = 0
        errors = []
        for op in batch.get("operations", []):
            src = Path(op["dest_path"])
            dst = Path(op["source_path"])
            try:
                dst.parent.mkdir(parents=True, exist_ok=True)
                if dst.exists():
                    dst = dst.with_stem(f"{dst.stem}_restored")
                shutil.move(str(src), str(dst))
                restored += 1
            except Exception as exc:  # noqa: BLE001
                errors.append(f"{op['file_name']}: {exc}")

        self.status_text.set(f"撤销完成: 恢复 {restored} 个文件。")
        self.mode_text.set("已撤销")
        detail = [f"批次: {batch['batch_id']}", f"恢复文件: {restored}"]
        if errors:
            detail.append("")
            detail.extend(errors)
        self.set_detail("\n".join(detail))
        if errors:
            messagebox.showwarning("部分失败", "\n".join(errors[:8]))

    def refresh_history(self) -> None:
        self.history_list.delete(0, tk.END)
        for batch in self.state.list_batches():
            label = f"{batch['batch_id']} | {batch['file_count']} 文件 | {batch['categories']}"
            self.history_list.insert(tk.END, label)

    def on_tree_selected(self, _event: object) -> None:
        selection = self.tree.selection()
        if not selection:
            return
        self.selected_index = int(selection[0])
        suggestion = self.suggestions[self.selected_index]
        size_kb = max(1, suggestion.size_bytes // 1024)
        detail = [
            f"文件: {suggestion.file_name}",
            f"类型: {suggestion.file_type}",
            f"大小: {size_kb} KB",
            "",
            f"建议分类: {suggestion.category}",
            f"置信度: {int(suggestion.confidence * 100)}%",
            f"原因: {suggestion.reason}",
            "",
            f"源路径: {suggestion.source_path}",
            f"目标路径: {suggestion.target_path}",
            "",
            "操作说明:",
            "1. 扫描后先看高置信度建议",
            "2. 低于 80% 的建议建议人工复核",
            "3. 点击“执行整理”后会真实移动文件",
            "4. 左侧可撤销最近一次批次",
        ]
        self.set_detail("\n".join(detail))

    def on_history_selected(self, _event: object) -> None:
        selection = self.history_list.curselection()
        if not selection:
            return
        batch = self.state.list_batches()[selection[0]]
        detail = [
            f"批次: {batch['batch_id']}",
            f"时间: {batch['created_at']}",
            f"文件数: {batch['file_count']}",
            f"分类: {batch['categories']}",
            "",
            "最近操作:",
        ]
        for op in batch.get("operations", [])[:12]:
            detail.append(f"- {op['file_name']} -> {op['category']}")
        self.set_detail("\n".join(detail))

    def show_detail_summary(self, batch_id: str | None = None, executed: int = 0, errors: list[str] | None = None) -> None:
        total = len(self.suggestions)
        hi = sum(1 for s in self.suggestions if s.confidence >= 0.8)
        lines = [
            "整理总览",
            "",
            f"候选文件: {total}",
            f"高置信度: {hi}",
            f"待人工复核: {total - hi}",
        ]
        if batch_id:
            lines.extend(["", f"执行批次: {batch_id}", f"已移动文件: {executed}"])
        if errors:
            lines.extend(["", "失败明细:"])
            lines.extend(errors[:10])
        self.set_detail("\n".join(lines))

    def set_detail(self, text: str) -> None:
        self.detail_text.configure(state="normal")
        self.detail_text.delete("1.0", tk.END)
        self.detail_text.insert("1.0", text)
        self.detail_text.configure(state="disabled")


def main() -> None:
    root = tk.Tk()
    try:
        from ctypes import windll

        windll.shcore.SetProcessDpiAwareness(1)
    except Exception:  # noqa: BLE001
        pass
    style = ttk.Style(root)
    if "vista" in style.theme_names():
        style.theme_use("vista")
    app = FiloDemoApp(root)
    app.set_detail(
        "欢迎。\n\n这是一个 Python 版 Filo 交互原型，重点是把原版 CLI 的主流程变成可视化操作面板。"
        "\n\n建议先选一个测试目录，再点“快速扫描”。"
    )
    root.mainloop()


if __name__ == "__main__":
    main()
