import { ChangedFile, Finding } from "../types";
import { getAddedLines } from "./diff";

const SECRET_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: "credential-like assignment", regex: /(?:api[_-]?key|secret|password|token|access[_-]?key)\s*[:=]\s*["'][^"']{6,}["']/i },
  { name: "private key material", regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ }
];

const SOURCE_EXTENSIONS = /\.(?:js|jsx|ts|tsx|py|java|go|rb|php|cs|cpp|c|h|sql)$/i;
const TEST_NAME = /(^|[/\\])(__tests__|tests?|spec)([/\\.]|$)|\.(test|spec)\.[^.]+$/i;

export function analyzeFiles(files: ChangedFile[]): Finding[] {
  const findings: Finding[] = [];
  const sourceFiles = files.filter((f) => SOURCE_EXTENSIONS.test(f.filename));
  const hasTestChange = files.some((f) => TEST_NAME.test(f.filename));

  for (const file of files) {
    if (!file.patch) continue; // Binary/large/unsupported patches are reported as limitations.
    const addedLines = getAddedLines(file.patch);

    for (const added of addedLines) {
      const code = added.content;
      const trimmed = code.trim();
      if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("#")) continue;

      for (const secretPattern of SECRET_PATTERNS) {
        if (secretPattern.regex.test(code)) {
          findings.push({
            ruleId: "SEC001",
            severity: "HIGH",
            category: "SECURITY",
            title: "Possible hardcoded credential",
            file: file.filename,
            line: added.lineNumber,
            evidence: trimmed.slice(0, 240),
            explanation: `The added line resembles a ${secretPattern.name}. This heuristic can produce false positives, but credentials should not be committed to source control.`,
            suggestedFix: "Remove the credential, rotate it if it was real, and load it from a secure secret manager or environment variable."
          });
          break;
        }
      }

      if (/\beval\s*\(/.test(code) || /\bnew\s+Function\s*\(/.test(code)) {
        findings.push({
          ruleId: "SEC002",
          severity: "HIGH",
          category: "SECURITY",
          title: "Dynamic code execution",
          file: file.filename,
          line: added.lineNumber,
          evidence: trimmed.slice(0, 240),
          explanation: "Dynamic code execution can execute attacker-controlled input when used with untrusted data.",
          suggestedFix: "Avoid eval/new Function. Use explicit parsing and allowlisted operations instead."
        });
      }

      if (/\b(exec|execSync|spawn|spawnSync)\s*\([^)]*(?:req\.|request\.|params\.|query\.)/.test(code)) {
        findings.push({
          ruleId: "SEC003",
          severity: "HIGH",
          category: "SECURITY",
          title: "Possible command injection",
          file: file.filename,
          line: added.lineNumber,
          evidence: trimmed.slice(0, 240),
          explanation: "A process execution call appears to use request-derived input. This pattern requires careful review for command injection.",
          suggestedFix: "Avoid shell command construction. Prefer fixed executable arguments, strict allowlists, and safe APIs."
        });
      }

      if (/\.innerHTML\s*=/.test(code)) {
        findings.push({
          ruleId: "SEC004",
          severity: "MEDIUM",
          category: "SECURITY",
          title: "Potential unsafe HTML insertion",
          file: file.filename,
          line: added.lineNumber,
          evidence: trimmed.slice(0, 240),
          explanation: "Assigning to innerHTML can create cross-site scripting risk if the value contains untrusted content.",
          suggestedFix: "Use textContent for plain text or sanitize trusted HTML with a maintained sanitizer."
        });
      }

      if (/==(?!=)|!=(?!=)/.test(code)) {
        findings.push({
          ruleId: "QUAL001",
          severity: "LOW",
          category: "CODE_QUALITY",
          title: "Loose equality operator",
          file: file.filename,
          line: added.lineNumber,
          evidence: trimmed.slice(0, 240),
          explanation: "Loose equality performs type coercion, which can lead to surprising comparisons in JavaScript and TypeScript.",
          suggestedFix: "Prefer === or !== unless type coercion is intentional and documented."
        });
      }

      if (/\b(?:req|request)\.(?:body|query|params)\b/.test(code) &&
          !/(?:if\s*\(|typeof|schema|validate|parse|zod|joi|yup)/i.test(code)) {
        findings.push({
          ruleId: "VAL001",
          severity: "INFO",
          category: "VALIDATION",
          title: "Review input validation",
          file: file.filename,
          line: added.lineNumber,
          evidence: trimmed.slice(0, 240),
          explanation: "This line reads request input. The simple line-based check cannot determine whether validation occurs elsewhere.",
          suggestedFix: "Validate type, format, length, and allowed values at the request boundary using a schema or explicit checks."
        });
      }
    }
  }

  // This is a coarse signal only: test files may exist elsewhere in the repository.
  if (sourceFiles.length > 0 && !hasTestChange) {
    findings.push({
      ruleId: "TEST001",
      severity: "INFO",
      category: "TEST_COVERAGE",
      title: "No test file included in this pull request",
      file: sourceFiles[0].filename,
      evidence: "No changed file matched common test/spec naming patterns.",
      explanation: "The pull request does not appear to modify a test file. This does not prove tests are missing; existing tests may already cover the change.",
      suggestedFix: "Add or update unit/integration tests for the changed behavior, including normal, invalid-input, and failure cases."
    });
  }

  return findings;
}
