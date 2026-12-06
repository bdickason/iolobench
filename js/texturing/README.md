# Textures and painting

[textures.js](textures.js) defines `Texture`, the texture panel, image loading and the material update path. [painter.js](painter.js) starts paint tools, tracks strokes and writes pixels through `Painter.edit`. [layers.ts](layers.ts) owns layer canvases, offsets and layer operations. Start with `Painter.startPaintToolCanvas` for viewport painting, [UVEditor.startPaintTool](../uv/uv.js) for direct image painting, and `Texture.edit` for pixel edits.

The project owns the texture list and selected texture. A texture owns its bitmap or composite and the layer stack. Paint can target the active layer canvas with an offset. Resolve the face texture before projecting a stroke, account for animated texture frames and capture the correct bitmap or layer in undo. [texture_generator.js](texture_generator.js) produces templates from model and UV data. See [painting](../../docs/architecture/painting.md) and [UV coordinates](../../docs/architecture/uv-and-textures.md).
