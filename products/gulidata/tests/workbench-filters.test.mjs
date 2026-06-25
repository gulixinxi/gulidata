import test from "node:test";
import assert from "node:assert/strict";

import {
  toggleSelection,
  filterArchiveFiles,
  filterDuplicateGroups,
  normalizeDuplicateGroups,
} from "../lib/workbench-filters.mjs";

test("toggleSelection adds an id when it is not selected", () => {
  assert.deepEqual(toggleSelection(["f1"], "f2"), ["f1", "f2"]);
});

test("toggleSelection removes an id when it is already selected", () => {
  assert.deepEqual(toggleSelection(["f1", "f2"], "f2"), ["f1"]);
});

test("filterArchiveFiles applies search and tag filters together", () => {
  const files = [
    {
      id: "a1",
      name: "合同模板.pdf",
      path: "/archive/contracts/template.pdf",
      project: "项目A",
      client: "客户甲",
      tags: ["合同", "模板"],
    },
    {
      id: "a2",
      name: "客户信息.xlsx",
      path: "/archive/clients/info.xlsx",
      project: "项目B",
      client: "客户乙",
      tags: ["客户", "数据"],
    },
  ];

  const result = filterArchiveFiles(files, {
    searchQuery: "合同",
    selectedTags: ["模板"],
    selectedProjectName: null,
    selectedClientName: null,
  });

  assert.deepEqual(
    result.map((file) => file.id),
    ["a1"],
  );
});

test("filterArchiveFiles applies project and client filters", () => {
  const files = [
    { id: "a1", name: "A", path: "/a", project: "项目A", client: "客户甲", tags: [] },
    { id: "a2", name: "B", path: "/b", project: "项目B", client: "客户乙", tags: [] },
  ];

  const result = filterArchiveFiles(files, {
    searchQuery: "",
    selectedTags: [],
    selectedProjectName: "项目B",
    selectedClientName: "客户乙",
  });

  assert.deepEqual(
    result.map((file) => file.id),
    ["a2"],
  );
});

test("filterDuplicateGroups keeps groups whose file names match the query", () => {
  const groups = [
    {
      id: "g1",
      files: [
        { id: "f1", name: "备份_v1.zip", path: "/backup/v1.zip", size: 100 },
        { id: "f2", name: "备份_v2.zip", path: "/backup/v2.zip", size: 100 },
      ],
      total_size: 200,
      file_count: 2,
    },
    {
      id: "g2",
      files: [{ id: "f3", name: "照片.jpg", path: "/img/photo.jpg", size: 50 }],
      total_size: 50,
      file_count: 1,
    },
  ];

  const result = filterDuplicateGroups(groups, "备份");

  assert.deepEqual(
    result.map((group) => group.id),
    ["g1"],
  );
});

test("normalizeDuplicateGroups supports both groups and duplicates payloads", () => {
  const normalizedFromGroups = normalizeDuplicateGroups({
    groups: [
      {
        id: "g1",
        files: [{ id: "f1", name: "a", path: "/a", size: 100 }],
        total_size: 100,
        file_count: 1,
      },
    ],
  });

  const normalizedFromDuplicates = normalizeDuplicateGroups({
    duplicates: [
      {
        hash: "abc123",
        files: [
          { id: "f1", name: "备份_v1.zip", path: "/backup/v1.zip", size: 100 },
          { id: "f2", name: "备份_v2.zip", path: "/backup/v2.zip", size: 100 },
        ],
      },
    ],
  });

  assert.equal(normalizedFromGroups[0].id, "g1");
  assert.equal(normalizedFromDuplicates[0].id, "abc123");
  assert.equal(normalizedFromDuplicates[0].file_count, 2);
  assert.equal(normalizedFromDuplicates[0].total_size, 200);
});
