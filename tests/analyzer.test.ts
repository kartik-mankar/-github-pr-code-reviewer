import { analyzeFiles } from "../src/analyzer/rules";
import { getAddedLines } from "../src/analyzer/diff";
import { buildReport } from "../src/analyzer/report";
import { ChangedFile } from "../src/types";

describe("diff parser", () => {
  it("returns added lines with new-file line numbers", () => {
    const lines = getAddedLines("@@ -1,2 +1,3 @@\n const a = 1;\n+const b = 2;\n-old();\n+newCall();");
    expect(lines).toEqual([
      { lineNumber: 2, content: "const b = 2;" },
      { lineNumber: 3, content: "newCall();" }
    ]);
  });
});

describe("static analysis", () => {
  const sample: ChangedFile[] = [{
    filename: "src/login.ts",
    status: "modified",
    additions: 2,
    deletions: 0,
    patch: '@@ -1,0 +1,2 @@\n+const apiKey = "MY_SUPER_SECRET_KEY";\n+if (user == null) { return false; }'
  }];

  it("detects likely hardcoded credentials and loose equality", () => {
    const findings = analyzeFiles(sample);
    expect(findings.some((f) => f.ruleId === "SEC001")).toBe(true);
    expect(findings.some((f) => f.ruleId === "QUAL001")).toBe(true);
  });

  it("creates a report with severity counts", () => {
    const findings = analyzeFiles(sample);
    const report = buildReport("demo/repo", 7, "Example PR", "https://github.com/demo/repo/pull/7", sample, findings);
    expect(report.repository).toBe("demo/repo");
    expect(report.summary.HIGH).toBeGreaterThanOrEqual(1);
    expect(report.filesAnalyzed).toBe(1);
  });
});
