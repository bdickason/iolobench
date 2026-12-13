# iolobench development

## Source map

Use the [documentation index](IOLOBENCH.md) for source routers and cross-directory walkthroughs. Use the matching row here for direct owner-file shortcuts, then search for the action ID, setting key, or symbol.

| Task | Start here |
| --- | --- |
| Startup, web vs. desktop, or bundling | [Renderer imports](js/main.ts), [startup sequence](js/boot_loader.js), [build target substitutions](build.js), [Electron main process](electron/main.js) |
| Commands, shortcuts, or toolbars | [Action definitions](js/interface/actions.ts), [action registration and toolbars](js/interface/toolbars.ts), [keyboard dispatch](js/interface/keyboard.js), [main tools](js/interface/main_tools.ts). Feature action registrations live beside their feature code. |
| Dialogs, Add Mesh, or Import OBJ | [Dialog](js/interface/dialog.ts), [InputForm](js/interface/form.ts), [dialog CSS](css/dialogs.css), [Add Mesh](js/modeling/mesh/add_mesh.ts), [Import OBJ](js/modeling/mesh/import_obj.ts) |
| Viewport, camera, transforms, or captures | [Preview](js/preview/preview.ts), [OrbitControls](js/preview/OrbitControls.js), [Canvas](js/preview/canvas.js), [gizmo handles and hit targets](js/modeling/transform/transform_gizmo.js), [snapping](js/modeling/transform.js), [screenshots](js/preview/screenshot.js) |
| Outliner, element types, or undo | [Outliner](js/outliner/outliner.js), [element types](js/outliner/types/), [UndoSystem](js/undo.js) |
| UVs or textures | [UV editor](js/uv/uv.js), [texture management](js/texturing/textures.js), [paint tools](js/texturing/painter.js) |
| Animation, keyframes, or markers | [Timeline](js/animations/timeline.js), [keyframes](js/animations/keyframe.js), [animation mode](js/animations/animation_mode.js) |
| Projects, formats, or file IO | [ModelProject](js/io/project.ts), [ModelFormat](js/io/format.ts), [Codec](js/io/codec.ts), [file actions](js/io/io.js), [format implementations](js/formats/) |
| MIDI Fighter | [Spectra input and LEDs](js/interface/midi_fighter.ts), [snapping intervals](js/modeling/transform.js) |
| Branding, launch icons, or About | [App shell](index.html), [About](js/interface/about.ts), [development Electron launcher](scripts/dev_electron.js), [package configuration](package.json) |

## Local validation

| Change | Smallest applicable check |
| --- | --- |
| Documentation | `git diff --check` and verify modified links and commands |
| TypeScript | `./node_modules/.bin/tsc --noEmit --pretty false` for a silent pass without generated declarations |
| Web or Electron bundle | `npm run build-web` or `npm run build-electron` for the affected target. Run both sequentially for shared bundling changes. Both write `dist/bundle.js`, so build the target you intend to smoke-test last. |
| UI or input behavior | Check the affected interaction in the running app with `npm run dev` for Electron or `npm run serve` for web. Use the actual MIDI device for physical pad and LED checks. |

Builds already print a short summary. For a verbose diagnostic run, capture stdout and stderr in a temporary log, keep the exit status, and read the matching errors or a short tail first.

For renderer tests and one-off probes, prefer the shared [smoke runner](scripts/smoke/run.cjs). Run `npm run build-electron` after renderer changes or a web build. Then run `npm run smoke:iolobench` for all checks or `npm run smoke:iolobench -- angle edge-width` for a subset. Run the smoke command directly so the same saved command prefix applies across cases.

To add a check, copy [delete.cjs](scripts/smoke/delete.cjs) to a new file alongside it and add its basename without the extension to `cases` in the runner. The exported function runs in the renderer, so keep helpers inside it. Throw on failure and return any diagnostic output. The runner accepts registered names only. It launches a hidden Electron window with a fresh temporary profile per test and removes the profile after exit. The [test main process](scripts/smoke/main.cjs) blocks HTTP and HTTPS requests and skips the installed app's startup and menu handling. Tests have Node access outside the Codex sandbox, so use trusted local code only.

`npm run generate-docs` writes the generated API reference to `docs/reference/`. TypeDoc cleans that output directory on each run. The hand-maintained walkthroughs live in `docs/architecture/`.

## Local macOS app

From this checkout with dependencies installed, run `npm run install-macos-dev` once. It installs `~/Applications/iolobench.app` and `~/.local/bin/iolobench`. Make sure `~/.local/bin` is on your shell's `PATH`. Run `iolobench start` from any directory to open the app or bring the running instance to the front. You can also search for **iolobench** in os4 Launcher or open the app in Finder. macOS launches it on demand, independently of a terminal.

