import assert from "node:assert/strict";
import test from "node:test";

import { GitHubApiError, searchIssues } from "../src/lib/github.ts";

test("search maps GitHub issues and keeps the token out of its result", async () => {
  const oldFetch = globalThis.fetch;
  const oldToken = process.env.GITHUB_TOKEN;
  process.env.GITHUB_TOKEN = "local-test-secret";
  globalThis.fetch = async (url, options) => {
    const request = new URL(url);
    assert.equal(request.pathname, "/search/issues");
    assert.match(request.searchParams.get("q"), /no:assignee/);
    assert.equal(options.headers.Authorization, "Bearer local-test-secret");
    return Response.json({
      total_count: 1,
      items: [
        {
          number: 42,
          title: "Fix a bug",
          html_url: "https://github.com/acme/widget/issues/42",
          repository_url: "https://api.github.com/repos/acme/widget",
          comments: 2,
          updated_at: "2026-12-08T10:00:00Z",
          labels: [{ name: "good first issue" }],
          assignees: [],
        },
      ],
    });
  };
  try {
    const result = await searchIssues({
      language: "",
      repo: "",
      label: "good first issue",
    });
    assert.equal(result.items[0].repository, "acme/widget");
    assert.equal(result.items[0].comments, 2);
    assert.equal(JSON.stringify(result).includes("local-test-secret"), false);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldToken === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = oldToken;
  }
});

test("a GitHub rate limit is surfaced as a useful error", async () => {
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    Response.json({ message: "API rate limit exceeded" }, { status: 403 });
  try {
    await assert.rejects(
      searchIssues({
        language: "",
        repo: "rate-limit-test/repo",
        label: "good first issue",
      }),
      (error) =>
        error instanceof GitHubApiError &&
        error.status === 429 &&
        /rate limit/i.test(error.message),
    );
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test("repeated scans reuse a recent GitHub response", async () => {
  const oldFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return Response.json({ total_count: 0, items: [] });
  };
  try {
    const filters = {
      language: "",
      repo: "cache-example/repo",
      label: "good first issue",
    };
    await searchIssues(filters);
    await searchIssues(filters);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = oldFetch;
  }
});
