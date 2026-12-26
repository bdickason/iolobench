# Format and codec implementations

| Task | Source and symbols | Smoke cases |
|---|---|---|
| Native project | [generic.ts](generic.ts), [bbmodel.js](bbmodel.js) → `compile`, `parse`, merge, `save_project` | `opacity`, `cadence`, `unsaved-work` |
| Automatic glTF | [bbmodel.js](bbmodel.js) → `afterSave`, [glTF](standards/gltf.js) → `compile` | `gltf-save` |
| Animation warnings | [opacity_export.js](../animations/opacity_export.js) → `warnOpacityExport`, [Bedrock](bedrock/bedrock_animation.js), [Java](java/modded_entity.ts) | `opacity` |
| Interchange | [OBJ](standards/obj.js), [Import OBJ](../modeling/mesh/import_obj.ts), [glTF](standards/gltf.js) | Manual |

[ModelFormat](../io/format.ts) and [Codec](../io/codec.ts) supply the interface. Codecs project active model state into file-specific representations. Check each codec's UV units, face and texture lookup, and format limitations where it reads or writes model data. The native codec handles project metadata and translates face texture indices back to runtime texture UUIDs. See [runtime and projects](../../docs/architecture/runtime-and-projects.md).

Native project copies include opacity properties and keyframes. [Export warnings](../animations/opacity_export.js) cover built-in model codecs and the separate Bedrock and Java animation writers. The [glTF track builder](standards/gltf.js) also serves FBX and Collada. Keep opacity out of their transform tracks.
