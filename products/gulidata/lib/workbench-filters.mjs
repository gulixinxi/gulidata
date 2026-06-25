export function toggleSelection(selectedIds, id) {
  return selectedIds.includes(id)
    ? selectedIds.filter((selectedId) => selectedId !== id)
    : [...selectedIds, id];
}

export function filterArchiveFiles(
  files,
  { searchQuery, selectedTags, selectedProjectName, selectedClientName },
) {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return files.filter((file) => {
    const tags = Array.isArray(file.tags) ? file.tags : [];
    const searchableFields = [
      file.name,
      file.path,
      file.project,
      file.client,
      ...tags,
    ]
      .filter(Boolean)
      .map((value) => String(value).toLowerCase());

    const matchesQuery =
      !normalizedQuery ||
      searchableFields.some((value) => value.includes(normalizedQuery));

    const matchesTags =
      selectedTags.length === 0 ||
      selectedTags.every((tag) => tags.includes(tag));

    const matchesProject =
      !selectedProjectName || file.project === selectedProjectName;

    const matchesClient =
      !selectedClientName || file.client === selectedClientName;

    return matchesQuery && matchesTags && matchesProject && matchesClient;
  });
}

export function filterDuplicateGroups(groups, searchQuery) {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  if (!normalizedQuery) {
    return groups;
  }

  return groups.filter((group) =>
    group.files.some((file) => {
      const name = String(file.name || "").toLowerCase();
      const path = String(file.path || "").toLowerCase();
      return (
        name.includes(normalizedQuery) || path.includes(normalizedQuery)
      );
    }),
  );
}

export function normalizeDuplicateGroups(data) {
  if (Array.isArray(data?.groups)) {
    return data.groups;
  }

  if (!Array.isArray(data?.duplicates)) {
    return [];
  }

  return data.duplicates.map((group) => {
    const files = Array.isArray(group.files) ? group.files : [];
    const totalSize = files.reduce(
      (sum, file) => sum + Number(file.size || 0),
      0,
    );

    return {
      id: group.id || group.hash,
      files,
      total_size: group.total_size ?? totalSize,
      file_count: group.file_count ?? files.length,
    };
  });
}
