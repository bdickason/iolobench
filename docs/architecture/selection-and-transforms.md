# Selection and transforms

## Selection ownership

- The active project owns `selected_elements`. The Outliner exposes it through `Outliner.selected`, and typed element lists such as `Mesh.selected` filter it. Group selection has its own list. [Outliner](../../js/outliner/outliner.js), [OutlinerElement](../../js/outliner/abstract/outliner_element.ts), [Group](../../js/outliner/types/group.js)
- `Project.mesh_selection[mesh.uuid]` holds `{vertices, edges, faces}` using vertex keys, pairs of vertex keys and face keys respectively. `Mesh.getSelectedVertices(true)` and the parallel edge and face methods initialize a writable record on demand. Without an existing record or the create flag, they return an empty array. [ModelProject](../../js/io/project.ts), [Mesh](../../js/outliner/types/mesh.js)
- `UVEditor.getSelectedFaces` uses mesh face selection for meshes and `UVEditor.selected_element_faces` as a fallback for selectable face types. It returns all faces for elements whose type disallows face selection. The texture pixel mask has separate ownership. [UV editor](../../js/uv/uv.js), [Texture](../../js/texturing/textures.js)

## From viewport pick to selection

Clicking a [group](../../js/outliner/types/group.js) in the Outliner selects its descendants, including on repeated clicks. In Edit mode, right-click the group and choose **Select Group Only** to work on its pivot or rotation without selecting geometry. Clicking the row restores descendant selection. Viewport group picks retain their repeat-pick toggle. [Duplicate](../../js/outliner/outliner.js) selects the copied subtree using `multiSelect()`.

`Preview.raycast` tests visible, eligible scene objects and mode-specific point and outline helpers. It resolves triangle hits to model face keys, point hits to vertex keys and line hits to endpoint pairs. `Preview.click` respects gizmo hover, current tool conditions, selection modifiers and object, face, cluster, edge or vertex mode. For example, a single vertex pick replaces the component vertex list and clears edge and face lists. A face pick can populate both face and vertex lists so geometry tools can consume the selected positions. [Preview](../../js/preview/preview.ts), [Triangle-to-face mapping](../../js/util/util.js)

Move, Resize and Stretch start axis drags at their end handles. A click through a visible shaft can select geometry behind it. Rotation uses the thick grips and the outer view ring.

## Rename and Space pan

With the Outliner active in Edit or Paint, plain Enter runs the Outliner rename handler when no other control needs the key. Enter confirms an inline rename and Escape cancels it. Double-click and F2 still work. [Keyboard dispatch](../../js/interface/keyboard.js)

In Edit, hold Space over a viewport and move the mouse to pan without clicking. [Keyboard dispatch](../../js/interface/keyboard.js) routes plain Space to `OrbitControls.startSpacePan` on the canvas under the pointer. It uses the same camera movement as right-drag. Release or blur ends the pan. Paint and Display retain Swap Tools.

## Selection modifiers

[Pressing.isAlt](../../js/misc.js) combines keyboard Option, touch Alt and MIDI Fighter pad 15. With default bindings, [single-axis Resize](../../js/modeling/transform/edit_transform.js) switches to one end for meshes and both ends for cubes. Pad 16 can add precision independently.

Holding [MIDI Fighter pad 16](../../js/interface/midi_fighter.ts) toggles individual picks and starts area selection on left-drag in Edit mode. With default bindings, dragging replaces the selection and Shift extends it. [OrbitControls](../../js/preview/OrbitControls.js) skips navigation while the preview owns a selection rectangle. The Outliner and UV editor use [Pressing.isMultiSelect](../../js/misc.js) to combine the pad with Cmd/Ctrl and the touch override. The same pad state continues to control fine snapping during transforms.

`updateSelection` reconciles node flags with project selection, prunes stale mesh keys, refreshes preview-controller highlights and UV panel data, and updates the transform gizmo. The Outliner, viewport and UV editor reach the same model selection through different entry points. Selection history is optional and distinct from an edit that explicitly saves selection. [Selection reconciliation](../../js/misc.js), [Undo and redo](undo-and-redo.md)

## Selected edge width

In Edit mode, the [mesh preview controller](../../js/outliner/types/mesh.js) draws selected edges at 3 CSS pixels across zoom levels. The wide lines respect the see-through outline setting and follow vertex deformation. Picking still uses the original outline and its vertex order.

## Trace moving a mesh vertex

1. Select a vertex in edit mode and drag a Move gizmo handle. `THREE.TransformControls` uses a separate picker for drag start and intersects the active plane to compute a drag point. It dispatches through the active `TransformerModule`. [Transform controls](../../js/modeling/transform/transform_gizmo.js), [Module dispatch](../../js/modeling/transform/transform_modules.ts)
2. The edit module calculates a snapped axis value with `getSpatialInterval(event)`. The dispatcher records a baseline, then calls `onStart` at the first changed value. The edit module initializes undo for the moving elements and relevant groups. Each `onMove` passes the difference from the previous snapped value to `moveElementsInSpace`. [Edit transform module](../../js/modeling/transform/edit_transform.js), [Transform and snapping](../../js/modeling/transform.js)
3. `moveElementsInSpace` converts the axis delta into mesh-local coordinates according to the transform space. Local space uses the axis directly. Selection space applies the selected geometry's rotation, while world space uses the inverse world orientation. It adds the delta to selected vertex arrays and applies applicable mirror-center and proportional editing adjustments. The ordinary vertex path preserves face keys and UVs. Object and group moves have separate branches. [Transform implementation](../../js/modeling/transform.js), [Proportional editing](../../js/modeling/mesh/proportional_edit.ts)
4. The move requests geometry and transform updates through `Canvas.updateView`, and the edit module calls `updateSelection`. Releasing a changed drag finishes `Move selection`. The end handler calls `autoFixMeshEdit`, which can prompt about overlaps or concave quads. Cancellation calls `Undo.cancelEdit(true)`. [Canvas](../../js/preview/canvas.js), [Edit transform module](../../js/modeling/transform/edit_transform.js), [Mesh auto-fix](../../js/modeling/mesh/auto_fix.ts)

## Rotation snapping

Only the thick X, Y and Z grips respond to axis hover and drag starts. `TransformGizmoRotate` uses the same geometry and transforms for each grip and its picker. The thin arcs are visual guides. The outer ring still rotates around the view axis.

The [gizmo](../../js/modeling/transform/transform_gizmo.js) records the pointer angle on press. [TransformerModule.snapRotation](../../js/modeling/transform/transform_modules.ts) accumulates the unrounded change across ±180° before snapping it for edit, animation and preview model drags. In the same module, `getGizmoRotationInterval` promotes Shift to 45° steps relative to the start of the drag, even when pressed partway through. Fine modifiers and formats that require 22.5° steps retain their [rotation intervals](../../js/modeling/transform.js).
