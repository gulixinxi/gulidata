/**
 * Prompt Kit Package
 * 
 * All prompts centralized here for maintainability.
 * Each prompt should be a function that returns the prompt string.
 */

// File classification prompt
export function classifyFilePrompt(fileName: string, fileExtension: string, fileSize: number): string {
  return `分析以下文件的特征，建议合适的归档标签和项目分类：
- 文件名: ${fileName}
- 类型: ${fileExtension}
- 大小: ${fileSize} bytes

请输出JSON格式的分类建议。`
}

// Tag suggestion prompt
export function suggestTagsPrompt(content: string): string {
  return `从以下内容中提取关键词标签（最多5个）：
${content.slice(0, 1000)}

请返回标签数组。`
}

// Duplicate detection prompt
export function duplicateCheckPrompt(file1: string, file2: string): string {
  return `比较两个文件是否重复：
文件1: ${file1}
文件2: ${file2}

如果重复返回 "duplicate": true，否则返回 "duplicate": false。`
}

// Archive suggestion prompt
export function archiveSuggestionPrompt(fileInfo: string): string {
  return `基于文件信息，建议最佳的归档位置：
${fileInfo}

考虑：项目归属、客户分类、时间因素。`
}
