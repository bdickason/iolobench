# Geometry and topology

## Editable model and derived mesh

| Data | Owner and representation |
| --- | --- |
| Element identity and hierarchy | `OutlinerNode` UUID and parent. `OutlinerElement` registers in the active project and uses the type's preview controller. |
| Mesh geometry | `Mesh.vertices` maps vertex keys to local `[x, y, z]` arrays. `Mesh.faces` maps face keys to `MeshFace` instances whose `vertices` list refers to those keys. `Mesh.seams` uses the two sorted endpoint keys joined by an underscore. |
| Face UVs and material | Each `MeshFace` has its own `uv[vertexKey] = [u, v]` map and a texture reference resolved by `Face.getTexture`. Adjacent faces sharing a position key can have different UVs there. |
| Cube geometry | `Cube` stores bounds in `from` and `to`, with origin and rotation fields. Its named directional faces have UV rectangles. Box UV derives those rectangles from dimensions, `uv_offset` and mirror state. |
| Preview | `Mesh.preview_controller.updateGeometry` emits derived Three.js positions, indices, normals, vertex points and outlines. A mesh triangle emits one render triangle and a quad two, while two-vertex faces have no surface triangles. Surface positions are emitted per face, so shared model vertices can have different UVs or normals in the preview. |

[Outliner element lifecycle](../../js/outliner/abstract/outliner_element.ts), [Mesh and MeshFace](../../js/outliner/types/mesh.js), [Cube and CubeFace](../../js/outliner/types/cube.js), [Face](../../js/outliner/abstract/face.ts)

`Canvas.updateView` routes the requested transform, geometry, faces, UV, and visibility updates in that order before reconciling selection if requested. Mesh `updateFaces` can group adjacent render indices by material. `updateUV` emits the face corners in the same storage order as the position buffer. Quad triangulation uses indices into those emitted corners. `getFaceKeyFromIndex` maps the raycast triangle index back by walking model faces with the same one-triangle or two-triangle counts. Topology changes touch all three contracts. [Canvas](../../js/preview/canvas.js), [Mesh preview controller](../../js/outliner/types/mesh.js), [Triangle-to-face mapping](../../js/util/util.js)

## Trace a face extrusion

1. **Enter through `extrude_mesh_selection`.** The action requires edit mode, mesh support and a component selection. Its `runEdit` takes element and selection snapshots, collects source keys from selected vertices, faces and edges, then uses `mesh.addVertices` to allocate offset positions. The new keys replace the selected vertex list. [Extrude action](../../js/modeling/mesh_editing.js)
2. **Compute UVs from the original face.** The face path computes cap and side UVs before replacing face keys. For a cap corner, `MeshFace.localToUV` interpolates against the first three original face corners with `THREE.Triangle.getUV`. For a boundary side quad, the two old corners keep their UVs and the new corners get UVs by projecting the extrusion displacement into the original face plane. Edges shared by selected faces are skipped in the side-quad pass. [Extrusion UV computation](../../js/modeling/mesh_editing.js), [MeshFace.localToUV](../../js/outliner/types/mesh.js)
3. **Rewrite connectivity.** Each selected surface face keeps its face key and texture reference while its vertex list and UV map are rekeyed to the cap vertices. New side quads reference both old and new vertices and inherit the source face's texture reference through the `MeshFace` copy. Separate code handles selected edges and remaining vertices. Edge selection is remapped to the new endpoints. [Extrusion topology](../../js/modeling/mesh_editing.js)
4. **Finalize.** The action finishes the history entry, then requests geometry, UV, material and selection refreshes. The amend form reruns the action with edited distance, direction or even-extension options after undoing the previous result. [Extrude and amend form](../../js/modeling/mesh_editing.js), [Undo and redo](undo-and-redo.md)

A plain vertex move keeps existing connectivity and UV keys and changes positions. A topology edit must account for every face corner that references a replaced key. Besides rendering and painting, inspect seam and weight handling in the specific action when it creates, removes or transfers vertices. The extrusion trace here covers the selected surface-face path. [Vertex movement](selection-and-transforms.md#trace-moving-a-mesh-vertex), [Mesh tool router](../../js/modeling/mesh/README.md)
