# Mesh tools

| Task | Source and symbols | Smoke cases |
|---|---|---|
| Create and import | [add_mesh.ts](add_mesh.ts) → `add_mesh`, [import_obj.ts](import_obj.ts) → `import_obj` | `forms` |
| Topology | [merge and split](merge_split.ts), [knife](knife_tool.js), [loop cut](loop_cut.ts), [extrusion](../mesh_editing.js) → `extrude_mesh_selection` | Manual |
| Seams and falloff | [seam_tool.ts](seam_tool.ts), [proportional_edit.ts](proportional_edit.ts) | Manual |

The tools work against `Mesh.vertices`, `Mesh.faces`, face-local UVs and the project's mesh selection. [util.ts](util.ts) provides unordered edge comparison, and `transferMeshWeights` in [merge_split.ts](merge_split.ts) carries weights between meshes. [auto_fix.ts](auto_fix.ts) checks for overlaps and concave quads after relevant edits. Inspect how the action tracks new or removed elements for undo and how it migrates vertex-keyed state before changing topology. See [geometry and topology](../../../docs/architecture/geometry.md).
