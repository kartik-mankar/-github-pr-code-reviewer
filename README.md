# GitHub Pull Request Code Reviewer

A Node.js + TypeScript webhook service that retrieves GitHub pull-request changes and runs deterministic, evidence-based static checks.

## What is implemented

### Required Task 1 — Webhook and GitHub integration
- `POST /webhooks/github` endpoint for GitHub pull-request webhooks.
- Verifies `X-Hub-Signature-256` against the exact raw request body using HMAC SHA-256 and constant-time comparison.
- Processes `opened`, `synchronize`, `reopened`, and `ready_for_review` pull-request actions.
- Ignores unrelated GitHub events and unsupported PR actions.
- Retrieves pull-request metadata and changed files through the GitHub REST API.
- Uses Octokit's pagination iterator for changed files.
- Includes an optional repository allowlist, request size limit, and upstream API error handling.

### Required Task 2 — Analysis, reporting, and verification
- Checks added diff lines for likely hardcoded credentials.
- Flags dynamic code execution (`eval` / `new Function`).
- Flags possible command injection patterns and unsafe `innerHTML` assignments.
- Flags JavaScript/TypeScript loose equality.
- Highlights request-input access for validation review.
- Adds a cautious signal when no test file is changed in the PR.
- Produces a structured JSON report with severity, category, file, line, evidence, explanation, suggested fix, summary counts, and limitations.
- Includes unit and integration-style HTTP tests.

## Important limitations

This is a practical starter implementation, not a replacement for a mature SAST product or human review:
- Rules are intentionally heuristic and can produce false positives and false negatives.
- The validation rule looks for request input usage and cannot prove validation is absent elsewhere.
- The test rule only checks whether a test-like file is included in the PR; it does not calculate repository test coverage.
- GitHub may omit patches for binary, oversized, or unsupported files. These are skipped and reported as a limitation.
- The service analyzes added diff lines only. It does not parse every supported language into an AST.
- AI review, PR comments, and isolated test execution are optional assignment features and are not enabled in this baseline.

## Prerequisites

- Node.js 20 or newer (recommended)
- npm
- A GitHub repository for testing
- A GitHub token with minimum read-only access to repository contents and pull requests

## Setup

1. Extract the project archive.
2. Open the extracted `github-pr-code-reviewer` folder in VS Code.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Copy `.env.example` to `.env`.
5. Set `GITHUB_WEBHOOK_SECRET` to a long random value.
6. Set `GITHUB_TOKEN` to a GitHub token with read-only access to the target repository's contents and pull requests.
7. Optionally set `GITHUB_ALLOWED_REPOS=owner/repository` to restrict which repositories are accepted.
8. Never commit `.env` or real credentials.

## Run locally

```bash
npm run dev
```

Health check:

```bash
curl http://localhost:3000/health
```

Build and run production output:

```bash
npm run build
npm start
```

## Configure GitHub webhook

For local development, expose the local server using a trusted webhook-forwarding tool (for example, a tunnel) and configure the repository webhook:

- Payload URL: `https://YOUR_PUBLIC_TUNNEL/webhooks/github`
- Content type: `application/json`
- Secret: exactly the same value as `GITHUB_WEBHOOK_SECRET`
- Events: select **Pull requests**

Do not expose a production service without HTTPS, monitoring, authentication controls, and appropriate deployment hardening.

## Tests

```bash
npm test
npm run build
```

The tests cover:
- Valid, invalid, and malformed webhook signature cases.
- Diff added-line parsing.
- Detection of representative credential and code-quality patterns.
- Report structure and severity counts.
- Health and not-found HTTP routes.

## Example webhook test strategy

Use GitHub's webhook delivery test feature or a local fixture. The signature must be calculated over the exact raw JSON bytes. A valid signature can be generated for a local fixture with Node:

```js
const { createHmac } = require("node:crypto");
const body = Buffer.from(JSON.stringify({
  action: "opened",
  number: 1,
  repository: { name: "demo", owner: { login: "owner" } }
}));
const signature = "sha256=" + createHmac("sha256", process.env.GITHUB_WEBHOOK_SECRET)
  .update(body)
  .digest("hex");
console.log(signature);
```

Send the body to `/webhooks/github` with headers:
- `Content-Type: application/json`
- `X-GitHub-Event: pull_request`
- `X-Hub-Signature-256: <generated signature>`

A valid webhook also needs a configured GitHub token and a real accessible pull request for the repository.

## Report example

```json
{
  "repository": "owner/repository",
  "pullRequest": 12,
  "title": "Add login flow",
  "url": "https://github.com/owner/repository/pull/12",
  "analyzedAt": "2026-01-01T12:00:00.000Z",
  "filesAnalyzed": 1,
  "findings": [
    {
      "ruleId": "SEC001",
      "severity": "HIGH",
      "category": "SECURITY",
      "title": "Possible hardcoded credential",
      "file": "src/login.ts",
      "line": 8,
      "evidence": "const apiKey = \\"example-secret-value\\";",
      "explanation": "The added line resembles a credential assignment.",
      "suggestedFix": "Remove and rotate the credential; use a secret manager."
    }
  ],
  "summary": {
    "CRITICAL": 0,
    "HIGH": 1,
    "MEDIUM": 0,
    "LOW": 0,
    "INFO": 0
  },
  "limitations": [
    "Static checks are heuristic and may produce false positives or miss issues."
  ]
}
```

## Security notes

- Webhook verification uses the raw body; do not replace it with parsed JSON.
- Store tokens and webhook secrets only in environment variables or a secret manager.
- Use a least-privilege GitHub token. Prefer a GitHub App for production deployments.
- Never log secrets, authorization headers, or full credential-bearing diffs.
- Treat repository content and AI output as untrusted.
- This service does not execute pull-request code. Do not add test execution on the application host.
- If optional test execution is added, use a disposable, strongly isolated sandbox with no secrets, restricted network access, resource limits, and cleanup.
- Add rate limiting, durable job queues, request authentication/monitoring, and deployment-specific controls before production use.

## Suggested next improvements

1. Add parser-based rules (AST) for JavaScript/TypeScript rather than relying only on regular expressions.
2. Add fixtures for each rule and test false-positive cases.
3. Support more languages with language-specific parsers and rules.
4. Add durable background jobs so webhook requests return quickly.
5. Add optional AI review behind a feature flag; validate its output against a strict schema and require code evidence.
6. Add optional PR comments only after reviewing the minimum GitHub write permissions and duplicate-comment behavior.
