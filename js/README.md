# Renderer source

[main.ts](main.ts) assembles the renderer through ordered imports. [boot_loader.js](boot_loader.js) initializes interface components, previews and the render loop. [globals.js](globals.js) and the globals exposed by individual modules form part of the runtime and plugin surface. Check [build.js](../build.js) and the [desktop](desktop.ts) and [web](web.ts) entry code for platform-specific behavior.

Start in the [interface router](interface/README.md) for command dispatch, the [project router](io/README.md) for document state, and the [viewport router](preview/README.md) for input or rendering. [modes.ts](modes.ts) owns the mode registry and switching. [misc.js](misc.js) reconciles selection across the active project, panels and gizmos. [undo.js](undo.js) implements per-project history through the global `Undo` accessor.

Many feature modules register actions and panels during startup and read the active globals `Project`, `Format`, `Modes` and `Toolbox`. Preserve initialization order and check which project and mode a callback runs against. See [runtime and projects](../docs/architecture/runtime-and-projects.md) and [undo and redo](../docs/architecture/undo-and-redo.md).
