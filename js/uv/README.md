# UV editor

| Task | Source and symbols | Smoke cases |
|---|---|---|
| Face selection | [uv.js](uv.js) → `UVEditor.getMappableElements`, `getSelectedFaces`, `loadData` | `uv-resize` |
| Panel gestures | [uv.js](uv.js) → `drag`, `resizeFace`, `scaleFaces`, `dragVertices` | `uv-resize` |
| Logical resolution | [uv_size.ts](uv_size.ts) and optional coordinate scaling | Manual |

The editor holds display and gesture state. UV values live on faces or box-UV elements, mesh face and vertex selection live in the project, and non-mesh face selection can use the editor's UUID-keyed map. Textures supply logical dimensions and image pixels. Keep logical coordinates, panel pixels and texture pixels distinct. Some commands also move bitmap data and require bitmap undo. See [UV coordinates and textures](../../docs/architecture/uv-and-textures.md).

- The UV editor uses `resizeFace` for cube face edges and corners, and `scaleFaces` for the UV selection scale handle. Both check Shift during the shared drag callback for proportional resizing.
