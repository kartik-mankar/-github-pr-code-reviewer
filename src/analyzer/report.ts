import { ChangedFile, Finding, ReviewReport, Severity } from "../types";

export function buildReport(
  repository: string,
  pullRequest: number,
  title: string,
  url: string,
  files: ChangedFile[],
  findings: Finding[]
): ReviewReport {
  const summary: Record<Severity, number> = {
    CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFO: 0
  };
  for (const finding of findings) summary[finding.severity] += 1;

  const limitations: string[] = [];
  if (files.some((file) => !file.patch)) {
    limitations.push("One or more files had no patch (for example binary, oversized, or unsupported changes) and could not be line-analyzed.");
  }
  limitations.push("Static checks are heuristic and may produce false positives or miss issues; findings require human review.");
  limitations.push("Test-file naming is only a weak signal and does not measure actual test coverage.");
  return {
    repository, pullRequest, title, url,
    analyzedAt: new Date().toISOString(),
    filesAnalyzed: files.length,
    findings,
    summary,
    limitations
  };
}
