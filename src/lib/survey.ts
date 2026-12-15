import type { Element, Root } from "hast";
import { visit } from "unist-util-visit";

/** Presence, not `true`: `rehype-raw` turns boolean attributes into "". */
const has = (node: Element, prop: string): boolean => {
  const v = node.properties?.[prop];
  return v !== undefined && v !== null && v !== false;
};

/**
 * What a tree holds that the features act on, found in one walk, so a feature with nothing to
 * act on is not run: each walks the whole tree, and most notes hold no image, task, diagram,
 * highlight, comment or footnote. Profiling a Quartz build put these walks at about 0.25 ms per
 * file each, 15 of them per file.
 */
export interface Survey {
  /** Every element's tag name. */
  readonly tags: Set<string>;
  /** Whether a footnote reference, back-link or footnote section is in the tree. */
  readonly footnotes: boolean;
  /**
   * Whether an element has the class `mermaid`: a code block (`pre > code.mermaid`) or Pele's
   * `div.mermaid`, which holds no `code` at all.
   */
  readonly mermaid: boolean;
}

export const survey = (tree: Root): Survey => {
  const tags = new Set<string>();
  let footnotes = false;
  let mermaid = false;
  visit(tree, "element", (node: Element) => {
    tags.add(node.tagName);
    // As `mermaidExpand` matches it: a class list holding `mermaid`.
    if (!mermaid) {
      const classes = node.properties?.className;
      if (Array.isArray(classes) && classes.includes("mermaid")) mermaid = true;
    }
    if (
      !footnotes &&
      (has(node, "dataFootnoteRef") ||
        has(node, "dataFootnoteBackref") ||
        has(node, "dataFootnotes"))
    )
      footnotes = true;
  });
  return { tags, footnotes, mermaid };
};

/** Whether the survey found a heading. */
export const hasHeading = ({ tags }: Survey): boolean =>
  tags.has("h1") ||
  tags.has("h2") ||
  tags.has("h3") ||
  tags.has("h4") ||
  tags.has("h5") ||
  tags.has("h6");
