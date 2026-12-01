# Herdr Desktop Custom Layout & Mods

A multi-package repository for **Herdr Desktop (`herdr-app`)** layouts and mods, organized with one self-contained directory per layout/mod package (`RECIPE.md` + `preview.png` + `mods/` / `layouts/`).

## Packages

| Folder | Type | Contents | Description |
| :--- | :--- | :--- | :--- |
| [`custom-layout/`](./custom-layout) | Layout | `layouts/custom.json` + all 6 mods | Complete 3-column layout: left `Files`/`Search`/`Changes` panel, center terminal, right `Spaces`+`Agents` sidebar, full-width `auto-tabs` & `status-pro` |
| [`auto-title/`](./auto-title) | Mod pair | `mods/auto-tabs`, `mods/auto-pane` | Context-aware auto-titling for tabs, pane headers, OS window title, and git branch pills |
| [`quick-search/`](./quick-search) | Mod | `mods/quick-search` | Focusable sidebar file search (`git ls-files` + Windows PowerShell fallback) with read-only syntax-highlighted preview |
| [`quota-monitor/`](./quota-monitor) | Mod pair | `mods/status-pro`, `mods/quota-panel` | Dual **Antigravity** + **Codex** `5h`/`7d` quota progress bars with official colored icons & detail dialog |
| [`ovis-control/`](./ovis-control) | Mod | `mods/ovis-control` | Control dialog (`Start`/`Stop`/`Open Browser`) for Ovis running on `herdr-core` |

![Herdr Desktop Custom Layout](custom-layout/preview.png)

## Prerequisites

1. **Herdr Desktop (`herdr-app`)** on Windows.
2. **Antigravity quota**: [`quota-cli`](https://github.com/pinkpixel-dev/quota) on `PATH`.
3. **Codex quota (optional)**: Node.js + `curl.exe` + read-only Pi OAuth credentials at `~/.pi/agent/auth.json` (`openai-codex`).
4. **Ovis Remote (optional)**: Ovis installed with `OVIS_RUNTIME=herdr-core` (`%LOCALAPPDATA%\ovis\cmd\ovis.cmd`).

## Installation (Windows)

```powershell
git clone https://github.com/852079633/herdr-desktop-mods.git
cd herdr-desktop-mods

# Install the full custom layout + all 6 mods (default)
.\install.ps1

# Or install a specific package only (pass -Force to overwrite existing files)
.\install.ps1 -Package quota-monitor
```

Switch to the custom layout:

```powershell
herdr-app do layout.switch --name custom
```

Switch back to the official layout anytime with `Ctrl+Shift+L` or:

```powershell
herdr-app do layout.switch --name main
```
