import test from "node:test";
import assert from "node:assert/strict";

import { buildDashboardHomeModel } from "../lib/dashboard-home.mjs";

test("buildDashboardHomeModel maps analytics, files and archives into dashboard sections", () => {
  const dashboard = buildDashboardHomeModel({
    analytics: {
      overview: {
        total_files: 128,
        total_size: 1024 * 1024 * 256,
        total_projects: 4,
        total_clients: 7,
        archived_files: 32,
        pending_files: 6,
      },
      file_types: [
        { type: "contract", count: 12, total_size: 4096 },
        { type: "image", count: 40, total_size: 8192 },
        { type: "video", count: 5, total_size: 16384 },
        { type: "document", count: 71, total_size: 32768 },
      ],
      recent_activity: [
        {
          date: "2026-05-22",
          files_archived: 4,
          files_scanned: 18,
          files_deleted: 1,
        },
      ],
    },
    files: {
      files: [
        {
          id: "f-1",
          name: "合同_A.pdf",
          path: "/workspace/contracts/合同_A.pdf",
          size: 2048,
          file_type: "pdf",
          status: "pending",
          updated_at: "2026-05-23T09:00:00Z",
        },
        {
          id: "f-2",
          name: "截图_001.png",
          path: "/workspace/wechat/截图_001.png",
          size: 1024,
          file_type: "image",
          status: "duplicate",
          updated_at: "2026-05-23T08:00:00Z",
        },
      ],
      total: 2,
      page: 1,
      page_size: 20,
    },
    archives: {
      files: [
        {
          id: "a-1",
          name: "已归档合同.pdf",
          path: "/archive/client-a/已归档合同.pdf",
          size: 4096,
          archived_at: "2026-05-23T07:30:00Z",
        },
      ],
      total: 1,
      page: 1,
    },
    now: "2026-05-23T10:00:00Z",
  });

  assert.equal(dashboard.liveStatus.scannedCount, 128);
  assert.equal(dashboard.liveStatus.isScanning, true);
  assert.equal(dashboard.liveStatus.fileStats.contracts, 12);
  assert.equal(dashboard.liveStatus.fileStats.images, 40);
  assert.equal(dashboard.activities[0].action, "archive");
  assert.equal(dashboard.activities[0].fileName, "已归档合同.pdf");
  assert.equal(dashboard.recentFiles.length, 3);
  assert.equal(dashboard.recentFiles[0].type, "pdf");
  assert.match(dashboard.aiSuggestions[0].title, /6 个文件待整理/);
});

test("buildDashboardHomeModel tolerates missing payload sections", () => {
  const dashboard = buildDashboardHomeModel({
    analytics: {
      overview: {
        total_files: 0,
        total_size: 0,
        total_projects: 0,
        total_clients: 0,
        archived_files: 0,
        pending_files: 0,
      },
      file_types: [],
      recent_activity: [],
    },
    files: { files: [], total: 0, page: 1, page_size: 20 },
    archives: { files: [], total: 0, page: 1 },
    now: "2026-05-23T10:00:00Z",
  });

  assert.equal(dashboard.liveStatus.isScanning, false);
  assert.equal(dashboard.activities.length, 0);
  assert.equal(dashboard.recentFiles.length, 0);
  assert.equal(dashboard.aiSuggestions.length, 0);
});
