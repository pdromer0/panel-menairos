// The documents of a project are shown formatted (diseno.md, «Aspecto»: «Markdown»): without embedded
// HTML and with links that can only be `http` or `https`. What markdown-it parses is turned into React
// elements from a closed list of tags: the text of the document is never put in the page as HTML.
import MarkdownIt, { type Token } from "markdown-it";
import { createElement, Fragment, type ReactNode, useMemo } from "react";

/** The only addresses a link may have. */
export function webAddress(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

// `html: false`: a `<script>` or any other tag in the text is text. Images are off: the page does not load
// anything from where a document says. A link that is not `http(s)` is not made: it stays as written.
const parser = new MarkdownIt({ html: false, linkify: false, typographer: false });
parser.disable("image");
parser.validateLink = (url) => webAddress(url) !== null;

/** A parsed element: `tag` is empty for a group without an element of its own. */
interface Node {
  tag: string;
  attrs: Record<string, string>;
  children: Child[];
}
type Child = Node | string;

const TAGS = new Set([
  "p",
  "ul",
  "ol",
  "li",
  "blockquote",
  "pre",
  "code",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "hr",
  "em",
  "strong",
  "s",
  "a",
  "br",
]);
const HEADING = /^h([1-6])$/;

function element(tag: string, attrs: Token["attrs"] = null, hidden = false): Node {
  return { tag: hidden ? "" : tag, attrs: Object.fromEntries(attrs ?? []), children: [] };
}

/** The tree of a list of tokens, with the elements opened and closed in order. */
function build(tokens: Token[]): Child[] {
  const root = element("");
  const open = [root];
  const top = () => open[open.length - 1] ?? root;
  for (const token of tokens) {
    if (token.nesting === 1) {
      const node = element(token.tag, token.attrs, token.hidden);
      top().children.push(node);
      open.push(node);
    } else if (token.nesting === -1) {
      if (open.length > 1) {
        open.pop();
      }
    } else if (token.type === "inline") {
      top().children.push(...build(token.children ?? []));
    } else if (token.type === "text" || token.type === "text_special") {
      top().children.push(token.content);
    } else if (token.type === "softbreak") {
      top().children.push(" ");
    } else if (token.type === "hardbreak") {
      top().children.push(element("br"));
    } else if (token.type === "hr") {
      top().children.push(element("hr"));
    } else if (token.type === "code_inline") {
      top().children.push({ ...element("code"), children: [token.content] });
    } else if (token.type === "fence" || token.type === "code_block") {
      const code: Node = { ...element("code"), children: [token.content] };
      top().children.push({ ...element("pre"), children: [code] });
    }
    // Any other token (there is no HTML one: it is off) is not shown.
  }
  return root.children;
}

/** The headings of a document sit below the `h2` of the project: `#` is an `h3`, `######` stays `h6`. */
function headingTag(tag: string): string | null {
  const level = HEADING.exec(tag)?.[1];
  return level === undefined ? null : `h${Math.min(6, Number(level) + 2)}`;
}

function render(child: Child): ReactNode {
  if (typeof child === "string") {
    return child;
  }
  const inside = child.children.map(render);
  const heading = headingTag(child.tag);
  if (heading !== null) {
    return createElement(heading, null, ...inside);
  }
  if (!TAGS.has(child.tag)) {
    return createElement(Fragment, null, ...inside);
  }
  if (child.tag === "a") {
    const href = webAddress(child.attrs.href ?? "");
    return href === null
      ? createElement(Fragment, null, ...inside)
      : createElement("a", { href, rel: "noopener noreferrer", target: "_blank" }, ...inside);
  }
  if (child.tag === "ol") {
    const start = Number(child.attrs.start);
    return createElement("ol", Number.isSafeInteger(start) ? { start } : null, ...inside);
  }
  return createElement(child.tag, null, ...inside);
}

/** A document, formatted. */
export function Markdown({ source }: { source: string }) {
  const content = useMemo(() => build(parser.parse(source, {})).map(render), [source]);
  // The children go as arguments, not as an array: they have no keys of their own.
  return createElement("div", { className: "md" }, ...content);
}
