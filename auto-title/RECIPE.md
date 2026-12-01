# Auto-Title Tabs & Panes (`auto-tabs` + `auto-pane`)

Replacement `tabs` and `pane` header mods for Herdr Desktop that automatically derive meaningful titles from live agent sessions or `<folder> · <branch>` while preserving manual renames, add a `Search` sidebar button to the tab bar, and display a git branch pill on pane headers.

![Auto-Title Tabs & Panes](preview.png)

## What you see

- **Tab bar (`auto-tabs`, 42 px tall):** Tabs on the left with program icons, auto-titles (or manual names), working spinners, attention dots, and an active close button; `+` new-tab button, `Files` / `Search` / `Changes` panel toggles, and window min/max/close controls on the right.
- **Pane header (`auto-pane`, 30 px tall):** Program icon, auto-title (`<Program> · <session title or folder>`), dimmed cwd path, git branch pill (`branch.svg` + branch name), status indicator, and hover split/zoom/close buttons.

## How it behaves

- Manual renames (`tab.named` / `pane.name`) always win. Otherwise, titles prefer non-path live agent titles, falling back to folder basename + git branch.
- Active tab title changes call `setWindowTitle("Herdr — <title>")` only when changed.
- Wheel scrolling switches tabs; dragging reorders tabs; double-clicking renames.

## Built from

- `mods/auto-tabs/{mod.json,main.js}` and `mods/auto-pane/{mod.json,main.js}`.
- Reuses shipped icons under `mods/tabs/*.svg`, `mods/pane/*.svg`, `mods/workspace-chrome/{spinner,branch,search}.svg`, `mods/files/file.svg`, and `mods/changes/changes.svg`.

## Watch out

- Both mods set `"place": "none"` and expect a personal layout referencing `"mod": "auto-tabs"` and `"mod": "auto-pane"`.
- Asset paths resolve relative to `~/.config/herdr-app`.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/auto-tabs` and `herdr-app check ~/.config/herdr-app/mods/auto-pane` exit `0`.
- Active tabs and panes display contextual titles and branch pills.
