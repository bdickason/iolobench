# Renderer source

| Task | Source and symbols | Smoke cases |
|---|---|---|
| Startup | [main.ts](main.ts) → [boot_loader.js](boot_loader.js), [globals.js](globals.js), [build targets](../build.js), [desktop](desktop.ts), [web](web.ts) | Manual |
| Selection and history | [misc.js](misc.js) → `updateSelection`, [undo.js](undo.js) → `UndoSystem`, [modes.ts](modes.ts) → `Modes` | `angle`, `cadence` |
| Quit and restart | [Desktop main process](../electron/main.js), [requestWindowClose](desktop.ts), [showUnsavedWorkDialog](io/project.ts) | `unsaved-work` |
| Desktop identity | [Shell](../index.html), [About](interface/about.ts), [launcher and document types](../scripts/dev_electron.js), [macOS project files](../docs/macos.md#project-files), [package](../package.json) | Manual |

Check [commands](interface/README.md), [projects](io/README.md) or [viewport](preview/README.md) for subsystem entry points. Many feature modules register actions and panels during startup and read the active globals `Project`, `Format`, `Modes` and `Toolbox`. Preserve initialization order and check which project and mode a callback runs against. See [runtime and projects](../docs/architecture/runtime-and-projects.md) and [undo and redo](../docs/architecture/undo-and-redo.md).

## Branding

- [setProjectTitle](interface/interface.js) displays `Scene name - ioloBench` in the window title and custom header.
- The header and About dialog use [iolobench-logo.png](../assets/iolobench-logo.png). The compact header and loading screen use [iolobench-mark.png](../assets/iolobench-mark.png). Electron and the web manifest reuse the app icons in [build/](../build/). The favicon, touch and maskable icons, and original artwork live in [icons/](../icons/).
- On macOS, Cmd+Tab uses [build/icon.icns](../build/icon.icns) in the Electron bundle. The development launcher uses a temporary copy for `npm run dev` and installs a persistent copy for the local app.
