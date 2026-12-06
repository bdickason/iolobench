# Projects and file IO

[project.ts](project.ts) owns `ModelProject`, project creation and tab switching. Start with `setupProject`, `ModelProject.select` and `loadEditorState`. The project owns document data, editor state and its undo instance. Selection binds panels and the shared scene to the active project.

[io.js](io.js) routes user file actions and `loadModelFile`. [codec.ts](codec.ts) defines the codec registry and common file lifecycle, [model_loader.ts](model_loader.ts) defines loaders, and [format.ts](format.ts) defines feature capabilities and conversion. Actual parse and compile functions usually live in [formats](../formats/README.md). A project format sets editing rules, while a codec handles a file representation. Check both before assuming a property is available or survives export. See [runtime and projects](../../docs/architecture/runtime-and-projects.md).
