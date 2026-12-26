# Intentional departures from Blockbench

This summary follows the local changes after the Blockbench v5.2.4 commit `a9603c8f`.

- **Identity and desktop development.** The shell, About dialog, and platform icons use iolobench branding. The macOS installer provides an on-demand iolobench app that runs the checkout, alongside the existing terminal workflow. [App shell](../index.html), [About](../js/interface/about.ts), [Local macOS app](macos.md)
- **Viewport input.** Trackpad pinch is handled on the viewport canvas through Chromium wheel events or Safari gesture events. Move, Resize, and Stretch use end-handle pickers so the visible shafts can pass selection clicks through to the model. Hovering Outliner rows highlights available outlines in the viewport. [OrbitControls](../js/preview/OrbitControls.js), [Transform controls](../js/modeling/transform/transform_gizmo.js), [Outliner](../js/outliner/outliner.js)
- **UV sizing.** Holding Shift makes cube face edge and corner resize and UV selection scale proportional. UV drag granularity uses the shared spatial snapping helper. [UV editor](../js/uv/uv.js), [Snapping](../js/modeling/transform.js)
- **Forms and mesh creation.** Add Mesh uses an icon radio picker for primitives. Shared form changes include dialog sizing and numeric input stepping by clicking either half of the slider. [Add Mesh](../js/modeling/mesh/add_mesh.ts), [InputForm](../js/interface/form.ts), [NumericInput](../js/interface/interface.js), [Dialog styles](../css/dialogs.css)
- **Opacity.** In Edit, set **Opacity (%)** in the Element panel for cubes, meshes and groups. In Animate, select the target in the Outliner and use the **Opacity** lane. A key replaces the local percentage at full animation weight. Each ancestor multiplies the result. Save a `.bbmodel` to keep opacity tracks. [Animation and rendering](architecture/runtime-and-projects.md#opacity)
- **Animation cadence.** Open Animation Properties and choose Continuous (default), 24 fps (on ones), 12 fps (on twos) or 8 fps (on threes). Cadence holds poses during playback, scrubbing and viewport capture. It leaves keyframes, snapping and sound timing intact. Save as `.bbmodel` to keep it. [Animation preview](../js/animations/README.md)
- **Timeline and keyboard.** The dotted arc beside Graph Editor toggles Animation → Motion Trails without changing keyframe selection. In Animate, Shift+Space restarts the selected animation from 0s, even during playback. Home still jumps to the custom range start and preserves the playback state. Double-clicking empty space in a regular keyframe lane creates a keyframe at the snapped pointer time if none is there. Creating a marker opens its properties and focuses the name. On macOS, forward Delete works alongside Backspace, and Cmd+Shift+Z is an alternate shortcut for Redo. Both alternate shortcuts are editable. [Delete action](../js/interface/shared_actions.ts), [Timeline](../js/animations/timeline.js), [Redo action](../js/undo.js), [Keyboard dispatch](../js/interface/keyboard.js)
- **MIDI Fighter Spectra.** Desktop Web MIDI maps the connected controller to existing actions, tool and selection modes, and dialog buttons. LEDs reflect active choices and command availability. Pad 16 acts as Cancel in dialogs and provides both fine snapping and multi-selection when held outside them. [Desktop entry](../js/desktop.ts), [Spectra mapping](../js/interface/midi_fighter.ts), [Transform intervals](../js/modeling/transform.js)
## Reconciliation map

When incorporating upstream fixes, compare the behavior above with the corresponding integration points. Preserve the listed checks even if upstream replaces a local implementation.

| Feature | Local logic or owner | Integration points | Smoke cases or manual checks |
|---|---|---|---|
| Desktop identity | [Launcher](../scripts/dev_electron.js), [installed entry](../scripts/mac_dev_entry.mjs), [lifecycle](../scripts/mac_lifecycle.mjs) | [Desktop main](../electron/main.js) local-only restart hooks, renderer `app-loaded`, shell, About | Manual launch, restart, cancel close, icons |
| Viewport | OrbitControls, Outliner, transform pickers | [Preview](../js/preview/preview.ts), [mesh overlays](../js/outliner/types/mesh.js) | `edge-width`, `pickers`, manual pinch and hover |
| Rotation and MIDI | Spectra mapping, snapping | [Gizmo dispatch](../js/modeling/transform/transform_modules.ts), [selection modifiers](../js/misc.js), desktop | `angle`, `modifiers`, manual device and LEDs |
| UV proportions | UV editor | Shared spatial intervals | `uv-resize` |
| Forms | Add Mesh | InputForm, NumericInput, dialog CSS | `forms` |
| Opacity | [Sampling](../js/animations/opacity.js), [materials](../js/preview/opacity.js), [export warnings](../js/animations/opacity_export.js) | Outliner, animation tracks, codecs | `opacity`, `opacity-blend` |
| Cadence | [Animation time](../js/animations/animation.js) | [Pose evaluation](../js/animations/animation_mode.js) | `cadence` |
| Timeline and shortcuts | Timeline, Delete, Redo | Keyboard dispatch, preview settings | `delete`, `restart-animation`, `motion-trails`, `timeline`, manual Redo and marker focus |

Selected mesh edges stay 3 CSS pixels wide. Shift rotation drags use 45° increments unless fine modifiers or format restrictions apply. See [selection and transforms](architecture/selection-and-transforms.md).
