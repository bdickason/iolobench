# iolobench

iolobench is a personal fork of Blockbench. Preserve workflows that already work well. Make small changes driven by creative friction, use the existing editor abstractions, and keep the fork straightforward to reconcile with upstream. Read the relevant routers and walkthroughs before changing a subsystem. Verify the behavior in source and update the owning documentation when that behavior changes.

## Documentation index

| Area | Source routers | Architecture walkthrough |
| --- | --- | --- |
| Startup, commands, and active project | [Renderer](js/README.md), [Interface](js/interface/README.md), [Project and IO](js/io/README.md), [Formats](js/formats/README.md) | [Runtime and projects](docs/architecture/runtime-and-projects.md) |
| Geometry and topology | [Outliner](js/outliner/README.md), [Modeling](js/modeling/README.md), [Mesh tools](js/modeling/mesh/README.md) | [Geometry and topology](docs/architecture/geometry.md) |
| UVs and texture assignment | [UV editor](js/uv/README.md), [Outliner](js/outliner/README.md), [Textures](js/texturing/README.md) | [UV coordinates and textures](docs/architecture/uv-and-textures.md) |
| Texture painting | [Textures](js/texturing/README.md), [Viewport](js/preview/README.md), [UV editor](js/uv/README.md) | [Texture painting](docs/architecture/painting.md) |
| Selection and transforms | [Viewport](js/preview/README.md), [Outliner](js/outliner/README.md), [Transform tools](js/modeling/transform/README.md) | [Selection and transforms](docs/architecture/selection-and-transforms.md) |
| Undo and redo | [Renderer](js/README.md), [Project and IO](js/io/README.md) | [Undo and redo](docs/architecture/undo-and-redo.md) |
| Animation and timeline | [Animation](js/animations/README.md) | [Runtime and projects](docs/architecture/runtime-and-projects.md#mode-specific-state) |
| Display presets and reference models | [Display mode](js/display_mode/README.md), [Viewport](js/preview/README.md) | [Runtime and projects](docs/architecture/runtime-and-projects.md#mode-specific-state) |

Use the [local development guide](IOLOBENCH_DEVELOPMENT.md) for validation commands and local implementation notes. The walkthroughs describe source-verified paths in this checkout and label questions that still require investigation. Interactive behavior was reviewed in code during this pass.

## Intentional departures from Blockbench

This summary follows the local changes after the Blockbench v5.2.4 commit `a9603c8f`.

- **Identity and desktop development.** The shell, About dialog, and platform icons use iolobench branding. The macOS installer provides an on-demand iolobench app that runs the checkout, alongside the existing terminal workflow. [App shell](index.html), [About](js/interface/about.ts), [Local macOS app](IOLOBENCH_DEVELOPMENT.md#local-macos-app)
- **Viewport input.** Trackpad pinch is handled on the viewport canvas through Chromium wheel events or Safari gesture events. Move, Resize, and Stretch use end-handle pickers so the visible shafts can pass selection clicks through to the model. Hovering Outliner rows highlights available outlines in the viewport. [OrbitControls](js/preview/OrbitControls.js), [Transform controls](js/modeling/transform/transform_gizmo.js), [Outliner](js/outliner/outliner.js)
- **UV sizing.** Holding Shift makes cube face edge and corner resize and UV selection scale proportional. UV drag granularity uses the shared spatial snapping helper. [UV editor](js/uv/uv.js), [Snapping](js/modeling/transform.js)
- **Forms and mesh creation.** Add Mesh uses an icon radio picker for primitives. Shared form changes include dialog sizing and numeric input stepping by clicking either half of the slider. [Add Mesh](js/modeling/mesh/add_mesh.ts), [InputForm](js/interface/form.ts), [NumericInput](js/interface/interface.js), [Dialog styles](css/dialogs.css)
- **Opacity.** In Edit, set **Opacity (%)** in the Element panel for cubes, meshes and groups. In Animate, select the target in the Outliner and use the **Opacity** lane. A key replaces the local percentage at full animation weight. Each ancestor multiplies the result. Save a `.bbmodel` to keep opacity tracks. [Animation and rendering](docs/architecture/runtime-and-projects.md#opacity)
- **Animation cadence.** Open Animation Properties and choose Continuous (default), 24 fps (on ones), 12 fps (on twos) or 8 fps (on threes). Cadence holds poses during playback, scrubbing and viewport capture. It leaves keyframes, snapping and sound timing intact. Save as `.bbmodel` to keep it. [Animation preview](js/animations/README.md)
- **Timeline and keyboard.** The dotted arc beside Graph Editor toggles Animation → Motion Trails without changing keyframe selection. In Animate, Shift+Space restarts the selected animation from 0s, even during playback. Home still jumps to the custom range start and preserves the playback state. Double-clicking empty space in a regular keyframe lane creates a keyframe at the snapped pointer time if none is there. Creating a marker opens its properties and focuses the name. On macOS, forward Delete works alongside Backspace, and Cmd+Shift+Z is an alternate shortcut for Redo. Both alternate shortcuts are editable. [Delete action](js/interface/shared_actions.ts), [Timeline](js/animations/timeline.js), [Redo action](js/undo.js), [Keyboard dispatch](js/interface/keyboard.js)
- **MIDI Fighter Spectra.** Desktop Web MIDI maps the connected controller to existing actions, tool and selection modes, and dialog buttons. LEDs reflect active choices and command availability. Pad 16 acts as Cancel in dialogs and provides both fine snapping and multi-selection when held outside them. [Desktop entry](js/desktop.ts), [Spectra mapping](js/interface/midi_fighter.ts), [Transform intervals](js/modeling/transform.js)
