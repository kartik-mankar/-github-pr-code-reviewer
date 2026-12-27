export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";
export type FindingCategory =
  | "SECURITY"
  | "BUG"
  | "VALIDATION"
  | "CODE_QUALITY"
  | "TEST_COVERAGE";

export interface Finding {
  ruleId: string;
  severity: Severity;
  category: FindingCategory;
  title: string;
  file: string;
  line?: number;
  evidence: string;
  explanation: string;
  suggestedFix: string;
}

export interface ReviewReport {
  repository: string;
  pullRequest: number;
  title: string;
  url: string;
  analyzedAt: string;
  filesAnalyzed: number;
  findings: Finding[];
  summary: Record<Severity, number>;
  limitations: string[];
}

export interface ChangedFile {
  filename: string;
  status: string;
  patch?: string;
  additions: number;
  deletions: number;
}
