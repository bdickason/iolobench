# Personal Blockbench Fork (iolobench)

Refer to this fork as 'iolobench' vs the original repo 'blockbench.'

## Philosophy

- Preserve what already works well.
- Make small, targeted improvements driven by actual creative friction.
- Prefer existing systems and conventions over new abstractions.
- Keep changes easy to reconcile with upstream.
- Do not proactively refactor or modernize unrelated code.

## Working knowledge

As we modify existing systems, record useful architectural discoveries here. Keep notes concise and focused on information that will help future agents avoid rediscovering the same things.

- `js/preview/OrbitControls.js` handles camera zoom per viewport canvas. Trackpad pinch uses Control-modified pixel wheel events or Safari gesture events. `Pressing.ctrl` tracks the keyboard modifier for ordinary Control+wheel shortcuts.

- `js/modeling/transform/transform_gizmo.js` draws axis lines through `handleGizmos` and raycasts against separate `pickerGizmos` for hover and drag starts. Move, Resize, and Stretch keep their axis pickers around the end handles so the visible shafts pass clicks through to the model.

- Add Mesh and Import OBJ build their rows through `InputForm` in `js/interface/form.ts`. Shared dialog layout and button styles live in `css/dialogs.css`. The `theme-override` layer keeps full-width inputs inside their wrappers when a theme changes `box-sizing`. `NumericInput` in `js/interface/interface.js` handles stepping and dragging numeric values.

- The Add Mesh icon picker uses the icon style of `InputForm` radio groups. The checked radio supplies the same `shape` value used by the settings conditions and mesh creation.

- `Action.addSubKeybind` registers editable secondary shortcuts. The keyboard dispatcher in `js/interface/keyboard.js` checks an action's primary shortcut and its sub-keybinds separately, so callbacks for the same action must account for overlapping bindings.

- `js/uv/uv.js` uses `resizeFace` for cube face edges and corners, and `scaleFaces` for the UV selection scale handle. Both check Shift during the shared drag callback for proportional resizing.

- In `js/animations/timeline.js`, regular keyframe lanes place time zero 8 px from the lane’s left edge. The lane’s bounding rectangle already reflects horizontal scrolling.

- The `add_marker` action in `js/animations/timeline.js` toggles a marker at the snapped playhead time. Its creation branch opens the same properties dialog as the marker’s context menu. `Dialog.onOpen` runs after the default input receives focus, so the dialog can focus the name field there.

- iolobench's header and About dialog use `assets/iolobench-logo.png`. The compact header and loading screen use `assets/iolobench-mark.png`. Electron Builder uses the icons in `build/`, while Electron at runtime and the web app use the root icon files.

- On macOS, Cmd+Tab uses the app bundle icon. `scripts/dev_electron.js` gives development launches a temporary iolobench bundle using `build/icon.icns`.

- `js/interface/midi_fighter.ts` connects the Spectra through desktop Web MIDI. Its physical note map and LED velocities were checked on the connected unit. Dialog pads invoke the existing buttons so disabled controls and message box checkbox results follow the normal click behavior.

- MIDI Fighter pad 16 holds `Pressing.midi_precision` for spatial and rotation snapping and acts as Cancel in dialogs. The drag interval helpers combine that state with Cmd and the touch keyboard overrides.
