# Modeling commands

[edit.ts](edit.ts) is an entry point for general edit actions. [mesh_editing.js](mesh_editing.js) registers mesh operations such as `extrude_mesh_selection` and the mesh selection mode. [transform.js](transform.js) owns shared coordinate-space transforms and snapping intervals. See the [mesh tools](mesh/README.md) and [transform tools](transform/README.md) routers for their narrower entry points.

Commands read the active project selection and mutate [Outliner elements](../outliner/README.md). They declare affected state to `Undo` and request derived preview updates through `Canvas.updateView`. [mirror_modeling.ts](mirror_modeling.ts) hooks the edit lifecycle and can involve counterpart elements. [spline_editing.js](spline_editing.js) and [weight_paint.ts](weight_paint.ts) cover distinct spline and skinning paths.

Check mode, format capability and selection guards before tracing an action. Changing mesh connectivity can require geometry, UV, face material and selection updates together. See [geometry](../../docs/architecture/geometry.md) and [selection and transforms](../../docs/architecture/selection-and-transforms.md).
