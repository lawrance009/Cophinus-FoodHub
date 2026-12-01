import { AxiosError } from "axios";

import type { ApiErrorResponse } from "../../types/api";

export function getApiErrorMessage(error: unknown): string {
  if (error instanceof AxiosError) {
    const response = error.response?.data as ApiErrorResponse | undefined;
    if (response?.error.code === "VALIDATION_FAILED") {
      // The API lists each problem; the first one is the most useful thing to show.
      const issue = firstIssueMessage(response.error.details);
      if (issue) return issue;
    }

    return response?.error.message ?? error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong.";
}

function firstIssueMessage(details: unknown): string | null {
  if (typeof details !== "object" || details === null || !("issues" in details)) return null;
  const issues = (details).issues;
  if (!Array.isArray(issues) || issues.length === 0) return null;
  const first = issues[0] as { message?: unknown };
  return typeof first.message === "string" && first.message.length > 0 ? first.message : null;
}
