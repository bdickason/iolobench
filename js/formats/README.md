# Format and codec implementations

[generic.ts](generic.ts) defines the generic editing format. [bbmodel.js](bbmodel.js) registers the native project codec with `compile`, `parse` and merge paths. Bedrock and Java implementations carry Minecraft-specific feature and serialization rules, while [OBJ](standards/obj.js) and [glTF](standards/gltf.js) are examples of interchange codecs. For OBJ import into the current editable model, also check [Import OBJ](../modeling/mesh/import_obj.ts).

[ModelFormat](../io/format.ts) and [Codec](../io/codec.ts) supply the interface. Codecs project active model state into file-specific representations. Check each codec's UV units, face and texture lookup, and format limitations where it reads or writes model data. The native codec handles project metadata and translates face texture indices back to runtime texture UUIDs. See [runtime and projects](../../docs/architecture/runtime-and-projects.md).

Native project copies include opacity properties and keyframes. [Export warnings](../animations/opacity_export.js) cover built-in model codecs and the separate Bedrock and Java animation writers. The [glTF track builder](standards/gltf.js) also serves FBX and Collada. Keep opacity out of their transform tracks.
