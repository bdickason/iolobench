# Viewport and preview

[preview.ts](preview.ts) owns each `Preview` canvas, camera, raycaster and pointer handling. Start with `Preview.click` and `Preview.raycast` for selection or tool input. [OrbitControls.js](OrbitControls.js) handles camera motion and gestures. [canvas.js](canvas.js) owns shared scene helpers and routes update requests to each element's preview controller. [screenshot.js](screenshot.js) uses the preview and scene for captures.

Scene nodes and buffers are derived from active project data and element controllers in the [Outliner](../outliner/README.md). Mesh picking depends on the emitted triangle order, point indices and outline vertex order. Update the relevant `Canvas.updateView` aspects after mutating the model, and check `Canvas.withoutGizmos` when adding preview-only overlays. See [geometry](../../docs/architecture/geometry.md), [selection](../../docs/architecture/selection-and-transforms.md) and [painting](../../docs/architecture/painting.md).

[Opacity](opacity.js) registers percentage properties, resolves inherited alpha and maintains faded material variants. The preview renderer sorts faded surfaces by projected geometry center so coincident pivots can still have distinct depths. See [opacity](../../docs/architecture/runtime-and-projects.md#opacity).
