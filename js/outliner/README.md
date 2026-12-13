# Outliner and element data

[outliner.js](outliner.js) owns the tree UI, order and hierarchy operations, and `NodePreviewController`. Start with [OutlinerNode](abstract/outliner_node.ts) for the UUID registry and parenting, and [OutlinerElement](abstract/outliner_element.ts) for element registration, creation, selection and removal. [Group](types/group.js) implements group hierarchy and multi-selection.

[Mesh and MeshFace](types/mesh.js) own keyed geometry, face UVs and mesh preview updates. [Cube and CubeFace](types/cube.js) own bounds and face or box UVs. [Face.getTexture](abstract/face.ts) resolves a face's texture through format rules, current project textures and the plugin hook. Start with the appropriate registered element type for its `getTypeBehavior`, serialization and preview controller.

`Outliner.elements` and `Outliner.selected` expose active project lists. Mesh component selection lives in `Project.mesh_selection`. Three.js nodes are derived preview objects. In [mesh.js](types/mesh.js), `updateSelectedEdges` draws the wide selection overlay separately from the pickable outline. Keep face keys, vertex keys, UV corners, picking order and preview buffers in sync across topology changes. See [geometry](../../docs/architecture/geometry.md), [selection](../../docs/architecture/selection-and-transforms.md) and [UV coordinates](../../docs/architecture/uv-and-textures.md).

[Element properties](element_panel.ts) provides one opacity field across cubes, meshes and groups. It skips descendants selected through an ancestor. The duplicate actions in [outliner.js](outliner.js) use the original-to-copy map to copy opacity keys in the same undo entry. Group transform keys retain their existing confirmation.
