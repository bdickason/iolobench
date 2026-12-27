# Transform controls

| Task | Source and symbols | Smoke cases |
|---|---|---|
| Hit targets | [transform_gizmo.js](transform_gizmo.js) → `handleGizmos`, `pickerGizmos`, `gripPicker`, `onPointerHover` | `pickers`, `angle` |
| Rotation | [transform_modules.ts](transform_modules.ts) → `TransformerModule.snapRotation`, `getGizmoRotationInterval` | `angle`, `modifiers` |
| Edit dispatch | [edit_transform.js](edit_transform.js), [transform.js](../transform.js) → `getSpatialInterval`, `getRotationInterval`, `moveElementsInSpace` | `modifiers`, `angle` |

The highest-priority eligible module handles the drag. [Animation transforms](../../animations/animation_transform.js) register a separate module. The control owns temporary drag coordinates and axis state. Persistent changes belong to selected elements, groups or keyframes. The first changed snapped value starts the edit. Keep rendering handles, pickers and camera input distinct when changing hit behavior. See [selection and transforms](../../../docs/architecture/selection-and-transforms.md).
