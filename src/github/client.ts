import { Octokit } from "@octokit/rest";
import { ChangedFile } from "../types";

export interface PullRequestInfo {
  number: number;
  title: string;
  html_url: string;
  base: { repo: { full_name: string } };
}

/** Thin wrapper so tests can replace GitHub access with a mock. */
export class GithubClient {
  private octokit: Octokit;

  constructor(token: string) {
    this.octokit = new Octokit({
      auth: token || undefined,
      userAgent: "github-pr-code-reviewer/1.0"
    });
  }

  async getPullRequest(owner: string, repo: string, pullNumber: number): Promise<PullRequestInfo> {
    const response = await this.octokit.rest.pulls.get({
      owner, repo, pull_number: pullNumber
    });
    return response.data as PullRequestInfo;
  }

  async getChangedFiles(owner: string, repo: string, pullNumber: number): Promise<ChangedFile[]> {
    const files: ChangedFile[] = [];
    // Octokit paginate follows GitHub's Link headers and handles page traversal.
    for await (const response of this.octokit.paginate.iterator(
      this.octokit.rest.pulls.listFiles,
      { owner, repo, pull_number: pullNumber, per_page: 100 }
    )) {
      for (const item of response.data) {
        files.push({
          filename: item.filename,
          status: item.status,
          patch: item.patch,
          additions: item.additions,
          deletions: item.deletions
        });
      }
    }
    return files;
  }
}
