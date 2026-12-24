import type { Element, Root, RootContent, Text } from "hast";
import { visit } from "unist-util-visit";

/**
 * `mdast-util-to-hast` builds a reference's target as
 * `${clobberPrefix}fn-${id}`, with `user-content-` as the default prefix.
 * Dropping a known prefix first keeps an identifier that itself contains
 * `fn-` intact.
 */
const identifierFrom = (href: string): string =>
  href
    .replace(/^#/, "")
    .replace(/^user-content-/, "")
    .replace(/^fn-/, "");

/**
 * Presence, not a strict `true`: `mdast-util-to-hast` sets the boolean, but
 * `rehype-raw` re-parses the tree through HTML on the way here and a bare
 * attribute comes back as the empty string.
 */
const isFootnoteAnchor = (node: RootContent): node is Element => {
  if (node.type !== "element" || node.tagName !== "a") return false;
  const marker = node.properties?.dataFootnoteRef;
  return marker !== undefined && marker !== null && marker !== false;
};

/**
 * The marker Obsidian 1.16 renders for a footnote reference nothing defines: its label, in
 * `a.footnote-link` with `data-footref`, linking nowhere and taking no number
 * (`a[^x] b` renders `a<sup class="footnote-ref"><a class="footnote-link" data-footref="x">x</a></sup> b`,
 * recorded on 1.16.2; 1.15 showed the bare label).
 */
const undefinedAnchor = (label: string): Element => ({
  type: "element",
  tagName: "a",
  properties: { className: ["footnote-link"], dataFootref: label },
  children: [{ type: "text", value: label }],
});

/**
 * Render a footnote reference nothing defines as Obsidian does.
 *
 * `remark-obsidian` keeps an undefined `[^x]` as a real `footnoteReference`, as Obsidian 1.16
 * reads one. `mdast-util-to-hast` turns every reference into a numbered
 * `<sup><a href="#user-content-fn-x">`, which for an undefined one links to a target that was
 * never emitted. Obsidian renders a marker labelled `x` that links nowhere and takes no number,
 * so the marker is rebuilt here, where it becomes output.
 *
 * The anchor's own text is the ordinal the renderer assigned, not the label, so the name comes
 * from the target it fails to reach.
 */
export const bareFootnotes = (tree: Root): void => {
  const present = new Set<string>();
  let anchors = false;
  visit(tree, "element", (node: Element) => {
    const id = node.properties?.id;
    if (typeof id === "string") present.add(id);
    if (!anchors && isFootnoteAnchor(node)) anchors = true;
  });
  // No reference, nothing to rebuild or renumber: three walks saved on most notes.
  if (!anchors) return;

  visit(tree, "element", (node: Element, index, parent) => {
    if (!parent || typeof index !== "number") return;
    if (node.tagName !== "sup") return;

    const anchor = node.children.find(isFootnoteAnchor);
    const href = anchor?.properties?.href;
    if (!anchor || typeof href !== "string" || !href.startsWith("#")) return;
    if (present.has(href.slice(1))) return;

    const marker: Element = {
      type: "element",
      tagName: "sup",
      properties: { className: ["footnote-ref"] },
      children: [undefinedAnchor(identifierFrom(href))],
    };
    parent.children.splice(index, 1, marker);
    return index + 1;
  });

  bareSplitAnchors(tree, present);
  renumber(tree);
};

/**
 * Rebuild a reference whose marker an HTML parser split out of a link.
 *
 * A reference inside link text (`[link [^x]](url)`) renders as an anchor inside an anchor,
 * which HTML cannot nest. When `rehype-raw` re-parses the tree on the way here, the parser
 * closes the link at the inner `<a>`: the link keeps an empty `<sup>` as its last child and the
 * reference's anchor follows it as a sibling, outside any `sup`, so the pass above never sees
 * it. Obsidian renders both kinds split that way, an undefined one with the empty
 * `sup.footnote-ref` in the link and its unnumbered marker after it (recorded, 1.16.2), so only
 * the stray anchor is rebuilt.
 */
const bareSplitAnchors = (tree: Root, present: ReadonlySet<string>): void => {
  visit(tree, "element", (node: Element, index, parent) => {
    if (!parent || typeof index !== "number") return;
    if (!isFootnoteAnchor(node)) return;
    if (parent.type === "element" && parent.tagName === "sup") return;
    const href = node.properties?.href;
    if (typeof href !== "string" || !href.startsWith("#")) return;
    if (present.has(href.slice(1))) return;

    const link = parent.children[index - 1];
    const last =
      link?.type === "element" && link.tagName === "a"
        ? link.children[link.children.length - 1]
        : undefined;
    if (
      last?.type === "element" &&
      last.tagName === "sup" &&
      last.children.length === 0
    )
      last.properties = { className: ["footnote-ref"] };
    parent.children.splice(index, 1, undefinedAnchor(identifierFrom(href)));
    return index + 1;
  });
};

/**
 * Close the gaps the rebuilt markers left in the numbering.
 *
 * `mdast-util-to-hast` numbers references as it meets them, so an undefined one still consumes
 * an ordinal: with `[^a]` undefined and `[^b]` defined, the surviving numbered marker renders as
 * `2` where Obsidian shows `1`. Numbering by first appearance of each target reproduces the
 * original rule on what is left, so repeated references to one definition keep sharing a number.
 */
const renumber = (tree: Root): void => {
  const ordinals = new Map<string, number>();
  visit(tree, "element", (node: Element) => {
    if (!isFootnoteAnchor(node)) return;
    const href = node.properties?.href;
    if (typeof href !== "string") return;
    const ordinal = ordinals.get(href) ?? ordinals.size + 1;
    ordinals.set(href, ordinal);
    const label = node.children.find((child) => child.type === "text");
    if (label) (label as Text).value = String(ordinal);
  });
};
