export type SearchFilters = {
  language: string;
  repo: string;
  label: "good first issue" | "help wanted";
};

export type ClaimEvidence = { author: string; url: string; excerpt: string };
export type PolicySignal = {
  kind: "vouch" | "dco" | "cla" | "ai";
  label: string;
  excerpt: string;
  url: string;
};

const languages = new Set([
  "",
  "TypeScript",
  "JavaScript",
  "Python",
  "Go",
  "Rust",
  "Java",
  "C++",
  "C#",
  "PHP",
]);
const labels = new Set(["good first issue", "help wanted"]);
const repositoryPattern = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

function validRepository(repo: string): boolean {
  const [owner, name] = repo.split("/");
  return (
    repositoryPattern.test(repo) &&
    owner !== "." &&
    owner !== ".." &&
    name !== "." &&
    name !== ".."
  );
}

export function validateSearchFilters(
  input: Record<string, unknown>,
): SearchFilters {
  const language =
    typeof input.language === "string" ? input.language.trim() : "";
  const repo = typeof input.repo === "string" ? input.repo.trim() : "";
  const label =
    typeof input.label === "string" ? input.label.trim() : "good first issue";

  if (!languages.has(language)) throw new Error("Unsupported language filter.");
  if (repo && (!validRepository(repo) || repo.length > 120)) {
    throw new Error("Repository must be in owner/name format.");
  }
  if (!labels.has(label)) throw new Error("Unsupported issue label.");

  return { language, repo, label: label as SearchFilters["label"] };
}

export function buildSearchQuery(filters: SearchFilters): string {
  return [
    "is:issue",
    "is:open",
    "no:assignee",
    `label:"${filters.label}"`,
    filters.repo && `repo:${filters.repo}`,
    filters.language && `language:"${filters.language}"`,
  ]
    .filter(Boolean)
    .join(" ");
}

export function referencesIssue(text: string, number: number): boolean {
  return new RegExp(`(?:#|/issues/)${number}(?![A-Za-z0-9])`).test(text);
}

export function findClaimComments(
  comments: Array<{
    body?: string | null;
    html_url: string;
    user?: { login: string } | null;
  }>,
): ClaimEvidence[] {
  const claimPattern =
    /\b(?:i(?:['’]ll| will| can| want to|(?:['’]d| would) like to) (?:take|work on|handle|fix)|i(?:['’]m| am) working on|working on this|assign (?:it|this) to me|can i (?:take|work on))\b/i;
  return comments
    .filter((comment) => claimPattern.test(comment.body ?? ""))
    .map((comment) => ({
      author: comment.user?.login ?? "unknown",
      url: comment.html_url,
      excerpt: (comment.body ?? "").replace(/\s+/g, " ").trim().slice(0, 220),
    }));
}

export function findPolicySignals(text: string, url: string): PolicySignal[] {
  const kinds = [
    { kind: "vouch", label: "Vouch mentioned", pattern: /\bvouch(?:ing)?\b/i },
    {
      kind: "dco",
      label: "DCO / sign-off mentioned",
      pattern: /\b(?:DCO|Signed-off-by|Developer Certificate of Origin)\b/i,
    },
    {
      kind: "cla",
      label: "CLA mentioned",
      pattern: /\b(?:CLA|Contributor License Agreement)\b/i,
    },
    {
      kind: "ai",
      label: "AI policy mentioned",
      pattern: /\b(?:AI-generated|AI-assisted|artificial intelligence)\b/i,
    },
  ] as const;
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return kinds.flatMap(({ kind, label, pattern }) => {
    const line = lines.find((entry) => pattern.test(entry));
    return line ? [{ kind, label, excerpt: line.slice(0, 220), url }] : [];
  });
}

export function validIssueRef(
  owner: string,
  repo: string,
  number: number,
): boolean {
  return (
    validRepository(`${owner}/${repo}`) &&
    Number.isSafeInteger(number) &&
    number > 0
  );
}
