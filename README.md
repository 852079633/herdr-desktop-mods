# Herdr Desktop Custom Layout & Mods

A collection of custom **Herdr Desktop (`herdr-app`)** mods and a three-column personal layout (`custom`), without modifying any shipped Herdr mods or `layouts/main.json`.

![Herdr Desktop Custom Layout](preview.png)

## Features

- **Swapped 3-Column Layout (`layouts/custom.json`)**:
  - **Left**: Collapsible `Files` / `Search` / `Changes` panel (`files`, `quick-search`, `changes`).
  - **Center**: Terminal workspace with `auto-pane` headers.
  - **Right**: `Spaces` + `Agents` sidebar.
  - **Full-width Top & Bottom Bars**: Keeps window controls pinned top-right and status/quota indicators across the bottom.
- **Auto-Title (`auto-tabs`, `auto-pane`)**:
  - Automatically titles unnamed tabs and panes from live agent titles or `<folder> · <branch>`, updates the OS window title, and adds a git branch pill to pane headers.
- **Quick File Search (`quick-search`)**:
  - Fast `git ls-files` (with PowerShell fallback on Windows) fuzzy/substring search and read-only syntax-highlighted `Editor` preview (up to 200 KB UTF-8).
- **Dual AI Quota Bar & Dialog (`status-pro`, `quota-panel`)**:
  - Displays **Antigravity** (`icons/antigravity.svg`) and **Codex** (`icons/codex.svg`) `5h` / `7d` remaining bars with dashed markers (`┊`), percentages, and reset countdowns right in the status bar.
  - Click the quota section (or run `Show AI Quota Panel` from the command palette) to open the full `540×460` breakdown dialog.
- **Ovis Remote Control (`status-pro`, `ovis-control`)**:
  - Shows live Ovis (`herdr-core` mode) status dot in the status bar and opens a `Start` / `Stop` / `Open Browser` control dialog.

## Prerequisites

1. **Herdr Desktop (`herdr-app`)** installed on Windows (see `RECIPE.md` for details).
2. **Antigravity quota**: [`quota-cli`](https://github.com/pinkpixel-dev/quota) on `PATH`.
3. **Codex quota (optional)**: Node.js + `curl.exe` + read-only Pi OAuth credentials at `~/.pi/agent/auth.json` (`openai-codex`).
4. **Ovis Remote (optional)**: Ovis installed with `OVIS_RUNTIME=herdr-core` (`%LOCALAPPDATA%\ovis\cmd\ovis.cmd`).

## Installation (Windows)

Clone this repository and run the installer script (by default it skips existing files unless `-Force` is passed):

```powershell
git clone https://github.com/852079633/herdr-desktop-mods.git
cd herdr-desktop-mods
.\install.ps1
```

Then switch to the `custom` layout in Herdr Desktop:

```powershell
herdr-app do layout.switch --name custom
```

To switch back to the official layout at any time, press `Ctrl+Shift+L` or run:

```powershell
herdr-app do layout.switch --name main
```

## Repository Structure

- `layouts/custom.json` — Three-column custom layout
- `mods/auto-tabs/` — Auto-titled tab bar + `Files`/`Search`/`Changes` toggles
- `mods/auto-pane/` — Auto-titled pane header + git branch pill
- `mods/quick-search/` — File search & read-only preview sidebar panel
- `mods/status-pro/` — Dual quota bars + Ovis indicator status bar + `fetch-codex-quota.mjs`
- `mods/quota-panel/` — Detailed AI quota dialog
- `mods/ovis-control/` — Ovis service control dialog
- `RECIPE.md` — Herdr Desktop layout/mod recipe specification
- `install.ps1` — Non-destructive Windows installer & validator
