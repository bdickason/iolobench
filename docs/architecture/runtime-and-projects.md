# Runtime and projects

## Startup and command dispatch

[main.ts](../../js/main.ts) loads utility and UI infrastructure, element types and feature modules, then project formats and the boot loader. Features commonly register through `BARS.defineActions` and `Interface.definePanels`. [boot_loader.js](../../js/boot_loader.js) initializes the application shell, previews and render loop. To follow a command, find its action ID first, then inspect `Action` or `Tool` in [actions.ts](../../js/interface/actions.ts) and the dispatch conditions in [keyboard.js](../../js/interface/keyboard.js). Viewport and panel gestures can call feature-specific tool hooks directly. [Preview.click](../../js/preview/preview.ts) is the viewport entry point.

The renderer combines ES imports with registered globals. `Project` resolves to the active project, `Undo` to that project's history, and `Format` supplies the active editing capabilities. An asynchronous callback that works on a particular document can use `ModelProject.whenNextOpen` to defer work until the project is selected. The project selection path drains the queued callbacks. [Project state](../../js/io/project.ts), [Undo accessor](../../js/undo.js), [Format capabilities](../../js/io/format.ts)

## Forms and shortcuts

The Add Mesh icon picker passes its checked `shape` to the existing conditions and creation callback. Keep [form controls](../../js/interface/form.ts) inside the dialog when a theme changes box sizing. Test numeric stepping on both halves of the slider.

[Keyboard dispatch](../../js/interface/keyboard.js) checks primary and secondary bindings separately. Preserve editable text focus and avoid firing a shared action twice when bindings overlap. On macOS forward Delete and Backspace both invoke Delete.

## Quit and restart

The installed macOS development app acquires Electron's single-instance lock in its signed entry point, builds the renderer in the checkout, and loads the checkout's desktop main process. The [CLI](../../scripts/iolobench) uses macOS `open` for `iolobench start`, which launches or activates the app. The application menu and `iolobench restart` request the same restart. The main process closes windows in order and schedules the replacement only when Electron reaches `will-quit`. The renderer blocks native close requests while `requestWindowClose` runs. It uses the regular unsaved-work dialog, checks for changes again after saving, and limits discard to the listed projects. Cancel or an incomplete save clears the pending restart through `window-close-canceled`. [Installed entry point](../../scripts/mac_dev_entry.mjs), [Desktop main process](../../electron/main.js), [Renderer close handling](../../js/desktop.ts)

The [save tracker](../../js/io/project_save.ts) exposes pending Save Project and Smart Save operations to shutdown. A newer edit invalidates a prior save or discard decision. The renderer waits for [recovery cleanup](../../js/auto_backup.ts) to commit for its own project IDs before closing. Failed writes or cleanup keep the window open.

Each CLI restart creates a private reply file in the log directory. The first instance forwards outstanding request IDs through relaunch, clears them on cancellation and acknowledges cold launches or replacements on `app-loaded`. The CLI removes its own reply file when it stops waiting.

On macOS the [installed launcher helper](../../scripts/mac_lifecycle.mjs) queues Finder open requests during the build and renderer startup. The first `app-loaded` signal follows registration of the renderer's `open-model` listener. It releases the queued paths to that renderer and leaves later opens to the desktop main process.

## Project state and file boundaries

- `ModelProject` holds model elements, groups, hierarchy, texture list, UV dimensions, animation data and editor state including component selection. `ProjectData` stores runtime objects keyed by project UUID, including the model scene node, a UUID-to-Three.js-node map and the undo instance. `loadEditorState` rebuilds the active Outliner UUID lookup, binds panel data and attaches the project's model to the shared scene. [Project state](../../js/io/project.ts)
- `ModelFormat` governs feature availability and representation choices such as `meshes`, `box_uv`, `single_texture` and `per_texture_uv_size`. `Codec` governs loading, parsing and compiling a file. `loadModelFile` tests registered codec filters against extension and content before calling `codec.load` or selecting a matching open desktop project. [Format](../../js/io/format.ts), [Codec](../../js/io/codec.ts), [File actions](../../js/io/io.js)
- The native `.bbmodel` codec writes element save copies, hierarchy, project UV dimensions and texture records. During compilation, a face's resolved texture is written as an index into the texture list. During parse, textures are loaded before faces are assigned runtime UUIDs, with a dedicated single-texture path. Interchange codecs own their own conversions. [Native project codec](../../js/formats/bbmodel.js), [Face.getSaveCopy](../../js/outliner/abstract/face.ts)

