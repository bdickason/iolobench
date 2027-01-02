# Outliner and element data

| Task | Source and symbols | Smoke cases |
|---|---|---|
| Rename | [outliner.js](outliner.js) → `renameOutliner`, [shared actions](../interface/shared_actions.ts) → `rename` | `rename` |
| Tree and selection | [outliner.js](outliner.js) → `NodePreviewController`, [OutlinerNode](abstract/outliner_node.ts), [OutlinerElement](abstract/outliner_element.ts), [Group](types/group.js) → `select`, `multiSelect`, group context menu | `group-selection`, `modifiers` |
| Geometry | [Mesh](types/mesh.js) → `MeshFace`, `updateSelectedEdges`, [Cube](types/cube.js) → `CubeFace`, [Face](abstract/face.ts) → `getTexture` | `edge-width` |
| UV artwork coverage | [MeshFace.getOccupationMatrix](types/mesh.js) → artwork option for [mesh drags](../uv/mesh_artwork.js) | `uv-mesh` |
| Opacity and copies | [Element panel](element_panel.ts), [Outliner](outliner.js) → `duplicate` | `opacity` |

`Outliner.elements` and `Outliner.selected` expose active project lists. Mesh component selection lives in `Project.mesh_selection`. Three.js nodes are derived preview objects. In [mesh.js](types/mesh.js), `updateSelectedEdges` draws the wide selection overlay separately from the pickable outline. Keep face keys, vertex keys, UV corners, picking order and preview buffers in sync across topology changes. See [geometry](../../docs/architecture/geometry.md), [selection](../../docs/architecture/selection-and-transforms.md) and [UV coordinates](../../docs/architecture/uv-and-textures.md).

[Element properties](element_panel.ts) provides one opacity field across cubes, meshes and groups. It skips descendants selected through an ancestor. The duplicate actions in [outliner.js](outliner.js) use the original-to-copy map to copy opacity keys in the same undo entry. Group transform keys retain their existing confirmation.
