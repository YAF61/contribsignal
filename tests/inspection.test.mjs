import assert from "node:assert/strict";
import test from "node:test";

import { inspectIssue } from "../src/lib/inspection.ts";

test("inspection combines PR, claim, and policy evidence without false PR matches", async () => {
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const path = new URL(url).pathname;
    if (path === "/repos/acme/widget/issues/7") {
      return Response.json({
        number: 7,
        title: "Fix widget",
        html_url: "https://github.com/acme/widget/issues/7",
        body: "A bug",
        state: "open",
        comments: 1,
        assignees: [],
        labels: [],
        updated_at: "2026-12-08T10:00:00Z",
      });
    }
    if (path.endsWith("/comments")) {
      return Response.json([
        {
          body: "I'll take this",
          html_url: "https://github.com/comment",
          user: { login: "alice" },
        },
      ]);
    }
    if (path === "/search/issues") {
      return Response.json({
        total_count: 2,
        items: [
          {
            number: 8,
            title: "Fixes #7",
            body: "",
            html_url: "https://github.com/acme/widget/pull/8",
            state: "open",
          },
          {
            number: 10,
            title: "Fixes #70",
            body: "",
            html_url: "https://github.com/acme/widget/pull/10",
            state: "open",
          },
        ],
      });
    }
    if (path.endsWith("/timeline")) {
      return Response.json([
        {
          event: "cross-referenced",
          source: {
            issue: {
              number: 9,
              title: "Another fix",
              body: "",
              html_url: "https://github.com/acme/widget/pull/9",
              state: "open",
              pull_request: {},
            },
          },
        },
      ]);
    }
    if (path.endsWith("/contents/CONTRIBUTING.md")) {
      return Response.json({
        encoding: "base64",
        content: Buffer.from("Request a vouch before submitting.").toString(
          "base64",
        ),
        html_url: "https://github.com/acme/widget/blob/main/CONTRIBUTING.md",
      });
    }
    return Response.json({ message: "Not Found" }, { status: 404 });
  };
  try {
    const result = await inspectIssue("acme", "widget", 7);
    assert.deepEqual(
      result.pulls.map((pr) => pr.number),
      [8, 9],
    );
    assert.equal(result.claims[0].author, "alice");
    assert.equal(result.policy.signals[0].kind, "vouch");
    assert.equal(result.prCheckComplete, true);
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test("inspection rejects unsafe repository paths", async () => {
  await assert.rejects(
    inspectIssue("acme", "../private", 7),
    /issue reference/i,
  );
});
