# Interface and input

| Task | Source and symbols | Smoke cases |
|---|---|---|
| Commands | [actions.ts](actions.ts) → `Action`, `Tool`, `BarItems`, [toolbars.ts](toolbars.ts) → `BARS`, [main tools](main_tools.ts) | `delete` |
| Export glTF on Save | [File menu](menu_bar.ts) → `export_gltf_on_save` | `gltf-save` |
| Shortcuts | [keyboard.js](keyboard.js), [shared actions](shared_actions.ts), `Action.addSubKeybind` | `space-pan`, `delete`, `rename`, `restart-animation` |
| Dialogs | [dialog.ts](dialog.ts) → `Dialog`, [form.ts](form.ts) → `InputForm`, [interface.js](interface.js) → `NumericInput`, [styles](../../css/dialogs.css) | `forms` |
| Controller | [midi_fighter.ts](midi_fighter.ts) → `initializeMidiFighter`, `onMessage`, `updateLights` (state only) | `modifiers` |

[panels.ts](panels.ts) manages panel layout and lifecycle. [pointer_target.ts](pointer_target.ts) arbitrates gestures. Look for registrations beside feature code. The interface owns registry, focus and interaction state. Project data mutations remain in feature callbacks. Respect action conditions and editable text focus when routing new input. See [runtime and projects](../../docs/architecture/runtime-and-projects.md).

## Dialogs and shortcuts

- Add Mesh and Import OBJ build their rows through `InputForm`. The `theme-override` layer in `css/dialogs.css` keeps full-width inputs inside their wrappers when a theme changes `box-sizing`. `NumericInput` in [interface.js](interface.js) handles stepping and dragging numeric values.
- The Add Mesh picker uses icon-style `InputForm` radios. The checked radio supplies the same `shape` value used by the settings conditions and mesh creation.
- `Action.addSubKeybind` registers editable secondary shortcuts. The keyboard dispatcher checks an action's primary shortcut and its sub-keybinds separately, so callbacks for the same action must account for overlapping bindings.

## MIDI Fighter

- The Spectra connects through desktop Web MIDI. Verify physical notes and LED velocities on the device. Dialog pads invoke the existing buttons so disabled controls and message box checkbox results follow the normal click behavior.
- Pad 15 uses `setMidiAlt` in [keyboard.js](keyboard.js) for Option and temporary tool swaps. Dialogs use it for Confirm. Pad 16 controls `Pressing.midi_precision` independently of keyboard and touch state. See [selection and snapping](../../docs/architecture/selection-and-transforms.md#from-viewport-pick-to-selection).
