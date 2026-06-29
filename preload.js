// Minimal, safe preload. contextIsolation is on, so nothing privileged leaks to the page.
// Exposes only a tiny read-only bridge the renderer can use to show it's running natively.
const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("intebwio", {
  native: true,
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },
});
