import type { Root } from "hast";
import rehypeParse from "rehype-parse";
import { unified } from "unified";
import { describe, expect, it } from "vitest";

import { hasHeading, survey } from "../src/lib/survey.js";

const parse = (html: string) =>
  unified().use(rehypeParse, { fragment: true }).parse(html) as Root;

describe("survey", () => {
  it("records the tags a tree holds", () => {
    const found = survey(parse("<p>a <mark>b</mark></p><ul><li>c</li></ul>"));
    expect([...found.tags].sort()).toEqual(["li", "mark", "p", "ul"]);
    expect(hasHeading(found)).toBe(false);
    expect(hasHeading(survey(parse("<h3>x</h3>")))).toBe(true);
  });

  it("finds footnote markup by its data attributes, as rehype-raw spells them", () => {
    expect(survey(parse("<p>a</p>")).footnotes).toBe(false);
    expect(survey(parse('<sup><a href="#fn-1" data-footnote-ref>1</a></sup>')).footnotes).toBe(true);
    expect(survey(parse('<a href="#r" data-footnote-backref>↩</a>')).footnotes).toBe(true);
    expect(survey(parse("<section data-footnotes><ol></ol></section>")).footnotes).toBe(true);
  });

  // Pele's `div.mermaid` holds no `code`: a gate on `code` skipped it.
  it("finds a Mermaid diagram by its class, in a code block or a div", () => {
    expect(survey(parse('<pre><code class="mermaid">graph</code></pre>')).mermaid).toBe(true);
    expect(survey(parse('<div class="mermaid">svg</div>')).mermaid).toBe(true);
    expect(survey(parse("<pre><code>plain</code></pre>")).mermaid).toBe(false);
  });
});
