import { validateSearchFilters } from "../../../lib/analysis.ts";
import { GitHubApiError, searchIssues } from "../../../lib/github.ts";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  try {
    const filters = validateSearchFilters({
      language: params.get("language"),
      repo: params.get("repo"),
      label: params.get("label") ?? undefined,
    });
    const results = await searchIssues(filters);
    return Response.json(results, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    const status =
      error instanceof GitHubApiError
        ? error.status
        : error instanceof Error &&
            /^(Unsupported|Repository)/.test(error.message)
          ? 400
          : 502;
    const message = error instanceof Error ? error.message : "Search failed.";
    return Response.json({ error: message }, { status });
  }
}
