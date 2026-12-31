// What the server needs to know of a Markdown text without rendering it: the first heading, a section by
// its heading, and the metadata lines of an ADR. A heading inside a fenced code block is not a heading.

function linesOf(markdown: string): string[] {
  return markdown.replaceAll("\r\n", "\n").split("\n");
}

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const HEADING = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;

interface Heading {
  /** The index of its line. */
  line: number;
  level: number;
  text: string;
}

/** The ATX headings of a text, outside the fenced code blocks. */
function headingsOf(lines: string[]): Heading[] {
  const found: Heading[] = [];
  let fence: string | null = null;
  lines.forEach((line, index) => {
    const opening = FENCE.exec(line)?.[1];
    if (fence !== null) {
      // A fence closes with the same character, at least as long, and nothing else on the line.
      if (opening !== undefined && opening[0] === fence[0] && opening.length >= fence.length) {
        fence = null;
      }
      return;
    }
    if (opening !== undefined) {
      fence = opening;
      return;
    }
    const match = HEADING.exec(line);
    if (match !== null) {
      found.push({ line: index, level: (match[1] ?? "#").length, text: (match[2] ?? "").trim() });
    }
  });
  return found;
}

/** The text of the first `# ` heading, or `null`. */
export function firstTitle(markdown: string): string | null {
  const heading = headingsOf(linesOf(markdown)).find((candidate) => candidate.level === 1);
  return heading === undefined || heading.text === "" ? null : heading.text;
}

/**
 * What is under the first heading of `level` whose text `matches`, up to the next heading of that level
 * or a higher one, as it is written (without the blank lines at the ends). `null` if there is no such
 * heading or nothing is under it.
 */
export function sectionOf(
  markdown: string,
  level: number,
  matches: (title: string) => boolean,
): string | null {
  const lines = linesOf(markdown);
  const headings = headingsOf(lines);
  const at = headings.findIndex((heading) => heading.level === level && matches(heading.text));
  const start = headings[at];
  if (start === undefined) {
    return null;
  }
  const end = headings.slice(at + 1).find((heading) => heading.level <= level);
  const body = lines
    .slice(start.line + 1, end?.line ?? lines.length)
    .join("\n")
    .trim();
  return body === "" ? null : body;
}

/** The value of a metadata line `- **Name:** value` before the first `##` heading, or `null`. */
export function metadataOf(markdown: string, name: string): string | null {
  for (const line of linesOf(markdown)) {
    if (/^#{2,6}[ \t]/.test(line)) {
      return null;
    }
    const match = /^- \*\*([^*]+):\*\*[ \t]*(.*?)[ \t]*$/.exec(line);
    if (match !== null && match[1] === name) {
      return match[2] === "" ? null : (match[2] ?? null);
    }
  }
  return null;
}
