# Projects and file IO

| Task | Source and symbols | Smoke cases |
|---|---|---|
| Project tabs | [project.ts](project.ts) → `setupProject`, `ModelProject.select`, `loadEditorState` | Manual |
| Saving and quit | [project_save.ts](project_save.ts) → `trackProjectSave`, [project.ts](project.ts) → `showUnsavedWorkDialog`, [recovery](../auto_backup.ts) | `unsaved-work` |
| Automatic glTF | [File menu](../interface/menu_bar.ts), [project property](project.ts), [project_save.ts](project_save.ts) → `exportGltfOnSave` | `gltf-save` |
| Files | [io.js](io.js) → `loadModelFile`, [codec.ts](codec.ts) → `Codec`, [loaders](model_loader.ts), [format.ts](format.ts) → `ModelFormat` | Manual |
| Native round trip | [bbmodel.js](../formats/bbmodel.js) → `compile`, `parse` | `opacity`, `cadence` |

Selection binds panels, scene and undo to the active project. Check format editing rules and [codec implementations](../formats/README.md) separately for persistence. See [runtime and projects](../../docs/architecture/runtime-and-projects.md).
