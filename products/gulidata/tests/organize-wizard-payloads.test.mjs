import test from "node:test";
import assert from "node:assert/strict";

import {
  getPathLeaf,
  normalizePreviewPayload,
  normalizeScanItem,
  serializePreviewPayload,
} from "../lib/organize/wizard-payloads.mjs";

test("normalizeScanItem accepts backend camelCase and fills safe defaults", () => {
  const item = normalizeScanItem({
    id: "item-1",
    name: "合同.pdf",
    path: "D:\\Downloads\\合同.pdf",
    confidence: 92,
    protected: true,
    protectedReason: "压缩包默认整体处理",
    size: 1024,
  });

  assert.equal(item.type, "normal_file");
  assert.equal(item.protected, true);
  assert.equal(item.scanDepth, 0);
  assert.equal(item.childrenCount, 0);
});

test("normalizePreviewPayload maps backend snake_case fields and conflict status", () => {
  const preview = normalizePreviewPayload(
    {
      task_id: "task-1",
      source_path: "D:\\Downloads",
      target_base_path: "D:\\Archive",
      action_mode: "move_to_archive",
      total_count: 1,
      move_count: 1,
      copy_count: 0,
      skip_count: 0,
      protected_count: 0,
      conflict_count: 1,
      estimated_size: 1024,
      items: [
        {
          id: "preview-1",
          name: "报价单.xlsx",
          sourcePath: "D:\\Downloads\\报价单.xlsx",
          targetPath: "D:\\Archive\\2026\\表格\\报价单.xlsx",
          objectType: "normal_file",
          action: "move_to_archive",
          protected: false,
          moveAsUnit: false,
          conflictStatus: "rename_required",
          size: 1024,
        },
      ],
    },
    { taskId: "fallback" },
  );

  assert.equal(preview.taskId, "task-1");
  assert.equal(preview.sourcePath, "D:\\Downloads");
  assert.equal(preview.totalCount, 1);
  assert.equal(preview.items[0].conflictStatus, "rename");
});

test("normalizePreviewPayload derives counts when backend only returns items", () => {
  const preview = normalizePreviewPayload({
    items: [
      { id: "1", action: "move_as_unit", protected: true, conflictStatus: "none", size: 10 },
      { id: "2", action: "copy_to_archive", protected: false, conflictStatus: "none", size: 20 },
      { id: "3", action: "analyze_only", protected: false, conflictStatus: "rename_required", size: 30 },
    ],
  });

  assert.equal(preview.totalCount, 3);
  assert.equal(preview.moveCount, 1);
  assert.equal(preview.copyCount, 1);
  assert.equal(preview.skipCount, 1);
  assert.equal(preview.protectedCount, 1);
  assert.equal(preview.conflictCount, 1);
  assert.equal(preview.estimatedSize, 60);
});

test("serializePreviewPayload keeps full preview for execute fallback", () => {
  const serialized = serializePreviewPayload({
    taskId: "task-2",
    sourcePath: "D:\\Downloads",
    targetBasePath: "D:\\Archive",
    actionMode: "copy_to_archive",
    items: [{ id: "preview-1", name: "a.txt" }],
    totalCount: 1,
    moveCount: 0,
    copyCount: 1,
    skipCount: 0,
    protectedCount: 0,
    conflictCount: 0,
    estimatedSize: 12,
    risks: [],
  });

  assert.equal(serialized.task_id, "task-2");
  assert.equal(serialized.target_base_path, "D:\\Archive");
  assert.equal(serialized.items.length, 1);
});

test("getPathLeaf supports Windows and POSIX paths", () => {
  assert.equal(getPathLeaf("D:\\Archive\\2026\\文档\\合同.pdf"), "合同.pdf");
  assert.equal(getPathLeaf("/archive/2026/文档/合同.pdf"), "合同.pdf");
});
