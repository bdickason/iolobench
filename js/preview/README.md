# Viewport and preview

| Task | Source and symbols | Smoke cases |
|---|---|---|
| UV orientation overlay | [preview.ts](preview.ts) → `animate`, [mesh_orientation.js](../uv/mesh_orientation.js) → `renderOrientation` | `uv-orientation` |
| Pick and navigate | [preview.ts](preview.ts) → `Preview.click`, `Preview.raycast`, [OrbitControls](OrbitControls.js) | `pickers`, `space-pan` |
| Scene updates and capture | [canvas.js](canvas.js) → `Canvas.updateView`, `withoutGizmos`, [screenshot.js](screenshot.js) | Manual |
| Materials | [opacity.js](opacity.js) → `updateOpacity` | `opacity` |

Scene nodes and buffers are derived from active project data and element controllers in the [Outliner](../outliner/README.md). Mesh picking depends on the emitted triangle order, point indices and outline vertex order. Update the relevant `Canvas.updateView` aspects after mutating the model, and check `Canvas.withoutGizmos` when adding preview-only overlays. See [geometry](../../docs/architecture/geometry.md), [selection](../../docs/architecture/selection-and-transforms.md) and [painting](../../docs/architecture/painting.md).

[Opacity](opacity.js) registers percentage properties, resolves inherited alpha and maintains faded material variants. The preview renderer sorts faded surfaces by projected geometry center so coincident pivots can still have distinct depths. See [opacity](../../docs/architecture/runtime-and-projects.md#opacity).

## Viewport and Outliner

- `OrbitControls.js` handles camera zoom per viewport canvas. Trackpad pinch uses Control-modified pixel wheel events or Safari gesture events. `Pressing.ctrl` tracks the keyboard modifier for ordinary Control+wheel shortcuts.
- `transform_gizmo.js` draws axis lines through `handleGizmos` and raycasts against separate `pickerGizmos` for hover and drag starts. Move, Resize, and Stretch keep their axis pickers around the end handles so the visible shafts pass clicks through to the model. Rotate uses only the thick X, Y and Z grips for axis drags.
- Outliner row hover reuses each descendant's `mesh.outline` geometry with a separate material. `Canvas.withoutGizmos` hides the hover lines during clean captures.
