# Ovis Remote Control (`ovis-control`)

A Herdr Desktop dialog mod to inspect, start, stop, and open an Ovis (`herdr-core` runtime) web/mobile server.

![Ovis Remote Control](preview.png)

## What you see

- **Dialog (`460×330`):** Header (`Ovis Remote` + `Refresh` / `Close` buttons), status card showing `Online`/`Stopped` dot, `Version`, `URL` (`http://127.0.0.1:7317`), `Backend` (`herdr-core`), `Relay`, and `Account`, plus `Start`/`Stop` and `Open Browser` action buttons.

## How it behaves

- Reads `shared("ovis.status")` (populated by `status-pro` or on-demand via `ovis.cmd status --json`).
- Clicking `Start` / `Stop` executes `%USERPROFILE%\AppData\Local\ovis\cmd\ovis.cmd start|stop` via `cmd /c`, then refreshes status.
- Clicking `Open Browser` launches `http://127.0.0.1:7317` in the default Windows browser.

## Built from

- `mods/ovis-control/{mod.json,main.js}`.
- Registered in the command palette as `Open Ovis Remote Control` (`mod.open { name: "ovis-control" }`).

## Watch out

- Assumes Windows and Ovis installed with `OVIS_RUNTIME=herdr-core` at `%LOCALAPPDATA%\ovis\cmd\ovis.cmd`.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/ovis-control` exits `0`.
- Opening the dialog renders `Online`/`Stopped` and `Relay`/`Account` cleanly without null errors.
