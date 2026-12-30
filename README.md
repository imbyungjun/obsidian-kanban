# Obsidian Kanban (local fork)

A personal fork of [obsidian-kanban](https://github.com/community-archive/obsidian-kanban), which is looking for new maintainers. Boards stay compatible with the original.

- **Typed text is not lost.** Edits are saved to the board after a one-second pause, and Enter, Esc, or clicking away saves and closes. Anything not saved yet (switching notes mid-word, the file changing on disk) is kept as a draft and shown as "Continue draft". Only the X button discards.
- **Saving never overwrites a different card** when the file changed while editing.
- **List titles and new lists** save the same way.
- **Remove first list indent** setting lines up first-level bullets and checkboxes with the card's text. Off by default.
- **Open default board** command opens one fixed board, creating it if missing. Set its path in the plugin settings.

The plugin id is `obsidian-kanban-local`. Disable the original first: both register the same view and cannot run together.

    YARN_IGNORE_ENGINES=true yarn install --frozen-lockfile
    yarn build    # copy main.js, styles.css, manifest.json to <vault>/.obsidian/plugins/obsidian-kanban-local/

Drafts never touch the board file. They live in Obsidian's local storage on this device (`src/drafts.ts`).

---

# Obsidian Kanban Plugin

**The Kanban plugin is looking for new maintainers.** Interested? [Read more here.](https://github.com/mgmeyers/obsidian-kanban/blob/main/MAINTAINERS.md)

---

Create markdown-backed Kanban boards in [Obsidian](https://obsidian.md/)

- [Bugs, Issues, & Feature Requests](https://github.com/mgmeyers/obsidian-kanban/issues)
- [Development Roadmap](https://github.com/mgmeyers/obsidian-kanban/projects/1)

![Screen Shot 2021-09-16 at 12.58.22 PM.png](https://github.com/mgmeyers/obsidian-kanban/blob/main/docs/Assets/Screen%20Shot%202021-09-16%20at%2012.58.22%20PM.png)

![Screen Shot 2021-09-16 at 1.10.38 PM.png](https://github.com/mgmeyers/obsidian-kanban/blob/main/docs/Assets/Screen%20Shot%202021-09-16%20at%201.10.38%20PM.png)

## Documentation

Find the plugin documentation here: [Obsidian Kanban Plugin Documentation](https://publish.obsidian.md/kanban/)
