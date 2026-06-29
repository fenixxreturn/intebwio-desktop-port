// Intebwio desktop port — native shell (Windows / Linux / macOS) over the web app.
// PoC stack: Electron (cross-platform, in the client's suggested list). For production
// I'd ship the same renderer in Tauri 2 (Rust shell, ~5-10 MB binary vs Electron's
// bundled Chromium) — see README. Behaviour here mirrors what the Tauri build would do.

const { app, BrowserWindow, Menu, shell, nativeImage } = require("electron");
const path = require("path");
const fs = require("fs");

const APP_URL = process.env.INTEBWIO_URL || "https://intebwio.com";
const APP_HOST = (() => {
  try { return new URL(APP_URL).host; } catch { return "intebwio.com"; }
})();
const STATE_FILE = path.join(app.getPath("userData"), "window-state.json");

// --- window-state persistence (remember size/position between launches) ---
function loadState() {
  try { return JSON.parse(fs.readFileSync(STATE_FILE, "utf8")); }
  catch { return { width: 1280, height: 860 }; }
}
function saveState(win) {
  if (!win || win.isDestroyed()) return;
  const b = win.getBounds();
  try { fs.writeFileSync(STATE_FILE, JSON.stringify({ ...b, maximized: win.isMaximized() })); }
  catch { /* non-fatal */ }
}

let mainWindow = null;

function buildMenu(win) {
  const isMac = process.platform === "darwin";
  const template = [
    ...(isMac ? [{ role: "appMenu" }] : []),
    {
      label: "File",
      submenu: [
        { label: "Reload", accelerator: "CmdOrCtrl+R", click: () => win.webContents.reload() },
        { label: "Open intebwio.com in browser", click: () => shell.openExternal(APP_URL) },
        { type: "separator" },
        isMac ? { role: "close" } : { role: "quit" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
        { label: "Toggle DevTools", accelerator: "CmdOrCtrl+Shift+I", click: () => win.webContents.toggleDevTools() },
      ],
    },
    {
      label: "Navigation",
      submenu: [
        { label: "Back", accelerator: "Alt+Left", click: () => win.webContents.canGoBack() && win.webContents.goBack() },
        { label: "Forward", accelerator: "Alt+Right", click: () => win.webContents.canGoForward() && win.webContents.goForward() },
        { label: "Home", accelerator: "Alt+Home", click: () => win.loadURL(APP_URL) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const st = loadState();
  const iconPath = path.join(__dirname, "assets", "icon.png");
  const win = new BrowserWindow({
    width: st.width, height: st.height, x: st.x, y: st.y,
    minWidth: 480, minHeight: 600,
    backgroundColor: "#0b0b12",
    show: false,
    icon: fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : undefined,
    title: "Intebwio",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  if (st.maximized) win.maximize();

  // Security: keep navigation inside the app host; everything else → system browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    try {
      if (new URL(url).host !== APP_HOST) { e.preventDefault(); shell.openExternal(url); }
    } catch { /* ignore */ }
  });

  // Offline / load-failure → local fallback page (so the app never shows a blank Chromium error).
  win.webContents.on("did-fail-load", (_e, code, desc, validatedURL, isMainFrame) => {
    if (isMainFrame && code !== -3) {
      win.loadFile(path.join(__dirname, "renderer", "offline.html"),
        { query: { url: APP_URL, err: desc || String(code) } });
    }
  });

  win.once("ready-to-show", () => win.show());           // no white flash
  win.on("close", () => saveState(win));

  // dev-only: INTEBWIO_SHOT=/path/out.png → capture window then quit (for PoC screenshots)
  if (process.env.INTEBWIO_SHOT) {
    win.webContents.on("did-finish-load", () => {
      setTimeout(async () => {
        try {
          const img = await win.webContents.capturePage();
          fs.writeFileSync(process.env.INTEBWIO_SHOT, img.toPNG());
          console.log("shot ->", process.env.INTEBWIO_SHOT);
        } catch (e) { console.error("shot err", e); }
        app.quit();
      }, 4500);
    });
  }

  buildMenu(win);
  win.loadURL(APP_URL);
  mainWindow = win;
  return win;
}

// single-instance lock
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); }
  });
  app.whenReady().then(createWindow);
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
}
