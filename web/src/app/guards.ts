// Checks of what the server answers, shared by the loaders of the page: it does not trust a response
// because of its address (hito-1.md «Página base»).
import type { NoticeCode, RepoNotice } from "../shared/api.ts";

export const NOTICE_CODES: readonly NoticeCode[] = ["formato-no-reconocido", "pausa-ilegible"];

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const isDate = (value: unknown): value is string =>
  typeof value === "string" && Number.isFinite(Date.parse(value));

/** A link that goes to GitHub: the page never makes an `href` out of anything else. */
export const isGitHubUrl = (value: unknown): value is string =>
  typeof value === "string" && value.startsWith("https://github.com/");

/** A whole number from 0 up. */
export const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

export function isNotice(value: unknown): value is RepoNotice {
  return (
    isRecord(value) &&
    (NOTICE_CODES as readonly unknown[]).includes(value.code) &&
    typeof value.title === "string" &&
    value.title !== "" &&
    Array.isArray(value.details) &&
    value.details.every((detail) => typeof detail === "string")
  );
}
