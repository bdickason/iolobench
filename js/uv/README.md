# UV editor

[uv.js](uv.js) owns the `UVEditor` facade, Vue panel, gestures and UV actions. Start with `getMappableElements`, `getSelectedFaces`, `loadData` and the panel's shared `drag` method. `resizeFace` edits cube-style face rectangles, `scaleFaces` scales selected face UVs and `dragVertices` edits selected mesh corners. [uv_size.ts](uv_size.ts) handles logical UV resolution and optional coordinate scaling.

The editor holds display and gesture state. UV values live on faces or box-UV elements, mesh face and vertex selection live in the project, and non-mesh face selection can use the editor's UUID-keyed map. Textures supply logical dimensions and image pixels. Keep logical coordinates, panel pixels and texture pixels distinct. Some commands also move bitmap data and require bitmap undo. See [UV coordinates and textures](../../docs/architecture/uv-and-textures.md).
