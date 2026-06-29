# Intebwio — Desktop Port (PoC)

A working **native desktop port** of [intebwio.com](https://intebwio.com) — *"the browser that
writes itself."* This is a proof-of-concept for the cross-platform porting task: it wraps the
existing web app in a native shell so it runs as a real desktop application on **Linux, Windows and
macOS**, with native window/menu/navigation, offline handling and window-state persistence.

It is intentionally small and honest — the *approach* demonstrated here is exactly what scales to
the full Android/iOS/Windows/Linux deliverable.

![Intebwio running as a native Linux app](build/intebwio-linux.png)

*Above: intebwio.com running inside the native Electron shell on Linux (captured headless via Xvfb).
The full SPA — sidebar, search, Flash/Pro/One-Page modes — works unchanged inside the native window.*

## What this proves

intebwio is a client-side **SPA** (an AI browser that generates pages on demand). That is the ideal
shape for porting: one web codebase → many native targets via a thin platform shell. No rewrite.

| Target | Tooling | Status here |
|---|---|---|
| **Linux** | Electron → AppImage | ✅ built & smoke-tested (`release/Intebwio-0.1.0.AppImage`, 103 MB, launches the live app) |
| **Windows** | Electron → NSIS installer | ✅ same codebase — `npm run dist:win` |
| **macOS** | Electron → DMG | ✅ same codebase — `npm run dist:mac` |
| **Android / iOS** | Capacitor over the same web build | planned (mobile half of the brief) |

## Why Electron *for the PoC* — and Tauri for production

Electron is in the client's suggested stack and builds anywhere with just Node, so the PoC ships
today. **For the production desktop build I'd switch to Tauri 2** (Rust shell + the OS's own
webview):

- binary **~5–10 MB** vs Electron's ~100 MB (no bundled Chromium),
- smaller attack surface (no bundled Node runtime), OS-native webview,
- same renderer/web code — the porting work carries over 1:1.

The renderer logic in `main.js` (navigation containment, external-link handling, offline fallback,
state persistence) maps directly onto Tauri's API, so this PoC is not throwaway.

## Security choices (already in the shell)

- `contextIsolation: true`, `nodeIntegration: false`, renderer `sandbox: true`.
- `preload.js` exposes only a tiny read-only bridge (no privileged APIs to the page).
- Off-host navigation and `window.open` are forced to the system browser, not the app window.
- Load failures fall back to a local page (no blank Chromium error screen).

## Run / build

```bash
npm install
npm start                 # run the desktop app (add --no-sandbox if running as root)
npm run dist:linux        # → release/Intebwio-*.AppImage
npm run dist:win          # → NSIS installer (run on/with Windows toolchain)
npm run dist:mac          # → DMG (run on macOS)
```

`INTEBWIO_URL` overrides the target URL (e.g. a staging build).

## Layout

```
main.js              native shell: window, menu, nav containment, offline fallback, state persistence
preload.js           minimal safe context bridge
renderer/offline.html local fallback page on network failure
tools/gen-icon.js    dependency-free PNG app-icon generator
assets/icon.png      generated app icon
```

— Fenix Return · github.com/Fexixreturn