## Export glTF on Save

On desktop, **File → Export glTF on Save** toggles the native project property `export_gltf_on_save` (default off). After a successful whole-project `.bbmodel` write, the native codec starts [glTF compilation](../../js/formats/standards/gltf.js) with embedded resources and animations. The [save tracker](../../js/io/project_save.ts) orders replacements by destination and waits for them at shutdown. Each complete temporary file replaces the same-stem `.gltf` by rename. Export errors show a toast and leave the source save intact.

## Mode-specific state

`Mode` switches available controls and tools. Edit transforms write geometry or element transforms. The animation gizmo module writes keyframe data, and `Animator.preview` evaluates the resulting pose. Display mode uses project display slots to drive a separate display transform and reference setup. A shared viewport can show each of these without changing who owns the saved data. [Mode registry](../../js/modes.ts), [Edit transforms](../../js/modeling/transform/edit_transform.js), [Animation transforms](../../js/animations/animation_transform.js), [Animation preview](../../js/animations/animation_mode.js), [Display mode](../../js/display_mode/display_mode.js)

[Animation Properties](../../js/animations/animation.js) stores Cadence in the native animation snapshot. During pose evaluation, each animation rounds its local time down to the previous sample after applying its loop mode. Continuous uses the original time. Hold preserves the exact end pose even when the clip ends between samples. [Animation preview](../../js/animations/animation_mode.js) restores continuous timing before effects run. Viewport recordings use these poses at the chosen capture rate. External animation exporters do not bake cadence.

## Timeline commands

Shift+Space calls `restart_animation` from zero even during playback. Home retains the custom range start. Double-clicking an empty regular lane calls `addKeyframeAtPointer` at the snapped time. A second click at an occupied time leaves the key alone.

The [timeline toolbar](../../js/animations/timeline.js) and Animation → Motion Trails share [one toggle](../../js/preview/preview.ts). Visibility is an editor preference that persists across projects and restarts. The project-specific motion trail lock still determines which target to draw when visibility returns.

## Opacity

The [Element panel](../../js/outliner/element_panel.ts) edits a local percentage from 0 to 100. Missing values default to 100. A group at 50% with a child at 50% gives the child 25% before texture alpha. Selecting a group also selects its contents, so the input filters descendants out of the edit and its undo snapshot.

In Animate, use the Outliner to select a cube or mesh within a bone. Viewport picking still targets the bone. [Timeline animators](../../js/animations/timeline_animators.js) use one scalar value and the existing interpolation routines. [Animation preview](../../js/animations/animation_mode.js) clears transient values on pose reset and calls [stackOpacity](../../js/animations/opacity.js) before transform evaluation. The sampler skips muted tracks and finished Once clips. Clip and controller weights multiply. Override layers start from the saved base. At full weight a key sets the local percentage. Blended tracks contribute weighted differences from the local base. Exiting preview restores the saved percentages.

[Preview opacity](../../js/preview/opacity.js) walks the tree once after sampling. A faded surface reuses a shader variant shared across draws, sets its alpha multiplier before each draw and leaves depth testing enabled with depth writes disabled. Fully opaque surfaces use their original materials. Sorting works per object, so intersecting transparent triangles can still overlap incorrectly.

The [native codec](../../js/formats/bbmodel.js) uses the regular property and animation snapshots. Other built-in model and animation writers [warn about omitted opacity](../../js/animations/opacity_export.js). Run `npm run build-electron` followed by `npm run smoke:iolobench -- opacity` to exercise editing, pixel alpha, sorting, interpolation, duplication and project reload.
