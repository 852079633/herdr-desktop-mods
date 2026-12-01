# Quick File Search (`quick-search`)

A focusable sidebar panel mod for Herdr Desktop providing instant file filtering across the active workspace and read-only syntax-highlighted previews.

![Quick File Search](preview.png)

## What you see

- **Header (40 px tall):** `←` back button while previewing a file, `Search` title, and `↻` refresh button.
- **Search view:** Rounded `Input` bar (`Search files…`) above a scrollable list of up to 250 matching relative paths.
- **Preview view:** Read-only syntax-highlighted `Editor` showing up to 200 KB UTF-8 of the selected file.

## How it behaves

- Indexes files via `git ls-files -z --cached --others --exclude-standard` when inside a Git repository, falling back on local Windows to a PowerShell directory scan (skipping `.git`, `node_modules`, `target`, `__pycache__`, capped at 2,000 entries).
- Filters on every keystroke using case-insensitive substring or subsequence matching.
- Registers `Toggle File Search Sidebar` in the command palette and focuses its input on `"focus"` commands.

## Built from

- `mods/quick-search/{mod.json,main.js}`.
- Uses `InputState`, `Input`, `Editor`, `EditorState` from `gpui-base` and `exec`, `readTextFile`, `spaces`, `focused`, `theme`, `settings`, `checking`, `nextCommand`, `window` from `herdr`.

## Watch out

- Non-Git fallback directory scanning uses PowerShell and is Windows-local only.
- Must release `InputState` and `EditorState` in `async close()`.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/quick-search` exits `0`.
- Selecting a file renders a read-only syntax-highlighted preview.
