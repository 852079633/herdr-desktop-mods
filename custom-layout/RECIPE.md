# Herdr Desktop Custom Layout & Mods

A three-column Herdr Desktop workspace layout (`custom`) and six companion mods that put `Files`, `Search`, and `Changes` on the far left, move `Spaces` and `Agents` to the far right, auto-title tabs and pane headers from agent/git context, display dual Antigravity + Codex quota progress bars in the status bar, and control an Ovis `herdr-core` remote server from a dialog.

![Herdr Desktop Custom Layout](preview.png)

## What you see

- **Top bar (`auto-tabs`, 42 px tall, full width):** Tabs on the left with program icons, auto-generated or user-given titles, working spinners, attention dots, and an active close button; `+` new-tab button, `Files` / `Search` / `Changes` sidebar toggles, and Windows minimize/maximize/close controls pinned to the far right.
- **Left collapsible panel (`panel`, 368 px wide, min 280 px, max 900 px, hidden by default):** Stack (`panel-body`) switching between shipped `files`, shipped `changes`, and `quick-search` (`Search` input + filtered file list + read-only syntax-highlighted `Editor` preview).
- **Center workspace (`main`, flexible width, 8 px padding):** Framed terminal panes (`10 px` radius, `1 px` `border` / `accent` focus ring) topped by a `30 px` `auto-pane` header showing the program icon, auto-title, short folder path, git branch pill, and agent status.
- **Right sidebar (`sidebar`, 268 px wide, `chrome` background):** Shipped `workspace-chrome` brand header (`46 px`), `spaces` + `agents` equal-weight lists, and `workspace-chrome` footer (`69 px`).
- **Bottom bar (`status-pro`, 28 px tall, full width):** Machine indicator, active branch, agent count + `needs you` alert on the left; Antigravity (`icons/antigravity.svg`) and Codex (`icons/codex.svg`) `5h` / `7d` dashed-marker (`┊`) progress bars, `Ovis` status dot, and command-palette shortcut hint on the right.
- **Dialogs (`quota-panel` 660×700, `ovis-control` 460×330):** Clicking the status-bar quota section opens per-provider cards with all windows and exact expiration times, plus a Codex `使用限额重置` list (`可用` / `历史记录` tabs from `rate-limit-reset-credits` showing each reset credit's expiration time and action button); clicking `Ovis` opens service status, `Start`/`Stop`, `Open Browser`, and `Refresh`.

## How it behaves

- **Agent statuses:** `working` renders a spinning `spinner.svg`, `blocked` renders a `"Needs you"` badge or `t.blocked` dot, `done` renders a `t.done` dot, and `idle` stays quiet.
- **Tabs & Panes:** Scroll wheel switches tabs (`tab.prev`/`tab.next`), dragging reorders tabs (`tab.move`), double-clicking renames (`tab.rename`), right-clicking opens `menu`; active tab title updates `setWindowTitle("Herdr — <title>")` when changed. Hovering `auto-pane` reveals split-right, split-down, zoom, and close buttons.
- **Responsive status bar:** `status-pro` adapts at `width >= 1380` (`46 px` bars + percentages + countdowns), `1080..1379` (`32 px` bars + percentages), and `< 1080` (text percentages only). Quota thresholds color bars `#6395f9` (`>= 45%`), `t.working` (`20–44%`), and `t.blocked` (`< 20%`).
- **Quick Search:** Typing filters indexed workspace files (case-insensitive substring or subsequence); clicking opens a read-only preview capped at 200 KB UTF-8.

## Built from

- **Layout:** `layouts/custom.json` (`root` column: `tabs` -> `body-row` [`work-body` (`panel` + `main`), `sidebar`] -> `status`).
- **New mods:** `mods/auto-tabs/`, `mods/auto-pane/`, `mods/quick-search/`, `mods/status-pro/` (includes `fetch-codex-quota.mjs`), `mods/quota-panel/`, `mods/ovis-control/`.
- **Shipped mods & icons reused:** `spaces`, `agents`, `workspace-chrome`, `files`, `changes`, `menu`, `new-menu`; icons under `icons/antigravity.svg`, `icons/codex.svg`, `mods/tabs/*.svg`, `mods/pane/*.svg`, `mods/workspace-chrome/*.svg`, `mods/files/*.svg`, `mods/changes/*.svg`.
- **APIs & external programs:** `herdr` (`exec`, `readTextFile`, `spaces`, `agents`, `panes`, `focused`, `theme`, `settings`, `window`, `keys`, `shared`, `setShared`, `openOverlay`, `closeOverlay`, `setWindowTitle`, `checking`, `nextCommand`, `home`, `appHome`); external commands `quota-cli usage --json`, `node` + `curl.exe` (via stdin `-K -` to `https://chatgpt.com/backend-api/wham/usage`), `git ls-files`, and Windows `ovis.cmd`.

## Watch out

- **Windows-first paths:** `status-pro` and `ovis-control` invoke `%USERPROFILE%\AppData\Local\ovis\cmd\ovis.cmd` via `cmd /c`; `quick-search` falls back to PowerShell directory scanning outside Git repositories on Windows; `fetch-codex-quota.mjs` uses `curl.exe`.
- **External prerequisites:** Quota display requires `quota-cli` on `PATH` for Antigravity and read-only `~/.pi/agent/auth.json` (`openai-codex` OAuth token) for Codex. Ovis control expects Ovis installed with `OVIS_RUNTIME=herdr-core`.
- **Safe coexistence:** None of the shipped mods or `layouts/main.json` are modified; `Ctrl+Shift+L` switches back to `main`.

## Done when

- `herdr-app check` passes with exit code `0` for `auto-tabs`, `auto-pane`, `quick-search`, `status-pro`, `quota-panel`, and `ovis-control`.
- `node mods/status-pro/fetch-codex-quota.mjs` exits `0` and outputs valid Codex `5h` and `7d` JSON without printing tokens.
- `herdr-app status` reports `"layout": "custom"` and `"errors": []`.
- `herdr-app shot` confirms left `Files`/`Search`/`Changes` panel, right `Spaces`/`Agents` sidebar, and bottom dual-icon quota bars render cleanly without clipping.
