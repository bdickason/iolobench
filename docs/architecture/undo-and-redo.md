# Undo and redo

## Snapshot model

Each `ModelProject` has an `UndoSystem`. Its `history` stores entries and `index` points to the next entry Redo would apply. Edits generally call `Undo.initEdit(aspects)` before writing and `Undo.finishEdit(label, aspects?)` afterward. This captures before and post snapshots of declared state, typically keyed by UUID. `finishEdit` discards any redo tail, pushes the entry and marks the project unsaved unless instructed otherwise. [Project runtime data](../../js/io/project.ts), [UndoSystem](../../js/undo.js)

| Aspect | Scope |
| --- | --- |
| `elements` | Element `getUndoCopy` snapshots. Mesh snapshots include vertex coordinates and faces. `uv_only` omits mesh vertices and ordinary mesh properties, while still copying face records. |
| `outliner`, `groups` | Hierarchy via `Outliner.toJSON` and separately tracked group properties. Include affected hierarchy when an operation adds or removes nodes, changes parenting or reorders the tree. |
| `textures`, `layers`, `bitmap` | Texture or layer state. `bitmap` tells the copy paths to capture image data. A stroke can add a newly touched target to its before snapshot via `addTextureOrLayer`. |
| `uv_mode` | Project box-UV flag, logical UV width and logical UV height. Per-texture size is part of texture state. |
| `selection` | A separate `selectionSave` can record affected element and group UUIDs, mesh component keys, other editable face selections and mode. |

[Snapshot capture](../../js/undo.js), [Mesh.getUndoCopy](../../js/outliner/types/mesh.js), [Texture](../../js/texturing/textures.js), [Layer](../../js/texturing/layers.ts)

Standalone selection changes use `initSelection` and `finishSelection`. They obey the undo-selection setting and are skipped during selection restoration or an edit session. An edit that requests selection can attach before and post selection snapshots to its own entry. A canceled edit can discard the pending snapshot or restore it through `cancelEdit(true)`. [UndoSystem](../../js/undo.js)

When an Edit mode selection snapshot contains a group and no elements, [selection restoration](../../js/undo.js) calls `multiSelect(false)` to preserve **Select Group Only** without adding descendants.

## Trace undoing a face extrusion

1. Extrusion saves the selected meshes and explicitly asks for selection snapshots. The before and post entries capture the same mesh UUID with different vertex and face maps. The active selection also differs because the newly created cap vertices replace the old selected vertex keys. [Extrude action](../../js/modeling/mesh_editing.js), [Mesh.getUndoCopy](../../js/outliner/types/mesh.js)
2. The Undo action invokes the current project's `undo`. It decrements the index and calls `loadSave(entry.before, entry.post)`. `UndoSystem.save.load` finds the existing mesh by UUID, resets faces, and applies its snapshot through `Mesh.extend`. The mesh extension reconciles keyed vertex and face dictionaries, removing new topology found only in the post state and restoring the original UV and face data. [Undo load](../../js/undo.js), [Mesh.extend](../../js/outliner/types/mesh.js)
3. The loader updates the mesh preview through `preview_controller.updateAll` and refreshes visibility. The undo operation then loads the selection snapshot against the restored model. Redo reverses the direction of the snapshots. More general saves can recreate and remove whole elements via the difference between target and reference UUIDs. [Undo load and selection restoration](../../js/undo.js)
4. Editing an extrusion parameter in the amend form calls `Undo.undo(null, true)` and reruns the action with the new form values. Finishing the revised edit replaces the previous redo tail. [Amend form](../../js/undo.js), [Extrude action](../../js/modeling/mesh_editing.js)

Preview state is regenerated from restored model state. Choose undo aspects based on the data written by the operation. A UV-only capture omits mesh position changes even if the caller refreshes geometry. Verify the affected list on both sides of an operation when it creates or deletes elements. [Canvas](../../js/preview/canvas.js), [UndoSystem](../../js/undo.js)
