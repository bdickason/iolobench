# Runtime and projects

## Startup and command dispatch

[main.ts](../../js/main.ts) loads utility and UI infrastructure, element types and feature modules, then project formats and the boot loader. Features commonly register through `BARS.defineActions` and `Interface.definePanels`. [boot_loader.js](../../js/boot_loader.js) initializes the application shell, previews and render loop. To follow a command, find its action ID first, then inspect `Action` or `Tool` in [actions.ts](../../js/interface/actions.ts) and the dispatch conditions in [keyboard.js](../../js/interface/keyboard.js). Viewport and panel gestures can call feature-specific tool hooks directly. [Preview.click](../../js/preview/preview.ts) is the viewport entry point.

The renderer combines ES imports with registered globals. `Project` resolves to the active project, `Undo` to that project's history, and `Format` supplies the active editing capabilities. An asynchronous callback that works on a particular document can use `ModelProject.whenNextOpen` to defer work until the project is selected. The project selection path drains the queued callbacks. [Project state](../../js/io/project.ts), [Undo accessor](../../js/undo.js), [Format capabilities](../../js/io/format.ts)

## Project state and file boundaries

- `ModelProject` holds model elements, groups, hierarchy, texture list, UV dimensions, animation data and editor state including component selection. `ProjectData` stores runtime objects keyed by project UUID, including the model scene node, a UUID-to-Three.js-node map and the undo instance. `loadEditorState` rebuilds the active Outliner UUID lookup, binds panel data and attaches the project's model to the shared scene. [Project state](../../js/io/project.ts)
- `ModelFormat` governs feature availability and representation choices such as `meshes`, `box_uv`, `single_texture` and `per_texture_uv_size`. `Codec` governs loading, parsing and compiling a file. `loadModelFile` tests registered codec filters against extension and content before calling `codec.load` or selecting a matching open desktop project. [Format](../../js/io/format.ts), [Codec](../../js/io/codec.ts), [File actions](../../js/io/io.js)
- The native `.bbmodel` codec writes element save copies, hierarchy, project UV dimensions and texture records. During compilation, a face's resolved texture is written as an index into the texture list. During parse, textures are loaded before faces are assigned runtime UUIDs, with a dedicated single-texture path. Interchange codecs own their own conversions. [Native project codec](../../js/formats/bbmodel.js), [Face.getSaveCopy](../../js/outliner/abstract/face.ts)

## Mode-specific state

`Mode` switches available controls and tools. Edit transforms write geometry or element transforms. The animation gizmo module writes keyframe data, and `Animator.preview` evaluates the resulting pose. Display mode uses project display slots to drive a separate display transform and reference setup. A shared viewport can show each of these without changing who owns the saved data. [Mode registry](../../js/modes.ts), [Edit transforms](../../js/modeling/transform/edit_transform.js), [Animation transforms](../../js/animations/animation_transform.js), [Animation preview](../../js/animations/animation_mode.js), [Display mode](../../js/display_mode/display_mode.js)
