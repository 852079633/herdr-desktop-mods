# Dual AI Quota Monitor (`status-pro` + `quota-panel`)

Status bar and overlay dialog mods for Herdr Desktop showing live **Antigravity** and **Codex** `5h` / `7d` usage bars with official colored icons, dashed progress markers (`┊`), percentages, and reset countdowns.

![Dual AI Quota Monitor](preview.png)

## What you see

- **Status bar (`status-pro`, 28 px tall):** Machine label, active branch, agent count + `needs you` on the left; Antigravity (`icons/antigravity.svg`) and Codex (`icons/codex.svg`) mini progress bars, `Ovis` indicator dot, and command-palette hint on the right.
- **Detail dialog (`quota-panel`, 660×700):** Per-provider cards with official icons, account labels, full-width dashed-marker progress bars (`h(10)`), percentages (`toFixed(1)%`), countdowns + exact expiration times, a Codex `使用限额重置` section (`可用` / `历史记录` tabs populated by `GET https://chatgpt.com/backend-api/wham/rate-limit-reset-credits`, listing each reset credit's expiration date and a `使用重置额度` button), and `Refresh` / `Close` buttons.

## How it behaves

- Polls `quota-cli usage --json` and `node mods/status-pro/fetch-codex-quota.mjs` in parallel every 5 minutes (pausing when `window()?.visible === false`), merging results into `shared("quota.snapshot")`.
- `fetch-codex-quota.mjs` reads `~/.pi/agent/auth.json` (`openai-codex` OAuth token) strictly read-only and sends headers to `https://chatgpt.com/backend-api/wham/usage` via `curl.exe -K -` stdin (no token in argv or output).
- Responsive tiers adapt bar width and countdown visibility at `>= 1380 px`, `1080–1379 px`, and `< 1080 px`.

## Built from

- `mods/status-pro/{mod.json,main.js,fetch-codex-quota.mjs}` and `mods/quota-panel/{mod.json,main.js}`.
- Uses `icons/antigravity.svg` and `icons/codex.svg`.

## Watch out

- Requires `quota-cli` on `PATH` for Antigravity and `~/.pi/agent/auth.json` (`openai-codex`) + `curl.exe` + `node` for Codex.
- Never modify `~/.pi/agent/auth.json` or print tokens.

## Done when

- `node mods/status-pro/fetch-codex-quota.mjs` exits `0` with valid JSON.
- `herdr-app check` passes for both `status-pro` and `quota-panel`.
