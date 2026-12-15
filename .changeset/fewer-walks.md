---
"@quartz-community/rehype-obsidian": patch
---

`rehypeObsidian()` is about twice as fast. Each feature walked the whole tree, 15 walks per file. One walk now records what the file holds, and a feature with nothing to act on (no image, task, diagram, highlight, comment, footnote, list, heading or line break) is skipped. `bareFootnotes` also stops after its first walk when a file has no footnote references. Output is unchanged.
