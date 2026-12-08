# ContribSignal

[![CI](https://github.com/YAF61/contribsignal/actions/workflows/ci.yml/badge.svg)](https://github.com/YAF61/contribsignal/actions/workflows/ci.yml)

**Find the issue. Check the signal.** A read-only web app for finding open source work and checking whether an issue is worth picking up before you start.

GitHub's `good first issue` label says little about active pull requests, volunteers in the discussion, or a project's contribution rules. ContribSignal puts those signals next to the issue and links back to every source. It deliberately reports evidence and uncertainty instead of claiming an issue is definitely free.

For a quick example, search `prefix-dev/pixi` with **Any language**, then inspect [pixi #7484](https://github.com/prefix-dev/pixi/issues/7484). The evidence desk surfaces its vouch policy. Inspect [cudaq-pulse #783](https://github.com/NVIDIA/cudaq-pulse/issues/783) to see an open PR and a claim comment.

## What it does

- Searches open, unassigned issues by language, repository, and `good first issue` / `help wanted` label.
- Inspects open PRs that reference the issue, cross references from the issue timeline, and recent comments that sound like someone claiming the work.
- Reads `CONTRIBUTING.md` from the repository root and `.github/` and highlights vouch, DCO, CLA, and AI contribution wording.
- Shows partial check warnings when GitHub limits or rejects a request.

## Run locally

Requires Node.js 24.12 or newer.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). `GITHUB_TOKEN` is optional for local use and recommended for a public deployment. Put it in `.env.local` or the host's server environment. Never use a `NEXT_PUBLIC_` prefix or commit the token.

```bash
npm test
npm run lint
npm run build
```

## Deploy

Import this repository into a Next.js host such as Vercel, select Node.js 24.12+ where supported, and add `GITHUB_TOKEN` as a **server-side** environment variable. The app uses Next.js route handlers, so static hosting alone will not run its API.

The first release has no account system, saved searches, billing, or notifications. It is a complete read-only scan flow that can be extended once real usage shows which features matter.

## How the checks work

The browser calls two Next.js routes: a bounded search and an on-demand issue inspection. Only the server calls GitHub. Query validation keeps user input out of arbitrary API paths; the token stays in the server environment. Pure analysis functions classify references and policy wording, so they can be tested without network access.

Search shows the 20 most recently updated matches from GitHub. Inspection checks open PR search results plus the first 100 timeline events, the latest 100 issue comments, and the two common CONTRIBUTING locations. Results can be up to 60 seconds old within a running server instance. A clean scan is **not** proof that an issue is unclaimed: references can be implicit, old comments can be outside the checked window, and maintainers can have private plans. Always open the linked issue and contribution file before starting.

The app only reads public GitHub data. It never posts comments, claims issues, or opens pull requests on a user's behalf.

## Stack

Next.js 16, React 19, TypeScript, plain CSS, GitHub REST API, and Node's built-in test runner.
