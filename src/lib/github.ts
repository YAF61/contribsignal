import type { SearchFilters } from "./analysis.ts";
import { buildSearchQuery } from "./analysis.ts";

export type IssueSummary = {
  number: number;
  title: string;
  url: string;
  repository: string;
  labels: string[];
  comments: number;
  updatedAt: string;
};

export type GitHubIssue = {
  number: number;
  title: string;
  html_url: string;
  body: string | null;
  state: string;
  comments: number;
  assignees: Array<{ login: string }>;
  labels: Array<{ name: string }>;
  repository_url?: string;
  updated_at: string;
};

export type GitHubComment = {
  body: string | null;
  html_url: string;
  user: { login: string } | null;
};

export type GitHubPull = {
  number: number;
  title: string;
  body: string | null;
  html_url: string;
  state: string;
};

export type GitHubTimelineEvent = {
  event: string;
  source?: { issue?: GitHubPull & { pull_request?: object } };
};

type SearchResponse<T> = { total_count: number; items: T[] };
type ContentResponse = { content: string; encoding: string; html_url: string };

export class GitHubApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "GitHubApiError";
    this.status = status;
  }
}

async function githubGet<T>(path: string): Promise<T> {
  const recent = responseCache.get(path);
  if (recent && recent.expiresAt > Date.now())
    return recent.value as Promise<T>;

  const value = requestGitHub<T>(path);
  responseCache.set(path, { expiresAt: Date.now() + 60_000, value });
  if (responseCache.size > 150)
    responseCache.delete(responseCache.keys().next().value!);
  try {
    return await value;
  } catch (error) {
    if (responseCache.get(path)?.value === value) responseCache.delete(path);
    throw error;
  }
}

const responseCache = new Map<
  string,
  { expiresAt: number; value: Promise<unknown> }
>();

async function requestGitHub<T>(path: string): Promise<T> {
  const token = process.env.GITHUB_TOKEN;
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "ContribSignal",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    const limited =
      response.status === 429 ||
      (response.status === 403 && /rate limit/i.test(payload.message ?? ""));
    if (limited) {
      throw new GitHubApiError(
        "GitHub API rate limit reached. Try again later or configure GITHUB_TOKEN.",
        429,
      );
    }
    throw new GitHubApiError(
      response.status === 404
        ? "GitHub resource not found."
        : `GitHub request failed (${response.status}).`,
      response.status,
    );
  }
  return response.json() as Promise<T>;
}

export async function searchIssues(
  filters: SearchFilters,
): Promise<{ total: number; items: IssueSummary[] }> {
  const query = new URLSearchParams({
    q: buildSearchQuery(filters),
    per_page: "20",
    sort: "updated",
    order: "desc",
  });
  const result = await githubGet<SearchResponse<GitHubIssue>>(
    `/search/issues?${query}`,
  );
  return {
    total: result.total_count,
    items: result.items.map((issue) => ({
      number: issue.number,
      title: issue.title,
      url: issue.html_url,
      repository:
        issue.repository_url?.replace("https://api.github.com/repos/", "") ??
        "unknown",
      labels: issue.labels.map((label) => label.name),
      comments: issue.comments,
      updatedAt: issue.updated_at,
    })),
  };
}

export function getIssue(
  owner: string,
  repo: string,
  number: number,
): Promise<GitHubIssue> {
  return githubGet(`/repos/${owner}/${repo}/issues/${number}`);
}

export function getComments(
  owner: string,
  repo: string,
  number: number,
  count: number,
): Promise<GitHubComment[]> {
  if (count === 0) return Promise.resolve([]);
  const page = Math.ceil(count / 100);
  return githubGet(
    `/repos/${owner}/${repo}/issues/${number}/comments?per_page=100&page=${page}`,
  );
}

export function getOpenPullCandidates(
  owner: string,
  repo: string,
  number: number,
): Promise<SearchResponse<GitHubPull>> {
  const q = new URLSearchParams({
    q: `repo:${owner}/${repo} is:pr is:open "#${number}"`,
    per_page: "30",
  });
  return githubGet(`/search/issues?${q}`);
}

export function getTimeline(
  owner: string,
  repo: string,
  number: number,
): Promise<GitHubTimelineEvent[]> {
  return githubGet(
    `/repos/${owner}/${repo}/issues/${number}/timeline?per_page=100`,
  );
}

export async function getContributionFile(
  owner: string,
  repo: string,
  path: string,
): Promise<{ text: string; url: string } | null> {
  try {
    const file = await githubGet<ContentResponse>(
      `/repos/${owner}/${repo}/contents/${path}`,
    );
    if (file.encoding !== "base64") return null;
    return {
      text: Buffer.from(file.content, "base64")
        .toString("utf8")
        .slice(0, 100_000),
      url: file.html_url,
    };
  } catch (error) {
    if (error instanceof GitHubApiError && error.status === 404) return null;
    throw error;
  }
}
