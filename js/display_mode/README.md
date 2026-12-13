# Display mode

| Task | Source and symbols | Smoke cases |
|---|---|---|
| Slot state | [display_mode.js](display_mode.js) → `DisplaySlot`, `enterDisplaySettings`, `exitDisplaySettings`, `loadDisp` | Manual |
| Controls and models | [DisplayModePanel.vue](DisplayModePanel.vue), [display_references.ts](display_references.ts) → `DisplayReferences` | Manual |

The project owns display settings. The display-mode scene and reference models provide a preview of how a model appears in a slot. Follow mode entry and exit when changing scene attachment, reference objects or camera behavior. Check the active format's display support and its codec for persistence. See [runtime and projects](../../docs/architecture/runtime-and-projects.md#mode-specific-state).