The app runs the existing Electron renderer build on each launch using the absolute Node path recorded during setup. It then loads the Electron main process and renderer from this checkout. After editing code, choose **iolobench → Restart** or run `iolobench restart` from any directory. The CLI opens the app if it is closed. A running instance handles the request and prompts for unsaved work as each window closes. Cancel stops the restart and keeps that window open. Earlier windows may already have closed. The command returns when macOS accepts the launch request, which can be before a save prompt or rebuild completes.

Use **iolobench → Show Logs**, `iolobench logs`, or `tail -f ~/Library/Logs/iolobench/main.log` for build, main-process, and renderer output. The installed app uses its own settings and backups in `~/Library/Application Support/iolobench`. The existing `npm run dev` watch workflow still uses its terminal-launched app and previous profile. Use one build workflow at a time because the watch, web, and installed app builds write the same `dist/bundle.js`.

### Local signing

The installer copies the Electron runtime from `node_modules`, adds the icon, sets bundle ID `local.iolobench`, and signs the finished bundle ad hoc. To check it, run `codesign --verify --deep --strict --verbose=1 ~/Applications/iolobench.app`. The working source and build output are outside the bundle's signature seal, so editing them or restarting the app requires no signing. A Finder rename of the outer `.app` directory does not change the embedded identity, but the CLI expects the installed path. Changes to the bundle's executable, metadata, or sealed resources require signing the bundle again. Ad hoc identity is tied to the signed code, so macOS privacy permissions may need to be granted again after a bundle change. The new bundle has its own permissions independently of Blockbench.

If the checkout moves, the recorded Node executable is removed, or Electron or the installed launcher needs updating, quit iolobench, move `~/Applications/iolobench.app` and `~/.local/bin/iolobench` aside, and rerun the installer from the intended checkout with the intended Node version. The profile lives outside the install locations.

## Subsystem notes

### Viewport and Outliner

- `OrbitControls.js` handles camera zoom per viewport canvas. Trackpad pinch uses Control-modified pixel wheel events or Safari gesture events. `Pressing.ctrl` tracks the keyboard modifier for ordinary Control+wheel shortcuts.
- `transform_gizmo.js` draws axis lines through `handleGizmos` and raycasts against separate `pickerGizmos` for hover and drag starts. Move, Resize, and Stretch keep their axis pickers around the end handles so the visible shafts pass clicks through to the model.
- Outliner row hover reuses each descendant's `mesh.outline` geometry with a separate material. `Canvas.withoutGizmos` hides the hover lines during clean captures.

### Dialogs and shortcuts

- Add Mesh and Import OBJ build their rows through `InputForm`. The `theme-override` layer in `css/dialogs.css` keeps full-width inputs inside their wrappers when a theme changes `box-sizing`. `NumericInput` in [interface.js](js/interface/interface.js) handles stepping and dragging numeric values.
- The Add Mesh picker uses icon-style `InputForm` radios. The checked radio supplies the same `shape` value used by the settings conditions and mesh creation.
- `Action.addSubKeybind` registers editable secondary shortcuts. The keyboard dispatcher checks an action's primary shortcut and its sub-keybinds separately, so callbacks for the same action must account for overlapping bindings.

### UVs and animation

- The UV editor uses `resizeFace` for cube face edges and corners, and `scaleFaces` for the UV selection scale handle. Both check Shift during the shared drag callback for proportional resizing.
- Regular keyframe lanes place time zero 8 px from the lane’s left edge. The lane’s bounding rectangle already reflects horizontal scrolling.
- `add_marker` toggles a marker at the snapped playhead time. Its creation branch opens the same properties dialog as the marker’s context menu. `Dialog.onOpen` runs after the default input receives focus, so the dialog can focus the name field there.

### MIDI Fighter

- The Spectra connects through desktop Web MIDI. Its physical note map and LED velocities were checked on the connected unit. Dialog pads invoke the existing buttons so disabled controls and message box checkbox results follow the normal click behavior.
- Pad 16 holds `Pressing.midi_precision` for spatial and rotation snapping and acts as Cancel in dialogs. The viewport, Outliner and UV editor also use the held pad for Cmd-style multi-selection. In the viewport, hold the pad and left-drag to box-select in the active selection mode. The pad leaves keyboard and touch modifier state unchanged.

### Branding

- The header and About dialog use [iolobench-logo.png](assets/iolobench-logo.png). The compact header and loading screen use [iolobench-mark.png](assets/iolobench-mark.png). Electron Builder uses the icons in [build/](build/), while Electron at runtime and the web app use the root icon files.
- On macOS, Cmd+Tab uses [build/icon.icns](build/icon.icns) in the Electron bundle. The development launcher uses a temporary copy for `npm run dev` and installs a persistent copy for the local app.
