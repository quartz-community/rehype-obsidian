---
"@quartz-community/rehype-obsidian": minor
---

Footnotes and block ids render as Obsidian 1.16.2 renders them:

- **A footnote reference nothing defines is an unnumbered marker** labelled with its name: `<sup class="footnote-ref"><a class="footnote-link" data-footref="x">x</a></sup>`, linking nowhere, where it used to render as the bare label. Inside link text it splits as a defined one does, an empty `sup.footnote-ref` in the link and the marker after it. Numbered references still number past it.
- **A footnote reference's label is the bare number**, `1` rather than `[1]` (`footnoteMarkup`), matching 1.16's labels "without brackets".
- **A block id alone as the note's first block stays text**: `^blk` renders `<p>^blk</p>` and registers nothing. After frontmatter or another block it is taken as before. It needs the note's source on the file (`file.value`) and positions, which `remark-rehype` provides; without them it is taken as before.
