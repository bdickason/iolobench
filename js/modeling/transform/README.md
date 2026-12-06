# Transform controls

[transform_gizmo.js](transform_gizmo.js) implements `THREE.TransformControls` and the visible handles and separate hit targets. [transform_modules.ts](transform_modules.ts) chooses the highest-priority eligible `TransformerModule` and dispatches drag events. [edit_transform.js](edit_transform.js) maps a drag to snapped edit values, starts and finishes undo, and dispatches the actual mutations through [transform.js](../transform.js) or the element type. [Animation transforms](../../animations/animation_transform.js) register a separate module.

The control owns temporary drag coordinates and axis state. Persistent changes belong to selected elements, groups or keyframes. The first changed snapped value starts the edit. Keep rendering handles, pickers and camera input distinct when changing hit behavior. See [selection and transforms](../../../docs/architecture/selection-and-transforms.md).
