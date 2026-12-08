"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import type { IssueSummary } from "../lib/github.ts";
import type { Inspection } from "../lib/inspection.ts";

const languages = [
  "Any language",
  "TypeScript",
  "JavaScript",
  "Python",
  "Go",
  "Rust",
  "Java",
  "C++",
  "C#",
  "PHP",
];

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

async function readJson<T>(response: Response): Promise<T> {
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error ?? "Request failed. Please try again.");
  return data as T;
}

export default function Home() {
  const searchRequest = useRef(0);
  const inspectRequest = useRef(0);
  const [language, setLanguage] = useState("TypeScript");
  const [repo, setRepo] = useState("");
  const [label, setLabel] = useState("good first issue");
  const [results, setResults] = useState<IssueSummary[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [inspectError, setInspectError] = useState("");

  async function search(event: FormEvent) {
    event.preventDefault();
    const request = ++searchRequest.current;
    inspectRequest.current += 1;
    setSearching(true);
    setSearchError("");
    setSelected(null);
    setInspection(null);
    setInspecting(false);
    setInspectError("");
    const query = new URLSearchParams({ language, repo, label });
    try {
      const data = await readJson<{ total: number; items: IssueSummary[] }>(
        await fetch(`/api/search?${query}`),
      );
      if (request !== searchRequest.current) return;
      setResults(data.items);
      setTotal(data.total);
    } catch (error) {
      if (request !== searchRequest.current) return;
      setResults([]);
      setTotal(null);
      setSearchError(error instanceof Error ? error.message : "Search failed.");
    } finally {
      if (request === searchRequest.current) setSearching(false);
    }
  }

  async function inspect(item: IssueSummary) {
    const request = ++inspectRequest.current;
    setSelected(`${item.repository}#${item.number}`);
    setInspection(null);
    setInspectError("");
    setInspecting(true);
    const query = new URLSearchParams({
      repo: item.repository,
      number: String(item.number),
    });
    try {
      const data = await readJson<Inspection>(
        await fetch(`/api/inspect?${query}`),
      );
      if (request === inspectRequest.current) setInspection(data);
    } catch (error) {
      if (request === inspectRequest.current)
        setInspectError(
          error instanceof Error ? error.message : "Inspection failed.",
        );
    } finally {
      if (request === inspectRequest.current) setInspecting(false);
    }
  }

  return (
    <div className="site-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="ContribSignal home">
          <span className="brand-mark">
            <span />
          </span>
          contrib<span>signal</span>
        </Link>
        <nav aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a
            href="https://github.com/YAF61/contribsignal"
            target="_blank"
            rel="noopener noreferrer"
          >
            Source ↗
          </a>
        </nav>
      </header>
      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="pulse-dot" /> OPEN SOURCE, WITH CONTEXT
            </div>
            <h1 id="hero-title">
              Find the issue.
              <br />
              <span>Check the signal.</span>
            </h1>
            <p>
              Good first issues are easy to find. Knowing whether someone is
              already working on one takes more digging. ContribSignal brings
              the evidence together before you start.
            </p>
            <div className="hero-notes">
              <span>01 &nbsp; Search</span>
              <span>02 &nbsp; Inspect</span>
              <span>03 &nbsp; Contribute</span>
            </div>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="radar-grid" />
            <div className="radar-ring ring-one" />
            <div className="radar-ring ring-two" />
            <div className="radar-ring ring-three" />
            <div className="radar-center">
              <span />
            </div>
            <div className="radar-sweep" />
            <div className="radar-blip blip-one" />
            <div className="radar-blip blip-two" />
            <div className="radar-blip blip-three" />
            <div className="visual-caption">
              LIVE GITHUB EVIDENCE <span>●</span> READ ONLY
            </div>
          </div>
        </section>

        <section className="workspace" aria-label="Issue radar">
          <div className="section-heading">
            <div>
              <span className="section-kicker">THE RADAR</span>
              <h2>Discover your next contribution</h2>
            </div>
            <span className="section-caption">
              Real issues. Clearer decisions.
            </span>
          </div>
          <form className="search-form" onSubmit={search}>
            <label>
              <span>LANGUAGE</span>
              <select
                value={language}
                onChange={(event) => setLanguage(event.target.value)}
              >
                {languages.map((name) => (
                  <option
                    key={name}
                    value={name === "Any language" ? "" : name}
                  >
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="repo-field">
              <span>
                REPOSITORY <em>OPTIONAL</em>
              </span>
              <input
                value={repo}
                onChange={(event) => setRepo(event.target.value)}
                placeholder="owner/repository"
                autoComplete="off"
              />
            </label>
            <label>
              <span>ISSUE LABEL</span>
              <select
                value={label}
                onChange={(event) => setLabel(event.target.value)}
              >
                <option value="good first issue">Good first issue</option>
                <option value="help wanted">Help wanted</option>
              </select>
            </label>
            <button
              className="search-button"
              type="submit"
              disabled={searching}
            >
              {searching ? "Scanning…" : "Scan issues"}
              <span aria-hidden="true">↗</span>
            </button>
          </form>

          <div className="results-layout">
            <section className="results-column" aria-label="Search results">
              <div className="list-heading">
                <span>ISSUE FEED</span>
                <span>
                  {total === null
                    ? "READY TO SCAN"
                    : `${total.toLocaleString()} MATCHES · SHOWING ${results.length}`}
                </span>
              </div>
              <div aria-live="polite">
                {searchError && (
                  <Notice
                    title="Search interrupted"
                    detail={searchError}
                    error
                  />
                )}
                {searching && (
                  <Notice
                    title="Searching GitHub…"
                    detail="Looking for open, unassigned issues."
                  />
                )}
                {!searching && !searchError && total === null && (
                  <Empty
                    icon="⌕"
                    title="Your next contribution starts here."
                    detail="Pick a language or repository, then scan live GitHub issues. Open a result to check its PRs, claim comments, and contribution rules."
                  />
                )}
                {!searching &&
                  !searchError &&
                  total !== null &&
                  results.length === 0 && (
                    <Empty
                      icon="∅"
                      title="No issues in this scan."
                      detail="Try another language, label, or repository. GitHub search results can change quickly."
                    />
                  )}
                {!searching &&
                  results.map((item) => {
                    const key = `${item.repository}#${item.number}`;
                    return (
                      <article
                        className={`issue-card ${selected === key ? "is-selected" : ""}`}
                        key={key}
                      >
                        <div className="issue-topline">
                          <span className="repo-name">{item.repository}</span>
                          <span className="issue-number">#{item.number}</span>
                        </div>
                        <h3>{item.title}</h3>
                        <div className="issue-footer">
                          <span>
                            {dateLabel(item.updatedAt)} · {item.comments}{" "}
                            comments
                          </span>
                          <button
                            type="button"
                            onClick={() => inspect(item)}
                            aria-label={`Inspect evidence for ${item.title}`}
                          >
                            Inspect evidence <span aria-hidden="true">→</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
              </div>
              {total !== null && total > results.length && (
                <p className="feed-footnote">
                  Showing the 20 most recently updated matches. Use a repository
                  to narrow your scan.
                </p>
              )}
            </section>

            <aside className="evidence-column" aria-label="Issue evidence">
              <div className="list-heading">
                <span>EVIDENCE DESK</span>
                <span>{inspection ? "SCAN COMPLETE" : "SELECT AN ISSUE"}</span>
              </div>
              {!selected && (
                <div className="evidence-placeholder">
                  <span className="placeholder-icon">◎</span>
                  <h3>Look before you leap.</h3>
                  <p>
                    Choose an issue to see signals that a GitHub label alone
                    cannot tell you.
                  </p>
                  <div className="placeholder-lines">
                    <span>OPEN PULL REQUESTS</span>
                    <span>CLAIM COMMENTS</span>
                    <span>CONTRIBUTION RULES</span>
                  </div>
                </div>
              )}
              {inspecting && (
                <Notice
                  title="Checking the evidence…"
                  detail="Reading live PRs, discussion, and repository guidance."
                />
              )}
              {inspectError && (
                <Notice
                  title="Inspection interrupted"
                  detail={inspectError}
                  error
                />
              )}
              {inspection && (
                <div className="inspection" aria-live="polite">
                  <div className="inspection-title">
                    <span>
                      {inspection.issue.repository} · #{inspection.issue.number}
                    </span>
                    <h3>{inspection.issue.title}</h3>
                    <a
                      href={inspection.issue.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open issue on GitHub ↗
                    </a>
                  </div>
                  {inspection.issue.body && (
                    <div className="issue-context">
                      <strong>ISSUE CONTEXT</strong>
                      <p>{inspection.issue.body}</p>
                    </div>
                  )}
                  {inspection.issue.state !== "open" && (
                    <p className="inline-alert">
                      This issue is now {inspection.issue.state}.
                    </p>
                  )}
                  {inspection.issue.assignees.length > 0 && (
                    <p className="inline-alert">
                      Assigned to {inspection.issue.assignees.join(", ")}.
                    </p>
                  )}
                  <div className="signal-summary">
                    <div>
                      <strong>{inspection.pulls.length}</strong>
                      <span>OPEN PR SIGNALS</span>
                    </div>
                    <div>
                      <strong>{inspection.claims.length}</strong>
                      <span>CLAIM COMMENTS</span>
                    </div>
                    <div>
                      <strong>{inspection.policy.signals.length}</strong>
                      <span>POLICY SIGNALS</span>
                    </div>
                  </div>
                  <EvidenceSection
                    title="Open pull requests"
                    count={inspection.pulls.length}
                    empty={
                      inspection.prCheckComplete
                        ? "No open PR reference found in this scan."
                        : "PR check incomplete; verify on GitHub."
                    }
                  >
                    {inspection.pulls.map((pr) => (
                      <a
                        className="evidence-link"
                        href={pr.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        key={pr.url}
                      >
                        <span>
                          #{pr.number} {pr.title}
                        </span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    ))}
                  </EvidenceSection>
                  <EvidenceSection
                    title="Possible claim comments"
                    count={inspection.claims.length}
                    empty="No recent claim wording found. Older or informal claims may exist."
                  >
                    {inspection.claims.map((claim) => (
                      <a
                        className="evidence-link"
                        href={claim.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        key={claim.url}
                      >
                        <span>
                          <b>@{claim.author}</b> · {claim.excerpt}
                        </span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    ))}
                  </EvidenceSection>
                  <EvidenceSection
                    title="Contribution rules"
                    count={inspection.policy.signals.length}
                    empty={
                      inspection.policy.found
                        ? "No matching rule found. Read the full file before contributing."
                        : "No CONTRIBUTING file found in the checked locations."
                    }
                  >
                    {inspection.policy.signals.map((signal, index) => (
                      <a
                        className="policy-item"
                        href={signal.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        key={`${signal.kind}-${index}`}
                      >
                        <b>{signal.label} ↗</b>
                        <span>{signal.excerpt}</span>
                      </a>
                    ))}
                    {inspection.policy.urls.length > 0 && (
                      <a
                        className="policy-source"
                        href={inspection.policy.urls[0]}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Read full CONTRIBUTING file ↗
                      </a>
                    )}
                  </EvidenceSection>
                  {inspection.warnings.length > 0 && (
                    <div className="warning-block">
                      <strong>Check these manually</strong>
                      {inspection.warnings.map((warning) => (
                        <p key={warning}>• {warning}</p>
                      ))}
                    </div>
                  )}
                  <p className="checked-at">
                    Checked {dateLabel(inspection.checkedAt)}. Signals are
                    clues, not a guarantee that work is available.
                  </p>
                </div>
              )}
            </aside>
          </div>
        </section>
        <section className="how-section" id="how-it-works">
          <span className="section-kicker">THE METHOD</span>
          <h2>Less guessing. More building.</h2>
          <div className="how-grid">
            <div>
              <span>01 / FIND</span>
              <h3>Search with intent</h3>
              <p>
                Browse open, unassigned issues by language, label, or a
                repository you already care about.
              </p>
            </div>
            <div>
              <span>02 / VERIFY</span>
              <h3>See the evidence</h3>
              <p>
                Check referenced PRs, recent claim comments, and contribution
                instructions in one place.
              </p>
            </div>
            <div>
              <span>03 / DECIDE</span>
              <h3>Make your call</h3>
              <p>
                Open the original sources, talk to maintainers, and choose work
                with your eyes open.
              </p>
            </div>
          </div>
        </section>
      </main>
      <footer>
        <span>ContribSignal</span>
        <span>
          Built for curious contributors · Powered by public GitHub data
        </span>
        <a
          href="https://github.com/YAF61/contribsignal"
          target="_blank"
          rel="noopener noreferrer"
        >
          View source ↗
        </a>
      </footer>
    </div>
  );
}

function Notice({
  title,
  detail,
  error = false,
}: {
  title: string;
  detail: string;
  error?: boolean;
}) {
  return (
    <div
      className={`notice ${error ? "error-notice" : ""}`}
      role={error ? "alert" : "status"}
    >
      <strong>{title}</strong>
      <p>{detail}</p>
    </div>
  );
}
function Empty({
  icon,
  title,
  detail,
}: {
  icon: string;
  title: string;
  detail: string;
}) {
  return (
    <div className="empty-state">
      <div className="empty-glyph">{icon}</div>
      <h3>{title}</h3>
      <p>{detail}</p>
    </div>
  );
}
function EvidenceSection({
  title,
  count,
  empty,
  children,
}: {
  title: string;
  count: number;
  empty: string;
  children: ReactNode;
}) {
  return (
    <section className="evidence-section">
      <div className="evidence-heading">
        <h4>{title}</h4>
        <span>{String(count).padStart(2, "0")}</span>
      </div>
      {count === 0 && <p className="evidence-empty">{empty}</p>}
      {children}
    </section>
  );
}
