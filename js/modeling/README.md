# Modeling commands

| Task | Source and symbols | Smoke cases |
|---|---|---|
| Commands | [edit.ts](edit.ts), [mesh_editing.js](mesh_editing.js) → `extrude_mesh_selection`, [mesh tools](mesh/README.md) | Manual |
| Snapping | [transform.js](transform.js) → `getRotationInterval`, `getSpatialInterval`, [transform tools](transform/README.md) | `angle`, `modifiers` |

Commands read the active project selection and mutate [Outliner elements](../outliner/README.md). They declare affected state to `Undo` and request derived preview updates through `Canvas.updateView`. [mirror_modeling.ts](mirror_modeling.ts) hooks the edit lifecycle and can involve counterpart elements. [spline_editing.js](spline_editing.js) and [weight_paint.ts](weight_paint.ts) cover distinct spline and skinning paths.

Check mode, format capability and selection guards before tracing an action. Changing mesh connectivity can require geometry, UV, face material and selection updates together. See [geometry](../../docs/architecture/geometry.md) and [selection and transforms](../../docs/architecture/selection-and-transforms.md).
