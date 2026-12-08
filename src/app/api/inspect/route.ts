import { GitHubApiError } from "../../../lib/github.ts";
import { inspectIssue } from "../../../lib/inspection.ts";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const repoName = params.get("repo") ?? "";
  const number = Number(params.get("number"));
  const [owner, repo, extra] = repoName.split("/");
  if (!owner || !repo || extra || !Number.isSafeInteger(number) || number < 1) {
    return Response.json(
      { error: "Enter a valid owner/repository and issue number." },
      { status: 400 },
    );
  }
  try {
    const result = await inspectIssue(owner, repo, number);
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    const status =
      error instanceof GitHubApiError
        ? error.status
        : error instanceof Error &&
            /Invalid issue reference/.test(error.message)
          ? 400
          : 502;
    return Response.json(
      { error: error instanceof Error ? error.message : "Inspection failed." },
      { status },
    );
  }
}
