import {
  findClaimComments,
  findPolicySignals,
  referencesIssue,
  validIssueRef,
} from "./analysis.ts";
import type { ClaimEvidence, PolicySignal } from "./analysis.ts";
import {
  getComments,
  getContributionFile,
  getIssue,
  getOpenPullCandidates,
  getTimeline,
} from "./github.ts";

export type Inspection = {
  issue: {
    number: number;
    title: string;
    url: string;
    repository: string;
    body: string;
    state: string;
    assignees: string[];
    updatedAt: string;
  };
  pulls: Array<{ number: number; title: string; url: string }>;
  claims: ClaimEvidence[];
  policy: { found: boolean; urls: string[]; signals: PolicySignal[] };
  prCheckComplete: boolean;
  warnings: string[];
  checkedAt: string;
};

export async function inspectIssue(
  owner: string,
  repo: string,
  number: number,
): Promise<Inspection> {
  if (!validIssueRef(owner, repo, number))
    throw new Error("Invalid issue reference.");
  const issue = await getIssue(owner, repo, number);
  const [comments, search, timeline, rootPolicy, githubPolicy] =
    await Promise.allSettled([
      getComments(owner, repo, number, issue.comments),
      getOpenPullCandidates(owner, repo, number),
      getTimeline(owner, repo, number),
      getContributionFile(owner, repo, "CONTRIBUTING.md"),
      getContributionFile(owner, repo, ".github/CONTRIBUTING.md"),
    ]);

  const warnings: string[] = [];
  if (comments.status === "rejected")
    warnings.push("Could not check recent claim comments.");
  if (search.status === "rejected")
    warnings.push("Could not search open pull requests.");
  if (timeline.status === "rejected")
    warnings.push("Could not check linked pull requests.");
  if (rootPolicy.status === "rejected" || githubPolicy.status === "rejected") {
    warnings.push("Contribution rules could not be checked completely.");
  }

  const pulls = new Map<
    string,
    { number: number; title: string; url: string }
  >();
  if (search.status === "fulfilled") {
    for (const pr of search.value.items) {
      if (referencesIssue(`${pr.title}\n${pr.body ?? ""}`, number)) {
        pulls.set(pr.html_url, {
          number: pr.number,
          title: pr.title,
          url: pr.html_url,
        });
      }
    }
    if (search.value.total_count > search.value.items.length) {
      warnings.push("PR search returned more matches than were checked.");
    }
  }
  if (timeline.status === "fulfilled") {
    for (const event of timeline.value) {
      const pr = event.source?.issue;
      if (
        event.event === "cross-referenced" &&
        pr?.pull_request &&
        pr.state === "open"
      ) {
        pulls.set(pr.html_url, {
          number: pr.number,
          title: pr.title,
          url: pr.html_url,
        });
      }
    }
    if (timeline.value.length === 100)
      warnings.push("Only the first 100 timeline events were checked.");
  }

  const policyFiles = [rootPolicy, githubPolicy]
    .filter(
      (
        result,
      ): result is PromiseFulfilledResult<{
        text: string;
        url: string;
      } | null> => result.status === "fulfilled",
    )
    .map((result) => result.value)
    .filter((file): file is { text: string; url: string } => file !== null);
  if (policyFiles.length === 0)
    warnings.push("No CONTRIBUTING file found; check the repository manually.");

  return {
    issue: {
      number: issue.number,
      title: issue.title,
      url: issue.html_url,
      repository: `${owner}/${repo}`,
      body: (issue.body ?? "").slice(0, 1200),
      state: issue.state,
      assignees: issue.assignees.map((assignee) => assignee.login),
      updatedAt: issue.updated_at,
    },
    pulls: [...pulls.values()].sort((a, b) => a.number - b.number),
    claims:
      comments.status === "fulfilled" ? findClaimComments(comments.value) : [],
    policy: {
      found: policyFiles.length > 0,
      urls: policyFiles.map((file) => file.url),
      signals: policyFiles.flatMap((file) =>
        findPolicySignals(file.text, file.url),
      ),
    },
    prCheckComplete:
      search.status === "fulfilled" &&
      timeline.status === "fulfilled" &&
      search.value.total_count <= search.value.items.length &&
      timeline.value.length < 100,
    warnings,
    checkedAt: new Date().toISOString(),
  };
}
