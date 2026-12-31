# Textures and painting

| Task | Source and symbols | Smoke cases |
|---|---|---|
| Stroke | [painter.js](painter.js) → `Painter.startPaintToolCanvas`, `Painter.edit`, [UV editor](../uv/uv.js) → `UVEditor.startPaintTool` | Manual |
| Pixels and layers | [textures.js](textures.js) → `Texture.edit`, [layers.ts](layers.ts) → `TextureLayer` | Manual |
| UV artwork undo and sync | [Mesh artwork](../uv/mesh_artwork.js) → `prepareArtwork`, [textures.js](textures.js) → `Texture.getSyncTarget`, `Texture.updateSource` | `uv-mesh` |
| Template mesh seams and angles | [texture_generator.js](texture_generator.js) → [canJoinFaces](../uv/mesh_islands.js), shared with Generate UV Layout | `uv-layout` |
| Material alpha | [textures.js](textures.js) → `Texture.updateMaterial` | `opacity` |

The project owns the texture list and selected texture. A texture owns its bitmap or composite and the layer stack. Paint can target the active layer canvas with an offset. Resolve the face texture before projecting a stroke, account for animated texture frames and capture the correct bitmap or layer in undo. [texture_generator.js](texture_generator.js) produces templates from model and UV data. See [painting](../../docs/architecture/painting.md) and [UV coordinates](../../docs/architecture/uv-and-textures.md).
