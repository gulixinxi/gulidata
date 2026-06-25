/**
 * AI Core Package
 *
 * All AI capabilities centralized here:
 * - File classification
 * - Tag suggestion
 * - Duplicate detection
 * - OCR processing
 * - Knowledge embedding
 */

export interface FileAnalysis {
  fileId: string;
  suggestedTags: string[];
  suggestedArchive: {
    projectId?: string;
    clientId?: string;
  };
  duplicateOf?: string;
  riskLevel: "low" | "medium" | "high";
  riskReason?: string;
}

export interface AIClassifier {
  classifyFile(filePath: string): Promise<FileAnalysis>;
  suggestTags(content: string): Promise<string[]>;
  detectDuplicates(fileHash: string): Promise<string[]>;
}

export interface KnowledgeEmbedder {
  embedFile(fileId: string, content: string): Promise<void>;
  search(query: string, limit?: number): Promise<string[]>;
}

// Duplicate detection
export {
  DuplicateDetector,
  DuplicateGroup,
} from "./detectors/duplicate_detector";

// Content analysis
export {
  ContentAnalyzer,
  ContentAnalysisResult,
} from "./analyzers/content_analyzer";
