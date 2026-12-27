import { Request, Response } from "express";
import { config } from "../config";
import { verifyGithubSignature } from "../security/signature";
import { GithubClient } from "../github/client";
import { analyzeFiles } from "../analyzer/rules";
import { buildReport } from "../analyzer/report";

const github = new GithubClient(config.githubToken);

export async function webhookHandler(req: Request, res: Response): Promise<void> {
  const rawBody = req.body as Buffer;
  if (!Buffer.isBuffer(rawBody)) {
    res.status(400).json({ error: "Expected raw request body." });
    return;
  }

  const signature = req.header("x-hub-signature-256");
  if (!verifyGithubSignature(rawBody, signature, config.webhookSecret)) {
    res.status(401).json({ error: "Invalid webhook signature." });
    return;
  }

  let payload: any;
  try {
    payload = JSON.parse(rawBody.toString("utf8"));
  } catch {
    res.status(400).json({ error: "Malformed JSON webhook payload." });
    return;
  }

  const event = req.header("x-github-event");
  if (event !== "pull_request") {
    res.status(202).json({ message: "Event ignored.", event: event ?? "unknown" });
    return;
  }

  const action = payload?.action;
  if (!["opened", "synchronize", "reopened", "ready_for_review"].includes(action)) {
    res.status(202).json({ message: "Pull request action ignored.", action });
    return;
  }

  const owner = payload?.repository?.owner?.login;
  const repo = payload?.repository?.name;
  const pullNumber = payload?.number;
  if (typeof owner !== "string" || typeof repo !== "string" ||
      !Number.isInteger(pullNumber) || pullNumber < 1) {
    res.status(400).json({ error: "Webhook payload is missing valid repository or pull request details." });
    return;
  }

  const fullName = `${owner}/${repo}`.toLowerCase();
  if (config.allowedRepos.length && !config.allowedRepos.includes(fullName)) {
    res.status(403).json({ error: "Repository is not in the configured allowlist." });
    return;
  }
  if (!config.githubToken) {
    res.status(503).json({ error: "GITHUB_TOKEN is not configured; cannot retrieve pull request changes." });
    return;
  }

  try {
    const [pr, files] = await Promise.all([
      github.getPullRequest(owner, repo, pullNumber),
      github.getChangedFiles(owner, repo, pullNumber)
    ]);
    const findings = analyzeFiles(files);
    const report = buildReport(fullName, pullNumber, pr.title, pr.html_url, files, findings);
    res.status(200).json(report);
  } catch (error) {
    // Do not return upstream response bodies or tokens to the caller.
    const message = error instanceof Error ? error.message : "Unknown GitHub API error";
    const rateLimited = /rate limit/i.test(message);
    res.status(rateLimited ? 429 : 502).json({
      error: rateLimited ? "GitHub API rate limit reached." : "Unable to retrieve pull request data from GitHub."
    });
  }
}
