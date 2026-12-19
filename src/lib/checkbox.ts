import type { Element, Root } from "hast";
import { visit } from "unist-util-visit";

const isElement = (node: unknown): node is Element =>
  typeof node === "object" &&
  node !== null &&
  (node as Element).type === "element";

const isCheckbox = (node: unknown): node is Element =>
  isElement(node) &&
  node.tagName === "input" &&
  node.properties?.type === "checkbox";

/**
 * A task item's checkbox: a child of the `li` in a tight list, or, in a loose list (blank lines
 * between the items), a child of the item's first paragraph, which holds its text.
 */
const taskCheckbox = (li: Element): Element | undefined => {
  const direct = li.children.find(isCheckbox);
  if (direct) return direct;
  const firstParagraph = li.children.find(
    (child): child is Element => isElement(child) && child.tagName === "p",
  );
  return firstParagraph?.children.find(isCheckbox);
};

export const checkbox = (tree: Root) => {
  visit(tree, "element", (node: Element) => {
    if (!isElement(node) || node.tagName !== "input") return;
    if (!node.properties || node.properties.type !== "checkbox") return;

    const properties = node.properties;
    const checked = properties.checked;

    node.properties = {
      ...properties,
      checked,
      disabled: false,
      // `task-list-item-checkbox` is Obsidian's class, so Obsidian themes style it.
      className: ["checkbox-toggle", "task-list-item-checkbox"],
    };
  });

  visit(tree, "element", (node: Element) => {
    if (!isElement(node) || node.tagName !== "li") return;
    if (!node.properties) return;

    const className = node.properties.className;
    const classList = Array.isArray(className)
      ? className
      : typeof className === "string"
        ? [className]
        : [];

    if (!classList.includes("task-list-item")) return;

    const checkboxInput = taskCheckbox(node);

    if (!checkboxInput) return;

    const checked = Boolean(checkboxInput.properties?.checked);
    // Obsidian writes `data-task=""` for `- [ ]`, never a space; themes target that.
    const taskChar =
      typeof node.properties.dataTaskChar === "string"
        ? node.properties.dataTaskChar.trim()
        : checked
          ? "x"
          : "";
    const nextClassList =
      checked && !classList.includes("is-checked")
        ? [...classList, "is-checked"]
        : classList;

    node.properties = {
      ...node.properties,
      className: nextClassList,
      dataTask: taskChar,
    };
    // Clean up the intermediate property — only data-task should remain
    delete node.properties.dataTaskChar;
  });
};
