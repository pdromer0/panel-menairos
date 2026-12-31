// markdown-it 15 ships no types and `@types/markdown-it` is not a dependency of the project: this is only
// what `markdown.tsx` uses of it.
declare module "markdown-it" {
  export interface Token {
    /** `paragraph_open`, `inline`, `text`, `fence`… */
    type: string;
    /** The HTML tag it would give: `p`, `h2`, `a`… (empty for a token that is not an element). */
    tag: string;
    attrs: [string, string][] | null;
    content: string;
    children: Token[] | null;
    /** `1` opens an element, `-1` closes it and `0` is a leaf. */
    nesting: -1 | 0 | 1;
    /** A paragraph of a tight list is hidden: its content is shown, its element is not. */
    hidden: boolean;
  }

  export interface Options {
    html?: boolean;
    linkify?: boolean;
    typographer?: boolean;
    breaks?: boolean;
  }

  export default class MarkdownIt {
    constructor(options?: Options);
    /** Whether a link may be made: it is called with the normalized address. */
    validateLink: (url: string) => boolean;
    disable(rules: string | string[], ignoreInvalid?: boolean): this;
    parse(source: string, env: object): Token[];
  }
}
