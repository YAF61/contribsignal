import assert from "node:assert/strict";
import test from "node:test";

import {
  buildSearchQuery,
  findClaimComments,
  findPolicySignals,
  referencesIssue,
  validateSearchFilters,
  validIssueRef,
} from "../src/lib/analysis.ts";

test("search query uses only validated filters", () => {
  const filters = validateSearchFilters({
    language: "TypeScript",
    repo: "microsoft/TypeScript",
    label: "good first issue",
  });
  assert.equal(
    buildSearchQuery(filters),
    'is:issue is:open no:assignee label:"good first issue" repo:microsoft/TypeScript language:"TypeScript"',
  );
});

test("malformed repository and unsupported label are rejected", () => {
  assert.throws(
    () => validateSearchFilters({ repo: "owner/repo extra:query" }),
    /repository/i,
  );
  assert.throws(() => validateSearchFilters({ label: "bug" }), /label/i);
  assert.throws(
    () => validateSearchFilters({ repo: "../private" }),
    /repository/i,
  );
  assert.equal(validIssueRef("..", "private", 7), false);
});

test("PR reference matching avoids adjacent issue numbers", () => {
  assert.equal(referencesIssue("Fixes #783", 783), true);
  assert.equal(
    referencesIssue("See owner/repo#783 and /issues/783", 783),
    true,
  );
  assert.equal(referencesIssue("Fixes #7830", 783), false);
  assert.equal(referencesIssue("No issue reference", 783), false);
});

test("claim comments are reported as evidence, not definitive ownership", () => {
  const comments = [
    {
      body: "I'll take this one",
      html_url: "https://github.com/a",
      user: { login: "alice" },
    },
    {
      body: "Thanks for reporting",
      html_url: "https://github.com/b",
      user: { login: "bob" },
    },
  ];
  assert.deepEqual(findClaimComments(comments), [
    {
      author: "alice",
      url: "https://github.com/a",
      excerpt: "I'll take this one",
    },
  ]);
});

test("policy signals preserve excerpts and links", () => {
  const signals = findPolicySignals(
    "You must request a vouch before a PR.\nEvery commit needs Signed-off-by.",
    "https://github.com/owner/repo/blob/main/CONTRIBUTING.md",
  );
  assert.deepEqual(
    signals.map((signal) => signal.kind),
    ["vouch", "dco"],
  );
  assert.ok(signals.every((signal) => signal.url.includes("CONTRIBUTING.md")));
});
